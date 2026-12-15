# Typography Unification — coordination, measurement, decisions

Branch `typography-pass` from `main` @ `e26090f` (tag `design-system-v1`).
Scope: hierarchy, scale, font rendering. No color/layout/copy/behavior change
beyond what text fitting requires (logged). Baseline build: 0 errors,
39 warnings, contrast text 4.72:1 / focus 3.26:1 (tools/build.py exit 0).

## Skills loaded (orchestrator)

impeccable (typeset + craft-floor references), design-system, frontend-design,
accessibility, browser, performance, modern-web-guidance. Sub-agents are
named per phase below; author ≠ verifier in Phase 5.

## Baseline facts (static, before measurement)

- Scale tokens (`app/css/tokens.css`): 12 badge / 13 (2xs,xs — duplicate
  value) / 15 sm / 17 md / 20 lg / 24 xl / 30 2xl / clamp 3xl / display /
  title / word. Leading: tight 1.3 / compact 1.4 / 145 / normal 1.5 / 155 /
  relaxed 1.6 / word 1.25 / none 1 / display 1.12 / arabic 1.7 / guide 1.75.
- Base (`base.css`): h1 30/700/1.25, h2 24/600/1.3, h3 20/600/1.3, body 17/1.6.
- `.page-head h1` = 30px too; `.section-title h2` is cut to 20px (= h3) —
  a documented collision candidate for symptom 3.
- `<12px` literals exist only in `website/css/about.css` mini-mocks
  (9 / 9.5 / 10px), already allowlisted in the font-size gate.
- No `font-feature-settings` anywhere in app/website CSS (vendor excluded):
  the slashed zero cannot come from a feature flag in our CSS. Hypothesis:
  Atkinson Hyperlegible Next's default `zero` glyph is slashed (font's
  purpose: distinguish O/0). To be proven by canvas rendering test.
- `font-variant-numeric: tabular-nums` is used in ~50 places, many on
  non-aligned text (dates, hints) — Phase 2 must decide/narrow.

## Phase 1 — MEASURE (in progress)

Harness: `tools/type_measure.py` (CDP, seeded learner, controlled widths
390/768/1280/1600 + 360 for clipping; light/Night via `VS.app.applySettings()`
+ dataset poll — no reload races; LTR app + RTL Arabic guide statics).
Raw dumps: `/tmp/opencode/type/*.json` (not committed).

### Findings for symptoms 1–6

Pilot run (home/wallet/statics, 390+1280 light) — full run pending:

1. **CONFIRMED.** `.home-hello` "Good evening." = 17px/600 @390, 20px @≥600;
   section h2s = 20px @390, 24px @≥600. The perceived title is smaller than
   every section title. (Real h1 = stage hero "8 words are due." 32.8px.)
2. **CONFIRMED (static).** Wallet page h1 = 30px/700 (`.page-head h1`);
   `.wallet-word` = `--text-xl` 24px/700, 30px in the ≥600px media
   (wallet.css:194,275) — equal to the page title from 600px up. Runtime
   list-state numbers pending full run (wallet now seeded in harness).
3. **CONFIRMED + REFUTED in part.** Card titles exceed sections: home
   word-card word = 24px/700 @390 vs section h2 20px. "Word of the day" h2
   measures IDENTICAL to "Keep going"/"Your week" (20px @390, 24px @≥600) —
   the perceived difference is not size.
4. **CONFIRMED (by token design).** Meta/caption role = `--text-2xs`/`--text-xs`
   13px and `--text-badge` 12px across home/shell/pairs/practice — the
   "11–12px look" is 12–13px tokens (plus Arabic ×1.12 derivations at
   14.56px). Whether 13px meta is right is a Phase 2 role decision; floor
   question is 12px badge usage sites.
5. **REFUTED as a CSS feature; root cause proven in the font.** No
   `font-feature-settings` in app/website CSS. fontTools inspection of the
   shipped Atkinson variable files (latin + latin-ext): GSUB features are
   only ccmp/frac/locl/pnum/tnum — **no `zero` feature exists**; glyphs
   containing "zero" are exactly `zero` and `zero.tf` (the tabular-advance
   variant, same slashed outline); canvas widths identical under
   `"zero" 0/1/default` (25.92). The slashed zero is the font's only zero —
   the legibility feature the face was chosen for
   (docs/design/tokens-and-type.md: "O 0 can't be confused"). CSS cannot
   unslash it. Digits-override option costed and rejected in Phase 2
   (D-013): IBM Plex Arabic files contain no U+0030 glyph at all (arabic
   subset), Bricolage's digits are a display grotesque with opsz — either
   way a new vendored subset file, weight mismatch in bold contexts,
   CLS/fallback churn, and the 0/O confusion the face exists to prevent.
   Latin-ext file has no digits (latin subset carries them).
