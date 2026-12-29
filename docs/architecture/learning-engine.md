# Architecture - Learning engine

Part of [ARCHITECTURE.md](../ARCHITECTURE.md) - start there.

## Home's plan

1. **Recall** what's due. 2. **Learn new words** (cards over `new`), capped at
*New words per day*: words first met today count toward it, so stopping halfway
keeps the rest for today and the plan never overstates what's left.
3. **Practise today's words** with Quiz → Spell → Match (and Speak when it is
turned on in Settings). When an
activity ends it calls `VS.finishStep(scope, mode)`, which marks the step done
for today (`store.markDone("today", mode)`) and returns the next step's link.
The strip also shows *Daily goal* progress: answers plus new words met today against the goal in Settings (hidden when the goal is off).
## A view

```js
VS.views.quiz = {
  start(params)  { /* new session when the route is entered */ },
  render(params) { return html`…`; },          // required
  mount(root)    { /* focus, listeners after render */ },
  leave()        { /* stop timers */ },
  actions: { pick(el) { … } },                  // <button data-action="pick">
  keys(event)    { /* shortcuts */ },
};
```

`VS.app.render()` re-renders the current view after its state changes. It keeps
keyboard focus on the same control, and the screen's entrance plays only once.
## Spaced repetition (core/store.js)

Each word has a **box** 0–6 and a **due** date.

| Event | Effect |
| --- | --- |
| First meeting on a card (`grade(id, g, { meet: true })`, box 0) | box 1 (I know it / Still learning) — not a right or wrong answer, not in accuracy; counts for the daily goal as `today.met` |
| Right answer on a new or due word | box + 1 (Easy in recall: + 2), due = today + wait |
| Right answer on a word not yet due | counted only — cramming doesn't move it |
| Wrong answer / Forgot / Still learning | box 1, due tomorrow |

`grade()` returns an undo token; `VS.store.undo(token)` puts the word and
today's counts back (Undo in cards and recall — a mis-tap on a phone).
Recall suggests the honest grade from what was typed: exact → Got it, one
slip (`VS.isAlmost`, Levenshtein) → Got it without Easy, anything else → Forgot.

Waits per box: 1, 3, 7, 14, 30, 60 days. Box 4+ = **mastered**.
Writing a sentence that passes in **Use it** is a right answer (`grade(id, "good")`).
Tricky = 3+ wrong answers, more wrong than half the right ones, not mastered.
## What the learner writes

Each word can carry the learner's own language: `context` and `source`
(where they met it — From text and Share fill them), and `mine` (sentences
written in **Use it**, newest first, five kept; `store.addSentence`).
Recall's gap questions prefer these over the dictionary example.
`VS.checkSentence(word, text)` (core/practice.js) marks a sentence on the
device: the word in any form (`VS.findIn`), at least four words, not a copy,
and every usage-trap pattern over the whole sentence. When only soft (tense)
traps fire, the learner may "Keep it anyway": the sentence is saved and also
listed in the word's `unsure`, and Recall never uses an `unsure` sentence as
a cue — a mistake shown back as a reminder gets learned.

**Learn new words** (views/cards.js) teaches before it tests: *Meet* shows
each word open on one sheet with a single "Next" (nothing graded), then
*Check* runs the flip cards that feed the schedule. The counter counts words;
a word shown again says "Once more".

The card is one component with three bands (`views/cards.js` +
`views/activities.css`): a meta band (level, type, frequency), a reading body,
and a foot with the next micro-action. Front, back and Meet share the bands;
Meet is left-aligned and never flips. The card caps at 660px so it shares an
edge with the activity header and the answer bar. Sound is one pill (speaker
+ IPA, bare speaker when there is no IPA). Pronunciation and usage notes are
not rendered on any card face — the word page and Speak own them.
