# Legacy Register — final statuses (2026-12-15)

| # | Item | Status |
|---|---|---|
| L-001 | print.css hex/radius → --print-* + --r-3 | **resolved (MIGRATED)** — lazy ratchet zero |
| L-002 | word-image.css 23 hex + 6 radius + rgb() → --studio-* + --r-1 | **resolved (MIGRATED)** hex/radius; alpha rgb() family + JS canvas THEMES/ACCENTS documented as the canvas twin (canvas cannot read var()) |
| L-003 | share.css #fff/5px → --qr-bg + --r-5 | **resolved (MIGRATED)** |
| L-004 | confetti calc(--z-dialog + 10) | accepted documented exception (celebrations strip fix owns it) |
| L-005 | website .final radius allowlist | accepted documented exception |
| L-006 | outline inventory 13 files | delegated rings verified; heading/copy-text cases **rewritten**; inventory itself stays warn-only by design |
| L-007 | ungated exact-token literals | **resolved (MIGRATED + gate)**: ~700 identical-value migrations; check.py exact-match gate for line-height/tracking/spacing. Off-scale literals (5px gaps tokenised as --gap-icon; 9/14/18px geometry) remain literal by documented decision — gate polices token-equal values only |
| L-008 | unused --studio-chip-bg | **resolved (DELETED)** |
| L-009 | night component rules in tokens.css | **resolved (MOVED)** to overlays.css/motion.css; .mark !important dropped (order wins) |
| L-010 | about.css + system.css !important | **resolved (REWRITTEN)** |
| L-011 | home.css width/height transitions | **resolved** goal/week → transform; mastery segments documented exception (widths are the data) |
| L-012 | mask-image pairing | **verified clean** (Audit D false positive; both sites pair -webkit-/standard) |
| L-013 | guide.css -webkit-overflow-scrolling | **resolved (DELETED)** |
| L-014 | website reset subset vs base.css | **accepted**: deliberate Arabic adaptations documented in site.css header + DECISIONS; loading base.css would need overrides for most rules |
| L-015 | 404/offline duplication | **resolved**: build splices 404's style into offline; gate now checks all 4 token blocks/file + print presence + first-paint metas in 4 files |
| L-016 | print hide-list ×3 (print/notes/overlays) | **open follow-up** (low): shared block move touches eager/lazy print timing; documented in Audit C P14; **status 2026-12-29: still open** — re-audit before scheduling |
| L-017 | 9 #id selectors | **open opportunistic** (migrate when touched; #view justified); **status 2026-12-29: superseded by R2-09 below (resolved — migrate + gate, recount 0)** |
| L-018 | .word-reset dead class | **resolved (DELETED)** + floor entries |
| L-019 | dead classes/keyframes strong list | **resolved (DELETED)**: .lang-switch .word-tags .muted .feedback.is-note .ai-in ancestor .votube-tile-xs, boot-rise + count-pop keyframes. .word-pop animation selectors verified LIVE (article.word-pop ancestor) |
| L-020 | dead sub-44 declarations | **resolved** for .seg/.check (now var(--tap)); .meaning-*/speak-btn floor-rescued declarations remain (harmless, noted) |
| L-021 | studio faces eager in fonts.css | accepted (unicode-range: no download until canvas use) |
| L-022 | duplicate components | **partially resolved**: states completed, .form-error unified, selected-treatment aligned, settings-card composes .card. Remaining follow-ups (documented, need product care): level-picker ×2 merge (P6), practice-desk/word-page component-home moves (P5), lookup-page home (P7), toast-action mini-system kept + states completed (P3), card-recipe copies on website (P8); **status 2026-12-29: level-picker merge resolved by R2-01 below; remaining P5/P7/P3/P8 follow-ups stand per the registers — verify before scheduling** |
| L-023 | studio infinite loops | accepted (working-state loops, reduced-motion covered) |
| L-024 | .word-manage-btn ghost doc | **resolved (doc fixed)** |
| L-025 | stats.js/start.js inline styles | open opportunistic (low); **status 2026-12-29: still open** (inline styles still present in both files — migrate when touched) |
| L-026 | JS .style. manipulations ×47 | verified dynamic geometry only — accepted |

## Fix-loop addendum (Phase 8 findings, commit b6f8dc8)
- Hover guards: 124 remaining unguarded rules wrapped (app+website+views); selector-multiset proof attached in session log.
- Pressed alignment completed: articles controls/save/topic-row and import .tok now logo-blue; toolbar (notes) and choice-card (print/ai2/studio) pale fills documented in-code as exceptions.
- `.lang-switch` emitter removed from tools/build_guides.py (V2 catch: CSS deleted, producer alive in 12 built pages → now 0).
- `.form-field.is-error` dead rule (added by orchestrator, caught by V2) deleted.
- Lazy four exact-match literals migrated (108) and gate extended to lazy surface; one residual fixed (print.go padding).
- Docs: --studio-chip-bg row removed; print-block hex count corrected (7 occ in 3 files, gate-blanked).

## Round 2 register (from re-audit A–E; statuses updated as work lands)

