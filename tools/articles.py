#!/usr/bin/env python3
"""Fetch real articles for the Articles screen.

    python3 tools/articles.py            # refresh app/data/articles.js
    python3 tools/articles.py --dry      # fetch, print what would be written

The app is a reader, not a newsroom: it does not write or rewrite the
articles. It collects them from **The Conversation**, which publishes all
of its work under a Creative Commons Attribution/No Derivatives licence
(CC BY-ND 4.0). That licence allows free republication when:

  • the author and their institution are credited,
  • The Conversation is credited and linked,
  • the text is not edited.

So this script keeps The Conversation's words exactly as published. It only removes what
it cannot republish (photographs, which are separately licensed, and their
captions), keeps the paragraph and heading structure, and stores the
byline, date and canonical link next to the text. The reader shows that
credit and links back to the original. The US edition carries the deep
shelf; the UK/AU/Africa/CA editions (same Atom feeds, same licence,
globally numbered ids) top it up and add their unique sections. NZ
section feeds are not used: all six return the same entries.

For everyday reading across the web it also collects **Global Voices**
(globalvoices.org), published under CC BY 3.0 (attribution at the head
of the republished post, which the reader's byline carries). Only
Global Voices' own stories are republished: anything the feed marks as
a partner republication (partner texts Global Voices republishes under
a content partnership) is left out, because the CC BY licence covers
Global Voices' own work. Pictures, embeds and photo credits are left
out, and the change is stated on every Global Voices page.

For lower-level readers it also collects a short, hand-picked shelf from
**Simple English Wikipedia** (written "for everyone, such as children and
adults who are learning English"), whose text is published under the
Creative Commons Attribution/Share-Alike licence (CC BY-SA 4.0). That
licence allows republication, changes included, when:

  • Simple English Wikipedia is credited and the page is linked,
  • the authors are credited (a link to the page history does this),
  • the licence is named and linked, and any change is said.

Its pages come from the MediaWiki API as plain text. Pictures, tables,
reference lists and the closing link sections are left out, and so is any
bracket of non-Latin script with an Arabic letter in it (an Arabic name
in brackets), because the app shows Arabic only in its three sanctioned
places (AGENTS.md).
The reader says so on every Wikipedia page.

Each run writes one data file. Feeds are fetched per topic; a failed feed
is skipped. If a whole source returns nothing, its articles from the file
already on disk are kept; if every source fails, the old file is kept — a
build never publishes an empty reading room.

The site itself is static and offline-first, so the refresh runs in the
publish workflow (a daily schedule) rather than in the browser.
"""

from __future__ import annotations

import email.utils
import json
import re
import sys
import urllib.parse
import urllib.request
from datetime import datetime, timezone
from html.parser import HTMLParser
from pathlib import Path
from xml.etree import ElementTree as ET

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "app" / "data" / "articles.js"
ATOM = "{http://www.w3.org/2005/Atom}"

# The one taxonomy: every topic key the app knows, in chip order, with
# the label the app shows. The Conversation US sections are picked from
# it (FEEDS); every other source reuses the same keys, and the build
# stamps this table into the data file (meta.categories) so the app
# never keeps a second copy. Keys are stable addresses: a saved ?cat=
# link must keep meaning the same topic after the table grows.
CATEGORIES = [
    ("world", "World"),
    ("politics", "Politics"),
    ("business", "Business"),
    ("technology", "Science & Tech"),
    ("science", "Science"),
    ("health", "Health"),
    ("environment", "Environment"),
    ("education", "Education"),
    ("arts", "Culture"),
    ("books", "Books & Ideas"),
    ("ethics", "Ethics"),
    ("society", "Society"),
    ("history", "History"),
    ("sports", "Sports"),
]
# section slug on theconversation.com/us → the label the app shows
FEEDS = [(key, label) for key, label in CATEGORIES
         if key in ("world", "politics", "business", "technology", "health",
                    "environment", "education", "arts", "ethics")]
