---
version: 1
slug: "app-js-views-recall-js"
primary_target: "app/js/views/recall.js"
related_targets: []
---

# Recall — surface brief

Scope: Recall screen (`#/recall`, `#/quick`), revealed and pre-answer states.
Mode: Operate. Audience: Arabic-speaking learner mid-round, often on phone.
Job: retrieve the word from its cue, grade honestly, move on.
Constraints: VOLISH identity fixed (tokens, type, teacher's marks, desk slab
edges at ≥1200px); grading logic, keyboard (Enter/1/2/H/u) and session
persistence unchanged. Desktop grades move inside the deck (documented
exception in patterns-study); below 1200px the incumbent card + fixed bar
contract stands.

## Direction contract

- **THESIS:** The stage owns the word; the deck owns everything else. Refuses the floating-card-with-stats-around-it default.
- **OWN-WORLD:** Cream paper stage cell, white deck cell, hairline division, blue ink actions, yellow highlighter only on learned letters; letter cells for the answer in the deck.
- **STORY:** Learner reads one cue, retrieves/types, reveals; the word lands large on the stage with its sound, the answer is accounted letter by letter in the deck, the teacher note sits ruled in the deck, grade buttons close the deck.
- **FIRST VIEWPORT:** 1440×900: header full width; below it a split slab — stage (cue, verdict, poster word at --text-word, listen+IPA row, example, similar) left ~62%, deck right (your answer cells, clue ladder, where this word stands, teacher note, grades pinned at deck bottom).
- **FORM:** Split stage and deck, developed (user steer: more organized, calmer, maximal polish on this structure), dealt position 5 leads; seed:709366dbd4500a92.
- **FINISH:** "unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance"
