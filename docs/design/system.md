# Design - System and glossary

Part of [DESIGN.md](../DESIGN.md) - start there.

## The system (`app/css/system.css`, v10 V3)

One rule per concern, written once. Screens use them; they never restate them.

**Breakpoints — four canonical; new code uses only these:**

| Name | Width | Queries |
| --- | --- | --- |
| phone | < 600px | `max-width: 599px` (narrow phones: `max-width: 374px`) |
| tablet | 600–1023px | `min-width: 600px` / `max-width: 1023px` (the wider dock) |
| desktop | ≥ 1024px | `min-width: 1024px` (the rail and its search) |
| desktop-wide | ≥ 1200px | `min-width: 1200px` (Home's progress rail; the Library's full table columns) |

The website surface (`website/css/{site,about,guide,footer}.css`) is gated like the app core, with two documented extra widths: 700px (the `scroll-padding-top` step in `site.css`, where the sticky header wraps to two rows) and 860px (the about hero's two-column measure in `about.css`). Older view CSS still carries one-off widths from before this rule; they retire when the file is touched — do not add new ones outside the four (the lazy four are gated too — see [design-system.md](design-system.md) gate table).

**Documented breakpoint exceptions** (gated in `tools/check.py`):

- Height queries, not widths: Home's tall-viewport rule (`home.css`:
  `min-width: 1200px` + `min-height: 821px`) — the shelf has more room on
  a tall screen; and the short-landscape rules at `max-height: 540px`
  (`profile-sheet.css`, `views/start.css` — the first-run stage drops its
  art and the profile sheet compacts when the screen is short).
- Week strips: `max-width: 360px` shortens "Today" to "Now" (see Phones first).
- Container queries, content-driven by definition: the goal margin (`home.css`:
  `@container (max-width: 420px)` on `.home-goal` — the ring becomes a label
  and a track) and the page containers (`home.css`, `library.css`:
  `@container (max-width: 680px)` on `.home-page` / `.lib-page` — a portrait
  tablet stacks the dashboard and turns the library table into cards), and
  the pocket table in split panes (`wallet.css`: `@container (min-width:
  1024px)` / `(min-width: 1200px)` — the pane's own width, not the
  window's, decides when its rows become table columns), and the two
  split pages' own breakpoints (`wallet.css`/`votube.css` container
  queries at 374/599/600/1023/1024/1200: inside a split pane the pane
  is the container, outside it the queries fall back to the viewport,
  so one layout serves both). No
  other container widths without a row here. (The first-run
  narrow-phone rule was `max-width: 380px`; screenshot-proved at 375px and
  corrected to the canonical `max-width: 374px` — no exception needed.)