# Simple English Wikipedia: a fixed, hand-picked shelf for A2–B1 readers.
# The first 36 titles were checked live on 2026-12-13; the expansion was
# checked the same way on 2026-12-21 (exists, and 120–1,800 usable words
# after simple_blocks() — the bounds simple_article() enforces, so a
# title that grows past the cap later drops out on its own: "Electricity"
# did, reaching 1,999 usable words, and left the shelf). Canonical titles
# are used where a name redirects ("William Shakespeare", "Swimming",
# "Poetry"). Chosen for everyday, culture-wide topics. The topic keys
# reuse the taxonomy, so one index covers every source.
SIMPLE_WIKI = [
    ("Nile", "world"), ("Sahara", "world"), ("Petra", "world"),
    ("Great Pyramid of Giza", "world"), ("Ibn Battuta", "world"),
    ("Desert", "environment"), ("Water cycle", "environment"),
    ("Rain", "environment"), ("Weather", "environment"),
    ("Recycling", "environment"), ("Coral", "environment"),
    ("Honey bee", "environment"), ("Camel", "environment"),
    ("Date palm", "environment"), ("Earthquake", "environment"),
    ("Volcano", "environment"), ("Ocean", "environment"),
    ("Forest", "environment"), ("Climate change", "environment"),
    ("Photosynthesis", "science"), ("Moon", "science"),
    ("Gravity", "science"), ("Whale", "science"), ("Penguin", "science"),
    ("Elephant", "science"), ("Dog", "science"),
    ("Internet", "technology"), ("Mobile phone", "technology"),
    ("Robot", "technology"), ("Airplane", "technology"),
    ("Train", "technology"), ("Bicycle", "technology"),
    ("E-mail", "technology"), ("Television", "technology"),
    ("Physical exercise", "health"), ("Tooth", "health"),
    ("Honey", "health"), ("Physician", "health"), ("Hospital", "health"),
    ("Medicine", "health"), ("Food", "health"), ("Fruit", "health"),
    ("Vegetable", "health"),
    ("School", "education"), ("Library", "education"),
    ("One Thousand and One Nights", "arts"), ("Tea", "arts"),
    ("Bread", "arts"),
    ("Book", "books"), ("Novel", "books"), ("Poetry", "books"),
    ("Author", "books"), ("William Shakespeare", "books"),
    ("City", "society"), ("Village", "society"), ("Market", "society"),
    ("Family", "society"), ("Wedding", "society"), ("Clothing", "society"),
    ("Language", "society"),
    ("Roman Empire", "history"), ("Printing press", "history"),
    ("Association football", "sports"), ("Tennis", "sports"),
    ("Running", "sports"), ("Swimming", "sports"),
    ("Money", "business"), ("Bank", "business"), ("Trade", "business"),
]
SIMPLE_API = "https://simple.wikipedia.org/w/api.php"
SIMPLE_HOME = "https://simple.wikipedia.org/"
SIMPLE_NAME = "Simple English Wikipedia"
SIMPLE_LICENSE = "CC BY-SA 4.0"
SIMPLE_LICENSE_URL = "https://creativecommons.org/licenses/by-sa/4.0/"
SIMPLE_CHANGES = ("Pictures, tables, reference lists and link sections are left out, "
                  "and so are names in Arabic script in brackets. The rest of the text is unchanged.")
# Section headings that end the readable text: lists of links and notes.
SIMPLE_STOP = {
    "references", "related pages", "other websites", "notes", "sources",
    "gallery", "further reading", "external links", "see also",
    "bibliography", "footnotes", "citations", "other pages",
}
MAX_WORDS = 1800       # a longer page is left out, never cut short
ARABIC = re.compile("[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]")
CONVERSATION_LICENSE_URL = "https://creativecommons.org/licenses/by-nd/4.0/"

LABELS = dict(CATEGORIES)
PER_TOPIC = 6          # newest six per topic: enough to choose from, small enough to cache
TIMEOUT = 30
USER_AGENT = (
    "VOLISH/1.0 (+https://volish.nagdista.com; "
    "an offline reading app for Arabic speakers learning English)"
)

