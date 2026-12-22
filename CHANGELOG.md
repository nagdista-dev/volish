# Changelog

User-visible changes, newest first. Add a line in the same commit that ships
the change, and link the decision in [docs/DECISIONS.md](docs/DECISIONS.md)
when one applies. Past history is in git log; search-operations history is
in [docs/SEO-SETUP.md](docs/SEO-SETUP.md) §7. The `v10` / `v20` / `V4.x`
stamps inside specs are spec versions, not releases — release naming is TBD.

## Unreleased

### Changed

- Lookup page reads as one notebook column: the Arabic meaning leads as a
  full-width band on the same edge as the definition and example below it
  (no more right/left zigzag between the zones), and every door — Add to
  words, Make with AI, Keep in pocket, Copy result, Use this meaning and
  More examples — is a framed button you can see at rest. See
  [docs/DECISIONS.md](docs/DECISIONS.md) (2026-12-22).

- Lookup **Back** now returns to the page you tapped the word in — even
  after the app reloads or resumes onto the lookup page — instead of
  landing on Home. See [docs/DECISIONS.md](docs/DECISIONS.md) (2026-12-22).

- Wallet renamed to **Pocket** (جيبك in the Arabic interface): words you
  save for later — from reading, watching or typing — now wait in your
  pocket, in folders, until you add them to your words. Old `#/wallet`
  links still open the Pocket. The same pass unifies two duplicate
  names: a Paths item is now a **Path** (was "roadmap"), and **VoTube**
  is spelled one way everywhere. See
  [docs/DECISIONS.md](docs/DECISIONS.md) (2026-12-22).

### Added

- **Paste an article**: copy text from anywhere (or open a `.txt`/`.md`
  file) with **Add an article** on the Articles page, and read it right
  here — tap any word to hear it, see its meaning and keep it, exactly
  like a fetched article. Your pastes stay only on this device, appear
  under the **Yours** source, print with their credit, and can be
  deleted from their card. The reader margin now stands beside the text
  from 1024px (a kept bar on phones opens it in a sheet), the index
  spreads into two columns on wide screens, and the reader gains
  **Continue** on the index, **Listen** (hear it read aloud), **Focus**
  (a quiet page) and **Find** in the article. See
  [docs/DECISIONS.md](docs/DECISIONS.md) (2026-12-22).

- **Read is yours to mark**: articles no longer mark themselves read on
  opening or scrolling — **Mark as read** at the end of an article is
  your tap, and **Mark as unread** beside it undoes it.

- Lookup page doors: **Add to words** (pins the meaning on screen), **Make
  with AI** and **Copy result** join Keep in pocket in the footer; other
  meanings can be picked with Use this meaning; a word known only in Arabic
  (Sicily) now shows its meaning instead of "I don't know this word", and a
  failed lookup offers a spelling fix plus the AI / write-it-yourself
  doors. See [docs/DECISIONS.md](docs/DECISIONS.md) (2026-12-22).

- **Shelves** (أرفف الكلمات in the Arabic interface): ready-made word
  shelves you browse and add from — one word or a whole shelf — into
  your Library, where each kept card is an ordinary word carrying the
  shelf's name as a tag. Ships with twenty-one shelves and 645 words: CEFR essentials A1–C2 (A1 and A2 deepened with question words, frequency adverbs, people and places), IELTS
  Academic core, TOEFL iBT core, Idioms & phrases, Phrasal verbs,
  False friends, Pairs Arabs mix up, Bored or boring? (-ed/-ing
  adjectives), Say it better, Time & dates, Food & kitchen, Technology & phones, Health & body,
  Shopping & services, Business & meetings and Out and about;
  every card is complete
  like a Library card (definition, example, pronunciation, a clear
  Arabic gloss, a memory hook and a common Arab-learner mistake where
  one is real). Search works in English and Arabic, everything works
  offline, and nothing is sent anywhere. Browse shows a continue stage
  for a partly-kept shelf and kind filters (Levels / Exams /
  Collections), the empty Library links here too, and kept words can be removed again from their shelf card (with undo). See [docs/DECISIONS.md](docs/DECISIONS.md) (2026-12-22).

