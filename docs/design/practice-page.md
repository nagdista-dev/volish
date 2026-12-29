# Design - The Practice page

Part of [DESIGN.md](../DESIGN.md) - start there. Split out of
[margin-and-practice.md](margin-and-practice.md) when the page was
rebuilt (screen rebuild 3, 2026-12-13).

### The Practice page (`#/practice`)

- Practice is a **page**, not a popup: the rail's and the dock's Practice
  doors are ordinary links to `#/practice`, carrying `aria-current`
  while the learner is on the page (and during the activities, as
  before). Back leaves it like every other page; there is no scrim,
  no dialog and nothing to dismiss. The Library's list-scoped
  "Practise" menu and Home's shortcuts keep their own direct links
  unchanged. The rail's Study group links Recall and Learn new
  words directly; this page remains the door to today's modes and
  scopes.
- A full-frame page on the standard `.page` frame (content-max +
  gutter, so its edges sit on the same lines as every other page —
  a centred narrow column read as inset content) on the page's own
  `--paper`. Rebuilt as a page on 2026-12-13 (screen rebuild 3):
  three sections with real headings — **Today**, the **ways to
  practise**, **Focus on** — spaced by the page, never wrapped in one
  container. Cards hold discrete things only (today's step, one mode
  tile, the Focus list): `--surface`, a `--line` edge and `--r-lg`
  corners (`--r-hero` never appears here). From 1200px Today and the
  modes hold the main column and Focus on is a sticky
  `--practice-rail-w` right rail from the top of the page (Home's
  two-column pattern); below that everything stacks in order. It
  scrolls with the window and arrives with the shared `.view-enter`
  lift.
- Built from live store data on every render (`practiceData()` in
  `views/practice.js`): the head's line says
  `"{due} due · {learnable today} new words left today"`, where the
  learnable count is today's allowance left, capped at the unlearned
  queue — never the bare allowance. With an empty library the status
  line is dropped; the head is the title alone and the empty card says
  what the page is for.
- **Today** is one sheet at the top: a small "Today" label, **the plan** as three
  numbered stages in equal columns (Recall → Learn → Practise; the
  node on top with a hairline on to the next stage, the stage name and
  one fact under it: "9 due" / "Nothing due", "4 new" / "6 learned" /
  "Nothing new", "6 words" / "After learning" / "All done"). The stage
  the primary opens is the solid blue node with `aria-current="step"`;
  a clear stage shows a tick; every stage also says its state in
  words for screen readers. Under a hairline comes **one primary
  action, in a fixed chain**: recall what's due ("You have **9
  words** to recall." with `.mark` under the due count — the page's
  only yellow), then learn today's new words, then practise today's
  words (the button names the mode it opens: "Practise with Spell"),
  then "You're done for today" with no button at all. Its quiet line
  names whatever follows ("Then learn 4 new words and practise
  today's 6 words.") or the next recall. On a phone the button spans
  the card under the sentence; from 600px it sits beside it.
- **The ways to practise** is always on the page: a tile grid (2
  columns on a phone, 3 from 600px) of Quiz, Spell, Match, Use it,
  Speak. When words were studied today the section is "Practise
  today's words" (`#/today/<mode>`) and each tile carries one honest
  status — "Up next" for the first unfinished Quiz → Spell → Match
  step (never two; its tile edge takes `--brand`), "Done today" with
  an ink tick when `doneToday` says so, otherwise a short hint
  ("Write a sentence", "Say it aloud"). With no words studied today
  it is "Practise your library" (`#/all/<mode>`) with hints only, so
  the modes never hide behind a drawer on a fresh day. Match hides
  below two words and Speak hides where Speak is off or the browser
  cannot listen. Statuses stay ink, never green: green is right/wrong
  only.
- **Focus on** is one sheet of hairline-separated rows with plain-ink
  counts — never yellow: Quick 5 (`#/quick`), Learn new words
  (`"{n} left today"`, shown only while something is left to learn and
  the primary is not already that door), Tricky words, Words you mix
  up (straight to Pairs, `#/pairs`) and Your whole library (only when
  the grid above is today's words, so no scope appears twice). Tricky
  words and Your whole library name a scope, so their rows open the
  mode choice in place (`#/tricky/<mode>` / `#/all/<mode>`, the same
  five modes filtered per scope). A scope with no words is a plain
  line that says why ("None yet. Words you miss land here.") — no
  press, no chevron, never a drawer of activities that would open
  empty.
- An **empty library** folds every section away into one compact card
  (Add a word / Get 5 starter words, the Library empty card's doors).
- Motion: the shared page lift only; tiles and rows sink 1.5% while
  pressed, landing instantly under reduced motion (the global 1ms
  collapse). The primary action's
  accessible name carries its count.