# An article's body, as blocks the reader can render without trusting HTML.
BLOCKS = {"p", "h2", "h3", "h4", "blockquote", "li"}
# Photographs carry their own licences; we never republish them, so neither
# the picture nor its caption enters the text.
SKIP = {"figure", "figcaption", "script", "style", "aside", "table", "svg", "noscript"}
BOILERPLATE = re.compile(
    r"^(read more|read more:|this article (is|was)|republish this article|"
    r"sign up|subscribe|donate|listen to|watch:)",
    re.I,
)


class Blocks(HTMLParser):
    """Turn one article's HTML into plain paragraphs and headings.

    Inline tags disappear (their words stay); links keep their text but not
    their href, because the reader shows the article, not a web page. Nothing
    is rewritten: whitespace is collapsed and entities decoded, which is
    presentation, not editing.
    """

    def __init__(self) -> None:
        super().__init__(convert_charrefs=True)
        self.blocks: list[dict[str, str]] = []
        self.buf: list[str] = []
        self.kind = ""
        self.skip = 0

    def handle_starttag(self, tag: str, attrs) -> None:
        tag = tag.lower()
        if tag in SKIP:
            self.skip += 1
            return
        if self.skip:
            return
        if tag == "br":
            self.buf.append(" ")
        elif tag in BLOCKS:
            self.flush()
            self.kind = "p" if tag == "li" else ("h2" if tag == "h4" else tag)

    def handle_startendtag(self, tag: str, attrs) -> None:
        if tag.lower() == "br" and not self.skip:
            self.buf.append(" ")

    def handle_endtag(self, tag: str) -> None:
        tag = tag.lower()
        if tag in SKIP:
            self.skip = max(0, self.skip - 1)
            return
        if not self.skip and tag in BLOCKS:
            self.flush()

    def handle_data(self, data: str) -> None:
        if not self.skip:
            self.buf.append(data)

    def flush(self) -> None:
        text = re.sub(r"[\s\u00a0\u200b\u00ad]+", " ", "".join(self.buf)).strip()
        kind, self.buf = self.kind, []
        self.kind = ""
        if not text or BOILERPLATE.match(text):
            return
        # A lone image credit or a stray symbol is not a paragraph.
        if kind == "p" and len(text) < 24 and not re.search(r"[.!?]$", text):
            return
        if self.blocks and self.blocks[-1]["text"] == text:
            return
        self.blocks.append({"t": kind or "p", "text": text})


def blocks_from(html_text: str) -> list[dict[str, str]]:
    parser = Blocks()
    parser.feed(html_text or "")
    parser.close()
    parser.flush()
    return parser.blocks


def plain(blocks: list[dict[str, str]]) -> str:
    return "\n\n".join(b["text"] for b in blocks)


def syllables(word: str) -> int:
    w = re.sub(r"[^a-z]", "", word.lower())
    if not w:
        return 0
    n = len(re.findall(r"[aeiouy]+", w))
    if w.endswith("e") and n > 1 and not w.endswith(("le", "ee", "ye")):
        n -= 1
    return max(1, n)


def reading_level(text: str) -> str:
    """A rough CEFR band from Flesch Reading Ease.

    The Conversation writes for curious adults, so most pieces land at
    B2–C2. The badge is an estimate, shown as one, not a promise.
    """
    sentences = [s for s in re.split(r"[.!?]+(?:\s|$)", text) if s.strip()]
    words = re.findall(r"[A-Za-z][A-Za-z'’-]*", text)
    if len(words) < 40 or not sentences:
        return "B2"
    per_sentence = len(words) / len(sentences)
    per_word = sum(syllables(w) for w in words) / len(words)
    score = 206.835 - 1.015 * per_sentence - 84.6 * per_word
    if score >= 75:
        return "A2"
    if score >= 65:
        return "B1"
    if score >= 55:
        return "B2"
    if score >= 45:
        return "C1"
    return "C2"


