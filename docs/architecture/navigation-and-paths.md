# Architecture - Navigation and Paths

Part of [ARCHITECTURE.md](../ARCHITECTURE.md) - start there.

## Navigation

`VS.NAV` (`core/nav.js`) is the one navigation list: each item carries
`id`, `label`, `icon`, `route`, a live `count`, its rail `group`, its
You-page `youGroup`, `external`, and its `dock` stop. Counts are read
live: Recall = `totals().due`; Learn new words = the same learn-ready
count as Home (`min(VS.newLeftToday(), newWords().length)`); Library =
`totals().words`, capped at `99+`; Wallet = `wallet().length`; Articles
= `VS_ARTICLES.length`. One list, two projections; hidden navs are
`display:none` and never carry `aria-current`.

There is no global top app bar at any width. The brand lives at the
rail's head from 1024px and in Home's masthead below it.

**The rail (≥1024px)** is fixed at the inline start, `15rem` wide, on
the page's own paper with a hairline edge. Top to bottom: wordmark,
outline Add words (`#/add`), the search field, Home, Study (Practice,
Recall, Learn new words), Your words (Library, Wallet), Explore
(Articles, Votube), then Settings pinned at the foot above the profile
card. The current place is one solid logo-blue card with white text; Add
takes that fill only on `#/add`. The profile card names the country and
streak, opens `#/more`, and stands down on Settings (its own row) and
Add (its own row). The search mirrors the Library's `q` and is the only
persistent search; `/` focuses it, or the Library's field when one is on
screen. Below 1024px `/` opens the Library and focuses its search after
the render.

**The dock (<1024px)** is fixed at the bottom edge: five stops — Home,
Library, Practice, Wallet, You — 60px tall on phones and 64px on
tablets (inner row capped at 520px). Active is a solid blue icon tile
and a heavier ink label plus `aria-current`, never colour alone. Its
only badge is Practice's due count in highlighter yellow. Add words is
never a stop: it is Home's Add words door, the Library's "Add words", the
rail's outline action and the You page's primary action. Activities hide
the dock below 1024px; the rail stays. Read/article keeps the dock.

The rail and dock are drawn by `renderNav()` in `app.js`. Resizing
across 1024px re-renders the newly visible nav and moves focus from the
hidden nav's destination to the matching `data-nav-id` in the visible
one (or to `#view` when there is no counterpart); every re-render
preserves focus by `data-nav-id`, so live counts never drop the keyboard.

`#/more` is **You**, a real route at every width: `h1` You, identity
(level, country), three numbers (words, due today, day streak), Add
words, then the places the margin does not hold as grouped index cards —
Plan (Paths, Progress), Explore (Articles, Votube), App (Settings,
Share, Backup & move) and VOLISH (Community, About; external) — from
each item's `youGroup`. Rows are at least 56px (icon tile, label, count,
chevron or external mark); the footer is exactly "Your words stay on
this device." The identity's Change action opens the same level-and-
dialect sheet Settings uses. There is no ≥600px redirect.

Active-state ownership: exactly one Main landmark and one
`aria-current="page"` per band, rendered only on the visible copy. The
activities keep Practice current; `#/library?…` keeps Library and
`#/wallet?…` keeps Wallet; Articles and Votube carry their own items.
On the rail Articles and Votube carry their own rows; the dock has no
stop for them, so its You stop stands in there too. The dock's You stop
owns `#/more` and every page with no dock stop of its own (Settings,
Share, Backup & move, Progress, Paths, Today, To-do, Pairs, Add, Articles and
Votube); the rail's profile card does the same for the stopless pages
except on Settings, Pairs and Add, where their own rows are current — so only
one thing is filled at a time.

Redirects keep old addresses working: `#/data` → `#/backup` and
`#/transfer` → `#/backup?section=move`. Reachability is in the open:
Share, Backup & move, Settings, Progress, Articles, Votube and Words you
mix up (`#/pairs`) are rail items and You rows (Words you mix up also has
a door in the word page's More actions), and Recall and Learn new words are Study-group items
on the rail (on Home and the Practice page below 1024px). The visual
contract is [design/margin-and-practice.md](../design/margin-and-practice.md) → The margin.

The **Practice page** (`#/practice`, `views/practice.js`) is the
rail/dock Practice door's own page — a route like Home and
Library, so Back leaves it and the door carries `aria-current` (also
during the activities). `practiceData()` (local to
`views/practice.js`) builds its numbers and statuses from the live
store on every render: due count, learnable-today count
(`min(VS.newLeftToday(), newWords().length)`), today's-words count and
per-mode status, tricky/pairs/library counts, and the one next step
(recall → learn → practise today → done, exactly one primary button,
none when done). Its two in-page actions are view-local:
`practice-toggle` opens a Focus row's mode choice in place
(`#/tricky/<mode>`, `#/all/<mode>`, filtered like `practiceModes()`;
Words you mix up links to `#/pairs`), and `practice-starters` mirrors
the Library's `seed-starters` for the empty-library card. Layout
(`views/practice.css`, `--practice-rail-w` in `tokens.css`): the
standard `.page` frame (content-max + gutter) on the page's
`--paper`, `--surface` cards, the shared `.view-enter` arrival — no
dialog, no scrim; from 1200px Focus on is a sticky right rail beside
the tiles, Home's two-column pattern.
## Paths

Guided roadmaps sit beside the word library; they do not replace it. The
catalog is static data in `core/paths.js` (`VS.paths.ROADMAPS`, seven
roadmaps: five CEFR level routes plus IELTS and Work English), each with
estimated hours, four phases, a six-skill time split and free external
resources. Hours are estimates — every week count and projected finish
date is derived from them at the learner's chosen daily minutes (30, 45
or 60), never stored as a promise.

Progress is one singleton, `pathProgress`, in the store's `meta` records
(`core/db.js` `META_KEYS`, `core/store.js` defaults/normalize): the
active roadmap id, start key, daily minutes and a `days` map. It is
written only through the store's `_state()`/`_save()` surface (the same
one `core/celebrate.js` uses) and only by the Paths and Today views;
`core/paths.js` itself stays pure and stores nothing.

The rhythm is **six study days plus a Sunday check-in**, with **one rest
day a week** (`weekRestLeft`): a rest day counts for the streak and sets
no tasks. The streak rule lives in `core/paths.js` — consecutive complete
days (four tasks done, a rest day, or a Sunday check-in), with today
still incomplete allowed to look back to yesterday. A day's four tasks
are generated deterministically from roadmap + phase + date + minutes
(`generateDay`); the vocabulary task launches the real thing (`#/recall`,
the words due today), the others open their named free resources, and a
day is banked only by the learner's explicit "Finish today" tap.
Switching roadmaps archives the old progress on the new singleton's
plain `previous` field — nothing is lost, and the archived roadmap's
page offers Resume, which swaps the two back.
