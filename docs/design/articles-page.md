# Design - Articles and the reader

Part of [DESIGN.md](../DESIGN.md) - start there. Split out of
[patterns-screens.md](patterns-screens.md) when the Articles pages and
their reading sources were rebuilt (screen rebuild 7, 2026-12-13),
rebuilt again on 2026-12-21 when fetching moved from build time into
the browser (DECISIONS 2026-12-21), and widened on 2026-12-22 with
pasted articles, a beside-the-text margin from 1024px, Continue,
Listen, Focus and Find (DECISIONS 2026-12-22).

### Articles (`#/articles`) and the reader (`#/articles/<id>`)

The list is a daftar index in one column below 1200px and in two
hairline-ruled slip columns from 1200px wide (`--articles-wide`; the
lead slip keeps its larger title in the first column — spanning both
left the far half of its row empty, founder note 2026-12-22) — no
in-page rail, no Topics sheet, no card
boxes at any width. The head carries the **Add an article** door (the
paste sheet, below) beside the title. Under the head sit a freshness
line ("Updated today — N new articles" from the last successful fetch)
with a quiet failure note when a source could not refresh, a live
search field, and a sticky in-page filter bar: a level segmented row
(All / A1–A2 / Easier A2–B1 / Saved, only the bands the day's sources
actually declare), a horizontally scrolling topic-chip row, and a
source-chip row (All sources / per-source counts). Every count is
scoped to the other filters, so a chip never promises pieces another
row has filtered out. Level, topic, source and search combine freely
and live in the URL (`?level=`/`?cat=`/`?src=`/`?q=`; older
`?cat=easy`/`?level=easy` and `?cat=saved` fold into the level row).
A polite live count line follows, then contents slips — topic as
small coloured text, title link whose overlay opens the whole slip,
two-line deck, source/byline/date/minutes/level, Read state, a
kept-words chip when the learner kept any, and the 44px Save icon.
When the last piece opened is unfinished, one **Continue** strip
(title, percent read, date) sits under the fit note and disappears at
the finish mark. Slips settle in once on a fresh arrival (capped
stagger, `.view-enter` only — filtering never replays it).
The first matching slip leads with a larger title. Below the entries
sit outward practice doors (CEFR-graded reading at other sites,
opened externally) and the per-source licence line.
- The reader is clean page text directly on the paper — no sheet, no
  card box. A slim mini-head carries the back door naming the shelf
  it came from, the clamped title, a progress bar with its percent
  as visible text, Find, Focus and Aa. The head opens with topic tab, level (when
  the source declares one) and Read state, then title, deck and
  byline. Tap any word to hear it spoken at once, then its lookup
  page opens (Arabic primary there, a sanctioned home beside the
  Library card and the exported card image); no Arabic ever appears
  in the reader.
  Words are clean by default — the line shows on hover/focus only —
  and words the learner kept wear the highlighter in the text.
  List-only sources fetch the body when the article opens (one
  request, then cached on the device); a piece the source filter
  refuses at that stage says so in one honest line.
- The margin collects what was kept from this article: kept words with
  the sentence each was met in (tapping one returns to that sentence,
  pulsed), a contents list for long pieces, a keyboard "look up a word"
  field with the same hear-first flow, and the source/licence credit at
  its foot. From 1024px it is a sticky column beside the text
  (`--reading-margin-w-md`, widening to `--reading-margin-w` at
  1200px); below 1024px it leaves the reading column and opens in a
  sheet from the fixed kept bar above the dock (the one aside moves
  into the dialog and back, scroll and focus restored; the bar hides
  while the finish block is on screen). Word buttons are not tab stops — a
  novel-length article would be a thousand stops — the margin buttons
  and lookup field are the keyboard path.
- Size, face, lead and word marks are the learner's (`Aa` reading
  prefs); hiding word marks hides the hover line, never the kept
  highlighting.
