# Design - Wallet page

Part of [DESIGN.md](../DESIGN.md) - start there. This file is the Wallet
page's contract after the 2026-12-16 overhaul audit (branch
`wallet-overhaul`, from `design-system-v1.1`). Architecture and data live in
[architecture/wallet.md](../architecture/wallet.md); copy rules in
[CONTENT.md](../CONTENT.md). This file owns only the page's visual hierarchy,
flows, states and the exceptions found in audit.

## What the page is for

Wallet is words saved for later, filed in folders (`#/wallet?folder=…`) —
not a second library and nothing to do with money. A word here is not
studied, scheduled or counted until the learner adds it to their words
(Principle: the page head says so with a live count). Words arrive three
ways: typed in the keep panel, kept from a word card while reading (with
the sentence that made them tap), or sent by a friend into Shared.

## Intended visual hierarchy (reading order)

1. **The words waiting** — page head (`h1` Wallet + live count line), then
   each slip's word (`h3`, card-title role), its English definition (or the
   Arabic slip's "comes next" line), and the kept sentence with the word
   marked. This is the content the learner came to check.
2. **The one next step per slip** — `Add to words` (tonal, the row's only
   framed action) / `Find the English` for an Arabic slip, then
   `Make with AI` demoted to a quiet ghost button, then the quiet remove
   icon (44px touch target, accessible name, confirm + Undo). The keep
   panel's `Save` is the page's only solid primary. The head's bulk
   `Make all with AI` is likewise a quiet button, subordinate to the
   words themselves.
3. **Keeping place** — folder chips (current = pinned logo-blue reversal),
   search / Show / Sort / Select tools, the meta line (folder pill, source,
   saved day), and the end line with Clear.

Colour stays semantic: brand = actions only, `--mark` (highlighter) =
memory only (the word inside its kept sentence), red only on destructive
hover/focus/confirm, green unused (no right/wrong here).

## Grid and filter model (2026-12-16 continuation)

**One grid.** The desk's main column is the wallet column: the keep
panel, the tools and the ruled list all span it edge to edge at every
width (the keep panel's former `--card-max` cap left it ending short of
the tools/list right edge on desktop). From 1024px the folder rail
(`--wallet-rail-w`) takes the left column; nothing else changes width.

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
  The optional sentence box can be hidden again before saving.
- **Find:** from two words in the folder: search (word, Arabic, sentence,
  source), Show quick-filter with counts, Sort — all in-memory, refocused
  after re-render. `/` focuses search, Esc in search clears it. On phones
  the search box sticks to the top of the viewport while the list
  scrolls under it.
- **Act on a slip:** hear it (English only), expand a clamped sentence,
  move folders via the meta pill, Add to words / Make with AI (Arabic slips
  go to From Arabic), or remove (confirm + Undo).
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

- **No new tokens.** Every value Wallet needs already exists
  (`--s-7/8`, `--sheet-gutter`, `--lh-145`, `--draw`, `--arabic-scale`).
  The overhaul tokenised literals that restated those tokens; truly
  single-use measured composites (select text-fit floors in `rem`, the
  two-row arrival pulse now `calc(var(--draw) * 2)`) stay documented
  in-code rather than becoming single-use tokens.
- **Caption role** is `--text-xs`/500/`--lh-145` everywhere on the page
  (keep note, count, meta, end note), matching the role table in
  [tokens-and-type.md](tokens-and-type.md). The meta line and the search
  count read in `--ink-2` (not the hint grey) and Wallet's chip counts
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
- **D-019 watch item, decided:** Wallet search matches the stored
  `arabic` field to *find* a slip; the gloss is never displayed here
  (English definition shows; Arabic slips show the "comes next" line).
  Matching is not display, so the three-homes rule holds — recorded
  here so a future rule change revisits it deliberately.
- **Shared touches (checked everywhere used):** forced-colours repaint
  gains `.chip[aria-current="true"]` beside `[aria-pressed="true"]` in
  `system.css` — Wallet folder chips are the `aria-current` chips, and
  without it the current folder was weight-only in forced colours.
- **Found by the browser gate, fixed in `base.css`:** the RTL commit's
  `[lang="en"] { font-size: 1em }` reset outranked the `h3` element role
  on `.wallet-word[lang="en"]`, shrinking Wallet words from the card role
  (20px) to body size (17px) in both languages — pre-existing at
  `design-system-v1.1`, not introduced here. The reset is now
  `:where([lang="en"])` (zero specificity), so element roles win while
  the island reset still applies wherever nothing more specific speaks.
  Verified on Wallet plus the neighbouring screens by
  `tools/type_measure.py --check`.
- **Parallel forms composed (2026-12-16 unification):** the keep panel
  and the bulk bar wear `.card` for their surface (the bulk bar keeps
  its deeper shadow); the labelled selects share one `.pick` wrapper in
  `forms.css` — Library's Sort field and Wallet's picks are modifiers
  keeping their measured label type, padding and select floors; the
  first-time ways markers are the shared `.step-n` in this page's pill
  variant. Verified against seeded before/after screenshots (empty
  page, list, select mode at 390/768/1024/1280) plus the type gate at
  every width — the composed forms render identically.
- **Follow-ups (not shipped):** first-folder creation from the
  first-time page (folder nav is hidden at zero words by design);
  a bulk Add route with Auto-fill off; composing the parallel shared
  components above; sheet-anchored `title` fallbacks for ellipsised
  folder names (screen readers already get full names via labels).

## What the static Phase 0 audit missed

Four defects were runtime-only and invisible to the source audit; each
was found by a later layer, which is why this overhaul ran all of them:
the leaked `them:many` headcount key (browser gate), the 17px Wallet
words from the `[lang="en"]` reset (browser gate against clean `main`),
the ≥1200 tools row overflowing its column by 123px (DOM metrics), and
the reversed Arabic-word toast (seeded screenshots). A source-only
audit of this page is not sufficient evidence.

## Verification record (2026-12-16 overhaul)

- `python3 tools/build.py` — 0 errors; warning ratchet 39 → 38 (the
  wallet duration literal left the ratchet by becoming
  `calc(var(--draw) * 2)`). SEO check included in the build passes.
- Browser type gate (`tools/type_measure.py --check`): Wallet at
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
  `tools/tests/test_ui_ar.js` (catalogue hygiene + wallet sweeps),
  `tools/tests/test_store.js` (303 checks) — all pass.
- Independent review: three audit sub-agents (code, tokens/type/colour,
  flows/states/responsive), then a reviewer pass whose load-bearing
  findings (sticky-search confinement, chip mask cascade, sentence
  toggle after search, dynamic-string catalogue gaps, focus index) were
  fixed and re-verified above.
