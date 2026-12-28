# kitefernpress.com

The website for Kitefern Press. It's plain HTML and CSS with no build step and no framework. The only analytics is Cloudflare Web Analytics, which counts visits without cookies (see "See how many people visit" below), plus a small counter of Buy button taps per book (see "See which books people tap toward Amazon").

```
index.html          the home page, with a card for every book
books/              one page per book, built by tools/build_book_pages.py (see "Book pages" below)
404.html            "page not found" page
CNAME               tells GitHub Pages to serve the site at kitefernpress.com
.nojekyll           tells GitHub Pages to serve files exactly as they are
wrangler.jsonc, .assetsignore, _redirects, _headers  settings for hosting on Cloudflare (see "Hosting on Cloudflare" below)
robots.txt, sitemap.xml
google936d7885552b2f7a.html  proves to Google Search Console that this site is yours, keep it
assets/css/style.css
assets/js/main.js   book filters, "Coming soon" buttons, Buy tap counting (the site still works without it)
workers/tap-counter/ the Cloudflare Worker that counts Buy button taps (runs on Cloudflare, not GitHub Pages)
assets/js/games.js  the free puzzles you can play on /puzzles/ (word search, sudoku, whodunits, logic grid, maze, escape room)
puzzles/index.html  free puzzles page: playable puzzles at the top, picture puzzles with answers below
printables/         free printables, one page per topic, each with a PDF in assets/printables/ and pictures in
                    assets/img/printables/; the book cards on them are copies of the cards in index.html
assets/fonts/       Fraunces + Source Sans 3, self-hosted (SIL Open Font License)
assets/img/covers/  the 23 front covers (640 px WebP)
assets/img/         favicon, app icon, logo, social-share image
```

---

## 1. Add an Amazon link when a book goes live

1. Open `index.html` and search for the book's id (list below).
2. A few lines under it, find `<a class="buy" href=""`.
3. Paste the link between the quotes:
   `<a class="buy" href="https://amzn.to/3AbCdEf" target="_blank" rel="sponsored noopener">`
4. Save, commit and push. The button switches from **Coming soon to Amazon** to **Buy on Amazon** on its own.

| Book | id to search for |
|---|---|
| Remember When (live) | `remember-when` |
| Porch Light Christmas Word Search (live) | `porch-light-christmas` |
| Remember When, Volume 2 (live; the id keeps its old Porch Light name) | `porch-light-word-search-2` |
| Porch Light Sudoku (live) | `porch-light-sudoku` |
| Grandma's Kitchen Table Stories (live) | `grandmas-kitchen-table-stories` |
| Grandpa's Front Porch Stories (live) | `grandpas-front-porch-stories` |
| Mom's Kitchen Table Stories (live) | `moms-kitchen-table-stories` |
| Dad's Front Porch Stories (live) | `dads-front-porch-stories` |
| Maze Quest (live; the renamed Kite Trail Mazes) | `maze-quest` |
| Kite Trail Christmas (live) | `kite-trail-christmas` |
| Kite Trail Mazes Jr. (live) | `kite-trail-mazes-jr` |
| Caregiver Daily Log Book (live) | `caregiver-daily-log-book` |
| Porch Light Christmas Logic Puzzles (live) | `porch-light-christmas-logic-puzzles` |
| The Countdown Chronicle (live) | `the-countdown-chronicle` |
| The Midnight Countdown (live) | `the-midnight-countdown` |
| Kite Trail Would You Rather? Christmas Edition (live) | `kite-trail-would-you-rather-christmas` |
| Kite Trail Escape Rooms (live) | `kite-trail-escape-rooms` |
| Kite Trail Easter Egg Hunt (live) | `kite-trail-easter-egg-hunt` |
| Pocket Case Files (live) | `pocket-case-files` |
| Porch Light Valentine's Word Search (live) | `porch-light-valentines-word-search` |
| Porch Light Cozy Case Files (live) | `porch-light-cozy-case-files` |
| The Lost Cat Trail (live) | `the-lost-cat-trail` |
| The Lying Page (live) | `the-lying-page` |

Each book also has its own shareable link, for example `https://kitefernpress.com/#maze-quest`.

Affiliate notes:
- Get the link from Amazon Associates (the SiteStripe bar on the product page), or use the format `https://www.amazon.com/dp/ASIN?tag=YOURTAG-20`.
- Add `kitefernpress.com` to the website list in your Associates account.
- Keep the disclosure in the footer. It's already there.
- The site doesn't show prices on purpose. Amazon's Associates rules don't allow prices that are copied by hand and can go out of date.
- Don't buy your own books through your own affiliate link.

---

## 2. Put the site on GitHub Pages

1. On GitHub, create a new **public** repository, for example `kitefernpress.com`. Don't add a README; this folder already has one.
2. In Terminal:

   ```bash
   cd ~/Downloads/"Kitefern Press KDP"/Website
   git init
   git add .
   git commit -m "Launch kitefernpress.com"
   git branch -M main
   git remote add origin https://github.com/YOUR-USERNAME/kitefernpress.com.git
   git push -u origin main
   ```

