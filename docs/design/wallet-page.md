# Design - Pocket page (formerly Wallet)

Part of [DESIGN.md](../DESIGN.md) - start there. This file is the Pocket
page's contract after the 2026-12-16 overhaul audit (branch
`wallet-overhaul`, from `design-system-v1.1`). Architecture and data live in
[architecture/wallet.md](../architecture/wallet.md); copy rules in
[CONTENT.md](../CONTENT.md). This file owns only the page's visual hierarchy,
flows, states and the exceptions found in audit.

## What the page is for

Pocket is words saved for later, filed in folders (`#/pocket?folder=…`) —
not a second library and nothing to do with money. A word here is not
studied, scheduled or counted until the learner adds it to their words
(Principle: the page head says so with a live count). Words arrive three
ways: typed in the keep panel, kept from a word card while reading (with
the sentence that made them tap), or sent by a friend into Shared.

## Intended visual hierarchy (reading order)

1. **The words waiting** — page head (`h1` Pocket + live count line), then
   each slip's word (`h3`, card-title role) and its English definition (or
   the Arabic slip's "comes next" line). This is the content the learner
   came to check. The kept sentence is **not** shown in the list
   (2026-12-21 founder ruling): rows stay one definition tall like the
   Library's; the sentence remains stored — it is searched, and it rides
   along as context when the word is added or made with AI.
2. **The next step per slip** — `Add to words` (tonal: the row's primary
   door, brand border and text) / `Find the English` for an Arabic slip,
   then `Make with AI` as a neutral framed button (`.btn`), equally
   button-shaped but without the brand role, then remove as a framed
   44×44 square (white surface, line border; bad-soft + bad edge on
   hover/focus; accessible name, confirm + Undo). The keep panel's
   `Save` is the page's only solid primary. The head's bulk
   `Make all with AI` is likewise a neutral framed button. (The
   2026-12-16 "quiet ghost" treatment was retired 2026-12-21: a
   transparent-background, borderless button read as plain text — the
   founder's test is that every door **feels like a button** at rest,
   on touch most of all, where there is no hover to reveal it.)
3. **Keeping place** — folder chips (plain text at rest; current =
   pinned logo-blue reversal), search / Show / Sort / Select tools, the
   meta line (folder name as a plain move door, source, saved day), and
   the end line with Clear.

Colour stays semantic: brand = actions only, red only on destructive
hover/focus/confirm, green unused (no right/wrong here). `--mark`
(highlighter) no longer appears on this page — its last use was the
word inside the kept sentence, retired with the sentence's display
above; it keeps its meaning everywhere else.

## Grid and filter model (2026-12-16 continuation)

**One grid.** The desk's main column is the pocket column: the keep
panel, the tools and the ruled list all span it edge to edge at every
width (the keep panel's former `--card-max` cap left it ending short of
the tools/list right edge on desktop). From 1024px the folder rail
(`--wallet-rail-w`) takes the left column; nothing else changes width.

**Pages, not boxes (2026-12-21).** Neither the keep panel nor the list
wears `.card` any more: no white surface, border, radius or shadow
wraps a section — both sit on `--paper`, and the list bleeds one step
(`--s-3`) past the column edge exactly like the Library's table, so
words line up under the title while a row's lift (hover/focus-within
to `--surface`, hairlines hidden beside it) has room. Only real
controls are boxed (fields, picks, buttons), every row door in one
white-and-line language with the tonal brand border alone marking
`Add to words`. The sticky bulk bar keeps its `.card` + `--shadow-2`
lift: it floats over scrolling rows. On phones the rows stay ruled on
the paper at every width — Pocket's documented exception to the
Library's phone cards (≤680px), because its rows carry actions and a
card per word stacked tall boxes again (founder ruling 2026-12-21).
Column tracks flex to use the width (word 1.1fr, folder 1fr, listen
fixed, actions a sized range wide enough for all three doors on one
line; at 600–1023px the word track flexes instead).

**Folders, Show, Sort, Search are four different jobs, kept:**