def clean(value: str) -> str:
    return re.sub(r"\s+", " ", re.sub(r"<[^>]+>", " ", value or "")).strip()


def get(url: str) -> bytes:
    request = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
    with urllib.request.urlopen(request, timeout=TIMEOUT) as response:
        return response.read()


def entry_article(entry: ET.Element, category: str, label: str, declared_level: str | None = None) -> dict | None:
    link = entry.find(f"{ATOM}link[@rel='alternate']")
    url = link.get("href", "") if link is not None else ""
    content = entry.findtext(f"{ATOM}content") or ""
    title = clean(entry.findtext(f"{ATOM}title") or "")
    summary = clean(entry.findtext(f"{ATOM}summary") or "")
    published = (entry.findtext(f"{ATOM}published") or "").strip()
    if not url or not title or not content:
        return None

    body = blocks_from(content)
    text = plain(body)
    words = re.findall(r"[A-Za-z][A-Za-z'’-]*", text)
    if len(words) < 120:
        return None

    authors = [clean(a.findtext(f"{ATOM}name") or "") for a in entry.findall(f"{ATOM}author")]
    authors = [a for a in authors if a]
    rights = clean(entry.findtext(f"{ATOM}rights") or "")
    ident = entry.findtext(f"{ATOM}id") or ""
    number = re.search(r"article/(\d+)", ident)
    slug = url.rstrip("/").rsplit("/", 1)[-1]
    article_id = number.group(1) if number else slug

    return {
        "id": article_id,
        "title": title,
        "summary": summary[:420],
        "category": category,
        "categoryName": label,
        "author": "; ".join(authors),
        "published": published,
        "url": url,
        "source": "The Conversation",
        "license": "CC BY-ND 4.0" if "Creative Commons" in rights else "All rights reserved",
        "licenseUrl": CONVERSATION_LICENSE_URL,
        # A source-declared level (a feed written for learners at a named
        # band) outranks the Flesch estimate; the estimate is the fallback.
        "level": declared_level or reading_level(text),
        "words": len(words),
        "minutes": max(1, round(len(words) / 200)),
        "body": body,
    }


def conv_feed_url(edition: str, slug: str) -> str:
    return f"https://theconversation.com/{edition}/{slug}/articles.atom"


# The edition plan (checked live 2026-12-21): the US edition carries the
# deep shelf; UK/AU/Africa/CA top it up at the same licence, deduped on
# the global numeric id. NZ's section feeds all return one identical
# list, and /global/ only redirects to legacy topics — neither is used.
CONV_EDITIONS = [
    ("us", PER_TOPIC, ["world", "politics", "business", "technology", "health",
                       "environment", "education", "arts", "ethics"]),
    ("uk", 3, ["world", "politics", "business", "technology", "health",
               "environment", "education", "arts"]),
    ("au", 2, ["arts", "business", "education", "environment", "health",
               "politics", "technology"]),
    ("africa", 2, ["arts", "business", "education", "environment", "health",
                   "politics", "technology"]),
    ("ca", 2, ["arts", "business", "education", "environment", "health",
               "politics", "technology"]),
]
# Sections only one edition publishes: (edition, feed slug, category, limit).
CONV_EXTRA = [
    ("au", "books", "books", 6),
    ("africa", "climate", "environment", 4),
    ("ca", "culture", "society", 4),
]


def fetch_topic(edition: str, slug: str, category: str, label: str, limit: int = PER_TOPIC) -> list[dict]:
    raw = get(conv_feed_url(edition, slug))
    root = ET.fromstring(raw)
    out = []
    for entry in root.findall(f"{ATOM}entry")[: limit * 2]:
        article = entry_article(entry, category, label)
        if article:
            out.append(article)
        if len(out) >= limit:
            break
    return out


# ── Simple English Wikipedia ────────────────────────────────────────
HEADING = re.compile(r"^(={2,6})\s*(.*?)\s*\1$")
# A bracket whose words hold Arabic script: "(النيل an-nīl)". Brackets do
# not nest in these extracts often; one level is matched, innermost first.
ARABIC_BRACKET = re.compile(r"\s*[(\[][^()\[\]]*[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF][^()\[\]]*[)\]]")


