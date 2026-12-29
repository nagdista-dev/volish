# Design - Patterns: the word page and lookup

Part of [DESIGN.md](../DESIGN.md) - start there.

### The word page (`#/word?id=…`, a two-register study page)

- A full page route, not a dialog: Back returns through history
  (`VS.backOr`), and the learner keeps their place anyway — browse scroll
  places are captured trailing-edge (`sessions.js` `trailingCapture`,
  flushed on pagehide before the save debounce), so the final position —
  the top included — is never dropped; a reload restores the true last
  place. Focus returns to the triggering row through a one-shot token
  (`VS._wordReturnFocusId`) consumed by the library/pairs mount.
- The page is the canvas, not a sheet: no `--surface` frame, no radius,
  no shadow, no separate panel around the hero. The page centres at
  `--word-page-max` (1120px) in the shell; below 600px it goes full-bleed
  and keeps `--word-pad` (20px) at the sides. One Back row opens it.
- Editorial order: the hero masthead, then a sticky running head, then the
  two registers. The hero is the word's front page: `.mark` headword at
  `--text-word` × 1.35 with the spelling face, a 44px hear button and a
  quiet Slow, the sense, then one plain fact line — status dot + state,
  IPA with stress dots, type · level (bold, in its `--lvl-*` colour) ·
  frequency, and "Tricky" as plain text when it applies. "In Arabic" is
  the hero's other masthead fact: a 240px right column from 1200px, a
  hairline row under the meta line below it. Actions follow: one primary
  "Practise this word" (the word-scoped menu), tonal Edit, "Fill in with
  AI" only while fields are missing, and a 44px More actions menu at the
  page's far edge (Card image, Share, "Compare with a word you mix up" —
  or "Compare with "<word>"" when a saved pair holds the word — and
  Delete last). The spelling flag
  (`VS.ui.checkLine`) sits under the actions.
- The running head is the page's spine: a 52px sticky bar with the word,
  the chapter links (one `aria-current="location"`, scroll-spied at a line
  45% down the viewport) and, only after the hero has scrolled away, the
  hear button and a compact Practise menu. Until then the tools are
  `display:none`, `aria-hidden` and `inert`, so two primaries are never on
  screen and nothing hidden can take focus. "Your memory" is the last
  chapter link below 1200px; at 1200px it is hidden because the cream
  register is already beside the dictionary. On a phone the bar becomes
  two rows: the word with hear/Practise, then a horizontally scrolling
  chapter list that keeps the active link in reach without moving the
  page. Chapter links scroll the page, never the address (the router would
  read the hash as a route).
- From 1200px the spread is a 1.35 : 1 two-register page: the dictionary
  register reads down the left (with a 48–64px gutter between the
  registers); the cream memory register (`--paper-card`, one inline
  `--line` edge, 24px inner padding) starts on the same top line and holds
  what the learner has made of the word. Its head is quiet — "Your memory"
  and the added date, level with "Meaning" — and its colophon pins the one
  forward fact, "Next recall", at the foot so the cream field never ends
  in dead space. Below 1200px the spread is one column and the memory
  register becomes a full-bleed page section after the dictionary
  chapters.
- Chapters carry the hierarchy, not cards: Meaning, Example, Mistakes to
  avoid, Remember, Words around it, Sounds, each with a 20px title, one
  hairline between chapters, and a comfortable reading measure. Every trap
  source merges into one Mistakes to avoid chapter in the AVOID/SAY
  pattern (AVOID in quiet ink, SAY in ink); the example keeps the dictionary
  italic voice. The cream register's sections are Where you met it, Your
  sentences, Recall, and Note and tags. Its note is a ruled field on the
  cream (no white card); tags are slips in the margin (the `#` is the
  shape), with the inline add-tag form; Recall keeps the shared 26px ruler
  with its 1 · 3 · 7 · 14 · 30 · 60 path, score and reset. Empty chapters
  keep one order: `No definition yet. Add a definition`, `Find a meaning`,
  `No example yet. Add an example`, then `More examples`.
- Order is importance: Meaning and Example come before anything about the
  learner's memory, and Recall/progress never sits above Meaning, Example
  or Mistakes. Languages are separated by whitespace, not rules.