| Control | Job | Not its job |
| --- | --- | --- |
| Folder chips | Navigation: which filing drawer (URL, per-folder counts) | Filtering by word type |
| Show | Quick filter by what a slip has (English / Arabic / with sentence / with meaning, with counts) | Ordering |
| Sort | Order (newest / oldest / A–Z) | Membership |
| Search | Find text in word, Arabic, sentence or source | — |

Removing any one loses a distinct capability, so the model stays; what
changed is presentation: on phones Show/Sort/Select share one compact
row under the search (labels visible to screen readers, picks keep the
width their longest options need), the search sticks while scrolling,
and the composer compacts — words first, controls second.

## User flows

- **Enter:** folder + search live in the address; an unknown folder falls
  back to All and the address is cleaned. Scroll place restores per
  folder+search+sort+filter signature.
- **Keep a word:** keep panel → Save → toast naming the folder, with Undo;
  the new slip flashes (accent soft fill, reduced-motion safe) and focus
  returns to the word field. Saving to a folder other than the one on
  screen switches the view to that folder so the word is seen, not hidden.
  The sentence box is always showing under the word field (2026-12-21:
  the reveal link was retired — the box is just there, a plain field
  like the word field above it), so the sentence is typed in the same
  breath as the word or left empty.
- **Find:** from two words in the folder: search (word, Arabic, sentence,
  source), Show quick-filter with counts, Sort — all in-memory, refocused
  after re-render. `/` focuses search, Esc in search clears it. On phones
  the search box sticks to the top of the viewport while the list
  scrolls under it.
- **Act on a slip:** hear it (English only), move folders via the meta
  name, Add to words / Make with AI (Arabic slips go to From Arabic), or
  remove (confirm + Undo). The kept sentence is not displayed here
  (2026-12-21); it still travels with the word into Add / Make with AI.
- **Act on many:** Select mode ticks lead each row; the bulk bar stays
  visible (sticky above the dock on phones, no hidden horizontal scroll),
  disabled until something is ticked; every bulk action ends the mode
  except a one-word move. Bulk Add exists only with Auto-fill on (off
  means nothing leaves the device, so the single-slip door opens the Add
  form instead — a bulk form route is a follow-up decision, not shipped).
- **Folders:** New folder sheet creates/renames/deletes (words move to
  General, confirm names the count); creating a folder makes it the save
  destination. Moving a word to the folder it is already in says so.
- **Errors:** duplicate / in-library / folder-name errors are toasts or
  inline `role="alert"` text that name the cause; no store refusal is
  silent. Every destructive action confirms with its exact scope and
  offers Undo. Folder-delete failure is reported, not swallowed.
- **Leave:** timers/listeners/dialogs torn down; draft, sort, filter and
  destination survive in-app navigation by design.

## Component states (contract)

Every interactive element on the page has: default, `hover` (hover-capable
devices only — no sticky hover on touch), `:focus-visible` (the one shared
2px ring; fields delegate to their wrap), active/pressed (shared `.btn`),
and `disabled` where meaningless (bulk actions at zero selected). Data
states: empty ×3 (first-time ways, empty folder, no-match search vs
filter — each with a recovery action), success = toast + Undo (+ `is-new`
flash for a fresh slip), error = named cause + focus restored to the
field. There is no fake loading: the boot splash is the loading contract,
and an Auto-fill definition paints in when it arrives.

Touch targets are ≥44px (`--tap`); the tick glyphs themselves sit inside
44px labels / 48px rows. Motion is token durations, opacity/background
only (slips settle in on arrival from the .4 floor, capped stagger —
`.view-enter .wallet-slip` in motion.css), and collapses under
`prefers-reduced-motion`.

## Audit findings kept as decisions (2026-12-16)

- **No new tokens.** Every value Pocket needs already exists
  (`--s-7/8`, `--sheet-gutter`, `--lh-145`, `--draw`, `--arabic-scale`).
  The overhaul tokenised literals that restated those tokens; truly
  single-use measured composites (select text-fit floors in `rem`, the
  two-row arrival pulse now `calc(var(--draw) * 2)`) stay documented
  in-code rather than becoming single-use tokens.
