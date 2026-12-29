# Design - The teacher's marks

Part of [DESIGN.md](../DESIGN.md) - start there.

## The teacher's marks

The app speaks like a teacher who has marked thousands of Arab learners'
notebooks — never like a machine. Its marks are always the same, so a
learner learns to read them:

| Mark | Means | Where |
| --- | --- | --- |
| AVOID struck through, then SAY in ink — red/green labels on the word page; the struck line plus a ticked fix everywhere else (card back, Recall, Quiz, Use it) | "Arab learners say this → say this" (a usage trap) | word page (AVOID/SAY rows); the other faces per the red-pen rule below |
| Soft yellow block with a bulb | *your* memory: where you met the word, a note from the teacher | word details, card back, your week |
| ○●○○ | word stress — the big dot is the stressed syllable | next to every IPA with two or more syllables |
| "Top 3,000" | how common the word is — a quiet label, no meter | word list, word details, card front |
| Highlighter on a word in a paragraph | "I'm keeping this one" | From text |
| Arabic on a small soft chip inside English | the learner's own quoted or typed Arabic word, isolated so it reads right in both directions | the learner's own text (notes, sentences) |

Red and green still mean only wrong and right: a trap's mistake is wrong,
its fix is right.

**The red pen (V4.1)** is one rule for every mistake on every screen: the
learner's words stay in their own ink (`--ink-2`) and the teacher strikes
them through in `--bad` at 2px (`.pen-wrong`). The fix beside it is ink with
a green tick — except on the word page, where the pair reads AVOID → SAY
(red/green labels, no tick or cross icons). Recall, Spell, Use it, the traps
and a kept sentence all use it. On a graded revealed face the trap is a
ruled margin line, never a box nested inside the sheet (Quiz feedback,
Recall's revealed answer); its why-line stays tappable after the answer
but is clean at rest, with no underline field. The stress dots sit beside
the IPA they belong to, in the same row — never orphaned on a line of
their own.

**A mistake is a margin note, not a red page:** the feedback card stays
neutral with one red edge and a red title; only the chosen wrong option is
red. In Spell the right spelling is never red — the letters the learner had
stay in ink and the ones to learn wear the highlighter.

**The ruler (V4.2, `VS.ui.ruler`)** is where a word stands on the six spaced
days 1·3·7·14·30·60 — the same days the schedule uses. Reached days wear
`--mark-soft`, the current one `--mark`. Word page, end of Recall (compact,
no numbers) and Progress ("Your words on the ruler").

**The teacher's line (V4.3)** ends Recall: the word that came back after the
longest real gap (from the day it was last seen, late days included), said only for a due word remembered now after 3+ days.

**The maker's credit (V4.6, `VS.credit`)** — "Made by Nagdista" — lives in
exactly four places: the setup footer, Settings → Help & about, the
about.html footer and the printed page / every PDF page. It is ink, never
brand, opens in a new tab, and its link carries only utm source tags. Never
in an activity, never a popup.
