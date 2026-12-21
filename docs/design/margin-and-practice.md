# Design - The margin and the Practice page

Part of [DESIGN.md](../DESIGN.md) - start there.

### The margin

Navigation is the margin of the study desk, not a strip laid over the page.
There is no global top app bar at any width: the brand lives at the rail's
head from 1024px and in Home's masthead below it, and the country, streak
and profile are content on Home and You rather than chrome.

One primary nav per band — exactly one exposed "Main" landmark and one
`aria-current="page"` at every width and mode, with one stated exception:
an activity below 1024px carries its own head and no `aria-current`
anywhere (see the table). The hidden projection is `display:none` **and**
rendered without `aria-current`:

| Mode | <1024 | ≥1024 |
| --- | --- | --- |
| browse | the dock owns current; You owns `#/more` and every page with no dock stop of its own | the rail owns; search lives in the rail |
| activity | its own head; dock hidden | the rail persists; nav chrome stays |
| read/article | the dock persists | the rail persists |
| start / splash | all chrome hidden | all hidden, **no rail offset** |

- One list draws both projections: `VS.NAV` in `app/js/core/nav.js`. Each
  item carries `id`, `label`, `icon`, `route`, `count`, `group`, `youGroup`,
  `external` and `dock`; counts read live from the store; a route may be a
  function (Community) and a few doors reopen the learner's last context
  through `VS.sessions`. There is no `#/explore` route: Explore is a group
  heading whose items link the Articles and Votube pages themselves.
- **The rail (≥1024px).** Fixed at the inline start, `15rem` wide, the
  page's own paper with a hairline at its edge. Top to bottom: the wordmark,
  Home, Study (To-do first — the learner's plan for today — then Practice,
  Recall, Learn new words, Split view), Your words (Library, Wallet,
  Words you mix up, Notes, Quote image), Explore
  (Articles, Votube, Courses), then Settings pinned at the foot above the profile
  card. The current place is the one index card pulled forward from the
  stack: a solid logo-blue fill (`--rail-current`), white icon and label, an
  8px radius and the 2px paper gap between rows. It is the only filled
  object in the margin; hovering a row paints `--rail-hover`, never a pale
  blue. Add is an action, not a sixth place: it takes the blue fill only
  while the learner is on the Add screen. The profile card names the
  country and the day's streak (level rides in its avatar), opens You, and
  takes the blue fill on `#/more`; it stands down where a rail row already
  owns the screen (Settings, Words you mix up, Notes, To-do, Split view)
  or the Add row does (Add).
- **The search.** It lives only in the rail from 1024px and mirrors the
  Library's `q`: typing and submitting opens `#/library?q=…`, and the field
  shows the current query. On the Library itself it filters the list as
  you type, like the Library's own field below 1024px. `/` focuses it (or the Library's own field when
  one is on screen); below 1024px `/` opens the Library and focuses its
  search after the render.
- **The dock (<1024px).** Five stops — Home, Library, Practice, Wallet, You
  — fixed at the bottom edge: 60px tall on phones, 64px on tablets, with
  the inner row capped at 520px so a tablet reads as one thumb-wide rail.
  Active is a solid blue icon tile and a heavier ink label, plus
  `aria-current`; never colour alone. The only badge is Practice's due
  count, in highlighter yellow, because yellow means memory. There is no
  floating action button and no raised stop: Add lives in the rail, Home's
  Add words door and the Library.
- **You (`#/more`).** A real page at every width, the dock's fifth stop and
  the rail's profile card. Its `h1` is You; it opens with the learner's
  identity (level, country), three numbers (words, due today, day streak)
  and the one primary Add words action, then the places the margin does not
  hold as grouped index cards — Your words (Words you mix up), Plan (To-do, Split view, Paths, Progress), Explore (Articles,
  Votube), App (Settings, Share, Backup & move) and VOLISH (Community,
  About, external) — from each item's `youGroup`. Rows are at least 56px:
  icon tile, label, count where the item has one, and a chevron (the
  external mark for doors that leave). The page closes on "Your words stay
  on this device." Settings is both a rail row and a You row; there is no
  More redirect at any width.
- **Current families.** The activities keep Practice current; `#/library?…`
  keeps Library and `#/wallet?…` keeps Wallet; on the rail Articles and
  Votube carry their own items (the article and Votube channel/watch pages
  included). The dock has no stop for them, so its You stop stands in
  there, exactly as it stands in for every other page with no dock stop of
  its own — Settings, Share, Backup & move, Progress, Paths, Today, Pairs
  and Add. On the rail the profile card owns `#/more` and those same
  stopless pages, with exceptions: Settings, Words you mix up, Notes,
  To-do and Split view keep their own rows current and the card stands
  down, so only one thing is ever filled.
- **Counts** ride on five items: Recall shows `totals().due` in the
  highlighter (yellow means memory); Learn new words shows today's
  allowance left, capped at the unlearned queue; Library shows
  `totals().words`, capped at `99+`; Wallet shows `wallet().length`;
  Articles shows `VS_ARTICLES.length`. The dock carries only Practice's due
  count, so the shelf never turns into a dashboard.
- **Band crossings.** The two projections are one list and one focus
  contract: resizing across 1024 re-renders the newly visible nav, moves
  focus from the hidden nav's destination to the same destination in the
  visible one, and leaves `#view` focused if the item has no counterpart.
  Focus survives a re-render by `data-nav-id` (capture/restore), so a live
  count updating never drops the keyboard.
- Print & PDF stays in the Library's More actions, and Tricky words stays
  on the Practice page. Words you mix up keeps its Practice Focus row and,
  since screen rebuild 10 (2026-12-13), also has a rail row in Your words
  and a You row in a Your words group, because one door was too hard to
  find ([pairs-page.md](pairs-page.md)).

The Practice page (`#/practice`) moved to its own file when it was
rebuilt (2026-12-13): [practice-page.md](practice-page.md).