- **Listen** (mini-head, so it survives Focus) reads the article aloud
  block by block through the browser voice in sentence chunks (≤180
  chars, starting at the first block on screen), the current block
  marked in `--brand-soft` and the very word being spoken carrying a
  karaoke marker spoken token by token — one utterance per token,
  marked as it starts and advanced only when its speech ends, so no
  timer or boundary event can drift ahead of the voice at a date, a
  pause or a slow voice (the accepted cost is word-by-word cadence
  over sentence flow): our yellow highlighter
  (`--mark`) with a brand outline, so the spoken word reads apart
  from a kept word's still yellow (founder correction, 2026-12-22). Voices are awaited (`voiceschanged`) before the
  first chunk, and a failed voice stops playback with one honest line
  instead of racing silently to the end; auto-scroll follows until
  the learner scrolls by hand, and leaving, a word tap, or opening
  reading settings stops playback through the one `VS.speech.stop()`
  home — whose pause-then-cancel-then-resume order is what actually
  halts a streaming network voice in Chrome (cancel alone left it
  speaking outside the article). Fresh-data and lazy-body re-renders
  defer while fullscreen holds, so they never replace the reader node
  out from under Focus. In element fullscreen the reader is the scroller, so progress
  and the saved place measure it, not the window. **Focus**
  (mini-head) hides margin, hint and head actions for a quiet page;
  browser fullscreen on the reader root is an enhancement where the
  element API exists and silently absent where it does not. Focus is
  never lost to a word lookup (founder, 2026-12-22): in Focus every
  asking path — tap a word (hear-first still runs), selection
  Translate, the margin lookup field, Enter on a Find match — opens
  the quick panel inside the reader instead of navigating: the Arabic
  meaning as the lookup home's primary line (known word's gloss first,
  then the picked sense's, then any gloss-only sense; "No Arabic
  meaning yet" offline or glossless), a hear-again button, and Add to
  pocket (the panel then says Kept / Already in your pocket / Already
  one of your words and marks the word in the text; the learner stays
  on the same line). Esc, backdrop or X closes it back to the tapped
  word; another tap replaces its content; a re-render that replaces
  the reader node reopens it from its state, a learner's own close
  does not. Outside Focus all of these keep the full lookup page. As a
  safety net, any remaining navigation away and back to the same
  article (word tap, Translate) reapplies Focus on return, and only a
  genuine Esc in the still-mounted reader (or the Focus toggle) turns
  it off — node replacements and guarded exits never do. **Find**
  (mini-head) is an in-flow sticky bar: matches paint via the CSS
  Custom Highlight API with tap-word classes as fallback, in
  brand-soft (yellow stays memory-only), Enter/Shift+Enter move,
  Esc closes back to the Find button. The last percent read is kept
  as the `lastArticle` pointer (Continue); the place itself still
  restores through the browse records.
- The finish is one primary action: kept words as highlight chips, then
  Open your wallet (n) when any were kept, otherwise Back to the shelf;
  Save stays quiet. Read is the learner's own tap (founder,
  2026-12-22): neither opening, scrolling to the end, nor a timed tick
  marks anything — the old 82% rule and the end-block observer are
  gone (the observer marked short articles read the moment they
  opened, their finish already on screen). **Mark as read** at the
  finish sets the Read badge and the Finished heading; **Mark as
  unread** beside it undoes either. The percent still only feeds
  Continue and the progress line. Print hides the mini-head, margin and foot, and
  keeps the credit.

### Pasted articles (`?src=paste`, 2026-12-22)

- **Add an article** opens a sheet: optional title (blank uses the
  first line), where-from, link and topic, a text area, and a
  `.txt`/`.md` file picker (512KB guard, read on-device). The parser
  (`blocksFromText`/`pastedArticle` in `core/articles-fetch.js`) turns
  the text into the reader's blocks — hard-wrapped lines join, Markdown
  headings/quotes/lists keep their shape as text, any markup is stripped
  to words — capped at 100,000 chars and 20+ words, each paragraph split
  to the reader's block size. Nothing is sent anywhere; the sheet says so.
- Storage is `pastedArticles` (IndexedDB v5, `core/store-articles.js`):
  article-shaped records validated by one normalizer (block kinds and
  caps, https-only links, 100-piece shelf), surviving Reset progress and
  riding the full backup like `noteDocs`. Pastes merge into the same
  `all()` list (newest first), carry a **Yours** source chip, save/read
  like fetched pieces, and delete from the slip (confirm + Undo).
  Kept-word sources key on `id|title` for pastes, so same-title pastes
  never merge margins. The reader credit is the learner's own: "Your own
  copy, kept only on this device." Editing a pasted body is TBD.

### Reading sources, fetched live (2026-12-21)

- **No build-time collection remains.** `core/articles-fetch.js` fetches
  every source from the learner's browser when Articles opens (and
  prefetches quietly after boot), in parallel, each with its own
  timeout; the last good copy of each source lives in Cache Storage
  (`volish-articles-v1`, preserved across deploys) and paints instantly
  (stale-while-revalidate). Settings → Articles online (on by default)
  can stop all fetching; what leaves the device is only the requests
  to the source addresses below.
  - **Simple English Wikipedia** (direct, MediaWiki Action API with
    `origin=*`), CC BY-SA 4.0: a hand-picked shelf of 69 everyday
    pages (`TITLES_SIMPLE`, checked live 2026-12-13, expanded
    2026-12-21). List calls fetch intros in batches of 20; the body
    loads on open. The text ends at the first link/notes section; a
    page over 1,800 words is left out (never cut short), and sections
    holding Arabic script never reach the reader (D-019).
  - **English Wikinews** (direct, same API), CC BY 2.5: the newest
    pieces from its seven portal categories, article namespace only.
  - **Global Voices** (direct, WordPress REST JSON), CC BY 3.0:
    newest posts across its topic categories, own stories only —
    partner republications are refused when the body loads, because
    the licence covers GV's own work. The byline credits Global
    Voices at the head of the piece, as their attribution policy asks.
  - **The Conversation** (through `workers/articles`, our owned
    Worker on the votube pattern — its feeds send no CORS headers):
    US/UK/AU/Africa/CA sections, CC BY-ND 4.0, words exactly as
    published, photographs left out, ids deduped on the bare global
    number. NZ section feeds (one identical list six times) and the
    legacy `/global/` redirects are not used. The Worker allows only
    its edition/section allowlist, gates origins like votube, and
    caches each feed at the edge for 15 minutes.
  - **Books openings** (direct, REST HTML): Wikijunior books for
    children (Wikibooks, CC BY-SA) and public-domain classics'
    openings on Wikisource — opening slices only, pictures left out,
    the full text one link away at the source.
  - **Spiked and settled:** VOA Learning English is a no-go (feeds
    carry summaries only; nothing published since March 2025) and
    PLOS is deferred (sampled pieces are all C2 and its feed cannot
    identify article types). CEFR-graded sites with closed licences
    (British Council, Read in Levels, Graded English, BBC Learning
    English) are linked from the practice shelf, never copied.
