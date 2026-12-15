# Design - The design system map

Part of [DESIGN.md](../DESIGN.md) - start there. This file is the single map:
where every token, component and rule lives, how to change the system, and
exactly what the gate (`tools/check.py` → `check_design_tokens` +
`check_a11y_floors`, fixture tests in `tools/tests/test_design_tokens.py`)
enforces per surface. Values live in `app/css/tokens.css`; this file names
them, it does not restate them.

## Tokens (`app/css/tokens.css`, top to bottom)

| Section in tokens.css | Holds |
| --- | --- |
| Surfaces | `--paper`, `--surface`/`-2`/`-3`, `--paper-card`, `--scrim`, `--scrim-menu`, `--line`/`-line-strong` |
| Text | `--ink`, `--ink-2`, `--ink-3` |
| Brand | `--brand`, `--brand-hover`, `--brand-soft`, `--brand-fill`/`-hover`, `--on-brand`, `--caret`, `--focus-ring`, `--chart-brand` |
| Logo primitives | `--logo-blue`/`--logo-yellow`/`--logo-white`, `--logo-track` (pinned; never accent/theme-overridden) |
| The stage | `--hero-bg`, `--hero-ink`/`-2`, `--hero-line`, `--hero-track`, `--hero-focus`, `--hero-btn-bg`/`-ink` (pinned stage, both themes) |
| Highlighter + notes | `--mark`, `--mark-soft`, `--mark-band`/`--on-mark-band`, `--on-mark`(`-soft`), `--note`/`-soft`/`-line`/`-ink`, `--note-leading`, `--surface-hover`, `--hairline`, `--shadow-rgb` |
| Feedback | `--good`, `--good-soft`, `--bad`, `--bad-soft`, `--on-bad` |
| CEFR badges | `--lvl-a`/`-b`/`-c` (badges pair them with `--surface`, never softs), `--lvl-a-soft` |
| Type stacks | `--font-word`/`--font-body`, `--font-brand`, `--font-arabic`, `--font-ipa`, `--font-mono`, `--arabic-scale` |
| Type scale + leading | `--text-2xs`…`--text-3xl`, `--text-display`, `--text-title`, `--text-word`, `--lh-tight`/`-compact`/`-normal`/`-relaxed`/`-word`/`-none`/`-display`/`-arabic`/`-guide`/`-145`/`-155`, `--track-word`/`-head`/`-caps`, `--text-brand` (wordmark 18px), `--text-badge` |
| Spacing | `--s-1`…`--s-8`, half-steps `--s-05`/`-15`/`-25`/`-45`, `--gutter`, `--gap-icon` |
| Icons | `--icon-xs` (14px) … `--icon-xl` (32px) |
| Radii | `--r-xs` 2 · `--r-sm` 6 · `--r-md` 8 · `--r-lg` 12 · `--r-hero` 20 (stage panels only) · `--r-1`/`-3`/`-5` micro radii (studio/print/share outlines) · `--r-xl` 16 (website closing card) · `--r-pill` (true circles only) |
| Shadows + rings | `--shadow-1`, `--shadow-2`, `--shadow-tray`, `--shadow-mic`, `--shadow-nav-current`, `--ring-good`, `--ring-bad`, `--ring-brand`, `--ring-inset-brand`/`-logo`/`-sw` |
| Motion | `--ease`, `--ease-spring`, `--ease-out`, `--ease-linear`, `--fast`, `--base`, `--slow`, `--draw`, the `--boot-*` beat sheet |
| Layout widths | `--content-max`, `--site-max` (website measure), `--activity-max`, `--activity-wide`, `--card-max`, `--card-pad`, `--narrow-max`, `--start-panel-max`, `--word-dialog-max`, `--word-page-max`, `--word-pad`, `--word-ar-w`, `--print-max`, `--form-narrow`, `--sheet-narrow`, `--sheet-gutter`, `--state-max`, `--row-lg`/`--box-36`/`--dot`/`--field-lg`/`--qr-max`/`--reset-step` (Round 2 geometry), rail widths (`--rail-*`, `--home-rail-w`, `--home-side-w`, `--print-side-w`, `--votube-rail-w`, `--practice-rail-w`, `--pairs-rail-w`, `--share-rail-w`, `--wallet-rail-w`), `--btn-lg-h` |
| Third-party palettes | `--provider-openai`/`-soft`, `--provider-claude`/`-soft` (AI tiles); `--channel-whatsapp`/`-telegram`/`-x`/`-facebook`/`-linkedin` + `--channel-linkedin-night` (share tiles) |
| Card studio | `--studio-bg`/`-bg-top`/`-bg-mid`, `--studio-ink`/`-2`, `--studio-muted`, `--studio-muted-2`, `--studio-chip-ink`, `--studio-mark`, `--studio-mark-soft`, `--studio-tile`, `--studio-paper`, `--studio-working`/`-ready`/`-error`, the `--studio-paper-*`/`-desk-*`/`-book-*`/`-marker-ink`/`-veil-off`/`-ink-blue` completions, `--studio-mark-soft`, `--studio-muted-2`, `--studio-tile` (fixed in both themes) |
| Print | `--print-ink`, `--print-mid`/`-mid-soft`, `--print-soft`, `--print-line`/`-line-strong`, `--print-faint`/`-fainter`/`-track`/`-hairline`/`-gold-ink`/`-box` (in the `.print-doc` block; paper is always light) |
| Margin + dock | `--nav-row`, `--nav-card-edge`, `--dock-h`, `--dock-clear`, `--switch-off` |
| Floors + layers | `--tap` (44px), `--disabled-opacity`, `--z-base` 1 · `--z-sticky` 10 · `--z-scrim` 15 · `--z-bar` 20 · `--z-float` 30 · `--z-sheet` 40 · `--z-toast` 50 · `--z-dialog` 60 · `--z-rain` 70 (celebration rain) |
| Swatches + thumbnails | `--sw-*` (accent picker dots), `--thumb-light`/`-night`/`-night-line` |
| Accents | `:root[data-accent=…]` blocks (8 alternates to the ink-blue default) |
| Night | `:root[data-theme="night"]` block + per-accent night blocks (lamplit desk; DESIGN.md → Direction) |

