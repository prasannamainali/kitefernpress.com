#!/usr/bin/env python3
"""Add one live KDP book to kitefernpress.com.

Run it from the repo root after a book goes live on Amazon:

    python3 tools/add_book.py tools/books/the-midnight-countdown.json --cover path/to/front-cover.jpg

Before the Amazon page is live, leave "asin" empty ("") to add the card as
"Coming soon": the buy button stays a grey "Coming soon to Amazon" label and
the card sits after the books you can buy. Once the book is live, put the ASIN
in the JSON and run the script again with --skip-cover: it fills in the
affiliate link and switches the badge to "Now on Amazon".

What it does:
  1. Saves the cover as a 640 px wide WebP in assets/img/covers/<id>.webp (needs Pillow).
  2. Adds an <article class="book"> card to index.html, after the book named in "after"
     (or at the end of the grid), with the Amazon affiliate link
     https://www.amazon.com/dp/<ASIN>?tag=<tag>.
  3. Updates the filter counts, the "N paperbacks" line, sitemap.xml <lastmod>
     and the book table in README.md.

It refuses to add a book that is already on the page (unless it is only
filling in the link of a "Coming soon" card), or a book whose author isn't
Kitefern Press (the couples books by Prasanna
Mainali stay off this site).

The JSON file looks like this (see tools/books/ for real examples):

{
  "id": "the-midnight-countdown",
  "asin": "B0HRX29W27",
  "author": "Kitefern Press",
  "collection": "kids",                 # puzzles | journals | kids | care
  "after": "kite-trail-christmas",       # optional: id of the card to insert after
  "kicker": "New Year's Eve family game book · Ages 6+",
  "title": "The Midnight Countdown",
  "subtitle": "A New Year's Eve Family Game Book",
  "alt": "Cover of The Midnight Countdown: A New Year's Eve Family Game Book",
  "description": "One or two sentences, written fresh for the site.",
  "points": ["three", "short", "bullets"],
  "pages": 70,
  "trim": "8.5 × 11 in",
  "note": "optional small print, e.g. 'An organizing tool, not medical advice.'"
}
"""
import argparse
import datetime
import html
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
INDEX = ROOT / "index.html"
SITEMAP = ROOT / "sitemap.xml"
README = ROOT / "README.md"
COVERS = ROOT / "assets" / "img" / "covers"

AFFILIATE_TAG = "kitefernpress-20"
SITE_AUTHOR = "Kitefern Press"
COLLECTIONS = ("puzzles", "journals", "kids", "care")
NUMBER_WORDS = ["Zero", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine",
                "Ten", "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen",
                "Seventeen", "Eighteen", "Nineteen", "Twenty", "Twenty-one", "Twenty-two",
                "Twenty-three", "Twenty-four", "Twenty-five", "Twenty-six", "Twenty-seven",
                "Twenty-eight", "Twenty-nine", "Thirty"]
ARROW = ('<span class="when-live">Buy on Amazon</span><svg viewBox="0 0 20 20" fill="none" '
         'stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" '
         'aria-hidden="true"><path d="M7 4h9v9M16 4 5 15"/></svg>')


def fail(msg):
    sys.exit(f"add_book: {msg}")


def esc(text):
    """Escape &, < and > (and double quotes, for attributes). Apostrophes stay readable."""
    return html.escape(text, quote=False).replace('"', "&quot;")


def save_cover(src, book_id):
    try:
        from PIL import Image
    except ImportError:
        fail("Pillow is needed for the cover (pip install Pillow), or pass --skip-cover "
             "and save a 640 px wide WebP yourself.")
    im = Image.open(src).convert("RGB")
    w, h = im.size
    out = im.resize((640, round(h * 640 / w)), Image.LANCZOS)
    dest = COVERS / f"{book_id}.webp"
    out.save(dest, "WEBP", quality=80, method=6)
    return out.size[1]


def buy_href(b):
    return f"https://www.amazon.com/dp/{b['asin']}?tag={AFFILIATE_TAG}" if b["asin"] else ""


def badge(b):
    return '<span class="badge new">Now on Amazon</span>' if b["asin"] else '<span class="badge">Coming soon</span>'


def card(b, height):
    points = "\n".join(f"                <li>{esc(p)}</li>" for p in b["points"])
    note = f'\n              <p class="book-note">{esc(b["note"])}</p>' if b.get("note") else ""
    return f"""
          <!-- ===== {esc(b['title'])} (ASIN {b['asin'] or 'not yet known'}; added {datetime.date.today():%b %Y}) ===== -->
          <article class="book" id="{b['id']}" data-collection="{b['collection']}">
            <div class="book-cover">
              {badge(b)}
              <img src="assets/img/covers/{b['id']}.webp" alt="{esc(b['alt'])}" width="640" height="{height}" loading="lazy" decoding="async">
            </div>
            <div class="book-body">
              <span class="book-kicker">{esc(b['kicker'])}</span>
              <h3>{esc(b['title'])} <small>{esc(b['subtitle'])}</small></h3>
              <p class="book-desc">{esc(b['description'])}</p>
              <ul class="book-points">
{points}
              </ul>{note}
              <p class="book-meta">Paperback · {b['pages']} pages · {esc(b['trim'])}</p>
              <a class="buy" href="{buy_href(b)}" target="_blank" rel="sponsored noopener">
                {ARROW}
              </a>
            </div>
          </article>
"""


