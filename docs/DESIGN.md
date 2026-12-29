# Design

<!-- impeccable:design-map -->
Map: design/patterns-screens.md
Map: design/design-system.md
Map: design/tokens-and-type.md
Map: design/system.md
Map: design/teacher-marks.md
Map: design/home-and-layout.md
Map: design/first-run-and-about.md
Map: design/patterns-study.md
Map: design/wallet-page.md
Map: design/shadow-page.md
Full: .impeccable/design-full.md (read a section when you need its detail)

## Colors (normative summary; values in tokens.css)

Light: `--paper #f5f4ef`, `--surface #ffffff`, `--surface-2/3 #ece9e0`,
`--ink #141b2d`, `--ink-2 #465066`, `--ink-3 #56617a`, `--line #ddd8cc`.
One temperature per theme (2026-12-29): grounds are warm paper; the blue
ink and action blue carry the cool.
Action blue `--brand/--brand-fill #2b48d6` (solid field, line, or text —
never a tint), rationed by area: at most two saturated blocks per viewport
(current nav + the one primary action; meters use `--ink-2`); pinned logo
`--logo-blue #2b48d6`, `--logo-yellow #ffe066`.
Highlighter `--mark #ffe066` means memory only; `--good #0f744f` /
`--bad #b3302f` mean right/wrong only. Night is the lamplit desk
(`--paper #171512` → `--surface-3 #2e2b25`, ink `#e6e3dc`); nine accents
(teal…graphite) recolor actions only, all AA-gated. Full rules:
[design/tokens-and-type.md](design/tokens-and-type.md).

## Typography (normative summary)

One Latin voice: Atkinson Hyperlegible Next (`--font-body`/`--font-word`)
for all UI and words; Bricolage Grotesque (`--font-brand`) for the
wordmark only; IBM Plex Sans Arabic (`--font-arabic`, ×1.12) for Arabic;
Noto Serif (`--font-ipa`) for IPA/examples; Fraunces Bold for the
exported card image's headword only (canvas exception, 2026-12-19).
Scale `--text-2xs`…`--text-3xl`
plus `--text-word` (one size on every study face); no text below 13px
(12px numerals in badges only); no negative letter-spacing. Tiers and
leading tokens: [design/tokens-and-type.md](design/tokens-and-type.md).

## Components (normative summary)

Buttons/chips/cards/badges/progress in `components.css`; sheets, toasts,
confirm and settings in `overlays.css`; fields in `forms.css`; shell/nav
in `shell.css`; word bits in `word-bits.css`; AI pieces in `ai-bits.css`;
profile sheet in `profile-sheet.css`; floors in `system.css`; screens
combine these by default; a component whose shape is the defect is
rebuilt in its home file (tokens only), never forked screen-locally.
Homes, variants and the gate:
[design/design-system.md](design/design-system.md).
