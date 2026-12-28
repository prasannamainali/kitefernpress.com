#!/usr/bin/env python3
"""Build a page for each book: books/<slug>/index.html.

Run it from anywhere after changing a card in index.html or a file in tools/book-pages/:

    python3 tools/build_book_pages.py

Where the words come from:
  - The top of each page (cover, title, description, bullets, pages, size, Amazon link) is copied
    from the book's card in index.html, so the card stays the one place to change those.
  - Everything below it (inside pictures, longer text, related books) comes from
    tools/book-pages/<id>.json. A book gets a page once it has a card and a JSON file.

What it writes:
  1. books/<slug>/index.html for each book.
  2. A "Look inside ..." link in the book's card in index.html and in the copies of the
     cards under printables/.
  3. The page's address in sitemap.xml (new addresses only; it leaves the dates of others alone).
  4. A version on every page's link to style.css (style.css?v=...), taken from the file's contents.
     Browsers keep the old style sheet for up to 4 hours, so a new version makes them fetch the new one.

The pictures are made separately (see "Book pages" in README.md):
  assets/img/books/<slug>-1.webp, -2, -3   three pages from inside the book, 700 px wide
  assets/img/books/<slug>-share.jpg        1200 x 630, shown when the link is shared

It needs only Python 3. Running it twice changes nothing.
"""
import datetime
import hashlib
import html
import json
import re
import struct
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SITE = "https://kitefernpress.com"
DATA = ROOT / "tools" / "book-pages"
IMG = ROOT / "assets" / "img" / "books"
COLLECTION_NAMES = {"puzzles": "Puzzles for grown-ups", "journals": "Memory journals",
                    "kids": "For kids", "care": "For caregivers"}


def fail(msg):
    sys.exit(f"build_book_pages: {msg}")


def esc(text):
    """Escape for HTML text and double-quoted attributes. Apostrophes stay readable."""
    return html.escape(text, quote=False).replace('"', "&quot;")


def grab(pattern, text, what, flags=re.S):
    m = re.search(pattern, text, flags)
    if not m:
        fail(f"couldn't find {what}")
    return m.group(1).strip()


def read_cards(page):
    """The book cards in index.html, by id."""
    cards = {}
    for m in re.finditer(r'<article class="book" id="([^"]+)" data-collection="([a-z]+)">(.*?)</article>', page, re.S):
        book_id, collection, body = m.groups()
        what = f'in the card "{book_id}"'
        h3 = re.search(r"<h3>(.*?) <small>(.*?)</small></h3>", body, re.S)
        if not h3:
            fail(f"couldn't find the title {what}")
        note = re.search(r'<p class="book-note">(.*?)</p>', body, re.S)
        cards[book_id] = {
            "id": book_id,
            "collection": collection,
            # These stay as HTML, exactly as the card has them.
            "img": grab(r"(<img [^>]*>)", body, f"the cover {what}"),
            "kicker": grab(r'<span class="book-kicker">(.*?)</span>', body, f"the kicker {what}"),
            "title": h3.group(1).strip(),
            "subtitle": h3.group(2).strip(),
            "desc": grab(r'<p class="book-desc">(.*?)</p>', body, f"the description {what}"),
            "points": re.findall(r"<li>(.*?)</li>", body, re.S),
            "note": note.group(1).strip() if note else "",
            "meta": grab(r'<p class="book-meta">(.*?)</p>', body, f"the page count {what}"),
            "href": grab(r'<a class="buy" href="([^"]*)"', body, f"the buy button {what}"),
            "arrow": grab(r'(<span class="when-live">.*?</svg>)', body, f"the buy button text {what}"),
        }
    return cards


def webp_size(path):
    """Width and height of a WebP file, so the page doesn't jump while pictures load."""
    b = path.read_bytes()[:40]
    if b[12:16] == b"VP8 ":
        w, h = struct.unpack("<HH", b[26:30])
        return w & 0x3FFF, h & 0x3FFF
    if b[12:16] == b"VP8L":
        n = struct.unpack("<I", b[21:25])[0]
        return (n & 0x3FFF) + 1, ((n >> 14) & 0x3FFF) + 1
    if b[12:16] == b"VP8X":
        return 1 + int.from_bytes(b[24:27], "little"), 1 + int.from_bytes(b[27:30], "little")
    fail(f"{path} isn't a WebP picture")


