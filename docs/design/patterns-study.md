# Design - Patterns: study, phones and system states

Part of [DESIGN.md](../DESIGN.md) - start there.

## Patterns (one contract per screen family)

What each feature does is catalogued in [`features.md`](../../website/features.md). This
section is the design contract every screen follows; a screen that needs an
exception says so in its own comment where it happens.
### Study card and activities

- One task per screen: activity header (exit, title, scope, count, 4px
  progress), one card, one answer bar. Bars hide at ≤1023px while work is
  live and return on empty/results states, so no screen is a dead end.
- Learn's Check is a one-way fold, never a 3-D flip: the prompt sits above a
  crease, the answer is under it, and the crease is gone once the page is
  open. Until then the fold is the only control (there is no blind grade);
  after it opens, the two grades appear. On phones that answer bar is fixed
  under the thumb; from 600px it sits inline under the sheet.
- Recall (incl. 5-minute review), Quiz, Spell, Learn (Meet/Check) and Match
  share the practice desk from 1200px: `.activity.pd-desk` caps at
  `--content-max`; head, answer bar and the stage+rail slab share one outer
  edge; stage track is `1fr`, rail `clamp(240–300px)` (`--rail-w` floor,
  `--practice-rail-w`); below 1200px the incumbent card contract stands
  (660px head/card/bar, Match 860px) and the rail is absent with nothing
  task-critical lost. At ≥1200px Meet's context and goes-with move from the
  card to the rail (in-card copies hidden at desk, never both, never
  neither); Match's pair count and misses move from board header to rail.
  Gap sentence steps to `--text-2xl` from 600px; revealed word stays
  `--text-word`. **Alignment is the contract, not a preference:** at ≥1200px
  the head, slab and answer bar share one left and one right edge (their
  rects must match within 1px at every desk width), the stage text edge sits
  `--card-pad` inside the slab edge (Match's board keeps its own clamp
  padding) and Quiz feedback text shares that same edge, and the rail is a
  cell of the slab — no gap, no card of its own —
  hairline-divided sections with a sticky inner column. Below 1200px the
  same edges hold at card scale (head/card/bar share the 660px edge; Match
  860px). Any new practice view joins the desk (`.activity.pd-desk` +
  `.pd-layout` + `.pd-side`) or documents its exception in this section;
  nobody reintroduces a second top bar, a centred card track with a floating
  rail, or fixed frame heights.
- Every study face (the Learn sheets, Meet and the opened Check answer)
  shares the cream `--paper-card` and one edge, composed like a notebook
  page. The surface is one shared class,
  `.study-surface` (`paper-card`, `--line-strong`, `--r-lg`, `--shadow-1`,
  padding `--card-pad`, width `--card-max`): Learn's Meet sheet and the
  opened answer under its fold, Quiz's question, Match's board, and the
  Recall / Spell / Speak / Use-it cards all wear it. A study face never wears the white `.card` — that was the split
  that made Recall feel like a different app. Match alone opts out of the
  660px cap through `--activity-wide` (860px) on its wrapper. No notes, traps or tips sit on the
  card face itself — teaching lives in the feedback after the answer. Foot
  copy is never under 13px, and the fixed phone answer bar never covers the
  card's foot. From 1200px inside the desk slab the study face is flat — no
  border, radius or shadow of its own; the slab declares elevation once
  (`--line` + `--shadow-1`). This includes the desk rail: no trap is shown
  pre-answer at any width; Spell's traps stay in post-answer card feedback.