- Articles rebuilt as a reader's contents page: no in-page sidebar at
  any width — a sticky level row (All / Easier A1–B1 / B2 / Advanced /
  Saved) over scrolling topic chips, live search, a lead article and
  ruled editorial rows, with level + topic + search combinable in the
  link. Articles now load live in your browser instead of coming
  bundled: Simple English Wikipedia, English Wikinews, Global Voices,
  The Conversation (through a small reader service) and public-domain
  books — hundreds of pieces across 16 topics, with only source-
  declared levels badged and a source filter beside the topic chips,
  plus outward practice doors for CEFR-graded reading elsewhere.
  Refreshing Articles always shows the newest copy; offline, the last
  fetched articles stay on this device, and Settings → Articles online
  can stop the fetching. See
  [docs/DECISIONS.md](docs/DECISIONS.md) (2026-12-21).
- Ask here with your own AI key (BYOK): paste any provider's API key
  (DeepSeek, OpenAI, OpenRouter, Gemini, Groq, or a custom endpoint)
  in Settings → Online helpers, and every "ask an AI" door in VOLISH —
  With AI word batches, Fill it in with AI, Pairs and Notes — answers
  right inside the page and fills the fields for you. No leaving the
  site, no VOLISH account, and the key never leaves this device except
  to the provider you chose (and never rides in a backup). Off by
  default; the ChatGPT/Claude/Copy doors stay as fallbacks.
- Ask here reliability: provider model lists updated (Gemini's dead
  2.0 models and other retired names replaced, free models first),
  any model name can be typed in Settings (with the provider's live
  list as suggestions), switching provider remembers each one's
  model and address, and failures now say what actually happened —
  offline only when you are offline, the provider's own message when
  it refuses, and if VOLISH ever switches you to a carried free
  model it says so instead of changing it silently. See
  [docs/DECISIONS.md](docs/DECISIONS.md) (2026-12-21).
- Split view on large screens: open the Wallet and VoTube side by
  side (from the rail's Split view, either order), drag the divider
  to resize each pane, swap them in one tap, and keep following
  videos and folders inside their own pane. The rail's Add words
  button and word search moved into the Library page, where the
  Library's own search already was.
- To-do list (`#/todo`): write today's study plan before you start —
  your own tasks with an optional note, time estimate and repeat, plus
  suggestions VOLISH brings from your library (words due today, new
  words waiting, today's practice, your course's next lesson). Tasks
  linked to an activity tick themselves off when you finish it, and
  anything left from yesterday waits in a morning note you answer
  once. Home shows today's progress on the list, and it stays on this
  device, in your backup too. See [docs/DECISIONS.md](docs/DECISIONS.md)
  (2026-12-20).

- Word lookup page, widened and made a proper translation page: a tapped
  word's page now uses the same page width as every other screen (it was
  capped at a narrow dialog width), the Arabic meaning reads larger, and
  the not-found / offline messages sit as one clear block with a proper
  Try again button instead of scattered lines. It also shows a few other
  meanings with their Arabic glosses, the word's own example sentence,
  synonyms you can tap through to, the sentence you met the word in, and
  more example sentences on tap; part-of-speech labels follow the
  interface language. See [docs/DECISIONS.md](docs/DECISIONS.md)
  (2026-12-19).
