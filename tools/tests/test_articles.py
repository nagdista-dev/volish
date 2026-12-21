#!/usr/bin/env python3
"""Offline test for the Simple English Wikipedia shelf in tools/articles.py.

The fixture is the real API answer for "Nile" (simple.wikipedia.org,
2026-12-13, formatversion=2, explaintext, exsectionformat=wiki). It pins
what the reader receives: headings, the end at "References", no Arabic
script left anywhere, the credit fields the reader shows, and a level.
"""
from __future__ import annotations

import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "tools"))
import articles  # noqa: E402

fails: list[str] = []


def check(ok: bool, what: str) -> None:
    if not ok:
        fails.append(what)


data = json.loads((ROOT / "tools" / "tests" / "fixtures" / "simplewiki-nile.json").read_text(encoding="utf-8"))
page = data["query"]["pages"][0]
a = articles.simple_article(page, "world", "World")
check(a is not None, "Nile fixture should become an article")
if a:
    text = json.dumps(a, ensure_ascii=False)
    check(not articles.ARABIC.search(text), "no Arabic script may reach the reader")
    check(a["body"][0]["text"].startswith("The Nile is a river in Africa."), "the Arabic bracket is left out, the sentence is kept: " + a["body"][0]["text"][:60])
    check(a["summary"] == "The Nile is a river in Africa.", "deck is the opening sentence: " + a["summary"])
    kinds = [b["t"] for b in a["body"]]
    check(kinds.count("h2") == 1 and a["body"][kinds.index("h2")]["text"] == "History of the word Nile", "one h2 kept")
    check(not any("Citizendium" in b["text"] or b["text"] == "References" for b in a["body"]), "text ends before References")
    check(a["id"] == "sw-18589", "id is sw-<pageid>")
    check(a["source"] == "Simple English Wikipedia" and a["license"] == "CC BY-SA 4.0", "source and licence")
    check(a["licenseUrl"] == "https://creativecommons.org/licenses/by-sa/4.0/", "licence link")
    check(a["historyUrl"] == "https://simple.wikipedia.org/wiki/Nile?action=history", "history link credits the authors")
    check(bool(a["changes"]), "changes are stated")
    check(a["level"] in {"A2", "B1", "B2"}, "Nile reads at A2-B2 by the Flesch estimate, got " + a["level"])
    check(a["category"] == "world" and a["categoryName"] == "World", "topic")

# Skips: missing pages, foreign hosts, too-short text.
check(articles.simple_article({"missing": True, "title": "X"}, "world", "World") is None, "missing page is skipped")
bad = dict(page, fullurl="https://example.com/wiki/Nile", canonicalurl="")
check(articles.simple_article(bad, "world", "World") is None, "only simple.wikipedia.org links")
short = dict(page, extract="A short page.\n== References ==")
check(articles.simple_article(short, "world", "World") is None, "a stub is skipped")

# A heading with nothing under it never reaches the reader.
blocks = articles.simple_blocks("First paragraph of the page goes here.\n== Empty ==\n== Kept ==\nA second paragraph sits under this heading.\n== Notes ==\nignored")
check([b["t"] for b in blocks] == ["p", "h2", "p"] and blocks[1]["text"] == "Kept", "empty heading dropped: " + repr(blocks))
# A line with Arabic outside brackets is left out whole.
blocks = articles.simple_blocks("Its name in Arabic is مصر and that is all here.\nThis is a plain English sentence for readers.")
check(len(blocks) == 1 and blocks[0]["text"].startswith("This is"), "unbracketed Arabic line dropped")

# Every shelf title has a known topic.
labels = dict(articles.CATEGORIES)
check(all(cat in labels for _, cat in articles.SIMPLE_WIKI), "every Simple English title has a known topic")
check(len({t for t, _ in articles.SIMPLE_WIKI}) == len(articles.SIMPLE_WIKI), "no title twice")

# The taxonomy is the one table: keys unique, the Conversation US
# sections picked from it, and every older key still present (saved
# ?cat= links must keep meaning the same topic).
check(len({k for k, _ in articles.CATEGORIES}) == len(articles.CATEGORIES), "no topic key twice")
check(all(k in labels for k, _ in articles.FEEDS), "every feed section is in the taxonomy")
for old in ("world", "politics", "business", "technology", "health",
            "environment", "education", "arts", "ethics"):
    check(old in labels, f"old topic key {old} survives")

