#!/usr/bin/env python3
"""VOLISH TikTok pack producer — app Card Studio square exports (founder format).

    python3 tools/tiktok_pack.py marketing/tiktok/<pack>/manifest.json
    python3 tools/tiktok_pack.py --check-only marketing/tiktok/<pack>/manifest.json
    python3 tools/tiktok_pack.py --bookends-only marketing/tiktok/<pack>/manifest.json
    python3 tools/tiktok_pack.py --bookends-only marketing/tiktok/<pack>/

Founder format (2026-12-14 correction): posts are the APP's own square
Card Studio images. The learner adds a word in VOLISH, opens its Card
Studio card, exports the SQUARE PNG, and publishes that. This tool
reproduces that pipeline headlessly: it boots the built app, seeds the
manifest items via VS.store.saveUserWords, opens #/image?id=<id> per
item (Square / Daylight / Highlighter defaults), clicks the app's own
Download button, and captures the 2160x2160 PNG the app writes. It then
resizes (no crop — square stays square) to 1080x1080 JPEG q85 for upload.

Why file:// instead of an http server: the app's shareUrl() (word-image.js)
bakes location.origin into the QR link for http(s) pages — a 127.0.0.1
export would print a localhost QR no phone can open. For non-http(s)
protocols (file:) the app itself returns the canonical
https://nagdista-dev.github.io/volish/#/shared?d=... link. So this tool serves a
temp copy of _site/ over file:// with an injected automation script
(temp copy only; app/ and _site/ in the repo are never modified), which
is also how the QR payload byte-matches the Dec 13 exports. The script
asserts the painted link host is canonical nagdista-dev.github.io/volish before
accepting a download (fail loud otherwise).

Outputs (in the manifest's own directory, the "pack dir"):
    slides/slide-00.jpg ...   optional intro bookend 1080x1080 JPEG q85,
                              only when manifest `bookends` is present
    slides/slide-01.jpg ...   1080x1080 JPEG quality 85 (upload; word cards
                              keep 01..N numbering even with bookends)
    slides/slide-(N+1).jpg    optional outro bookend, same conditions
    masters/slide-01.png ...  2160x2160 PNG masters (app exports, archived)
    caption.txt               caption (+ alt texts, if any, after a marker)
    contact-sheet.jpg         every card tiled (squares)
    status.json               {"state": "draft" | "needs_fix", "sound": "none", ...}
    LOG.md                    one appended line per run

Manifest schema (UTF-8 JSON):

    {
      "date": "2026-12-15", "slug": "depend-on", "pillar": "traps",
      "scheduled_for": "2026-12-15",
      "bio_link_verified": false,
      "sound": "none",                 // optional; the ONLY allowed value
      "bookends": {"intro": "marketing/tiktok/assets/bookends/intro-new-words.webp",
                   "outro": "marketing/tiktok/assets/bookends/outro-learn-with-volish.webp"},
                                     // optional; repo-relative existing files inside repo
      "series_tag": "غلطة حرف الجر ١ من ٤",  // optional metadata (not rendered)
      "series_part": 1, "series_total": 4,
      "portfolio_class": "base",       // optional enum (below)
      "viral_mechanism": ["comparison", "series", "search_first"],
      "hook_code": "mistake_callout",
      "search_phrase": "depend on not depend of — الغلطة والصح",
      "share_trigger": {"intended": false, "scenario": "internal-only …"},
      "source_refs": ["app/js/core/usage-traps.js:78-79 …"],
      "items": [
        {"word": "depend on", "source": "overrides",
         "arabic_gloss": "يعتمد على", "gloss_source": "overrides.js",
         "type": "Verb",
         "definition": "To change according to something else, …",
         "example": "It depends on the weather."},
        {"word": "afraid of", "source": "traps",
         "arabic_gloss": "خايف من", "example": "I'm afraid of dogs."},
        {"word": "break the ice", "source": "custom",
         "arabic_gloss": "يفك التوتر", "type": "Idiom",
         "sense": "start talking comfortably",
         "definition": "To make people feel relaxed …",
         "example": "Sara told a joke to break the ice …",
         "source_ref": "authored; see <provenance text>"}
      ],
      "caption": "… ڤوليش … https://nagdista-dev.github.io/volish/ …",
      "alt_texts": ["card 1: …"]       // optional
    }

Optional item fields: sense_index (1-based OV sense selection, default 1),
gloss_source. REQUIRED item fields (completeness gate, every source):
word, sense, definition, example, type, ipa, level, arabic_gloss.
OV enrichment (source overrides/traps or gloss_source=overrides.js) may
fill definition/example/type/arabic_gloss verbatim from overrides.js;
overrides.js contains ONLY type/arabic/definition/example(/keys) — no
sense/ipa/level fields exist there (verified: 115 entries, 139 senses,
0 occurrences), so sense/ipa/level MUST be authored in the manifest.
`arabic_gloss` is seed data + caption use + on-card draw: it is
stored on the word (app field `arabic`, rides in the QR payload) and the
Card Studio picture DRAWS it as the learner's Arabic meaning line
(word-image-draw.js `h.arabic` block, right-aligned RTL) — the third
sanctioned Arabic place in AGENTS.md; the rest of the card stays English.

Hard gates (any failure: loud stderr, exit 2, status.json state=needs_fix,
nothing exported). Text gates scan caption + items + alt_texts +
series_tag/search_phrase JOINTLY (source_refs and item source_ref are
gate-exempt provenance). Brand/daily/bio/leak scans NORMALIZE first:
tatweel (U+0640) and Arabic diacritics (U+064B–U+0652) are stripped.
  * Brand: caption must contain ڤوليش. After normalization, فوليش and
    vocab\\s*-?\\s*study (case-insensitive) must be absent everywhere
    scanned, and no vocab-study OLD DOMAIN (vocab…study.<tld>) may appear.
    Caption must contain https://nagdista-dev.github.io/volish/ exactly.
  * No daily-app claim (normalized): English any-number + ≤2 filler +
    word(s) + daily tail (a/per/every day, daily, /day); Arabic
    number + ≤2 filler + كلمة/كلمات + daily marker within ~20 chars.
    Patterns REQUIRE daily context, so "خمس أفعال في البوست ده" passes.
  * Bio-link phrases (joint): «اللينك في البايو», «الرابط في البايو»,
    «لينك البايو», "link in bio", "bio link" fail unless
    bio_link_verified is true.
  * Every item needs arabic_gloss with ≥1 Arabic-script char
    (U+0600–U+06FF) — Latin "x" fails.
  * Completeness (founder rule: cards must show EVERYTHING the app
    normally shows): after OV enrichment, every item must have non-empty
    word, sense, definition, example, type, ipa, level, arabic_gloss —
    missing fields are listed per item and fail loud. The app's own
    online fill was tested headless (file:// and http://127.0.0.1 give
    identical results): it populates definition/example/type/arabic and
    single-word IPA, but NEVER sense (fillUserWord's field list excludes
    it; sense comes only from the AI-add flow's senseFrom) and NEVER
    level (autofill.js: "level is yours to set"), and phrase IPA can
    stay empty. So this pipeline does NOT rely on app fill: complete
    fields are authored upstream, seeded, then READ BACK from the saved
    word object and asserted complete before any export.
  * Paper/format (founder ruling): exports are LIGHT (Daylight paper)
    + SQUARE only — never Lamplight/night, never Story/vertical.
    Manifest `paper` if present must be "daylight" ("light" alias
    accepted); manifest `format` if present must be "square". The
    export script asserts Square+Daylight pressed in the live studio
    UI (switching them on if defaults changed) before every download,
    and every download is asserted 2160x2160 (master) / 1080x1080 (JPG).
    status.json records format:"square", paper:"daylight".
  * Source accuracy (paths resolve from this script, never CWD):
      source="overrides": definition/example if present must be verbatim
        substrings of app/data/overrides.js; word must occur there or
        its `"headword"` key must.
      source="traps": example if present must be verbatim in
        app/js/core/usage-traps.js; definition if present must be
        verbatim in traps or overrides; word/headword must occur in traps.
      gloss_source="overrides.js": gloss verbatim in overrides.js.
      source="custom": requires non-empty item source_ref text AND
        definition AND example. The script CANNOT dictionary-check
        customs — meaning accuracy is the human reviewer's gate, and
        status.json/LOG.md say customs are unverified by this script.
  * Sound: manifest `sound` must be absent/null/"none"; `sound_type`
    must be absent/null/"none". ANY audible value (A_reveal, B_calm,
    C_upbeat, D_arabic_instrumental, any music field) fails loud.
    TikTok-side track handling is automation's upload step, not here;
    status.json records sound:"none" and passes through
    sound_track_logged_at_upload verbatim if the manifest carries it
    (default null — this script never sets it).
  * Bookends (founder ruling 2026-12-14): optional manifest `bookends`
    {intro, outro} — repo-relative string paths resolving to existing
    files inside the repo (anything else fails loud). When present, the
    post is intro slide-00 + word cards slide-01..N (never renumbered)
    + outro slide-(N+1), composed at 1080x1080 on the Daylight desk
    colour sampled from slide-01 corners, mascot alpha-composited
    centred at ~88% width with no cropping. Absent = no bookend slides
    and outputs identical to before. status.json gains bookend entries
    (word=null, kind=bookend_intro/bookend_outro, jpg + alt_text) and
    image_count = items + 2; words_ordered/item_count stay word-only.
  * search_phrase / series_tag (metadata validation only, nothing extra
    is rendered on cards): if search_phrase present, caption must START
    with it (after strip); elif series_tag present, caption's first line
    must equal series_tag.
  * share_trigger LEAK gate: if the (normalized) scenario appears in any
    scanned text (caption/items/alt/series/search), fail loud. The
    scenario is never rendered and never echoed into status.json.
  * Export gates: _site freshness (`site_fresh`) — every Card Studio
    source (word-image.js/-draw.js/-measure.js, shared.js,
    word-image.css, tokens.css) must have a built _site counterpart
    with mtime >= the source, else fail loud naming the stale pair(s)
    (run `python3 tools/build.py` first); the
    studio's painted QR link must be canonical nagdista-dev.github.io/volish;
    downloads must be 2160x2160 PNGs; slide 1 gets a PIL dark-pixel
    smoke check in the QR stamp region. Decode verification is still
    unavailable locally (no cv2/pyzbar/zbarimg) — status.json says so.

Legacy manifests with a top-level `slides[]` array (the rejected
designed-HTML format) are refused loudly: use `items` + app export.

Publishing surface: packs are published via Brave/OpenCode Browse
(TikTok Studio web) by the automation — this script itself never
touches TikTok, never uploads, never sets a soundtrack. Its outputs
are the card images + caption.txt for that manual/automated web flow.

Image count is DYNAMIC: manifest items = word-card images, in manifest
order (first item is the hook choice), NEVER a single image (founder
rule, 2026-12-14: "طبعا مش هيكون صورة واحدة"). With `bookends`, total
images = items + 2 (intro + outro). The gate is on the TOTAL: 2..35
(TikTok upload cap 35; hard floor 2 — December plan floor is >= 3
total, so a 2-total post warns). Absent bookends, total = items, so
legacy behaviour is unchanged.

--bookends-only <pack-dir-or-manifest> applies manifest bookends to an
ALREADY-RENDERED pack: it reads manifest + status.json, composes
slide-00/slide-(N+1).jpg into the existing slides dir (word slides are
never re-exported or touched), updates status.json files/image_count/
gates plus the sound_track_logged_at_upload pass-through from the
manifest, and appends ONE LOG.md bookends_applied row. It never
re-seeds, never calls the app/Chrome export, and never touches the
network/TikTok. Running it twice is idempotent: the second run finds
the bookends already applied (same sources/slides/status) and changes
nothing (no duplicate entries, no second LOG row). Full runs call the
same compose_bookends() assembly after the word-card export.

ENTRY METHOD (founder ruling, supersedes manual seeding for published
packs): published cards are created through the app's own ADD WITH AI
flow — the founder enters the word and sends it via Add with AI so
the card comes out correct. In the app that flow is: learner profile
(level+dialect, Settings) -> VS.aiPrompt builds the prompt (level/
dialect lines baked in) -> VS.aiOpen opens ChatGPT/Claude (or Copy
for Gemini) with the prompt typed -> the AI replies in key:value
card blocks -> user pastes the answer back -> VS.parseAiWord parses/
validates it (derives sense via senseFrom when skipped) -> review
step -> ai-add handler maps fields -> VS.store.saveUserWords (+
autofill.fill for empty fields). This script's DEFAULT published mode
(--via-ai) drives that identical parse/save path headlessly: it sets
the profile (manifest ai_profile {level, dialect}, defaults B1/eg),
builds the real prompt via VS.aiPrompt (length recorded), parses the
manifest item's `ai_answer` paste-back text (supplied by
automation/founder from an external AI chat — this script never calls
a chat service itself) via VS.parseAiWord, saves exactly like the
ai-add handler, lets autofill complete empties, then fills any still
empty field from the manifest's reviewer-approved fields ONLY via
fillUserWord/editUserWord and records it as authored_fallback.
Per-field provenance (ai_filled / authored_fallback / missing) and
entry_method:"add_with_ai" are recorded in status.json. An accuracy
gate compares the AI-parsed definition/example/arabic against the
manifest's approved fields (token-overlap heuristic — a wrong-sense
AI answer fails loud, never silently overridden). Manual seeding of
hand-authored manifest fields remains available ONLY behind the
explicit --test-seed flag (fixtures); its status.json is marked
entry_method:"manual_seed_test_only", test_seed_not_for_publish:true.

Hashtags (founder rule): caption must contain the brand hashtag token
#volish (case-insensitive; #ڤوليش-only does NOT satisfy this yet) and
at most 5 hashtags total (#… tokens in caption).

--check-only runs all gates above except the export-time ones, renders
nothing, exits 0/2. On failure it writes status.json (needs_fix) + LOG.md
in the pack dir; on success it writes nothing. Unreadable/missing
manifest: status+LOG are written iff the parent dir exists; if it does
not, only stderr (no directory is created).

Design note: cards are the app's fixed Card Studio template (Daylight
ivory paper, Fraunces Bold hero (−2% / phrases −1% + word spacing), tilted highlighter focus,
Atkinson body, Caveat asides, VOLISH header, QR stamp footer). This
script draws no slide HTML.
"""