6. **Pending full run** (wallet list unseeded in pilot; harness now seeds
   6 wallet words + canvas text-width clip detection for selects/inputs).
   Static suspects: `.wallet-pick select` 15px shorthand `600 var(--text-sm)/1.2`
   (wallet.css:91-area), mobile rule flex:1 1 0 (:426-427); add-word input
   placeholder "An English or Arabic word" at 17px in a ~198px box (pilot
   measured cw=198).

### Inventory (size, weight, line-height, family) tuples

Runtime tuples (full before-run, 280 dumps): 242 distinct
(size,weight,lh,family) tuples. Sizes seen: 8.5–11 (about mini-mock
only), 11.33 (print 8.5pt relatives), 12, 12.67, 13, 13.33, 14, 14.56 (ar
13×1.12), 14.67, 15, 16, 16.8 (ar 15×1.12), 17, 18, 19.04 (ar 17×1.12), 20,
21, 22, 24, 26.88 (ar 24×1.12), 30, and clamp continua 31.7–72 (display/
title/word/hero + Arabic-scaled). The stray sizes (14, 18, 21, 22,
clamp midpoints) are the one-off sizes Phase 2's role table absorbs;
after-dumps are in /tmp/opencode/type2 (browser gate: 0 failures after
the wallet select fix, type3 wallet re-check clean).

Static declaration counts (sub-agent A): longhand font-size 1016 (920 pure
`var(--text-*)`, 96 non-pure: 64 no-token incl. print sheet pt/em system,
boot clamps, home-stage clamps, mini-mock literals; 32 calc/clamp/max
wrapping tokens incl. 21 Arabic-scale sites); line-height 604 (524 pure,
80 non-pure: 1.35×23, 1.2×20, 1.1×8, 1.15×7, 1.65×7, singletons);
font-weight 690 (600×374 — the default emphasis; only outliers are the two
unused Bricolage 800 descriptors in generated fonts.css).

### Static role inconsistencies (sub-agent A, source-level)

Page title (h1) has FOUR competing sizes: 30px canonical (`.page-head h1`),
20px on activities/learn (`.activity-head h1` lg/600 components.css:285,
`.learn-head h1` learn.css:24), 24px print/edit heads, and clamp display
sizes (home stage to 52px, summary 3xl, reading-title to 40px).

Section title (h2) ranges 13–24px: lg/20px is the mode, but md/17px
(`.chart h2` stats.css:18, `.practice-empty h2`, `.pairs-use h2`), sm/15px
(`.home-strip-copy h2`), and xs/13px (`pairs.css:46` ×4 h2s,
`.home-today-title` 13px h2 home.css:189) all exist — real headings at
caption size. Card titles: lg vs md (`votube-card-title` md/600/1.35) vs a
16px literal (`.mini-head` about.css:77). Website headings are 600-weight
with tracking 0 (ar) vs track-head (en) — same role, two treatments.

Mobile controls <16px WITHOUT effective override (specificity/order losses
vs forms.css:82 floor): `.ai-row-fields input/textarea` (import.css:511,
intended coarse fix ties specificity but loads earlier), `.lib-sort-field
select` (library.css:97), `.share-tag select` (share.css:44),
`.wallet-dest/.wallet-pick select` (wallet.css:84). Buttons at 15px are
not zoom-relevant (invariants cover input/select/textarea only).

Numeric: 84 `tabular-nums` sites, 0 raw features. Many sit on prose
(dates/hints), not aligning columns — Phase 2 narrows by role.

### Role map

TBD.

### Heading semantics (sub-agent B, source audit — runtime counts from dumps)

Mechanism: shell sr-only h1 (`app/page.html:161`); `app/js/app.js:397-408`
removes it whenever the view contains any h1. No h4–h6 anywhere; base styles
h1–h3 only (`base.css:35-41`).

