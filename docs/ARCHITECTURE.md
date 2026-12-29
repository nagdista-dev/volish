# Architecture

VOLISH is one installable PWA (web app) for phones, tablets and computers:
plain HTML, CSS and JavaScript with no framework, bundler or npm, built and
checked by Python scripts in `tools/`. The learner's data lives on their
device in IndexedDB; the only server code is the optional VoTube reader
worker, and every other network call is an optional free service used by a
single feature (see [PRODUCT.md](PRODUCT.md) -> Constraints). Folder layout
and code rules live in [CONVENTIONS.md](CONVENTIONS.md). This file is the
index; the detailed contracts are split into the files below so each one
stays readable on its own.

## The big picture

```text
app/page.html ──build.py──▶ _site/index.html   (the whole app)
app/sw.template.js ──build.py──▶ _site/sw.js           (offline cache list)
tools/vendor.py (by hand) ──▶ app/fonts/, app/vendor/   (fonts, PDF maker)

In the browser:  core/vs.js ─▶ core/* ─▶ views/* ─▶ app.js
                 core/db.js loads the learner's words from IndexedDB;
                 core/store.js keeps them in memory for the screens
```

There is one page and **one word library**. Home (`#/`) is the dashboard over
it; the Library (`#/library`) is the complete list. The
library starts empty; setup can seed five bundled starter cards for the chosen
level, and every word after that is the learner's and lives in `VS.words`. An
entry is identified by its English word **and its Arabic meaning**, so `bank`
(ضفة النهر) and `bank` (بنك) are two words — `bank` and `bank~بنك` — while the
same word with the same meaning is a duplicate. A new word with no Arabic yet
is kept once; a second meaning waits for its Arabic. Words are typed, pasted,
uploaded or brought in with an AI chat and saved on the device. The only words
that ship in the build are the 30 starter cards (five per level), copied into
the library when the learner chooses, and the Shelves catalogue
(`app/data/shelves.js`): complete ready-made cards on curated shelves the
learner browses at `#/shelves` and adds by hand — never auto-seeded; once
added they are ordinary library words (DECISIONS 2026-12-22). The word of the day is fetched live
each day from a free external source, never bundled, and joins the library
only when the learner adds it.

**Local first.** The app has no account, no CDN and no server of its own: fonts and the PDF maker ship with it, and the only server code is the optional VoTube reader worker (`workers/votube/`). Every network call is optional, goes to a free service with no account, and sends only what the feature needs (a word, a sentence, a channel id): Use it sends the learner's sentence to LanguageTool only after asking once
(Settings → Grammar check), "More examples" sends the word to Tatoeba, and
auto-fill sends a new English word to free dictionaries — Google Translate's free endpoint for
meanings, examples, Arabic, similar words and its spelling correction (only for a word that
isn't one of the 30,000 most used), dictionaryapi.dev for the IPA,
MyMemory as a fallback (Settings → Auto-fill) — and in
Chrome/Edge the browser's own speech recognition powers Speak (and the Shadowing room's Say-it check, which scores the heard phrase locally). Shadowing captions send only the video id to the same reader worker — its narrow `/captions` route asks YouTube's InnerTube player endpoint (ANDROID client, IOS fallback) for the video's English caption track and answers with normalised timed segments (Settings → Shadowing captions; Ask first). Word of the
day sends only the day's English word to Wiktionary's featured feed, with
pronunciation and examples from FreeDictionaryAPI.com and Tatoeba
(Settings → Word of the day; off means nothing is fetched, and the fetched
card is cached on the device for that UTC day).

## How this file is organized

| File | Sections |
| --- | --- |
| [architecture/database.md](architecture/database.md) | The database (`core/db.js`, `core/store.js`) |
| [architecture/routes-and-first-run.md](architecture/routes-and-first-run.md) | Load order, Routes, First run |
| [architecture/navigation-and-paths.md](architecture/navigation-and-paths.md) | Navigation, Paths |
| [architecture/learning-engine.md](architecture/learning-engine.md) | Home's plan, A view, Spaced repetition, What the learner writes |
| [architecture/wallet.md](architecture/wallet.md) | The pocket (formerly Wallet) |
| [architecture/sharing-and-ai.md](architecture/sharing-and-ai.md) | Sharing words, Moving between devices, The learner's words, Adding words with AI, Installable app (PWA) |

Boot timing details live in [SPLASH.md](SPLASH.md), sharing acceptance
criteria in [SHARE.md](SHARE.md), and the visual contract in
[DESIGN.md](DESIGN.md).

## Why these choices

| Choice | Why |
| --- | --- |
| Plain HTML/CSS/JS, no framework, no bundler | The built `_site/index.html` opens with a double-click (`file://`); nothing to install to use it, only Python to build it; every line is readable. |
| Classic `<script>` files + one global `VS` | ES modules are blocked on `file://`. One namespace means every shared thing has exactly one name. |
| One library, one word per meaning | The same English word can be kept twice only with a different Arabic meaning; progress belongs to that meaning, not to when it was added. |
| Hash routes, filters in the address (`#/library?tag=IELTS`; old `#/words` links redirect) | Work on `file://`, keep the back button, make any list bookmarkable. |
| Learner's words + progress in IndexedDB (`core/db.js`), one object store per kind | No account and no server: free and private. No ~5 MB blob ceiling, and a flush writes only the records that changed. |
| Markup from template strings via `VS.html` | Escapes every value automatically, so word data can never break the page. |
| One click handler (`data-action`) | No `onclick` in HTML; every screen lists its actions in one object. |

## Tools

| Command | Does |
| --- | --- |
| `python3 tools/build.py` | write `_site/index.html` and `_site/sw.js`, then run the checks |
| `python3 tools/check.py` | missing files, classes without CSS (app + website sources), duplicated helpers, design-token rules per surface (breakpoints, radii, z-index, hex outside `tokens.css`; lazy hex/radius warn-only), a11y floors + contrast pairs, the web-storage allow-list, vendored font coverage and starter-card shape; it also runs the unit tests in `tools/tests/` |
| `python3 tools/vendor.py` | download the fonts and the PDF maker into the project (run by hand, commit the result) |
| `python3 tools/build_icons.py` | app icons from the brand mark |
| `python3 tools/build_guides.py` | the Arabic and English hub and guide pages, `sitemap.xml`, `llms-full.txt` and JSON-LD (see [SEO-STRATEGY.md](SEO-STRATEGY.md)) |
| `python3 tools/seo_check.py` | fails the build on missing or duplicate metadata, broken internal links, bad JSON-LD or missing hreflang |
| `python3 tools/indexnow.py [--submit]` | lists, or with `--submit` sends, the sitemap URLs to IndexNow after a deploy (see [SEO-SETUP.md](SEO-SETUP.md)) |
| `python3 tools/screenshots.py [names]` | phone / tablet / desktop screenshots of every screen |

## Conventions

Naming, file placement, code rules, testing and commit style live in
[CONVENTIONS.md](CONVENTIONS.md), which is the single owner for them.