def structured_data(c, d, url):
    """Only facts that are on the page: no price, stock, rating or review."""
    text = lambda s: html.unescape(re.sub(r"<[^>]+>", "", s))
    pages = int(grab(r"(\d+) pages", c["meta"], f'the page count of {c["id"]}'))
    publisher = {"@type": "Organization", "@id": f"{SITE}/#org", "name": "Kitefern Press", "url": f"{SITE}/"}
    book = {
        "@type": "Book",
        "@id": f"{url}#book",
        "name": text(c["title"]),
        "alternativeHeadline": text(c["subtitle"]),
        "description": text(c["desc"]),
        "url": url,
        "image": f'{SITE}/{grab(chr(34) + "(assets/[^" + chr(34) + "]+)" + chr(34), c["img"], "cover path")}',
        "author": publisher,
        "publisher": {"@id": f"{SITE}/#org"},
        "inLanguage": "en-US",
        "numberOfPages": pages,
    }
    formats = [f for f in ("Hardcover", "Paperback") if f.lower() in c["meta"].lower()]
    if len(formats) == 1:
        book["bookFormat"] = f"https://schema.org/{formats[0]}"
    else:
        book["workExample"] = [{"@type": "Book", "name": text(c["title"]), "numberOfPages": pages,
                                "bookFormat": f"https://schema.org/{f}"} for f in formats]
    ages = re.search(r"Ages (\d+)(?:[–-](\d+)|\+)", c["kicker"])
    if ages:
        book["typicalAgeRange"] = f"{ages.group(1)}-{ages.group(2) or ''}"
    crumbs = {
        "@type": "BreadcrumbList",
        "itemListElement": [
            {"@type": "ListItem", "position": 1, "name": "Our books", "item": f"{SITE}/#books"},
            {"@type": "ListItem", "position": 2, "name": text(c["title"]), "item": url},
        ],
    }
    data = json.dumps({"@context": "https://schema.org", "@graph": [crumbs, book]}, ensure_ascii=False, indent=2)
    return data.replace("</", "<\\/").replace("\n", "\n  ")


def body_html(blocks):
    out = []
    for block in blocks:
        (tag, value), = block.items()
        if tag in ("h2", "p"):
            out.append(f"          <{tag}>{esc(value)}</{tag}>")
        elif tag == "ul":
            items = "\n".join(f"            <li>{esc(v)}</li>" for v in value)
            out.append(f"          <ul>\n{items}\n          </ul>")
        else:
            fail(f'unknown block "{tag}"')
    return "\n".join(out)


def link_card(href, who, pick, go):
    return (f'          <li><a href="{href}"><span class="who">{who}</span>'
            f'<span class="pick">{pick}</span><span class="go">{go}</span></a></li>')