- **Caption role** is `--text-xs`/500/`--lh-145` everywhere on the page
  (keep note, count, meta, end note), matching the role table in
  [tokens-and-type.md](tokens-and-type.md). The meta line and the search
  count read in `--ink-2` (not the hint grey) and Pocket's chip counts
  sit at the same 13px floor; the saved-date segment never splits across
  lines. Meta/count pairs were computed ≥5.6:1 in Light and ≥6.7:1 in
  Night (the hint greys sit at the AA floor; the raised `--ink-2` pairs
  clear it by more).
- **Headcount pronoun:** the head line's "add it/them" is composed in
  English from the plain words and in Arabic from the keyed
  `it:one`/`them:many` forms (`VS.isAr()` branch, the Home streak-unit
  pattern). Passing a keyed form through `VS.t` in English leaked
  "them:many" verbatim — the browser gate now fails any visible
  `key:category` text on any screen.
- **Icons at every width:** slip-door icons never hide (the ≤374px rule
  that dropped them is gone; padding/label size tighten instead).
- **Folder chips on phones** are an intentional scroller: narrower
  names, a stronger edge fade, flipped in RTL, with direction-aware
  end detection and current-chip reveal.
- **Arabic UI / RTL:** search and folder-sheet inputs get `dir="auto"`
  plus the same `:dir(rtl)` Plex treatment as the keep field (×1.12,
  `--lh-arabic`, tracking 0). The head-desc folder name carries
  `lang="ar" dir="rtl"` when Arabic. Chrome strings that stayed English
  in Arabic mode ("Add to words", "Select", "Show:", "Sort:", the
  Arabic-slip line, folder errors, the Select/Done toggle, the head's
  Make-all label, the sr-only list title, the no-match line) go through
  the catalogue now — dynamic interpolations are wrapped in `VS.t`/`VS.msg`
  at their call sites, since the markup translator only rewrites quasis.
- **Toast direction (shared, `core/vs.js`):** toast copy follows the
  interface direction instead of `dir="auto"`, so an English chrome
  message opening with a quoted Arabic learner word stays an LTR
  paragraph (and vice versa in Arabic UI). Verified with delete toasts
  in both UI languages on seeded Arabic/English slips.
- **D-019 watch item, decided:** Pocket search matches the stored
  `arabic` field to *find* a slip; the gloss is never displayed here
  (English definition shows; Arabic slips show the "comes next" line).
  Matching is not display, so the three-homes rule holds — recorded
  here so a future rule change revisits it deliberately.
- **Shared touches (checked everywhere used):** forced-colours repaint
  gains `.chip[aria-current="true"]` beside `[aria-pressed="true"]` in
  `system.css` — Pocket folder chips are the `aria-current` chips, and
  without it the current folder was weight-only in forced colours.
- **Found by the browser gate, fixed in `base.css`:** the RTL commit's
  `[lang="en"] { font-size: 1em }` reset outranked the `h3` element role
  on `.wallet-word[lang="en"]`, shrinking Pocket words from the card role
  (20px) to body size (17px) in both languages — pre-existing at
  `design-system-v1.1`, not introduced here. The reset is now
  `:where([lang="en"])` (zero specificity), so element roles win while
  the island reset still applies wherever nothing more specific speaks.
  Verified on Pocket plus the neighbouring screens by
  `tools/type_measure.py --check`.