- **F1 Notes editor: 0 exposed h1 (defect).** Editor title is a textarea
  (`notes.js:845-847`); its only h1 is the print-only article title
  (`notes.js:969-970`, display:none on screen) — `querySelector("h1")` still
  finds it, shell h1 removed. First exposed headings can be user h3
  (`note-format.js:206-207`) or AI-panel h3 (`notes.js:930,942`) → skip risk.
- **F2 Print preview skip:** controls h1 (`print.js:401`) → answer-key h3
  (`print.js:236` in preview article) with no h2 between.
- **F3 Articles content risk:** body h3 emitted from content data
  (`articles.js:686`) after reading-title h1 (`:876`) — skip if a body starts
  at h3. Class = user-content headings generally.
- Heading-as-label: `practice.js:256` h2.practice-kicker "Today" (also
  aria-labelledby target); per-item h3s are legitimate list structure
  (wallet words `wallet.js:292`, votube cards, paths cards) but their SIZES
  are a Phase 2 role question.
- Activity headwords are `<p>`/`<span>` (never headings) under the
  `activityHead` h1 — semantically defensible; visual role still audited.
- Micro-title `<p>`s (pd-side-title ×6, learn-label, word-pop-sec-label,
  home-wotd-label, nav-group-title, reading-pref-title, filter-group-title)
  are label role, not headings — correct as-is if sized as labels.
- Statics: guides 1 h1 each, no skips (12 files, en/ar mirrors); about page
  clean. 404/offline single h1.

### Font loading (sub-agent B)

- `app/css/fonts.css` is generated by `tools/vendor.py` (do not hand-edit;
  change the vendor request list). 38 @font-face blocks, all
  `font-display: swap`, woff2, unicode-range subsets (latin/latin-ext/
  arabic/greek).
- Atkinson 400/500/600/700 and Bricolage 600/700/800 and Caveat 400/500/600
  all alias to ONE file each (the variable payload, re-pointed by hash
  dedup in vendor.py:133-159). IBM Plex Sans Arabic ships 4 real files.
  Bricolage 800 descriptor: unused (CSS uses 700 only; canvas 600).
  Newsreader normal: unused (canvas italic only). Instrument Serif:
  effectively unused (second fallback on canvas only).
- **Faux oblique:** Atkinson has no italic face — 4 sites synthesize it
  (articles.css:444-448, articles.css:531, notes editor italic, print.css:109
  example `<i>`). Noto Serif heavy weights would synthesize too (latent).
  Mono stack has no @font-face (system only) — by design.
- Exactly ONE preload in the tree: Bricolage 600 latin for the boot wordmark
  (`app/page.html:147`, no fetchpriority). Atkinson 400 latin (the body face)
  is NOT preloaded. No size-adjust/ascent overrides anywhere (0 matches) —
  fallback swap will reflow; CLS risk concentrated on first paint + Arabic.
- Arabic: `--arabic-scale` 21 app sites; `--lh-arabic` central rule
  `base.css:50-58` + 15 restatements; exceptions keep `--lh-normal`
  (word-card.css:110) / `--lh-155` (:703); notes Arabic blocks set no lh.
- Font payload: 24 files, 910,264 B total, ALL precached by the SW
  (build.py:271) regardless of use.

### Minimum sizes (static; runtime in dumps)

- App CSS min token `--text-badge` 12px; computed <12 only via .85em-class
  relatives (studio/canvas contexts) — full-run dumps adjudicate.
- Website about mini-mock 8.5–11px measured (9/9.5/10 literals + derived):
  decorative miniature of the phone UI — documented-exception candidate.
- Mobile controls: `forms.css:82` already floors input/select/textarea at
  `max(16px, 1em)` under coarse pointer / ≤599px; dense fields get 17px
  (`forms.css:93-98`). Runtime values at 390 adjudicate the rest (selects
  inside `.wallet-pick` use 15px shorthand — covered by the same floor?).

## Phase 1 verdicts (full run: 280 dumps, 5 widths × light/Night, 26 screens + statics)

- Light and Night heading sizes are IDENTICAL on every screen (0 diffs):
  type does not retune per theme. `start` dumps show 3 h1 elements in DOM
  (hidden steps) but exactly 1 visible — gates must count visible h1.
