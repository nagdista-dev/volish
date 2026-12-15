# Audit — Design System Unification (Phase 1, merged from sub-agents A–D)

Date 2026-12-15 · Branch `design-system-unification` · Method: executed scans (python/grep), no edits. Full evidence in sub-agent reports (sessions ses_d85469e4effejmkpR3uazmPbCb / …6cffe0Z1dc6D4hNhWan / …6cffdE52INAiFhc4qgx / …6bffeYRiKT8Lf6QrgnU).

## Verdict
Gated core is exemplary. Debt lives (1) in the convention-only channels check.py does not gate, (2) in the deliberately warn-only lazy files, and (3) in duplicated inline copies the gate only half-checks. No orphans, no duplicate loads, no commented-out code, no float/table layout, no `transition: all`.

## Inventories (before)
| Category | Before | Notes |
|---|---|---|
| Unique hex strings (app+website css/html scope) | 175 (172 normalized) | 145 live in tokens.css as single definitions (215 tokens, 357 defs incl. themes) |
| Hardcoded hex in enforced surfaces | **0** | app-core+website gate-enforced; `#000` mask exception only |
| Lazy hex ratchet | print 9, word-image 23, share 1 (+ radius 2/6/1) | documented baselines, check matches exactly |
| Unused tokens | **1** (`--studio-chip-bg` tokens.css:275) | of 215 unique |
| font-family raw stacks | **0 / 188** | 100% var(--font-*) |
| font-size raw (no var) | 55 decls / 36 values | print 24, about mini-mock 12, boot 5, hero clamps 4 — mostly documented exceptions |
| line-height raw equal to a --lh-* token | **259 decls** (1.5×102, 1.4×64, 1.3×66, 1.6×27) | largest leak; 516 raw total, 81 are sanctioned 1.45/1.55 |
| spacing raw px equal to --s-* token | gap 173 occ, padding 104, margin 54, inset 30 | ×zero-change migrations available |
| width/height raw | 613 decls no-var | geometry ad-hoc; exact-any-token 266 (44px→--tap ×25) |
| letter-spacing raw | 164 (tiers .01em×28, .005em×26) | no track tokens exist |
| box-shadow composites bespoke | 36 decls / 30 values | inset-ring pattern ×9 unnamed |
| motion raw durations (non-mechanism) | 34 decls | boot sheet partly un-tokenised; 6 exact-token (320ms→--slow etc.) |
| z-index literals | **0 / 55** | 1 allowlisted wart (confetti +10) |
| breakpoints non-canonical | **0 / 228** | +1 height exception 540px |
| !important | 49 lines / 54 occ | 44 sanctioned (reduced-motion/print/forced); 3 actionable (L1–L3 in LEGACY) |
| Components duplicated | btn systems ×6 dialects, selected-treatments ×4, toggle-groups ×6, card recipe ~10 copies, level picker ×2 | Audit C D1–D12 |
| Dead CSS (strong) | 7 classes + 2 keyframes | .lang-switch .word-reset .word-tags .muted .feedback.is-note .ai-in .votube-tile-xs; keyframes boot-rise, count-pop |
| Contrast gated | worst text 5.00:1, focus 3.07:1 (check.py, PASS) | 16 accent blocks pass today (min 4.61) but **ungated** |

## Design debt ranked
**High:** (1) word-image studio triple palette CSS+rgb+JS canvas (`#0f5fc8` nowhere in tokens); (2) 404/offline quadruple inline palettes, gate checks 2 of 4 blocks/file; (3) accent contrast unenforced; (4) exact-token raw literals 259 lh + ~361 spacing — new literals can enter silently (no gate).
**Medium:** missing disabled (icon-btn used disabled!)/hover-guard states (C P1–P2); toast-action shadow button system; selected-treatment divergence (.region-chip/.remind-week accent fill, text-pill); shared components in view files (.pd-*, .summary, word page, paths→today); level-picker ×2; no shared form-error; home drift (lookup in forms.css, reminder in ai-bits.css); home.css width/height transitions ×3; website reset copy drift; mask-image missing standard prop ×2.
**Low:** card-recipe copies; badge/pill/count naming (navPill→.count trap); print hide-list ×3; dead declarations under system floor; focus-ring re-declarations ×12; footer/tap-work exception doc gaps; ghost doc `.word-manage-btn`; studio font faces eager (unicode-range mitigates).

