// Kitefern Press Buy-button tap counter (Cloudflare Worker, free plan).
//
// Runs on kitefernpress.com/t/* only. Everything else on the site is still served by GitHub Pages.
//
//   POST /t/tap            body: a book id such as "maze-quest". Sent by assets/js/main.js with
//                          navigator.sendBeacon, so the Amazon link opens straight away.
//   GET  /t/stats?key=...  the counts per book (today, last 7 days, last 30 days, all time).
//                          Add &format=json for JSON. Without the right key it answers 404.
//
// What is stored: one row per book per day with a number in it. No cookies, no IP addresses,
// no user agents, nothing about the visitor.
//
// Keeping the count honest:
//   - only POSTs from kitefernpress.com pages count (Origin, or Referer when Origin is missing),
//   - only ids of books that are on the live home page count, so new books work without a code change,
//   - obvious bots and scripts (by user agent) are ignored,
//   - one tap per visitor per book per 30 minutes: a salted hash of IP + book + day is kept for 30
//     minutes in Cloudflare's edge cache (never in the database) to spot repeats,
//   - each book counts at most DAILY_CAP taps a day, so a flood can't run the numbers up.
//
// Bindings (set when the Worker is deployed):
//   DB         D1 database with schema.sql applied
//   STATS_KEY  secret: the key for /t/stats
//   SALT       secret: random text mixed into the repeat-tap hash

const SITE = "https://kitefernpress.com";
const ALLOWED_ORIGINS = new Set(["https://kitefernpress.com", "https://www.kitefernpress.com"]);
const BOOK_ID = /^[a-z0-9][a-z0-9-]{0,79}$/;
const BOT_UA = /bot|crawl|spider|slurp|preview|facebookexternalhit|headless|lighthouse|python|curl|wget|httpclient|okhttp|go-http|java\/|node-fetch|axios|postman/i;
const REPEAT_WINDOW_SECONDS = 30 * 60;
const DAILY_CAP = 1000;
const BOOK_LIST_TTL_MS = 10 * 60 * 1000;

let bookCache = { books: null, at: 0 };

// The day in Hawaii time (UTC-10, no daylight saving), as YYYY-MM-DD.
function hawaiiDay(offsetDays = 0, now = Date.now()) {
  return new Date(now - 10 * 3600e3 - offsetDays * 86400e3).toISOString().slice(0, 10);
}

// Book ids and titles from the live home page, cached for 10 minutes.
async function liveBooks() {
  if (bookCache.books && Date.now() - bookCache.at < BOOK_LIST_TTL_MS) return bookCache.books;
  try {
    const res = await fetch(SITE + "/", { cf: { cacheTtl: 600 } });
    if (res.ok) {
      const html = await res.text();
      const books = new Map();
      const re = /<article class="book" id="([a-z0-9-]+)"[\s\S]*?<h3>([^<]+)/g;
      let m;
      while ((m = re.exec(html))) books.set(m[1], decodeEntities(m[2].trim()));
      if (books.size) bookCache = { books, at: Date.now() };
    }
  } catch (e) {
    // Keep the last good list.
  }
  return bookCache.books;
}