# A source-declared level outranks the Flesch estimate.
declared = articles.simple_article(page, "science", "Science", declared_level="C1")
check(declared is not None and declared["level"] == "C1", "declared level wins over the estimate")

# Dedupe works on all three layers and keeps the first copy.
one = {"id": "1", "url": "https://example.com/a", "title": "Same Piece"}
dups = [
    one,
    {"id": "1", "url": "https://example.com/other", "title": "Different"},          # id
    {"id": "2", "url": "https://example.com/a?utm_source=x#top", "title": "Else"},  # canonical URL
    {"id": "3", "url": "https://example.com/b", "title": "same  piece!"},           # normalised title
    {"id": "4", "url": "https://example.com/c", "title": "A Fresh Piece"},
]
kept = articles.dedupe(dups)
check([a["id"] for a in kept] == ["1", "4"], "dedupe keeps first copies only: " + repr([a["id"] for a in kept]))

# Conversation edition feeds are the same Atom pattern per edition.
check(articles.conv_feed_url("uk", "world") == "https://theconversation.com/uk/world/articles.atom",
      "edition feed URL")
check(all(k in labels for _, _, sections in articles.CONV_EDITIONS for k in sections),
      "every edition section is a taxonomy key")

# Global Voices: a clean item becomes an article (credits dropped, id and
# licence right); a partner republication is left out whole.
WORDS = "The river town builds a new library for its children and teachers this year. "
clean_html = ("<p>Image courtesy of Someone. Used with permission.</p>"
              + "<p>" + WORDS * 20 + "</p>"
              + "<figure><img src='x'><figcaption>A caption.</figcaption></figure>"
              + "<p>Written by Amina Hassan</p>")
partner_html = ("<p>" + WORDS * 20 + "</p>"
                "<p>It is republished by Global Voices as part of a content partnership agreement.</p>")
rss = (
    '<?xml version="1.0" encoding="UTF-8"?>'
    '<rss version="2.0" xmlns:content="http://purl.org/rss/1.0/modules/content/" '
    'xmlns:dc="http://purl.org/dc/elements/1.1/"><channel>'
    "<title>Environment – Global Voices</title>"
    "<item><title>A Library by the River</title>"
    "<link>https://globalvoices.org/2026/12/21/a-library-by-the-river/</link>"
    "<guid>https://globalvoices.org/?p=862046</guid>"
    "<dc:creator>Amina Hassan</dc:creator>"
    "<pubDate>Mon, 21 Dec 2026 08:45:32 +0000</pubDate>"
    "<description>Standfirst text.</description>"
    f"<content:encoded><![CDATA[{clean_html}]]></content:encoded></item>"
    "<item><title>Partner Piece</title>"
    "<link>https://globalvoices.org/2026/12/21/partner-piece/</link>"
    "<guid>https://globalvoices.org/?p=862047</guid>"
    "<dc:creator>Partner Desk</dc:creator>"
    "<pubDate>Mon, 21 Dec 2026 09:00:00 +0000</pubDate>"
    "<description>Partner standfirst.</description>"
    f"<content:encoded><![CDATA[{partner_html}]]></content:encoded></item>"
    "</channel></rss>"
).encode("utf-8")
channel, gv = articles.gv_feed(rss, "environment", "Environment")
check(channel == "Environment – Global Voices", "channel title read")
check(len(gv) == 1, "partner republication left out: " + repr([g["title"] for g in gv]))
if gv:
    g = gv[0]
    body_text = articles.plain(g["body"])
    check(g["id"] == "gv-862046", "gv id from guid: " + g["id"])
    check(g["source"] == "Global Voices" and g["sourceKey"] == "globalvoices", "gv source fields")
    check(g["license"] == "CC BY 3.0" and g["licenseUrl"] == "https://creativecommons.org/licenses/by/3.0/", "gv licence")
    check(g["category"] == "environment" and g["categoryName"] == "Environment", "gv topic")
    check(g["published"].startswith("2026-12-21T08:45:32"), "rss date to ISO: " + g["published"])
    check("courtesy" not in body_text.lower() and "Written by" not in body_text, "credit lines dropped")
    check("caption" not in body_text.lower(), "figure caption dropped")
    check(bool(g["changes"]), "gv changes stated")

if fails:
    for f in fails:
        print("FAIL: " + f)
    sys.exit(1)
print("test_articles: ok")
