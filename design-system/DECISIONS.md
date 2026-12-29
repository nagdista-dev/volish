# Decisions — Design System Unification

## D-001 (2026-12-15) Brand: preserve, do not reinvent
Repo already pins identity (docs/DESIGN.md): Arab school desk, `--logo-blue #2b48d6` pinned stage, one accent at a time, yellow=memory, green/red=right/wrong, Night lamplit desk. Generic prompt Rule 5 applies: infer most-used/canonical, refine only. Rejected: new palette/fonts (would violate AGENTS.md "never invent a new look").

## D-002 Token source of truth already exists — extend, don't duplicate
`app/css/tokens.css` is the single source (501 lines, layered surfaces/text/brand/type/spacing/radius/shadow/motion/layout/z). The generic "create a token layer" is satisfied by auditing/extending this file. Rejected: parallel `design-system/tokens.css` (would create two sources of truth — the disease being cured).

## D-003 Coordination files location
Prompt requires `design-system/{PROGRESS,DECISIONS,TOKEN_REQUESTS,AUDIT,LEGACY}.md` + root `DESIGN_SYSTEM.md`. Repo convention is `docs/` + one-home-per-fact (CONVENTIONS.md). Resolution: `design-system/` holds *process/audit* artifacts for this unification only; canonical system docs stay in `docs/DESIGN.md` + `docs/design/*`; root `DESIGN_SYSTEM.md` will be a thin index pointing to canonical docs, not a duplicate competing source. TBD: whether design-system/ is kept or folded into docs/ at the end (orchestrator decides at Phase 7, recorded here).

## D-004 Enforcement extends tools/check.py, no new tooling
Repo forbids npm/bundler. Stylelint/ESLint (§Phase 6 generic) rejected; instead extend `tools/check.py` gates (sizes/spacing/font-family/shadows currently convention-only per CONVENTIONS.md:66-68) — that's the real residual debt. Verified by running check.py, not assumed.

## D-005 Branch + commits
Branch `design-system-unification`. Small commits per CONVENTIONS format `<type>(scope): imperative`, build after each merge. Unrelated pre-existing `.agents/product-marketing.md` edit stays uncommitted/out of scope.

## D-006 Execution split: builders for migrations, orchestrator for shared files
674 zero-change migrations delegated to 3 builder sub-agents with disjoint file ownership (S1/S2/S3), reviewed by orchestrator (byte-identical-under-expansion proof over all 34 CSS files + full build per slice). Shared files (tokens.css, check.py, build.py) and state fixes stayed with the orchestrator as single owner. Accepted builder judgment calls (identical values): clamp() interiors tokenised, `1.70`→`--lh-arabic`, mini-mock spacing migrated (font-sizes untouched by design).

## D-007 Gate shape: exact-match, not blanket bans
The new gate fails a raw value only when it equals a token exactly (line-height/tracking/spacing, enforced surfaces). Off-scale literals remain by decision: snapping 5/9/14/18px geometry to the grid is a visual change with no product reason, and blanket px bans would force hundreds of one-off tokens. Font-size/font-family/shadows stay convention+review (documented gate limits).

## D-008 Corrections to audit claims (evidence over sub-agents)
- L-012 mask-image: both sites already pair -webkit-/standard (Audit D wrong).
- Toast "undo stamp missing": deliberate (`vs.js` "Undo: no stamp") — no change.
- `.word-pop` animation selectors: live (article.word-pop ancestor exists).
- `.ar-pick-opt` pressed-rule gap: not a bug (is-first semantics, no aria-pressed) — left.
- Screenshots tool captures boot splash on parent commit 620a010 too — environment issue, not a regression; style guide verified via direct Chrome screenshot instead.

## D-009 Website reset subset kept
site.css's reset subset diverges from base.css deliberately (Arabic body voice, lh-guide, 68ch, header scroll-padding, smooth scroll). Loading base.css would require overriding most of it. Kept + documented in site.css header. design-system/ itself is kept as the unification record (D-003 TBD resolved: keep, it is process history, not a second system doc).

