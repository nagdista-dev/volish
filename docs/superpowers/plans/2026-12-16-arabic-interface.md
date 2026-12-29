# Arabic Interface (MSA, opt-in) Implementation Plan

> **Archived 2026-12-29.** Executed against the code of its day; current decisions live in docs/DECISIONS.md. Do not execute steps against current code without re-audit.

> **For agentic workers:** REQUIRED SUB-SKILL: Use subagent-driven-development to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add an opt-in Modern Standard Arabic (MSA) interface for VOLISH: first onboarding step chooses Arabic or English, Settings can change it later, existing users stay English until they switch. All learning content (words, definitions, examples, article bodies, answers) stays English.

**Architecture:** Salvage PR #3's catalogue (`app/data/ui-ar.json`, ~1,109 keys) and mechanism (`app/js/core/ui-ar.js`, `VS.html` quasi-rewrite + `VS.t/VS.msg/VS.uiCount`) onto current `main` — PR #3 itself is rejected and left open on GitHub (build-time hardcoded Arabic, no toggle, conflicts with merged PR #4, mixed-language holes). Runtime language is a persisted `settings.lang` (`en` default) mirroring the theme/accent precedent: IndexedDB setting -> `applyLang()` under the splash -> `volish-lang` localStorage mirror for pre-paint `lang`/`dir` -> head script + bilingual splash copy. Views keep rendering English literals; when `lang=ar` the `VS.html` rewrite and explicit `VS.t` calls present Arabic chrome while English content islands keep `lang="en" dir="ltr"`.

**Tech Stack:** Plain HTML/CSS/JS, no framework/bundler/npm/CDN. Python build/check in `tools/`. Branch `feat/arabic-interface` in worktree `/tmp/opencode/volish-arabic`, based on `main` b85eb49.

**Spec:** Founder task 2026-12-16 (this session), PR #3 audit + codebase map (session reports), `docs/PRODUCT.md`, `docs/DECISIONS.md` D-019, `docs/CONVENTIONS.md`, `docs/AGENT-DESIGN.md`.

## Global Constraints