def strip_arabic(text: str) -> str:
    """Leave out bracketed Arabic-script names; nothing else is touched."""
    before = None
    while before != text:
        before = text
        text = ARABIC_BRACKET.sub("", text)
    return text.strip()


def simple_blocks(extract: str) -> list[dict[str, str]]:
    """Plain-text extract → reader blocks.

    "== Heading ==" lines become headings (level 2 → h2, deeper → h3); the
    readable text ends at the first link/notes section. A line that still
    holds Arabic script after its brackets are dropped is left out whole,
    as is a short line without an end mark (a caption or a list label).
    A heading with no paragraph under it is dropped too.
    """
    blocks: list[dict[str, str]] = []
    for raw in (extract or "").split("\n"):
        line = re.sub(r"[\s\u00a0\u200b\u00ad]+", " ", raw).strip()
        if not line:
            continue
        head = HEADING.match(line)
        if head:
            title = head.group(2).strip()
            if title.lower() in SIMPLE_STOP:
                break
            if blocks and blocks[-1]["t"] != "p":
                blocks.pop()
            blocks.append({"t": "h2" if len(head.group(1)) == 2 else "h3", "text": title})
            continue
        line = strip_arabic(line)
        if not line or ARABIC.search(line):
            continue
        if len(line) < 24 and not re.search(r"[.!?]$", line):
            continue
        if blocks and blocks[-1]["text"] == line:
            continue
        blocks.append({"t": "p", "text": line})
    while blocks and blocks[-1]["t"] != "p":
        blocks.pop()
    return blocks


def first_sentence(blocks: list[dict[str, str]]) -> str:
    """The deck under a Wikipedia title: its own opening sentence."""
    for b in blocks:
        if b["t"] == "p":
            m = re.match(r"(.+?[.!?])(\s|$)", b["text"])
            return (m.group(1) if m else b["text"])[:240]
    return ""


def simple_article(page: dict, category: str, label: str, declared_level: str | None = None) -> dict | None:
    """One API page (formatversion=2) → one article, or None to skip it."""
    if not page or page.get("missing") or page.get("invalid"):
        return None
    title = clean(page.get("title", ""))
    url = page.get("fullurl") or page.get("canonicalurl") or ""
    if not title or not url.startswith(SIMPLE_HOME):
        return None
    body = simple_blocks(page.get("extract", ""))
    text = plain(body)
    words = re.findall(r"[A-Za-z][A-Za-z'’-]*", text)
    if len(words) < 120 or len(words) > MAX_WORDS:
        return None
    revisions = page.get("revisions") or [{}]
    edited = revisions[0].get("timestamp") or page.get("touched") or ""
    return {
        "id": f"sw-{page.get('pageid')}",
        "title": title,
        "summary": first_sentence(body),
        "category": category,
        "categoryName": label,
        "author": f"{SIMPLE_NAME} contributors",
        "published": edited,
        "url": url,
        "historyUrl": url + "?action=history",
        "source": SIMPLE_NAME,
        "sourceKey": "simplewiki",
        "license": SIMPLE_LICENSE,
        "licenseUrl": SIMPLE_LICENSE_URL,
        "changes": SIMPLE_CHANGES,
        "level": declared_level or reading_level(text),
        "words": len(words),
        "minutes": max(1, round(len(words) / 200)),
        "body": body,
    }


def simple_url(title: str) -> str:
    query = {
        "action": "query", "format": "json", "formatversion": "2", "redirects": "1",
        "prop": "extracts|info|revisions", "explaintext": "1", "exsectionformat": "wiki",
        "inprop": "url", "rvprop": "timestamp", "titles": title,
    }
    return SIMPLE_API + "?" + urllib.parse.urlencode(query)


