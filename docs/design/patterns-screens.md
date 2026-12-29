# Design - Patterns: remaining screens

Part of [DESIGN.md](../DESIGN.md) - start there.

### Match and Quiz

- Match: the board never jumps (option counts are fixed per screen size);
  a mismatch teaches the difference between the two words.
- Quiz: question and options share one cream-paper board across four
  question shapes. Every answer reveals the full word, and a wrong pick
  shows what that picked word means — the difference is the lesson.
### Share (`#/share`, `#/shared`)

- One screen sends and receives; received links open the received list
  directly. Send by link, QR, message or CSV (up to 200 words); the payload
  carries only dictionary fields the sender chose — never notes or the
  sender's own sentences.
- Share-the-app is its own sheet of brand-mark channels. The community door
  (one WhatsApp group) is always on Home once the library has a word — no
  dismiss, no cooldown, so every newcomer sees it — and permanently in
  Settings and the You page's VOLISH group, never as a popup.
- The Share page also gains a "Shared with you" door to
  `#/pocket?folder=shared` and a "Share VOLISH" button opening the
  app-share sheet.
### Articles (`#/articles`) and the reader (`#/articles/<id>`)

Moved to [articles-page.md](articles-page.md) when the Articles pages and
their reading sources were rebuilt (screen rebuild 7, 2026-12-13).

### Courses (`#/courses`)

- Browse, one course and the lesson watch page (2026-12-17): an Explore
  satellite on the Paths/VoTube patterns — continue stage, course cards,
  a progress rail beside the lessons, and a typographic 16:9 façade
  player with an Up next rail. No remote thumbnails; the embed loads
  only on play.

### VoTube (`#/votube`)

- The feed, every channel, one channel and the watch page are specified
  in [votube.md](votube.md) (screen rebuild item 8, 2026-12-13).
### The card studio (`#/image`)

