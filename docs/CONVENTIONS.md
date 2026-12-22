# Conventions

How code and documents are organized in this repository. One home per fact:
[PRODUCT.md](PRODUCT.md) owns scope and principles, [ARCHITECTURE.md](ARCHITECTURE.md)
owns structure and data, [DESIGN.md](DESIGN.md) owns the visual system,
[CONTENT.md](CONTENT.md) owns voice and copy, [AGENT-DESIGN.md](AGENT-DESIGN.md)
owns how an agent builds UI, and [DECISIONS.md](DECISIONS.md) owns the decision
log. This file owns naming, file placement, code rules, testing and commits,
and links to the owners instead of restating them.

## Sources and generated output

- Edit sources under `app/` and `website/` only. Never edit `_site/` — it is
  written by `tools/build.py`.
- Reading pages are generated from `website/content/<lang>/<slug>.html` by
  `tools/build_guides.py`. Edit the fragments, not the generated HTML.
- The app ships with no learner words: the 30 starter cards and the Shelves
  catalogue (`app/data/shelves.js`, ready-made cards the learner adds by
  hand) are the only bundled words, and the learner's library stays on
  their device (see [PRODUCT.md](PRODUCT.md)).
  The word of the day is fetched live each day from a free external source,
  never bundled, and joins the library only when the learner adds it.

## Folder map (actual, not `src/` + `tests/`)

```text
app/css/            tokens → base → shell/components/overlays/forms → views → motion → system
app/js/core/        shared helpers: db, store, nav, practice, filters, autofill, speech, traps
app/js/views/       one file per screen; app/js/app.js is router + navigation + settings
app/data/           bundled data (starters, frequency list, articles)
app/fonts/, app/vendor/  self-hosted fonts and libraries (tools/vendor.py)
website/            about page, content fragments, facts/features/pricing, llms.txt, robots.txt
workers/votube/     the only server code (optional VoTube feed reader)
tools/              build, check, seo_check, guides, indexnow, screenshots, tests/
docs/               internal docs (not published)
```

## Naming

- One screen = one file: `app/js/views/<name>.js`, registered as
  `VS.views.<name>`, with its CSS in `app/css/views/<name>.css`.
- One global namespace `VS` (classic scripts; ES modules are blocked on
  `file://`). Shared things live in `app/js/core/` with one name each.
- Views use the design glossary for labels — Say "Learn", "Recall", "Your
  words", "Pocket", "Due"; never "Cards", "Review", "Deck", "Saved", "Overdue"
  ([design/system.md](design/system.md) → Words we use).
- Design tokens are purpose-named CSS variables in `app/css/tokens.css`
  (for example `--paper`, `--brand-fill`, `--r-lg`). No raw values in views.

## Code rules

- Plain HTML, CSS and JavaScript. No framework, no bundler, no npm, no CDN.
- One helper, one home: escaping, shuffling, storage, dates and filters live
  in `core/`. `tools/check.py` fails if a view re-implements them.
- Markup is built with `VS.html` template strings (auto-escaping). One click
  handler via `data-action`; no `onclick` in markup.
- Local first: no accounts, no server of its own. Any network call is
  optional, needs no account/key, sends only what the feature needs, and has
  a switch in Settings that says what it sends (see [PRODUCT.md](PRODUCT.md)
  → Local-first).
- Colours, radii, z-index and breakpoints only through tokens/canonical
  widths; sizes, spacing, fonts and shadows likewise by convention.
  `tools/check.py` enforces the first set per surface — app core fully
  (hex, radius, z-index, breakpoints, negative letter-spacing), website
  CSS the same with its two documented widths, the lazy four for
  z-index/breakpoints (hex/radius warn-only ratchet) — plus the a11y
  floors (44px tap, focus ring, reduced-motion/forced-colors blocks,
  contrast pairs). Sizes, spacing, font-family and shadows stay
  convention + review, not gate. Full table:
  [design/design-system.md](design/design-system.md) → The gate.
- Learning content stays English in both interface languages. A word's
  Arabic meaning is displayed in exactly four places: the Library word
  card's field, the lookup page, the card image exported from a word, and
  a Shelves catalogue card (bundled words only)
  (D-019, see [PRODUCT.md](PRODUCT.md)). App chrome in Arabic comes only
  from the sanctioned i18n homes — the catalogue `app/data/ui-ar.json`
  (data, excluded from the R2 code scan by name) and the pinned
  splash/skip-link lines in `app/page.html` (2026-12-16). The build fails on a new
  Arabic display outside them; R1 (`.arabic` interpolation) stays
  fail-closed.