def fetch_simple() -> tuple[list[dict], list[str]]:
    """One request per page: whole-page extracts come one at a time."""
    out: list[dict] = []
    failed: list[str] = []
    for title, category in SIMPLE_WIKI:
        try:
            data = json.loads(get(simple_url(title)).decode("utf-8"))
            pages = (data.get("query") or {}).get("pages") or []
            article = simple_article(pages[0] if pages else {}, category, LABELS.get(category, category))
        except Exception as error:  # noqa: BLE001 — one page must not stop the rest
            failed.append(f"{SIMPLE_NAME} / {title}: {error}")
            continue
        if article:
            out.append(article)
        else:
            failed.append(f"{SIMPLE_NAME} / {title}: skipped (missing, too short or too long)")
    return out, failed


# ── Global Voices ───────────────────────────────────────────────────
# Topic feeds carry the full story in content:encoded under CC BY 3.0.
# Only Global Voices' own stories are republished: partner texts it
# republishes under a content partnership are excluded by phrase (their
# onward licence is not stated), as are image-credit lines. The byline
# placement the licence asks for (author + original at the top) is the
# reader's job; GV_CHANGES states the rest.
RSS_CONTENT = "{http://purl.org/rss/1.0/modules/content/}"
RSS_DC = "{http://purl.org/dc/elements/1.1/}"
GV_NAME = "Global Voices"
GV_HOME = "https://globalvoices.org/"
GV_LICENSE = "CC BY 3.0"
GV_LICENSE_URL = "https://creativecommons.org/licenses/by/3.0/"
GV_CHANGES = "Pictures, embeds and photo credits are left out."
# (topic slug, category key, fragment the channel title must contain —
# proof the slug still means this topic before anything is taken from it)
GV_FEEDS = [
    ("environment", "environment", "environment"),
    ("arts-culture", "arts", "arts"),
    ("health", "health", "health"),
    ("technology", "technology", "technolog"),
    ("science", "science", "science"),
    ("politics", "politics", "politic"),
    ("human-rights", "society", "human rights"),
    ("education", "education", "education"),
]
GV_PER_FEED = 4
GV_MIN_WORDS = 250
GV_PARTNER = re.compile(
    r"content partnership|republished by global voices|edited and republished|"
    r"originally written by|originally published by|this article was published on", re.I)
GV_CREDIT = re.compile(
    r"used with permission|^image (courtesy|via|by)\b|^photo (by|via|courtesy)\b|"
    r"^written by [^.!?]{1,60}\.?$", re.I)


def _rss_date(value: str) -> str:
    try:
        return email.utils.parsedate_to_datetime(value).isoformat()
    except Exception:  # noqa: BLE001 — an odd date sorts last, never crashes
        return ""


def gv_article(item: dict, category: str, label: str) -> dict | None:
    """One RSS item dict → one article, or None (partner text, wrong size…)."""
    title = clean(item.get("title") or "")
    url = (item.get("link") or "").strip()
    html_text = item.get("html") or ""
    if not title or not url.startswith(GV_HOME) or not html_text:
        return None
    body = [b for b in blocks_from(html_text)
            if not ARABIC.search(b["text"])
            and not (len(b["text"]) <= 220 and GV_CREDIT.search(b["text"]))]
    text = plain(body)
    if GV_PARTNER.search(text):
        return None
    words = re.findall(r"[A-Za-z][A-Za-z'’-]*", text)
    if len(words) < GV_MIN_WORDS or len(words) > MAX_WORDS:
        return None
    m = re.search(r"[?&]p=(\d+)", item.get("guid") or "") or re.search(r"/(\d+)\/?$", url)
    slug = re.sub(r"[^a-z0-9]+", "-", url.rstrip("/").rsplit("/", 1)[-1].lower()).strip("-")
    return {
        "id": f"gv-{m.group(1) if m else slug}",
        "title": title,
        "summary": clean(item.get("description") or "")[:420] or first_sentence(body),
        "category": category,
        "categoryName": label,
        "author": clean(item.get("creator") or ""),
        "published": item.get("published") or "",
        "url": url,
        "source": GV_NAME,
        "sourceKey": "globalvoices",
        "license": GV_LICENSE,
        "licenseUrl": GV_LICENSE_URL,
        "changes": GV_CHANGES,
        "level": reading_level(text),
        "words": len(words),
        "minutes": max(1, round(len(words) / 200)),
        "body": body,
    }


