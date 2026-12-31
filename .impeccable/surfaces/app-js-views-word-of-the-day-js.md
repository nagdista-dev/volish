---
version: 1
slug: "app-js-views-word-of-the-day-js"
primary_target: "app/js/views/word-of-the-day.js"
related_targets: []
---

# Word of the day — surface brief

Scope: standalone page `#/word-of-the-day` (moved off Home; Home keeps a slim door row).
Mode: Read. Audience: learner opening today's word. Job: understand the word, hear it, add it to words or pocket.
Constraints: identity fixed; definition/example/IPA/source from the existing WOTD feed and cache unchanged; English-only card; add/keep flows unchanged.

## Direction contract

- **THESIS:** One narrow entry column centred on an open page — the word, its meaning, and air. Refuses the boxed card on Home and the dashboard around it.
- **OWN-WORLD:** Warm paper page ground, hairline rules, blue-ink actions, yellow reserved for the word in its example; no card container, no shadow.
- **STORY:** Learner lands from the Home door or direct link, reads the date, meets today's word at poster size with its sound, reads definition and example, then adds it or keeps it in pocket.
- **FIRST VIEWPORT:** 1440×900: app rail left; page column max 680 centred — crumb row (Back · date), word row (word + listen), meta (pos · IPA), rule, Definition, Example, action row (primary Add + tonal Keep), source line, quiet foot row.
- **FORM:** Dictionary, minimal (user-picked after steer to develop the dictionary page to maximum professional finish), dealt position 7 in reroll; seed:1356317d4e5de540.
- **FINISH:** "unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance"
