# Round 3 — Final Closeout & Lock-in (coordination)

Branch: `design-system-round-3` from `main` @ `b17fda2` (Round 2 merged FF + pushed; verified `git ls-remote` = `b17fda2`).
Owner: Lead Orchestrator (shared files single-owner: `app/css/tokens.css`, `tools/check.py`, build/CI config, docs).
Skills loaded: impeccable (doctor/detect), accessibility (WCAG 2.2/axe/keyboard), browser (MCP), design-system, frontend-design, performance.
User edit `.agents/product-marketing.md` (uncommitted) — untouched throughout.

## Baseline @ `b17fda2` (real output, 2026-12-15 restart-resumed)
- `python3 tools/build.py`: PASS — 0 errors, 41 warnings (sanctioned ratchets), SEO pass, 187 files.
- Contrast: worst text 4.72:1 (floor 4.5), worst focus 3.20:1 (floor 3.0).
- Fixtures: `tools/tests/test_design_tokens.py` OK. `node tools/tests/test_notify.js`: 158 checks OK (it is .js, not .py).
- CSS app+website: 743,080 B (matches Round 2 final `git ls-tree` sum — no discrepancy; the 733,683 B figure in the R3 brief does not appear in repo records, 738,625 B was the R2 *start*: 59a6e11).
- `node --check` all `app/js/**`: clean.

## Tasks (brief § → owner → status)
| # | Task | Owner | Status |
|---|---|---|---|
| A1 | Desktop-width identity: controlled-width BEFORE (620a010 pre-R1, 59a6e11 R2-start) vs AFTER at 390/768/1280/1600 light+dark LTR/RTL, headless Chrome explicit viewports | Orchestrator (harness) + V-visual reviewer | harness next |
| A2 | forced-colors, violet-light + all 18 accents contrast/states, print/PDF, reduced-motion — real captures | Orchestrator + a11y reviewer | pending harness |
| A3 | Live site check if URL exists (identify pipeline) | Orchestrator | pending |
| B | Warnings 41 → lowest truthful; convert shadow/duration literals provably, lower ratchets; og + boot literals disposition | Orchestrator (tokens/check single owner) | pending audit |
| C1 | Picker keyboard wrap decision (APG evidence) | Orchestrator + a11y reviewer | pending audit |
| C2 | ≤2px snaps review per site at widths | Orchestrator + visual reviewer | pending harness |
| C3 | Variant duplicates R3/R4/R8/R10 re-challenge | Orchestrator | pending audit |
| C4 | `tap-word-common` contract/document | Orchestrator | pending audit |
| D | Detector 9 specimen findings → principled exemption; doctor clean; mutation-test every gate rule | Orchestrator | pending |
| E | Perf (CSS/requests) + axe scan light/dark/RTL; dead CSS/JS removal (prove-before-delete) | Orchestrator + perf/a11y reviewers | pending |
| F | CI/pre-commit gate proven; contributor docs; docs↔code agreement script; tag `design-system-v1`; CHANGELOG; branch hygiene | Orchestrator | pending |
| P5 | Independent verification (author ≠ verifier) + fix loop | Reviewers | last |

## Evidence links
- Visual: `design-system/VISUAL_REPORT.md` (Round 3 section appended as captures land).
- Audits: `design-system/AUDIT.md` Round 3 section; `LEGACY.md` R3 rows.

## Next exact step
Phase 0 harness (headless Chrome widths 390/768/1280/1600 × light/dark × LTR/RTL for main screens at 59a6e11 vs HEAD) + Phase 1 audits A–E in parallel → merge findings → Phase 2 fixes.