- Pairs was the last 768px holdout and is canonical now: the empty
  state's art + steps sit side by side from 1024px (at 600px the copy
  column beside the 300px art would crush), and the two uses sit side by
  side from 600px (≈262px columns — the list's own density at that width).

**Layers (`--z-*`):** base 1 · sticky 10 · bar 20 (the rail and the dock —
they stack under sheets) · scrim 21 (the dimmer behind a menu, over the
margin) · float 30 · sheet 40 ·
toast 50 · dialog 60. No raw z-index numbers anywhere (the gate's one
confetti allowlist aside). Sheets and dialogs are native `<dialog>`
elements (`showModal()`), so they live in the top layer and `--z-dialog`
documents the order rather than applying it; `--z-sheet`'s one real use is
the selection bar (`.sel-bar`, `forms.css`), the one anchored row that is
not a dialog. The toast, update bar
and install card float above the action bar, never over a primary button.

**Type floor:** nothing you read is under 13px (`--text-xs` = .8125rem), badge numerals 12px; phone form controls floor at 16px (D-018).
The one exception is a number inside a badge (`--text-badge` = .75rem).
Reading text is 15–17px; a definition longer than a line is left-aligned.

**Shape (v20):** one rectangular family — **2px** (`--r-xs`) hairlines only:
tracks and the highlighter's own corners; **6px** (`--r-sm`) for
tags, counts, badges and chips; **8px** (`--r-md`) for controls: buttons,
fields, segmented controls, speaker squares, tab highlights, the toast;
**12px** (`--r-lg`) for surfaces: cards, sheets, dialogs, the pocket capture bar.
`--r-hero` **20px** is the stage panels' alone (home + first-run heroes) —
it never leaks to cards or tiles inside them. Tiles echo the logo (square,
corner ⅙–⅓ of size: icon tiles, the Add tile);
`--r-pill` is only for true circles — the microphone, accent swatches and
rings. Nothing that carries text is a pill. The desk is paper and
index cards, not bubbles. No literal radius values in view CSS — the token
is the value.

**Touch:** every control is ≥ 44×44 (`--tap`, min-width *and* min-height
in the `system.css` floor) on every screen, phone or desktop. Small inline
links (#tags, rail links) keep their look and get an invisible `::after`
hit ring. **Documented sub-44px exceptions** (each ≥24px, the WCAG AA
floor): the `.tok` word-picker tokens in a passage (`views/import.css` —
dense inline text; 44px boxes would shred the paragraph), the single-word
tap targets in articles (`.tap-word.is-single`, `forms.css`, 24px — one
character cannot carry a 44px box without tearing the line), the guide
contents links (`.toc a`, `guide.css`, 36px), the website breadcrumbs
(`.breadcrumbs a`, `site.css`, 24px min-height), and the lazy card-studio
header buttons at ≤599px (`views/word-image.css`, 32px — a Phase 3 file
under the gate ratchet). Footer navigation links take the full 44px floor
at every width; the inline meta/fine print links are running text (the
WCAG inline-text exception).

**Focus:** one 2px ring for the app chrome and fields, in `--focus-ring` — the chosen accent softened toward white (72% accent by day, the pale tint at night), still ≥ 3:1 on paper, surface, surface-2 and brand-soft (fields draw it over their own border) but a calm light blue rather than the solid accent; never a soft shadow alone. The ring is for keyboard focus (`:focus-visible`): mouse clicks draw border/background state changes, never an outline — a ring on every click reads as noise (founder request, 2026-12-15). Fields gate theirs through `:has(> input:focus-visible)`. The document body surface in the editor is the one deliberate exception: no ring around the sheet (caret + sheet border carry focus there). On the logo-blue first-run stage the ring is `--hero-focus` (stage white) — the softened brand ring on the blue panel measures under 3:1 in the light theme, invisible; on-stage controls use the stage-white ring. Home's stage is a white index card, so its controls take the normal ring. The forced-colours exception stands: the system `Highlight` ring in `start.css`'s `@media (forced-colors: active)` block, where Windows supplies the colour and a 2px system outline is the sanctioned marker.

**Buttons — four kinds and one icon button:**

| Kind | Class | Use |
| --- | --- | --- |
| Primary | `.btn.btn-primary` | the one main action on a screen |
| Secondary | `.btn.btn-tonal` (or plain `.btn`) | every other real action |
| Quiet | `.btn-quiet`, `.link-btn` (the word page's quiet actions are `.link-btn.word-reset-btn`) | small actions inside content |
| Danger | `.btn-danger` (cannot undo) / `.btn-danger-quiet` (a door to it, and the confirm's final button for undoable removals) | loss |
| Icon | `.icon-btn` | one size, `--tap` square, always with `aria-label` |

`.btn-good` / `.btn-bad` are answer buttons (Know / Again), not a fifth kind. `.lib-practise` and `.btn-undo` are documented variants (the library's neutral outlined Practise action, play icon in identity blue untiled; the summary undo). **Components live in the component files** (`shell.css`, `components.css`, `overlays.css`, `forms.css`, `word-bits.css`, `ai-bits.css`) — a component another screen uses (`.page-head`, `.chip`, `.switch`, `.pill`, `.card`, `.sheet`) is defined in one of those, never in a view stylesheet; view CSS only styles that view's own layout. A component whose shape is the defect is rebuilt in its home file, never forked in a view. The settings page, confirm and sheet styling formerly in `menu.css` now lives in `overlays.css`.
**Choice cards** (`.choice`, `.sense-opt`, `.ar-pick-opt`) are rows you pick
one of — one border, brand on hover, paper fill with the brand border when chosen.
**Switch** (`.switch`, `components.css`) is the binary on/off control:
`role="switch"` with `aria-checked`, a 52×44 hit area, a 52×28 track
(`--r-md`; `--ink-3` off, `--brand-fill` on) and a 20px thumb (`--r-sm`)
that slides 26px; forced-colors takes system colours. Settings → Grammar
check stays a segmented control because the saved preference is
tri-state (ask/on/off) — a switch is binary once that question is
answered, as Use it's point-of-use row is.

**Status:** one treatment at every width — a dot beside the word and
"New / Learning / Mastered" leading its meta line. No status pill.

**Yellow means memory.** The highlighter marks the word being learned, the
due count, and what belongs to the learner's own memory: "Where you met it",
their note's bulb, the ruler's reached days, New/Learning word-row bands and their status words, words
they keep from a text, and the sentence kept in the pocket. Everything the
*app* says — questions, warnings (the
Arabic-keyboard line), hints, flags, the week's note, "saved but not checked"
— uses `--note`. Counts that are not due (Learn, streak) are neutral; a
right-answer streak (combo) is green.
## Words we use (glossary)

| Say | Means | Never |
| --- | --- | --- |
| Learn | the study sheets: Meet, then Check | Cards, Flashcards |
| Recall | remember the English — your sentence, gap and English-definition cues | Review, Test |
| Quick 5 | the 5-minute review: the 10 words that matter most, due first (`#/quick`) | 5 words (the 5 counts minutes, not words) |
| Quiz / Spell / Match / Speak / Use it | the other activities | — |
| Due | a word whose day on the ruler has come | Overdue, Late |
| New / Learning / Mastered | a word's status | Box 3, Level 2 |
| Your words | the library | Deck, Collection |
| Pocket | words kept from examples, waiting to be learned | Saved, Inbox, Queue, Wallet (former name) |
| Rail groups | Home, then Study (To-do, Practice, Recall, Learn new words, Split view), Your words (Library, Shelves, Pocket, Words you mix up, Notes, Quote image) and Explore (Articles, VoTube, Shadowing room, Courses), with Settings pinned at the foot (the live list is `VS.NAV` in `core/nav.js`) | Menu groups, Keep |
| You | the dock's fifth stop and its page (`#/more`) — identity, today's numbers and the Plan, Explore, App and VOLISH groups | Profile, Menu |
| Backup & move | the one page (`#/backup`) holding Backup & export and Move to another device | Data, Transfer (as place names) |
| Articles | the reading place (`#/articles`) and the articles in it | Reading room, Read (as a place name) |
| Add an article | pasting or filing in your own copy to read here (`?src=paste` pieces are "Yours") | Import article, Fetch article |
| Listen | hearing the article read aloud in the reader | Play article, Audiobook |
| Continue | the strip on the index naming the last piece opened, unfinished | Resume reading, Jump back in |
| VoTube | the local watch place (`#/votube`) | YouTube feed, Subscriptions |
| Where you met it | the learner's own sentence | Context, Source |
| Checked by hand | a meaning from `overrides.js` | Verified, Official |
| Backup file | the exported `.json` | Export, Dump |
| To-do | the learner's own list for today (`#/todo`), written before the session; Home's automatic plan stays "Today's plan" | Checklist, Tasks (as a place name) |
