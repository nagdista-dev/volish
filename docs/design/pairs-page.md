# Design - Words you mix up (Pairs)

Part of [DESIGN.md](../DESIGN.md) - start there. Written when the page
was rebuilt (screen rebuild 10, 2026-12-13); the data, prompt and
parser contracts are unchanged (`core/store-pairs.js`,
`core/pair-parse.js`, [architecture/sharing-and-ai.md](../architecture/sharing-and-ai.md)).

### How a learner finds it

Before the rebuild the only door was the Practice page's Focus row.
Now the page has a place of its own in the margin and a door from
every word:

- **Rail** (from 1024px): "Words you mix up" (`swap` icon) is the third
  row of the Your words group, under Library and Pocket. It carries
  `aria-current` on `#/pairs`, `#/pairs/new` and `#/pairs/<id>`, and
  the rail's profile card stands down there (as on Settings), so only
  one thing is filled. No count: the group stays calm.
- **You page** (every width, the dock's way in): a Your words group,
  first on the page, with the one "Words you mix up" row. The dock's
  You stop stays current on every pairs page.
- **Word page**: More actions holds "Compare with a word you mix up"
  (opens `#/pairs/new?one=<word>`, the keyboard waiting on the second
  word) or, when a saved pair already holds the word, "Compare with
  "<other word>"" (opens that pair).
- **Practice page**: the Focus on row stays as it was.
- **The list** has a find field from six pairs; a find with no match
  says so and offers to compare that word (`#/pairs/new?one=…`).

### The list (`#/pairs`)

- The shared page head: "Words you mix up" and the one primary "Compare
  two words" on the far side (full width on a phone). No count or
  explainer line — every saved pair is on the page, and the empty state
  carries the three beats.
- Each saved pair is one card (a discrete item): the two words with
  their A / B tags and a small "vs", the difference cut at a word
  boundary, and the saved day with an arrow. Long words (over nine
  letters) stack instead of being cut. One column on a phone, two from
  600px, three from 1200px.
- The find field (from six pairs) filters the cards in place without a
  re-render, so the caret and keyboard stay; the query is kept while
  the learner moves between pairs.
- **Ready-made classics**: under the saved pairs (and under the empty
  state), the bundled pairs in `app/data/pair-suggestions.js` (read
  through `core/pair-suggestions.js`) the learner has not saved yet,
  as shared cards carrying their one-line difference. Tapping one
  opens `#/pairs/new?one=…&two=…&ready=<slug>` with the bundled answer
  already in the paste box — the page explains itself by example. The
  section hides when all eight are saved; the find field does not
  filter it.
- **Empty**: on the page's paper under a hairline, never in a dashed
  box: the two index slips (affect / effect, one highlighter mark)
  beside "No pairs yet", the three beats (Write the two words → Ask an
  AI → Keep the answer) as numbered steps, and the one primary. From
  1024px the art and the steps sit side by side.

### One pair (`#/pairs/<id>`)

- Back to the list, then the page head: the two words set large in the
  word face (`--text-3xl`, the only place they are this size) with
  their tags and "vs" inline, the saved/updated day, and the actions
  on the line under them: tonal "Ask again with AI", quiet Copy and
  Edit. On a phone Ask again spans the row and Copy / Edit share the
  next; two long words stack.
- The reading column, top to bottom: **The difference** (the lead, at
  `--text-xl`), the memory hook on the highlighter, the two words'
  **uses** (one card each: tag, "When to use "X"", hear button, the
  when-line, the italic example with the word marked, and "Open X in
  your words" when it is in the library; side by side from 600px),
  **The trap** in the note tint (the page's only green and red, for
  the wrong / right sentences), the pasted answer as a closed
  appendix, and a foot with "On this device. It travels in your
  backup." and "Remove pair" (danger-quiet, with Undo in the toast).
- **Your other pairs**: the five newest other pairs as links, "See all"
  when there are more, and a tonal "Compare two words". Below 1200px a
  list card after the reading; from 1200px a sticky 300px right rail
  (`--pairs-rail-w`) beside it.
- The reading measure is `--activity-wide` (860px) below 1200px, left
  on the page frame, never a centred inset column.

### Compare two words (`#/pairs/new`)

- Back, then the page head ("Compare two words"). The form is three
  numbered sections on the page (no card), each under a
  hairline: **The two words** (A and B fields with the swap between;
  they stack under 600px and the swap turns), **Ask an AI** (level
  chip, the shared AI hand-off, "See the prompt"), **Paste its
  answer** (the paste box, the neutral receipt of recognised sections,
  Save with its live label and hint, Cancel). From 600px each section's
  content hangs under its heading beside the number; on a phone it
  runs the full width.
- From 1200px a sticky **What you keep** rail lists what the saved page
  will hold (difference, when to use each, an example each, the trap,
  a memory hook) and that nothing is sent from the page. Below 1200px
  it is not shown; the step lines already say it.
- Behaviour is unchanged: the draft survives Back and reloads for a
  week, nothing is saved until Save, and the same two words in either
  order update one pair.
- **Classic pairs chips** under the two word fields: one shared
  `.chip` button per bundled pair. Pressing one fills both words and
  the ready-made answer (the parser's nine labels, rebuilt by
  `VS.pairSuggestions.answerFor`) in place — receipt, Save state and
  draft update together, focus stays on the chip, and `aria-pressed`
  tracks whether the form still holds exactly that pair. The
  `?ready=<slug>` link from the list lands on the same filled form,
  with the explicit tap winning over an older draft.

### Both themes

The page uses tokens only (paper, surface, ink, line, brand, note,
mark, good / bad), so Night follows the lamplit desk with no rules of
its own beyond the empty art's seam tag.