def gv_feed(raw: bytes, category: str, label: str, limit: int = GV_PER_FEED) -> tuple[str, list[dict]]:
    """One topic feed → (channel title, articles). Title checked by the caller."""
    root = ET.fromstring(raw)
    channel = clean(root.findtext("./channel/title") or "")
    out: list[dict] = []
    for el in root.findall("./channel/item"):
        article = gv_article({
            "title": el.findtext("title") or "",
            "link": el.findtext("link") or "",
            "guid": el.findtext("guid") or "",
            "creator": el.findtext(f"{RSS_DC}creator") or "",
            "description": el.findtext("description") or "",
            "published": _rss_date(el.findtext("pubDate") or ""),
            "html": el.findtext(f"{RSS_CONTENT}encoded") or "",
        }, category, label)
        if article:
            out.append(article)
        if len(out) >= limit:
            break
    return channel, out


def fetch_gv() -> tuple[list[dict], list[str]]:
    out: list[dict] = []
    failed: list[str] = []
    for slug, category, fragment in GV_FEEDS:
        url = f"https://globalvoices.org/-/topic/{slug}/feed/"
        try:
            channel, articles = gv_feed(get(url), category, LABELS[category])
        except Exception as error:  # noqa: BLE001 — one dead feed must not stop the rest
            failed.append(f"{GV_NAME} / {slug}: {error}")
            continue
        if fragment not in channel.lower():
            failed.append(f"{GV_NAME} / {slug}: unexpected channel {channel!r}")
            continue
        out.extend(articles)
    return out, failed


def _canon_url(url: str) -> str:
    return (url or "").strip().lower().split("#")[0].split("?")[0].rstrip("/")


def _norm_title(title: str) -> str:
    return re.sub(r"[^a-z0-9]+", " ", (title or "").lower()).strip()


def dedupe(items: list[dict]) -> list[dict]:
    """One copy of each piece, by id, canonical URL, then normalised title.

    The id layer catches the same Conversation piece arriving from two
    editions; the URL layer catches a feed that lists one page twice;
    the title layer catches a cross-source republication of the same
    piece under a different id. First copy wins (feeds are newest-first).
    """
    seen_id: set[str] = set()
    seen_url: set[str] = set()
    seen_title: set[str] = set()
    out: list[dict] = []
    for article in items:
        aid = str(article.get("id") or "")
        url = _canon_url(article.get("url") or "")
        title = _norm_title(article.get("title") or "")
        if (aid and aid in seen_id) or (url and url in seen_url) or (title and title in seen_title):
            continue
        if aid:
            seen_id.add(aid)
        if url:
            seen_url.add(url)
        if title:
            seen_title.add(title)
        out.append(article)
    return out


def previous(source: str) -> list[dict]:
    """The articles of one source from the file already on disk."""
    try:
        page = OUT.read_text(encoding="utf-8")
        payload = page.split("window.VS_ARTICLES = ", 1)[1].rsplit(";", 1)[0]
        return [a for a in json.loads(payload) if a.get("source") == source]
    except Exception:  # noqa: BLE001 — no old file, or an unreadable one
        return []