- Level check at first run: if you do not know your English level, setup
  now offers 12 quick questions (about a minute, in English, with "I
  don't know" always available). Your answers suggest a starting level —
  nothing is set for you: confirm the suggestion or pick any level
  yourself, and change it any time in Settings. See
  [docs/DECISIONS.md](docs/DECISIONS.md) (2026-12-19).
- Courses: free YouTube course playlists to browse and watch in order,
  inside VOLISH (You page and the desktop rail, under Explore). Each
  course shows its lessons, total time and your progress — watched
  lessons, percent, time left and where to continue. Videos play in
  place only when you press play (or open on YouTube), and your progress
  stays on this device, in your backup too. The first courses are
  ZAmericanEnglish's English conversation course, level one (9 lessons)
  and its phonetics course: English sounds and correct pronunciation of
  the letters, from zero (14 lessons) — plus, taught in English,
  English with Alex's Learn English Grammar series (102 lessons, all
  levels), and BBC Learning English's 6 Minute English: six-minute
  vocabulary and listening discussions (471 available lessons), and
  the BBC's English at Work: workplace language for interviews,
  meetings and emails (67 lessons) — and English Coach Chad's
  shadowing and repeat-after-me speaking practice (92 lessons) — and,
  taught in Arabic, انجليزي شوارع مع samex's sentence-templates series
  (سلسلة القوالب, 17 lessons).
  Browse by skill or by the language a course is taught in. A course
  longer than 20 lessons shows its first 20 here and sends you to the
  full playlist on YouTube for the rest, so big courses stay light.
  See [docs/DECISIONS.md](docs/DECISIONS.md) (2026-12-17).
- Arabic interface: VOLISH can now speak Arabic for its own words —
  buttons, headings, help and first-run screens — in Modern Standard
  Arabic. A new learner starts from Arabic at the very first step and
  taps English only to switch; anyone can switch later in
  Settings → Language & level. If you already use VOLISH, nothing
  changes until you switch. Your words, definitions, examples and
  lessons stay in English either way. See
  [docs/DECISIONS.md](docs/DECISIONS.md) (2026-12-16).
- Paper notes: your own notebook page in Notes (the You page, the
  desktop rail and a Home door). Write anything — a grammar rule, a
  plan, words to keep — on a ruled sheet, format it (headings, lists,
  highlight, quote), and it saves itself on this device. Ask AI to
  write or tidy it from its title at your level and in your spoken
  Arabic, paste the answer back onto the sheet, then print it,
  download it as PDF or as a text file. Notes ride along in your
  backup file. See [docs/DECISIONS.md](docs/DECISIONS.md) (2026-12-15).
- Word of the day on Home: one new English word a day from Wiktionary
  (free, no account or key), with pronunciation and an example when free
  dictionaries have them. Add it to your words like any word from Add, or
  leave it — the card is quiet, under today's plan, and can be turned off
  in Settings → Online helpers. See [docs/DECISIONS.md](docs/DECISIONS.md)
  (2026-12-15).
- Votube starts useful: the first visit brings three lists (Podcasts,
  Arab, English) and two teaching channels already on the device,
  ZAmericanEnglish in Arab and Learn English With TV Series in English.
  They are ordinary local records — keep, move or remove them; deleting
  one never brings it back.
- Easier reads in Articles: pages from Simple English Wikipedia, written
  in simple words for people learning English, on everyday topics (the
  Nile, camels, the water cycle, trains, money and more). An Easier
  button opens them, and learners at A1-B1 see a line that points there
  first. Each page names its source, its volunteer writers and its
  licence (CC BY-SA 4.0), and says what was left out.

### Changed

- Small print, finished: the "Ask the AI" step's description is
  translated at last (it was missing from the catalogue), the Add
  words foot links are gone, the words/paste/text boxes start from
  the same side as the page language instead of the left in Arabic,
  dialect names read in the interface language everywhere (العربية
  المصرية in Arabic, Egyptian Arabic in English), the empty-library
  card takes the full page width, and its starter-words button is
  translated. Ask-here's hover no longer washes its white copy out.
- Wallet in Arabic now fits like it does in English: the three row
  doors stay on one line instead of the trash dropping underneath
  (the Arabic labels are wider), the word, its definition and the
  column head start at the same edge, and on phones the doors share
  one line at 320px too. Deleting a folder now confirms inside its
  own row in the folders sheet instead of opening a dialog over it,
  with its explanation properly translated — it used to show in
  English in the Arabic interface.
- Add words now uses the Library page's own full width, and its three
  doors carry one-line outcomes (One word · From any text · All at
  once) that fit every phone width without wrapping ragged.
- Adding with AI opens simpler, in Arabic and English alike: the
  three starting points (your words, a topic, Arabic) are now choices
  with their outcome written on them inside the first step instead of
  a second row of tabs, the level-and-dialect line sits quietly above
  the flow, the steps carry action names (Choose a starting point ·
  How to ask · Paste its answer · Check, then add), and Next waits
  disabled with its reason written under it until your starting point
  is usable.