| # | Item | Decision |
|---|---|---|
| R2-01 | Level picker ×2 semantics | **resolved REWRITE** (cef3506) + V2/V3 PASS; behavior verified live (click/keyboard/save) |
| R2-02 | Dialect data/helpers in start view | **resolved MIGRATE** (cef3506) |
| R2-03 | Pressed-chip clones | **resolved** region-chip composes .chip; articles/tok aligned R1; remind-week aligned R1 (geometry variants intentionally local per Audit A R1) |
| R2-04 | pd/summary/feedback in activities.css | **resolved MIGRATE** (d2560be) |
| R2-05 | Word families in library.css; .word-memory dead | **resolved MIGRATE/DELETE** (3ab7c0c) |
| R2-06 | Lookup/remind/link-btn/add-line wrong homes | **resolved MIGRATE** (7fcb3b4) |
| R2-07 | Today rules in paths.css | **resolved MIGRATE** views/today.css (7fcb3b4) |
| R2-08 | .note-head collision | **resolved REWRITE** .note-sheet-head (37ccac1) |
| R2-09 | 18 ID-selector occurrences / 8 IDs | **resolved MIGRATE + gate** (9de4f68); V1 recount 0 |
| R2-10 | Print duplication 8 sites | **resolved MIGRATE** system.css floor (07eed75); V5 PASS |
| R2-11 | Dead emitted hooks + UNSTYLED_OK stale | **resolved DELETE** (37ccac1) — tap-word-common retained as test-asserted hook (evidence: test_tapwords.js:162) |
| R2-12 | Dock focus ring ~1.0:1 | **resolved** --hero-focus = 7.0:1 (37ccac1) |
| R2-13 | --focus-ring on --surface-2 2.88 | **resolved** 72% mix, gate pairs added, worst 3.20 (37ccac1) |
| R2-14 | Sub-44 residuals | **resolved** (37ccac1) |
| R2-15 | Forced-colors holes | **resolved rules** (37ccac1); visual emulation unverified (VISUAL_REPORT) |
| R2-16 | --print-faint 3.54 / LinkedIn night 2.90 | **resolved tokens** = 4.54 / 6.07 (37ccac1) |
| R2-17 | Off-scale clusters | **resolved per cluster** (4fd6f81): tokenized/snapped/kept with Audit D evidence |
| R2-18 | build_icons.py og literals | ACCEPTED (self-contained raster generator sampled from favicon.svg; not a style source) — documented, no change |
| R2-19 | Confetti z + .final radius warts | **resolved** --z-rain/--r-xl, allowlists deleted (4fd6f81) |
| R2-20 | Boot inline sync gaps | **resolved**: check_system_pages now verifies page.html boot inline hexes are exactly --paper/--ink (light+night) and VS_BOOT sweep/disc/fade equal --boot-sweep-dur/--boot-disc-dur/--boot-fade-dur; fixture (xi4) both directions |

## Round 3 addendum (2026-12-15)

| # | Item | Status |
|---|---|---|
| R3-01 | R2-11 tap-word-common retained as test-asserted hook | **resolved DELETE** (18b6c88): zero CSS/JS consumers since 5467801; retention was circular (test asserted the producer). Test repointed to behaviour. See DECISIONS D-012 |
| R3-02 | btn-good/btn-bad hover text 3.92:1 (detector D1, gate-blind) | **resolved RETUNE** (01c218b): hover mix 82%→95% soft (4.70/4.74 light, 6.28/6.43 night, computed) |
| R3-03 | Focus ring on soft grounds 2.79–2.99:1 (teal/rose/amber light) | **resolved RETUNE** (9fd3910): light mix 72%→80% (worst 3.26:1 matrix-verified) |
| R3-04 | provider-claude on own soft 3.94:1; violet-night hover label 4.61:1; ink-3/mark-soft night 4.53:1 | **resolved RETUNE** (9fd3910): #a54d2f (4.88:1 soft), #7760cc (4.85:1), night ink-3 #a8a59c (4.81:1); all now gated |
| R3-05 | Dead CSS/JS hooks (Audit D-E E1) | **resolved DELETE** (fc795f2): .start-level-card/code, .start-selectwrap forced block, bare .choice branches, VS._MAX_NOTE_BODY, .logo-anim + brand-mark-bar/-v hooks |
| R3-06 | .layout-opt has no tap floor (only choice fork without one) | **resolved FIX** (ce069e2): min-height var(--tap) |
| R3-07 | Gate artifacts: multi-token shadows warn, .32s misread as 32s, nested-calc durations leak | **resolved GATE-FIX** (850575f): G1/G2/G3 + fixtures (xx)-(xxii) |
| R3-08 | Mutation-test GAPs: negative letter-spacing, a11y presence blocks, system-page structure, VS_BOOT | **resolved FIXTURES + live mutation**: (xxiii)-(xxvii) fixtured; VS_BOOT live mutation proven (451≠450 fails, restored) |

Verified-clean negatives (Phase 1 + re-verified Phase 8): 0 transition:all,
0 float/table layout, 0 commented-out code, 0 orphan files, 0 duplicate
loads, 0 hex in enforced surfaces, 0 non-canonical breakpoints.