- **Use it** is a page in the same 660 column (top-flow in every state,
  never centred mid-screen; shadowless — hairline and `--r-lg` corners
  only), so header, card and bar share one edge: a meta run (level ·
  type · frequency), the marked
  headword, hear/IPA and definition, a hairline, then "Write one sentence
  about your own life." with its "Use … in any form. Four words or more."
  line, the box, live checks as you type (the word used, the four-word
  count — a green tick when met, a hollow dot while not, never red),
  "Try it with" chips that insert at the cursor, and the grammar switch
  row. The "Mistakes Arab learners make with …" disclosure is attached
  directly under the sheet as a closed footnote row (no gap, no second
  rule — the sheet's bottom edge is the line; its text sits on the
  sheet's text edge) — the editor face carries no example and no traps.
- **Use it, marked:** the same sheet flips from `--paper-card` to
  `--surface`; a mistake turns its **top edge** and title red — the
  documented orientation exception to "one red edge" (Use it keeps its
  bar under the sheet, so the red reads at the top, where the eye lands). A
  pass stays ink, with no red. "You wrote" keeps the learner's ink with
  the wrong fragment struck through (`.pen-wrong`); "Say it like this"
  carries the green tick and, when a trap's fix itself passes, "Use this
  sentence"; one `--note-soft` teacher's note ("From your teacher") holds
  every explanation and, when the sentence is keepable, Keep it anyway
  inside it. The fail bar is Try again + Next — Next there advances as a
  skip — and a pass bar is Next only.
- **Recall is a page, not a box** (screen rebuild 4, 2026-12-13): the
  Use it column, top-flow in every state (showing the answer never
  re-centres the stage), sheet page-flat (hairline, `--r-lg`, no shadow);
  below 600px it runs edge to edge under the sticky head. Sheet order:
  meta run, question label, the cue as headline, the meaning clue under
  a hairline (gap cues), the answer line; the round's first card adds
  "Typing is optional". A meaning cue is the definition — the short
  sense label is only its fallback when no definition exists, never the
  question itself, and no "Sense:" line repeats it under a meaning cue
  (it survives only on a gap cue with no definition). The revealed
  answer is Quiz feedback inside the sheet: verdict word, then the word,
  its Listen button and IPA/stress in one row (a word typed right is
  plain ink; only missed letters wear the highlighter), the example,
  the Similar chips on the start edge, and the usage trap as a ruled
  margin line — never a box nested in the sheet, its why-line clean at
  rest though still tappable. A typed-right card reads "Correct" with
  one primary Continue and a quiet "I forgot" downgrade. Each answer
  button names what it does under its label ("back tomorrow", "back in
  7 days", from `VS.store.dueAfter`, read without grading). The desk
  rail keeps the clue ladder and ruler; its due-day fact is pre-answer
  only, so the revealed rail never contradicts the grade button.
  Nothing to recall (and the empty 5-minute review) is a page too: the
  results anatomy with the contract's wording, then "How words come
  back" with the ruler's six days — never a dashed `.empty` box. As a
  primary place it takes the pages' wide measure (`--content-max`,
  start-aligned like Home and Practice), not the centred activity
  column a live round uses (`.recall-rest`, activities.css).
- **Round finished** (screen rebuild 5, 2026-12-13): every activity ends
  through one factory (`VS.ui.summary` / `emptyActivity`); results and
  empty states share one anatomy. Two parts: the main column (blocks,
  kicker, highlighter title, lead, teacher's line, score, actions) and
  the lists (Moving forward, Words to look at again). One column below
  1200px; from 1200px the page widens to `--content-max`, the lists sit
  beside it behind a hairline and the main column stays in view. Tally
  numbers step to `--text-2xl` from 600px. A one-answer-per-word round
  passes `score` ({ right, total }) for a split line under the tally
  (numbers carry the meaning). One exit: "Done" is added only when the
  round offers no "Stop for now" or "Go back".
### Phones first

- Nothing scrolls sideways; an input never widens its page; textareas grow
  with their text and never resize by hand.
- Choices never hide off-screen: the status filter scrolls in its row with an
  edge fade that shows only while more is off-screen.
- Week strips shorten "Today" to "Now" at ≤360px so seven labels never
  collide.
### System states: loading, offline, not found

- Boot is a true splash, not a blank page and not a screen you must get
  through (`app/page.html` + `.boot` in shell.css; full contract in
  [SPLASH.md](../SPLASH.md), constants in [splash/timing.md](../splash/timing.md)). It is a fixed, opaque overlay
  above the app: no CTA, no skip, and the app underneath is inert until
  release. It never fakes progress — the 1·3·7·14·30·60 timeline is a
  one-shot brand motif built from the real review days, while the status
  line reports the actual boot stage (opening → words → plan → ready).
  A first open plays the full film (the name is written with a gold pen
  tip, status line in by ~1.80s, last timeline node by ~2.17s), holds a
  1.8s minimum, then reveals: the highlighter sweeps under "easy", a blue
  disc grows from the logo, and the first screen is already rendered and
  laid out underneath. A warm open (the theme mirror says this browser
  has opened VOLISH before) is the lockup with the name written once in
  240ms, 300ms minimum and gone by 560ms. `prefers-reduced-motion` keeps
  the finished lockup and the real status line and uses one 160ms fade,
  no film.
  The controller's hard deadline is inside the 3.5s cap: if the store is
  not ready it reveals the app's own `#appLoading` state instead of
  trapping anyone; a boot that throws fades the splash and lands on the
  shared error screen. Every path clears the overlay and leaves focus on
  `#view`. A boot failure, a lazy screen that fails to load, and an
  unknown `#/…` address all share the same `.empty.system-state`
  anatomy: say what happened, reassure that words are safe, offer a way
  home — never a dead end.
- Server-level misses are `404.html` (GitHub Pages serves it at any depth,
  so its links are absolute and its CSS is inline: it must render even if
  every asset fails) and `offline.html`, the service worker's last
  fallback for an address this device has never opened. Both are
  `noindex`, stay out of the sitemap and discovery files, and carry
  English copy only.
- The in-app 404 (`VS.views.notfound`) names the address as typed and
  aims the primary action at the learner's place: first run → Start,
  otherwise → Library.