- Wallet now reads as a page, not a stack of boxes: the keep panel and
  the word list sit straight on the paper with ruled rows like the
  Library — no white card, border or shadow around either, and on
  phones the rows stay ruled on the paper instead of becoming cards.
  The width is used too: the word and folder columns flex to fill the
  row instead of clustering at the start edge with the third door
  wrapping underneath. The kept sentence no longer shows in the list
  (it stays stored, searchable, and travels with the word into Add /
  Make with AI), and the keep panel's sentence box is always there
  now — a plain field under the word field, no reveal link to hunt
  for. Every door feels like a button again: Make with AI is a framed
  button like the bulk bar's, and the remove and folder-delete trash
  icons are framed squares. The chip that opens folder management is
  labelled "Folders" now, because that sheet is also where a folder
  you no longer need is deleted, its words moving to General. See
  [docs/DECISIONS.md](docs/DECISIONS.md) (2026-12-21).
- Add words rebuilt as one wide centred column you read as a page,
  not a stack of boxes: the Newest words rail is gone (words you add
  return as a small "Just added" strip on the page itself), the three
  ways in span the full column, the form and the AI steps sit on the
  paper separated by hairlines, and adding with AI carries a named
  stepper — Start, Ask the AI, Paste its answer, Check — with the
  reason the ask buttons are waiting written under them instead of
  hidden in a tooltip. Asking here now shows its thinking while it
  runs: the model named in the status line, a moving bar, and Stop on
  screen — and until a key is set it stands disabled with its reason
  on the tile, every AI door in the app wearing the robot mark. Same
  behaviour, drafts and wallet handoffs; nothing about how words are
  saved changed.
- About page rewritten in Arabic: VOLISH now opens as the free,
  open-source English-learning workspace it is — not a flashcard app —
  with a short hero and the full feature catalogue up front (wallet,
  library, recall and practice, reading, VoTube, Courses, Paths, paper
  notes, print/PDF, card images, sharing, progress, backup and themes),
  and the FAQ and structured data kept in step.
- Word of the day paints into its own card now, instead of redrawing
  the whole home page when the fetch lands — one less full-page repaint
  (and focus/scroll churn) on the first open of the day; a burst of
  auto-filled words likewise redraws home once, not once per word.
- Word of the day sits in two zones: from 1024px the English island
  stands in the first column and its actions and source in a ruled
  column beside it, using the space the single column left empty;
  below that they stack on one start-aligned column in both languages.
  The roadmap's Continue button rises to its title line instead of
  floating mid-strip.
- The Library menu scrim now covers the whole screen: the sidebar and
  the dock dim with the page while More actions / Practise is open,
  the menu is the only lit paper, and tapping anywhere outside it —
  margin included — closes it.
- Nothing-to-recall now sits on the pages' measure: as a primary place
  (the Recall nav stop) it spans the wide content column start-aligned
  like Home and Practice, instead of floating in the centred activity
  column a live round uses. Its title, lead and tally keep their sizes.
- Home's stage columns now share one top edge: the next step starts at
  the plan title's line instead of floating centred in the card, the
  plan column matches the stage's top padding at wide widths, every
  section head row stands one tap-height tall so neighbouring columns'
  titles and the cards under them line up, and the newest-words row
  fits three across at 1280px instead of wrapping two-plus-one.
- Column tops line up: on Practice the Today card now drops by exactly
  the Focus head's height from 1200px so both cards share one top edge,
  and on Home the plan column's top padding matches the stage's between
  680px and 1024px, so the kicker and the plan title share one top edge.
- Lookup page rebuilt as two language zones: from 1200px the Arabic
  translation stands in its own column beside the English meaning
  behind one hairline — both labels on the same top edge — instead of
  stacking across the full width and zigzagging between right- and
  left-aligned blocks. The headword is now left-aligned in both
  languages with Listen/Copy beside it, the Arabic gloss steps up as
  the primary line, and Keep-in-wallet is content-width on wider
  screens (full-width only in the phone sticky foot).