- Symptom 1 CONFIRMED: `.home-hello` 17px@390 / 20px@≥600 vs section h2
  20/24px. Symptom 2 CONFIRMED: wallet words (h3) 24px@390, **30px@1280 =
  page h1 30px**, both 700. Symptom 3: card titles exceed/equal sections
  (home word-card 24px > section 20px @390; wallet h3 ≥ sr-only h2);
  "Word of the day" h2 EQUAL to other section h2s — refuted as size.
  Symptom 4: meta is 13px tokens (12px badge discs) — perceived 11px look
  is the 13px caption role + tight leading, addressed by role lh/caption
  discipline, floor stays 12. Symptom 5: see D-013. Symptom 6 CONFIRMED
  with numbers: wallet Show select option needs 87.6px, box is 46px@390
  ("Al▾" reproduced exactly); Sort 50.6px in 54px (arrow eats it); dest
  select clipped at all widths; keep-word placeholder 192.5px > ~174px
  usable @390. Extra findings: Add-screen long placeholders clip at
  every width; wallet search placeholder clips ≥1280; settings dialect
  chip text clips @360/390; library `.lib-ex` scrollWidth flags are the
  intended ellipsis truncation (verify visually Phase 5).
- Runtime <12px outside the about mini-mock: ONLY the print sheet
  (11.33px = 8.5pt relatives). Runtime mobile controls <16px: library
  sort select, wallet dest+pick selects (15px) — static audit adds
  ai-row fields + share-tag select (screens not dumped).
- RTL/Arabic guide: dir=rtl lang=ar confirmed; h1 36.4@390/53.8@1280
  (display×1.12), section h2 30px UNSCALED vs prose h2 26.88px (xl×1.12)
  on the same page — two h2 sizes; toc h2 19px (label-sized heading);
  footer h2s 16.8px. Website heading weights 600 (ar default) vs 700 (en).

### Role map (before) — sizes by role as measured @390 / @1280

display (web h1) 33–36 / 48–54 clamp · page title 30/30 (activities 20/20,
print 24/24, edit 24) · section 20/20–24 (settings/data 20 flat; home/add
20→24; word chapters 17→20; progress charts 17; pairs detail labels 13) ·
card 20/20–24 (article slips 20→24, votube 17, related 19) · item/word-in-
list 24/30 wallet, 24 home cards · body 17 · secondary 15 · caption 13/12 ·
label 13 (via h2 elements on home/practice/more) · word 34/53 clamp ·
word-hero 45/71.

## Phase 2 — Type system design (DECISIONS.md D-013…D-019)

One size per role at every width. Roles are (size, weight, line-height,
tracking) tuples; size tokens stay the primitives. Flat roles do not step
at breakpoints (hierarchy cannot invert); clamp tokens are fluid by
design. Heading elements take their level's role; text styled as a label
takes the label role on a non-heading element (section kept named via
aria-label where the label was its accessible name).

| Role | Size | Weight | LH | Tracking | Home of definition |
|---|---|---|---|---|---|
| display | `--text-3xl` clamp(32–48) | 700 | `--lh-display` | 0 | base.css h1 variants; website h1 |
| display-hero | `--text-display` clamp(40–56) | 700 | `--lh-display` | 0 | first-run welcome only (named) |
| title | `--text-title` clamp(30–40) | 700 | `--lh-word` | 0 | first-run step titles only (named) |
| page-title | `--text-2xl` 30 | 700 | `--lh-word` | 0 | base.css h1 |
| title-compact | `--text-lg` 20 | 600 | `--lh-tight` | `--track-head` | components.css `.activity-head h1` (+ learn-head) |
| section-title | `--text-xl` 24 | 600 | `--lh-tight` | `--track-head` | base.css h2 |
| card-title | `--text-lg` 20 | 600 | `--lh-tight` | `--track-head` | base.css h3 |
| item-title | `--text-md` 17 | 700 | `--lh-tight` | 0 | components `.word-row-head b` pattern |
| word | `--text-word` clamp | 700 | `--lh-word` | `--track-word` | study faces (existing) |
| word-hero | `calc(var(--text-word)*1.35)` | 700 | `--lh-none` | `--track-word` | word page h1 (named variant) |
| greeting | `--text-2xl` 30 (= page-title treatment) | 700 | `--lh-word` | 0 | `.home-hello` (salutation <p>, D-015) |
| body | `--text-md` 17 | 400 | `--lh-relaxed` | 0 | base.css body |
| secondary | `--text-sm` 15 | 400 | `--lh-145` | 0 | page-desc pattern |
| caption | `--text-xs` 13 | 500 | `--lh-145` | 0 | meta role |
| label | `--text-xs` 13 | 600 | `--lh-tight` | `--track-caps` if uppercase else 0 | eyebrows/group titles (non-heading) |
| badge | `--text-badge` 12 | 600–700 | `--lh-none` | 0 | count discs/chips ONLY |
| control | `--text-md` 17 (mobile floor 16 via forms.css) | 400 | `--lh-normal` | 0 | `.form-field` pattern |
| control-button | `--text-sm` 15 | 600 | `--lh-compact` | 0 | `.btn` (not zoom-relevant) |
| numeric | (inherits host role) + `tabular-nums` | — | — | — | counters/stats/timers/tables ONLY |