Accessibility: ARIA sample clean (0 unnamed buttons/imgs); focus delegation verified 20/20 outline sites except heading-focus pattern drift; forced-colors partial (progress/chart/pressed-chip fills); tap floor effective via system.css overriding dead declarations, residuals .lib-tab 40px, .tap-word.is-single 24px, .breadcrumbs a 24px (doc gaps).

Execution plan → PROGRESS.md batches. Canonical docs remain docs/DESIGN.md + docs/design/* (one home per fact); this file is the unification record.

---

# Round 2 re-audit (2026-12-15, sub-agents A–E, read-only)

Headline corrections to Round 1: ID selectors are **18 occurrences / 8 IDs** (not 9); print duplication is **8 sites** (not 3) and cold Ctrl+P correctness currently depends on eager `notes.css`; `.lang-switch` exclusion in Round 1 hid that `check_styles` never scans `tools/build_guides.py`.

**A — Duplicates.** Level/dialect DATA already single-sourced (`VS.LEVELS/DIALECTS` in core); semantics forked (start=native radios/select vs profile=hand-rolled button radiogroups). Merge as variants (card|rail, select|list) of ONE native component in core + CSS in components/forms (full trace in session report; risks: native Home/End, tile `--k` retention, SR verbosity per variant, profile forced-colors gap gets fixed by the move). Also latent inversion: `VS.countryInfo` defined in start view, consumed by app.js/more.js. Other duplicates ranked: R1 pressed-chip clones (region/remind-week/articles/tok/write-chip — compose `.chip` + size modifier), R2 roving-keyboard ×3 (extract `VS.rovingNext` if native radios don't subsume), R3 seg-family forks (lib-tabs white-selected = named variant, profile-tab stays custom), R4 choice-card recipe (base only), R5 text-button family (`.text-btn` variants), R6 field wrappers (profile-search/pairs-word-field → `.form-field`; nav/lib-sort → `.field` slots), R7 empty compositions (~20 inline vs one factory), R8 floating cards (leave, documented), R9 count recipes ×5, R10 feedback forks (document variants), R11 switch-row layouts.

**B — Wrong homes.** Substantiated moves: P0 `.note-head` collision (notes.js sheet head vs components word-note — rename notes side `.note-sheet-head`, bug-grade); P1 pd desk slab→shell + rail parts→components, summary/feedback/q-label/gap/spell-diff/speak-xl activities→components (quiz variant + spell contextual stay); P2 `.word-list/.word-row*`+`.tag`+`.step-n` library→components, word remnants library→word-card.css via transplant-before merge (`.word-memory` verified DEAD — delete; `.word-definition` LIB copy fully shadowed — delete), `.lib-row*` STAYS library (single screen); P3 lookup page forms→new `views/lookup.css`, remind sheet ai-bits→overlays, `.link-btn` forms→components; P4 `.add-line` home→forms; P5 paths+today split (`views/today.css` adjacent in STYLES) preferred over sanctioning. Settings-in-overlays sanctioned, keep. Docs mismatches M1–M9 vs design-system.md table.

**C — IDs + print.** 8 IDs all have live JS deps; migration per ID in report (`#view` keep id, CSS→`main[data-view]`; profile panels keep ids for ARIA, CSS/JS→`data-profile-panel`; `#nowText`→class; `#spellInput`→class (JS first — unguarded deref); `#libChips/#libActions`→`data-*` wrappers; `#startCountry` keep id for `for=`, CSS→`.start-country`). Gate: selector-prelude scan (hex-immune), no print-blanking for this kind. Print: shared floor block (hide-list union + `@page` + colour-adjust + universal animation kill) → `system.css`; delete overlays toast rule + celebrate confetti rule + motion print block + duplicated A/B blocks; keep per-surface (print/notes/articles/word-card/share); `test_notify.js:717` pins overlays toast string — repoint.

**D — Off-scale + gate feasibility.** Tokenize (zero-change): `--row-lg` 56px (13), `--box-36` (25), `--dot` 7px (12), `--field-lg` 58px (3), `--qr-max` 360 (2+specimen), `--reset-step` 36px (5 calc sites), `--lh-145/155` (66 enforced), `--r-xl` 16px (.final), `--z-rain` 70 (confetti). Snap (intentional Δ≤2px): 18px icons→`--icon-sm` (icon overrides only), 15px→`--icon-xs`, 13px icons→14, 34px dots→`--icon-xl`, padding 9→`--s-2` / 7→`--s-15` / gap 7→`--s-15` (excl. mini-mock), field 46→`--tap`, lib-search input 42→44. Keep literal: 26/28/42 discs, 72/76/84 geometry, 1.5px hairlines, negatives, rem caps, mini-mock/print specimens. Gates feasible: font-size (70 naive → 14 after patterns+tuples), box-shadow G-layer (fails 1 mic keyframe; composites ratchet 27), motion exact-match (fails 1: start delay 320ms), easing ban non-boot (3), !important media+tuples (4 occ). Exceptions re-validated: mastery transition VALID-keep; website reset mostly deliberate with 3 drift items (reduced-motion block sync, skip-link backport, accent-color/caret parity); boot literals sanctioned (add 2 sync checks: inline boot hexes, VS_BOOT durations).

**E — Generators/a11y baseline.** Dead hooks in built guides: `guide-ar/guide-en` (template, 12 pages) invisible to gate (token filter skips `guide-{{LANG}}`); dynamic dead hooks: `has-channel, is-sunday, is-unsure, tap-word-common, is-pairs-one, copy-sheet, app-share-sheet`, print `size-normal`+6 layout classes emitted-but-undefined; `UNSTYLED_OK` 5/10 stale (forecast/print-preview now defined; target/import-mine/c-word dead entries). `build_icons.py` og literals outside gates (accepted, sampled from favicon). A11y baseline defects: dock current focus ring 1.00–1.16:1 on tile (shell.css:463 `--brand` on logo-blue — use `--hero-focus`); `--focus-ring` on `--surface-2` 2.88 light; `--print-faint` text 3.54; night `--channel-linkedin` icon 2.90; sub-44 residuals `.lib-tab` 40px, `.word-chapter-link` 43px, website skip-link ≈37px, `.hint a` unexpanded; forced-colors holes (progress/bar/mastery/reading fills, pressed chip/seg). Contrast gated worst 4.72/focus 3.07 re-verified; ARIA shell clean (350 buttons, 0 unnamed).

---

# Round 3 audits (2026-12-15, sub-agents A2/B/C/D-E, read-only)

**A2 — Themes/print/a11y.** Premise corrections: 9 accents × 2 themes = 18 combos (not 18 accents); no Lighthouse MCP tool in this env (axe via npx cache + CDP instead). Gate covered only base pairs + 3 accent pairs; ungated list computed in Round 3 (all text pairs pass; focus soft grounds 2.79–2.99; decorative mark/line-strong/brand-fill fills below 3:1 with redundant text). Forced-colors: 8 blocks exist, 18 holes catalogued (H1–H18) for capture checks. Print: @media-print headless PDF proves pagination/light-pin only; in-app PDF is html2canvas raster. Live site: https://volish.nagdista.com/ via pages.yml on push to main.

**B — Warnings inventory.** 41 warn lines = composites 29 decls, pure-lazy 4, durations 26 decls, outline 13 files/19 decls. Only 1 decl converts to an existing token (.32s→--slow); 1 new token justified (--shadow-nav-current ×2); 3 gate artifacts (multi-token shadow lists, leading-dot durations, nested-calc blanking); 1 amber outline site (wallet textarea); og literals keep-with-reason (verified zero drift, #dfe4ee has no token source); boot literals already sync-gated. No ratchet ceiling sat above actuals.

**C — Risky changes.** C1 picker keyboard: KEEP native radios (APG prefers native; wrap only on genuinely custom widgets — tabs, filtered dialect list). C2 snaps: all 14 keep (every cut lands on glyph/decorative box or an element with the 44px floor; increases were remediations). C3 variants: lib-tabs/choice forks/floating cards/feedback keep with reasons (documentary residues done Round 3; .layout-opt floor micro-fix). C4 tap-word-common: DELETE (producer with no consumer since 5467801; retention was circular via the test assertion).

**D-E — Detector/dead code/docs.** Detector 9 findings = 8 warnings + 1 advisory: 2 low-contrast hover are REAL product defects (btn-good/btn-bad 3.9:1, gate-blind), gray-on-color + cramped-padding×5 are specimen-local, em-dash advisory non-failing. Exemption ladder verified; recommendation was fix-don't-ignore (done: 0 anti-patterns, doctor clean). Gate mutation gaps: negative letter-spacing, a11y presence, VS_BOOT, system-page structure, R3/R4 arabic rules, fixture-less gates (highest-value subset fixtured Round 3). Dead code definite: .start-level-card/code, .start-selectwrap block, bare .choice branches, VS._MAX_NOTE_BODY; .logo-anim orphan decision-needed (deleted Round 3 with its brand-mark hooks). Docs: 8 tokens missing from design-system.md table (added; --lvl-b/c-soft do not exist), style-guide renders 50/272 tokens (claim softened).