function decodeEntities(s) {
  return s.replace(/&amp;/g, "&").replace(/&#39;|&apos;/g, "'").replace(/&quot;/g, '"');
}

function fromSite(request) {
  const origin = request.headers.get("Origin");
  if (origin) return ALLOWED_ORIGINS.has(origin);
  const referer = request.headers.get("Referer") || "";
  for (const o of ALLOWED_ORIGINS) if (referer === o || referer.startsWith(o + "/")) return true;
  return false;
}

async function sha256Hex(text) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function timingSafeEqual(a, b) {
  if (typeof a !== "string" || typeof b !== "string" || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

const noContent = () => new Response(null, { status: 204, headers: { "Cache-Control": "no-store" } });
const notFound = () => new Response("Not found", { status: 404, headers: { "Cache-Control": "no-store" } });

async function handleTap(request, env) {
  // Always answer 204 so a sender learns nothing about what was counted.
  if (!fromSite(request)) return noContent();
  if (BOT_UA.test(request.headers.get("User-Agent") || "")) return noContent();
  const len = Number(request.headers.get("Content-Length") || "0");
  if (len > 200) return noContent();

  const book = (await request.text()).trim();
  if (!BOOK_ID.test(book)) return noContent();
  const books = await liveBooks();
  if (!books || !books.has(book)) return noContent();

  const day = hawaiiDay();
  const ip = request.headers.get("CF-Connecting-IP") || "";
  const seenKey = new Request(SITE + "/t/_seen/" + (await sha256Hex([env.SALT || "", ip, book, day].join("|"))));
  const cache = caches.default;
  if (await cache.match(seenKey)) return noContent();
  await cache.put(seenKey, new Response("1", { headers: { "Cache-Control": "max-age=" + REPEAT_WINDOW_SECONDS } }));

  await env.DB.prepare(
    "INSERT INTO taps (book, day, count) VALUES (?1, ?2, 1) " +
      "ON CONFLICT (book, day) DO UPDATE SET count = count + 1 WHERE count < ?3"
  )
    .bind(book, day, DAILY_CAP)
    .run();
  return noContent();
}

async function handleStats(request, env, url) {
  if (!env.STATS_KEY || !timingSafeEqual(url.searchParams.get("key") || "", env.STATS_KEY)) return notFound();

  const today = hawaiiDay(0);
  const since7 = hawaiiDay(6);
  const since30 = hawaiiDay(29);
  const { results } = await env.DB.prepare(
    "SELECT book, " +
      "SUM(CASE WHEN day = ?1 THEN count ELSE 0 END) AS today, " +
      "SUM(CASE WHEN day >= ?2 THEN count ELSE 0 END) AS last7, " +
      "SUM(CASE WHEN day >= ?3 THEN count ELSE 0 END) AS last30, " +
      "SUM(count) AS total, MIN(day) AS first_day " +
      "FROM taps GROUP BY book"
  )
    .bind(today, since7, since30)
    .all();

  const books = (await liveBooks()) || new Map();
  const rows = new Map();
  for (const [id, title] of books) rows.set(id, { book: id, title, today: 0, last7: 0, last30: 0, total: 0 });
  for (const r of results || []) {
    rows.set(r.book, {
      book: r.book,
      title: books.get(r.book) || r.book + " (no longer on the site)",
      today: r.today || 0,
      last7: r.last7 || 0,
      last30: r.last30 || 0,
      total: r.total || 0,
    });
  }
  const list = [...rows.values()].sort((a, b) => b.last30 - a.last30 || b.total - a.total || a.title.localeCompare(b.title));
  const firstDay = (results || []).reduce((min, r) => (!min || r.first_day < min ? r.first_day : min), null);

  const headers = {
    "Cache-Control": "no-store",
    "X-Robots-Tag": "noindex, nofollow",
    "Referrer-Policy": "no-referrer",
  };
  if (url.searchParams.get("format") === "json") {
    return Response.json({ today, counting_since: firstDay, books: list }, { headers });
  }

  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const sum = (k) => list.reduce((n, r) => n + r[k], 0);
  const body = list
    .map((r) => `<tr><td>${esc(r.title)}</td><td>${r.today}</td><td>${r.last7}</td><td>${r.last30}</td><td>${r.total}</td></tr>`)
    .join("");
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow">
<title>Buy button taps · Kitefern Press</title>
<style>
body{font:16px/1.4 system-ui,-apple-system,sans-serif;margin:16px;color:#1f2a24;background:#fbf8f2}
h1{font-size:20px;margin:0 0 4px}p{margin:0 0 12px;color:#555}
table{border-collapse:collapse;width:100%}th,td{padding:8px 6px;border-bottom:1px solid #e3ddd0;text-align:right}
th:first-child,td:first-child{text-align:left}th{font-size:13px;color:#555;position:sticky;top:0;background:#fbf8f2}
tfoot td{font-weight:600}
</style></head><body>
<h1>Buy button taps</h1>
<p>Taps toward Amazon per book. Days are Hawaii time; today is ${today}.${firstDay ? " Counting since " + firstDay + "." : " No taps yet."}</p>
<table><thead><tr><th>Book</th><th>Today</th><th>7 days</th><th>30 days</th><th>All time</th></tr></thead>
<tbody>${body}</tbody>
<tfoot><tr><td>All books</td><td>${sum("today")}</td><td>${sum("last7")}</td><td>${sum("last30")}</td><td>${sum("total")}</td></tr></tfoot></table>
</body></html>`;
  return new Response(html, { headers: { ...headers, "Content-Type": "text/html; charset=utf-8" } });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/t/tap" && request.method === "POST") return handleTap(request, env);
    if (url.pathname === "/t/stats" && request.method === "GET") return handleStats(request, env, url);
    return notFound();
  },
};