3. In the repo, go to **Settings → Pages**:
   - **Source:** Deploy from a branch
   - **Branch:** `main`, folder `/ (root)`. Click **Save**.
   - **Custom domain:** `kitefernpress.com` (the `CNAME` file fills this in). Click **Save**.
4. Recommended: verify the domain so nobody else can claim it on GitHub. Go to your GitHub profile's **Settings → Pages → Add a domain**, enter `kitefernpress.com`, and add the TXT record it gives you in Cloudflare.

---

## 3. Point the domain at GitHub with Cloudflare

If you bought the domain somewhere other than Cloudflare, first add it to Cloudflare and change the nameservers at your registrar to the two Cloudflare gives you.

Then go to **Cloudflare → kitefernpress.com → DNS → Records**. Delete any parking records for `@` or `www`, and add these:

| Type | Name | Content | Proxy status |
|---|---|---|---|
| A | `@` | `185.199.108.153` | DNS only (grey cloud) |
| A | `@` | `185.199.109.153` | DNS only |
| A | `@` | `185.199.110.153` | DNS only |
| A | `@` | `185.199.111.153` | DNS only |
| AAAA | `@` | `2606:50c0:8000::153` | DNS only |
| AAAA | `@` | `2606:50c0:8001::153` | DNS only |
| AAAA | `@` | `2606:50c0:8002::153` | DNS only |
| AAAA | `@` | `2606:50c0:8003::153` | DNS only |
| CNAME | `www` | `YOUR-USERNAME.github.io` | DNS only |

