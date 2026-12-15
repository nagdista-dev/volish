# Visual verification — Round 2 harness & report

## Harness (verified working 2026-12-15)
- **Primary:** OpenCode Browser MCP (Brave profile with real VOLISH data: 5 words, A2, Emirati Arabic) against `_site` served on `http://localhost:8931/` (python http.server). Interactions via snapshot refs + JS evaluate clicks; themes/accents via Settings→Look UI (stored IndexedDB settings override localStorage injection — proven: LS-only changes were overwritten on boot).
- **Width matrix:** `python3 tools/screenshots.py --profile-dir tools/.screenshots/profile-seed <screens>` (seeded profile; captures first-run/empty layouts at 375/600/768/1024/1200/1280/1440). Copies for BEFORE kept in `tools/.visual-r2/before-widths/` (gitignored).
- **Static pages:** headless Chrome screenshots (style-guide), MCP navigation (about, Arabic guide).
- Round 1's boot-splash failure was the *unseeded* profile in headless Chrome; seeded profile + MCP both render real screens (evidence below). Forced-colors emulation: not yet captured (listed unverified until attempted via CDP).

## BEFORE set (Round 1 result, main @ 59a6e11) — `design-system/visual-before/`
MCP (1000×700 viewport, real profile): home (goal bar 0/50 + streak after grading), library (seg + rows), settings (seg pressed, settings-card), start dialect step, start level cards (A2 selected: logo-blue edge + check), profile sheet (level rail sliding tile, dialect list entry), word page (Arabic meaning home #1, tabs), cards activity (study-surface), cards summary (summary anatomy — NOTE: capturing this graded 5 cards in the browser copy's separate library; layout evidence only), practice (done state), print (layout-opt pressed pale = choice-card family), share (word picker), studio (Advice card preview in dark desk), home/settings Night (lamplit), home violet-night (lowest-contrast accent pair), about (Arabic), Arabic guide (RTL), Arabic guide dark, style-guide (headless full page).
Width matrix (seeded empty/first-run profile): home/library/settings/start/print/stats × 7 widths in `tools/.visual-r2/before-widths/` (42 PNGs).

## AFTER set + independent verdicts (V4 re-run, 0 regressions)

AFTER captured with the same harness into `design-system/visual-after/` (20 frames, same names) + width matrix in `tools/.visual-r2/after-widths/` (42 PNGs). Independent reviewer V4 compared every pair:

- **SAME:** start-dialect, share, studio, about.
- **INTENTIONAL-DIFF (explained):** home/home-dark/home-violet-night (data state due→done from harness grading + ≤599px stacking; goal bar transform end-state identical), library (≤599 table→cards reflow; "Due today" tab hidden at 0 due by design), settings/settings-dark (tab strip scrolls; segs stack — ≤599 behaviour), start-level (1-col at ≤599; picker anatomy identical — blue border/check/A2; rules verified in components.css with same breakpoints), profile-sheet (bottom-sheet ≤599 pre-existing; rail/tile/desc identical), word-page (anatomy identical; tab strip scrolls at ≤599), cards-activity (different word order; Space pill breakpoint-hidden by design), cards-summary (BEFORE frame was mislabeled activity; AFTER real summary anatomy judged clean), practice (2×2 grid ≤599), print (seg wraps; sticky Download bar now visible — BEFORE was dock-cropped), guide-ar/guide-ar-dark (nav wraps ≤599, RTL intact), style-guide (new Round 2 tokens section only).
- **REGRESSIONS: none confirmed.** No missing elements, wrong colours, or overlap/clipping beyond scrollable-strip edges and sticky bars (all by design).

**Evidence limitation (honest):** BEFORE MCP captures are ~755px wide, AFTER ~468px (the desktop app window narrowed between batches; the browser tool has no viewport-resize parameter — verified). Verdicts therefore judge anatomy/elements/colours/states at each width, not desktop pixel-identity. Desktop-width rules for the rewritten pickers/settings were verified in code (same breakpoints/declarations moved verbatim) + behavior tests at narrow width + the seeded width matrix (which itself shows first-run screens). A same-width desktop recapture remains possible later by widening the app window and re-running the harness commands in this file.

**Home-after artifact fixed:** first AFTER home frame had the transient "new version ready" update banner over content; recaptured clean (banners dismissed) — layout unchanged.

**Intentional visual changes (complete list):** icon snaps 18→16/15→14/13→14px on icon overrides; 34px boxes→32px; field min-height 46→44px; lib-search 42→44px; chapter/word-list rows 50→48px; padding 9→8px / 7→6px and gap 7→6px at audited sites; `.lib-tab` 40→44px (≥600px); focus ring darker (72% mix); print-faint #888→#767676; night LinkedIn tile tint; dock current focus ring white-on-blue. Everything else is byte-identical under token expansion (proven per commit).

## Unverified / limitations (honest list)
- Forced-colors mode: rules added and statically verified (V3 PASS); no forced-colors *render* captured (no CDP emulation in harness) — **unverified visually**.
- Violet accent captured at Night (lowest-contrast combo); violet-light not separately captured.
- Desktop-width pixel identity: BEFORE/AFTER MCP widths differ (755 vs 468 CSS px; window resized between batches, browser tool cannot resize viewport) — see verdicts above.
- Width matrix (seeded profile) shows first-run/empty layouts per width, not data-rich screens (pre-existing tool behavior).
- Print-to-PDF output itself (paper) not captured; screen print-preview + @media print rules verified in code (V5 PASS) + print view capture.
- Browser-copy library state changed during harness use (5 cards graded Know, streak/due counts moved) — home/practice BEFORE→AFTER content diffs are data state, layout judged separately.
- Impeccable detector (`detect --changed`): 9 findings, all in style-guide.html specimens (token swatch/button specimens computed out of context); **zero in product files**. Doctor: clean ("No drift found").

---

# Round 3 — controlled-width identity, forced/reduced/print, axe (2026-12-15)

## Harness (verified working this round)
- **CDP headless Chrome** (`/tmp/opencode/r3/capture2.py`, python websockets): fresh profile per ref, seeded with the repo's own `tools/seed_learner.js` (22 words, internet autofill — verified 22 words + boot complete in logs for all three refs), onboarding completed via store API (`level=A2`, `dialect=ae`), theme/accent passes, explicit device-metrics viewports **390 / 768 / 1280 / 1600**, light + Night, 12 app screens + about/guide-ar/guide-en statics (RTL = the Arabic guide pages; the app itself is LTR English by product rule).
- Refs: **pre620** = `620a010` (Round 1's token-unification commit — the brief's "pre-R1" label; its parent is the true pre-R1 state), **r2start** = `59a6e11` (Round 2 start), **head** = Round 3 tip. 301 PNGs + 5 print PDFs in `/tmp/opencode/r3/caps/`; 34 key frames copied to `design-system/visual-r3/`.
- Theme switching via `location.reload()` raced at 59a6e11/head (night frames initially byte-identical to light — caught by md5 comparison, never trusted). Fixed by recapturing night/violet passes through real Settings-UI clicks (`recap_night.py`); verified: head night 66/66 frames differ from light, r2start night 60/60 differ, violet-light and violet-night home frames differ from their blue counterparts.

## Pixel-diff verdicts (r2start→head and pre620→head, same width/theme; 150 pairs)
**36 identical, 58 tiny (<0.5% px), 23 small (0.5–5%), 33 large (≥5%).** Desktop-width identity — Round 2's open evidence gap — is now proven at identical controlled widths for the identical+tiny majority, including the rewritten pickers (start/settings), practice desk, word, lookup and print screens.

Large pairs by family (all explained, none unexplained):
- **quiz (8)** — session-random question/distractors: frames viewed pairwise show different words/questions with identical anatomy — and exposed one real bug, below.
- **library (10)** — the "separate library" copy banner overlays the header in some captures (timing-dependent), plus per-session autofill example text and the documented Round 2 snaps (icons 18→16, rows 48px, lib-tab 44px) shifting rows. Anatomy verified identical (768px type/freq columns hidden in both).
- **more (8)** — same banner + icon-snap family; content/profile state identical by seed.
- **stats (7)** — banner overlay + animated week bars captured mid-transition; pre620 pairs additionally span the pre-R1→now stats evolution.

**Bug found and fixed by this diff:** at ≤599px the quiz options rendered as a squeezed 2-column grid with badges hidden — Round 2 had carried the phone rules into `components.css`, where `activities.css`'s later-loaded 2-column base beat them (same specificity). Transplanted back to `activities.css` verbatim (`16154e6`), recaptured: single-column options with A–D badges at 390px in both themes (frames viewed). A cascade-order sweep (script + new `check_cascade_order` gate) audited every other media-before-base overlap: remaining cases are equal-value, superset-transition, or capture-proven identical (dock/nav tap floors, word-hear variants) and are allowlisted with reasons in `tools/check.py`.

## Specials (real captures this round)
- **Forced-colors** (CDP emulated `forced-colors:active`, head, 390+1280, 7 screens × light/night sets in caps): home frame viewed — Highlight fills, borders, goal bar and pressed states all render intelligibly. Hole-by-hole H1–H18 adjudication from Audit A2 is only spot-checked, not exhaustive (see Unverified).
- **Reduced-motion** (emulated): home/cards/stats at 1280 in caps; boot/confetti guards are CSS+JS-verified in other rounds.
- **Print/PDF**: `Page.printToPDF` PDFs captured for head (light+night) and r2start (light+night) + pre620 light, from the seeded print screen — proves @media-print CSS, pagination and the light pin. In-app html2canvas PDF and studio PNG export are raster paths and were **not** captured.
- **Violet**: violet-light and violet-night home/settings/library at 390+1280 captured (hash-verified distinct from blue).
- **Toast**: legacy `VS.toast` frame captured on home.
- **Axe** (axe-core from local npx cache, seeded profile, 14 screens × light/night): initially 12 serious violations in 3 families; after semantics fixes (ruler list ownership, wk-numbers delta inside `<dd>`, home summary links moved to details body) the re-run is **0 violations on all 28 screen×theme combinations** (`/tmp/opencode/r3/axe-results.json`).

## Round 3 intentional visual changes (complete list)
Focus ring light mix 72%→80% (darker, focus-only); btn-good/btn-bad hover mix 82%→95% soft (hover bg slightly lighter, text now 4.70/4.74:1); provider-claude #bc5835→#a54d2f; provider-openai #0b7a5c→#0b785a; night ink-3 #a3a097→#a8a59c; violet-night --brand-fill-hover #7b63d2→#7760cc; quiz phone layout restored to the pre-Round-2 single column (bugfix); `.layout-opt` min-height floor (no visual change — content already two lines ≥44px); axe semantics fixes (no visual change intended; wk-delta stays on its own line via `display:block`). Contrast accounting: expanded-gate worst text 4.69:1 was night-rose `--on-brand` on `--brand-fill-hover` — a pre-existing token value newly gated in Round 3, **not** an R2/R3 regression (pre-R3 gated set worst verified unchanged at 4.72:1, light-rose `--brand` on `--brand-soft`); rose/openai retunes above restore the printed worst to **4.72:1**, focus 3.26:1.

## Unverified / limitations (honest list, Round 3)
- Forced-colors: captured and spot-verified (home), but Audit A2 holes H1–H18 were not each visually adjudicated — **partially verified**.
- In-app html2canvas PDF fidelity and studio word-image PNG export: **not captured** (raster/canvas paths); @media-print PDF output itself is captured.
- Physical print (double-sided card alignment, printer dialog background-graphics): not testable headlessly.
- Quiz frames differ in question content per session by design (randomised); anatomy verdicts are from viewed frames, not pixel equality.