from __future__ import annotations

import argparse
import copy
import functools
import html
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import time
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SITE_DIR = ROOT / "_site"
USAGE_TRAPS_JS = ROOT / "app" / "js" / "core" / "usage-traps.js"
OVERRIDES_JS = ROOT / "app" / "data" / "overrides.js"
SITE_URL = "https://nagdista-dev.github.io/volish/"
BRAND_AR = "ڤوليش"
CANONICAL_QR_PREFIX = "https://nagdista-dev.github.io/volish/#/shared?d="

# Card Studio-relevant app sources and their built counterparts under
# _site/ (build copies app/ -> _site/assets/). The freshness gate below
# compares mtimes only: a pack must never export from a stale build
# (2026-12-14 failure: pack rendered 16:39 with pre-change rendering).
SITE_FRESH_PAIRS = [
    ("app/js/views/word-image.js", "assets/js/views/word-image.js"),
    ("app/js/views/word-image-draw.js", "assets/js/views/word-image-draw.js"),
    ("app/js/views/word-image-measure.js", "assets/js/views/word-image-measure.js"),
    ("app/js/views/shared.js", "assets/js/views/shared.js"),
    ("app/css/views/word-image.css", "assets/css/views/word-image.css"),
    ("app/css/tokens.css", "assets/css/tokens.css"),
]


def site_freshness() -> tuple[bool, list[str]]:
    """True iff every SITE_FRESH_PAIRS built file exists and is at least
    as new (mtime) as its app source. Errors name each stale pair."""
    stale = []
    for app_rel, site_rel in SITE_FRESH_PAIRS:
        src, built = ROOT / app_rel, SITE_DIR / site_rel
        if not src.is_file():
            stale.append(f"{app_rel} -> _site/{site_rel} SOURCE MISSING")
        elif not built.is_file():
            stale.append(f"{app_rel} -> _site/{site_rel} MISSING")
        elif built.stat().st_mtime < src.stat().st_mtime:
            stale.append(f"{app_rel} -> _site/{site_rel} STALE (built older than source)")
    if not stale:
        return True, []
    return False, ["stale _site: run `python3 tools/build.py` first ("
                   + "; ".join(stale) + ")"]

MASTER_PX = 2160
UPLOAD_PX = 1080

# Normalization for brand/daily/bio/leak scans: strip tatweel (U+0640) and
# Arabic diacritics (U+064B–U+0652) so decorated variants cannot bypass.
# Tatweel U+0640 plus diacritics U+064B..U+0652 (literal range endpoints).
_NORMALIZE_RE = re.compile(r"[ـً-ْ]")
ARABIC_SCRIPT_RE = re.compile(r"[؀-ۿ]")  # U+0600..U+06FF


def normalize_ar(text: str) -> str:
    return _NORMALIZE_RE.sub("", text)


FORBIDDEN_BRAND = [
    ("فوليش", re.compile(r"فوليش")),
    ("VocabStudy/vocab study", re.compile(r"vocab\s*-?\s*study", re.IGNORECASE)),
]
OLD_DOMAIN_RE = re.compile(r"vocab\s*-?\s*study[^\s/]*\.[a-z]{2,}", re.IGNORECASE)

DAILY_CLAIM_PATTERNS = [
    ("English N (new) words a/per/every day|daily|/day",
     re.compile(r"\b(?:\d+|one|two|three|four|five|six|seven|eight|nine|ten)\b(?:\s+[A-Za-z]+){0,2}?\s+words?\s*(?:/\s*day|per\s+day|a\s+day|every\s+day|daily)\b",
                re.IGNORECASE)),
    ("Arabic N (جديدة) كلمات/كلمة + كل يوم/في اليوم/يوميا",
     re.compile(r"(?:خمسة|خمس|\d+)(?:\s+\S+){0,2}?\s+كلم(?:ات|ة)\b.{0,20}?(?:كل\s+يوم|في\s+اليوم|يوميا)")),
]

BIO_LINK_AR = ("اللينك في البايو", "الرابط في البايو", "لينك البايو")
BIO_LINK_EN_RE = re.compile(r"\blink[-\s]+in[-\s]+bio\b|\bbio[-\s]+link\b", re.IGNORECASE)

ITEM_SOURCES = ("overrides", "traps", "custom")
GLOSS_SOURCES = ("overrides.js", "manifest")
PORTFOLIO_CLASSES = ("base", "viral_bet", "experiment")
VIRAL_MECHANISMS = ("comparison", "quiz_loop", "series", "polysemy_reveal",
                    "identity_share", "search_first")
HOOK_CODES = ("mistake_callout", "polysemy_shock", "confession",
              "series_meta", "specific_item")
AUDIBLE_SOUND_VALUES = {"a_reveal", "b_calm", "c_upbeat", "d_arabic_instrumental"}

# Slide-1 QR smoke check: square format footer stamp sits bottom-right of
# the 1080pt box (inset 106, stamp 172) => at 2x roughly x1604..1948 /
# y1604..1948; the QR glyph itself (136pt) is centred inside it.
QR_SMOKE_REGION = (1640, 1640, 1912, 1912)
QR_SMOKE_MIN_DARK = 3000


def now_iso() -> str:
    return datetime.now(timezone.utc).astimezone().isoformat(timespec="seconds")


def is_plain_int(v) -> bool:
    return isinstance(v, int) and not isinstance(v, bool)


def read_source_text(path: Path) -> str | None:
    try:
        return path.read_text(encoding="utf-8")
    except OSError:
        return None


def collect_texts(manifest: dict) -> list[tuple[str, str]]:
    """(where, text) pairs the joint text gates scan. Provenance exempt."""
    out: list[tuple[str, str]] = []

    def walk(value, where: str) -> None:
        if isinstance(value, str):
            out.append((where, value))
        elif isinstance(value, list):
            for i, v in enumerate(value):
                walk(v, f"{where}[{i}]")
        elif isinstance(value, dict):
            for k, v in value.items():
                if k in ("source_ref", "source_refs"):
                    continue  # provenance text, gate-exempt
                walk(v, f"{where}.{k}")

    if isinstance(manifest.get("caption"), str):
        out.append(("caption", manifest["caption"]))
    walk(manifest.get("items"), "items")
    walk(manifest.get("alt_texts"), "alt_texts")
    walk(manifest.get("series_tag"), "series_tag")
    walk(manifest.get("search_phrase"), "search_phrase")
    return out


REQUIRED_ITEM_FIELDS = ("word", "sense", "definition", "example",
                        "type", "ipa", "level", "arabic_gloss")


def _scan_string(text: str, i: int) -> tuple[str, int]:
    """Read a double-quoted JS string at i; return (decoded, index past it)."""
    assert text[i] == '"'
    out: list[str] = []
    j = i + 1
    while j < len(text):
        c = text[j]
        if c == "\\" and j + 1 < len(text):
            nxt = text[j + 1]
            out.append({'"': '"', "\\": "\\", "/": "/", "n": "\n", "t": "\t", "r": "\r"}.get(nxt, nxt))
            j += 2
        elif c == '"':
            return "".join(out), j + 1
        else:
            out.append(c)
            j += 1
    raise ValueError("unterminated string in overrides.js")


def _split_top_level(text: str, start: int) -> list[str]:
    """Split the object literal at text[start]=='{' into top-level chunks."""
    chunks: list[str] = []
    depth = 0
    in_str = False
    esc = False
    cur: list[str] = []
    i = start
    while i < len(text):
        c = text[i]
        if in_str:
            cur.append(c)
            if esc:
                esc = False
            elif c == "\\":
                esc = True
            elif c == '"':
                in_str = False
        elif c == '"':
            in_str = True
            cur.append(c)
        elif c in "{[(":
            depth += 1
            cur.append(c)
        elif c in "}])":
            depth -= 1
            cur.append(c)
            if depth == 0:
                break
        elif c == "," and depth == 1:
            chunks.append("".join(cur))
            cur = []
        else:
            cur.append(c)
        i += 1
    tail = "".join(cur).strip().strip(",").strip()
    # tail still carries the outer braces; caller strips as needed.
    if tail and tail not in ("{", "}"):
        chunks.append(tail)
    return chunks


def _string_fields(obj_text: str) -> dict[str, str]:
    """Extract `key: "value"` string fields from one JS object chunk.

    Keys in overrides.js entries are BARE identifiers (`type: "Verb"`),
    while values are double-quoted strings. The scanner skips over string
    contents so text inside a value can never be mistaken for a field.
    """
    fields: dict[str, str] = {}

    def skip_ws(k: int) -> int:
        while k < len(obj_text) and obj_text[k] in " \t\r\n":
            k += 1
        return k

    i = 0
    while i < len(obj_text):
        c = obj_text[i]
        if c == '"':
            try:
                key, j = _scan_string(obj_text, i)
            except ValueError:
                break
            k = skip_ws(j)
            if k < len(obj_text) and obj_text[k] == ":":
                k = skip_ws(k + 1)
                if k < len(obj_text) and obj_text[k] == '"':
                    try:
                        val, j2 = _scan_string(obj_text, k)
                        fields[key] = val
                        i = j2
                        continue
                    except ValueError:
                        break
            i = j
        elif c.isalpha() or c == "_":
            j = i
            while j < len(obj_text) and (obj_text[j].isalnum() or obj_text[j] == "_"):
                j += 1
            ident = obj_text[i:j]
            k = skip_ws(j)
            if k < len(obj_text) and obj_text[k] == ":":
                k = skip_ws(k + 1)
                if k < len(obj_text) and obj_text[k] == '"':
                    try:
                        val, j2 = _scan_string(obj_text, k)
                        fields[ident] = val
                        i = j2
                        continue
                    except ValueError:
                        break
            i = j
        else:
            i += 1
    return fields


