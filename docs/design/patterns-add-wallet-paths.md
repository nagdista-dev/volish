# Design - Patterns: Add, Wallet and Paths

Part of [DESIGN.md](../DESIGN.md) - start there.

### Add words (`#/add`)

- Three quiet doors on one page: Write, From text, With AI. The app's
  segmented control swaps one open chapter; a CSV/TSV is not a door here —
  list import lives in Backup & export. The page carries no foot links:
  the doors, the chapter and the Just-added strip are the whole page.
- One wide column on the shared page measure (`--content-max`, the
  Library page's own width) at every width — the head and the chapter
  share the page frame's edges. There is no words rail: the
  library list lives on the Library page, and words added on this
  screen return as a quiet "Just added" strip right under the chapter
  (rendered only after this session adds a word, redrawn by id as
  auto-fill settles each one). The page reads as one page, not boxes:
  chapters, the AI wizard and the From-text passage/picks sit on the
  paper itself, separated by fields, hairlines and spacing — no card
  chrome around the work, never a grid of tiles.
- The AI flow is a checklist, not a form: a named stepper (Choose a
  starting point · How to ask · Paste its answer · Check, then add)
  carries the four stops, finished steps tappable back, only the
  current step open; copying or opening a chat moves to Paste, a paste
  that parses at least one word moves to Check, and typing never moves
  steps by itself. Step 1 is one decision per region: the profile
  stands as one quiet data line above the flow (`VS.levelPick()`
  scoped borderless at its use site, unset state keeping its note
  wash), the three starting points are choice cards inside the step
  carrying their outcome line (never a second tab track), the chapter
  title/hint stand down to screen-reader text on With AI tabs, and
  Next — named for its destination — waits disabled, with the missing
  input's reason written under it, until step 1 is usable. While
  step 1 is incomplete the reason also stands written under the ask
  buttons, never only in a button title; and with no AI key set,
  Ask-here itself stands disabled, its reason in its own subline,
  while the chat doors stay open. While an Ask-here run is live the flow
  wears its thinking state — the runner's status in the paste line, an
  indeterminate bar above the box (the one looping motion on this
  page, founder-requested 2026-12-21; transform only, still under
  reduced motion), Check disabled, and Stop on screen.
- One card per meaning in every prompt. `sense` is required (two to four
  English words) and never blank beside a headword; a dash (`—`) means
  "nothing honest to say", never an empty field for the AI to fill.
- Copy is never a dead end: Clipboard API, then the selection fallback, then
  a manual sheet with the prompt selected plus Try again. Nothing writes
  into the learner's answer box. The permanent install bar (2026-12-16)
  appears here as everywhere else, except over the AI review bar and
  past the AI flow's first step, where the wizard's own actions own
  the foot.
### The wallet (`#/wallet`)

Rebuilt 2026-12-13 (screen rebuild item 6) as one page, not a stack of
boxes. What was wrong before: the capture bar was a card holding five
controls; under it came the folder chips and search, then a sticky tool
layer (sort, count, select-all and five quick-filter chips) that stayed
over the list while it scrolled; and every word was a boxed card with a
tick, an index number, a folder tag, copy, speak, a "Meaning" label, a
"No meaning yet" chip and three doors. On a phone the first word sat well
below the fold, and an Arabic word showed two doors that opened the same
step.

Rebuilt again 2026-12-15 as a filing desk: the page structure changed
(keep panel, desk rail, main column) while the ruled list, the doors and
every behaviour from the rebuild above stayed.

- Words saved for later — typed here or kept while reading — are unscheduled
  and never mixed into recall scopes or counts.
- **Top of the page, then the desk.** The shared page head (Wallet, and
  "Make all with AI" as the tonal head action from two words). Its one
  status line is the live count plus the wallet's one rule — "**12 words**
  waiting · not studied until you add them." Nothing else: the folder
  chips and the list carry their own counts. Under the head, the desk
  (`.wallet-desk`) holds the keep panel, the folders and one main column
  (`.wallet-main`). The keep panel is the paper panel you write a word
  on — `--surface` with a `--line` border, `--r-lg` and `--shadow-1` (the
  `.card` precedent), at the notebook measure (`--card-max`, so it never
  stretches the width of a wide main column): a visible label ("Keep a
  word for later"), the field and Save on one row at every width (Save is
  the page's one primary), and under them a quiet "Saves to" picker (the
  library's labelled-select shape) and the "Add the sentence where you
  met it" door. The picker overrides the folder on screen until its
  folder is gone, then falls back silently. DOM and tab order stay keep
  → folders → list at every width, so on desktop the rail is visual-first
  only and Save, the page's primary action, keeps the first tab stop.
- **Folders are drawer tabs.** The shared `.chip-row` of links (All, each
  folder with its count, New folder). Below 1024px it sits in the desk's
  single column between the keep panel and the main column: one scrolling
  line with the edge fade on a phone, wrapping from 600px. From 1024px it
  leaves the stack and stands in the desk's left column
  (`--wallet-rail-w`) as a sticky rail — full-width tabs (name and count
  on one row, the name ellipsised), New folder centred as full width,
  no scrolling and no edge fade — while keep, tools and list stay in the
  main column. The current folder is the solid logo-blue reversal, like
  every other current place. Hidden on a brand-new wallet (nothing to
  file yet), shown once a word or a third folder exists; with no nav the
  desk is one column at every width.
- **Tools only when they help.** From two words, at the top of the main
  column: search on its own row, then "Show:" (All words, English, Arabic,
  With a sentence, With a meaning — each with its count), "Sort:"
  (Newest, Oldest, A to Z) and Select. Only from 1200px — where the main
  column beside the rail is wide enough to hold them — do search and the
  pickers share one row. Nothing is sticky. Show and Sort are in-memory
  only, never in the URL, and the browse signature's base is untouched
  (the wallet appends them locally). `/` focuses the search; Esc or the
  clear button empties it at once.
- **The list is ruled, not boxed.** One `<ol>` on the paper, a hairline
  above every word. Each word reads top to bottom: the word (with the
  speaker for English), its English definition when known (no label), the
  where-you-met-it sentence on `--mark-soft` with the word marked (clamped
  to three lines behind "Show full sentence"), and one meta line — the
  folder as a pill button (`--surface-2`) that opens the move sheet, the
  source lead, the saved day. Then the doors, under the word at every
  width: an English word has **Add to words** (tonal, the main door) and
  **Make with AI** (plain); an Arabic word has one door, **Find the
  English** (tonal), because both doors opened From Arabic. Remove is a
  quiet trash icon at the far end. On a phone the doors share the row in
  equal halves; from 1200px they sit at the right end of their own row.
  No index number, no copy button, no "No meaning yet" chip.
- **Select mode on demand.** Select shows a tick before every word, hides
  the per-word doors, and docks the bulk bar (Add to words when Auto-fill
  is on, Make with AI, Move, Remove, Done) at the foot of the list — fixed
  above the dock on a phone. The bar is visible from the first moment of
  select mode, its actions disabled until something is ticked. One Undo per
  action; a bulk action ends select mode.
- **First time.** No dashed empty box: in the main column under the keep
  panel, "Three ways a word lands here" — type it above, keep it while
  reading (Keep in wallet), open a friend's link (Shared) — numbered in
  note-soft discs, with "Read an article" as the way to go and find one.
  An empty folder keeps the app's `.empty` state with "Show all words".
- English is looked up only when Auto-fill is on (and online). Clear sits at
  the end of the list beside "Saved on this device, and inside your
  backup", asks in the confirm sheet, and names its scope in the title.
  It clears the whole folder in view — every word in All, or in the named
  folder, including words the search or Show has hidden for the moment —
  and never words in other folders, never the library and never progress.
### Paths (`#/paths`, `#/paths/<id>`, `#/today`)

- **Browse is a chooser, read-only.** Title, then one pinned stage:
  **Continue** — the active roadmap's day, phase, streak
  and finish, with "Go to today" as the page's one primary and a quiet
  "See your plan" text link — or, with no active roadmap, the
  **recommended** roadmap for the Settings level (C2 gets C1 → C2),
  with its promise and "See the plan". Then "How Paths work" (choose,
  set your daily time, follow Today; three numbered steps on the phase
  node), the filter chips (All, the five level routes, Exams, Work),
  and the rest in two groups, "Level roadmaps" and "Roadmaps for a
  goal" (the stage roadmap never appears twice). With an active
  roadmap the how-it-works card moves below the groups. Choosing
  happens on the detail page, where the plan is already on screen;
  there is no level picker here, because the level already lives in
  Settings. Cards carry the level badge (or a plain badge for
  exams/work), one neutral tag when it applies (Your level, In
  progress, Paused), the promise, where to start ("Start at A2" /
  "Best from B1") with the week count at 45 minutes, a neutral
  **Free** tag and one "See the plan" link. No skill bar on browse
  cards: a bar with no legend is decoration.
- **Detail tells the learner whether it fits and how to follow it.**
  The head is the badge, the title and one quiet fit line that compares
  the roadmap with the Settings level and links the roadmap that fits;
  it never blocks. No promise under the title — "By the end you can"
  already says it in the learner's terms. The sections are: By the end
  you can; How you follow it (open Today, mark
  each task done, close the week on Sunday, move through the phases —
  only what the app really does); the phases with week ranges at the
  selected minutes, their lead skill and "you are here"; where the time
  goes; and Free resources, two columns from 600px, each a link that
  opens in a new tab (`rel="noopener"`) with its use and its host. Links
  come only from the checked `SOURCES` table in `core/paths.js`.
- **Colour contract.** Green is completion only — a done task, a done
  day, a finished phase. **Free, Your level, In progress and Paused are neutral ink on
  `--note-soft`** (`.paths-tag`), never
  green (it is a property of the roadmap, not a reward). No yellow
  anywhere: yellow stays memory, and a roadmap is the app talking. Blue
  is never a tint: solid `--brand-fill`/`--logo-blue` only for the one
  primary action, the selected minutes chip, the current phase node
  and today's week cell; everything else is `--surface`/`--surface-2`/
  `--note-soft` neutrals. The featured card is the pinned stage
  (`--hero-bg`, `--r-hero`, white button on blue) — the one stage spend
  on the page.
- **One primary per state.** Browse: the stage's button (Go to today
  or See the plan; grid links stay quiet text links). Detail: the plan card's single action —
  "Go to today's roadmap", "Start this roadmap" or "Resume this
  roadmap". Today: the current task's Start, and only once all four
  tasks are done does "Finish today" take the primary (the finish
  button is a plain disabled button before that, so two solid blues
  never share the screen). Mark-done is always quiet.
- **Detail layout.** On a phone the plan card sits full-width right
  after the intro — the commitment and its numbers come before the
  long content, and there is deliberately **no sticky bottom bar**:
  a sticky call-to-action would spend a second accent over the whole
  scroll and fight the dock for the thumb zone. From
  1024px the plan becomes the sticky right rail (300px) beside the
  sections, the practice/Home two-column pattern. Phases show their
  week ranges at the *selected* daily minutes, so turning the minutes
  chip re-plans the whole page in one render.
- **Today** opens with three stats (streak, day, week), then the week
  strip and the tasks. The strip is one accessible list: a done day is
  a green check, today is the solid blue circle, a rest day a neutral
  `--note-soft` circle, and every cell speaks its state in sr-only
  text. Tasks are explicit — the learner opens the resource, comes
  back, and taps Mark done; nothing is inferred. Sunday replaces the
  tasks with the check-in card. All counts, streaks and the projected
  finish come from `core/paths.js`; the views draw, they never compute
  a second time.
