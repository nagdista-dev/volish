# Architecture - Database and store

Part of [ARCHITECTURE.md](../ARCHITECTURE.md) - start there.

## The database (`core/db.js`, `core/store.js`)

The learner's data lives in one IndexedDB database (`volish`, v4 — v2 added the `noteDocs` store for paper notes, v3 added `todoTasks` for the to-do list and v4 added `shadowVideos` for the Shadowing room; each upgrade creates only missing stores, so earlier data is untouched; the pre-rebrand `vocabstudy` database is copy-migrated into an empty `volish` on first open — verified by counts and record fingerprints, re-checked against the legacy database before it is deleted; a bare rename would orphan learner data) with
an object store per kind: `library` (the word fields plus a derived `_id`
and the learner's own `seq` order), `progress` (box, due, right, wrong per
word), `notes` (per-word memory tricks — not documents), `wallet`, `walletFolders`, `pairs` (with its `pairKey`
index), `noteDocs` (the learner's paper notes: title + sanitized body HTML, `core/store-notes.js` / `core/note-format.js`), `todoTasks` (the learner's to-do list: title, note, minutes, day, repeat, done stamp and an optional activity link, `core/store-todo.js`), `shadowVideos` (saved Shadowing rooms: video id, title, the coerced caption segments with per-word times, and practice progress — chunks are derived at read time, never stored, `core/store-shadow.js` + `core/captions.js`), `history` (one row per study day), `meta` (settings, streak,
today, done, best, article marks, the word-of-the-day card cache, `todoSeen` and the
other singletons) and `kv` for
small screen-owned values (the pairs draft).

Two layers, one job each. `store.js` keeps the whole state in memory and
every screen reads and mutates it **synchronously**, exactly as before;
`db.js` is only the storage engine — state→records, records→state, and a
fingerprint diff so a flush writes just the records that changed, in one
transaction. `save()` fires the change listeners immediately and flushes
at once (rapid answers coalesce through the in-flight flush loop, so a
reload in the old debounce window can no longer lose the last answer —
and a flush that would delete the whole library is refused unless Start
over, delete, or import explicitly allowed it); `VS.store.flush()`
awaits it where the truth matters: pair saves roll back if the write
fails, and screens that reload after an edit, restore or transfer flush
first. Loading is async — `VS.store.ready` gates the first render in
`app.js` under the splash overlay (`VS_BOOT` in `page.html`, see
[SPLASH.md](../SPLASH.md)), and the handful of load-time timers
(`study-time`, `week`, the autofill online listener) wait for
`VS.store.loaded()`. The splash controller lives inline in `page.html`
so it runs before `app.js`: it tracks real boot stages and hands over to
the app's own loading state if the store is late — it never waits on a
timer for its own sake ([SPLASH.md](../SPLASH.md) owns the timings).

If IndexedDB is unavailable (a `file://` page in a browser that denies IndexedDB to that origin, a hard private mode), the app runs the session in memory
and says so in a persistent dismissible bar — it never falls back to web
storage. The one exception is history: on the first database boot, a blob
left by the old localStorage app is read, written to IndexedDB, and
deleted only after that transaction commits; on later boots a surviving
blob (written by an old-code client) is merged into the live state and
purged only after the merge is persisted, so an upgrade loses nobody's
library. A saved state that cannot be normalized blocks all flushing
instead of defaulting over the database.
`tools/check.py` bans `localStorage.`/`sessionStorage.`/`indexedDB` outside `core/db.js`, except for an allow-list it pins by count (5 touches inside `core/db.js` — legacy read + purge, theme mirror ×2, language mirror ×1; [SPLASH.md](../SPLASH.md) explains the mirrors): the theme/accent mirror that lets the pre-paint script apply the theme, the language mirror (`volish-lang`, 2026-12-16) that lets it apply `<html lang/dir>` — each head-script read sanctioned on its own line in `tools/check.py` — and the first-run draft key `volish-start-draft` (session storage, in `views/start.js`). Learner data is never kept in web storage; and
`tools/tests/test_db.js` pins the record mapping and the diff.