def insert_card(page, b, block):
    if b.get("after"):
        start = page.find(f'id="{b["after"]}"')
        if start == -1:
            fail(f'no book with id "{b["after"]}" to insert after')
        end = page.index("</article>", start) + len("</article>\n")
        return page[:end] + block + page[end:]
    grid_end = page.index("</article>\n        </div>\n      </div>\n    </section>")
    end = grid_end + len("</article>\n")
    return page[:end] + block + page[end:]


def update_counts(page):
    books = re.findall(r'<article class="book" id="[^"]+" data-collection="([a-z]+)"', page)
    total = len(books)
    page = re.sub(r'(data-filter="all"[^>]*>All books <span class="count">)\d+',
                  rf"\g<1>{total}", page)
    for c in COLLECTIONS:
        page = re.sub(rf'(data-filter="{c}"[^<]*<span class="count">)\d+',
                      rf"\g<1>{books.count(c)}", page)
    word = NUMBER_WORDS[total] if total < len(NUMBER_WORDS) else str(total)
    page = re.sub(r"<p>[A-Za-z-]+ paperbacks in four collections\.",
                  f"<p>{word} paperbacks in four collections.", page)
    return page, total


def go_live(page, b):
    """Fill in the Amazon link of a card that was added as "Coming soon"."""
    start = page.index(f'id="{b["id"]}"')
    end = page.index("</article>", start)
    block = page[start:end]
    if 'class="buy" href=""' not in block:
        fail(f'{b["title"]} is already on the site with a link')
    new = block.replace('class="buy" href=""', f'class="buy" href="{buy_href(b)}"', 1)
    new = new.replace('<span class="badge">Coming soon</span>', badge(b), 1)
    page = page[:start] + new + page[end:]
    page = re.sub(rf"(<!-- ===== [^\n]*\(ASIN )not yet known(; added [^)]*\) ===== -->\n\s*<article class=\"book\" id=\"{b['id']}\")",
                  rf"\g<1>{b['asin']}\g<2>", page)
    INDEX.write_text(page)

    today = datetime.date.today().isoformat()
    SITEMAP.write_text(re.sub(r"<lastmod>[^<]*</lastmod>", f"<lastmod>{today}</lastmod>",
                              SITEMAP.read_text(), count=1))
    README.write_text(README.read_text().replace(f"| {b['title']} (coming soon) |", f"| {b['title']} (live) |"))
    print(f'{b["title"]} is now live on the site ({b["asin"]}).')
    print(f'Link: {buy_href(b)}')


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("book", help="path to the book's JSON file")
    ap.add_argument("--cover", help="front cover image (JPG/PNG/WebP)")
    ap.add_argument("--skip-cover", action="store_true",
                    help="cover is already saved as assets/img/covers/<id>.webp")
    a = ap.parse_args()

    b = json.loads(Path(a.book).read_text())
    b.setdefault("asin", "")
    b["asin"] = b["asin"].strip()
    for k in ("id", "author", "collection", "kicker", "title", "subtitle", "alt",
              "description", "points", "pages", "trim"):
        if not b.get(k):
            fail(f'"{k}" is missing from {a.book}')
    if b["author"].strip() != SITE_AUTHOR:
        fail(f'author is "{b["author"]}", and only {SITE_AUTHOR} books go on this site')
    if b["asin"] and not re.fullmatch(r"[A-Z0-9]{10}", b["asin"]):
        fail(f'"{b["asin"]}" does not look like an ASIN')
    if b["collection"] not in COLLECTIONS:
        fail(f'collection must be one of {", ".join(COLLECTIONS)}')
    if not re.fullmatch(r"[a-z0-9-]+", b["id"]):
        fail("id must be lowercase letters, digits and hyphens")

    page = INDEX.read_text()
    if b["asin"] and f'/dp/{b["asin"]}' in page:
        fail(f'{b["title"]} is already on the site')
    if f'id="{b["id"]}"' in page:
        if not b["asin"]:
            fail(f'{b["title"]} is already on the site as "Coming soon"')
        go_live(page, b)
        return

    if a.skip_cover:
        from PIL import Image  # only to read the height
        height = Image.open(COVERS / f'{b["id"]}.webp').size[1]
    elif a.cover:
        height = save_cover(a.cover, b["id"])
    else:
        fail("pass --cover <image> or --skip-cover")

    page = insert_card(page, b, card(b, height))
    page, total = update_counts(page)
    INDEX.write_text(page)

    today = datetime.date.today().isoformat()
    SITEMAP.write_text(re.sub(r"<lastmod>[^<]*</lastmod>", f"<lastmod>{today}</lastmod>",
                              SITEMAP.read_text(), count=1))

    readme = README.read_text()
    row = f"| {b['title']} ({'live' if b['asin'] else 'coming soon'}) | `{b['id']}` |"
    anchor = "\nEach book also has its own shareable link"
    if row not in readme and anchor in readme:
        table_end = readme.index(anchor)
        readme = readme[:table_end].rstrip("\n") + "\n" + row + "\n" + readme[table_end:]
    readme = re.sub(r"the \d+ front covers", f"the {total} front covers", readme)
    README.write_text(readme)

    print(f'Added {b["title"]} ({b["asin"] or "coming soon"}). The site now lists {total} books.')
    print(f'Link: {buy_href(b) or "none yet; add the ASIN and run again with --skip-cover"}')


if __name__ == "__main__":
    main()
