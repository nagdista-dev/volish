# Word of the Day Implementation Plan

> **Archived 2026-12-29.** Executed against the code of its day; current decisions live in docs/DECISIONS.md. Do not execute steps against current code without re-audit.

> **For agentic workers:** Implement this plan task-by-task (inline or with subagents, per the user's choice). Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Show one new English word a day on Home (Wiktionary Word of the Day, enriched with IPA/example), addable to the learner's library through the normal add path, cached locally per UTC day, behind a default-on Settings switch.

**Architecture:** New `VS.wotd` core module owns feed parsing, enrichment, cache and fetch; the cached card lives in the store's `wotd` meta singleton (IndexedDB via `db.js`). Home renders the card synchronously from cache and loads/refreshes asynchronously in `mount()`. Tests are pure Node units with injected fake fetch.

**Tech Stack:** Plain JS (classic scripts, global `VS`), IndexedDB via existing `core/db.js`, Python build/check (`tools/build.py`, `tools/check.py`), Node unit tests in `tools/tests/`.

**Spec:** [docs/superpowers/specs/2026-12-15-word-of-the-day.md](../specs/2026-12-15-word-of-the-day.md)

## Global Constraints

- English only in the app; D-019 unchanged (Arabic in exactly its three existing homes). The WOTD card shows no Arabic; a saved word's Arabic starts empty.
- No shipped word list: the daily word is fetched live from a free, no-key, no-account service; visible CC BY-SA 4.0 attribution in the card.
- Local-first: any network call is optional behind Settings → Online helpers → Word of the day (default on); off means no fetch and no card. Only the day's word is sent.
- One helper, one home: shared logic in `app/js/core/wotd.js`; no `localStorage`/`sessionStorage`/`indexedDB` outside `core/db.js`; no regex lookbehind (check.py gate).
- Design tokens only (`app/css/tokens.css`); reuse Home components (`.home-word-card` / `.home-strip` family, `.btn`); no new look, no new nav stop, stage CTA stays the one primary action.
- Remote text is never injected as HTML: cleaned to plain text and escaped through `VS.html`.
- Day = the feed item's UTC publication date (newest item by pubDate), same word for everyone that day.

## Review Focus

- Feed lag near UTC midnight / a newest item dated yesterday: show that latest item (never a future-dated one), cache under its own date, refetch next UTC day.
- Hostile feed HTML (scripts, styles, entities, nested lists): definitions render as plain escaped text only; links restricted to the Wiktionary entry.
- Offline first open of the day: calm retry state, no fetch loop on re-render, rest of Home untouched.
- Duplicate add (already in library, or double-tap): no duplicate/variant rows; button becomes Study now to the existing word.
- Switch off: zero network calls and no card, even with a fresh cache; switching back on refetches the same UTC day.
- Multi-word headwords (e.g. "slippery slope"): URL-encoded for dictionary/Tatoeba lookups and saved as one word.

---

### Task 1: `VS.wotd` core module + unit tests

**Files:**
- Create: `app/js/core/wotd.js`
- Test: `tools/tests/test_wotd.js`

**Interfaces:**
- Consumes: `VS.store.state`, `VS.store.settings()`, store persist (`VS.store.flush()`), global `fetch`.
- Produces: `VS.wotd.FEED_URL`, `utcKey(input)`, `cleanText(html)`, `posName(raw)`, `parseFeed(xml) -> {word,pos,definition,link,date}|null`, `pickFreeDict(json,pos) -> {ipa,example,definition}`, `pickTatoeba(json,word) -> {text,license,owner}|null`, `enabled()`, `cachedToday(now)`, `save(card)`, `load(opts{now,fetchImpl}) -> Promise<card|null>` where card = `{date,word,pos,definition,ipa,example,exampleSource,link}` (plain strings only).

- [ ] **Step 1: Write the failing test** (`tools/tests/test_wotd.js`, Node harness like `test_store.js`): parseFeed picks the newest item from an oldest-first 2-item fixture, POS `n`→`noun`, first-`<li>` definition cleaned of links/entities, `date` = UTC pubDate; malformed XML → null. cleanText strips script/style. posName map. utcKey boundaries. pickFreeDict POS preference + IPA slash-strip + example length filter. pickTatoeba filters unapproved, prefers CC0. load(): fake fetch [feed, freedict] saves card, second load hits cache (fetch count unchanged); freedict failure falls back to Tatoeba; feed failure → null, nothing saved; disabled → null, no fetch; stale cache refetches.
- [ ] **Step 2: Run it, verify RED** — `node tools/tests/test_wotd.js` fails (module missing).
- [ ] **Step 3: Implement `app/js/core/wotd.js`** per the interface above: pure string parsing (no DOMParser, for Node tests), AbortController timeouts (feed 8s, dictionary 6s, Tatoeba 8s), enrichment best-effort and swallowed, cache via `VS.store.state.wotd` + `VS.store.flush()`.
- [ ] **Step 4: Run green** — `node tools/tests/test_wotd.js` passes; `node --check app/js/core/wotd.js`.
- [ ] **Step 5: Commit** — `feat(wotd): add the word-of-the-day core module and tests` (only if the user asks for commits; otherwise leave in tree).

### Task 2: Persistence + setting wiring

**Files:**
- Modify: `app/js/core/store.js` (DEFAULTS: `settings.wotdOnline: true`, `wotd: null`; `normalizeSaved` validates the card shape or resets to null)
- Modify: `app/js/core/db.js` (`META_KEYS` += `"wotd"`)
- Modify: `app/js/shell-settings.js` (Online helpers switch row for `wotdOnline`, copy states what is sent and that off stops fetching)
- Modify: `tools/build.py` (`SCRIPTS` += `app/js/core/wotd.js` after `autofill.js`)
- Modify: `tools/check.py` (wire `test_wotd.js` like `check_store`)

**Interfaces:**
- Consumes: Task 1 `VS.wotd.enabled()` (`settings().wotdOnline !== false`), `save()`/`cachedToday()` over `state.wotd`.
- Produces: persisted cache surviving backup export/import (whole-state) and IndexedDB round-trip (`test_db.js` META_KEYS iteration); Settings toggle read by Home.

- [ ] **Step 1: Failing check** — add assertions to the run: `node tools/tests/test_db.js` and `node tools/tests/test_store.js` still pass with the new meta key (they iterate META_KEYS/DEFAULTS); write the new `check_wotd` wiring first and confirm `python3 tools/check.py` fails only on the build manifest/test registration.
- [ ] **Step 2: Implement** the five edits above, in that order.
- [ ] **Step 3: Verify** — `node tools/tests/test_wotd.js`, `node tools/tests/test_store.js`, `node tools/tests/test_db.js`, `python3 tools/build.py` (runs check.py) all pass.
- [ ] **Step 4: Commit** — `feat(wotd): persist the daily card and add its settings switch`.

### Task 3: Home card UI

**Files:**
- Modify: `app/js/views/home.js` (render slot under the stage, shown even when the library is empty; `mount()` calls `VS.wotd.load()` and re-renders once on completion; actions `wotd-add`, `wotd-retry`)
- Modify: `app/css/views/home.css` (card styles from tokens only, reusing the index-card/strip family; loading, offline-retry and attributed states)

**Interfaces:**
- Consumes: Task 1 card shape; existing `VS.findWord(word)` and the normal add pipeline `VS.saveWords(fields)` (dedupe, auto-fill kick and celebration inside it), existing `word-open` action (`#/word?id=…`).
- Produces: card states — hidden (switch off), quiet offline line + Retry, loaded card (word, pos, IPA, definition, example, attribution), Study now when already added. Add saves `{word, definition, example, type: pos, ipa, source: "Word of the day"}` (Arabic empty; normal Auto-fill may fill it), then re-renders.

- [ ] **Step 1: Failing verification first** — `python3 tools/build.py` fails on unstyled classes / missing build registration before CSS exists (expected red).
- [ ] **Step 2: Implement** render/mount/actions/CSS. No new icon needed unless one exists in `core/icons.js`; no new breakpoint/radius/hex values (check.py design-token gate).
- [ ] **Step 3: Verify** — build + check green; `python3 tools/screenshots.py home` at 375/768/1024/1280 Light+Night inspected; keyboard focus order and Retry/Add reachability checked; forced-colors + reduced-motion respected via existing system rules.
- [ ] **Step 4: Commit** — `feat(home): show the word of the day under the stage`.

### Task 4: Docs and surfaces alignment

**Files:**
- Modify: `docs/DECISIONS.md` (2026-12-15 row: model, carve-out, Gate 1 exception; remove word-of-the-day from open items), `docs/PRODUCT.md` (Constraints list + out-of-scope carve-out + Home surface line), `docs/ARCHITECTURE.md` (network inventory), `docs/architecture/routes-and-first-run.md` (load-order row), `docs/architecture/database.md` (meta singleton list), `docs/CONVENTIONS.md` (ships-empty carve-out), `docs/design/home-and-layout.md` (secondary card placement), `docs/ROADMAP.md` + `docs/roadmap/proposals.md` + `docs/DOCS-AUDIT.md` (outcome recorded), `CHANGELOG.md` (Unreleased → Added)
- Modify: `README.md` (privacy table row + offline qualification), `website/features.md`, `website/facts.md`, `website/llms.txt`, `website/content/en/features.html` + `website/content/ar/features.html`, `website/content/en/index.html` + `ar/index.html` (offline FAQ), `website/content/en/vocabulary-app-without-internet.html` + `ar/…` (WOTD row), `website/about.html` (online-use list)

- [ ] **Step 1: Edit** each surface with the same honest wording: fetched live, free/no-key/no-account, switch in Settings, saved word works offline; keep the "no shipped word lists beyond the 30 starters" claim true by naming the carve-out.
- [ ] **Step 2: Verify** — `python3 tools/build.py` (includes `seo_check.py` for guides/metadata) green.
- [ ] **Step 3: Commit** — `docs: record the word-of-the-day decision across product and site surfaces`.

### Task 5: Whole-branch review

**Files:** none (review only, fixes folded into Tasks 1–4 commits or a follow-up `fix(wotd): …`)

- [ ] **Step 1:** Run the code-review skill against fixed point `6b278cc` (HEAD before this work): Standards axis vs CONVENTIONS/AGENT-DESIGN + smell baseline; Spec axis vs `docs/superpowers/specs/2026-12-15-word-of-the-day.md`.
- [ ] **Step 2:** Fix every confirmed finding; rerun `node tools/tests/test_wotd.js`, `python3 tools/build.py`, `python3 tools/check.py`, screenshots.
- [ ] **Step 3:** Final report: skills/agents/tools used, decisions, modified files, test results, limitations (feed lag, third-party terms can change).