def build_page(c, d, cards, data):
    url = f'{SITE}/books/{d["slug"]}/'
    title, seo = c["title"], esc(d["seo_title"])
    figures = []
    for n, pic in enumerate(d["inside"], 1):
        name = f'{d["slug"]}-{n}.webp'
        w, h = webp_size(IMG / name)
        figures.append(f"""          <figure>
            <img src="/assets/img/books/{name}" alt="{esc(pic["alt"])}" width="{w}" height="{h}" loading="lazy" decoding="async">
            <figcaption>{esc(pic["caption"])}</figcaption>
          </figure>""")
    if not (IMG / f'{d["slug"]}-share.jpg').exists():
        fail(f'assets/img/books/{d["slug"]}-share.jpg is missing')
    f = d["free"]
    related = [link_card(f["href"], esc(f["who"]), esc(f["pick"]), esc(f["go"]))]
    for r in d["related"]:
        if r in cards and r in data:
            related.append(link_card(f'/books/{data[r]["slug"]}/', cards[r]["title"], cards[r]["subtitle"], "See the book"))
    cover = c["img"].replace('src="assets/', 'src="/assets/').replace(' loading="lazy"', "")
    points = "\n".join(f"              <li>{p}</li>" for p in c["points"])
    note = f'\n            <p class="book-note">{c["note"]}</p>' if c["note"] else ""
    live = c["href"].startswith("http")
    affiliate = ('\n            <p class="affiliate-note">The buy button is an Amazon affiliate link. As an Amazon Associate, '
                 'Kitefern Press earns from qualifying purchases, at no extra cost to you. <a href="/#disclosure">Details</a></p>'
                 if live else "")
    figures_html, related_html = "\n".join(figures), "\n".join(related)
    return f"""<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>{seo} | Kitefern Press</title>
  <meta name="description" content="{esc(d["meta"])}">
  <link rel="canonical" href="{url}">
  <meta name="theme-color" content="#faf6ee">

  <link rel="icon" href="/assets/img/favicon.svg" type="image/svg+xml">
  <link rel="icon" href="/assets/img/favicon-32.png" sizes="32x32" type="image/png">
  <link rel="apple-touch-icon" href="/assets/img/apple-touch-icon.png">

  <meta property="og:type" content="website">
  <meta property="og:site_name" content="Kitefern Press">
  <meta property="og:title" content="{seo}">
  <meta property="og:description" content="{esc(d["meta"])}">
  <meta property="og:url" content="{url}">
  <meta property="og:image" content="{SITE}/assets/img/books/{d["slug"]}-share.jpg">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta property="og:image:alt" content="The cover of {title} with two of its inside pages">
  <meta name="twitter:card" content="summary_large_image">

  <link rel="preload" href="/assets/fonts/fraunces-var.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="preload" href="/assets/fonts/source-sans-400-normal.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="stylesheet" href="/assets/css/style.css">

  <script type="application/ld+json">
  {structured_data(c, d, url)}
  </script>
  <script src="/assets/js/main.js" defer></script>
</head>
<body>
  <!-- Built by tools/build_book_pages.py. Change the book's card in /index.html or tools/book-pages/{c["id"]}.json, then run it again. -->
  <a class="skip-link" href="#main">Skip to content</a>

  <header class="site-header">
    <div class="wrap">
      <a class="brand" href="/" aria-label="Kitefern Press home">
        <img src="/assets/img/favicon.svg" alt="" width="40" height="40">
        <span class="brand-name">Kitefern <em>Press</em></span>
      </a>
      <nav class="site-nav" aria-label="Main">
        <a href="/puzzles/">Free puzzles</a>
        <a href="/#gifts">Gift guide</a>
        <a href="/#about">About</a>
        <a href="/#contact">Contact</a>
        <a class="nav-cta" href="/#books">Our books</a>
      </nav>
    </div>
  </header>

  <main id="main">
    <section class="section book-page" aria-labelledby="page-title">
      <div class="wrap">
        <p class="crumbs"><a href="/#books">Our books</a> <span aria-hidden="true">/</span> {COLLECTION_NAMES[c["collection"]]}</p>

        <article class="book book-top" id="{c["id"]}" data-collection="{c["collection"]}">
          <div class="book-cover">
            {cover}
          </div>
          <div class="book-body">
            <span class="book-kicker">{c["kicker"]}</span>
            <h1 id="page-title">{title} <small>{c["subtitle"]}</small></h1>
            <p class="book-desc">{c["desc"]}</p>
            <ul class="book-points">
{points}
            </ul>{note}
            <p class="book-meta">{c["meta"]}</p>
            <a class="buy" href="{c["href"]}" target="_blank" rel="sponsored noopener">
              {c["arrow"]}
            </a>{affiliate}
          </div>
        </article>

        <div class="section-head section-head-sub">
          <h2>Look inside</h2>
        </div>
        <div class="print-pages">
{figures_html}
        </div>

        <div class="print-text">
{body_html(d["body"])}
        </div>

        <div class="section-head section-head-sub print-more">
          <h2>Try one free, or keep browsing</h2>
        </div>
        <ul class="gift-list print-list">
{related_html}
        </ul>
      </div>
    </section>
  </main>

  <footer class="site-footer">
    <div class="wrap">
      <div class="footer-top">
        <div>
          <a class="brand" href="/" aria-label="Kitefern Press home">
            <img src="/assets/img/favicon.svg" alt="" width="40" height="40">
            <span class="brand-name">Kitefern <em>Press</em></span>
          </a>
          <p class="tagline">Large print puzzle books, kids' activity books and guided memory journals.</p>
        </div>
        <ul class="footer-nav">
          <li><a href="/#books">Books</a></li>
          <li><a href="/puzzles/">Free puzzles</a></li>
          <li><a href="/#gifts">Gift guide</a></li>
          <li><a href="/#about">About</a></li>
          <li><a href="/#contact">Contact</a></li>
          <li><a href="/#privacy">Privacy</a></li>
        </ul>
      </div>
      <p class="copyright">© <span id="year">2026</span> Kitefern Press. All rights reserved. <a href="/#disclosure">Affiliate disclosure</a></p>
    </div>
  </footer>
</body>
</html>
"""


