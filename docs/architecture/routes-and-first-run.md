# Architecture - Load order, routes and first run

Part of [ARCHITECTURE.md](../ARCHITECTURE.md) - start there.

## Load order (`tools/build.py → SCRIPTS`)

| File | Defines |
| --- | --- |
| `core/vs.js` | `VS`, `VS.addWords`, `VS.wordKey`, `VS.arKey`, `VS.wordId`, `VS.findWord`, `VS.findSameWord`, `VS.parseTags`, `VS.allTags`, `VS.html`, `VS.shuffle`, dates, toast |
| `core/word-forms.js` | `VS.IRREGULAR`, `VS.STAND_INS` (brought ← bring, my ← your) |
| `core/icons.js` | `VS.icon(name)`, `VS.brandMark` |
| `core/nav.js` | `VS.NAV` — the one navigation list (id, label, icon, route, live count, rail group, You-page group, external, dock stop) drawn by the rail, the dock and the You page |
| `core/db.js` | `VS.db` — the IndexedDB engine (`volish`, schema v1; the legacy `vocabstudy` database is fingerprint-verified copy-migrated into an empty target and deleted only if still unchanged): stores `kv`, `meta`, `library`, `progress`, `notes`, `wallet`, `walletFolders`, `pairs`, `history`; state↔record mapping, the fingerprint diff a flush writes through, and the migration from the old localStorage blob (read, written/merged, verified, deleted) |
| `core/store.js` | `VS.store` — library, progress, spaced repetition, settings, wallet, backup; `ready` (the boot load), `flush()` (database caught up), `loaded()`, `storageMode()` |
| `core/store-todo.js` | `VS.store.todo*` — the learner's to-do tasks (normalize, add/save/toggle with repeat spawning, move/snooze, overdue rollover, `todoSync` auto-completion of linked tasks), split from store.js like store-notes.js |
| `core/speech.js` | `VS.speech.say()` — browser voices |
| `core/listen.js` | `VS.listen.hear()` — speech recognition for Speak |
| `core/sfx.js` | `VS.sfx.play()` — synthesised sound effects (Web Audio) |
| `core/practice.js` | `VS.scope`, `VS.finishStep`, `VS.sessionWords`, `VS.distractors`, `VS.findInExample`, `VS.wordForms` / `VS.isWordForm` (strict forms for judging a typed answer: "took off" for "take off", never "user" for "use") |
| `core/filters.js` | `VS.filters` — the library's filters and sorts, shared by every screen |
| `core/sound-traps.js` | `VS.soundTraps(word)` — P/B, V/F, silent letters, -ed, th…; `VS.stress(ipa)` — syllables and the stressed one |
| `core/usage-traps.js` | `VS.usageTraps(word)`, `VS.findUsageMistakes(text)` — 112 hand-written Arab-learner mistakes, each with a pattern (tested by `tools/tests/test_traps.js`); the `tense` ones (yesterday + a present verb, "didn't went") are soft |
| `core/frequency.js` | `VS.frequency` — loads `assets/data/frequency.js` after start-up; `rank(word)` (best rank of the word's forms), `band(word)` → Top 1,000 … Rare |
| `core/week.js` | `VS.week` — the Saturday–Friday week, its numbers and when the report is due; `VS.milestones` |
| `core/study-time.js` | active study time + break reminder |
| `core/importer.js` | `VS.importer` — parse pasted tables and word files |
| `core/autofill.js` | `VS.google` — every call to Google's free translate endpoint (auto-fill, spelling, Arabic → English, From text) goes through `VS.google.json()`: a 429/403/5xx pauses Google for 10, then 30 minutes, callers fall back, and `status()` tells Settings. `VS.autofill` — fills a new word's details in the background (incl. `goes`: collocations from Datamuse); `senses(word)` for Other meanings. Each meaning gets its own Arabic (matched through Google's back-translations), and a word is flagged `check: { kind: "spelling" \| "meaning" }` when it is a likely typo or its meanings translate differently; `review()` flags typos saved before the check existed. A word filled while Google was down is `partial` (with `tries`): it is filled again from scratch when Google is back (if not studied yet), at most three times |
| `core/spelling.js` | `VS.spelling` — "Did you mean receive?" before a word is added: words outside the 30,000-word list are checked with Google's spelling correction, or offline by edit distance against that list; `confirm(text, el)` asks under the add box; `chooseEnglish(ar, el)` turns Arabic typed in an add box into English choices (Google, ar→en); the heading echoes the learner's typed Arabic and the choices are English words, with no app-added Arabic hint |
| `core/wotd.js` | `VS.wotd` — the word of the day: Wiktionary featured-feed fetch and parsing (newest item by UTC `pubDate`), best-effort IPA/example enrichment from FreeDictionaryAPI.com with Tatoeba fallback, and the day cache in the `wotd` meta singleton; gated by the default-on `wotdOnline` setting (off = no fetch, no card); nothing is bundled |
| `core/grammar.js` | `VS.grammar.check(text)` — LanguageTool for Use it: grammar and spelling, online and optional; skipped quietly when offline |
| `core/votube.js` | `VS.votube` — the `votubeOnline` gate (`ask`/`on`/`off`) and public-feed fetching through the owned reader worker (`workers/votube/`, the sole transport once `CONFIG.workerUrl` is set; UC channels batch through `/feeds` eight at a time, and that route shares its per-channel cache with `/feed`), classified by one proxy table so reader failures read apart from real YouTube 404s; a best-effort channel-page fetch supplies the picture (RSS carries none) for the avatar; channels and watched videos live in `core/store-votube.js`, beside `store-articles.js` as a split store file (the table does not list the split store files one by one) |
| `app/data/starters.js` | `VS_STARTERS` — five complete cards for every CEFR level, bundled so the first run needs no network |
| `core/learner-profile.js` | `VS.myLevel()` / `VS.myDialect()` / `VS.levelProfile()` / `VS.levelPick()` — the learner's chosen level and Arabic dialect (the picker and level chip display English names only; the dialect still anchors AI prompts for the stored Arabic meaning) |
| `core/paths.js` | `VS.paths` — the guided-path catalog (7 paths) and pure progress math: local date keys, study days from estimated hours, deterministic daily tasks, streaks, one rest day a week and the Sunday check-in; stores nothing (see Paths below) |
| `app/data/courses.js` | `VS_COURSES` — the Courses catalog: chosen free YouTube playlists copied once with their lessons in playlist order (the Paths catalog pattern; titles are the creators' own words) |
| `core/courses.js` | `VS.courses` — Courses catalog reads and pure progress math: durations, progress sanitizing (known courses/lessons and real day keys only), per-course summary (watched count, %, time left, next lesson) and the immutable withDone/withLast/withoutCourse writes for the `courseProgress` map; stores nothing |
| `app/data/shelves.js` | `VS_SHELVES` — the Shelves catalogue: curated ready-made word shelves (CEFR essentials A1–C2, IELTS and TOEFL cores, idioms, phrasal verbs, false friends, confusable pairs, -ed/-ing adjectives, speaking verbs, time, food, tech, health, shopping, business and city), complete cards in the starters shape (views/shelves.js) |
| `core/shelves.js` | `VS.shelves` — Shelves catalogue reads: live library membership (the one duplicate test), clean `toWord` copies carrying the shelf tag, grouped English/Arabic search, learner-level-first order; pure, stores nothing |
| `core/ai-prompt.js` | `VS.aiPrompt*` / `VS.parseAiWord(s)` / `VS.senseFrom` — AI prompt builders and answer parsers (the copy/paste UI stays in `views/shared.js`) |
| `views/shared.js` | `VS.ui.*` — word row, tags, note box, activity header, results, keyboard guard; the word page (`VS.ui.wordCard`, `VS.views.word`) |
| `views/word-image.js` | the Card studio (`#/image?id=…`): renders a word as a social-ready square/story PNG (Canvas 2D, Daylight/Lamplight, one focus colour), 1× preview and 2× export, download/share, QR carrying the whole dictionary entry as a one-word `#/shared` link; dictionary fields only, never learner notes/sentences |
| `views/quote-image.js` | the Quote image studio (`#/quote`): renders a user-typed sentence as a shareable square/story PNG on the same sheet (Canvas 2D via `layoutQuote`/`paintQuote` in the word-image measure/draw files, Daylight/Lamplight, marker on/off), handwritten sentence + optional source line + the writer's smaller Arabic translation + signature/username at the foot beside the enlarged date postmark (no QR, no domain, no header, no icon); text kept as a settings-store draft only, nothing uploaded | the writer's typed text |
| `views/home.js` | `VS.views.home` — today's page (`#/`): the stage (next step, today's plan, daily goal), Keep going doors, recently added, one progress card (week and mastery), path, backup |
| `views/practice.js` | `VS.views.practice` — the Practice page (`#/practice`): next step, today's modes, Focus scopes; data from the local `practiceData()` in this file (moved out of the deleted `shell-menu.js`) |
| `views/paths.js` | `VS.views.paths` (browse, `#/paths`) and `VS.views.path` (one path, `#/paths/<id>`): level filter, featured path for the learner's level, plan with daily minutes, phases, skill split and free resources; starting/switching/resuming writes the `pathProgress` singleton through the store |
| `views/today.js` | `VS.views.today` — one generated day of the active path (`#/today`): stats, week strip, four tasks (vocabulary launches `#/recall`), explicit finish, one rest day a week, Sunday check-in |
| `views/todo.js` | `VS.views.todo` — the learner's to-do list (`#/todo`): quick add, today's/upcoming/done sections, live suggestions from Home/Practice numbers, linked Start doors, edit sheet, once-a-day overdue banner |
| `views/split.js` | `VS.views.split` — Split view (`#/split?left=…&right=…`, large screens ≥1200px only, else the first pane alone): two live pane views (Pocket/VoTube and their sub-routes) in independent scrollers, a draggable/keyboard divider with a kv-persisted ratio, per-pane scroll preservation, and click/key routing to the pane each happens in (`paneViewFor`/`focusedView` for app.js and nav.js) |
| `views/more.js` | `VS.views.more` — the You page (`#/more`) at every width, rendered from `VS.NAV` |
| `views/library.js` | `VS.views.library` — the word list (`#/library`): counts, actions, status tabs, filters and the table; old `#/words` links land here |
| `views/start.js` | `VS.views.start`, `VS.seedStarters(level)` — four steps (interface language, country, level, ready) beside a live first-word preview, save five starter cards |
| `views/votube.js` | `VS.views.votube` (feed), `VS.views.votubeChannels` (every channel), `VS.views.votubeChannel` (one channel), `VS.views.votubeWatch` (full-page watch, read mode) — façade player, nothing plays until play is pressed |
| `views/courses.js` | `VS.views.courses` (browse, `#/courses`), `VS.views.course` (one course, `#/courses/<id>`), `VS.views.courseWatch` (one lesson, `#/courses/<id>/watch/<video id>`, read mode) — typographic façade player (the embed loads only on play, through `VS.votube`'s nocookie builder), mark-watched updated in place, progress written through the store's `courseProgress` |
| `views/shelves.js` | `VS.views.shelves` (browse, `#/shelves`) and `VS.views.shelf` (one shelf, `#/shelves/<id>`): live search (English headwords and shelf titles, Arabic glosses), full-detail catalogue cards (the fourth D-019 home, bundled words only, through `shelfArabicLine`), add one word or a confirmed whole shelf into the Library through `saveUserWords` with the shelf name as tag; a Pocket twin is cleared on keep |
| `views/*.js` | one screen each: home, library, cards, recall, quiz, spell, match, speak, write (Use it), stats, week, print, import, data, transfer, wallet, more |
| `app.js` | router, the navigation margin (rail and dock), settings, click + keyboard handling, focus keeping, boot |
## Routes

| Hash | Screen | Words |
| --- | --- | --- |
| `#/start` | first run: choose the interface language, then a country, then a CEFR level, then save five starter cards | five bundled starters |
| `#/` | Home: the next step and today's plan, Keep going doors, recently added, progress | every word, newest first in Recently added |
| `#/practice` | the Practice page: next step, today's modes, Focus scopes | live counts from the store (no words of its own) |
| `#/paths` | Paths browse: level/exam/work filter chips, a featured path for the learner's level, one card per path | the static catalog in `core/paths.js` (read-only) |
| `#/paths/<id>` | one path: Your plan (daily minutes, weeks, projected finish), outcomes, how a day works, four phases, skill split, free resources; start / switch / resume | the `pathProgress` singleton (read here, written on start/resume) |
| `#/today` | Today: streak/day/week stats, this week's strip, today's four tasks or the Sunday check-in; rest day and explicit finish | the active path's generated day (vocabulary opens `#/recall`) |
| `#/todo` | To-do: the learner's own list for today (free tasks plus suggestions added by hand), linked tasks that tick off when their activity is finished, repeats, and a once-a-day overdue note | `todoTasks` records (own IndexedDB store, DB v3) |
| `#/split?left=<path>&right=<path>` | Split view: Pocket and VoTube (and their sub-routes) side by side, either order; pane links stay in their pane, the divider ratio persists in kv; below 1200px falls back to the first pane alone | both panes' own records; `splitRatio` in kv |
| `#/recall` | recall | words due today |
| `#/quick` | Quick 5 (the 5-minute review: the recall screen with the quick scope; "5" counts minutes, not words) | the 10 that matter most: due first (oldest, weakest), then weak learning words (`VS.store.quickWords(10)`) |
| `#/new/cards` | learn new words | the rest of today's *New words per day*, oldest added first |
| `#/today/quiz\|spell\|match\|write\|speak` | practise today's words | words first studied today |
| `#/word/<mode>?id=borrow` | an activity over one word (Use it from a word's details) | that word |
| `#/all/<mode>` | activity | the whole library |
| `#/tricky/<mode>` | activity | words missed 3+ times |
| `#/pick/<mode>?filters` | activity | a filtered list from the library |
| `#/library[?filters]` (old `#/words?…` and `#/?…` links land here) | the library: every word with status tabs, filters and sort | filtered and sorted |
| `#/pocket` (old `#/wallet` links land here) | words kept from examples, waiting to be learned | pocket entries |
| `#/more` | You: identity, today's numbers, Add words primary, then the Plan, Explore, App and VOLISH groups | live counts from `VS.NAV` |
| `#/articles` | the reading place: tap any English word to open its lookup page; Keep puts it in the Pocket | the learner's articles |
| `#/share[?filters]` | choose words, say what they are, send by link, QR, message or CSV | the filtered library list |
| `#/shared?d=<payload>` | open a received list, preview it, add or save for later | the words inside the link |
| `#/votube[?list=<list id>]` | VoTube feed: the channel strip, then unwatched videos from the channels you added (newest first), then watched | saved channels and videos |
| `#/votube/channels` | your channels: search, states, retry/remove | saved channels |
| `#/votube/channel/<UC id>` | one channel's videos in VoTube | that channel |
| `#/votube/watch/<video id>` | one video in VoTube: façade player, no autoplay; thumbnails and a play check load when it opens, the video stream only when play is pressed | that video |
| `#/courses` | Courses browse: a continue stage for the course in progress (always shown while one is unfinished, whatever the filters/search exclude; left out of the grid when the grid also shows it), one filter toolbar (search once the shelf holds more than one course, skill and language-of-instruction chips each only when the catalog spans values), one card per course (lessons, total time, channel, language, progress) | the static catalog in `app/data/courses.js` (read-only) |
| `#/courses/<id>` | one course: Your progress (%, watched/left, time left, continue, playlist link, reset), every lesson in playlist order with watched marks, About, Course info (channel linked to its YouTube page, the playlist's own address, language, lessons, total time, level) | the course's slice of `courseProgress` (read here, written on watch/reset) |
| `#/courses/<id>/watch/<video id>` | one lesson: façade player (embed only on play, always a Watch-on-YouTube way out), mark watched, previous/next, Up next rail | that lesson's watched stamp and the course's last-opened lesson |
| `#/shelves` | Shelves browse: live counts, search over headwords, shelf titles and Arabic glosses (grouped by shelf), one book card per shelf with added progress | the static catalogue in `app/data/shelves.js` (read-only); membership derived live from the library |
| `#/shelves/<id>` | one shelf: blurb, added progress, All / Not yet added / In your library filters, shelf-order or A–Z, complete cards, Add to Library per word or a confirmed add-whole-shelf (joining the daily new-words queue at the daily pace) | the learner's library (kept words only) |
| `#/add[?tab=text\|ai\|ai-topic\|ai-ar]` | add words: one word, from text, or with AI | — |
| `index.html?share-text=…` | a word or short phrase shared to the app → Pocket; longer text → `VS.capture` → Add words | — |
| `#/backup[?section=keep\|restore\|move\|sheet]` | Backup & move: backup, restore and export, with the Move-to-another-device QR section embedded (the `views/data.js` view; QR component from `views/transfer.js`) | — |
| `#/data` | redirect → `#/backup` (the old address keeps working) | — |
| `#/progress[?start=YYYY-MM-DD]` (old `#/stats`, `#/week` land here) | your week, Saturday to Friday, then charts and memory boxes | history |
| `#/transfer` | redirect → `#/backup?section=move` (the old address keeps working) | everything |
| `#/print/<scope>[/layout][?filters]` | print / PDF | recall, tricky, all, today, new or pick |
| `#/image?id=<word>` | Card studio: shape, paper, focus, 2× PNG | that word |
| `#/quote` | Quote image studio: signature, sentence, optional source and Arabic translation, shape, paper, highlight, 2× PNG download/share | the writer's typed text (local draft only) |
| `#/word?id=<wordId>` | one word as a two-register study page (`VS.ui.wordCard` in `views/shared.js`: hero masthead, sticky running head with chapter scrollspy, dictionary register and cream memory register — side by side from 1200px, one full-bleed column below; Previous/Next over the list captured at open; bare `#/word` only — `#/word/<mode>` stays the per-word activity) | that word |
| `#/lookup?word=…` | a tapped/selected word's lookup: Arabic gloss primary, English definition secondary | — |
| `#/word-of-the-day` | Word of the day on its own page: one fetched word as a minimal dictionary entry (word, sound, definition, example), add to words / keep in pocket; Home keeps a slim door row to it | the UTC day cache (`core/wotd.js`) |
| `#/notes` / `#/notes/<id>` | Paper notes: the shelf of note documents and one note sheet (title, formatted body, sources) | `noteDocs` store |
| `#/pairs` | Words you mix up: saved pairs list and one-pair compare | pairs store |
| `#/shadow` / `#/shadow/<video id>` | Shadowing room: the shelf and one room (captions, practice modes) | `shadowVideos` store |
| `#/reset` | Start over: reset progress or start over entirely (confirm-gated) | — |
| `#/settings` | settings as a page (Language & level, Learning, Sound, Look, Online helpers, Your data & the app, Help & about, Start again — the `SECTIONS` list in `shell-settings.js`, which drives both jump navs) | — |
## First run (`#/start`)

A visitor with no profile, no words and no pocket has not started yet:
`firstRun()` in `app.js` is true only while `!VS.profileSet() &&
!VS.allWords().length && !VS.store.wallet().length`. Opening `#/`, `#/library`
(or a bare word/profile route) then replaces the history entry with `#/start`,
so an empty Home is never a place to go back to. The gate is deliberately narrow: someone with words keeps
their library even if they never chose a level, and explicit routes such as
`#/add`, `#/shared`, `#/pocket` and share links still open.

`views/start.js` asks three things — interface language first (the step
that carries the welcome), then country, then CEFR level — and shows a
live preview beside them: the first starter word at the chosen level on
the cream study surface, swapped in place when the level changes (see
[design/first-run-and-about.md](../design/first-run-and-about.md) → First
run). The language step is two native-radio cards (English / العربية,
each label in its own script island); picking one flips `<html lang/dir>`
and the first-paint mirror live — the current step re-renders in the new
language without moving steps — while `settings.lang` itself is written
only by `finish()`, like every other answer. Its precedence is the
saved setting for a learner with a profile or words (existing learners
are never moved), then this session's draft, then Arabic — the
first-run default for a brand-new learner (founder amendment
2026-12-16), which flips the runtime before the first render so the
Arabic card is already live. The country is chosen with one native
`<select>` with English names; its ISO stamp, the dialect and the level
code (`EG / A2`) appear in English only (D-019). The five starter cards come from
`app/data/starters.js` (`VS_STARTERS`), five complete entries for each of
A1–C2, with Arabic, definition, example, IPA, type, memory hook, mistake and
collocations. Nothing is fetched: the first lesson works offline.
`VS.seedStarters(level)` deep-copies the starters and passes them
to `VS.store.saveUserWords`. The defaults are Egypt and A2 (language as
above: Arabic for a brand-new learner), so the primary button is ready
immediately. A learner who cannot place themselves may detour from the
level step into the level check (`views/start.js`): twelve English
questions, two per level, each with "I don't know"; the result only
suggests a level, and "Use this level" moves the same level variable,
radio card and live preview as a manual pick — still nothing written
until `finish()` (DECISIONS 2026-12-19). Language, country
and level ride in the view and in the session draft
(`volish-start-draft` carries `lang` beside country and level) until the
final "Add 5 words and start", which writes all three settings and seeds
the library, then goes to `#/`. Closing the tab mid-setup therefore
leaves the learner here, not in an empty library. The progress rail
counts 1–4 ("Step N of 4" through `VS.msg`).

`body[data-mode="start"]` hides the rail, the dock and the site footer on
this screen. The starter Arabic is clear Arabic for every learner. The chosen
dialect shapes every AI prompt (`core/learner-profile.js` + `core/ai-prompt.js`); dictionary auto-fill
(`core/autofill.js`) deliberately stays in generic Arabic — it is Google
Translate and a dictionary, and neither knows the learner's spoken variety.
An existing
learner who opens `#/start` sees a "Back to Library" link, the promise becomes
"Your level and dialect are saved when you start", the final action reads
"Save and go to Library", and their library is never seeded again.

If a library is emptied later, Home does not return to the marketing lesson:
`views/library.js` draws one compact `.empty-home` card with Add a word and
"Get 5 starter words" for the current level (`seed-starters`; it sends a
learner with no profile to `#/start` instead).