- **Licence duties, met on every page.** Each slip and reader carries
  its source, authors where the source names them, the licence linked,
  and what was left out (`changes`). BY-ND keeps The Conversation's
  words untouched; BY-SA/BY state their omissions per piece.
- **One taxonomy, one home.** Sixteen topics live in
  `core/articles-fetch.js` (`TAXONOMY`): World, Politics, Business,
  Science & Tech, Science, Health, Environment, Education, Culture,
  Books & Ideas, Ethics, Society, History, Sports, Food, Travel.
  Older slugs (`climate`, `culture`, the build-era `?cat=` values)
  survive as aliases. A topic with no pieces in the current shelf
  drops off the chip row by itself.
- **Declared levels only.** Simple English Wikipedia is written for
  learners (the Easier door, badged A2–B1) and Wikijunior for children
  (A1–A2). Everything else carries no badge and stays out of the level
  filter — the old Flesch estimate is gone. `?level=easy` from older
  links folds into Easier; the retired b2/advanced bands (estimates)
  fall back to All.
- **Level fit.** When the learner's level (profile popup) is A1-B1 and
  an easier band has articles, a quiet line under the head offers
  "start with n easier reads" (`.articles-fit`, the same shape as the
  Paths level note). It is not shown on an easier band itself, above
  B1, or with no level.
- **Slips and reader.** A Wikipedia slip's signpost is the source name
  instead of "By ..." (likewise any authorless piece); its date reads
  "Updated 9 Dec" (the last edit, not a publication day). The reader
  byline reads "From Simple English Wikipedia, written by volunteers",
  with no deck (it would repeat the opening sentence; the slip keeps
  it). The back door names the shelf it came from — level, topic,
  source or search alike — and the next-article door after an easier
  read offers another easier read first.
- **Source line.** The foot of the index lists one line per source on
  the shelf, each with its licence and what the app changed.
- **Phones.** The level row and both chip rows scroll horizontally
  (scroll-snap, edge fade while more sits off-screen; mouse/pen can
  drag, touch scrolls natively); the search field is full width with
  a 16px input on coarse pointers, so it never zooms on focus. Slips
  carry scroll-margin so the sticky bar never covers a landed-on row.
  The reader is one column: the mini-head keeps back/progress/Find/
  Focus/Aa (Find/Focus labels drop to icons on narrow phones), the
  kept bar floats above the dock, and the paste sheet is a full sheet
  with a 16px text area.
- **Always current.** Opening Articles rechecks every source; a
  refresh that lands while reading re-renders when the learner is
  idle, never mid-word. Offline (or fetching switched off) the last
  fetched copy of each source serves from this device, with a quiet
  line saying so when a source could not refresh.
- **Checked 2026-12-21.** Live in a real browser from the app origin:
  all five sources fetched (Simple English Wikipedia 69, Wikinews 30,
  Global Voices 15, The Conversation ~125 through the deployed
  Worker, books 5; ~240 unique pieces after dedupe), readers for one
  piece of each kind (lazy wiki/GV bodies, worker Conversation
  bodies), the level/topic/source/search combinations, offline
  reload from cache, and the Articles-online-off path. Screenshots at
  375/768/1024/1200/1440 in Light (Night rides the same tokens).
  Node suites pin the pure seams: `tools/tests/test_articles_fetch.js`
  (block rules, normalizers, partner filter, dedupe, taxonomy) and
  `tools/tests/test_articles_worker.js` (routing, origin gate,
  allowlist, Atom extraction — with zero upstream calls on refusal).
- **Checked 2026-12-22.** The build gate passes, along with the new
  `test_articles_paste.js` (parser, store normalize/CRUD caps, db
  round-trip, backup describe, find matches, speech chunking) and the
  existing articles/store/db/speech suites; a headless DOM dump
  confirms the app boots and renders at the new DB v5. The
  screenshot tool raced the boot splash in the build environment
  (captures came back as the splash at every width, before and after
  this change), so the visual pass at 375/768/1024/1200/1280/1440 in
  Light and Night still owes a run on a quiet machine — the layout
  rules themselves are the token/media contracts above. Fetching a
  URL directly remains out of scope (DECISIONS 2026-12-22); editing a
  pasted body is TBD there.