(The IPs come from GitHub's docs: https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site/managing-a-custom-domain-for-your-github-pages-site)

Next:
1. Go back to **GitHub → Settings → Pages**. Wait until the DNS check passes. This usually takes minutes, but it can take up to 24 hours.
2. Tick **Enforce HTTPS** as soon as it's available. GitHub issues the certificate for free.
3. Visit `https://kitefernpress.com` and `https://www.kitefernpress.com`. Both should load the site.

**Should I turn on the orange cloud (Cloudflare proxy)?** It's optional. Leaving it on **DNS only** is the most reliable setup, because GitHub handles HTTPS and renews its own certificate. If you want Cloudflare's caching or its free Web Analytics:
- Turn the proxy on only **after** HTTPS works on GitHub.
- Set **SSL/TLS → Overview → Full (strict)**. Never use "Flexible", which causes an endless redirect loop.
- GitHub's Pages settings may then show a DNS warning, and its certificate renewals can sometimes fail. If the site ever shows a certificate error, switch the records back to DNS only.

---

## Hosting on Cloudflare (prepared, not switched on)

GitHub Pages still serves the site. These files let Cloudflare serve the same folder instead, and GitHub Pages ignores
what they say:

- `wrangler.jsonc` tells Cloudflare to publish this folder as it is, with `404.html` for unknown addresses.
- `.assetsignore` lists what must not be published (tools, this README and so on). Everything else in the repo is
  public, so add any new non-website file or folder there.
- `_redirects` keeps the Search Console proof file at its exact address and sends addresses typed without the last
  slash to the right page. A new top-level section needs a line there too.
- `_headers` lets browsers reuse pictures and fonts for 4 hours. Pages, styles and scripts are checked on every visit.

The domain is attached in the Cloudflare account, not in these files, so merging them changes nothing for visitors.
To try it on your Mac: `npx wrangler dev`.

---

## 4. Set up hello@kitefernpress.com (free, forwards to Gmail)

1. **Cloudflare → kitefernpress.com → Email → Email Routing → Get started.**
2. Create the custom address `hello` and set the destination to your Gmail address.
3. Open the verification email Cloudflare sends to Gmail and confirm it.
4. When Cloudflare offers to add the MX and TXT (SPF) records, click **Add records and enable**. These records don't affect the website.
5. Test it by sending an email to hello@kitefernpress.com from another account.

Email Routing only *receives* mail. To reply *as* hello@kitefernpress.com from Gmail, you need an outgoing mail (SMTP) service added under Gmail's "Send mail as". That's optional. Replying from your Gmail address works fine.

---

## Free puzzles you can play (/puzzles/)

The top of `puzzles/index.html` has six puzzles people can play in the browser. All of them are written for
Kitefern Press, and each one ends with a link to the matching book. They run entirely in the visitor's
browser: nothing is sent or saved.

- Link straight to one, for example in an Instagram or Pinterest post: `https://kitefernpress.com/puzzles/#play-word-search`,
  `#play-sudoku`, `#play-whodunit`, `#play-logic-grid`, `#play-maze` or `#play-escape-room`.
- To change the content, edit the data near the top of each section in `assets/js/games.js`
  (word search grids and word lists, the three sudoku puzzles with their solutions, the whodunit cases).
  The logic grid clues and the escape room notes are in `puzzles/index.html`.
- A new word search grid must contain each word exactly once. A new sudoku must have one solution.
  The maze makes a new random maze every time, so it needs no upkeep.

## Preview on your Mac

```bash
cd ~/Downloads/"Kitefern Press KDP"/Website
python3 -m http.server 8000
```
Then open http://localhost:8000.

## Adding a new book later

When a new Kitefern Press book goes live on Amazon, add it with the script (it needs Python 3 and Pillow):

1. Copy one of the files in `tools/books/` to `tools/books/<book-id>.json` and fill it in from the book's
   listing kit: ASIN, title, subtitle, collection (`puzzles`, `journals`, `kids` or `care`), a short
   description in fresh words, three bullet points, page count and trim size. `after` is the id of the card
   it should sit after.
2. Run it with the book's front cover:

   ```bash
   python3 tools/add_book.py tools/books/<book-id>.json --cover "path/to/front cover.jpg"
   ```

   It saves a 640 px WebP cover, adds the card with the affiliate link
   `https://www.amazon.com/dp/ASIN?tag=kitefernpress-20`, and updates the filter counts, the
   "N books" line, `sitemap.xml` and the book table above.
3. Preview it (see above), then commit on a branch and open a pull request.

The script refuses books that are already on the page, and books whose author isn't Kitefern Press:
the couples game books by Prasanna Mainali stay off this site.

To do it by hand instead: save a 640 px wide cover as `.webp` in `assets/img/covers/`, copy an existing
`<article class="book">…</article>` block, change the `id`, image, text and `data-collection`, update the
`<span class="count">` numbers and the "N books" line, and update `<lastmod>` in `sitemap.xml`.

---

## Book pages (/books/)

Each book has a page of its own, for example `https://kitefernpress.com/books/maze-quest/`. That's the link to use in
pins, posts and emails about a book. The tap counter counts the Buy buttons there under the same book ids.

The pages are built, so don't edit `books/.../index.html` by hand:

- **Title, description, bullets, page count, Amazon link:** change the book's card in `index.html`.
- **Longer text, picture captions, related books:** change `tools/book-pages/<book-id>.json`.
- Then run `python3 tools/build_book_pages.py`. It rebuilds every page, puts a "Look inside" link in the book's card and
  adds new pages to `sitemap.xml`. It needs only Python 3.

Run the same script after any change to `assets/css/style.css`. It puts a new version on every page's link to the file, so
people who visited in the last few hours see the change at once instead of the old look.

To give a new book a page, add its card first, then `tools/book-pages/<book-id>.json` (copy another one), and save these in
`assets/img/books/`, named after the `slug` in the JSON file:

- `<slug>-1.webp`, `-2` and `-3`: three pages from inside the book, 700 px wide. Pick pages that give no answers away.
- `<slug>-share.jpg`: 1200 × 630, the picture people see when the link is shared.

Keep prices, ratings and "in stock" off these pages and out of their data for Google. Don't move the "Look inside" link
into the card's `<h3>`: the tap counter reads the book titles from there.

---

## See how many people visit (Cloudflare Web Analytics, free)

Visitor counts come from Cloudflare Web Analytics. Because the Cloudflare proxy (orange cloud) is on for kitefernpress.com, Cloudflare adds its small analytics script to every page by itself, so there's nothing to add to the HTML. Don't paste the snippet into the pages too, or every visit gets counted twice.

It sets no cookies and doesn't follow visitors to other sites. It only counts a visit when a real browser loads the page, so search engine crawlers and most bots don't show up. Visitors with some ad blockers (Brave, uBlock and the like) aren't counted, and the "lite" setting leaves out visitors from the EU.

To check visitors, open the Cloudflare dashboard (it works in a phone browser too) and go to **Web Analytics → kitefernpress.com**. It shows visits, page views, top pages, where visitors came from and their countries.

If you ever turn the proxy off (grey cloud), the automatic script stops. Then copy the snippet from **Web Analytics → kitefernpress.com → Manage site** and paste it just before `</body>` in `index.html`, `puzzles/index.html` and `404.html`.

---

## See which books people tap toward Amazon (free)

Every **Buy on Amazon** tap is counted per book by a small Cloudflare Worker (`workers/tap-counter/`) that runs at `kitefernpress.com/t/...`. The page sends the book's id with `navigator.sendBeacon`, so the Amazon link still opens straight away. It stores one number per book per day and nothing about the visitor: no cookies, no IP addresses.

To read the counts, open your private stats link (it ends in `/t/stats?key=...`; keep it to yourself and bookmark it on your phone). It lists every book with taps today, in the last 7 and 30 days and all time, busiest first. Days are Hawaii time. Add `&format=json` to the link for the raw numbers. Without the right key the page says "Not found".

Good to know:
- New books are counted automatically: the Worker reads the list of books from the live home page.
- A tap is a click toward Amazon, not a sale. Amazon Associates still shows what actually sold.
- Repeat taps by the same visitor on the same book within 30 minutes count once, obvious bots are ignored and each book counts at most 1,000 taps a day.
- Visitors whose browser blocks it, or who have JavaScript off, aren't counted. Their link still works.
- It runs on Cloudflare's free plan (Workers and D1), far under the free limits.
- If the proxy is ever turned off (grey cloud), the counter stops, but the Buy buttons keep working.
