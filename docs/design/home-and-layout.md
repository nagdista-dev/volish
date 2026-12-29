# Design - Home signature and layout

Part of [DESIGN.md](../DESIGN.md) - start there.

## The signature

Rebuilt 2026-12-13 (screen rebuild item 1): Home answers one question,
what do I do now, and shows the whole day at a glance.

Home runs on one 12-column grid at ≥1024px (founder steer, 2026-12-29,
after every fixed width prescription — the 680px column, the tiers,
one-column-full-width — was withdrawn as wrong): the masthead spans 12,
the stage 7 beside Today's plan 5, the Word of the day door 12, then
Keep going / Recently added / Your week 4 each in one row, and the path
and backup strips full width. One gutter (`--s-5`), one row gap
(`--s-6`); tops align because each row is one grid row. Below 1024px the
same items stack in one column in DOM order — mobile first, and the
order never changes at any width. No card containers, fixed typography.
Above the stage sits the masthead: greeting, date (sentence case at
every width) and the quiet streak chip. The stage itself is the page top,
not a box: the kicker, the next action as a complete sentence in plain
ink (no highlighter band — the band wrapped mid-phrase and read as a
selection accident; breaks are authored between phrase segments, never
an orphan word), a quiet method line, and one blue CTA row carrying
the step's count and estimate. That CTA is the page's one primary
action. The headline's balance keeps wrapped lines even instead of
orphaned.

Under the stage, ruled by a hairline, sits **Today's plan** in the same
column: a short list of the day's stages (Recall, Learn when there are
new words, Practise), each with one node style (check when done, filled
number when current, outline number when next), its name and what it
holds today ("12 words due", "5 new words", "1 of 5 rounds done",
"Opens after you learn today"). The current stage is named in words
("Learn — now"); finished stages are checked. State is always in
words, never colour alone, and the rows are read, not pressed, so the
CTA stays the one way in. With no words yet the plan shows the first
three steps (Add a word, Learn it, Recall it). The daily goal is one
line at the plan's foot (label, `6 / 50 · 44 to go`, an 8px ink bar —
highlighter only once met) with the counting rule under it ("Answers
and new words both count"), repeated in the bar's aria-label. There is
no goal dial.

Under the stage sits the **Word of the day** door (moved 2026-12-29): one
ruled row — the label and, when the day cache has it, today's word — linking
to its own page (`#/word-of-the-day`, views/word-of-the-day.js), where the
word lives as a minimal dictionary entry (word, pronunciation, labelled
definition and example, source line crediting Wiktionary (CC BY-SA 4.0) and
any dictionary its IPA or example came from) with its add/keep actions. The
door never fetches and never competes with the stage CTA (the page's one
primary action); offline and error states live on the word's own page.
Once fetched it is cached on the device for that UTC day. The Settings
switch (Online helpers → Word of the day, on by default) removes the door
and the page's word entirely.

Under that: **Keep going**, ruled door rows that lead somewhere today:
Add words always first (the dock has no Add stop, so Home carries it on
phones), then New words, Quick 5 and Mix-ups only when they hold
something, and never the door the CTA already opens. Each door is one
row (name, note, arrow) at every width. Then **Recently added** (the
three newest words as ruled rows: word, sense, status and date; the
example and hear live on the word page), **Your week** (a ruled section:
answers and days studied, seven bars with today in highlighter gold,
then the segmented mastery track — ink and line-strong segments, never
a solid yellow bar — and counts; the full report stays on #/progress),
the active path strip and the backup nudge, all in the same single
column at every width. The stage is never recoloured by the chosen
accent; the highlighter (small marks only) and logo blue are the
fixed identity.

The pocket capture strip described in earlier versions is not on Home:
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
  Pocket, You — 60px tall on phones and 64px on tablets, with the inner
  row capped at 520px on a tablet. From 1024px a fixed, labelled 240px
  (`15rem`) rail takes over: brand, Home, the
  Study / Your words / Explore groups, Settings pinned at the foot, and
  the profile card. There is no sixth stop and no raised action in the
  dock: Add lives on Home's Add words door and in the Library, whose
  search field is the one word search at every width. The
  country, streak and profile are content on Home and You, not chrome.
  (See "The margin" for the landmark and current rules.)
- **Home** (#/) takes the full `--content-max` on a 12-column grid
  (≥1024px; one stacked column below): masthead (greeting, date, streak chip), the
  stage sentence in plain ink with its method line and the one blue CTA
  row, Today's plan as ruled steps with the daily goal as one line + ink
  bar, the Word of the day door row, Keep-going door rows, Recently added
  as ruled word rows (word, sense, status, date), Your week as a ruled
  section (answers and days over seven bars, segmented mastery track and
  counts), then the active path and the backup nudge — in that order at
  every width, on the grid's columns, no page-level boxes. The stage's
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
  page). Under it: the Word of the day door, then Keep going doors,
  Recently added, Your week, the
  path and the backup nudge; one column below 1200px, and from 1200px
  a main column (doors, recent words) beside a `--home-rail-w` side
  column (week, path, backup). See "The signature" above.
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
  `--ink-2`) inside the same `role=progressbar` — aria values + live count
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