## D-010 (Round 3) Level picker: keep native radios, no wrap restoration
Audit C1 evidence: both variants are label-wrapped native `input[type=radio]` (core `VS.levelPicker`, started native at start, profile rail converted Round 2); no keydown handler touches them. APG prefers native semantics where they exist; wrap/Home/End are pattern guidance for custom widgets, not WCAG requirements. Parity: wallet radios also native-no-wrap; wrap stays only on genuinely custom widgets (profile tabs, filtered dialect list). Screen-reader checked state cannot drift with native inputs. Rejected: restoring the old radiogroup wrap (would create a third bespoke keyboard model for one widget; cost is bounded at 6 stops with Tab re-entry).

## D-011 (Round 3) Contrast: expanded gate + three minimal retunes + documented exclusions
Full 9-accent × light/night matrix (script, Audit A2 pairs): every text pair ≥4.5 already except provider-claude on its soft (3.94). Light `--focus-ring` mix 72%→80% (worst soft ground 2.79→3.26). Retunes: night `--ink-3` #a3a097→#a8a59c (ink-3/mark-soft 4.53→4.81), light `--provider-claude` #bc5835→#a54d2f (3.94→4.88 on soft), violet-night `--brand-fill-hover` #7b63d2→#7760cc (4.61→4.85). All expanded pairs now gated in `check_a11y_floors`. Deliberately ungated: `--mark`/`--line-soft` decorative grounds (1.30/1.79; text on them gated), night `--brand-fill` fills (2.36–2.95; labelled, `--chart-brand` gated instead), `--focus-ring` on `--brand-fill` (ring sits outside the fill; adjacent ground is the surface). Worst over expanded set: text 4.69:1, focus 3.26:1.

