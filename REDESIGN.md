# Redesign tracker — The Catalog Desk (2026-12-31)

Chosen direction: **A — The Catalog Card** (warm paper, deep teal accent,
Source Serif 4 / Source Sans 3 / Noto Naskh Arabic, bundled locally).
Mockups: `mockups/home-directions/` (Home/Recall/Library × light/dark).
Old design docs removed with this change: `docs/AGENT-DESIGN.md`,
`DESIGN_SYSTEM.md`, `design-system/`, `docs/design/`, generated design
mirrors under `docs/.impeccable/` and `.impeccable/surfaces/`.

Groups (one commit each, build green + screenshots per group):

- [x] G1 Foundations + Home — tokens/fonts/favicon, new `docs/DESIGN.md`,
      Home rebuilt as catalog card. Screenshots: Home at
      360/768/1024/1440/1920, light/night, EN/AR spot checks
      (`tools/.screenshots/home-a-*.png`).
- [x] G2 Study — study card frame, Recall/Quiz/Spell/Match/Use it/Speak/
      Cards/Pairs shared desk. Screenshots: `recall-a-*.png`.
- [x] G3 Words — Library, word page, lookup, Add, Pocket, Shelves, Pairs
      (serif entries, underline tabs; rest inherits tokens/components).
      Screenshots: `library-a-*.png`, `word-a-*.png`.
- [x] G4 Explore — Articles, VoTube, Courses, Shadowing. Reskinned by the
      G1 tokens/shared components (hero bands are quiet paper sheets now);
      verified by screenshot (Articles).
- [x] G5 Plan & settings — Paths, Today, To-do, Progress, Notes, Share,
      Backup, Settings, You, start/write/print/misc screens. Same token
      reskin; verified by screenshot (Paths, Settings).

Kept untouched throughout: features, logic, IndexedDB schema, routes,
shortcuts, offline support, themes/accent/text-size settings, the rail
and the floating phone dock (geometry, badges, active states).
