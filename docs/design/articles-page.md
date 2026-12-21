# Design - Articles and the reader

Part of [DESIGN.md](../DESIGN.md) - start there. Split out of
[patterns-screens.md](patterns-screens.md) when the Articles pages and
their reading sources were rebuilt (screen rebuild 7, 2026-12-13).

### Articles (`#/articles`) and the reader (`#/articles/<id>`)

Rebuilt 2026-12-13 as the reader's own copy with a margin, and rebuilt
again 2026-12-21 (founder ruling, DECISIONS 2026-12-21): the list is a
daftar index in one column at every width — the in-page desktop rail and
the Topics sheet are gone. Under the head sit a freshness line ("Updated
today — N new articles" from the build stamp), a live search field, and
a sticky in-page filter bar: a level segmented row (All / Easier A1–B1
when that shelf has articles / B2 / Advanced C1–C2 / Saved with its
count) over a horizontally scrolling topic-chip row with per-topic
counts. Level and topic are independent and live in the URL
(`?level=`/`?cat=`/`?q=`; older `?cat=easy`/`?cat=saved` fold into the
level row). A polite live count line follows, then contents slips —
topic as small coloured text, title link whose overlay opens the whole
slip, two-line deck, source/byline/date/minutes/level, Read state, a
kept-words chip when the learner kept any, and the 44px Save icon. The
first matching slip leads with a larger title. No folios, no feature
plate, no card boxes, no rail at any width.
- The reader is clean page text directly on the paper — no sheet, no card
  box. A slim mini-head carries the back door naming the shelf it came
  from, the clamped title, a progress bar with its percent as visible
  text, and Aa. The head opens with topic tab, level and Read state,
  then title, deck and byline. Tap any word to hear it spoken at once,
  then its lookup page opens (Arabic primary there, a sanctioned home
  beside the Library card and the exported card image); no Arabic ever
  appears in the reader.
  Words are clean by default — the line shows on hover/focus only — and
  words the learner kept wear the highlighter in the text.
- The margin collects what was kept from this article: kept words with
  the sentence each was met in (tapping one returns to that sentence,
  pulsed), a contents list for long pieces, a keyboard "look up a word"
  field with the same hear-first flow, and the source/licence credit at
  its foot. From 1200px it is a sticky column beside the text; below that
  it stacks after the body. Word buttons are not tab stops — a
  novel-length article would be a thousand stops — the margin buttons and
  lookup field are the keyboard path.
- Size, face, lead and word marks are the learner's (`Aa` reading prefs);
  hiding word marks hides the hover line, never the kept highlighting.
- The finish is one primary action: kept words as highlight chips, then
  Open your wallet (n) when any were kept, otherwise Back to the shelf;
  Save and Mark as read stay quiet. Read is marked at 82% of the scroll
  after 6 seconds, or when the closing block enters the screen, and the
  heading says Finished. Print hides the mini-head, margin and foot, and
  keeps the credit.

### Reading sources and the Easier shelf (rebuild 7, 2026-12-13)

- **Three sources, each with its own licence.** `tools/articles.py` builds
  one data file from:
  - **The Conversation** (US/UK/AU/Africa/CA editions), CC BY-ND 4.0:
    newest pieces per topic per edition (US deepest), words exactly as
    published, photographs left out, ids deduped on the bare global
    number. NZ section feeds (one identical list six times) and the
    legacy `/global/` topic redirects are not used. Mostly B2-C2 by the
    Flesch estimate.
  - **Simple English Wikipedia** (simple.wikipedia.org), CC BY-SA 4.0 and
    GFDL, written "for everyone, such as children and adults who are
    learning English" (its Main Page, read 2026-12-13, which also states
    the licence; the page footer links CC BY-SA 4.0 and the Terms of
    Use). A fixed, hand-picked shelf of 69 everyday, culture-wide pages
    (`SIMPLE_WIKI`), each checked live through the site's own API
    (2026-12-13, expanded 2026-12-21: exists, canonical title, and
    120–1,800 usable words; `Electricity` left the shelf on 2026-12-21
    after growing to 1,999 usable words). Pages are fetched as plain
    text through the MediaWiki API; the text ends at the first link or
    notes section (References, Related pages, Other websites ...), a
    page over 1,800 words or under 120 is left out (never cut short),
    and a bracket that holds Arabic script is left out, with any line
    that still holds Arabic, because the app shows Arabic only in its
    three sanctioned places (AGENTS.md, D-019).
  - **Global Voices** (globalvoices.org), CC BY 3.0: topic RSS feeds
    (full text in `content:encoded`), Global Voices' own stories only —
    partner republications under a content partnership are filtered out
    by phrase, because the licence covers GV's own work. Pictures,
    embeds and photo credits are left out; the reader's byline carries
    the attribution at the head of the piece, as the licence asks.
  - **Spiked and settled 2026-12-21** (DECISIONS): VOA Learning English
    is a no-go (feeds carry summaries only; nothing published since
    March 2025) and PLOS is deferred (extraction works, but sampled
    pieces are all C2 and the feed cannot identify article types).
