# Design - Patterns: study, phones and system states

Part of [DESIGN.md](../DESIGN.md) - start there.

## Patterns (one contract per screen family)

What each feature does is catalogued in [`features.md`](../../website/features.md). This
section is the design contract every screen follows; a screen that needs an
exception says so in its own comment where it happens.
### Study card and activities

- One task per screen: activity header (exit, title, scope, count, 4px
  progress), one sheet/page, one answer bar. Bars hide at ≤1023px while work is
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
  Recall is the documented variant (2026-12-29): its slab splits stage
  (left) and deck (right), and the grade buttons close the deck instead of
  sitting in the shared bar below the slab — the alignment contract below
  otherwise stands for the desk faces.
  Gap sentence steps to `--text-2xl` from 600px; revealed word stays
  `--text-word`. **Alignment is the contract, not a preference:** at ≥1200px
  the head, slab and answer bar share one left and one right edge (their
  rects must match within 1px at every desk width), the stage text edge sits
  `--card-pad` inside the slab edge (Match's board keeps its own clamp
  padding) and Quiz feedback text shares that same edge, and the rail is a
  cell of the slab — no gap, no card of its own —
  hairline-divided sections with a sticky inner column. Below 1200px the
  same edges hold at sheet scale (head/sheet/bar share the 660px measure;
  Match 860px — Recall's sheet instead runs edge to edge as a page, §
  Recall below). Any new practice view joins the desk (`.activity.pd-desk` +
  `.pd-layout` + `.pd-side`) or documents its exception in this section;
  nobody reintroduces a second top bar, a centred card track with a floating
  rail, or fixed frame heights.
- Study faces are pages, not boxes (2026-12-29): every face a learner reads
  a word on (the Learn sheets, Meet and the opened Check answer, Quiz,
  Match's board, and the Recall / Spell / Speak / Use-it sheets) is a sheet
  on the desk ground, composed like a notebook page. The shared starting
  point is `.study-surface` (warm `--paper-card`, hairline `--line-strong`
  edge, `--r-lg`, padding `--card-pad`, measure `--card-max`) — page-flat by
  default: hairline and corners only, no shadow of its own. A study face
  never wears the white `.card` — that was the split that made Recall feel
  like a different app. Match alone opts out of the 660px cap through
  `--activity-wide` (860px) on its wrapper. No notes, traps or tips sit on
  the face itself — teaching lives in the feedback after the answer. Foot
  copy is never under 13px, and the fixed phone answer bar never covers the
  sheet's foot. From 1200px inside the desk slab the study face is flat — no
  border, radius or shadow of its own; the slab declares elevation once
  (`--line` + `--shadow-1`). The slab is one available pattern, not a
  mandate every face must box into (Recall's split stage+deck is the
  documented variant — see Recall below). This includes the desk rail: no
  trap is shown pre-answer at any width; Spell's traps stay in post-answer
  feedback.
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
  carries the fix in bold ink and, when a trap's fix itself passes, "Use this
  sentence"; one `--note-soft` teacher's note ("From your teacher") holds
  every explanation and, when the sentence is keepable, Keep it anyway
  inside it. The fail bar is Try again + Next — Next there advances as a
  skip — and a pass bar is Next only.
- **Recall is a page, not a box** (screen rebuild 4, 2026-12-13): the
  Use it column, top-flow in every state (showing the answer never
  re-centres the stage), sheet page-flat (hairline, `--r-lg`, no shadow);
  below 1200px it runs edge to edge as the page itself under the sticky
  head, its content held to the card measure by padding. Sheet order:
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
  margin line — never a box nested in the sheet, its why-line plain read
  text with no tap-words, no strike-through and no tick/cross icons
  (founder ruling 2026-12-29; the red pen strikes only the learner's own
  typed words). A typed-right card reads "Correct" with
  one primary Continue and a quiet "I forgot" downgrade. Each answer
  button names what it does under its label ("back tomorrow", "back in
  7 days", from `VS.store.dueAfter`, read without grading). The desk
  rail keeps the clue ladder and ruler; its due-day fact is pre-answer
  only, so the revealed rail never contradicts the grade button. From
  1200px the page splits (2026-12-29 direction): stage cell left (cue,
  word, example, similar), deck cell right (your-answer letter cells, clue
  ladder, ruler, teacher note) with the grade buttons closing the deck —
  the documented exception to the shared-edge bar below the slab, which
  stands below 1200px. The trap sits in the deck on the desk and in the
  sheet below it, never both (the Learn move pattern).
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
  through (`app/page.html` + `.boot` in shell.css): a fixed opaque overlay,
  no CTA and no skip, app inert underneath, never faking progress — the
  status line reports the real boot stage. [SPLASH.md](../SPLASH.md) owns
  the full sequence and every timing constant (constants in
  [splash/timing.md](../splash/timing.md)); every path clears the overlay
  and leaves focus on `#view`. A boot failure, a lazy screen that fails to load, and an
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