- Practice settles in sequence: the plan marks land in order, the next
  step's count draws its highlighter, and the mode tiles settle as one
  grid. A lone last tile spans its row instead of leaving a hole, and
  the head line bolds only its counts.
- One pick, one card, one numbered marker: Wallet's labelled selects
  (Show, Sort, Saves to), Library's Sort field, the Wallet keep panel
  and bulk bar, and the first-time numbered markers now share the same
  components instead of parallel copies — same measured sizes, kept in
  one place where they cannot drift apart.
- Wallet settles in sequence: kept words fade in order on arrival
  (opacity only, still under reduced motion), the bulk Make-with-AI
  sits beside the title it acts on at desktop width, the Show and Sort
  picks share one width, and searching no longer re-reads the whole
  wallet behind the scenes on every keystroke.
- Home settles in stages: the stage highlighter now draws itself, today's
  plan marks land in order, the week bars rise from their base and the
  doors and newest words settle once on arrival — all still, under
  reduced motion. The week figure steps below the stage headline, the
  Word of the day keeps one measure at the reading start in Arabic, and
  a lone third door spans its row instead of leaving a hole.
- Typography pass (hierarchy fixed): page titles now clearly outrank
  section titles, which outrank card and word titles, on every screen.
  The Home greeting ("Good evening.") is now the size of a page title;
  section titles share one size everywhere (slightly larger on phones);
  word titles in the Wallet and on Home cards step down below them;
  activity screens keep their compact title as a named style. Small
  meta text keeps one caption size and one leading; numbers line up
  only where they should (counters, timers, stats), not inside
  sentences. Arabic headings take their documented leading on the
  guides and About. On phones the Wallet Show/Sort selectors no longer
  clip their words, and two long field hints were shortened to fit
  their boxes ("English or Arabic", "e.g. tool — two meanings"). The
  printed sheet's smallest lines rise to the same 12px floor as the
  app. Headings a screen reader meets are now strictly ordered
  (one h1 per screen, no skipped levels — including the Notes editor,
  which announced none). Decisions D-013–D-019 in
  [design-system/DECISIONS.md](design-system/DECISIONS.md).
- Design unification pass: every selected chip, filter and toggle now uses
  the same solid logo-blue "chosen" look (the profile region chips and the
  reminder week included), disabled controls share one dimming, error lines
  in forms share one style, and hover feedback no longer sticks on touch
  screens. Nothing you learned moves; the desk just reads as one desk.
  See [docs/DECISIONS.md](docs/DECISIONS.md) (2026-12-15).