- Founder ruling 2026-12-16 reverses D-019 "no toggle": Arabic UI is opt-in chrome only; English learning content always stays English. Record as a dated decision in `docs/DECISIONS.md` (no invented D-number — next ID is TBD per DECISIONS.md).
- Existing users: default `en`, never forced (PR #3's build-time Arabic-for-everyone is explicitly rejected).
- MSA regardless of learner dialect; UI language key is independent of `settings.dialect` (which only shapes stored word meanings/AI prompts).
- Arabic in logical-order Unicode; no bidi controls, no presentation forms, no DOM-order reversal. Native `lang`/`dir` on containers; English islands `lang="en" dir="ltr"`; `<bdi>`-style isolation via existing `dir="auto"` learner-text handling.
- Design tokens only (`app/css/tokens.css`); reuse existing components (level radio-card pattern for the language step, segmented control for Settings). No new look (AGENT-DESIGN.md wins over generic design skills).
- Local-first: no network call for the catalogue (inlined by build, precached with the page, offline-safe). No new storage beyond sanctioned `settings.lang` (IndexedDB) + `volish-lang` mirror with `check_storage` count amended deliberately.
- Brand spelling in Arabic: `ڤوليش` (already sanctioned), never PR's `ڤولش`. Latin digits in Arabic UI counts/dates (house style); locale `ar` with `latn` numbering for formatting.
- Gates: `python3 tools/build.py` passes (includes `tools/check.py` + `seo_check.py`); `node tools/tests/test_ui_ar.js`, `test_notify.js`; screenshots for visual changes (`tools/screenshots.py`) at AGENT-DESIGN widths/themes, both languages.
- One helper, one home: i18n lives in `app/js/core/ui-ar.js` + catalogue `app/data/ui-ar.json`. Arabic literals allowed only in sanctioned i18n homes (Task 4 redesigns the D-019 gate; R1 word-meaning protection stays fail-closed).

## Review Focus

- Existing learner with saved data opens the app: must stay English, words/progress untouched, no forced onboarding.
- Learner picks Arabic mid-onboarding: the current step re-renders Arabic RTL immediately with focus preserved; Back/forward `pushState` steps still work; unfinished draft survives tab restore.
- English learning content inside Arabic UI: headwords, definitions, examples, IPA, article body, quiz options remain English, LTR, with correct screen-reader language; learner-typed Arabic still renders as written.
- Counts/plurals in Arabic: n=0,1,2,3-10,11+ all grammatically correct (`Intl.PluralRules("ar")` categories incl. dual); streak label never mixes languages.
- Splash + first paint: `<html lang/dir>` correct before content paints in both languages; splash status announced in the page language; no root-font rescale from `[lang="ar"]` matching `<html>`.
- Small screens: longer Arabic labels at 320px / 1.25x text scale, no horizontal scroll; dock/rail flip visually, DOM and focus order unchanged.

---

### Task 1: i18n foundation — catalogue, runtime mechanism, persisted lang

**Files:**
- Create: `app/data/ui-ar.json` (salvaged from `origin/pr-3` head 9eede13), `app/js/core/ui-ar.js` (salvaged+adapted), `tools/tests/test_ui_ar.js` (salvaged+adapted)
- Modify: `app/js/core/vs.js` (VS.html hook, VS.t/msg/uiCount), `app/js/core/store.js` (DEFAULTS.lang + normalize validation), `app/js/core/db.js` (mirrorLang), `app/js/app.js` (applyLang in applySettings), `app/page.html` (head mirror read, bilingual splash copy), `tools/build.py` (SCRIPTS order + catalogue inline)

**Interfaces:**
- Consumes: PR head files via `git show origin/pr-3:<path>`; existing theme/accent mirror pattern (`core/db.js` mirrorTheme, `page.html` head script, `app.js` applySettings).
- Produces: `VS.lang()` -> `"en"|"ar"`, `VS.isAr()` -> boolean, `VS.t(enString)`, `VS.msg(...)` and `VS.uiCount(n, ...)` with PR-compatible signatures (executor documents exact signatures in the task report), `settings.lang` default `"en"`, `VS.db.mirrorLang(lang)`, `applyLang()` applying `lang`/`dir`/`data-lang` on `<html>`. Later tasks rely only on these names.

- [ ] Step 1: Extract catalogue + mechanism from `origin/pr-3`; fix brand `ڤولش`->`ڤوليش`, numerals to Latin digits, restore dropped clauses (404/offline/description entries) against English sources.
- [ ] Step 2: Port `test_ui_ar.js`; run it — expect failures on dual plural (n=2) and brand spelling before fixes.
- [ ] Step 3: Implement runtime gating: `VS.html` rewrite and `VS.t` return Arabic only when `VS.isAr()`; fix `VS.uiCount` dual via `Intl.PluralRules("ar")` "two" category for all units.
- [ ] Step 4: Persist `settings.lang` (DEFAULTS + normalizeSaved validation like accent), `applyLang()` in `applySettings()` before first `go()`, `mirrorLang()` + head-script pre-paint read, bilingual splash copy selected by mirror.
- [ ] Step 5: Wire `tools/build.py` (script order after `vs.js`, catalogue inline `{{UI_LOCALE}}` pattern from PR).
- [ ] Step 6: Run `node tools/tests/test_ui_ar.js`, `python3 tools/build.py`, `python3 tools/check.py`; record exact remaining gate failures (expected: R2 hits in `page.html` splash lines) for Task 4. Do not weaken the gate in this task.
- [ ] Step 7: Commit `feat(i18n): ...` logical commits.

### Task 2: Onboarding language step + Settings toggle + RTL CSS

**Files:**
- Modify: `app/js/views/start.js` (4 steps: language first), `app/js/shell-settings.js` (segmented lang row in `settings-lang`), `app/js/app.js` (setting handler lang branch, full re-render on switch), `app/css/base.css` (root `[lang=ar]` carve-out), `app/css/components.css` (switch thumb, level tile), `app/css/views/start.css`, `app/css/shell.css` as needed (icon flips, progress origins) — only through existing tokens/components.

**Interfaces:**
- Consumes: Task 1 `VS.t/VS.isAr/settings.lang/applyLang/mirrorLang`; existing patterns: level radio cards in `start.js`, `choice()`/`seg()` in `shell-settings.js`, `GLOBAL.setting` + `focusKey/restoreFocus` in `app.js`.
- Produces: Onboarding step 1 = language native-radio cards (English / العربية, each label in its own lang island), live re-render+focus restore on pick, draft gains `lang`, `finish()` writes `settings.lang`; Settings segmented English/العربية with immediate save + flip + re-render.

- [ ] Step 1: Read impeccable `reference/craft-floor.md` + `reference/onboard.md`; design the step with frontend-design/ui-taste discipline inside VOLISH tokens (one remembered thing: the two language cards in their own scripts, everything else quiet).
- [ ] Step 2: Failing checks first: extend/add node tests for draft round-trip with lang and settings default (en) for existing profiles.
- [ ] Step 3: Implement 4-step flow (progressbar valuemax/label/segments -> 4), default from `navigator.languages` only when no saved/draft value, live flip with focus restore.
- [ ] Step 4: Settings row + handler branch (flip lang/dir, mirror, close dialogs, full `VS.app.render()`).
- [ ] Step 5: RTL CSS: `:root[lang="ar"]` carve-out (no root rem rescale), body Arabic font with `[lang="en"]` island reset, switch thumb inline-start travel, level-tile direction, directional icon flip under `[dir="rtl"]`, progress-bar transform-origin, letter-spacing 0 for caps labels in Arabic.
- [ ] Step 6: Verify: build, check, node tests; manual keyboard walk of onboarding at 375px both languages.
- [ ] Step 7: Commit `feat(start)` / `feat(settings)` / `style(rtl)` logical commits.

### Task 3: Coverage holes + dynamic-string wiring + English islands

**Files:**
- Modify: `app/js/views/*.js` and `app/js/core/vs.js` toast/announcer strings, `app/js/views/shared.js`, `app/js/core/nav.js` as needed (port PR explicit `VS.t` hunks onto main versions, file by file); `app/data/ui-ar.json` (new/restored entries); `app/js/views/articles.js` (`.reading-body` island).

**Interfaces:**
- Consumes: Task 1 mechanism exactly as reported; PR explicit-wiring hunks via `git diff origin/pr-3^..origin/pr-3` per-file reference (do not cherry-pick blindly).
- Produces: No mixed-language dynamic strings at known sites: `in a row` streak, `Now`, `Shared with you`, toast `Error:/Warning:` prefixes, cards retry aria suffix, settings rail summaries through `VS.t` at render, word-view `contentTitle` guard (learner word never translated in tab title).

- [ ] Step 1: Write failing coverage assertions in `test_ui_ar.js` for each known hole (render-level or catalogue-key level, as the harness allows).
- [ ] Step 2: Port/fix wiring per site; add missing catalogue entries (MSA, logical order, Latin digits).
- [ ] Step 3: English islands: `.reading-body` and remaining English blocks get `lang="en" dir="ltr"` in Arabic UI; print/word-image sheets stay LTR English by recorded decision.
- [ ] Step 4: Native-MSA proofread pass over catalogue entries touched by this task (brand, shadda consistency, calques flagged by PR audit).
- [ ] Step 5: Run build/check/node tests; grep audit for remaining untranslated dynamic literals in touched files, list residuals honestly.
- [ ] Step 6: Commit `fix(i18n): ...` logical commits.

### Task 4: Gate redesign + decision docs + records

**Files:**
- Modify: `tools/check.py` (`check_arabic_display` R2: Arabic literals allowed only in sanctioned i18n homes — `app/data/ui-ar.json` data file, pinned `page.html` splash lines, existing D-019 homes; R1 stays fail-closed), `tools/tests/test_arabic_gate.py` (both-direction fixtures), `docs/DECISIONS.md` (2026-12-16 dated decision superseding D-019 no-toggle + 2026-12-13 Languages row), `docs/PRODUCT.md` (Principle 4 + Promise + Languages constraint), `AGENTS.md`, `docs/CONVENTIONS.md`, `docs/CONTENT.md` (surface table, Arabic glossary terms, celebration-copy note), `docs/architecture/routes-and-first-run.md`, `docs/design/first-run-and-about.md`, `docs/SPLASH.md` + `docs/architecture/database.md` (mirror count), `CHANGELOG.md`.

**Interfaces:**
- Consumes: Task 1 report of exact R2 failure lines; final mechanism/catalogue locations.
- Produces: Gate that fails on any new Arabic literal outside sanctioned homes and on `.arabic` interpolation regressions; docs consistent with shipped behavior (one home per fact).

- [ ] Step 1: Add failing gate fixtures (Arabic literal in a view must fail; literal in sanctioned home must pass; `.arabic` interpolation outside allowlist must fail).
- [ ] Step 2: Redesign R2 allowlist narrowly (file+needle pins, never whole-file exemptions for code files).
- [ ] Step 3: Amend docs per Global Constraints; mark anything not agreed as TBD; no invented D-number.
- [ ] Step 4: Run `python3 tools/build.py`, `tools/check.py`, `tools/seo_check.py`, arabic-gate tests.
- [ ] Step 5: Commit `feat(check)` + `docs` logical commits.

### Task 5: Visual + accessibility verification, independent review

**Files:**
- Create (evidence, gitignored or `tools/qa/` per repo practice): screenshots both languages.
- Modify: only fixes from review findings, in owning files.

**Interfaces:**
- Consumes: Tasks 1-4 complete on branch.
- Produces: `tools/screenshots.py` pass (English + Arabic seeded profiles if harness supports; otherwise served-page captures via browser tooling, disclosed), keyboard/focus walk, `lang`/`dir` DOM assertions, reviewer verdict.

- [ ] Step 1: Independent reviewer sub-agent (fresh session, skills loaded) audits diff vs this plan: correctness, security (escaping), performance, maintainability, compatibility (`file://`, offline, PWA), a11y (lang/dir, focus order RTL, live regions).
- [ ] Step 2: Screenshot matrix: 375/768/1024/1280, Light/Night, en/ar — onboarding, Home, Library, Settings, one activity, Arabic-mode English-content island.
- [ ] Step 3: Fix batch; re-run build/check/tests; re-screenshot changed screens.
- [ ] Step 4: Lead final verification in main session; report in Arabic (complete work, skills/agents/tools, key decisions, modified files, test results, limitations). PR #3 on GitHub remains open and untouched; branch `feat/arabic-interface` is NOT merged without founder say-so.
