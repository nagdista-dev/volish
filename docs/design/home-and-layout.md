# Design - Home signature and layout

Part of [DESIGN.md](../DESIGN.md) - start there.

## The signature

Rebuilt 2026-12-13 (screen rebuild item 1): Home answers one question,
what do I do now, and shows the whole day at a glance.

Home opens with one white index card, the stage (`--surface`,
`--r-hero`), not a logo-blue panel. Above it sits the masthead: greeting,
date (sentence case at every width) and the yellow streak ticket. On the
stage's white side: the kicker, the next action as a complete sentence
with the highlighter under its count ("**5 new words** are waiting." —
breaks authored between phrase segments, never an orphan word), a quiet
method line, and one blue CTA tile carrying the step's count and
estimate. That tile is the page's one primary action. The stage's
main column is capped at the card's width (`minmax(0, 1fr)`) so no
child can widen it, and a phrase holding a whole counted sentence
may wrap inside itself when the sentence is wider than its column
(a phone stage, the main column beside the plan margin at tablet
widths — in Arabic above all); the headline's balance keeps those
lines even instead of orphaned.

The stage's cream `--paper-card` side is **Today's plan**: a short ruled
list of the day's stages (Recall, Learn when there are new words,
Practise), each with its numbered mark, its name and what it holds today
("12 words due", "5 new words", "1 of 5 rounds done", "Opens after you
learn today"). The current stage has a filled logo-blue mark and a "Now"
tag; finished stages are checked with a "Done" tag. State is always in
words, never colour alone, and the rows are read, not pressed, so the CTA
stays the one way in. With no words yet the plan shows the first three
steps (Add a word, Learn it, Recall it). The daily goal sits at the
plan's foot: label, `14 / 50`, an 8px bar (`--chart-brand`, highlighter
once met) and the unit said where it is seen ("Answers and new words both
count"), repeated in the bar's aria-label. There is no goal dial.

On a phone the plan is the card's full-width cream footer band under the
CTA. From a 680px page (container query) it becomes the card's margin at
the end side, `--home-rail-w` wide, so from 1200px it lines up with the
side column below.

Under the stage sits the **Word of the day** card (2026-12-15): a quiet
secondary index card — word, part of speech and pronunciation when known,
the labelled English definition and example (when a free dictionary has
one), and a folded source line crediting Wiktionary (CC BY-SA 4.0) and any dictionary
its IPA or example came from. From 1024px the island and its actions/source stand in two columns
behind one hairline (the Lookup zones' pattern), using the space a
single column left empty; below that they stack on one start-aligned
column in both languages. It shows even with an empty library, never
competes with the stage CTA (the page's one primary action), and carries
quiet actions: add the word to the library like any word from Add, keep
it in the wallet for later, or Study now once it is already there. Offline on the day's first open it
says the word needs a connection and offers Retry; once fetched it is
cached on the device for that UTC day. The Settings switch (Online
helpers → Word of the day, on by default) removes the card entirely.

Under the stage: **Keep going**, doors that lead somewhere today: Add
words always first (the dock has no Add stop, so Home carries it on
phones), then New words, Quick 5 and Mix-ups only when they hold
something, and never the door the CTA already opens. Each door is a row
(icon, name, note, arrow): one per row on a phone, side by side from a
680px page. Then **Recently added** (the three newest words as index
cards: word, sense, example, status and date, hear), **Your week** (one
card: answers and days studied, seven bars with today in highlighter
gold, then the segmented mastery track and counts; the full report stays
on #/progress), the active roadmap strip and the backup nudge. Below
1200px they stack in that reading order: doors, roadmap, week, recent
words, backup. From 1200px the page has two columns: doors and recent
words on the left, the week, roadmap and backup in a side column of
`--home-rail-w`. The stage is never recoloured by the chosen accent; the
highlighter and logo blue are the fixed identity.

The wallet capture strip described in earlier versions is not on Home:
Add words is the door, and the one-line word field (`.add-line`,
`.field-xl`) lives on Add and Spell.

`.mark` draws the same highlighter band behind a word. It appears on every new word
(cards, recall, quiz feedback) and draws itself in (`motion.css → mark-draw`).
## Layout

- Content max 1120px (`--content-max`); activities max 720px
  (`--activity-max`) — one task, centred. The study card and its answer bar
  cap at 660px (`--card-max`) so the activity header, the card and the bar
  share one edge. Every other width is a named token in `tokens.css`
  (`--activity-wide`, `--narrow-max`,
  `--print-max`, `--form-narrow`, `--state-max`); a literal width in a view
  stylesheet is a bug.
- 4px spacing grid (`--s-1` … `--s-8`).
- **The page head** is the h1 and the page's actions, side by side when they
  fit (below 600px the actions take their own full-width row). The h1 is
  `--text-2xl` (30px) at every width — one title tier, never a display line.
  The one exception is the one-pair head: its two words are the subject, not
  a title, and keep the word face at `--text-3xl`
  ([pairs-page.md](pairs-page.md)). A line under the title is live status (a
  count, a date, a sender) or a safety line (what is never sent, a
  destructive warning); it never explains what the screen does. Numbered
  steps, controls, cards and empty states carry the explanation, so the
  screen's own work starts above the fold (2026-12-15 page-head
  simplification).
- The margin: no global top bar at any width. Below 1024px a fixed
  five-stop dock sits at the bottom edge — Home, Library, Practice,
  Wallet, You — 60px tall on phones and 64px on tablets, with the inner
  row capped at 520px on a tablet. From 1024px a fixed, labelled 240px
  (`15rem`) rail takes over: brand, Home, the
  Study / Your words / Explore groups, Settings pinned at the foot, and
  the profile card. There is no sixth stop and no raised action in the
  dock: Add lives on Home's Add words door and in the Library, whose
  search field is the one word search at every width. The
  country, streak and profile are content on Home and You, not chrome.
  (See "The margin" for the landmark and current rules.)
- **Home** (#/) is the dashboard: a white recall stage with date and streak,
  the one sentence with the yellow mark, the blue action and its estimate,
  the compact stage map, and the daily goal on its cream margin — a ring
  with label and caption from 600px, a label + track + `14 / 50` footer band
  on a phone (or a ≤420px container). The cream margin keeps the picture
  slip from 600px. On paper under the stage: the wallet capture strip, three
  shortcut tiles (icon, action, count; the hover arrow and long labels only
  where the tile is wide enough), one progress card (this week's answers and
  days over seven bars, then the segmented mastery track and counts),
  "Recently added" (the three newest: word, sense, status, hear; the example
  stays on phones and tablets), the active roadmap and the backup nudge. The
  progress, recently added, roadmap and backup cards share a right rail from
  1200px (sticky on tall desktops); below 1200px they stack full-width under
  the stage, progress first. From 600–1199px the progress card splits the
  week and mastery into two columns inside the full-width card. The stage's
  action clones into a sticky key at ≤1023px once it leaves the screen.
- **The Library** (#/library) is the word list, laid out for finding
  (rebuilt 2026-12-13, screen-rebuilds item 2): the page head (title,
  Practise, the quiet More-actions menu, Add words), then the finding
  tools in the order a learner reaches for them — search
  with Filters beside it, then the status tabs — on a phone the tabs stay
  one compact segmented strip whose natural-width pills wrap and centre
  (four fit one row; a fifth, Due, wraps beneath cleanly) rather than
  scroll offscreen or stretch into half-row cells (below 1024px search
  leads the page with Filters beside it and the tabs under them; from
  1024px search, Filters and the tabs share one bar that stays pinned at
  the top while the list scrolls, in the same order as on a phone). Every
  active filter (the search and each advanced filter; status has its
  tabs) sits as a chip under those tools, its × removes it, with Clear
  all once two or more narrow the list; Clear all keeps the sort. Then
  one results line — how many match ("12 of 120 words") and Sort —
  directly above the words. The head actions share a phone row evenly
  (Practise with More beside it, Add words beside them; stacked in two
  deliberate rows under 375px) instead of Add words stretching alone. The words sit on the page, not in a boxed sheet: column names
  over a rule, hairlines between rows, a row lifting to the card white
  under the pointer or keyboard. Desktop rows read word · meaning and
  example · level · type · frequency · status · hear; at 1024–1199px Type
  and Frequency step out, and a page narrower than 680px turns each word
  into its own small card. A footer button shows the next 60. An empty
  result names the search or the empty status tab and offers the way
  back (Clear the search / Show all words) and Add words. Old `#/words`
  links and `#/?…` filter links land here with their query intact.
- **Home** (#/) is today's page: the masthead (greeting, date, streak),
  then the stage, one white index card with the next step's sentence and
  one blue CTA, and today's plan with the daily goal on its cream side
  (footer band on a phone, end margin of `--home-rail-w` from a 680px
  page). Under it: the Word of the day card, then Keep going doors,
  Recently added, Your week, the
  roadmap and the backup nudge; one column below 1200px, and from 1200px
  a main column (doors, recent words) beside a `--home-rail-w` side
  column (week, roadmap, backup). See "The signature" above.
- **The Library** (#/library) is the word list: title, counts, Practise,
  Add words and the quiet More-actions menu, search, Filters, status tabs
  and Sort (search, Filters and tabs in one pinned bar from 1024px), then
  one table. Desktop rows read word ·
  meaning and example · level · type · frequency · status · hear; at
  1024–1199px Type and Frequency step out, and a page narrower than 680px
  turns each row into a card. Old `#/words` links and `#/?…` filter links
  land here with their query intact.
- Activities ≤1023px hide the dock and show their own header: exit, title,
  scope, count, 4px progress. At ≤1023px the 4px progress becomes a segmented
  strip (one segment per item, binned to ≤20; current segment taller in
  `--brand-fill`) inside the same `role=progressbar` — aria values + live count
  unchanged; from 1024px the continuous bar returns; numbered steppers not used.
  Print stays a browse screen and keeps the dock.
- Phones (≤ 599px): answer buttons sit in a fixed opaque bar under the thumb;
  options stack. The fixed answer bar is retained; text actions never collapse
  to icon-only. Print swaps that bar for Download PDF + an icon-only Print,
  fixed above the dock.
- Add is two columns from 1024px: form left, a Latest words column right
  (260px; 300px from 1200px).
- Touch targets ≥ 44px (`--tap`) everywhere — the touch-floor list in
  `system.css` sets it per control, so a new control joins that list rather
  than sizing itself.