- Round 2 of the same pass: the level and dialect pickers are now one
  shared component in first run and in Settings (same look, same keyboard
  behavior), small icons and fields snapped to the shared sizes (a few
  1–2px adjustments you won't notice), the dock's current-stop focus ring
  is now visible in light themes, and printing from any screen uses one
  shared paper layout. Intentional visual changes are listed in
  `design-system/VISUAL_REPORT.md`.
- Round 3 (closeout): the same pass, locked in — a slightly deeper focus
  ring in light themes, the Claude provider tile a touch deeper, night
  hint text a touch brighter, the rose Night button hover and the OpenAI
  tile a touch deeper (all contrast-verified), dead styles removed,
  and the design gate now runs automatically on every push (CI) so the
  system cannot drift again. Nothing you learned moves.

- Votube's channel strip is now a row of channel pictures: All channels
  comes first, then your channels, with a blue dot for unwatched videos
  and the name on hover or focus. The strip stays short however many
  channels you follow.
- Votube checks your channels together, up to eight in one request, and
  remembers a good answer: a channel is checked at most once an hour,
  manual checks ask for fresh videos, and a channel that failed waits
  before it is tried again. The reader keeps a six-hour copy, so a
  YouTube hiccup shows your last good videos instead of an error.
- Votube says Unwatched instead of a "new" count, since a feed only
  carries the latest videos and the old number could not say how many
  were really new. The channel page filter and the feed shelf use the
  same word.
- Settings rebuilt to match the rest of the app: the same page title and
  one-line description as every page, section titles like Practice's, the
  Learning section's daily rhythm in one line under its title instead of a
  box inside the card, and shorter Grammar check and Votube feed notes. The
  section chips stay pinned at the top while you scroll, and the chips (or,
  from 1200px, the side index) follow the section you are reading. The
  side index no longer squeezes the page at 1024-1199px, and Start again
  sits in a card edged in red.
- Backup & move rebuilt so it always says where your words are: an "On
  this device" card with your words, studied words, notes and last
  backup, and Save backup file right with them. Restoring now shows what a
  backup file holds (when it was saved, its words and notes) before you
  choose Merge or Replace. Moving and spreadsheets each have their own
  section.
- Words you mix up is easier to find and rebuilt as pages: it now has a
  row in the computer's side menu (under Library and Wallet), a row on
  the You page, and a "Compare with a word you mix up" door in every
  word's More actions. The list gains a find field from six pairs; one
  pair reads as a page with the two words large, the difference first,
  each word's use side by side and your other pairs beside it on a wide
  screen; the compare form is three steps on the page instead of a box.
- Votube rebuilt to browse and watch like a real video site: the feed
  opens with a strip of your channels (new ones first, each saying what
  is new) and then every new video newest first in a grid, with watched
  ones after; cards show the channel, title, when and length under a
  bare thumbnail. A channel page has a proper head (picture, name, how
  many videos, a link to the channel on YouTube) and All / New /
  Watched / Shorts filters. The watch page puts the video first (edge to
  edge on a phone), then the title, the channel row with Mark watched,
  a description box that folds long text, and Up next beside it.
- Recall is now a full page rather than a box: the sheet stays at the top
  (showing the answer no longer makes the page jump on a phone), runs edge
  to edge on phones, and each answer button says what it does to the word
  ("back tomorrow", "back in 7 days"). The empty Recall and 5-minute review
  pages explain how words come back.
- The round-finished page is rebuilt: the score sits under a split line
  for Recall, the numbers are larger from tablet up, and from 1200px the
  word lists sit beside the score. A round that offers "Stop for now" no
  longer shows a second "Done" button.
- Library rebuilt for finding words at every width: search first, every active filter shown as a removable chip, a results line with the count and Sort, the rail search filtering live on the Library, the tabs and Filters pinned while the list scrolls on a computer, the words set on the page (one card per word on a phone), and empty results that name the search or tab and offer the way back.
- Wallet rebuilt as one page: the keep line sits on the page, words are a
  ruled list with Add to words as the main door, search and filters show
  only from two words, ticks appear only in Select mode, and a new wallet
  explains the three ways a word lands there.
- Wallet is now a filing desk on wide screens: the keep line is a paper
  panel you write a word on, folders stand as a sticky rail of drawer
  tabs on the left from 1024px, and the tools join one row from 1200px,
  with every word's doors under the word.
- Home rebuilt around one next step: the stage is one index card with the
  next action and, on its cream margin, today's plan (each stage with what
  it holds and Now / Done) with the daily goal as a bar at its foot. The
  big goal dial is gone, Keep going shows only doors that lead somewhere
  (Add words always), and from 1200px the week, roadmap and backup sit in a
  side column the width of the plan.

### Fixed

- Split view panes are truly isolated now, and Wallet/VoTube are
  responsive again outside it. Inside the split, navigating one pane
  (a wallet folder, opening a video), pressing Enter in the wallet, or
  undoing from a toast no longer repaints the other pane or restarts
  its playing video — the embed itself is carried across repaints
  whenever the same video is still showing. Outside the split, the
  Wallet and VoTube layouts key off the window width again (their
  container queries had no container to resolve against, so desktop
  layouts never applied), and shrinking the window below 1200px
  stands the pair down even after navigating inside a pane.
- The Library's word search is visible on desktop again: moving the
  search out of the rail left the Library's own field hidden from
  1024px up, so a computer screen had no search box at all. Search,
  Filters and the status tabs now share the one pinned bar at every
  width, and `/` lands in the field directly.