- Reached only from a word's card ("Card image"); it is in no nav or tab.
  Dictionary fields only — never the learner's notes or sentences.
  Square or story, Daylight or Lamplight, editorial typography, branding,
  and a QR that opens the whole entry ready to add. Canvas faces are
  Fraunces Bold 700 (the headword: single word tracked −2%, phrases
  −1% with word spacing by phrase length (0.08em / 0.12em) — the
  2026-12-19 serif hero; see DECISIONS), Atkinson Hyperlegible Next
  (sense, labels, meaning, example, display and postmark), Amiri Bold
  (the learner's Arabic meaning: the first translation Bold
  full-size, any rest Regular smaller and lighter beside it or below
  it, joined by the Arabic comma whatever separator the stored gloss
  used; Aref Ruqaa hand only for glosses of one or two words, a lone
  short word set ×1.25),
  IBM Plex Sans Arabic (Arabic inside an
  English field), Newsreader italic (the example, set as a quotation
  against the Atkinson definition, and its quote marks), Caveat (hand
  asides — "a word for you" and "Keep this word." only) and Noto Serif (IPA).
  The paper highlighter leans a fixed −1.5° on every card over the
  word's lower band — every line of a multi-line phrase at the same
  relative thickness and opacity, never the last line alone. Meaning and example keep one fixed size per
  format, and the example surrenders lines (never drops out whole)
  before the body would ever reach the closing; spare paper
  stays spare (a story sticker's room). The story's closing (stamp,
  postmark, lines) lifts 104px off the sheet's bottom edge so platform
  caption bars cannot cover it, the QR stamp is sized to stay
  scannable downsized on a phone, and the sienna postmark (tilted
  −8°) overlaps the stamp's edge so seal and code read as one thing
  to scan (the closing line says "code", not "stamp").
- The Quote image studio (`#/quote`, from the You page's "Your words"
  group): the same sheet, formats and papers for a sentence worth
  sharing — a line from a book, a lyric, a saying, or the writer's own
  words. The sentence is Caveat handwriting auto-fitted to the band
  (manual line breaks kept), marked line by line like the headword
  when the writer wants the marker; an optional source line sits
  under it smaller and lighter; the writer's Arabic translation
  follows smaller still (Playpen Sans Arabic, same main/rest
  hierarchy); the
  writer's signature — their name or username — signs the foot of
  the sheet in dark tilted handwriting with a flourish stroke; with
  no signature the sheet carries none anywhere. There is no header
  and no app icon on this sheet at all: the closing row is that
  signature at the left and the enlarged date postmark at the right
  (VOLISH written inside it) — no QR, no tile, no domain line. The
  sentence wraps balanced inside 92% of the content width and
  centers (at 45%) in the safe band (story keeps the top 14% and
  bottom 20% clear of platform chrome); the Arabic sits a step
  lighter than the sentence (ink2 main, ink3 rest; source ink2).
  The
  draft is kept only on this device (the settings store, like notes
  autosave — a refresh brings the words back) and nothing is
  uploaded; only the PNG leaves the device. The Arabic
  here is the writer's own typing, never an app-supplied gloss
  (DECISIONS 2026-12-19 round 8).
### Confirmations, profile, reset, install

- Loss asks in `.confirm`: the title names the exact scope, and destructive
  reads red only at the final button. Never the browser's `confirm()`/
  `alert()` — they block the page and cannot be styled. The tone names
  how much is at stake (`VS.confirm` in core/vs.js, colours in
  overlays.css): `danger` (gone for good — trash/swap/refresh mark,
  solid red), `remove` (undoable removal — the object's icon, quiet
  red), `reset` (progress restarts, content stays — refresh, primary)
  and `go` (a safe switch, resume, apply or rest day — the action's
  icon, primary). Primary is the action accent, never green: green
  stays right/wrong only. A safe "yes" must not wear the danger red.
- The profile chip (level + dialect) opens one sheet from the bar's
  country control (from 600px) and the avatar,
  Settings and first run alike — one place to change who the AI writes for.
- Start over lives in Settings and Backup & move ([backup-page.md](backup-page.md)): backup first, then type
  RESET. The update bar floats above the dock, never over a primary
  button. The compact install nudge sits above the dock on uninstalled
  phones or tablets, with its height reserved at the foot. Later or a
  horizontal swipe hides it for a day; other footer notices and task
  controls take priority.
### Settings (`#/settings`)

- See [settings-page.md](settings-page.md) (rebuilt 2026-12-13).
### Mixed direction

- The chrome follows the learner's interface language (English LTR, or
  Arabic MSA RTL — pre-selected at first run, both changeable in
  Settings) built on logical properties, while learning content stays
  English immersion in both. The app-supplied Arabic meaning displayed
  is the Library word card's "In Arabic" field, the Arabic primary line
  inside the lookup page when the learner opens it (D-019, including its
  short Arabic help line when a lookup fails), the learner's Arabic
  meaning on the exported card image (canvas: RTL, Aref Ruqaa,
  letter-spacing 0), and a Shelves catalogue card's bundled gloss beside
  its English definition — exactly those four homes. In the app's HTML,
  Arabic is set RTL at `--arabic-scale`
  (×1.12): line-height 1.7 in the app, 1.75 for guides body and 1.40–1.50
  for headings, letter-spacing 0 always — positive tracking breaks
  joining. The learner's own Arabic text (notes, typed Arabic) renders
  RTL the same way, and a quoted Arabic word inside English sits on a
  small soft chip so both directions read correctly.
- The font stacks are bidirectional, set by field rather than by a
  `[lang="ar"]` override (attribute selectors lost on specificity to the
  Latin stacks they meant to replace): `--font-word` puts IBM Plex Sans
  Arabic after Atkinson so Arabic runs in mixed English fields render in
  Plex, and `--font-arabic` puts Atkinson after Plex so Latin strays in
  Arabic runs render in Atkinson.
- The studio's canvas faces (Fraunces Bold, Atkinson Hyperlegible
  Next, Aref Ruqaa, IBM Plex Sans Arabic, Newsreader italic, Caveat, Noto
  Serif IPA — see The card studio)
  are the intentional exception: they set the exported artifact, not the
  UI (Atkinson Hyperlegible Next / IBM Plex Sans Arabic).
