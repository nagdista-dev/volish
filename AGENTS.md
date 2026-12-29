# AGENTS.md — VOLISH

VOLISH is a free, open-source, local-first learning workspace for Arabic
speakers learning English vocabulary: the learner adds words, the app fills
in definitions, examples and pronunciation, teaches each word, and brings it
back on spaced days (1, 3, 7, 14, 30, 60) until it stays. No account, no
ads, no analytics; words and progress stay on the learner's device in
IndexedDB, and the app works offline as an installable PWA. Plain HTML, CSS
and JavaScript — no framework, no bundler, no npm.

## Non-negotiable rules

- Learning content is English everywhere in the app, in both interface
  languages; the chrome follows the learner's choice (Arabic MSA
  pre-selected at first run for a new learner, English available there
  and in Settings; existing learners stay in English until they switch).
  The Arabic meaning of a word is displayed in exactly four places: the
  Library word card's 'In Arabic' field, the word/selection lookup page
  when the learner opens it (Arabic primary there, English definition
  secondary below), the card image exported from a word (the
  learner's Arabic meaning on the card; the rest of the image stays
  English), and a Shelves catalogue card (a bundled word's gloss in
  clear Modern Standard Arabic beside its English definition; the
  learner edits it in the Library after adding) (docs/PRODUCT.md
  Principle 4; management decisions D-018, D-019 as amended 2026-12-16
  and 2026-12-22).
  `python3 tools/build.py` (which runs tools/check.py) enforces this — a
  new Arabic display outside the sanctioned homes (the catalogue
  `app/data/ui-ar.json` and the pinned splash lines) fails the build on
  purpose.
- Edit sources under `app/` and `website/`, never generated files (`_site/`;
  generated guides come from `website/content/` fragments).
- Design tokens only (`app/css/tokens.css`) — values, typefaces and
  identity are fixed; composition and layout are free to redesign when
  bad. Pages, not boxes: screens are pages on the desk ground; cards are
  for discrete items only. See [docs/AGENT-DESIGN.md](docs/AGENT-DESIGN.md).
  Design on Arab identity for all Arabs (identity test in
  AGENT-DESIGN.md).
- Local first: no accounts, no CDN, no server of its own. Any network call
  is optional, sends only what the feature needs, and has a Settings switch.
  Free forever: no ads, tracking, subscriptions or paid features.
- One helper, one home: shared logic lives in `app/js/core/`.
- Mark anything not agreed or not in the repository as `TBD` in docs.
  Do not invent it.

## Skills — load automatically, do not wait to be told

The founder should never have to name a skill. At the start of every
task, match the task to the available skills and load the match with
the skill tool before acting. Standing matches:

- **Any UI design work** (design, redesign, critique, polish, audit,
  layout, typography, motion, accessibility pass) → `impeccable`
  (plus `accessibility` / `performance` / `frontend-design` when the
  task is specifically that). Impeccable non-negotiables: run its
  `context` once per session (never rerun it), read `craft-floor.md`
  immediately before any UI edit, looks before code (the user picks
  the visual direction on the decision page for new/replacement
  worlds — never offer directions in chat first), verify rendered
  pages at real shipped sizes with screenshots.
- **Visual verification at exact viewports, driving a real browser,
  screenshots for design work** → `playwright`: check `npx` first,
  use the wrapper `~/.agents/skills/playwright/scripts/playwright_cli.sh`,
  snapshot before referencing elements, `resize` to the target width
  before screenshots, and seed real app state via `eval` when a screen
  needs it. Use the in-app `browser` skill when the pane width suffices
  or when showing files to the founder.
- **A multi-step spec or requirements before code** → `writing-plans`
  (bite-sized tasks, each with its own test and commit).
- **Anything else:** scan the available skill descriptions first; if
  one clearly matches, load it before acting. A skill already loaded
  this session is not reloaded. When a skill and this file disagree
  on VOLISH rules, this file and DESIGN.md win.

## Build and check

```bash
python3 tools/build.py     # rebuild _site/, then run the checks
python3 tools/check.py     # rules gate + unit tests in tools/tests/
python3 tools/seo_check.py # only when guides/metadata changed
node tools/tests/test_traps.js  # only when usage traps changed
python3 tools/screenshots.py   # required for visual changes (see AGENT-DESIGN.md)
```

## Read before each kind of task

| Task | Read first |
| --- | --- |
| Any UI work (page, component, style) | [docs/DESIGN.md](docs/DESIGN.md) + [docs/AGENT-DESIGN.md](docs/AGENT-DESIGN.md) |
| Copy, labels, messages, tone | [docs/CONTENT.md](docs/CONTENT.md) (+ the glossary in DESIGN.md) |
| Product scope, principles, out-of-scope | [docs/PRODUCT.md](docs/PRODUCT.md) |
| Structure, data, routes, tools, boot | [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) (+ [docs/SPLASH.md](docs/SPLASH.md) for boot, [docs/SHARE.md](docs/SHARE.md) for sharing, [docs/BRAND.md](docs/BRAND.md) for the logo) |
| Writing or changing code, tests, commits | [docs/CONVENTIONS.md](docs/CONVENTIONS.md) + [CONTRIBUTING.md](CONTRIBUTING.md) |
| A new or changed decision | [docs/DECISIONS.md](docs/DECISIONS.md); unshipped proposals go in [docs/ROADMAP.md](docs/ROADMAP.md) |
| SEO, discovery, launch | [docs/SEO-STRATEGY.md](docs/SEO-STRATEGY.md) + [docs/SEO-SETUP.md](docs/SEO-SETUP.md) |
| Learning the codebase | [docs/LEARN.md](docs/LEARN.md) |

## Local marketing memory (TikTok)

TikTok/marketing work is local-only in the gitignored `marketing/` folder; read
[marketing/MEMORY.md](marketing/MEMORY.md) first (state, rules, decisions, playbook, ideas,
hashtags). It is not part of the app build.

Ground rules: [CONTRIBUTING.md](CONTRIBUTING.md). Product principles:
[docs/PRODUCT.md](docs/PRODUCT.md). `CLAUDE.md` points here.