Arabic: size = role × `--arabic-scale`, tracking 0 always; lh `--lh-arabic`
(1.7) in app, 1.45 for guide headings (documented surface difference,
both within docs/design/tokens-and-type.md ranges). Print: pt scale =
body 10pt, small 9pt (=12px floor after bump, D-018). Reader (articles):
`--read-size`/`--read-leading` are user settings — documented exception.
Boot/brand: Bricolage wordmark clamps are brand type, documented
exception; boot-node numerals floor raised to 12px.

Hierarchy invariant (all widths): display ≥ display-hero > title >
page-title(30) > section(24) > card(20) > item(17,700) ≥ body(17,400) >
secondary(15) > caption/label(13) ≥ badge(12, discs only). Context
exceptions (named roles, no section titles coexist): title-compact (20)
on activity screens; word/word-hero on word screens; greeting (30) sits
below the home stage h1 display clamp (≥32.5px) and above sections.

## Phase 3 — Migration

DONE (commits ecf375f + wallet select fix; 4 builder slices, disjoint
files, orchestrator consolidation). All declared visual changes are the
role remaps above; per-site before→after lists are in the slice reports
summarized by the git diff. Notable: section titles 20→24px flat on
mobile (settings/data/word chapters); wallet words 24/30→20px; home
word-card + WOTD words 24→20px; empty-state h1s 20→30px; progress chart
titles 17→20px as h3; print controls h1 24→30px; website section h2s
30→24px; footer/toc heads 15–19px headings → 13px <p> labels; wallet
Show/Sort/dest selects 15→17px control role with measured min-widths
(8.5rem) and full-row picks on phones; placeholders shortened for fit
("English or Arabic", "e.g. tool — two meanings" — exact fontTools
widths 127px/186.8px vs 147px/240px usable); print .85em→.9em floors +
size-small 9pt list completed; boot-node floor 12px. Copy changes are
only those two placeholders (fit-required, logged here + CHANGELOG).

## Phase 4 — Enforcement (spec, implemented after migration)

Static gates in `tools/check.py` (+ bidirectional fixtures in
`tools/tests/test_design_tokens.py`), all mutation-tested:

- **T1 role sizes:** `font-size` on heading-ish selectors (h1–h3 elements or
  classes matching title|head) only in role-home files (base.css,
  components.css, shell.css, views/home.css, views/articles.css,
  views/learn.css, views/start.css, views/votube.css, word-card.css,
  website site/guide/about.css) — and there only as `--text-*` tokens
  (existing gate). View files outside the list may not size a heading.
- **T2 floors:** every `--text-*` token ≥ 12px at scale 1 (badge == 12px
  exactly); print.css em sizes < .9em fail (9pt floor); boot clamps are
  allowlisted brand type with a 12px floor asserted in the browser gate.
- **T3 line-height:** raw numeric line-height literals fail outside a
  reasoned allowlist (role definitions, reader user-pref vars, tap-target
  geometry). Token values via `--lh-*` only.
- **T4 numeric features:** any `font-feature-settings` fails (no allowlist
  entries expected); `font-variant-numeric` other than tabular-nums fails;
  tabular-nums only on an enumerated selector allowlist (counters/stats/
  timers/columns) — new sites must classify first.
- **T5 Arabic tracking:** letter-spacing ≠ 0 on [lang="ar"]/:dir(rtl)
  Arabic rules fails.