- **Parallel forms composed (2026-12-16 unification):** the bulk bar
  wears `.card` for its surface (the bulk bar keeps its deeper shadow;
  the keep panel's `.card` was removed in the 2026-12-21 de-box below);
  the labelled selects share one `.pick` wrapper in
  `forms.css` — Library's Sort field and Pocket's picks are modifiers
  keeping their measured label type, padding and select floors; the
  first-time ways markers are the shared `.step-n` in this page's pill
  variant. Verified against seeded before/after screenshots (empty
  page, list, select mode at 390/768/1024/1280) plus the type gate at
  every width — the composed forms render identically.
- **Pages, not boxes (2026-12-21, founder ruling):** the 2026-12-20
  rebuild described itself as "the Library's reading pattern" but kept
  `.card` on the keep panel and the whole list, so the page read as
  white boxes with shadows stacked on the paper — the exact failure
  the screen-rebuilds rule ("pages, not boxes") and the Library's own
  comment ("Not a boxed sheet") exist to prevent. Removed:
  `.card` from both (Library bleed, ruled rows, hover/focus lift);
  folder chips' white fill+border at rest (current stays logo-blue);
  the phone sticky search's `--shadow-1` (paper ground + stronger
  bottom edge instead); the speak button's grey fill and the folder
  pill's grey fill (one white-and-line door language, meta as plain
  text). Retired with it: the kept sentence's display in the list
  (column, clamp, toggle and its resize tidy all gone — the sentence
  stays stored, searched, and sent with Add / Make with AI), and the
  keep panel's "Add the sentence…" reveal link (the sentence field is
  always visible, a plain `.field` twin of the word field; its former
  `--surface-2` inset slab went the same day it first showed). Doors
  must feel like buttons at rest (founder's test, touch first):
  `Make with AI` (slip and head) moved from `.btn-quiet` to the neutral
  framed `.btn` — the bulk bar already had that shape and read
  instantly as a button — and both trash doors (slip remove, folder
  delete in the sheet) became framed 44px squares; `Add to words`
  keeps the tonal brand role alone. The folder chip that opens the
  manage sheet was renamed "+ New folder" → "Folders" (folder icon):
  the sheet creates, renames **and deletes**, and a learner who made a
  folder could not find the delete door behind a "New folder" label.
  Column tracks flex (word/folder 1fr; actions range widened) so the
  width is used instead of clustering fixed tracks at the start edge
  with the third door wrapping under the first.
- **Arabic pass (2026-12-21, founder-reported in the Arabic UI):** the
  English-first verification above missed four Arabic-only defects,
  each found in the founder's own screenshots and fixed the same day:
  (1) the Arabic door labels measure 394px together («أضف إلى
  كلماتك» + «أنشئ بالذكاء الاصطناعي» + trash + gaps), wider than the
  shared actions range, so the trash wrapped under the doors in
  Arabic at desktop widths too — `:root[lang="ar"]` table tracks now
  take the width from the folder track (measured in the Arabic UI at
  both container bands); (2) word, definition and column head did not
  share an edge in RTL — the head cell's forced-LTR island aligned
  English words to the far edge while headers/definitions align to
  inline-start — now all three align to inline-start, English words
  and definitions carry `dir="ltr"` (punctuation/bidi order), and the
  Arabic headword keeps its own rtl treatment; (3) folder deletion
  opened the shared confirm dialog over the folders sheet with a body
  sentence hardcoded in English — it now confirms inline in its own
  sheet row (the rename row's pattern, focus to Cancel, back to the
  trash door on cancel), both sentences through the catalogue;
  (4) responsive: phone doors flex from a 100px basis (the trash no
  longer wraps under them at 320–375px) and the 600–1023px actions
  track is `minmax(0, auto)` so a narrow container wraps doors
  inside the row instead of overflowing the page. The column head's
  block padding stepped to `--s-2` with the rest of the measured
  rhythm (12px section gaps verified in the Arabic render).
- **Follow-ups (not shipped):** first-folder creation from the
  first-time page (folder nav is hidden at zero words by design);
  a bulk Add route with Auto-fill off; composing the parallel shared
  components above; sheet-anchored `title` fallbacks for ellipsised
  folder names (screen readers already get full names via labels).

## What the static Phase 0 audit missed

Four defects were runtime-only and invisible to the source audit; each
was found by a later layer, which is why this overhaul ran all of them:
the leaked `them:many` headcount key (browser gate), the 17px Pocket
words from the `[lang="en"]` reset (browser gate against clean `main`),
the ≥1200 tools row overflowing its column by 123px (DOM metrics), and
the reversed Arabic-word toast (seeded screenshots). A source-only
audit of this page is not sufficient evidence.

## Verification record (2026-12-16 overhaul)

- `python3 tools/build.py` — 0 errors; warning ratchet 39 → 38 (the
  pocket duration literal left the ratchet by becoming
  `calc(var(--draw) * 2)`). SEO check included in the build passes.
- Browser type gate (`tools/type_measure.py --check`): Pocket at
  320/360/390/768/1280 × Light/Night — 0 failures (heading roles, type
  floors, mobile control size, select/input clipping, and the leaked
  `key:category` i18n invariant). Neighbouring screens (home, word,
  lookup, library, add, articles, practice, settings) at 390/1280 ×
  both themes — 0 failures, run before the shared `base.css`/`system.css`
  touches were committed.
- DOM metrics on the seeded profile: keep/tools/list share both edges
  at 360/390/768/1024/1280; tools scrollWidth == clientWidth at every
  width (the ≥1200 one-row layout measured 775px in a 652px column and
  was removed); no page horizontal overflow; first slip visible without
  scrolling at 360×640 and 390×844.
- Visual: seeded screenshots (isolated headless profile) at
  320/360/390/768/1280 × Light/Night for the list (3+ words, long
  unbroken word, long folder name, Arabic slip), plus empty folder,
  first-time empty, select mode + bulk bar, delete confirm sheet,
  after-delete Undo toast, duplicate-save toast, empty-submit toast,
  and the Arabic-slip delete toast in English UI / English-slip delete
  toast in Arabic UI (bidi order). The empty-state RTL layout was also
  checked in the connected Brave browser (Arabic UI profile). The stock
  `tools/screenshots.py` fresh-profile run renders only the first-time
  empty state, so seeded states were captured with a seeded profile
  instead of claiming coverage the stock run does not have.
- Focus: after remove/add, focus lands on the next slip's first door
  (verified via `document.activeElement`); after bulk actions on the
  Select toggle or the keep field when the tools unmount.
- Unit tests: `tools/check.py` suite (incl. store, sessions, tapwords),
  `tools/tests/test_ui_ar.js` (catalogue hygiene + pocket sweeps),
  `tools/tests/test_store.js` (303 checks) — all pass.
- Independent review: three audit sub-agents (code, tokens/type/colour,
  flows/states/responsive), then a reviewer pass whose load-bearing
  findings (sticky-search confinement, chip mask cascade, sentence
  toggle after search, dynamic-string catalogue gaps, focus index) were
  fixed and re-verified above.

## Verification record (2026-12-21 de-box)

- `python3 tools/build.py` — 0 errors; design-tokens warning ratchet
  remains 39 (no literal shadow added: the phone sticky search
  separates with paper ground + bottom edge instead).
- Browser type gate (`tools/type_measure.py --screens pocket --check
  --widths 320,375,768,1024,1280`): **0 failures** at every width in
  Light and Night (the same day's full run reported 16 failures, all
  on the start screen's sr-only level inputs — a screen this change
  does not touch; Pocket itself measured clean in both runs).
- Visual before/after: stock `tools/screenshots.py --profile-dir
  tools/.screenshots/profile-seed pocket` at all seven widths
  (375/600/768/1024/1200/1280/1440) for the first-time page, plus the
  seeded list state (6 slips in a "System Design" folder) rendered in
  the connected browser. DOM/computed checks on the seeded list:
  keep panel and table carry no `.card` class and compute transparent
  backgrounds; header reads Word/Listen/Folder/Actions; zero sentence
  cells; every `Make with AI` door computes white surface + 1px solid
  border; the remove door is 44×44 with border; the sentence field is
  visible with no toggle present; the manage chip reads "Folders";
  no horizontal overflow. Screenshot comparison confirmed the
  founder's three complaints fixed in the render itself: no boxed
  sheets, column tracks filling the width with all three doors on one
  line, and one white-and-line button language with no grey fills
  left in the rows.
- Arabic pass (same day): seeded Arabic-UI renders in the connected
  browser (6 slips, "System Design" folder) — word/definition/header
  right edges measured identical (1089px), all three doors on one
  line in Arabic (trash top == Add top), no horizontal overflow;
  folders sheet opened, inline delete confirm screenshotted in
  Arabic (translated body, no stacked dialog), Cancel restored the
  row with focus back on its trash door, and the confirmed delete
  removed the test folder. Type gate re-run on the final build
  (`--screens pocket`, 320/375/768/1024/1280 × Light/Night):
  **0 failures**. Test data was removed from the browser profile
  afterwards (6 slips + folder deleted, language restored).