def link_cards(path, cards, data, prefix):
    """Put a "Look inside ..." link in each card of a book that has a page.

    The link is its own line, never inside <h3>: the tap counter's Worker reads the
    book titles from "<h3>Title" on the home page.
    """
    page = path.read_text()

    def add(m):
        block = re.sub(r'\n *<p class="book-more">.*?</p>', "", m.group(0))
        if m.group(1) not in data or m.group(1) not in cards:
            return block
        c, slug = cards[m.group(1)], data[m.group(1)]["slug"]
        anchor = re.search(r'\n( *)<p class="book-(?:note|meta)">', block)
        line = f'\n{anchor.group(1)}<p class="book-more"><a href="{prefix}books/{slug}/">Look inside {c["title"]}</a></p>'
        return block[:anchor.start()] + line + block[anchor.start():]

    new = re.sub(r'<article class="book" id="([^"]+)".*?</article>', add, page, flags=re.S)
    if new != page:
        path.write_text(new)


def update_sitemap(slugs):
    path = ROOT / "sitemap.xml"
    xml, today = path.read_text(), datetime.date.today().isoformat()
    new = "".join(f"  <url>\n    <loc>{SITE}/books/{s}/</loc>\n    <lastmod>{today}</lastmod>\n  </url>\n"
                  for s in slugs if f"<loc>{SITE}/books/{s}/</loc>" not in xml)
    if new:
        at = xml.find(f"  <url>\n    <loc>{SITE}/printables/")
        if at == -1:
            at = xml.index("</urlset>")
        path.write_text(xml[:at] + new + xml[at:])


def stamp_styles():
    """Put the style sheet's current version on every page's link to it."""
    version = hashlib.sha256((ROOT / "assets" / "css" / "style.css").read_bytes()).hexdigest()[:8]
    for path in sorted(ROOT.rglob("*.html")):
        text = path.read_text(encoding="utf-8")
        new = re.sub(r'(href="[^"]*assets/css/style\.css)(\?v=\w+)?"', rf'\g<1>?v={version}"', text)
        if new != text:
            path.write_text(new, encoding="utf-8")


def main():
    index = ROOT / "index.html"
    cards = read_cards(index.read_text())
    data = {p.stem: json.loads(p.read_text()) for p in sorted(DATA.glob("*.json"))}
    for book_id in data:
        if book_id not in cards:
            fail(f"tools/book-pages/{book_id}.json has no card in index.html")
    done = []
    for book_id, c in cards.items():
        if book_id not in data:
            print(f"No page yet for {html.unescape(c['title'])} (no tools/book-pages/{book_id}.json)")
            continue
        d = data[book_id]
        dest = ROOT / "books" / d["slug"] / "index.html"
        dest.parent.mkdir(parents=True, exist_ok=True)
        dest.write_text(build_page(c, d, cards, data))
        done.append(d["slug"])
    link_cards(index, cards, data, "")
    for p in sorted((ROOT / "printables").glob("*/index.html")):
        link_cards(p, cards, data, "/")
    update_sitemap(done)
    stamp_styles()
    print(f"Built {len(done)} book pages.")


if __name__ == "__main__":
    main()