## D-012 (Round 3) tap-word-common deleted, not documented
Audit C4: producer in `VS.ui.tapWords` with zero CSS rules and zero JS consumers since the articles rebuild (5467801) removed its quieter-underline rule; Round 2 retained it only because the test asserted the producer string (circular). Deleted with its stale comment; test repointed to behaviour (tappable + is-single, dead class absent). The named hook already exists (`data-action="word-pop"` + `data-word`).
## D-013 (Typography) Slashed zero: KEEP — it is the font's only zero, by design
Evidence: no `font-feature-settings` in app/website CSS; fontTools on both shipped Atkinson files (latin/latin-ext): GSUB features = ccmp/frac/locl/pnum/tnum only, glyphs named *zero* are `zero` + `zero.tf` (tabular advance, same outline); canvas "0" widths identical under `"zero" 0/1/default (25.92px @40px). There is no CSS path to an unslashed zero. Rejected (b) digits-only override via unicode-range: IBM Plex Arabic files contain no U+0030 glyph (arabic subset verified); Bricolage digits are an opsz display grotesque — a match would need a new vendored subset file, render digits at the wrong weight in 600/700 contexts, risk CLS on every numeral, and reintroduce the 0/O/l/1 confusion Atkinson Hyperlegible Next was chosen to prevent (docs/design/tokens-and-type.md). `tabular-nums` uses the font's native `tnum` and stays, restricted to aligning contexts (D-017). `slashed-zero` property is a no-op here and must not be used (added to the Phase 4 gate).

## D-014 (Typography) Semantic roles over the existing scale; flat, one size per role
Roles defined in design-system/TYPOGRAPHY.md Phase 2 (display/page-title/section/card/item/body/secondary/caption/label/badge/control/numeric + named display-hero/title/title-compact/word-hero/greeting). Base h1/h2/h3 already encode page-title/section/card correctly (30/24/20) — the drift lives in per-component overrides, which Phase 3 deletes rather than retunes. Section becomes flat 24px at every width (was 20 flat, or 20→24 stepped on home/add): rejected stepping (a role with two sizes invites the next inversion) and rejected 20-flat (mobile sections would equal card titles). `--text-2xs` retired (identical value to `--text-xs`; 59 sites remap, zero visual change) — one token per size. `--lh-155` retired: its 43 sites remap to their role's leading (body relaxed / secondary+caption 145). Rejected: new intermediate sizes (17/20/24 already step the chain; weight carries item-vs-body).

## D-015 (Typography) Home greeting takes page-title treatment; stage h1 stays the h1
Measured: `.home-hello` 17px@390/20px@≥600 < section h2s 20/24px — the salutation reads as the page title but sizes below every section. Options: (a) swap semantics (greeting becomes h1, stage headline demoted) — rejected: stage headline is the actionable status and the labelledby target of plan sections; surgery on home.jsrefs. (b) greeting at page-title size (30/700/lh-word) as a <p>; stage h1 keeps its display clamp (≥32.5px @360) so the one h1 remains the largest text on the page. Chosen (b): perceived hierarchy fixed, semantics untouched, no JS change.

## D-016 (Typography) Labels are not headings; headings take heading sizes
Adjudicated per site from the role map. Converted h2→label <p> (section keeps its name via aria-label): home today-plan aside (13px), practice kicker (13px), More-page group titles ×5 (13px), pairs detail micro-heads (13px), articles rail titles (15px), guide toc (17/19px), website footer column heads (15px). Promoted to full heading roles: progress chart titles (17px h2 → h3 card-role under the 24px headline h2 — demotion is structurally correct, charts are subsections), word-page chapters (17px@390 → section 24), data h3 rows stay headings at card role… (data-row h3 17px → card 20px via base h3, override deleted), votube permission h2 → section, AI-panel h3s in notes (15px) → h2 card role, studio block heads → label or card per markup. Heading semantics fixes: F1 notes editor gains an sr-only h1 (shell-h1 removal bug left 0 exposed h1); F2 print answer-key h3→h2; F3 article body first-heading level clamped in JS (content h3 before any h2 renders as h2). User note-body headings remain content-defined (the writer's own outline — documented, not an app defect).

## D-017 (Typography) tabular-nums only where values align; line-heights fold into roles
84 sites classified: KEEP on counters/counts that change (nav counts, chip-n, activity count, goal/step numbers), stat blocks, timers/practice meters, table/list numeric columns (level codes, frequency), boot ruler (visual ruler alignment). REMOVE from prose: page-head hint <b> (dates/counts inside sentences), meta lines, dates. Line-height literals (80): each remaps to its role's leading (1.35→145 caption or tight heading by element; 1.2→role lh; 1.1→lh-display; 1.15→tight/compact; 1.65→--note-leading token or relaxed; singletons per site) — no new lh tokens; role-central literals only where a named role defines its tuple (word-hero lh-none replaces 1.02). Gate: raw line-height values outside an allowlist of role definitions fail (Phase 4).

## D-018 (Typography) Floors: 12px everywhere, 16px mobile controls; print bumps to 9pt
Runtime audit: <12px exists only in the about mini-mock (documented decorative miniature exception, already allowlisted) and the print sheet (11.33px = 8.5pt `.85em` relatives). Print `.85em` meta scales bump to `.9em` (9pt = 12px) — paper keeps density, floor holds; 9pt size-small already = 12px. Boot-node numerals clamp floor 10px→12px. Mobile controls: the four sites losing to forms.css:82 (ai-row-fields, lib-sort select, share-tag select, wallet dest/pick selects at 15px) take the control role (17px) via specificity-correct rules, not another media patch. Wallet Show/Sort clipping fix is layout (picks get their own rows / select min-width at ≤599px), never smaller type; wallet keep/search + Add placeholders that exceed their fields get fit-shortened wording (logged copy-for-fit changes).
**Status note (2026-12-29):** superseded wording — the live floor is 13px for learner-facing text with 12px reserved for badge numerals (docs/design/tokens-and-type.md → Type); this decision's print/boot specifics stand as history.

## D-019 (Typography) display tiers named, not merged
`--text-3xl` = display role (website h1s, activity summary, votube channel). `--text-display` = display-hero (first-run welcome only) and `--text-title` = title (first-run step titles only) stay as named single-surface roles. Rejected merging the clamps: shrinking the app's opening welcome to the marketing clamp, or inflating every marketing hero to 56px, are both worse than naming the exception. Home stage h1 and reading-title remap to `--text-3xl` (their bespoke clamps deleted; ≤599px 2xl step on summary deleted — the clamp is the fluidity).

## D-020 (2026-12-29) Identity fixed, design free — supersedes D-001's rationale
D-001's identity preservation stands (palette/fonts/marks are the brand), but its cited reason — AGENTS.md "never invent a new look" — was replaced on 2026-12-29 by founder ruling (docs/DECISIONS.md, 2026-12-29 row): token values, typefaces/roles, breakpoints, teacher's marks and brand geometry stay fixed, while composition, layout, hierarchy and component structure are free to redesign whenever the current shape is bad. D-001's rejected alternative (new palette/fonts) remains rejected on identity grounds, not on a no-new-look ban.

