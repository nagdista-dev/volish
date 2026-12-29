# Round 2 — Completion & Hardening (coordination)

> **Archived 2026-12-29.** Executed against the code of its day; current decisions live in docs/DECISIONS.md. Do not execute steps against current code without re-audit.

Branch: `design-system-round-2` from `main` @ `59a6e11` (Round 1 merged + pushed, verified ls-remote).
Owner: Lead Orchestrator (shared files: tokens.css, tools/check.py, build config, docs — single owner).

## Baseline (recorded 2026-12-15, pre-Round-2, HEAD 59a6e11)
- `python3 tools/build.py`: PASS — check 0 errors, 13 warn (outline inventory only), SEO pass.
- Contrast: worst text 4.72:1, worst focus 3.07:1 (matches Round 1).
- Fixtures: test_design_tokens PASS.
- CSS (app+website, working tree): 738,625 B / 38 files.
- Impeccable doctor: 4 route findings (product-schema-legacy, design-md-dead-path, design-md-sprawl, hook-not-installed) + 1 mention (design-md-coverage). Round 2 brief explicitly asks to fix all → route items authorized this turn. Plan: dead-paths edit → design-compact --write (brief = consent) → hooks on → PRODUCT.md schema migration from existing text only (no invented claims). Re-run doctor until clean (coverage addressed by compact map + normative summary sections in docs/design/* already; verify what doctor accepts).

## Task list (owner, status)
| # | Task (brief §) | Owner | Status |
|---|---|---|---|
| A | Level+Dialect picker merge (ONE component each); rescan behavioral duplicates | Orchestrator (audit A) | DONE cef3506 — native-radio variants card\|rail + core dialect select; behavior verified live (click/keyboard/save). Duplicates register R1–R11 in AUDIT; cheap merges done (region-chip compose), rest documented with reasons |
| B | Relocate .pd-*/.summary/.word-* to shared homes; rescan views; docs agree | Orchestrator (audit B) | DONE d2560be/3ab7c0c/7fcb3b4 — P0–P5 incl. lookup.css/today.css split; decl-multiset proofs per commit |
| C | 18 ID-selector occurrences → classes/data-*; JS hooks migrated first; gate rule | Orchestrator (audit C) | DONE 9de4f68 — zero ID selectors in CSS; gate enforced + fixtures |
| D | Print hide-list single source; verify print/studio/share | Orchestrator (audit C) | DONE 07eed75 — system.css floor; V5 PASS |
| E | Gate rules: font-size, font-family, box-shadow, IDs, !important, durations/easings; confetti wart fixed (--z-rain); bidirectional fixtures; warnings → sanctioned list | Orchestrator (audit D) | DONE b6a2152 + fix loop — 43+ fixture cases pass; warnings = sanctioned ratchets (41 lines: outline 13, shadow composites 29decl/17files, durations 26decl, lazy pure 4) |
| F | Off-scale literals per cluster; exceptions re-validated | Orchestrator + F1/F2 builders (audit D) | DONE 4fd6f81 — tokenized/snapped/kept per Audit D table; .final→--r-xl; mastery kept (evidence); website reset kept + 3 drifts synced |
| G | Visual harness + BEFORE/AFTER; /impeccable doctor clean | Orchestrator | DONE — doctor "No drift found"; BEFORE/AFTER 20-frame sets + 42-file width matrices; V4 comparison in VISUAL_REPORT.md |
| P4 | Documentation sync (DESIGN_SYSTEM, docs/DESIGN family, DECISIONS, CHANGELOG, style-guide, how-to-add + do-not-reintroduce) | Orchestrator | DONE 2613d6f (+fix-loop doc nits) |
| P5 | Independent verification ×6 reviewer axes + fix loop | Reviewers V1–V6 | DONE — V1/V3/V5/V6 PASS first pass; V2 PARTIALs fixed+re-verified PASS; V4 re-run after AFTER capture |

## Evidence
- Visual: design-system/VISUAL_REPORT.md (BEFORE/AFTER sets; gitignored capture dir tools/.visual-r2/ + committed key frames TBD)
- Audits: design-system/AUDIT.md Round2 section; LEGACY.md new rows.

## Next exact step
Phase 1 audits (R2-A..E) → merge → Phase 2 structural.
