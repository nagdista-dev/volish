# VOLISH design system — index

The design system has one written home and one visual home; this file is
only the map between them (added by the 2026-12-15 unification so the
system can be found from the repo root).

| Need | Go to |
|---|---|
| What the system is (identity, direction, rules) | [docs/DESIGN.md](docs/DESIGN.md) |
| Where every token/component lives; the gate | [docs/design/design-system.md](docs/design/design-system.md) |
| Token values and type tiers | [docs/design/tokens-and-type.md](docs/design/tokens-and-type.md) |
| Agent rules (identity fixed, design free) | [docs/AGENT-DESIGN.md](docs/AGENT-DESIGN.md) |
| See it: representative specimens consuming the real tokens live | [design-system/style-guide.html](design-system/style-guide.html) |
| How the unification was audited and executed | [design-system/AUDIT.md](design-system/AUDIT.md) · [design-system/LEGACY.md](design-system/LEGACY.md) · [design-system/DECISIONS.md](design-system/DECISIONS.md) |

## The short version

- **One token source:** `app/css/tokens.css` (surfaces, ink, brand, type,
  spacing, radii, shadows, motion, z-index, light + Night + 9 accents).
  Components consume tokens only; `tools/check.py` enforces hex/radius/
  z-index/breakpoints, exact-match literals (leading/tracking/spacing),
  font-size/font-family mapping, pure-literal shadows, motion-token
  durations/easings, `!important` media sanction, ID-selector ban and
  unused tokens — plus WCAG AA contrast for the core pairs, every accent
  in both modes (9 colours × light/Night) and the focus ring on every
  common surface (Round 3 expanded the pair set; see the gate table).
- **One component set:** buttons/chips/cards/badges/level-picker/
  summary/word-rows in `components.css`, overlays (sheets, toasts,
  confirm, settings, reminder) in `overlays.css`, fields + field-select
  in `forms.css`, shell + practice desk in `shell.css`; view CSS holds
  only that view's layout. All interactive components carry
  default/hover/focus-visible/active/disabled(/pressed) states from tokens;
  touch targets ≥44px (`--tap`); one focus ring (`--focus-ring`);
  `prefers-reduced-motion` collapses animation.
- **Change it once:** to retune colour, type or spacing, edit the token in
  `tokens.css` (+ its Night/accent pair), document the row in
  `docs/design/tokens-and-type.md`, then run `python3 tools/build.py`.
  A token nothing uses is deleted, not kept (the gate fails on it).
- **Add a component:** put it in its home file above (never a view file),
  tokens only, all states, ≥44px, one focus ring; add a fixture if you
  add a pattern the gate must recognise; document it in
  `docs/design/design-system.md` in the same change.
- **Add an exception:** only as a tuple in `DESIGN_TOKEN_ALLOWLIST` with a
  written, falsifiable reason beside it — or better, tokenise it
  (precedents: `--z-rain`, `--r-xl`, `--lh-145`).
- **Choose a type role** (typography pass, D-013…D-019): pick by role, never
  by a size you like — display / page-title / title-compact (activity
  screens) / section / card / item / body / secondary / caption / label /
  badge (count discs only) / control. The table lives in
  [design-system/TYPOGRAPHY.md](design-system/TYPOGRAPHY.md) Phase 2 and
  the canonical tiers in `docs/design/tokens-and-type.md`. Headings take
  their level's role (h1 page-title, h2 section, h3 card); label-size text
  goes on a non-heading element. 13px floor (12px numerals in badges only); phone inputs/selects
  at 16px+; `tabular-nums` only on counters/stats/timers/aligning columns
  (enumerated in `tools/check.py`); raw `font-feature-settings` banned —
  the slashed zero is Atkinson's only zero glyph, by design. Verify with
  `python3 tools/type_measure.py --check` (CDP browser gate; needs Chrome
  + network for the seed, ~8 min full run — the static gates in
  `tools/check.py` carry CI).
- **Legacy policy:** delete and rebuild correctly — never override old
  styles. The register of what was removed, and why, is
  [design-system/LEGACY.md](design-system/LEGACY.md); git history is the
  backup. **Do not reintroduce:** hand-synced inline palettes (the build
  splices and the gate verifies), per-view copies of shared components,
  ID selectors for styling, raw values equal to a token, print rules
  outside the `system.css` paper floor + per-surface blocks, or a second
  implementation of anything (pickers, chips, errors, hide-lists).