- Comments explain why; names explain what.

## Core code rules (details in ARCHITECTURE.md)

- Read the header comment at the top of each file first — it explains why
  the file exists ([LEARN.md](LEARN.md)).
- Every view follows one contract: `start`, `render`, `mount`, `leave`,
  `actions`, `keys`. `render()` returns markup; `mount()` runs after it;
  `leave()` stops timers.
- Storage is two layers: `store.js` keeps state in memory so screens read
  and mutate it synchronously; `db.js` is the only IndexedDB engine and
  writes only changed records. Learner data never goes to web storage —
  `check.py` pins the few sanctioned touches by count (theme and language
  mirrors, first-run draft). See [architecture/database.md](architecture/database.md) → The database.
- Word identity: one English word per Arabic meaning. Progress follows the
  meaning; further meanings get a hidden stable variant id.
- Hash routes; filters live in the URL query, so any filtered list is
  bookmarkable. Old `#/words` links redirect to the Library.
- A saved word keeps only the fields the learner gave; auto-fill fills the
  empty ones and never overwrites.
- Vendored fonts/libraries are fetched by hand with `tools/vendor.py` and
  the result is committed. Icons regenerate with `tools/build_icons.py`
  after a `favicon.svg` change ([BRAND.md](BRAND.md)).
- IndexNow: run `tools/indexnow.py --submit` only after a deploy
  ([SEO-SETUP.md](SEO-SETUP.md)).

## Adding a screen

1. Add `app/js/views/<name>.js` (a `VS.views.<name>` object; see
   [architecture/learning-engine.md](architecture/learning-engine.md) → A view).
2. Add the file to `SCRIPTS` in `tools/build.py`.
3. Add its route in `app.js` → `parse()`.
4. Add its CSS to `app/css/views/`, reusing existing components and tokens
   ([AGENT-DESIGN.md](AGENT-DESIGN.md)).
5. Run `python3 tools/build.py` and test at phone width (375px) and desktop.

## Testing and verification

| Command | What it proves |
| --- | --- |
| `python3 tools/build.py` | rebuilds `_site/` and runs the checks |
| `python3 tools/check.py` | missing files, unstyled classes, duplicated helpers, design-token rules, Arabic-display gate, starter-card shape; also runs the unit tests in `tools/tests/` |
| `python3 tools/seo_check.py` | metadata, canonical, hreflang, sitemap, JSON-LD, links, discovery files |
| `node tools/tests/test_traps.js` | every usage trap catches its own mistake and leaves good English alone |
| `python3 tools/screenshots.py` | phone / tablet / desktop screenshots of every screen (required for visual changes, at the widths and themes in [AGENT-DESIGN.md](AGENT-DESIGN.md)) |

Unit tests live in `tools/tests/` (store, db, traps, ai-prompt, paths, pairs,
sessions, boot, celebrate, votube, worker, tapwords, arabic gate, i18n).
`build.py` and `check.py` run on every commit; `seo_check.py` only when
guides or metadata changed, and `test_traps.js` only when usage traps
changed. Visual and interaction changes also need the manual keyboard,
focus and both-theme checks in [AGENT-DESIGN.md](AGENT-DESIGN.md).

## Commits

Adopted 2026-12-13 (founder delegation; replaces the looser historical
style, which stays untouched in old history):

```text
<type>(<optional scope>): <imperative description in English>
```

Types: `feat` user-visible feature · `fix` bug fix · `docs` documentation
only · `style` formatting or visual-only change · `refactor` restructure
without behaviour change · `test` tests only · `build` build, tools or
CI · `perf` performance only · `chore` maintenance. Scope is the area when
it helps (`docs(design)`, `feat(paths)`, `fix(check)`). Subject is one
imperative phrase (lowercase start, no trailing period, aim ≤72 chars).
Add `!` before the colon for a breaking change. Body explains why when the
subject does not, and references the decision or audit item when one
applies. One logical change per commit. No enforcement script for now —
whoever commits (human or agent) checks this format before committing.

## Documents

- All files in English. Mark anything not agreed or not in the repository
  as `TBD` instead of inventing it.
- Keep one home per fact and link from everywhere else
  ([DOCS-AUDIT.md](DOCS-AUDIT.md) §4). When a proposal in
  [ROADMAP.md](ROADMAP.md) ships, move its rules into the owner file and
  delete it from the path.
- Record outcomes of decisions in [DECISIONS.md](DECISIONS.md) with a date.
- User-visible changes: add a line to [CHANGELOG.md](../CHANGELOG.md).