- Below the page, Previous/Next word follow the list the learner came from
  (captured at open) as page-style links with the neighbour's word, then a
  quiet H/P/E/←/→ shortcut line on fine pointers only.
- Edit and the quick AI panel replace the study page's body in place: the
  running head and the Previous/Next footers go away (they describe a page
  that is no longer there), Back stays, and the page returns with the
  keyboard on the control that opened it. Delete sits last in More
  actions and turns red only at the final confirm. The page arrives with
  the shared `.view-enter` lift; reduced motion removes it.
- Print drops the running head, the actions, the toast, the footers and
  the cream, keeps the two registers in one reading column, and avoids
  breaking a chapter across pages. Forced colours keep the highlighter,
  the ruler and the status dot meaningful.
### The word lookup page (`word-pop.js` / `selection-pop.js`, D-019)

- A full page (`#/lookup?…`) for a tapped word (`.tap-word`, any Latin
  token — one letter included — with a faint `--line-strong` hairline
  underline that turns solid `--brand` on hover and `:focus-visible`,
  solid system colours in forced-colors) and for a
  selection after its Translate tap (see the bar below): headword (plus
  its IPA when a known word already has one),
  Listen, Copy, then flat labelled sections divided by 1px `--line`
  hairlines — no nested panel. **Translation** carries the Arabic gloss
  as the primary line (`lang="ar"`, RTL, `--font-arabic` at
  `--arabic-scale`, letter-spacing 0), from the same sense whose
  definition shows below (at `--text-xl` × `--arabic-scale`, the page's
  one large line), so the gloss matches its part of speech; when
  that sense carries a type the label is POS-aware — the type renders
  in the interface language ("Translation · اسم" in Arabic UI,
  "Translation · Noun" in English UI; founder decision 2026-12-19 —
  the gloss itself stays Arabic-primary in both: D-019's lookup home);
  an unmapped type omits the suffix (plain "Translation"). Opening the
  lookup is the request, so no second tap hides it. The sentence the
  word was tapped in, when one arrived, sits under the headword as
  **Where you met it**. **Meaning** follows with the English definition
  secondary (primary when there is no gloss): the main sense's own
  example when the sense carries one, up to four **Other meanings**
  (each with its own Arabic gloss when one was found — still this
  page, still D-019's home), one-word synonyms as links to their own
  lookups, and lazy Tatoeba **More examples** on tap (the word page's
  pattern; only the English word is sent, only when tapped). A sense with an
  Arabic gloss but no English definition (a proper noun such as Sicily, a
  rare phrase) is a meaning, not a failure: it shows its Translation alone
  with a quiet "No English definition yet." line (2026-12-22). Each other
  meaning offers **Use this meaning**, repainting the pair with that sense
  leading, so the learner picks the sense they met; synonym, base-form and
  spelling-fix links keep the met sentence in their params. A fetched IPA
  joins the head when a known word has none, the main example carries its
  own Listen, and a long met sentence expands in place. This
  fuller card reverses the earlier founder simplification (main sense
  only) at the founder's 2026-12-19 request for a real translation
  page; learning still lives in pocket → library, and Keep still
  stores the English word (+ where you met it) only. The definition
  steps back by colour and weight at
  `--text-md` when a gloss exists, and rises to `--text-lg` as the
  primary answer when none does. Loading and error states are not
  meanings: they render as one label-less message block in the meaning
  box — English line, Arabic help under it at the same edge, tonal Try
  again — so no "Meaning" label ever heads a non-meaning (2026-12-19).
  The page rides the shell's `--content-max` measure like every other
  screen (its old 760px dialog cap retired the same day). At every width
  the page is one reading column: the Translation band, then Meaning
  below it — no side-by-side zones (founder ruling 2026-12-22, after a
  gloss side column and a meaning/margin-rail split were both tried and
  rejected for dead space and broken alignment). The page arrives with
  the shared `.view-enter` lift. One alignment
  system: every section shares the page's `var(--s-3)` inset, each hairline
  sits `var(--s-3)` from the content above and below, and every learning
  zone shares one physical start edge — headword, Translation label and
  gloss, and Meaning all start-aligned left in both interface languages
  (the gloss paragraph itself stays `dir=rtl`, so the Arabic reads RTL
  inside its line), so switching languages never shifts the insets. The footer carries
  the Pocket slip's two doors (2026-12-22): **Add to words** (`.btn-tonal`)
  adds the word now, pinning the shown or picked sense — its Arabic,
  definition, type and example ride along and auto-fill completes the rest;
  with auto-fill off the filled Add form opens instead, so nothing leaves
  the device. **Make with AI** (`.btn`) hands the word, its met sentence and
  the shown sense's Arabic to Add → With AI on its Ask step, as a synthetic
  handoff item — no wallet slip is created. **Keep in pocket** (`.btn`) and
  **Copy result** (`.btn`) sit framed beside them — a door is framed at
  rest, never ghost text (2026-12-22) — grouped at the start at natural
  width from 600px, sharing rows only in the phone sticky foot. Keep still
  stores the English word (+ where you met it) only. **Copy result** copies
  the shown card — word, IPA, Arabic,
  definition, example — as plain text at the learner's tap; the head Copy
  icon still copies the word alone. **Back** returns through in-app
  history to the place the word was tapped in; when the load has no
  in-app history (cold deep link, reload, PWA resume at the lookup
  address) it falls back to the recorded origin (`from`, captured by
  `openWordPop` and carried through synonym/base-form links; the shadow
  room's door records it too), and only then to Home (2026-12-22). The
  gloss is still displayed only
  through the one `popArabicLine` helper (D-019 unchanged).
  When a lookup cannot complete — or no gloss exists — the lookup page
  shows a short Arabic help line under the simple English message (in
  the message block, box-announced; the success announcer stays silent there).
- Selection is two-step: a persistent bar (`selection-pop.js`, one
  singleton row anchored to the selection — below it on touch, where the
  OS selection toolbar owns the space above, lifted clear of that native
  bar when below does not fit) offers Translate (text
  button), Listen, Copy, a Keep/Open slot and Close for full selections
  (1–5 words, ≤80 chars) — no lookup fetch happens until Translate is
  tapped, which navigates to the lookup page. Compact (6–20 words or
  81–300 chars) and field (inside an input, textarea or editable region,
  fine pointer or keyboard only) bars carry Listen + Copy + Close and a
  one-line hint only — no page ever opens for them; longer or Latin-less
  selections show nothing. The bar moves no focus; Translate navigates,
  which focuses the page's headword like every page. A press inside the
  bar never collapses the selection it anchors to, and an explicit dismiss
  holds that exact selection until it changes or collapses. Failure
  states (offline, not found, meanings switched off) keep simple
  action-first messages inside Meaning with a way forward beside the
  message — Make with AI, Add it yourself (the filled one-word form) and
  Try again — plus a "Did you mean …?" chip when the spelling check has a
  fix; Listen/Copy/Keep usable throughout, so no lookup is a dead end
  (2026-12-22).
  The full page is one reading column at every width: Translation as a
  full-width band (label and gloss on the learning zones' start edge,
  left in both languages — the gloss paragraph itself stays `dir=rtl`),
  then Meaning below it behind a hairline — definition, example, other
  meanings, synonyms, more examples in reading order, every row on the
  same start edge. Side-by-side language columns (`--word-ar-w`, to
  2026-12-22) and a main-sense/margin-rail split were both tried and
  rejected by the founder the same day: the gloss column left dead space
  under short glosses, and any split broke the alignment into competing
  columns. The head is an LTR zone in both languages — headword
  start-aligned left with Listen/Copy grouped beside it in framed
  buttons, never stranded at the far edge — and the example's Listen
  hugs its text. **Use this meaning**, **More examples** and the met
  sentence's **Show more** are framed `.btn` doors, not link text
  (2026-12-22).
- Graded pre-answer faces (`data-no-lookup`: Learn fronts, Recall, Quiz,
  Spell, Speak, Use it, Match prompts) never open it — tap-words there are
  inert and selection is suppressed. Teaching and post-answer faces keep
  the full lookup page.
