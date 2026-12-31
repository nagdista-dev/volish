# VOLISH — agent instructions

- Stack: plain HTML, CSS and JavaScript. No framework, no bundler, no npm.
- Build: `python3 tools/build.py` (rebuilds `_site/`, then runs checks).
  Never edit generated files under `_site/`; edit sources in `app/` and
  `website/`, then rebuild.
- Check only: `python3 tools/check.py`. SEO check only when guides or
  metadata changed: `python3 tools/seo_check.py`.
- Design contract: `docs/DESIGN.md`; values only from `app/css/tokens.css`.
- Data: words and progress live on the learner's device in IndexedDB
  (`app/js/core/db.js`). No accounts, no server of its own, no analytics.
  Never change the IndexedDB schema without a migration.
- Must not break: routes (`#/...` hash routes), keyboard shortcuts,
  offline/PWA behaviour, themes, accent and text-size settings.
- Languages: learning content is English (LTR) in both interface
  languages; chrome follows the learner's choice (Arabic RTL supported
  via logical CSS properties). A word's Arabic meaning appears only in:
  the Library word card, the lookup page, the exported card image, and
  Shelves catalogue cards.
- Shared logic lives in `app/js/core/`; one screen per file in
  `app/js/views/`; the only server code is the optional VoTube reader
  worker in `workers/`.
