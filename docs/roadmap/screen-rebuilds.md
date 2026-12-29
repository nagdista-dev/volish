# Roadmap - Screen rebuild sequence (Gate 1 detail)

Part of [ROADMAP.md](../ROADMAP.md) - start there. Queued by the founder
on 2026-12-13 with his numbering preserved in brackets. This sequence is
the remaining Gate 1 work: screen by screen, in this priority order.

> **Status update 2026-12-29:** items marked Done/Built below shipped in
> those forms (their "screenshot baseline is owed" lines are 2026-12-13
> records). Items with no Done marker (12 Profile popup, 13 Progress,
> 15 Share words, 16 Practice activities) carry no completion claim in
> this file — verify against the design contracts before scheduling.
> A duplicated "2. Word Library" block that carried Home's done note
> was merged into item 1 on 2026-12-29.

## Governing rules for every screen below

- **Pages, not boxes** [17]. Every destination is designed as a full
  page with its own head, hierarchy and room to breathe. Cards are for
  discrete items only, never containers that trap a whole page.
- **Any broken UI/UX gets fixed as encountered** [16]. Review every page
  and component touched for logic errors, design defects, overflow,
  dead ends and accessibility faults (the Gate 1 error-hunting rule).
- **First-time mobile ease** [14]. A new user on a phone must be able to
  navigate and use every screen without difficulty; mobile is the priority
  and tablet/desktop stay equally usable (Gate 1 widths and both themes,
  identity test, screenshot baseline per screen).

## The sequence

1. **Home** [1]. The most important page: attractive and clear on every
   screen size, one next step, today's plan obvious at a glance.
   **Done 2026-12-13**: the stage card carries the one next step and, on
   its cream side, today's plan with per-stage counts and the daily goal;
   see [design/home-and-layout.md](../design/home-and-layout.md). The
   four-width Light and Night screenshot baseline note is a 2026-12-13
   record: the rebuild was checked by code only then.
2. **Word Library** [2]. Easy, organized and easy to use on every screen:
   find, filter and open words without friction at phone to desktop widths.
   (No Done claim recorded in this file for this item.)
3. **Practice page** [3]. Restyle and rebuild its layout and design for
   every screen, keeping the one-next-step chain.
   *Done 2026-12-13:* rebuilt as three sections (Today with the plan's
   stages and the one next step, the ways to practise, Focus on); see
   [design/practice-page.md](../design/practice-page.md).
   Checked by code only; the screenshot baseline at the four widths in
   Light and Night is still owed.
4. **Recall page** [4]. Design it as a full page, not a box, built
   professionally for phone, tablet and desktop. Built 2026-12-13
   ([design/patterns-study.md](../design/patterns-study.md)); awaits
   its screenshot baseline at 375/768/1024/1280, Light and Night.
5. **Round-complete page** [5]. Rebuild professionally for every screen:
   the summary moment after learning/practice rounds. Built 2026-12-13
   ([design/patterns-study.md](../design/patterns-study.md)); awaits
   its screenshot baseline. Other activities can pass `score` later
   (item 16).
6. **Wallet** [6]. Rebuild and redesign professionally for every screen.
   It is not usable today and its design must be redone, not patched.
   **Done 2026-12-13 (in review):** rebuilt as one page — keep line on the
   paper, folder chips, a ruled list of words, tools only from two words,
   select mode on demand; spec in
   [design/patterns-add-wallet-paths.md](../design/patterns-add-wallet-paths.md).
   Checked by code and the build only; the screenshot baseline is owed.
7. **Articles and reading sources** [7]. Add more reading sources suited
   to lower-level students (below the current B2-C2 band, licences
   verified), and make the Articles pages more attractive still on top
   of the rebuilt reader base.
   **Done 2026-12-13 (in review):** a second source, Simple English
   Wikipedia (CC BY-SA 4.0, licence read on its Main Page; 36 hand-picked
   pages checked live), an Easier shelf with a level-fit line for A1-B1
   learners, per-source credit and source lines; spec in
   [design/articles-page.md](../design/articles-page.md). Checked by code,
   the build and an offline API fixture; the screenshot baseline is owed.
8. **VoTube** [8]. Redesign the channel/video cards and every linked
   page so a video page feels like a real video page — a pleasure to
   browse and watch, on every screen.
   **Done 2026-12-13 (in review):** channel strip and a newest-first
   video grid on the feed, frameless thumbnail cards, a channel head with
   filter chips, and a watch page with the player first, the channel row,
   a folding description box and Up next; spec in
   [design/votube.md](../design/votube.md). Checked by code and the build
   only; the screenshot baseline is owed.
9. **Settings** [9]. Fully usable and aligned with the app's current
   identity everywhere. **Done 2026-12-13 (in review):** rebuilt on the
   shared page head and section titles, sticky section chips below 1200px
   and the summary index from 1200px, both following the section being
   read; spec in [design/settings-page.md](../design/settings-page.md).
   Checked by code and the build only; the screenshot baseline at the four
   widths in Light and Night is owed.
10. **Pairs - the words you mix up** [10]. Fix discoverability first (the
    page is hard to reach today), then redesign it professionally on
    every screen. This pulls the queued Mixed Words redo forward into
    Gate 1. **Done 2026-12-13 (in review):** a rail row in Your words, a
    You row, a word-page door and a find field make it reachable; the
    list, one pair and the compare form are rebuilt as pages (no card
    holds a page; a 300px rail from 1200px); spec in
    [design/pairs-page.md](../design/pairs-page.md). Checked by code and
    the build only; the screenshot baseline is owed.
11. **Backup** [11]. Make the page easy and clear so a learner always
    knows where their data is, how to back it up, restore it and move it.
    **Done 2026-12-13 (in review):** four sections in the learner's order
    (On this device with Save, Restore with a read-first file card, Move,
    Words as a spreadsheet); spec in
    [design/backup-page.md](../design/backup-page.md). Checked by code,
    the build and tests only; the screenshot baseline is owed.
12. **Profile popup (level and country change)** [12]. Improve the popup
    that changes level and country until it is genuinely easy to use.
13. **Progress** [13]. Show the truly important things first, organized:
    week, mastered growth, accuracy, streak — nothing else competing.
14. **Add words** [14]. Use the page fully as the simple way in: remove
    what is not important, and make adding with AI easy end to end.
    **Done 2026-12-21 (in review):** one wide centred column at every
    width, the Newest-words rail removed (words added on the screen
    return as a "Just added" strip), doors and chapter full column
    width, a named clickable stepper for the AI flow, and the missing
    step-1 reason written under the ask buttons. A second pass the
    same day rebuilt the AI flow's first step around the learner:
    starting points as outcome cards inside the step, the profile as
    one quiet data line, action-named steps, and Next gated with its
    reason written under it. Behaviour, drafts and handoffs unchanged;
    spec in
    [design/patterns-add-wallet-paths.md](../design/patterns-add-wallet-paths.md) → Add words.
15. **Share words** [15]. Rebuild the share page professionally for
    every screen: choose, title, send by link/QR/message/file.
16. **Practice activities - Spell, Quiz, Match, Recall** [18]. Make each
    activity better and beginner-proof from anywhere: a first-time
    learner can start, answer, recover from mistakes and finish a round
    on phone, tablet and desktop without help.