- **Licence duties, met on every page.** BY-SA asks for the source, the
  authors, the licence and any change: the reader's credit names Simple
  English Wikipedia with a link to the page, credits "its volunteer
  editors" through the page history link, links CC BY-SA 4.0 and states
  what was left out (`changes`). BY-ND keeps The Conversation's words
  untouched; nothing in the Arabic rule above applies to it.
- **One topic index, one source of truth.** Every source takes the same
  topic keys and labels from `tools/articles.py`'s `CATEGORIES` table,
  stamped into the data file (`meta.categories`) for the app: World,
  Politics, Business, Science & Tech, Science, Health, Environment,
  Education, Culture, Books & Ideas, Ethics, Society, History, Sports.
  A topic with no pieces in the day's file drops off the chip row by
  itself. A source-declared level, when a source states one, outranks
  the Flesch estimate (no shipped source declares one yet).
- **The Easier level** (`#/articles?level=easy`; `?cat=easy` folds into
  it). One choice in the level row, with the open-book icon, after All.
  It holds every Simple English page plus any article the build rated
  A1-B1; it appears only when it has articles. A one-line note under the
  count says the pages are written in simple words and that the level
  is an estimate. B2 and Advanced (C1-C2) are sibling choices in the
  same row, and Saved is the row's last choice — the learner's shelf is
  a level among equals now, not a rail section. Level, topic and search
  combine freely and ride in the URL, including into the reader and
  back.
- **Level fit.** When the learner's level (profile popup) is A1-B1 and
  the Easier shelf has articles, a quiet line under the page head says
  most articles are harder and offers "start with n easier reads"
  (`.articles-fit`, the same shape as the Paths level note). It is not
  shown on the Easier shelf, above B1 or with no level.
- **Slips and reader.** A Wikipedia slip's signpost is the source name
  instead of "By ..."; its date reads "Updated 9 Dec" (the last edit,
  not a publication day). The reader byline reads "From Simple English
  Wikipedia, written by volunteers", with no deck (it would repeat the
  opening sentence; the slip keeps it). The back door names "Easier reads"
  when opened from that shelf, and the next-article door after an easier
  read offers another easier read first.
- **Source line.** The foot of the index lists one line per source on
  the shelf, each with its licence and what the app changed.
- **Phones.** The level row and the topic chips scroll horizontally
  (scroll-snap, edge fade while more sits off-screen); the search field
  is full width with a 16px input on coarse pointers, so it never zooms
  on focus. Slips carry scroll-margin so the sticky bar never covers a
  landed-on row.
- **Always current online.** The data file is served network-first by
  the service worker (this one URL only) and rechecked in-session when
  stale (15 minutes), so an online learner sees the newest daily copy
  without waiting for a service-worker update; offline, the last
  fetched copy from the cache is used. A failed recheck keeps the copy
  already in hand.
- **Checked 2026-12-21.** Live refresh built 218 articles (123
  Conversation, 69 Simple English Wikipedia, 26 Global Voices; 71 on
  the Easier level; every topic present) at 1,585 KB against the
  403 KB / 49-article baseline. Before/after screenshots at 375 / 768 /
  1024 / 1200 / 1440 (Light; Night rides the same tokens, no new
  colours), the level/topic/search combinations and the old
  `?cat=easy` / `?cat=saved` links exercised in a real browser, and a
  Global Voices reader page checked for its head attribution and the
  absence of partner text. `tools/tests/test_articles.py` covers the
  Wikipedia fixture, dedupe, the declared-level rule, edition feed
  URLs and a synthetic Global Voices feed (partner filter, credit
  lines, licence fields).
