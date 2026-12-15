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
| A1 | Desktop-width identity: controlled-width BEFORE (620a010, 59a6e11) vs AFTER at 390/768/1280/1600 light+dark LTR/RTL, headless Chrome CDP | Orchestrator (harness) + V-visual reviewer | IN PROGRESS — harness v2 seeded captures at /tmp/opencode/r3/caps (pre620 done, r2start+head finishing; r2start night+head violet-390 recapture via UI clicks) |
| A2 | forced-colors, violet-light + all 18 accent combos contrast/states, print/PDF, reduced-motion | Orchestrator + a11y reviewer | contrast matrix DONE (9fd3910); forced/reduced/violet/print captures in harness specials |
| A3 | Live site: https://volish.nagdista.com (Pages on push to main, pages.yml) | Orchestrator | pipeline identified; live check after merge |
| B | Warnings 41 → 39 lines (composites 29→26 decls, durations 26→22); og keep-with-reason; boot already gated | Orchestrator | DONE 850575f (Tier1+Tier2+G1/G2/G3, wallet ring fix) |
| C1 | Picker keyboard: KEEP native radios (D-010) | Orchestrator + Audit C | DONE (decision recorded; keyboard test in verification) |
| C2 | ≤2px snaps: all 14 keep (Audit C code-level + captures) | Orchestrator + visual reviewer | DONE per Audit C; visual confirm in A1 diff |
| C3 | Variants R3/R4/R8/R10 keep with reasons; docs subsection + .layout-opt floor | Orchestrator | DONE ce069e2 |
| C4 | `tap-word-common`: DELETE (no consumer; D-012) | Orchestrator | DONE 18b6c88 |
| D | Detector: fixed product hover defect + specimen-local; 0 anti-patterns, doctor clean (01c218b). Mutation fixtures (xxiii)-(xxvii) + live VS_BOOT mutation (8ca7551) | Orchestrator | DONE |
| E | Dead CSS/JS E1 deletions (fc795f2); axe sweep script written (/tmp/opencode/r3/axe.py) run after captures; perf sizes in VISUAL_REPORT | Orchestrator + reviewers | axe pending captures |
| F | CI workflow + pre-commit (1631586; run 49635972576 completed success on branch push); docs sync (ce069e2); tag + branch hygiene at merge | Orchestrator | CI DONE; tag/hygiene at closeout |
| P5 | Independent verification (author ≠ verifier) + fix loop | Reviewers | last |

## Evidence links
- Visual: `design-system/VISUAL_REPORT.md` (Round 3 section appended as captures land).
- Audits: `design-system/AUDIT.md` Round 3 section; `LEGACY.md` R3 rows.

## Next exact step
Captures finishing (head night/toast/style-guide; r2start night recapture via UI clicks — reload-based theme switch raced at 59a6e11). Then: hash-verify night/violet frames, pixel-diff BEFORE/AFTER pairs, write VISUAL_REPORT Round 3 section, run axe sweep (/tmp/opencode/r3/axe.py), copy key frames to design-system/visual-r3/, verification reviewers (4 axes), fix loop, CI on push (done: run 49635972576 success), merge to main + tag design-system-v1 + live check + branch hygiene.