Width tokens retune at the canonical breakpoints inside tokens.css itself
(dock height from 600px, rail offset and rail widths from 1024px, `--word-pad`
below 600px). The canonical breakpoints are 374 / 599 / 600 / 1023 / 1024 /
1199 / 1200 query widths (bands in [system.md](system.md) → Breakpoints).

## Component homes (load order)

`tools/build.py` STYLES: fonts → tokens → base → shell → components →
overlays → forms → word-bits → ai-bits → profile-sheet → views → word-card →
motion → celebrate → system. The lazy four (print, word-image studio, share,
pairs) load on demand with their screens.

| File | Owns |
| --- | --- |
| `base.css` | element defaults (body, headings, links, focus reset) |
| `shell.css` | layout containers, the practice-desk slab, nav rail + dock, `.brand` lockup, `.icon` sizes (`--icon-*`) |
| `components.css` | buttons, `.card`/`.study-surface`, `.chip`, `.badge`, switches, level picker (card+rail), summary/feedback, word rows, `.tag`, `.step-n`, small parts |
| `overlays.css` | sheets (incl. the study-reminder sheet), scrims, toasts, confirm, the settings page, sound traps, entrance |
| `forms.css` | fields, `.field-select`, checkboxes, touch sizing, tap-words; the selection bar (`.sel-bar`, the one `--z-sheet` use) |
| `word-bits.css` | usage traps, memory marks, stress, frequency labels (the sound-trap base `.traps` lives in overlays.css) |
| `ai-bits.css` | Fill-it-in-with-AI pieces (provider tiles read `--provider-*`), `.me-chip` level chip |
| `profile-sheet.css` | Your level & Arabic sheet: tabs, dialect list/search/regions, level bands + description (the rail itself is in components.css) |
| `system.css` | the floors: 44px targets, the one focus ring, reduced-motion + forced-colors blocks, the shared paper/print floor |
| `word-card.css` | the word page (#/word): reading column, edit form, chapter/rail |
| `motion.css` / `celebrate.css` | shared keyframes/transitions; the celebration rain overlay |
| `views/*.css` (incl. `lookup.css`, `today.css`) | that view's own layout only — never a shared component (the settings page in overlays.css is the one sanctioned exception) |

## The website surface

About + guides are static pages that load `fonts.css`, `tokens.css` and
`components.css` from the app, then their own CSS from `website/css/`:
`site.css` (header, the one `.brand` lockup, breadcrumbs), `about.css` or
`guide.css` (page), `footer.css`. Because `components.css` loads there, the
website pill is `.site-pill` (guide.css) so it never collides with the app's
`.pill`. The wordmark mark is the pinned logo (`.brand-mark`, `--logo-*`
primitives) — the site follows the learner's theme/accent via the same
`volish-theme`/`volish-accent` head script as the app.

## Variants

- **Buttons** (components.css): `.btn` base; `.btn-primary` (the one main
  action), `.btn-tonal` (secondary, brand outline), `.btn-quiet` (small
  in-content actions), `.btn-danger` / `.btn-danger-quiet` (loss),
  `.btn-good` / `.btn-bad` (answer buttons — Know/Again, not a fifth kind),
  `.btn-lg` (52px), `.btn-block` (full width); `.icon-btn` is the icon button
  (`--tap` square, always `aria-label`). See [system.md](system.md) → Buttons.
- **`.chip`** (components.css): filter/toggle chips; pressed = pinned logo
  blue with white ink (`--logo-blue`/`--logo-white`), never the accent.
- **`.card` vs `.study-surface`**: `.card` is the generic surface (paper
  white, `--line`, `--shadow-1`). `.study-surface` is the one study face —
  every screen a learner reads a word on wears it (cream `--paper-card`,
  `--line-strong` edge) and never `.card`.

## How to…

- **Change the primary colour.** Edit `--brand`/`--brand-hover`/`--brand-soft`
  in tokens.css `:root`, then the matching pairs in the Night block and the
  per-accent blocks (`--brand-fill` follows `--brand` in light; night defines
  its own fill + tint). `--logo-blue` never changes with the accent — it is
  the favicon, not the action colour. Contrast pairs are gated (below), so a
  new blue must hold 4.5:1 as `--on-brand` on `--brand-fill` in both themes.
- **Change a font.** Edit the stacks in tokens.css → Type stacks
  (`--font-word`/`--font-body` for UI, `--font-brand` for the wordmark only,
  `--font-arabic`, `--font-ipa`, `--font-mono`). Ship the files via
  `tools/vendor.py`; `tools/check.py` verifies coverage.
- **Change the spacing scale.** Edit `--s-1`…`--s-8` and the half-steps in
  tokens.css → Spacing (4px grid; 1px/3px stay literal hairlines). Screens
  consume the tokens, so the scale change lands everywhere at once.
- **Add a token.** Name it by purpose (`--paper-card`, not `--cream`), define
  it in its section of tokens.css (Night override beside it when it themes),
  then use `var(--…)`. Document it in [tokens-and-type.md](tokens-and-type.md)
  in the same change. A token nothing uses is deleted, not kept.
- **Add a component.** It goes to its home file above (a component another
  screen uses is never defined in a view stylesheet). Tokens only, all
  states (hover/focus-visible/disabled), ≥44px (`--tap`), keyboard focus
  through the shared `--focus-ring`, then `python3 tools/build.py` +
  `python3 tools/screenshots.py` and a row in the owning doc.

## The gate (enforced vs warn)

`tools/check.py` runs `check_design_tokens` + `check_a11y_floors` on every
build; `tools/tests/test_design_tokens.py` drives both directions on
fixtures. Findings print as `rel:line: design-token KIND — detail`.

| Surface | Files | Enforced (build fails) | Warn-only ratchet |
| --- | --- | --- | --- |
| app-core | build.py STYLES minus tokens.css minus the lazy four | hex (mask `#000` excepted), radius literals + `var(--r-*)` must be defined in tokens.css, z-index `var(--z-*)` defined in tokens.css (`calc(+≤2)` allowed), canonical breakpoints, negative letter-spacing, **exact-match literals**: a raw line-height/letter-spacing/spacing value equal to a `--lh-*`/`--track-*`/`--s-*` token must use the token (2026-12-15), **font-size** must be a defined `--text-*` token or a documented pattern/tuple, **font-family** must be a defined `--font-*` token, **pure-literal box-shadow** fails, **raw durations equal to motion tokens and raw easings** fail outside boot scope, **`!important`** only under reduced-motion/forced-colors/print or a reasoned tuple, **ID selectors** banned (prelude scan), **unused tokens** anywhere in tokens.css fail (`check_unused_tokens`) | `outline:none/0` inventory (delegated rings are sanctioned); box-shadow composites (26 decls) + non-token durations (22 decls) warn-ratchets |
| website | `website/css/{site,about,guide,footer}.css` (loads app fonts/tokens/components) | same as app-core, plus widths 700 + 860 allowed | — |
| lazy | print, word-image, share, pairs view CSS | z-index, breakpoints, letter-spacing, exact-match literals, font-size/font-family patterns, ID selectors, `!important` media rule (since Round 2) | hex + radius literals (zero); pure-literal box-shadow (4, studio canvas shadows); composites + durations counted per file |

Warn baselines at unification (2026-12-15; the ratchet only shrinks):
**zero across all four lazy files** — the print/studio/share palettes moved
into `--print-*`/`--studio-*`/`--qr-bg` tokens and the micro radii into
`--r-1`/`-3`/`-5` at identical values (was print 9+2, word-image 23+6,
share 1+1). New literals there still warn, so the count stays visible in
every check run. The only raw hexes left outside tokens.css sit inside
gate-blanked `@media print` blocks (6 occurrences: the system.css paper
floor body + articles reading rules — paper colours by design).

**Allowlisted exceptions** (each entry in `tools/check.py` carries its
written reason; the confetti z-index and `.final` radius wart entries were
tokenised away in Round 2 `--z-rain`/`--r-xl`): the about-page `.mini-*`
mock specimen sizes; the profile-search and print 16px iOS/print floors;
Learn's word-fit clamp; the articles reader `--read-face` alias; four
`!important` tuples (warm-boot lockup ×2 in motion.css, pointer-modality
outline suppression in system.css, pdf-render hide in print.css); `#000`
inside mask-image declarations (scroll fades).

**A11y floors** (`check_a11y_floors`, enforcing): `--tap` ≥ 44px;
system.css carries a `:focus-visible` rule in `var(--focus-ring)`, a
`prefers-reduced-motion` block and a `forced-colors` block; contrast pairs
resolve from tokens.css and must hold — text 4.5:1 (`--ink`/`-2`/`-3` on
`--surface` and `--paper`, `--on-brand` on `--brand-fill`, `--good` on
`--good-soft`, `--bad` on `--bad-soft`, `--on-mark` on `--mark`,
`--note-ink` on `--note-soft`, `--on-bad` on `--bad`; night ink on night
surfaces) and 3:1 for `--focus-ring` on `--paper`/`--surface`/`--surface-2`/`--brand-soft`
(worst 3.26:1 after the Round 3 80% mix tune; the 72% mix left soft grounds at 2.79–2.99:1 for teal/rose/amber), and since 2026-12-15 the
same brand pairs for **all sixteen accent blocks** (light + night:
`--on-brand`/`--brand-fill`, `--brand`/`--surface`, `--brand`/`--brand-soft`;
worst 4.72:1 on that original set; Round 3 expanded the pairs (brand-hover
grounds, ink on `--brand-soft`, focus ring on every soft ground, chart/
switch non-text) — worst text 4.69:1 and worst focus 3.26:1 over the
expanded set, floors 4.5:1/3:1). Deliberately not gated (Round 3 matrix):
`--mark`/`--line-strong` on `--surface` (decorative grounds; the text on
them is gated), night `--brand-fill` fills on surfaces (always labelled;
`--chart-brand` is the gated data fill), `--focus-ring` on `--brand-fill`
(ring drawn outside the fill). Unresolvable values skip with a warning,
never silently.
Font-size, font-family and pure-literal shadows are gated by value
(Round 2): a raw size/stack/shadow must map to a token or a documented
pattern (Arabic-scale calcs, iOS floors, em tiers, hero clamps, boot
cqmin in shell.css only); composite shadows (token + bespoke geometry)
warn-ratchet at 26 decls. Leading, tracking and spacing are gated by the
exact-match rule (a literal equal to a token must use it; off-scale
values and hairlines stay literal by documented decision). `check_system_pages` verifies every inline token block in
404/offline (both mechanisms, plus the print block's presence) and the
first-paint theme colours in page/about/404/offline.

**Named variants (re-challenged Round 3, kept with reasons):** `.lib-tabs`
is the white-selected variant of the seg family (04 `views/library.css`:
embedded counts, fit-content width, wraps ≤599px where `.seg` scrolls —
a `.seg` modifier would need ~80% of its rules); the choice-card forks
`.layout-opt`/`.ai2-choice`/`.studio-choice` keep pale pressed fills as
in-code documented exceptions (composing `.choice` nets ~0 declarations);
floating cards are exactly `.update-bar`, `.install-nudge`, `.break-card`
(the `--z-float` trio in `overlays.css` — three attentional levels, no
shared base); feedback variants are `.feedback` (boxed verdict),
`.feedback-quiz` (margin-note variant composing the base), `.form-error`
(one line) and the `--note-*` advice boxes `.kb-warn`/`.spell-check`/
`.word-check`/`.dup-note` — different jobs, composed where they share one.

**Named variants (re-challenged Round 3, kept with reasons):** `.lib-tabs`
is the white-selected variant of the seg family (selected = surface +
shadow-1, embedded counts, fit-content width, wraps at ≤599px where
`.seg` scrolls — white reserves blue for "a pick in a row");
choice-card forks `.layout-opt`/`.ai2-choice`/`.studio-choice` keep
their pale pressed fills (documented in-code exceptions; composing the
`.choice` base would net ~0 declarations); floating cards are exactly
`.update-bar`, `.install-nudge`, `.break-card` (the `--z-float` trio in
overlays.css — three attentional levels, no shared base); feedback
variants are `.feedback` (boxed verdict), `.feedback-quiz` (margin-note
variant composing the base), `.form-error` (one line) and the `--note-*`
advice boxes `.kb-warn`/`.spell-check`/`.word-check`/`.dup-note`.

**Named variants (re-challenged Round 3, kept with reasons):** `.lib-tabs`
is the white-selected variant of the seg family (`views/library.css`:
embedded counts, fit-content width, wraps ≤599px where `.seg` scrolls — a
`.seg` modifier would need ~80% of its rules); the choice-card forks
`.layout-opt`/`.ai2-choice`/`.studio-choice` keep pale pressed fills as
in-code documented exceptions (composing the base nets ~0 declarations;
`.layout-opt` gained the `--tap` floor in Round 3); floating cards are
exactly `.update-bar`, `.install-nudge`, `.break-card` (the `--z-float`
trio in `overlays.css` — three attentional levels, no shared base);
feedback variants are `.feedback` (boxed verdict), `.feedback-quiz`
(margin-note variant composing the base), `.form-error` (one line) and the
`--note-*` advice boxes `.kb-warn`/`.spell-check`/`.word-check`/`.dup-note`
— different jobs, already composed where they share one.

**Undefined classes:** `check_styles` scans app JS, `page.html`, the
website sources (`about.html`, `guide.html`, `content/**`) and the guide
generator (`tools/build_guides.py`, since Round 2) against every app +
website stylesheet; `guide`, `article`, `spell-meta`, `p-backs` and
`p-empty` are documented hook classes with no rule owed (see
`UNSTYLED_OK`). Dynamic-class channels (`${...}` interpolations,
`"is-" + x`, classList) remain outside the static scan — dead hooks
there are caught by audit, and Round 2 removed the known set.