def main(argv: list[str]) -> int:
    dry = "--dry" in argv
    fetched: list[dict] = []
    failed: list[str] = []

    for edition, limit, sections in CONV_EDITIONS:
        got = 0
        for slug in sections:
            try:
                found = fetch_topic(edition, slug, slug, LABELS[slug], limit)
            except Exception as error:  # noqa: BLE001 — one dead feed must not stop the rest
                failed.append(f"{edition}/{slug}: {error}")
                continue
            fetched.extend(found)
            got += len(found)
        print(f"  The Conversation {edition:<8} {got} article(s)")
    for edition, slug, category, limit in CONV_EXTRA:
        try:
            found = fetch_topic(edition, slug, category, LABELS[category], limit)
        except Exception as error:  # noqa: BLE001 — one dead feed must not stop the rest
            failed.append(f"{edition}/{slug}: {error}")
            continue
        fetched.extend(found)
        print(f"  The Conversation {edition:<8} {len(found)} article(s) ({slug})")
    if not fetched:
        kept = previous("The Conversation")
        fetched.extend(kept)
        print(f"  The Conversation: nothing fetched, kept {len(kept)} from the last file")

    simple, simple_failed = fetch_simple()
    failed.extend(simple_failed)
    if not simple:
        simple = previous(SIMPLE_NAME)
        print(f"  {SIMPLE_NAME}: nothing fetched, kept {len(simple)} from the last file")
    else:
        print(f"  {SIMPLE_NAME:<15} {len(simple)} article(s)")
    fetched.extend(simple)

    gv, gv_failed = fetch_gv()
    failed.extend(gv_failed)
    if not gv:
        gv = previous(GV_NAME)
        print(f"  {GV_NAME}: nothing fetched, kept {len(gv)} from the last file")
    else:
        print(f"  {GV_NAME:<15} {len(gv)} article(s)")
    fetched.extend(gv)

    articles = dedupe(fetched)

    if not articles:
        print("No articles fetched; keeping the file already on disk.")
        for line in failed:
            print("  ! " + line)
        return 0

    articles.sort(key=lambda a: a["published"], reverse=True)
    meta = {
        "source": "The Conversation",
        "sourceUrl": "https://theconversation.com/us",
        "license": "CC BY-ND 4.0",
        "licenseUrl": "https://creativecommons.org/licenses/by-nd/4.0/",
        "fetched": datetime.now(timezone.utc).strftime("%Y-%m-%d"),
        "count": len(articles),
        "categories": [{"key": key, "label": label} for key, label in CATEGORIES],
        "sources": [
            {"key": "conversation", "name": "The Conversation", "url": "https://theconversation.com/us",
             "license": "CC BY-ND 4.0", "licenseUrl": CONVERSATION_LICENSE_URL,
             "count": sum(1 for a in articles if a.get("source") == "The Conversation")},
            {"key": "simplewiki", "name": SIMPLE_NAME, "url": SIMPLE_HOME,
             "license": SIMPLE_LICENSE, "licenseUrl": SIMPLE_LICENSE_URL,
             "count": sum(1 for a in articles if a.get("source") == SIMPLE_NAME)},
            {"key": "globalvoices", "name": GV_NAME, "url": GV_HOME,
             "license": GV_LICENSE, "licenseUrl": GV_LICENSE_URL,
             "count": sum(1 for a in articles if a.get("source") == GV_NAME)},
        ],
    }
    payload = json.dumps(articles, ensure_ascii=False, separators=(",", ":"))
    payload = payload.replace("\u2028", "\\u2028").replace("\u2029", "\\u2029")
    page = (
        "/* app/data/articles.js — generated by tools/articles.py. Do not edit.\n"
        "   Real articles from The Conversation (CC BY-ND 4.0, text unchanged),\n"
        "   Simple English Wikipedia (CC BY-SA 4.0, changes stated per article)\n"
        "   and Global Voices (CC BY 3.0, own stories only, credited at the\n"
        "   head), each with its credit and a link to the original.\n"
        "   Photographs are not included. */\n"
        "window.VS_ARTICLES_META = " + json.dumps(meta, ensure_ascii=False) + ";\n"
        "window.VS_ARTICLES = " + payload + ";\n"
    )

    print(f"{len(articles)} article(s), {len(page) // 1024} KB")
    for line in failed:
        print("  ! " + line)
    if dry:
        return 0
    OUT.parent.mkdir(parents=True, exist_ok=True)
    temp = OUT.with_suffix(".tmp")
    temp.write_text(page, encoding="utf-8")
    temp.replace(OUT)
    print(f"wrote {OUT.relative_to(ROOT)}")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
