# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## What it is
VOLISH is a completely free, open-source, local-first workspace for learning
English, built specifically for Arabic speakers. It is the learner's own
private space on their device, bringing everything they need to learn into
one place: building and remembering vocabulary through spaced recall,
reading articles with tap-to-lookup, following videos from channels they
choose, and practising, printing, sharing and backing up their own words.
No account, no ads, and no server holding their library — their words,
notes and progress stay on their device, and the workspace works offline.

## Who it is for
Any Arabic-speaking learner of English, at any stage: a school or university
student, a learner in a course, someone preparing for an exam, a
professional, or a self-learner. VOLISH is the companion tool they carry
through the learning journey — alongside a course or teacher when they have
one — with one organized personal place for their words, notes, reading,
listening, practice and progress. They study on a phone in short bursts and
on a laptop in long sessions. Many think in Egyptian or another Arabic
dialect and are tired of apps that feel translated or built for someone
else. Setup offers all six CEFR levels (A1–C2) so nobody is turned away.

## The problem it solves
Learning is scattered and leaky. Words, notes, articles and videos live in
different apps, subscriptions and browser tabs, so a word met while reading
or watching is lost, and words that were studied are forgotten. Many tools
charge for that, demand an account, store the learner's library on their
server, or are generic translated products that know nothing about the
mistakes Arabic speakers actually make. VOLISH replaces that fragmentation
with one owned place with a section for each need — add and learn words now
or later, read, listen, write notes and sentences, follow a plan, and see
progress — free, private and working offline.

## The promise
"Your words, remembered for good — taught the way a good Arab teacher would."
This line is the product's tagline. The search-facing positioning (Arabic and
English) lives in [SEO-STRATEGY.md](SEO-STRATEGY.md).

- **English learning content (D-019; interface language added 2026-12-16).**
  Definitions, examples, recall cues and mistake explanations are English in
  both interface languages. A word's Arabic meaning is displayed in exactly
  four places: the Library word card's "In Arabic" field, the
  word/selection lookup page when the learner opens it (Arabic primary
  there, English definition secondary), the card image exported from a
  word (the learner's Arabic meaning on the card; the rest of the image is
  English), and a Shelves catalogue card (the bundled word's gloss in clear
  Modern Standard Arabic beside its English definition — a catalogue
  entry, never a learner word; once added, the gloss lives in the three
  homes above and the learner edits it in the Library). A short Arabic
  help line may appear inside that lookup page only when a lookup cannot
  be completed or no gloss exists — still the same lookup home. No fifth
  home for a word's meaning. The app's own
  chrome (buttons, headings, help, onboarding, splash) follows the
  learner's interface language — Modern Standard Arabic pre-selected
  at first run for a new learner, English there or in Settings when
  they tap or switch (existing learners stay English until they
  switch) — because a beginner should not have to pass a language
  exam to reach the lesson;
  that choice never touches learning content, saved words or progress.
  The learner's own Arabic (typed words, notes) is shown as they wrote
  it. The marketing pages (`about.html`, the `/ar/` guides) are Arabic
  by design and are not the app.
- It knows the mistakes Arabs make: P/B, V/F, silent letters, false friends
  (actually ≠ currently), an Arabic keyboard left on.
- It never feels like a machine: short human sentences, one clear next step.

## Positioning

One owned, free, offline place for an Arabic speaker's English words,
notes, reading and listening — with spaced recall built in and the
mistakes Arabic speakers actually make taught explicitly. Neighboring
tools fragment those needs across subscriptions and accounts, store the
library on their server, or are generic translations; VOLISH's claim is
the combination: private on-device ownership, free forever, and teaching
pitched at Arabic speakers (see The problem it solves and The promise).

## Core features (the current workspace)
- **Organize your own space.** Your Library and Pocket, paper notes you
  write and format yourself (saved on the device, printable), your own
  sentences, tags, filters and search. Words arrive by typing, sharing,
  the bookmarks-bar button, From text, import, or With AI. The library
  starts empty apart from 30 removable starter cards (five per level).
- **Browse ready words (Shelves).** Bundled curated shelves of complete
  cards (CEFR essentials by level, IELTS Academic core, idioms and
  phrases) to browse, search in English or Arabic, and add — one word or
  a whole shelf — into the Library, tagged with the shelf's name; an
  added card is an ordinary library word from that moment on.
- **Learn and remember.** Meet then Check, active recall on spaced days
  (1, 3, 7, 14, 30, 60), Quiz, Spell, Match, Use it, Speak, Pairs and
  Quick 5, plus the usage and sound traps Arabic speakers actually make.
- **Read and listen.** Articles with tap-to-lookup words kept to the
  Pocket, and VoTube: your own chosen YouTube channels in a local watch
  place. **Courses**: chosen free YouTube course playlists, browsed as
  courses with their lessons in order, watched in place, with watched
  marks and progress kept on the device. **Shadow a video**: paste any
  YouTube link (or open one from VoTube/Courses) — its English captions
  load through the reader and are cut into chunks with a time per word;
  tap a word to hear the video from that word and loop the chunk, practise
  in Listen, Repeat and Shadow-along modes, then Say it and see what was
  heard, word by word. A video with no fetchable captions can still be
  shadowed from your own .srt/.vtt file.
- **Plan and track.** On large screens, Split view opens the Pocket
  and VoTube side by side (either order, a draggable divider, each
  pane fully live), beside your own To-do list for today — tasks you write
  before the session, with VOLISH's suggestions from what is due and
  waiting, ticked off automatically when you finish the linked
  activity — beside Home's plan for today, guided Paths and
  Today, and Progress: your week, charts, streaks and milestones.