- Home's stage headline no longer spills past its card on narrow
  screens: a counted sentence ("5 new words are waiting.") in one
  phrase was wider than the stage column on a phone — and wider than
  the main column beside Today's plan at tablet widths, in Arabic
  above all — so it clipped at the card edge and pushed the blue
  action tile past the card with it. The headline now wraps balanced
  inside such a phrase, and the stage column is capped at the card's
  width so nothing inside it can widen the card again.
- Home's Arabic alignment: the Keep-going doors' physical padding is
  logical now, so the icon tile sits at the same start-edge distance as
  in English (it was 4px further out in Arabic), and the hover arrows
  on the stage CTA, section links, doors and Pairs cards nudge toward
  the inline-end edge in RTL — the section-link arrow also keeps its
  RTL flip on hover instead of being un-flipped by the hover
  transform and pointing backward. English unchanged.
- Arabic alignment on the Library table and the word page: table rows
  no longer sit 12px off their headers in Arabic (the row's physical
  left padding is logical now, mirroring the header), the word page's
  English definition, example, forms and sounds flush to the same edge
  as their Arabic chapter titles instead of floating at the far side of
  their measure against the memory register, the reading column's
  gutter sits between the registers in both languages (it was a
  physical right padding, which in Arabic landed on the page edge),
  the Arabic meaning's synonyms join with «،» instead of wrapping with
  trailing dashes at the far edge, and the Recall progress lines
  («Day 4 of 6», «11 right · 0 wrong») are composed whole through the
  catalogue so they read and translate correctly in Arabic instead of
  scrambling. English UI unchanged.
- The round-finished lists (Moving forward, Words to look at again) now
  get the wide two-column page they were designed for from 1200px: the
  summary's own 720px measure no longer caps the widened page, so the
  lists rail keeps its full `--content-max` share. Before, the rail was
  squeezed to about 300px and the facts column starved the word column
  until long English headwords broke one letter per line («Corporation»,
  «Versatile», «Jury») in the Arabic interface.
- The word-of-the-day card on Home now keeps its English word,
  pronunciation, definition and example in one left-to-right alignment
  in the Arabic interface too — speaker beside the word, pronunciation
  reading «Adjective · /…/», each label over its own text — instead of
  mirroring the word row, scrambling the pronunciation line and
  stranding the labels at the opposite edge. The card's buttons stay
  Arabic-first in Arabic, as elsewhere. See
  [docs/DECISIONS.md](docs/DECISIONS.md) (2026-12-16).
- The empty Recall page, the Learn fold («Show the word»), the
  end-of-round session banners («Your first session is done.») and the
  Articles rail and filter chips («Saved by you», «Easier») and Home's
  caught-up line («Next recall: …»), the Today page and the Home
  roadmap card, the word edit form, the reset-word confirm and the
  Use it screen and roadmap names now follow
  the Arabic interface too, and the spaced-days ruler reads 1 → 60 in
  both languages. They were missed by the first Arabic pass: their
  strings are built dynamically, so the catalogue never saw them.
- The Arabic interface now covers the whole app: the leftover screens
  the first Arabic pass missed — Wallet and Pairs empty states,
  Paths, Progress dates and counts, Share steps, Backup & transfer,
  Votube, the word page, every activity header, toast, button and
  empty state, the Add-words page, the level-and-dialect sheet, and
  the offline/404 pages — follow the learner's chosen interface
  language, with dates, numbers and counts formatted for that
  language. English mode is unchanged.
- Slow loads no longer show the page summary under the opening screen: on a
  slow store the splash hands over to the loading card alone, centred,
  instead of the static summary sprawling below it — and a slow first
  screen such as Pairs or Print opens on the same card, not a blank page.
- Votube can add any public channel again: a pasted @handle, channel link
  or video link resolves to its channel and latest videos every time,
  without a YouTube API key. A channel saved before, or one whose check
  failed, retries cleanly instead of staying stuck, and an open channel
  page follows its handle to the real channel instead of saying "not
  found". Channels are also re-checked automatically once their saved
  answer is an hour old, so "latest" stays latest.
- Votube channel pictures come back: a picture that stopped loading is
  fetched fresh again instead of showing the channel initial forever,
  and refreshing Votube asks for the current picture too.

### Removed
