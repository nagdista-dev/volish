# Documentation audit

**Scope.** Nine files: ARCHITECTURE, DESIGN, LEARN, PRODUCT, SEO-SETUP,
SEO-STRATEGY, SHARE, SPLASH and the Arabic notes file (now
[ROADMAP.md](ROADMAP.md), in English). I read the documents only, not the
code, so anything the docs cannot settle is listed in section 3.

**Assumption to confirm.** "Everything in English" is applied to the
**product** (every app screen, including onboarding) and to **all
documentation**. The Arabic marketing layer (`about.html` and the `/ar/`
guides) is kept: the SEO strategy exists to be found by people searching in
Arabic. See decision 1.

> **Status update 2026-12-29 (md-conflicts cleanup):** this file is the
> audit snapshot — §1 is history and is not rewritten. §2 items now carry
> a `Status:` line each, §3 V-items carry a verification status, and §4
> was updated to the current file split. An item stays open until a
> DECISIONS row closes it.

---

## 1. Fixed in the delivered files

| # | Contradiction | Files | Resolution (source of truth) |
| --- | --- | --- | --- |
| F1 | "Ships with no words" vs 30 bundled starter cards | PRODUCT, LEARN, ARCHITECTURE, SEO-STRATEGY | No word lists; five removable starter cards per level (30 total). PRODUCT and LEARN reworded. |
| F2 | Audience stated as A2–C1, B1–C1 and A1–C2 | PRODUCT, DESIGN, ARCHITECTURE | Designed around A2–C1; setup offers A1–C2. |
| F3 | "Data never leaves the device" and "no server" vs LanguageTool, Tatoeba, Google/MyMemory/dictionary auto-fill, the Votube worker and browser speech recognition | PRODUCT, ARCHITECTURE | Library, progress and notes stay on the device; optional features are named and send only what they need. This protects the promise from being called false. |
| F4 | Boot stages: `opening → words → plan → ready` vs `… → today → …` | SPLASH, DESIGN | SPLASH is the contract; DESIGN corrected to `plan`. |
| F5 | Menu groups: ARCHITECTURE "Study, Practice, Library, Progress, The app" vs DESIGN glossary "Keep" (and "never Library" as a group) with Progress inside Study | ARCHITECTURE, DESIGN | DESIGN wins: Study (ending with Progress), Practice, Keep, The app. **Superseded 2026-12-12:** the Menu overlay was deleted in the sidebar + More navigation change — there is no Menu and no Keep group. **Superseded again 2026-12-13:** the sidebar, bottom bar and More page were replaced by the margin — a rail from 1024px, a five-stop dock below it and the You page (`#/more`) — and groups now live in `VS.NAV` (rail Study / Your words / Explore with Settings pinned; You Plan / Explore / App / VOLISH). See DESIGN → The margin and ARCHITECTURE → Navigation. |
| F6 | Start screen: ARCHITECTURE shows a learner card with **Arabic country names** and "cards are never previewed"; DESIGN shows an English-only screen with a live first-word preview | ARCHITECTURE, DESIGN | DESIGN wins (it also satisfies D-019, which at audit time allowed Arabic in two places only; it now allows three, including the exported card image). **Confirm against `views/start.js` (V1).** |
| F7 | Home section order differed in three places | PRODUCT, ARCHITECTURE, DESIGN | Stage → capture strip → three shortcuts → recently added → utility group. **Superseded 2026-12-13 by the Home rebuild:** stage (next step + today's plan + goal) → Keep going doors → recently added → week, roadmap, backup (side column from 1200px); no capture strip. See DESIGN → design/home-and-layout.md. |
| F8 | Daily goal: "answers" (ARCHITECTURE) vs "answers plus new words met" (DESIGN, store) | ARCHITECTURE | Answers plus new words met today. |
| F9 | Routes table missing `#/articles`, `#/share`, `#/shared` (all used elsewhere) | ARCHITECTURE | Rows added. |
| F10 | Web-storage rule "exactly two touches … plus the theme mirror" vs SPLASH "count stays 4" vs DESIGN's sanctioned `volish-start-draft` | ARCHITECTURE | One wording: allow-list pinned by count; learner data never in web storage. **List the four touches (V3).** |
| F11 | `about.html` called "the only Arabic-first static surface" while `/ar/` hub and guides exist | DESIGN | Reworded: about.html and the `/ar/` pages are Arabic by design; the app is English-only. |
| F12 | SEO rule said "the app and about.html stay Egyptian", but the app is English-only | SEO-STRATEGY | Corrected. |
| F13 | URL count: "eight pages", 10, and 14 across SEO docs | SEO-STRATEGY, SEO-SETUP | 14 is current (12 hub/guide pages + app + about). The check loop now reads `sitemap.xml`, so the number can never go stale again. |
| F14 | Night blue: "keeps the light theme's blue (`#3653de`)" but light is `#2b48d6`; and "no pale blue fill ever" vs slate-blue `--note-soft` and `--paper` | DESIGN | Reworded: `#3653de` is the logo blue lifted for dark surfaces; the rule is "the action blue is never a tint"; cool neutrals are slate greys. |
| F15 | Theme listed under Settings → Basics but accents under Look | DESIGN | Theme moved to Look. |
| F16 | LEARN stale: "page is almost empty", id is the word itself, filter URL `#/?tag=`, shorter CSS order, `check.py` "validates data", "change `--brand` and the whole site changes" | LEARN | Rewritten to match the code as documented. |
| F17 | SHARE stale: "Words page", payload without `z.`/`u.` prefix, promise of "their own dialect" (auto-fill writes standard Arabic) | SHARE | Corrected; test widths now include 1024. |
| F18 | ARCHITECTURE tools table missing `build_guides.py`, `seo_check.py`, `indexnow.py`, tests; three different descriptions of `check.py` | ARCHITECTURE, LEARN | Table completed; one description of `check.py`. |
| F19 | "Opens with a double-click" vs a mandatory build step | ARCHITECTURE | The built `_site/index.html` opens that way. |
| F20 | PRODUCT omitted Articles, Votube, Pairs, Progress; repeated the D-019 paragraph twice | PRODUCT | Added; D-019 now stated once. |
| F21 | SEO roadmap listed finished work as to-do; baseline path `docs/marketing/…` vs `marketing/…`; SEO-STRATEGY keyword map had no offline page | SEO-STRATEGY | Updated. |
| F22 | Typos: "refuses it an origin"; "in this rebrand" repeated | ARCHITECTURE, SEO-SETUP | Fixed. |
| F23 | Roadmap ideas clashing with rules (Arabic greetings vs D-019, "wallet" for the onboarding card, confetti vs celebration policy, flags vs native select) | ROADMAP | Each resolved or flagged inside R1. |

---

## 2. Decisions that need you

Recommendation first; nothing below is applied to the docs until you agree.

1. **"Everything English" and the Arabic marketing layer.** *Recommend keep
   it.* The keyword map, the 14 URLs and the whole AI-visibility plan target
   Arabic queries. Dropping them removes the discovery channel.
   *Status (2026-12-29): closed — kept. The current rule lives in
   [CONTENT.md](CONTENT.md) → Languages by surface; the 2026-12-16
   in-app Arabic chrome (opt-in) changed the app side, not this layer.*
2. **Quick 5 loads 10 words** (ARCHITECTURE routes table). *Recommend change
   the code to 5.* A name is a promise; if 10 is better, rename to Quick 10
   everywhere (PRODUCT, DESIGN, the Menu). *(Follow-up, 2026-12-12: the
   Menu named here was deleted in the sidebar + More navigation change;
   the Quick 5 name now lives in PRODUCT, DESIGN and the Practice page.)*
   *Status (2026-12-29): closed — the shipped name stands. "Quick 5"
   counts minutes, not words: it is the 5-minute review of the 10 words
   that matter most (`VS.store.quickWords(10)` in `core/practice.js`).
   Glossary entry in [design/system.md](design/system.md); first-use
   wording synced in the routes table and `website/features.md`.*
3. **Arabic dialect greetings vs D-019.** *Recommend Latin-script greetings*
   (Ezzayyak, Shlonak, Keefak, Labas) with native-speaker review and
   gender-neutral forms. Alternative: amend D-019 with a fourth Arabic home.
   *Status (2026-12-29): still open (TBD) — recorded as proposed, not
   shipped, in [CONTENT.md](CONTENT.md) → Welcome greeting; D-019 now
   has four homes, so the amendment would be a further home.*
4. **Country flags.** *Recommend self-hosted SVG flags and an accessible
   searchable listbox.* Emoji flags do not render on Windows, and a native
   `<select>` cannot show images, so this amends DESIGN's native-select rule.
   *Status (2026-12-29): closed as shipped — the country/dialect pickers
   keep the accessible native `<select>` with a self-hosted SVG flag chip
   beside it (`VS.flagChip` in `views/start.js`); no emoji flags.*
5. **Onboarding celebration.** *Recommend one documented once-ever exception*
   to the celebration policy (small, reduced-motion safe).
   *Status (2026-12-29): closed as shipped — saving first run plays the
   one added-words celebration (`VS.celebrateAdded`, `views/start.js`); the
   celebration policy itself lives in design/motion-and-celebrations.md.*
6. **Naming.** *Recommend "learner card" for the onboarding card* and
   "Share VOLISH" for the share button. "Wallet" and "Share" already mean
   something else.
   *Status (2026-12-29): closed — "Share VOLISH" is the shipped label
   (`views/share.js`); the Wallet half was overtaken by the 2026-12-22
   Wallet → Pocket rename (DECISIONS). The onboarding card itself is
   the first-run preview in `views/start.js` (V1 below), not a named
   "learner card" surface.*
7. **Competitor claim "none of them has this".** *Recommend drop it.* Anki is
   free, open source and offline; the SEO guardrails forbid unverifiable
   comparisons.
   *Status (2026-12-29): closed — the claim appears nowhere in
   `website/` or live docs (grep hits only this audit line); CONTENT.md
   Claims keeps the guardrail.*
8. **Word of the day / Notes / Categories.** Word of the day: **decided
   2026-12-15** (see [DECISIONS.md](DECISIONS.md)) — an external daily word
   fetched live from Wiktionary's free, no-key feed, not the own-library
   spotlight sketched in ROADMAP R2. Notes index and tag management keep
   their R2 mappings; they overlap with shipped features.
   *Status (2026-12-29): closed — Word of the Day shipped as decided
   2026-12-15; Notes shipped as its own page (design/notes-page.md
   contract); tag filtering is Library behaviour, not a separate
   tag-management surface.*
9. **`about.html` dialect.** It is Egyptian while every other marketing page
   is clear MSA for all 22 Arab countries. *Recommend MSA-warm*, or accept
   Egyptian as a deliberate exception and say so.
   *Status (2026-12-29): still open — about.html is still Egyptian;
   recorded in [CONTENT.md](CONTENT.md) → Languages by surface.*
10. **Glossary gaps.** Add: Tricky (words missed 3+ times) vs "Words you mix up"
    vs Pairs (which is which?); Country (what the learner sees) vs dialect
    (what the code stores); Explore; Daylight/Lamplight (card-studio export)
    vs Light/Night (app theme); Quick 5.
   *Status (2026-12-29): partly closed — Quick 5 added to the glossary
   in design/system.md (2026-12-29) and the Rail groups row now matches
   `VS.NAV`; Tricky vs Words you mix up vs Pairs, Country vs dialect,
   and Daylight/Lamplight vs Light/Night definitions remain open.*
11. **Tagline.** Three variants exist (PRODUCT promise, SEO English line, SEO
    Arabic line). *Recommend one canonical pair in PRODUCT* reused by splash,
    manifest, Open Graph and the app.
   *Status (2026-12-29): still open (TBD) — the three variants are
   recorded in [CONTENT.md](CONTENT.md) → Examples and learning copy.*
12. **Documented design debt.** Yellow means memory only, yet the week card
    uses gold for today; celebration strips use green; the confetti layer sits
    above the dialog layer. Schedule them as one deliberate fix.
   *Status (2026-12-29): closed as sanctioned exceptions — the rain
   layer is the named `--z-rain` token above the dialog layer by design
   (design/design-system.md floors table, DECISIONS 2026-12-15 gate);
   today's gold count is documented in design/margin-and-practice.md
   under the memory meaning. No fix is scheduled.*
13. **"Made by Nagdista" in "the setup footer"** while the start screen hides
    the site footer. Name the exact element.
   *Status (2026-12-29): closed — CONTENT.md → Claims names all four
   homes exactly, setup footer included.*
14. **Settings sections.** ARCHITECTURE says "level & Arabic, sound, study,
    look, reset"; DESIGN says Basics, Look, App & data. Pick one list.
   *Status (2026-12-29): closed — the one list is the `SECTIONS` array in
   `app/js/shell-settings.js` (Language & level, Learning, Sound, Look,
   Online helpers, Your data & the app, Help & about, Start again);
   the routes table now lists it verbatim.*

---

## 3. Verify against the code

| # | Check | Why |
| --- | --- | --- |
| V1 | `views/start.js`: does it show a live word preview (DESIGN) or a learner card (ARCHITECTURE)? Any Arabic text left? | F6 assumed DESIGN. **Verified 2026-12-29:** live first-word preview (`previewWord`, its body an English LTR island) — DESIGN was right; ARCHITECTURE's learner-card/Arabic-country wording is gone. |
| V2 | `views/home.js`: order of capture strip and shortcuts (closed 2026-12-13: Home rebuilt, no capture strip) | F7. **Closed 2026-12-13** (see F7 supersession). |
| V3 | `tools/check.py`: name the four storage touches | F10. **Verified 2026-12-29:** the touches are the `volish-theme` / `volish-accent` / `volish-lang` first-paint mirrors (`core/db.js`, read in `page.html`), the one-off legacy-blob migration key (read + removed in `core/db.js`), and the sanctioned `volish-start-draft`; learner data itself is IndexedDB only. |
| V4 | Routes and views not in the docs: `#/explore`, `#/pairs`, the bookmarks-bar button, `core/share.js`, `views/pairs.js` missing from the load-order table, `views/*.js` list still names `stats` and `week` though both land on `#/progress` | completeness. **Verified 2026-12-29:** the routes table in `docs/architecture/routes-and-first-run.md` now carries the current surface list (incl. `#/pairs`, `#/today/*`, `#/split`, `#/quote`, `#/shadow`); `stats.js`/`week.js` land on `#/progress`; nav destinations live in `VS.NAV` (`core/nav.js`). |
| V5 | Is "More examples" (Tatoeba) switchable? PRODUCT says every network call is optional | F3. **Verified 2026-12-29:** no switch — it is fetched only when the learner taps "More examples" (`views/shared.js`), so the tap itself is the consent; nothing is sent unasked. |
| V6 | Are the five starter cards removable like any word? | F1. **Verified 2026-12-29:** yes — `seedStarters` copies them in as ordinary library words (`saveUserWords`), deletable like any own word. |
| V7 | `indexGroups()` group names | F5 — **superseded 2026-12-12:** `indexGroups()` was deleted with the Menu; group names now live in `VS.NAV` (`core/nav.js`). **Closed.** |
| V8 | `sitemap.xml` composition: 12 generated pages + app + about = 14 | F13. **Verified 2026-12-29:** built `_site/sitemap.xml` carries 14 `<url>` entries. |

---

## 4. One home per fact

Duplicated facts are where contradictions came from (the splash is described
in four files, the Arabic rule in four, Home in three). Keep one owner and link
from everywhere else.

| Topic | Owner | Others should |
| --- | --- | --- |
| What the product is, scope, principles, the English-immersion rule (D-019) | PRODUCT | link, never restate |
| Look, tokens, motion, components, glossary | DESIGN map + `docs/design/*` (tokens-and-type, system, design-system, teacher-marks, per-page contracts) | link; `AGENT-DESIGN.md` is the compressed agent summary of this contract |
| Copy rules, claims, labels and tone | CONTENT | link |
| Code structure, data, routes, tools | ARCHITECTURE map + `docs/architecture/*` | link |
| What the shipped app does (feature catalogue) | `website/features.md` (+ `website/facts.md` for checkable claims) | link; `docs/roadmap/*` holds only unshipped work |
| Boot sequence and constants | SPLASH | DESIGN and ARCHITECTURE keep one sentence plus a link |
| Sharing words | SHARE | link |
| Search, discovery, launch | SEO-STRATEGY (what) and SEO-SETUP (how) | link |
| Proposed, unshipped work | ROADMAP | move to the owner file when shipped |

Also recommended: a `DECISIONS.md` (D-016 and D-019 are cited but no log was
provided), a `CHANGELOG.md` instead of version stamps inside specs (v10, v20,
V4.1 are used inconsistently), and a short `README.md` index. `DESIGN.md`
links to a `features.md` that was not part of this set.
*Status (2026-12-29): all delivered — `DECISIONS.md` and `CHANGELOG.md`
exist, `README.md` is the index, and the feature catalogue is
`website/features.md`.*

---

## 5. Files delivered

`PRODUCT.md`, `LEARN.md` (rewritten); `ARCHITECTURE.md`, `DESIGN.md`,
`SHARE.md`, `SEO-STRATEGY.md`, `SEO-SETUP.md` (targeted edits, every other line
unchanged); `SPLASH.md` (no contradiction found, copied unchanged);
`ROADMAP.md` (new, English); this file.