- **Own it and move it.** Backup and restore, CSV import/export, print and
  PDF layouts, word lists shared by link or QR without a server, and
  device-to-device transfer by QR code.

## Surfaces and mode
The whole app is an **Operate** surface: a study tool where precision, calm
and a clear next step outrank expression. Two surfaces share one library.
**Home** (#/) is today's page: one next step on a catalog card with
today's plan beside it, your progress (streak, week, mastery), the word
of the day plate, your newest words with Add words, and live quick
actions.
**Library** (#/library) is the whole word list: status tabs, filters, sort,
and one row per word. Navigation is one list (`VS.NAV`) drawn as a labelled
rail from 1024px and a five-stop dock below it, with the You page holding
every place the dock cannot. Around them sit the activities, Pocket,
Progress, Paths, and the Explore satellites Articles and VoTube.

## Operating Context

The learner studies on a phone in short bursts and on a laptop in long
sessions, alongside a course or teacher when they have one (see Who it is
for). The workspace home is the learner's own device: words, notes and
progress live in IndexedDB there and the app works offline as an
installable PWA; connected features are optional and off until used.

## Product Principles
1. One next step on every screen.
2. Remember, not just recognise: active recall first.
3. The learner's library, progress and notes never leave the device unless
   the learner exports or shares them.
4. English learning content everywhere, in both interface languages; the
   chrome follows the learner's choice (Arabic MSA pre-selected for a
   new learner at first run, English available; existing learners stay
   English until they switch) — a word's Arabic meaning still shows
   only in its four D-019 homes (the Shelves catalogue cards included,
   bundled words only): the immersion rule above is the whole rule.
5. Open source and readable: plain HTML, CSS and JavaScript anyone can learn from.
6. Free forever: a founding commitment (2026-12-13) — offered as charity
   from the founder's knowledge and as a benefit to Arabic-speaking
   learners, with no accounts, ads, subscriptions or paid tiers.

## What makes it a teacher, not a word list
1. **Use it**: the learner writes their own sentence and the app marks it.
2. **Usage traps**: the mistakes Arab learners make with each word, and why.
3. **Where you met it**: the learner's own sentence is the first recall cue.
4. **Stress you can see**, and real recorded voices.
And a week that ends with a report (Saturday → Friday, ready Thursday).

## Success criteria
Success shows on the learner's own device, with no tracking:
- The learner keeps adding their own words — from daily life, reading and
  listening — and the library grows over time.
- Words stick: recall is completed on spaced days and the mastered count
  grows, while accuracy and tricky words are visible in Progress.
- New words are met in Articles and kept, then learned like any other word.
- Confusable words are told apart (Pairs, similar words, one meaning at a
  time), and sentences the learner writes pass Use it and return in Recall.
- The weekly plan is completed and streaks continue.
Quantitative targets are TBD (set by the founder). Being found and cited is
measured separately in [seo-strategy/job-audience-positioning.md](seo-strategy/job-audience-positioning.md) §1 and
[seo-strategy/measurement-and-plan.md](seo-strategy/measurement-and-plan.md) §8; this
file does not duplicate those measures.

## Evidence on Hand

No analytics or telemetry are collected (Principle 3): success is observed
on the learner's own device — library growth, recall completion, mastered
counts, streaks (Success criteria) — and quantitative targets are TBD,
set by the founder. Being found and cited is measured separately in the
SEO docs linked under Success criteria; this file does not duplicate
those measures. No testimonials, benchmarks or usage data are claimed
anywhere in this record.

## Constraints
- **Free forever, open source.** Completely free for the learner's lifetime
  of the product: no account, ads, analytics, subscriptions or paid
  features, and no server-side library. Licensed MIT. No paid acquisition
  or paid infrastructure in the current model; any spending limit is TBD.
- **Local-first, stated honestly.** Words, progress and notes live in
  IndexedDB on the device. A few optional features call free services when
  the learner uses them: dictionary auto-fill, grammar check, "More
  examples", the VoTube feed reader, the Shadowing room's captions (only
  the video link id is sent; the captions are saved on the device), the word of the day (one English word
  a day from Wiktionary, with pronunciation and examples from free
  dictionaries), and the browser's own speech recognition. Each is
  optional, needs no account or key, and sends only what the feature needs
  (a word, a sentence, a channel id). The core works offline;
  those optional features need a connection when used. Once the word of
  the day is added, it is stored on the device like any other word.
- **Languages.** The app teaches in English in both interface languages:
  the learner chooses English or Arabic (MSA) for the chrome at first run
  or in Settings (Arabic pre-selected for a new learner at first run —
  founder amendment 2026-12-16; existing learners are never switched
  without choosing), while words, definitions, examples and answers stay
  English. A word's Arabic meaning shows only in the four D-019 homes
  above. The learner's chosen country and dialect (English names in the
  UI) shape the stored Arabic meanings written for them, independently of
  the interface language. Marketing pages are Arabic by design and are
  not the app.

## Out of scope (for now)
Built-in course content (beyond the 30 starter cards, the Shelves
catalogue of ready-made word cards the learner adds by hand, the
Paths plans that link to free external resources, and Courses — chosen free
YouTube playlists copied once into `app/data/courses.js` with lessons in
order, videos hosted and played on YouTube, never by VOLISH; the word of the day is
fetched live each day, never bundled, and joins the library only when the
learner adds it), silently assigned CEFR levels (the optional
first-run level check only suggests one; the learner confirms or
chooses themselves — DECISIONS 2026-12-19), a standalone in-app
grammar curriculum, cloud sync (devices meet by QR code instead), accounts,
native store apps (the installable PWA is the app), and anything paid.
Replacing a teacher or a course is also out of scope: VOLISH accompanies
them.
