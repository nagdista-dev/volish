# Roadmap - Queued feature pages

Part of [ROADMAP.md](../ROADMAP.md) - start there.

## Last - new features

Only after the screens are solid and the tracks above are under way:
the R1-R2 proposals in [roadmap/proposals.md](proposals.md) (each
still needs its Decision-needed items resolved in
[DECISIONS.md](../DECISIONS.md) first) and any new features the founder
proposes. Nothing unshipped here is promised.

**Status 2026-12-29: partly shipped.** Notes pages, the Mixed Words redo
(Pairs) and the Paths base below shipped in the forms noted per item;
the Resources page, the lookup popup, the SVG artwork and the dock
reorder remain queued/undecided.

Queued by the founder on 2026-12-13, after the gates:

- **Notes pages.** A dedicated professional notes space: write a note
  while studying with a title, colour and formatting controls, edit and
  organize it, then browse and search all notes from a notes listing
  page. This supersedes the R2 idea of a mere notes index inside the
  Library; per-word notes stay as they are. Still to decide: formatting
  scope, navigation placement, and storage shape (on-device, local-first).
  **Status 2026-12-29: shipped 2026-12-15** (DECISIONS) — paper Notes at
  `#/notes` with title, sanitized formatting subset, shelf search/organize;
  contract in [design/notes-page.md](../design/notes-page.md).
- **Mixed Words page, redone professionally.** Pulled forward into
  Gate 1: discoverability fix plus professional redesign, item 10 in
  [screen-rebuilds.md](screen-rebuilds.md). **Status 2026-12-29: shipped**
  — [design/pairs-page.md](../design/pairs-page.md) is the live contract
  (built 2026-12-13, in review then; superseded wording removed).
- **Paths completion.** Finish everything still missing from Paths,
  course and resource links included, and present browsing and following
  a path professionally for every level, so a learner can pick a path
  and walk it to raise their level. The shipped catalog and Today flow
  are the base this builds on. **Status 2026-12-13:** browse and detail
  redesigned (how-it-works steps, continue card, level and goal groups,
  fit note, honest follow-it steps) and every resource linked to a
  checked free source; Today opens the real links. Still missing: a
  phase checkpoint task and an on-device screenshot pass.
  **Status 2026-12-29:** the shipped base above stands (contract:
  [design/patterns-add-wallet-paths.md](../design/patterns-add-wallet-paths.md));
  only the two still-missing items remain queued.
- **Resources page.** A curated source library for Arab learners:
  websites, YouTube channels, podcasts and more, categorized by type,
  need and level, with many verified sources to choose from. Still to
  decide: who curates and adds sources, and how links are checked (for
  Paths only, settled 2026-12-13 in [DECISIONS.md](../DECISIONS.md)).
- **Word lookup popup.** Tapping a word while reading opens a
  professional translation popup in place — a bottom sheet on phones, an
  anchored popover on desktop — instead of navigating to a separate
  lookup page: hear the word first, Arabic meaning primary, English
  definition secondary, keep it in the pocket, and the reading place
  untouched. This changes the lookup from a page to a popup, so it needs
  a D-019 amendment (the popup becomes the second sanctioned home) and
  the matching `tools/check.py` gate update before it ships.
  **Status 2026-12-29: not shipped as a popup** — the shipped form is the
  lookup page ([design/patterns-word.md](../design/patterns-word.md));
  any popup would now need a further D-019 home (four exist).
- **App-identity SVG artwork.** Authored SVG illustrations in VOLISH's own
  Arab identity — paper, books, the school desk and everyday Arab life in
  full — for empty states, section moments and article visuals, lifting
  the visual finish. Crisp token-coloured line work only: no stock
  imagery, no generic clip-art, no cliché motifs, and every image passes
  the Arab-identity test in [AGENT-DESIGN.md](../AGENT-DESIGN.md).
- **Mobile bottom navigation, reordered.** Rearrange the phone dock
  around what the learner needs most, so anyone landing in the app can
  reach every place easily and obviously, at the world-class mobile UX
  bar above. The one-list navigation contract (rail, dock and You page
  from `VS.NAV`, one `aria-current`) stays intact unless the reorder
  decision changes the stops on purpose; the final order is still to
  decide.