def parse_overrides(text: str) -> dict[str, dict]:
    """Parse VS_OVERRIDES into {headword_lower: entry-or-{'__senses__': [...]}}.

    Handles the file's actual shapes: single entries {type, arabic,
    definition, example, keys?} and multi-sense entries {senses: [{...}]}.
    Raises ValueError on anything unexpected (caller fails loud).
    """
    anchor = text.index("window.VS_OVERRIDES")
    start = text.index("{", anchor)
    out: dict[str, dict] = {}
    for chunk in _split_top_level(text, start):
        chunk = chunk.strip().lstrip("{").strip()
        if not chunk.startswith('"'):
            continue
        key, j = _scan_string(chunk, 0)
        body = chunk[j:]
        senses_at = body.find("senses:")
        if senses_at >= 0:
            arr_at = body.index("[", senses_at)
            senses = []
            for sub in _split_top_level(body, arr_at):
                fields = _string_fields(sub)
                if fields:
                    senses.append(fields)
            out[key.lower()] = {"__senses__": senses}
        else:
            out[key.lower()] = _string_fields(body)
    if not out:
        raise ValueError("no OVERRIDES entries parsed")
    return out


def enrich_items(items: list, ov_map: dict[str, dict], errors: list[str]) -> None:
    """Fill missing item fields verbatim from overrides.js; fail on divergence.

    Lookup: full word (lowercased) as OV headword, else first token.
    Applies to source overrides/traps or gloss_source=overrides.js items.
    OV entries carry only type/arabic/definition/example(/keys) — there is
    NO sense/ipa/level anywhere in overrides.js (verified 2026-12-14), so
    those three can never be enriched from OV. sense_index (1-based,
    default 1) selects among multi-sense `senses: [...]` entries.
    Mutates items in place; appends loud errors on divergence/range.
    """
    field_map = {"definition": "definition", "example": "example",
                 "type": "type", "arabic_gloss": "arabic"}
    for i, it in enumerate(items):
        if not isinstance(it, dict):
            continue
        if it.get("source") not in ("overrides", "traps") and it.get("gloss_source") != "overrides.js":
            continue
        word = str(it.get("word", "") or "")
        head = word.strip().split()[0].lower() if word.strip() else ""
        entry = ov_map.get(word.strip().lower()) or ov_map.get(head)
        if entry is None:
            continue  # source-accuracy gate reports the missing headword
        key_used = word.strip().lower() if word.strip().lower() in ov_map else head
        idx = it.get("sense_index", 1)
        if not is_plain_int(idx) or idx < 1:
            errors.append(f"items[{i}] sense_index must be an int >= 1, got {idx!r}")
            continue
        senses = entry.get("__senses__")
        if senses is not None:
            if idx > len(senses):
                errors.append(f"items[{i}] sense_index {idx} out of range for overrides.js "
                              f"entry {key_used!r} with {len(senses)} sense(s)")
                continue
            chosen = senses[idx - 1]
        else:
            if idx != 1:
                errors.append(f"items[{i}] sense_index {idx} out of range for single-sense "
                              f"overrides.js entry {key_used!r}")
                continue
            chosen = entry
        strict = it.get("source") == "overrides" or it.get("gloss_source") == "overrides.js"
        for mfield, ofield in field_map.items():
            if ofield not in chosen:
                continue
            cur = it.get(mfield)
            if cur is None or (isinstance(cur, str) and not cur.strip()):
                it[mfield] = chosen[ofield]
            elif strict and str(cur) != chosen[ofield]:
                errors.append(f"items[{i}] {mfield} diverges from overrides.js entry "
                              f"{key_used!r} (no silent divergence): manifest={cur!r} ov={chosen[ofield]!r}")


def item_source_ref_text(item: dict) -> str:
    for key in ("source_ref", "source_refs"):
        v = item.get(key)
        if isinstance(v, str) and v.strip():
            return v.strip()
        if isinstance(v, list) and any(str(x).strip() for x in v):
            return "; ".join(str(x) for x in v if str(x).strip())
    return ""


# Bookend paper fallback: average of slide-01.jpg corners sampled
# 2026-12-14 from marketing/tiktok/2026-12-14-idioms-night (the Daylight
# desk tone around the card sheet). compose_bookends() samples the real
# slide-01 whenever it exists and only falls back to this measured tone.
BOOKEND_PAPER_FALLBACK_RGB = (188, 182, 169)
BOOKEND_KINDS = (("intro", "bookend_intro",
                  "VOLISH mascot V wearing a graduation cap beside a chalkboard that says 'new words!'"),
                 ("outro", "bookend_outro",
                  "VOLISH mascot V giving a thumbs up beside a sign that says 'Learn with VOLISH'"))


def resolve_bookends(manifest: dict) -> tuple[list[str], dict | None]:
    """Validate optional manifest `bookends` {intro, outro} (founder ruling).

    Returns (errors, resolved|None); resolved maps intro/outro to
    {"path": absolute Path inside ROOT, "rel": repo-relative posix str}.
    Absent field -> ([], None): legacy behaviour, byte-identical outputs.
    Present-but-invalid (non-object, missing/extra keys, non-string or
    absolute paths, paths escaping the repo, missing files) fails loud.
    """
    if not isinstance(manifest, dict) or "bookends" not in manifest:
        return [], None
    errors: list[str] = []
    raw = manifest.get("bookends")
    if not isinstance(raw, dict):
        return [f"bookends must be an object {{intro, outro}} if present, got {raw!r}"], None
    raw_alts = manifest.get("bookend_alt_texts")
    if raw_alts is not None:
        if not isinstance(raw_alts, dict):
            errors.append(f"bookend_alt_texts must be an object {{intro, outro}} if present, got {raw_alts!r}")
        else:
            for key in sorted(raw_alts):
                if key not in ("intro", "outro"):
                    errors.append(f"bookend_alt_texts has unknown key {key!r} (allowed: intro, outro)")
                elif not isinstance(raw_alts.get(key), str) or not raw_alts.get(key, "").strip():
                    errors.append(f"bookend_alt_texts.{key} must be a non-empty string, got {raw_alts.get(key)!r}")
    for key in sorted(raw):
        if key not in ("intro", "outro"):
            errors.append(f"bookends has unknown key {key!r} (allowed: intro, outro)")
    resolved: dict = {}
    root = ROOT.resolve()
    for key in ("intro", "outro"):
        if key not in raw:
            errors.append(f"bookends.{key} is required if bookends is present")
            continue
        value = raw.get(key)
        if not isinstance(value, str) or not value.strip():
            errors.append(f"bookends.{key} must be a non-empty repo-relative path string, got {value!r}")
            continue
        rel = value.strip()
        if Path(rel).is_absolute():
            errors.append(f"bookends.{key} must be repo-relative, got absolute path {value!r}")
            continue
        path = (ROOT / rel).resolve()
        if not path.is_relative_to(root):
            errors.append(f"bookends.{key} resolves outside the repo: {value!r}")
            continue
        if not path.is_file():
            errors.append(f"bookends.{key} file not found inside repo: {value!r}")
            continue
        resolved[key] = {"path": path, "rel": path.relative_to(root).as_posix()}
    if errors:
        return errors, None
    return [], resolved