- Retired tokens (`--text-2xs`, `--lh-155`) fail via the existing
  undefined-token path if referenced again.

Browser gate (`tools/type_measure.py --check`, reusing the harness):
per screen × width (360/390/768/1280/1600 sampled in CI decision below):
exactly 1 visible h1; no skipped levels in visible heading order;
h2 sizes ∈ {20, 24} (×1.12 Arabic variants), h3 == 20 (×1.12 ar),
h1 == 30 or display/word/title-clamp or compact-20 allowlist by screen;
no h3 larger than any h2 on the same screen (sr-only headings exempt
from size asserts, included in order); no heading < 20px;
`.home-hello` == 30px and `.wallet-word` == 20px probes; every visible
text row ≥ 12px except about `.mini-*`; every input/select/textarea
≥ 16px at 360/390; zero clipped rows except the intentional-ellipsis
allowlist (library `.lib-ex`, adjudicated). CI wiring: decide by measured
runtime/stability — static gates always in CI via design-check; browser
gate wired only if a reduced run is fast and flake-free, else documented
run-book in DESIGN_SYSTEM.md.

## Phase 4 — Enforcement (done)

Static gates T1–T5 in `tools/check.py::check_design_tokens` (type-role,
line-height fold incl. shorthand/calc forms, numeric + tabular allowlist
with segment-end matching, type floors incl. print pt/em and calc()
token values, Arabic tracking incl. unquoted selector forms) plus the
B2 heading-class↔markup join. Fixtures xxix–xxxiv9 (85 PASS lines).
Independent gate review: canonical mutations M1–M7 all caught; 8 evasion
attempts (B1–B8) found and hardened with fixtures. Browser gate
`type_measure.py --check` implemented (invariants in check_invariants);
CI decision: static gates carry CI (already wired); browser gate is a
documented run-book command — the seed needs network + minutes of
runtime, hostile to per-push CI (see DESIGN_SYSTEM.md). Final-tree
browser gate run: 0 failures (280 dumps).

## Phase 5 — Verification (independent reviewers, author ≠ verifier)

- (a) Gates/mutations: PASS after hardening loop (reviewer-found B1–B8).
- (b) Hierarchy re-measurement (independent script): symptoms 1–3 fixed
  with numbers; 0 inversions; 0 headings <20px; 0 controls <16px; 0
  sub-12px rows outside the mini-mock. Residual fixed afterward:
  guide-ar scaled sizes (now uniform 26.88/22.4).
- (c) Accessibility: axe 0 violations (7 screens + notes editor live);
  heading structure clean in all 280 dumps; F1/F2/F3 verified live +
  source. Size *decreases* crossing large-text cutoffs (wallet/cards
  24→20px) verified harmless (flat 4.5 gate; --ink pairs ≥12.9:1).
- (d) Visual: 36+36 frames; 9/10 pairs PASS/PASS-WITH-NOTES; progress
  FAIL proven capture artifact (settled recapture: all charts complete);
  wallet-1280 chevron loss was real (flex min-width overflow) — fixed
  with flex:none and re-verified by element screenshot.
- (e) Fonts/perf: font payload byte-identical (910,264 B, 0 files
  changed vs tag); CSS 743,066→745,202 B (+0.3%, longhand splits);
  warnings ratchet unchanged (39).
- (f) Docs/code agreement: tokens-and-type + design-system.md +
  system.md synced (retired tokens, role table, floors); stale values
  corrected.

## Ship record

Shipped 2026-12-16: branch `typography-pass` (HEAD c9c2415) CI-green via
PR #4 trigger (run 49663269287), fast-forward merged to `main` and
pushed; design-check (49663519214) + Publish site (49663519158) green on
main. Tagged `design-system-v1.1` at the ship-record commit below.
Live check (volish.nagdista.com): boots clean, 0 console errors,
deployed tokens.css has no `--text-2xs`, wallet.css carries the select
fix, woff2 fonts serve 200, Arabic guide renders. Production wallet at
390px via CDP (fresh seeded profile): Show/Sort/dest selects all fit
their longest options, placeholder "English or Arabic" (127px) fits its
198px box, h1 30px vs word titles 20px — screenshot in the session log.
Merged branch deleted local + remote. User's uncommitted
`.agents/product-marketing.md` edit untouched throughout.