def sample_paper_color(slide_path: Path) -> tuple[int, int, int]:
    """Average the 4 corners of an existing word slide (Daylight desk tone).

    Falls back to BOOKEND_PAPER_FALLBACK_RGB only when the slide cannot
    be read (compose still fails loud earlier on a missing word slide
    in --bookends-only mode, which requires an already-rendered pack).
    """
    try:
        from PIL import Image
        with Image.open(slide_path) as im:
            rgb = im.convert("RGB")
            w, h = rgb.size
            corners = [rgb.getpixel((0, 0)), rgb.getpixel((w - 1, 0)),
                       rgb.getpixel((0, h - 1)), rgb.getpixel((w - 1, h - 1))]
        return tuple(sum(c[i] for c in corners) // len(corners) for i in range(3))  # type: ignore[return-value]
    except Exception:
        return BOOKEND_PAPER_FALLBACK_RGB


def compose_bookend_slide(source_path: Path, out_path: Path,
                         paper_rgb: tuple[int, int, int]) -> None:
    """Composite one bookend source into slides/slide-XX.jpg (JPEG q85).

    Legacy mascot sources (alpha, e.g. webp) are scaled to fit within ~88%
    of the 1080 canvas (both axes, aspect kept, no cropping, so mascot/sign
    text is never cut off) and centred on solid sampled paper. Founder
    ruling 2026-12-19 evening: a fully opaque 1080x1080 cover / feature
    outro is already a full-bleed designed card — copy it through as-is
    instead of scaling and re-papering it.
    """
    from PIL import Image
    with Image.open(source_path) as im:
        src = im.convert("RGBA")
    if src.size == (UPLOAD_PX, UPLOAD_PX) and src.getextrema()[3] == (255, 255):
        out_path.parent.mkdir(parents=True, exist_ok=True)
        src.convert("RGB").save(out_path, "JPEG", quality=85)
        with Image.open(out_path) as jm:
            if jm.size != (UPLOAD_PX, UPLOAD_PX):
                raise RuntimeError(f"bookend {out_path} is {jm.size}, expected {(UPLOAD_PX, UPLOAD_PX)}")
        return
    target = int(UPLOAD_PX * 0.88)
    scale = min(target / src.width, target / src.height)
    new_size = (max(1, round(src.width * scale)), max(1, round(src.height * scale)))
    resized = src.resize(new_size, Image.LANCZOS)
    canvas = Image.new("RGB", (UPLOAD_PX, UPLOAD_PX), tuple(paper_rgb))
    offset = ((UPLOAD_PX - new_size[0]) // 2, (UPLOAD_PX - new_size[1]) // 2)
    canvas.paste(resized, offset, resized)
    out_path.parent.mkdir(parents=True, exist_ok=True)
    canvas.save(out_path, "JPEG", quality=85)
    with Image.open(out_path) as jm:
        if jm.size != (UPLOAD_PX, UPLOAD_PX):
            raise RuntimeError(f"bookend {out_path} is {jm.size}, expected {(UPLOAD_PX, UPLOAD_PX)}")


def compose_bookends(manifest: dict, pack_dir: Path, item_count: int,
                     sample_slide: Path) -> list[dict]:
    """Compose intro/outro bookend slides; shared by full runs and --bookends-only.

    Returns [intro_entry, outro_entry] (slide 0 and item_count+1), or []
    when the manifest carries no bookends. Word cards slide-01..N are
    never renumbered and never touched here.
    """
    errors, resolved = resolve_bookends(manifest)
    if errors:
        raise RuntimeError("; ".join(errors))
    if resolved is None:
        return []
    paper_rgb = sample_paper_color(sample_slide)
    slides_dir = pack_dir / "slides"
    raw_alts = manifest.get("bookend_alt_texts")
    alts = raw_alts if isinstance(raw_alts, dict) else {}
    entries: list[dict] = []
    for key, kind, alt_text in BOOKEND_KINDS:
        alt_value = alts.get(key)
        if isinstance(alt_value, str) and alt_value.strip():
            alt_text = alt_value.strip()
        slide_no = 0 if key == "intro" else item_count + 1
        jpg_path = slides_dir / f"slide-{slide_no:02d}.jpg"
        compose_bookend_slide(resolved[key]["path"], jpg_path, paper_rgb)
        entries.append({
            "slide": slide_no,
            "word": None,
            "kind": kind,
            "source": "bookend",
            "entry_method": "bookend_composite",
            "source_image": resolved[key]["rel"],
            "jpg": str(jpg_path.relative_to(ROOT)) if jpg_path.is_relative_to(ROOT) else str(jpg_path),
            "jpg_size": jpg_path.stat().st_size,
            "jpg_dimensions": [UPLOAD_PX, UPLOAD_PX],
            "alt_text": alt_text,
        })
    return entries


AI_LEVELS = ("A1", "A2", "B1", "B2", "C1", "C2")
AI_DIALECTS = ("msa", "eg", "sa", "ae", "kw", "qa", "bh", "om", "ye", "iq",
               "sy", "lb", "jo", "ps", "sd", "ma", "dz", "tn", "ly", "mr",
               "so", "dj", "km")


def validate(manifest: dict, mode: str = "via_ai") -> tuple[list[str], list[str], dict]:
    """Returns (errors, warnings, gate_results)."""
    errors: list[str] = []
    warnings: list[str] = []
    gates: dict = {}

    # ── _site freshness (export/check path: never export from a stale
    # build; mtime comparison per SITE_FRESH_PAIRS, fail loud) ──────────
    fresh_ok, fresh_errors = site_freshness()
    gates["site_fresh"] = fresh_ok
    errors.extend(fresh_errors)

    # ── schema ──────────────────────────────────────────────────────────
    if "slides" in manifest and "items" not in manifest:
        errors.append("legacy slides[] schema is unsupported (designed HTML slides were "
                      "rejected by founder); use items[] + app Card Studio export")
    for key in ("date", "slug", "pillar", "scheduled_for", "source_refs", "items", "caption"):
        if key not in manifest:
            errors.append(f"manifest is missing required field: {key}")
    items = manifest.get("items")
    if not isinstance(items, list) or not items:
        errors.append("manifest.items must be a non-empty list")
        items = []
    # Founder rule: a post is NEVER a single image; count is dynamic
    # (word cards = items, manifest order, first item = hook choice).
    # The gate is on TOTAL images: items + bookends (2 when present).
    # Absent bookends total == items, so legacy behaviour is unchanged.
    bookends_errors, _bookends_resolved = resolve_bookends(manifest)
    errors.extend(bookends_errors)
    bookends_count = 2 if "bookends" in manifest else 0
    total_images = len(items) + bookends_count
    gates["image_count_in_range"] = 2 <= total_images <= 35
    if "bookends" in manifest:
        gates["bookends_valid"] = not bookends_errors
    if items and not (2 <= total_images <= 35):
        errors.append(f"total image count must be >= 2 and <= 35 (TikTok upload cap; "
                      f"founder rule: never a single image; count is dynamic), got "
                      f"{total_images} (items={len(items)}, bookends={bookends_count})")
    if total_images == 2:
        warnings.append("total image count is 2: passes the hard founder floor (>=2) but is below "
                        "the December plan floor of >= 3")
    custom_count = 0
    for i, it in enumerate(items):
        if not isinstance(it, dict):
            errors.append(f"items[{i}] must be an object")
            continue
        if not str(it.get("word", "") or "").strip():
            errors.append(f"items[{i}] needs non-empty word")
        # Founder correction 2026-12-18: `sense` is the short meaning under
        # the headword (3-4 words); it must never repeat/copy the definition.
        _sense = str(it.get("sense", "") or "").strip()
        _def = str(it.get("definition", "") or "").strip()
        if _sense and _def:
            _norm = lambda s: " ".join(re.sub(r"[^a-z0-9']+", " ", s.lower()).split())
            _sw = _norm(_sense).split()
            if not (3 <= len(_sw) <= 4):
                errors.append(f"items[{i}].sense must be a 3-4 word short meaning label, got {_sense!r} ({len(_sw)} words)")
            if _norm(_sense) in _norm(_def):
                errors.append(f"items[{i}].sense repeats the definition; short meaning must be distinct and concise: sense={_sense!r} definition={_def!r}")
        gloss = it.get("arabic_gloss")
        if mode == "test_seed" and not str(gloss or "").strip():
            errors.append(f"items[{i}] needs non-empty arabic_gloss (seed data)")
        elif gloss is not None and str(gloss).strip() \
                and not ARABIC_SCRIPT_RE.search(str(gloss)):
            errors.append(f"items[{i}] arabic_gloss must contain at least one Arabic-script "
                          f"character (U+0600–U+06FF), got {gloss!r}")
        if mode == "via_ai" and not str(it.get("ai_answer", "") or "").strip():
            errors.append(f"items[{i}] needs non-empty ai_answer (paste-back text from an "
                          "external AI chat) in via_ai published mode; use --test-seed only "
                          "for manual-seed fixtures")
        if mode == "via_ai" and str(it.get("ai_answer", "") or "").strip():
            _ans = {}
            for _line in str(it["ai_answer"]).splitlines():
                if ": " in _line:
                    _k, _v = _line.split(": ", 1)
                    _ans[_k.strip()] = _v.strip()
            for _src, _ak in (("word", "word"), ("sense", "sense"), ("definition", "definition"),
                              ("arabic_gloss", "arabic"), ("type", "type"),
                              ("level", "level"), ("ipa", "ipa")):
                _want = str(it.get(_src, "") or "").strip()
                if _want and _ans.get(_ak, "").strip() != _want:
                    errors.append(f"items[{i}].ai_answer {_ak} must match item {_src} "
                                  f"(got ai_answer={_ans.get(_ak)!r}, item={_want!r})")
        src = it.get("source")
        if src not in ITEM_SOURCES:
            errors.append(f"items[{i}].source must be one of {ITEM_SOURCES}, got {src!r}")
        if "gloss_source" in it and it.get("gloss_source") not in GLOSS_SOURCES:
            errors.append(f"items[{i}].gloss_source must be one of {GLOSS_SOURCES}, "
                          f"got {it.get('gloss_source')!r}")
        if "sense_index" in it and (not is_plain_int(it.get("sense_index")) or it.get("sense_index") < 1):
            errors.append(f"items[{i}].sense_index must be an int >= 1 if present, "
                          f"got {it.get('sense_index')!r}")
        if src == "custom":
            custom_count += 1
            if not item_source_ref_text(it):
                errors.append(f"items[{i}] (custom) needs non-empty source_ref text "
                              "(provenance for the authored definition/example)")
            if mode == "test_seed":
                for f in ("definition", "example"):
                    if not str(it.get(f, "") or "").strip():
                        errors.append(f"items[{i}] (custom) needs non-empty {f}")
    if not isinstance(manifest.get("source_refs"), list):
        errors.append("manifest.source_refs must be a list (provenance refs)")
    gates["custom_items_unverified_by_script"] = custom_count or None
    if custom_count:
        warnings.append(f"{custom_count} custom item(s): definition/example are authored text; "
                        "this script cannot dictionary-check them (reviewer gate judges accuracy)")

    # ── sound gate (founder ruling: NO music at all) ────────────────────
    sound_ok = True
    for field in ("sound", "sound_type"):
        if field in manifest and manifest.get(field) is not None:
            v = manifest.get(field)
            if not (isinstance(v, str) and v.strip().lower() == "none"):
                sound_ok = False
                errors.append(f"{field} must be absent or \"none\" (no music at all), got {v!r}")
    if manifest.get("music") is not None:
        sound_ok = False
        errors.append(f"music field present ({manifest.get('music')!r}); packs are silent (sound: \"none\")")
    if manifest.get("sound_track_logged_at_upload") is True:
        sound_ok = False
        errors.append("sound_track_logged_at_upload=true before upload is impossible; "
                      "automation fills it post-upload, this script never sets it")
    gates["sound_none"] = sound_ok

    # ── viral metadata enums (validate if present; renders nothing) ─────
    meta_ok = True

    def meta_err(msg: str) -> None:
        nonlocal meta_ok
        meta_ok = False
        errors.append(msg)

    if "series_tag" in manifest:
        v = manifest.get("series_tag")
        if not isinstance(v, str) or not v.strip():
            meta_err(f"series_tag must be a non-empty string if present, got {v!r}")
    for field in ("series_part", "series_total"):
        if field in manifest and manifest.get(field) is not None:
            v = manifest.get(field)
            if not is_plain_int(v) or v < 1:
                meta_err(f"{field} must be an int >= 1 or null if present, got {v!r}")
    if is_plain_int(manifest.get("series_part")) and is_plain_int(manifest.get("series_total")) \
            and manifest["series_part"] > manifest["series_total"]:
        meta_err(f"series_part ({manifest['series_part']}) must not exceed "
                 f"series_total ({manifest['series_total']})")
    if "portfolio_class" in manifest and manifest.get("portfolio_class") not in PORTFOLIO_CLASSES:
        meta_err(f"portfolio_class must be one of {PORTFOLIO_CLASSES}, got {manifest.get('portfolio_class')!r}")
    if "viral_mechanism" in manifest:
        v = manifest.get("viral_mechanism")
        if not isinstance(v, list) or not all(isinstance(x, str) and x in VIRAL_MECHANISMS for x in v):
            meta_err(f"viral_mechanism must be a list of {VIRAL_MECHANISMS}, got {v!r}")
    if "hook_code" in manifest and manifest.get("hook_code") not in HOOK_CODES:
        meta_err(f"hook_code must be one of {HOOK_CODES}, got {manifest.get('hook_code')!r}")
    # Paper/format founder ruling: Daylight (light) + Square ONLY.
    paper_raw = manifest.get("paper")
    gates["paper_daylight"] = paper_raw is None or (
        isinstance(paper_raw, str) and paper_raw.strip().lower() in ("daylight", "light"))
    if not gates["paper_daylight"]:
        meta_err(f"paper must be \"daylight\" (\"light\" accepted) if present — exports are "
                 f"LIGHT mode only, never lamplight/night/dark; got {paper_raw!r}")
    fmt_raw = manifest.get("format")
    gates["format_square"] = fmt_raw is None or (
        isinstance(fmt_raw, str) and fmt_raw.strip().lower() == "square")
    if not gates["format_square"]:
        meta_err(f"format must be \"square\" if present — exports are SQUARE only, "
                 f"never Story/vertical; got {fmt_raw!r}")
    if "slides" in manifest and "items" in manifest:
        meta_err("manifest carries both legacy slides[] and items[]; use items[] only")
    gates["viral_fields_valid"] = meta_ok

    # ── source accuracy (verbatim substring, paths from script location) ──
    traps_text = read_source_text(USAGE_TRAPS_JS)
    overrides_text = read_source_text(OVERRIDES_JS)
    if traps_text is None or overrides_text is None:
        missing_src = [str(p.relative_to(ROOT)) for p, txt
                       in ((USAGE_TRAPS_JS, traps_text), (OVERRIDES_JS, overrides_text)) if txt is None]
        errors.append("source files unreadable: " + ", ".join(missing_src))

    # ── OV enrichment (fill missing from overrides.js verbatim; OV has no
    #    sense/ipa/level fields — those remain manifest-authored) ─────────
    if overrides_text is not None:
        try:
            ov_map = parse_overrides(overrides_text)
        except Exception as exc:
            ov_map = {}
            errors.append(f"could not parse app/data/overrides.js: {exc}")
        if ov_map:
            enrich_items(items, ov_map, errors)
    gates["ov_enrichment_applied"] = overrides_text is not None

    source_ok = True
    for i, it in enumerate(items):
        if not isinstance(it, dict) or traps_text is None or overrides_text is None:
            continue
        src = it.get("source")
        word = str(it.get("word", "") or "")
        head = word.strip().split()[0] if word.strip() else ""
        def verbatim(container: str, value: str) -> bool:
            return bool(value) and value in container
        if src == "overrides":
            for f in ("definition", "example"):
                v = str(it.get(f, "") or "")
                if v and not verbatim(overrides_text, v):
                    source_ok = False
                    errors.append(f"items[{i}] (overrides) {f} not found verbatim in "
                                  f"app/data/overrides.js: {v!r}")
            if word and word not in overrides_text and f'"{head.lower()}"' not in overrides_text \
                    and f'"{head}"' not in overrides_text:
                source_ok = False
                errors.append(f"items[{i}] (overrides) word/headword not found in overrides.js: {word!r}")
        elif src == "traps":
            ex = str(it.get("example", "") or "")
            if ex and not (verbatim(traps_text, ex) or verbatim(overrides_text, ex)):
                source_ok = False
                errors.append(f"items[{i}] (traps) example not found verbatim in "
                              f"usage-traps.js or overrides.js: {ex!r}")
            df = str(it.get("definition", "") or "")
            if df and not (verbatim(traps_text, df) or verbatim(overrides_text, df)):
                source_ok = False
                errors.append(f"items[{i}] (traps) definition found verbatim in neither "
                              f"usage-traps.js nor overrides.js: {df!r}")
            if word and word not in traps_text and head not in traps_text:
                source_ok = False
                errors.append(f"items[{i}] (traps) word/headword not found in usage-traps.js: {word!r}")
        # customs: deliberately no dictionary check (see warnings/docstring)
        if it.get("gloss_source") == "overrides.js":
            g = str(it.get("arabic_gloss", "") or "")
            if g and g not in overrides_text:
                source_ok = False
                errors.append(f"items[{i}] gloss_source=overrides.js but arabic_gloss not found "
                              f"verbatim in app/data/overrides.js: {g!r}")
    gates["source_accuracy"] = source_ok and traps_text is not None and overrides_text is not None

    # ── completeness gate (after enrichment; founder: cards show EVERYTHING) ──
    # test_seed mode: manifest itself must be complete. via_ai mode: the
    # gate moves to export-time read-back (AI parse + autofill + flagged
    # authored fallback must leave every field non-empty).
    if mode == "test_seed":
        complete_ok = True
        for i, it in enumerate(items):
            if not isinstance(it, dict):
                continue
            missing_fields = [f for f in REQUIRED_ITEM_FIELDS
                              if not (isinstance(it.get(f), str) and it.get(f).strip())]
            if missing_fields:
                complete_ok = False
                errors.append(f"items[{i}] ({it.get('word')!r}) incomplete — missing fields: "
                              f"{', '.join(missing_fields)} (required: {', '.join(REQUIRED_ITEM_FIELDS)})")
        gates["completeness"] = complete_ok
    else:
        gates["completeness"] = None  # enforced on read-back at export time

    # ── joint text gates (normalized) ───────────────────────────────────
    texts = collect_texts(manifest)
    norm_texts = [(where, normalize_ar(t)) for where, t in texts]
    caption = manifest.get("caption") if isinstance(manifest.get("caption"), str) else ""

    bad_brand_where = [(name, where) for name, rx in FORBIDDEN_BRAND
                       for where, t in norm_texts if rx.search(t)]
    gates["forbidden_brand_absent"] = not bad_brand_where
    for name, where in bad_brand_where:
        errors.append(f"forbidden brand form present in {where}: {name} "
                      f"(the brand is {BRAND_AR}; provenance source_refs are the only exempt field)")
    old_domain_hits = [where for where, t in norm_texts if OLD_DOMAIN_RE.search(t)]
    gates["old_domain_absent"] = not old_domain_hits
    for where in old_domain_hits:
        errors.append(f"old vocab-study domain present in {where} (site is {SITE_URL})")
    gates["brand_ar_in_caption"] = BRAND_AR in normalize_ar(caption)
    if caption and BRAND_AR not in normalize_ar(caption):
        errors.append(f"caption must contain the Arabic brand {BRAND_AR}")

    daily_hits = [(name, where) for name, rx in DAILY_CLAIM_PATTERNS
                  for where, t in norm_texts if rx.search(t)]
    gates["no_daily_app_claim"] = not daily_hits
    for name, where in daily_hits:
        errors.append(f"daily-app claim pattern matched in {where} ({name}); "
                      "slide-count phrasing about this post is fine, app-per-day claims are not")

    gates["caption_has_site_url"] = SITE_URL in caption
    if caption and SITE_URL not in caption:
        errors.append(f"caption must contain {SITE_URL} exactly")
    bio_hits: list[str] = []
    for where, t in norm_texts:
        for phrase in BIO_LINK_AR:
            if phrase in t:
                bio_hits.append(f"{where}: {phrase!r}")
        if BIO_LINK_EN_RE.search(t):
            bio_hits.append(f"{where}: 'link in bio'/'bio link'")
    gates["bio_link_phrase_ok"] = not bio_hits or manifest.get("bio_link_verified") is True
    if bio_hits and manifest.get("bio_link_verified") is not True:
        errors.append("bio-link phrase present without bio_link_verified=true: " + "; ".join(bio_hits))

    # ── search_phrase / series_tag caption-first-line (metadata only) ───
    if "search_phrase" in manifest and manifest.get("search_phrase") is not None:
        phrase = manifest.get("search_phrase")
        gates["search_phrase_at_caption_start"] = (
            isinstance(phrase, str) and bool(phrase.strip())
            and caption.strip().startswith(phrase.strip()))
        if not gates["search_phrase_at_caption_start"]:
            errors.append(f"search_phrase must be the exact start of caption (after strip): {phrase!r}")
    else:
        gates["search_phrase_at_caption_start"] = None
    if manifest.get("search_phrase") is None and isinstance(manifest.get("series_tag"), str) \
            and manifest["series_tag"].strip():
        first_line = caption.strip().splitlines()[0].strip() if caption.strip() else ""
        gates["series_caption_first_line"] = first_line == manifest["series_tag"].strip()
        if not gates["series_caption_first_line"]:
            errors.append("with series_tag and no search_phrase, caption first line must equal series_tag")
    else:
        gates["series_caption_first_line"] = None

    # ── share_trigger leak gate ─────────────────────────────────────────
    leak_ok = True
    st = manifest.get("share_trigger")
    if st is not None:
        if not isinstance(st, dict):
            leak_ok = False
            errors.append("share_trigger must be an object {intended, scenario} if present")
        else:
            if "intended" in st and not isinstance(st.get("intended"), bool):
                leak_ok = False
                errors.append(f"share_trigger.intended must be a bool if present, got {st.get('intended')!r}")
            scenario = st.get("scenario")
            if scenario is not None and not isinstance(scenario, str):
                leak_ok = False
                errors.append("share_trigger.scenario must be a string if present")
            elif isinstance(scenario, str) and normalize_ar(scenario).strip():
                needle = normalize_ar(scenario).strip().lower()
                for where, t in norm_texts:
                    if needle in t.lower():
                        leak_ok = False
                        errors.append(f"share_trigger scenario leaked into rendered text at {where} "
                                      "(scenario is internal-only and must never appear in caption/items)")
                        break
    gates["share_trigger_no_leak"] = leak_ok

    # ── hashtags (founder rule: brand tag always present, max 5 total) ──
    hashtag_tokens = re.findall(r"#\S+", caption)
    gates["hashtag_brand_present"] = bool(re.search(r"#volish\b", caption, re.IGNORECASE))
    if not gates["hashtag_brand_present"]:
        errors.append("caption must contain the brand hashtag #volish (case-insensitive)")
    gates["hashtag_count_within_limit"] = len(hashtag_tokens) <= 5
    if len(hashtag_tokens) > 5:
        errors.append(f"caption has {len(hashtag_tokens)} hashtags (max 5): {' '.join(hashtag_tokens)}")

    # ── ai_profile (via_ai prompt identity; validated if present) ───────
    prof = manifest.get("ai_profile")
    if prof is not None:
        if not isinstance(prof, dict):
            errors.append("ai_profile must be an object {level, dialect} if present")
        else:
            if "level" in prof and prof.get("level") not in AI_LEVELS:
                errors.append(f"ai_profile.level must be one of {AI_LEVELS}, got {prof.get('level')!r}")
            if "dialect" in prof and prof.get("dialect") not in AI_DIALECTS:
                errors.append(f"ai_profile.dialect must be one of {AI_DIALECTS}, got {prof.get('dialect')!r}")

    if len(caption) > 2200:
        warnings.append(f"caption is {len(caption)} chars (TikTok limit is 2200)")
    gates["schema"] = not errors
    return errors, warnings, gates


def write_status(pack_dir: Path, payload: dict) -> Path:
    path = pack_dir / "status.json"
    path.write_text(json.dumps(payload, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    return path


def append_log(pack_dir: Path, line: str) -> None:
    path = pack_dir / "LOG.md"
    prefix = "" if path.exists() else "# TikTok pack log\n\n"
    with path.open("a", encoding="utf-8") as fh:
        fh.write(prefix + line.rstrip("\n") + "\n")


def fail(pack_dir: Path, manifest_path: Path, manifest: dict, errors: list[str],
         warnings: list[str], gates: dict, state: str = "needs_fix") -> int:
    for e in errors:
        print(f"ERROR: {e}", file=sys.stderr)
    for w in warnings:
        print(f"WARN: {w}", file=sys.stderr)
    payload = {
        "state": state,
        "manifest": str(manifest_path),
        "date": manifest.get("date") if isinstance(manifest, dict) else None,
        "slug": manifest.get("slug") if isinstance(manifest, dict) else None,
        "checked_at": now_iso(),
        "format": "square",
        "paper": "daylight",
        "sound": "none",
        "gates": gates,
        "warnings": warnings,
        "errors": errors,
    }
    pack_dir.mkdir(parents=True, exist_ok=True)
    write_status(pack_dir, payload)
    append_log(pack_dir, f"- {now_iso()} | {(manifest.get('slug') if isinstance(manifest, dict) else None) or manifest_path.parent.name} "
                         f"| state={state} | gates failed: {'; '.join(errors)}")
    print(f"FAILED ({state}): status written to {pack_dir / 'status.json'}", file=sys.stderr)
    return 2


# ── App export (headless Chrome over a temp file:// copy of _site) ──────

def find_chrome() -> str | None:
    return next((shutil.which(c) for c in ("google-chrome", "chromium", "chromium-browser")
                 if shutil.which(c)), None)


def _core_meaning(definition: str) -> str:
    """First sentence only (D-036, founder 2026-12-22): card definitions are
    the core meaning; usage-trap appendices stay in caption/cover/outro only.
    Mirrors spoken_meaning() in tools/tiktok-video/make_video.py. Manifest
    gates still validate the full approved definition — truncation applies
    only to what is fed to the Card Studio render."""
    s = str(definition or "").strip()
    first = s.split(". ")[0].strip() if ". " in s else s
    if len(first.split()) < 4:
        return s
    return first if first.endswith(".") else first + "."


def app_items(items: list[dict]) -> list[dict]:
    """Manifest items -> VS.store.saveUserWords objects (app field names)."""
    out = []
    for it in items:
        w = {"word": str(it.get("word", "")).strip()}
        for src_f, dst_f in (("sense", "sense"), ("definition", "definition"),
                             ("example", "example"), ("type", "type"),
                             ("level", "level"), ("ipa", "ipa")):
            v = it.get(src_f)
            if isinstance(v, str) and v.strip():
                v = v.strip()
                if dst_f == "definition":
                    v = _core_meaning(v)
                w[dst_f] = v
        gloss = it.get("arabic_gloss")
        if isinstance(gloss, str) and gloss.strip():
            w["arabic"] = gloss.strip()  # drawn on the card (Arabic meaning line) + QR payload
        out.append(w)
    return out


def export_script(items_json: str) -> str:
    """Injected automation: seed all items, export the ?tkitem=N-th card.

    Sequence mirrors a human using Card Studio: seed via the store API,
    open the word's studio page, ensure Square format, click the app's
    own Download button. Progress is reported in a hidden #tk-check div
    (read back via --dump-dom) including the exact QR link painted.
    """
    return (
        "<script>(async () => {\n"
        "const ITEMS = " + items_json + ";\n"
        "const mark = (t) => { let d = document.getElementById('tk-check');"
        " if(!d){ d=document.createElement('div'); d.id='tk-check'; d.style.display='none';"
        " document.body.appendChild(d);} d.textContent=t; };\n"
        "const wait = async (fn,label,tries) => { for(let i=0;i<(tries||600);i++){"
        " try{ const v=fn(); if(v) return v; }catch(e){}"
        " await new Promise(r=>setTimeout(r,250)); } throw new Error('timeout '+label); };\n"
        "try {\n"
        " const idx = Number(new URLSearchParams(location.search).get('tkitem') || 0);\n"
        " const item = ITEMS[idx];\n"
        " if(!item) throw new Error('no item at tkitem='+idx);\n"
        " const doneKey = 'tk_done_' + idx;\n"
        " const cached = localStorage.getItem(doneKey);\n"
        " await wait(() => window.VS && VS.store && VS.store.ready, 'VS.store.ready');\n"
        " await VS.store.ready;\n"
        " const res = VS.store.saveUserWords(ITEMS);\n"
        " await VS.store.flush();\n"
        " const w = VS.allWords().find(x => VS.wordKey(x.word, x.sense) === VS.wordKey(item.word, item.sense));\n"
        " if(!w) throw new Error('seeded word not found: '+item.word);\n"
        " const id = VS.idOf(w);\n"
        " const missing = ['word','sense','definition','example','type','ipa','level','arabic']"
        ".filter(f => !String(w[f] || '').trim());\n"
        " if(missing.length) throw new Error('read-back incomplete for '+w.word+' missing: '+missing.join(','));\n"
        " if(cached){ mark('TK_OK_CACHED link='+cached); return; }\n"
        " location.hash = '#/image?id=' + encodeURIComponent(id);\n"
        " const ensurePressed = async (sel, label) => {"
        " await wait(() => { const x=document.querySelector(sel);"
        " if(x && x.getAttribute('aria-pressed')==='true') return x;"
        " if(x) x.click(); return null; }, label, 400); };\n"
        " await ensurePressed('[data-action=\"studio-format\"][data-value=\"square\"]', 'square format pressed');\n"
        " await ensurePressed('[data-action=\"studio-theme\"][data-value=\"paper\"]', 'daylight paper pressed');\n"
        " const canvas = await wait(() => { const c=document.querySelector('.studio-canvas');"
        " const b=document.querySelector('[data-action=\"studio-download\"]');"
        " const sq=document.querySelector('[data-action=\"studio-format\"][data-value=\"square\"]');"
        " const pp=document.querySelector('[data-action=\"studio-theme\"][data-value=\"paper\"]');"
        " return (c && c.__vsLayout && b && !b.disabled && sq && sq.getAttribute('aria-pressed')==='true'"
        " && pp && pp.getAttribute('aria-pressed')==='true') ? c : null; }, 'studio square+daylight ready', 800);\n"
        " const link = canvas.__vsLayout.link;\n"
        " document.querySelector('[data-action=\"studio-download\"]').click();\n"
        " await new Promise(r=>setTimeout(r,5000));\n"
        " localStorage.setItem(doneKey, link);\n"
        " mark('TK_OK link=' + link);\n"
        "} catch(e) { mark('TK_FAIL ' + (e && e.message ? e.message : e)); }\n"
        "})();</script>"
    )


def run_chrome_export(chrome: str, site_index: Path, idx: int, profile_dir: Path,
                      home_dir: Path) -> tuple[bool, str]:
    """One headless run for item idx; returns (ok, detail-with-link-or-error)."""
    url = site_index.as_uri() + f"?tkitem={idx}"
    env = dict(os.environ, HOME=str(home_dir))
    try:
        proc = subprocess.run(
            [chrome, "--headless=new", "--disable-gpu", "--hide-scrollbars",
             "--allow-file-access-from-files",
             f"--user-data-dir={profile_dir}",
             "--window-size=500,900", "--virtual-time-budget=120000",
             "--dump-dom", url],
            capture_output=True, timeout=240, check=False, env=env)
    except (OSError, subprocess.TimeoutExpired) as exc:
        return False, f"chrome failed: {exc}"
    dom = proc.stdout.decode("utf-8", "ignore")
    m = re.search(r'id="tk-check"[^>]*>(TK_OK|TK_OK_CACHED|TK_FAIL)([^<]*)</div>', dom)
    if not m:
        return False, "no #tk-check marker in DOM (app boot/script did not finish)"
    if m.group(1) == "TK_FAIL":
        return False, f"TK_FAIL {m.group(2).strip()}"
    # Full marker tail after TK_OK: "link=<url> [AIJSON={...}]" (via_ai).
    return True, m.group(2).strip()


def wait_for_download(downloads: Path, before: dict[str, int], timeout_s: float = 60.0) -> Path | None:
    """Poll for a new completed .png (stable size, no .crdownload sibling)."""
    deadline = time.monotonic() + timeout_s
    last_size: int | None = None
    candidate: Path | None = None
    while time.monotonic() < deadline:
        if any(p.suffix == ".crdownload" for p in downloads.glob("*")):
            candidate = None
            last_size = None
        else:
            for p in sorted(downloads.glob("*.png")):
                if p.name not in before:
                    try:
                        size = p.stat().st_size
                    except OSError:
                        continue
                    if candidate == p and size == last_size and size > 0:
                        return p
                    candidate, last_size = p, size
        time.sleep(0.5)
    return None


def pil_dark_count(png_path: Path, region: tuple[int, int, int, int]) -> int:
    from PIL import Image
    with Image.open(png_path) as im:
        crop = im.convert("RGB").crop(region)
    px = crop.load()
    w, h = crop.size
    count = 0
    for y in range(h):
        for x in range(w):
            r, g, b = px[x, y][:3]
            if r < 80 and g < 80 and b < 100:
                count += 1
    return count


def export_script_via_ai(payload_json: str) -> str:
    """Add-with-AI path (identical app functions the UI calls).

    Per item: set profile (level/dialect) -> VS.aiPrompt (real prompt,
    length recorded) -> VS.parseAiWord(manifest ai_answer paste-back) ->
    ai-add-style field mapping -> VS.store.saveUserWords ->
    auto-fill only when the AI answer is missing a field (complete AI answers keep
    their locked headword; auto-fill's alias/base rename would mutate e.g.
    'be used to' -> 'used to') -> fillUserWord/editUserWord
    authored fallback for still-empty fields -> read-back completeness
    assert -> Square/Daylight studio export (app Download button).
    Marker carries link + AIJSON {ai, readback, provenance, prompt_chars}.
    """
    return (
        "<script>(async () => {\n"
        "const PAYLOAD = " + payload_json + ";\n"
        "const ITEMS = PAYLOAD.items, PROFILE = PAYLOAD.profile;\n"
        "const mark = (t) => { let d = document.getElementById('tk-check');"
        " if(!d){ d=document.createElement('div'); d.id='tk-check'; d.style.display='none';"
        " document.body.appendChild(d);} d.textContent=t; };\n"
        "const wait = async (fn,label,tries) => { for(let i=0;i<(tries||600);i++){"
        " try{ const v=fn(); if(v) return v; }catch(e){}"
        " await new Promise(r=>setTimeout(r,250)); } throw new Error('timeout '+label); };\n"
        "try {\n"
        " const idx = Number(new URLSearchParams(location.search).get('tkitem') || 0);\n"
        " const item = ITEMS[idx];\n"
        " if(!item) throw new Error('no item at tkitem='+idx);\n"
        " await wait(() => window.VS && VS.store && VS.store.ready, 'VS.store.ready');\n"
        " await VS.store.ready;\n"
        " VS.store.setSetting('level', PROFILE.level);\n"
        " VS.store.setSetting('dialect', PROFILE.dialect);\n"
        " await VS.store.flush();\n"
        " const prompt = VS.aiPrompt({word:item.word, known: VS.knownSenses ? VS.knownSenses(item.word) : []});\n"
        " const parsed = VS.parseAiWord(item.ai_answer);\n"
        " const w = {word: parsed.word || item.word, tags: []};\n"
        " ['arabic','sense','definition','example','type','level','ipa','context','source','memory']"
        ".forEach(k => { if(parsed[k]) w[k] = String(parsed[k]).trim(); });\n"
        " if(parsed.synonyms) w.synonyms = VS.parseTags(parsed.synonyms).slice(0,6);\n"
        " if(parsed.antonyms) w.antonyms = VS.parseTags(parsed.antonyms).slice(0,4);\n"
        " if(parsed.goes) w.goes = VS.parseTags(parsed.goes).slice(0,6);\n"
        " const mistake = VS.mistakeOf ? VS.mistakeOf(parsed) : null; if(mistake) w.mistake = mistake;\n"
        " const res = VS.store.saveUserWords([w]);\n"
        " await VS.store.flush();\n"
        " const addedIds = (res.added || []).map(x => x.id);\n"
        " const aiComplete = ['sense','definition','example','type','ipa','level','arabic'].every(f => String(w[f] || '').trim());\n"
        " if(addedIds.length && !aiComplete && VS.autofill && VS.autofill.fill) VS.autofill.fill(addedIds);\n"
        " if(addedIds.length && !aiComplete) await wait(() => addedIds.every(id => !VS.autofill.pending(id)) ? true : null, 'autofill settle', 320);\n"
        " let w2 = VS.allWords().find(x => VS.wordKey(x.word, x.sense) === VS.wordKey(w.word, w.sense))"
        " || VS.allWords().find(x => VS.wordKey(x.word) === VS.wordKey(w.word));\n"
        " if(!w2) throw new Error('AI-saved word not found after add: '+item.word);\n"
        " const FIELDS = ['sense','definition','example','type','ipa','level','arabic'];\n"
        " const origin = {};\n"
        " FIELDS.forEach(f => { origin[f] = parsed[f] ? 'ai_filled' : (String(w2[f] || '').trim() ? 'ai_filled' : null); });\n"
        " const ref = item.ref || {};\n"
        " for(const f of FIELDS){ if(String(w2[f] || '').trim()) continue;"
        " const refVal = f === 'arabic' ? ref.arabic_gloss : ref[f];"
        " if(refVal){ if(f === 'sense'){ const er = VS.store.editUserWord(w2.id, {sense:String(refVal)});"
        " if(er && er.id) w2 = VS.byId[er.id] || w2; }"
        " else { VS.store.fillUserWord(w2.id, {[f]: String(refVal)}, ''); w2 = VS.byId[w2.id] || w2; }"
        " origin[f] = 'authored_fallback'; } }\n"
        " await VS.store.flush();\n"
        " w2 = VS.byId[w2.id] || w2;\n"
        " const missing = ['word','sense','definition','example','type','ipa','level','arabic']"
        ".filter(f => !String(w2[f] || '').trim());\n"
        " if(missing.length) throw new Error('read-back incomplete for '+w2.word+' missing: '+missing.join(','));\n"
        " const id = w2.id;\n"
        " location.hash = '#/image?id=' + encodeURIComponent(id);\n"
        " const ensurePressed = async (sel, label) => {"
        " await wait(() => { const x=document.querySelector(sel);"
        " if(x && x.getAttribute('aria-pressed')==='true') return x;"
        " if(x) x.click(); return null; }, label, 400); };\n"
        " await ensurePressed('[data-action=\"studio-format\"][data-value=\"square\"]', 'square format pressed');\n"
        " await ensurePressed('[data-action=\"studio-theme\"][data-value=\"paper\"]', 'daylight paper pressed');\n"
        " const canvas = await wait(() => { const c=document.querySelector('.studio-canvas');"
        " const b=document.querySelector('[data-action=\"studio-download\"]');"
        " const sq=document.querySelector('[data-action=\"studio-format\"][data-value=\"square\"]');"
        " const pp=document.querySelector('[data-action=\"studio-theme\"][data-value=\"paper\"]');"
        " return (c && c.__vsLayout && b && !b.disabled && sq && sq.getAttribute('aria-pressed')==='true'"
        " && pp && pp.getAttribute('aria-pressed')==='true') ? c : null; }, 'studio square+daylight ready', 800);\n"
        " const link = canvas.__vsLayout.link;\n"
        " document.querySelector('[data-action=\"studio-download\"]').click();\n"
        " await new Promise(r=>setTimeout(r,5000));\n"
        " const pick = (o, ks) => { const r={}; ks.forEach(k=>{ if(o[k]) r[k]=o[k]; }); return r; };\n"
        " const aiJson = {ai: pick(parsed, ['sense','definition','example','type','ipa','level','arabic']),"
        " readback: pick(w2, ['word','sense','definition','example','type','ipa','level','arabic']),"
        " provenance: origin, prompt_chars: prompt.length};\n"
        " mark('TK_OK link=' + link + ' AIJSON=' + JSON.stringify(aiJson));\n"
        "} catch(e) { mark('TK_FAIL ' + (e && e.message ? e.message : e)); }\n"
        "})();</script>"
    )


def _tokens(text: str) -> set[str]:
    return set(re.findall(r"[a-z0-9']+|[\u0600-\u06FF]+", (text or "").lower()))


def accuracy_check(item: dict, ai: dict) -> list[str]:
    """Heuristic accuracy gate: AI-parsed fields vs manifest approved fields."""
    errs: list[str] = []
    word = str(item.get("word", "") or "")
    def overlap(a: set[str], b: set[str]) -> float:
        if not a or not b:
            return 0.0
        return len(a & b) / min(len(a), len(b))
    ref_def = str(item.get("definition", "") or "")
    ai_def = str(ai.get("definition", "") or "")
    if ref_def and ai_def and overlap(_tokens(ref_def), _tokens(ai_def)) < 0.4:
        errs.append(f"accuracy FAIL definition: AI {ai_def!r} vs approved {ref_def!r}")
    ref_gloss = str(item.get("arabic_gloss", "") or "")
    ai_gloss = str(ai.get("arabic", "") or "")
    if ref_gloss and ai_gloss:
        if normalize_ar(ref_gloss).strip() not in normalize_ar(ai_gloss) \
                and normalize_ar(ai_gloss).strip() not in normalize_ar(ref_gloss) \
                and overlap(_tokens(ref_gloss), _tokens(ai_gloss)) < 0.5:
            errs.append(f"accuracy FAIL arabic gloss: AI {ai_gloss!r} vs approved {ref_gloss!r}")
    ai_ex = str(ai.get("example", "") or "")
    first = word.strip().split()[0].lower() if word.strip() else ""
    if ai_ex and first and first not in ai_ex.lower():
        errs.append(f"accuracy FAIL example does not use the phrase: AI example {ai_ex!r} (word {word!r})")
    return errs


def render_pack(manifest: dict, pack_dir: Path, manifest_path: Path,
                warnings: list[str], gates: dict, mode: str = "via_ai") -> dict:
    from PIL import Image

    chrome = find_chrome()
    if chrome is None:
        raise RuntimeError("needs google-chrome or chromium (same requirement as tools/screenshots.py)")
    if not (SITE_DIR / "index.html").is_file():
        raise RuntimeError("_site/ is missing — run python3 tools/build.py first "
                           "(exports serve the built app, like tools/screenshots.py)")

    items = manifest["items"]
    app_words = app_items(items)
    slides_dir = pack_dir / "slides"
    masters_dir = pack_dir / "masters"
    slides_dir.mkdir(parents=True, exist_ok=True)
    masters_dir.mkdir(parents=True, exist_ok=True)
    files = []
    qr_links: list[str] = []
    qr_smoke: dict | None = None

    with tempfile.TemporaryDirectory(prefix="volish-tiktok-export-") as td:
        work = Path(td)
        site_copy = work / "site"
        shutil.copytree(SITE_DIR, site_copy)
        index_path = site_copy / "index.html"
        page = index_path.read_text(encoding="utf-8")
        if "</body>" not in page:
            raise RuntimeError("_site/index.html has no </body> to inject the export script")
        if mode == "via_ai":
            prof = manifest.get("ai_profile") if isinstance(manifest.get("ai_profile"), dict) else {}
            payload = {
                "profile": {"level": prof.get("level", "B1"), "dialect": prof.get("dialect", "eg")},
                "items": [{
                    "word": it.get("word"), "ai_answer": it.get("ai_answer", ""),
                    "ref": {k: it.get(k) for k in ("sense", "definition", "example", "type", "ipa", "level", "arabic_gloss")},
                } for it in items],
            }
            script = export_script_via_ai(json.dumps(payload, ensure_ascii=False))
        else:
            script = export_script(json.dumps(app_words, ensure_ascii=False))
        index_path.write_text(page.replace("</body>", script + "</body>"), encoding="utf-8")
        home_dir = work / "home"
        downloads = home_dir / "Downloads"
        downloads.mkdir(parents=True)
        profile_dir = work / "profile"
        (profile_dir / "Default").mkdir(parents=True)
        (profile_dir / "Default" / "Preferences").write_text(json.dumps({
            "download": {"default_directory": str(downloads), "prompt_for_download": False},
            "profile": {"default_content_setting_values": {"automatic_downloads": 1}},
        }), encoding="utf-8")

        for idx, item in enumerate(items):
            before = {p.name: p.stat().st_size for p in downloads.glob("*") if p.is_file()}
            ok, detail = run_chrome_export(chrome, index_path, idx, profile_dir, home_dir)
            if not ok:
                raise RuntimeError(f"app export failed for items[{idx}] ({item.get('word')!r}): {detail}")
            lm = re.search(r"link=(\S+)", detail)
            link = lm.group(1) if lm else ""
            ai_json = None
            if mode == "via_ai":
                am = re.search(r"AIJSON=(\{.*\})\s*$", detail)
                if not am:
                    raise RuntimeError(f"items[{idx}] via_ai run returned no AIJSON read-back")
                try:
                    ai_json = json.loads(am.group(1))
                except json.JSONDecodeError as exc:
                    raise RuntimeError(f"items[{idx}] AIJSON unparsable: {exc}")
                acc_errs = accuracy_check(item, ai_json.get("ai") or {})
                if acc_errs:
                    raise RuntimeError(f"items[{idx}] ({item.get('word')!r}) " + "; ".join(acc_errs)
                                       + " — wrong-sense AI output is escalated, never hand-overridden")
            if not link.startswith(CANONICAL_QR_PREFIX):
                raise RuntimeError(
                    f"items[{idx}] QR link is not canonical: {link[:90]!r} "
                    f"(expected prefix {CANONICAL_QR_PREFIX!r}; refusing a localhost QR)")
            qr_links.append(link)
            downloaded = wait_for_download(downloads, before)
            if downloaded is None:
                raise RuntimeError(f"app export for items[{idx}] produced no downloaded PNG in {downloads}")
            master_png = masters_dir / f"slide-{idx + 1:02d}.png"
            shutil.move(str(downloaded), str(master_png))
            with Image.open(master_png) as im:
                if im.size != (MASTER_PX, MASTER_PX):
                    raise RuntimeError(f"items[{idx}] export is {im.size}, expected {(MASTER_PX, MASTER_PX)} square")
                upload = im.convert("RGB").resize((UPLOAD_PX, UPLOAD_PX), Image.LANCZOS)
            jpg_path = slides_dir / f"slide-{idx + 1:02d}.jpg"
            upload.save(jpg_path, "JPEG", quality=85)
            with Image.open(jpg_path) as jm:
                if jm.size != (UPLOAD_PX, UPLOAD_PX):
                    raise RuntimeError(f"items[{idx}] upload JPG is {jm.size}, "
                                       f"expected {(UPLOAD_PX, UPLOAD_PX)} square")
            entry = {"slide": idx + 1, "word": item.get("word"), "source": item.get("source"),
                     "entry_method": "add_with_ai" if mode == "via_ai" else "manual_seed_test_only",
                     "field_provenance": (ai_json or {}).get("provenance"),
                     "ai_readback": (ai_json or {}).get("readback"),
                     "ai_prompt_chars": (ai_json or {}).get("prompt_chars"),
                     "master": str(master_png.relative_to(ROOT)) if master_png.is_relative_to(ROOT) else str(master_png),
                     "jpg": str(jpg_path.relative_to(ROOT)) if jpg_path.is_relative_to(ROOT) else str(jpg_path),
                     "master_size": master_png.stat().st_size, "jpg_size": jpg_path.stat().st_size,
                     "jpg_dimensions": [UPLOAD_PX, UPLOAD_PX], "qr_link_prefix_ok": True}
            files.append(entry)
            if idx == 0:
                dark = pil_dark_count(master_png, QR_SMOKE_REGION)
                qr_smoke = {"slide": 1, "region": list(QR_SMOKE_REGION),
                            "dark_pixels": dark, "min_dark_pixels": QR_SMOKE_MIN_DARK}
                if dark < QR_SMOKE_MIN_DARK:
                    raise RuntimeError(f"slide 1 QR smoke check failed: dark_pixels={dark} "
                                       f"< {QR_SMOKE_MIN_DARK} in {QR_SMOKE_REGION}")

    # Bookends (same assembly as --bookends-only): intro slide-00 +
    # word cards slide-01..N untouched + outro slide-(N+1). Absent
    # manifest bookends -> [] and all_files is exactly `files`.
    bookend_entries = compose_bookends(manifest, pack_dir, len(items),
                                       sample_slide=slides_dir / "slide-01.jpg")
    all_files = ([bookend_entries[0]] + files + [bookend_entries[1]]) if bookend_entries else files

    # Contact sheet of squares: 2 columns.
    cols = 2
    rows = (len(all_files) + cols - 1) // cols
    sheet = Image.new("RGB", (cols * 360 + (cols + 1) * 12, rows * 360 + (rows + 1) * 12), "#d7d1c4")
    for n, f in enumerate(all_files):
        with Image.open(slides_dir / Path(f["jpg"]).name) as im:
            tile = im.resize((360, 360))
        sheet.paste(tile, (12 + (n % cols) * 372, 12 + (n // cols) * 372))
    sheet_path = pack_dir / "contact-sheet.jpg"
    sheet.save(sheet_path, "JPEG", quality=88)

    caption_text = str(manifest.get("caption", ""))
    caption_path = pack_dir / "caption.txt"
    alt = manifest.get("alt_texts")
    if alt:
        lines = alt if isinstance(alt, list) else [str(alt)]
        caption_text += "\n\n--- ALT TEXT ---\n" + "\n".join(
            f"Card {i + 1}: {a}" for i, a in enumerate(lines))
    caption_path.write_text(caption_text + "\n", encoding="utf-8")

    custom_count = sum(1 for it in items if isinstance(it, dict) and it.get("source") == "custom")
    st_obj = manifest.get("share_trigger") if isinstance(manifest.get("share_trigger"), dict) else {}
    payload = {
        "state": "draft",
        "manifest": str(manifest_path),
        "date": manifest.get("date"),
        "slug": manifest.get("slug"),
        "pillar": manifest.get("pillar"),
        "scheduled_for": manifest.get("scheduled_for"),
        "generated_at": now_iso(),
        "format": "square",
        "paper": "daylight",
        "entry_method": "add_with_ai" if mode == "via_ai" else "manual_seed_test_only",
        "test_seed_not_for_publish": mode != "via_ai",
        "image_count": len(all_files),
        "words_ordered": [it.get("word") for it in items],
        "item_count": len(files),
        "files": all_files,
        "contact_sheet": sheet_path.name,
        "caption_file": caption_path.name,
        "gates": gates,
        "warnings": warnings,
        "errors": [],
        "sound": "none",
        "sound_track_logged_at_upload": manifest.get("sound_track_logged_at_upload"),
        "export": {
            "mechanism": ("headless Chrome over a temp file:// copy of _site/; Add-with-AI path "
                          "(VS.aiPrompt -> parseAiWord paste-back -> ai-add saveUserWords -> autofill settle "
                          "-> flagged authored fallback -> read-back) then #/image studio "
                          "(Square/Daylight asserted), app's own Download button; PNG from download dir"
                          if mode == "via_ai" else
                          "headless Chrome over a temp file:// copy of _site/; MANUAL TEST SEED "
                          "(not for publish), #/image studio (Square/Daylight asserted), "
                          "app's own Download button; PNG captured from the download dir"),
            "why_file_protocol": "app shareUrl() bakes location.origin into the QR on http(s); "
                                 "file: yields the canonical https://nagdista-dev.github.io/volish QR (verified per card)",
            "qr_links": qr_links,
            "qr_smoke_check_slide1": qr_smoke,
            "qr_decode_check": "unavailable locally (no cv2/pyzbar/zbarimg); "
                               "dark-pixel smoke check only — scan a card before publishing",
            "cards_draw_arabic": True,  # Arabic gloss drawn on card (AGENTS.md third place); rest English
            "custom_items_unverified_by_script": custom_count,
        },
        "viral": {
            "series_tag": manifest.get("series_tag"),
            "series_part": manifest.get("series_part"),
            "series_total": manifest.get("series_total"),
            "portfolio_class": manifest.get("portfolio_class"),
            "viral_mechanism": manifest.get("viral_mechanism"),
            "hook_code": manifest.get("hook_code"),
            "search_phrase": manifest.get("search_phrase"),
            "share_trigger_intended": st_obj.get("intended") if isinstance(st_obj, dict) else None,
        },
    }
    if bookend_entries:
        payload["bookends"] = {"intro": bookend_entries[0]["source_image"],
                               "outro": bookend_entries[1]["source_image"]}
    return payload


def apply_bookends_only(target: Path, mode_hint: str = "via_ai") -> int:
    """--bookends-only: add bookend slides to an ALREADY-RENDERED pack.

    `target` may be the pack dir or its manifest.json. Reads manifest +
    status.json, validates every gate (same validate() as a full run,
    no export), composes slide-00/slide-(N+1).jpg from the manifest
    bookend assets into the existing slides dir WITHOUT touching word
    slides slide-01..N, updates status.json (files, image_count, gates,
    sound_track_logged_at_upload pass-through; words_ordered and
    item_count unchanged), and appends ONE LOG.md bookends_applied row.
    No re-seeding, no Chrome/app export, no network/TikTok. Idempotent:
    if the expected bookends are already in status with matching
    sources/slides, a repeat run recomposes the same bytes, writes
    nothing, appends no LOG row, and exits 0. Any failure before the
    compose step writes nothing at all (good draft status preserved).
    """
    def fail_loud(msgs: list[str]) -> int:
        for m in msgs:
            print(f"ERROR: {m}", file=sys.stderr)
        return 2

    target = target.resolve()
    if target.is_dir():
        pack_dir, manifest_path = target, target / "manifest.json"
    elif target.is_file():
        pack_dir, manifest_path = target.parent, target
    else:
        return fail_loud([f"--bookends-only target not found (pack dir or manifest): {target}"])
    if not manifest_path.is_file():
        return fail_loud([f"--bookends-only manifest not found: {manifest_path}"])
    status_path = pack_dir / "status.json"
    if not status_path.is_file():
        return fail_loud([f"--bookends-only requires an already-rendered pack with status.json: {status_path}"])
    try:
        manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
        status = json.loads(status_path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError) as exc:
        return fail_loud([f"--bookends-only cannot read manifest/status JSON: {exc}"])
    if not isinstance(manifest, dict) or not isinstance(status, dict):
        return fail_loud(["--bookends-only manifest and status must both be JSON objects"])

    items = manifest.get("items")
    if not isinstance(items, list) or not items:
        return fail_loud(["--bookends-only manifest.items must be a non-empty list"])
    word_count = len(items)
    manifest_words = [it.get("word") if isinstance(it, dict) else None for it in items]

    # Existing word entries: everything that is not a bookend entry.
    old_files = status.get("files")
    if not isinstance(old_files, list):
        return fail_loud(["--bookends-only status.files must be a list (already-rendered pack required)"])
    def is_bookend(e) -> bool:
        return isinstance(e, dict) and (e.get("kind") in ("bookend_intro", "bookend_outro")
                                        or e.get("word") is None)
    word_files = [e for e in old_files if not is_bookend(e)]
    if [e.get("slide") for e in word_files] != list(range(1, word_count + 1)):
        return fail_loud([f"--bookends-only status word slides must be 1..{word_count} contiguous, "
                          f"got {[e.get('slide') for e in word_files]}"])
    if [e.get("word") for e in word_files] != manifest_words:
        return fail_loud(["--bookends-only status word order does not match manifest items order"])
    if status.get("words_ordered") is not None and status.get("words_ordered") != manifest_words:
        return fail_loud(["--bookends-only status.words_ordered does not match manifest items order"])
    for n in range(1, word_count + 1):
        if not (pack_dir / "slides" / f"slide-{n:02d}.jpg").is_file():
            return fail_loud([f"--bookends-only word slide missing (already-rendered pack required): "
                              f"slides/slide-{n:02d}.jpg"])

    # Full gate pass (no export). Mode follows the rendered pack's entry
    # method so test-seed fixtures keep their completeness semantics.
    mode = mode_hint
    if status.get("entry_method") == "add_with_ai":
        mode = "via_ai"
    elif status.get("entry_method") == "manual_seed_test_only":
        mode = "test_seed"
    errors, warnings, gates = validate(copy.deepcopy(manifest), mode=mode)
    if errors:
        return fail_loud(errors + ["--bookends-only: validation gates failed; pack left untouched"])

    bookend_entries = compose_bookends(manifest, pack_dir, word_count,
                                       sample_slide=pack_dir / "slides" / "slide-01.jpg")
    if not bookend_entries:
        return fail_loud(["--bookends-only manifest has no bookends field; nothing to apply, pack left untouched"])

    new_status = copy.deepcopy(status)
    new_status["files"] = [bookend_entries[0]] + word_files + [bookend_entries[1]]
    new_status["image_count"] = word_count + 2
    new_status["item_count"] = word_count
    new_status["words_ordered"] = manifest_words
    new_status["sound"] = "none"
    new_status["sound_track_logged_at_upload"] = manifest.get("sound_track_logged_at_upload")
    merged_gates = dict(status.get("gates") or {}) if isinstance(status.get("gates"), dict) else {}
    merged_gates.update(gates)
    new_status["gates"] = merged_gates
    new_status["bookends"] = {"intro": bookend_entries[0]["source_image"],
                              "outro": bookend_entries[1]["source_image"]}

    if new_status == status:
        print(f"OK bookends already applied (idempotent, no changes): {pack_dir} "
              f"(images={word_count + 2}, intro=slides/slide-00.jpg, "
              f"outro=slides/slide-{word_count + 1:02d}.jpg)")
        return 0
    write_status(pack_dir, new_status)
    append_log(pack_dir, f"- {now_iso()} | {manifest.get('slug') or pack_dir.name} "
                         f"| bookends_applied | intro=slides/slide-00.jpg "
                         f"| outro=slides/slide-{word_count + 1:02d}.jpg | images={word_count + 2} "
                         f"| sound=none | manifest={manifest_path.name}")
    for w in warnings:
        print(f"WARN: {w}")
    print(f"OK bookends applied to already-rendered pack: {pack_dir}")
    print(f"  intro: slides/slide-00.jpg | outro: slides/slide-{word_count + 1:02d}.jpg "
          f"| images={word_count + 2} (words={word_count}, word slides untouched)")
    print(f"  status.json updated (files/image_count/gates/sound pass-through); LOG.md row appended")
    return 0


def early_fail(manifest_path: Path, errors: list[str]) -> int:
    """Unreadable/missing manifest: status+LOG in the parent dir IF it exists."""
    for e in errors:
        print(f"ERROR: {e}", file=sys.stderr)
    parent = manifest_path.parent
    if parent.is_dir():
        try:
            write_status(parent, {
                "state": "needs_fix",
                "manifest": str(manifest_path),
                "date": None,
                "slug": None,
                "checked_at": now_iso(),
                "sound": "none",
                "gates": {},
                "warnings": [],
                "errors": errors,
            })
            append_log(parent, f"- {now_iso()} | {parent.name} | state=needs_fix | "
                               f"manifest unreadable: {'; '.join(errors)}")
            print(f"FAILED (needs_fix): status written to {parent / 'status.json'}", file=sys.stderr)
        except OSError as exc:
            print(f"ERROR: could not write status.json in {parent}: {exc}", file=sys.stderr)
    else:
        print(f"FAILED (needs_fix): parent dir {parent} does not exist; stderr only", file=sys.stderr)
    return 2


def main(argv: list[str]) -> int:
    parser = argparse.ArgumentParser(description="VOLISH TikTok pack producer (app Card Studio square exports)")
    parser.add_argument("manifest",
                        help="path to pack manifest.json (or to the pack dir with --bookends-only)")
    parser.add_argument("--check-only", action="store_true",
                        help="validate gates only; render/export nothing")
    parser.add_argument("--bookends-only", action="store_true",
                        help="apply manifest bookends to an ALREADY-RENDERED pack (positional "
                             "arg may be the pack dir or its manifest.json): compose "
                             "slides/slide-00.jpg + slide-(N+1).jpg, update status.json "
                             "(files/image_count/sound pass-through), append one LOG.md "
                             "bookends_applied row; no re-seed, no re-export of word cards, "
                             "no network/TikTok; idempotent on re-run")
    mode_group = parser.add_mutually_exclusive_group()
    mode_group.add_argument("--via-ai", dest="mode", action="store_const", const="via_ai",
                            help="published-pack mode (default): Add-with-AI parse/save path")
    mode_group.add_argument("--test-seed", dest="mode", action="store_const", const="test_seed",
                            help="manual seeding of authored fields — fixtures only, "
                                 "status marked test_seed_not_for_publish")
    parser.set_defaults(mode="via_ai")
    args = parser.parse_args(argv[1:])

    if args.bookends_only and args.check_only:
        parser.error("--bookends-only cannot be combined with --check-only "
                     "(use --check-only for a dry gate run, --bookends-only to apply bookends)")
    if args.bookends_only:
        return apply_bookends_only(Path(args.manifest), mode_hint=args.mode)

    manifest_path = Path(args.manifest).resolve()
    if not manifest_path.is_file():
        return early_fail(manifest_path, [f"manifest not found: {manifest_path}"])
    pack_dir = manifest_path.parent
    try:
        manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError) as exc:
        return early_fail(manifest_path, [f"cannot read manifest JSON: {exc}"])
    if not isinstance(manifest, dict):
        return early_fail(manifest_path, ["manifest must be a JSON object"])

    errors, warnings, gates = validate(manifest, mode=args.mode)
    if errors:
        return fail(pack_dir, manifest_path, manifest, errors, warnings, gates)

    if args.check_only:
        print(f"CHECK ONLY PASS: {manifest_path}")
        print(f"  gates: {json.dumps(gates, ensure_ascii=False)}")
        for w in warnings:
            print(f"  WARN: {w}")
        return 0

    try:
        import PIL  # noqa: F401
    except ImportError:
        return fail(pack_dir, manifest_path, manifest,
                    ["Pillow (PIL) is required for JPEG resize/contact sheet and is not installed"],
                    warnings, gates)

    try:
        payload = render_pack(manifest, pack_dir, manifest_path, warnings, gates, mode=args.mode)
    except Exception as exc:  # export failures are pack failures, loud + recorded
        return fail(pack_dir, manifest_path, manifest, [f"app export failed: {exc}"], warnings, gates)

    for w in payload.get("warnings", []):
        print(f"WARN: {w}")
    write_status(pack_dir, payload)
    append_log(pack_dir, f"- {payload['generated_at']} | {manifest.get('slug')} "
                         f"| state=draft | items={payload['item_count']} | sound=none "
                         f"| entry_method={payload.get('entry_method')} | format=square paper=daylight "
                         f"| manifest={manifest_path.name}")
    print(f"OK draft pack: {pack_dir} (entry_method={payload.get('entry_method')})")
    print(f"  cards: {payload['item_count']} app square exports (2160 masters + 1080x1080 JPGs q85)")
    if payload.get("bookends"):
        print(f"  bookends: slide-00.jpg + slide-{payload['item_count'] + 1:02d}.jpg "
              f"(images total {payload['image_count']})")
    print(f"  contact-sheet.jpg, caption.txt, status.json, LOG.md written")
    print(f"  sound: none | qr smoke (slide 1): {payload['export']['qr_smoke_check_slide1']}")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
