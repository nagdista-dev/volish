# Content

Voice, languages, labels and messages. [PRODUCT.md](PRODUCT.md) owns the
language rule (English learning content; Arabic chrome since
2026-12-16, pre-selected at first run) and [DESIGN.md](DESIGN.md) owns the glossary
and the teacher's marks; this file owns tone, surfaces and copy rules, and
links to those owners instead of restating them.

## Languages by surface

| Surface | Language |
| --- | --- |
| The app chrome (buttons, headings, help, onboarding, splash, celebrations) | The learner's interface language: Modern Standard Arabic pre-selected at first run for a new learner, English if they tap it there, both changeable in Settings (`settings.lang`; existing learners stay English until they switch). Chrome copy is authored in pinned English literals and presented through the catalogue when Arabic is on — learning content never follows this switch |
| App-supplied Arabic meaning | Exactly four places: the Library word card's "In Arabic" field, the lookup page when the learner opens it (Arabic primary, English definition secondary; short Arabic help line there only when a lookup fails or no gloss exists), the card image exported from a word (the learner's Arabic meaning; the rest of the image is English), and a Shelves catalogue card (a bundled word's gloss in clear Modern Standard Arabic beside its English definition; learner words never appear on catalogue cards, and once added the gloss lives in the first three homes) — D-019 as amended 2026-12-22, enforced by `tools/check.py`. Interface-language Arabic is chrome only, never a fifth meaning home |
| The learner's own Arabic (typed words, notes, sentences) | Shown as they wrote it |
| Reading the learner's chosen dialect | Dialect display names follow the interface language (Arabic names in the Arabic UI, English names in the English UI; founder ruling 2026-12-21 — the name is chrome, never the stored meaning's wording); the dialect anchors AI prompts for the stored Arabic meaning ([architecture/routes-and-first-run.md](architecture/routes-and-first-run.md) → First run) |
| Marketing pages (`about.html`, `/ar/` and `/en/` guides) | Arabic by design (clear, warm MSA for all Arab countries; English terms in Latin script); `about.html` is currently Egyptian — whether to unify it is still open ([DOCS-AUDIT.md](DOCS-AUDIT.md) decision 9) |
| TikTok photo-post slides + captions (marketing) | Egyptian Arabic gloss on designed marketing slides is allowed as a marketing layer (never claimed as in-app display); every slide carries the footer disclaimer `الشرح بالعربي للبوست ده بس. جوه ڤوليش التعريف والمثال بالإنجليزي.`; captions are Egyptian Arabic + `volish.nagdista.com` as plain text until a clickable bio link is verified live (2026-12-14: personal account, no link field). D-019 app rule unchanged |

Note: one line in [seo-strategy/job-audience-positioning.md](seo-strategy/job-audience-positioning.md) §3 still describes Arabic
appearing in traps and explanations. [PRODUCT.md](PRODUCT.md) (2026-12-16 decision) wins;
fix the SEO line when those files are reviewed.

## Tone

- The app speaks like a teacher who has marked thousands of Arab learners'
  notebooks — never like a machine. Short human sentences, one clear next
  step, never a paragraph of instructions.
- The audience is Arabic-speaking learners only. Write for their lives,
  schooling and dialects: every prompt — AI card prompts included — states
  the Arab learner and, where chosen, their country and dialect. Never
  write for a generic global user. Native speakers review tone and
  examples, and the standard keeps improving round by round.
- Marketing copy: warm, not academic. Match how people actually search.
- No AI tells: no negative-parallel reveals, no forced triads, no em-dash
  chains. Read it aloud; if it sounds generated, rewrite it.
- Mistakes are margin notes, not failures: explain the fix in one line
  (AVOID → SAY), keep the learner's words in their own ink, never red-page
  the screen ([design/teacher-marks.md](design/teacher-marks.md) → The teacher's marks).

## Labels and messages

- Use the glossary terms exactly ([design/system.md](design/system.md) → Words we use):
  Learn, Recall, Quiz, Spell, Match, Speak, Use it, Due, New / Learning /
  Mastered, Your words, Pocket, Articles, VoTube, Where you met it,
  Backup & move, To-do. Never Cards/Flashcards, Review/Test, Deck, Saved/Inbox,
  Overdue, Box 3, Data/Transfer as place names.
- One primary action per screen, named as a complete next step where the
  surface carries a sentence (Home's stage: "You have **3 words** to
  recall."). Supporting actions stay quiet.
- Activity verdicts are one word — "Correct", "Not quite", "Almost" —
  with the teaching in the line under it, never a sentence about the
  typing ("You typed it right."). Saying a typed-right answer was luck
  is the plain "I forgot", not "Actually, I forgot".
- Confirmations name the exact scope in the title; destructive actions turn
  red only at the final button. Never the browser's `confirm()`/`alert()`.
- System states (loading, offline, not found) share one anatomy: say what
  happened, reassure that words are safe, offer a way home — never a dead
  end ([design/patterns-study.md](design/patterns-study.md) → System states).
- Empty states keep the same order and wording the design contract fixes
  (e.g. "No definition yet. Add a definition", then "More examples" on the
  word page); do not invent a second empty-state voice per screen.
- Celebration copy follows the interface language: it is written in
  English in code and presented through the catalogue in Arabic UI mode
  (shipped example: "Goal met. Well done."), and counted strings are
  composed whole through `VS.msg`/`VS.uiCount` so no sentence mixes
  languages mid-way. Whether every celebration surface is covered —
  TBD; only shipped strings are recorded here.
- Warnings stay calm and action-first, never scolding: the Arabic-keyboard
  line asks the learner to switch keyboard layout, in `--note` ink — it is
  not marked wrong. A cut or damaged share link opens a calm page saying
  what to ask the sender for ([SHARE.md](SHARE.md)).

## Arabic interface glossary

Views keep rendering the pinned English literals; when the interface
language is Arabic they present these Modern Standard Arabic catalogue
values (quoted from `app/data/ui-ar.json`, 2026-12-16; Latin digits,
brand `ڤوليش`). The English literal stays the key — a stored word,
definition or example is never translated by the chrome switch.

| Pinned English | Arabic UI |
| --- | --- |
| Learn | تعلّم |
| Recall | استرجاع الكلمات |
| Pocket | جيبك |
| Due | حان موعده |
| Home | الرئيسية |
| Library | المكتبة |
| Settings | الإعدادات |
| Your words | كلماتك |
| Articles | المقالات |
| Practice | التدريب |
| Back | رجوع |
| Continue | تابع |
| Interface language | لغة الواجهة |
| Choose your language | اختر لغتك |

Residual after the 2026-12-16 leftover sweep: the dynamic-string class
above is closed — interpolated constants, `textContent` writes,
JS-composed sentences, data-file values (Paths, article
topics) and hardcoded en-GB dates now all go through `VS.t`/`VS.msg`
or the central locale formatters in `core/vs.js` (`VS.fmtDate`,
`VS.fmtTime`, `VS.fmtWeekday`, `VS.fmtNumber`, `VS.fmtRelative`,
`VS.agoText`, `VS.formatDuration`), including toasts, buttons, empty
states, the AI-import form labels (`views/import-ai.js`), the recall
letter hint (`views/recall.js`), the central `speakButton` labels
(`views/shared.js`), and the slow-store splash hint/retry lines
(`app/page.html` boot copy). The offline and 404 system pages follow
the saved UI language through the same read-only `volish-lang`
mirror (pinned lines in `tools/check.py`). Still English in Arabic
mode by design: learning content (definitions, examples, trap and
sound-tip bodies, frequency-band explanation lines), AI prompt text
sent to external chats, pasted card data, stored source phrases
(`From the meaning of…` in `views/wallet.js` sourceLead, kept as
data), the jsPDF print stamps (Latin-only canvas text), the static
no-JS summary in `app/page.html`, and physical keycap glyphs
(H/P/E, Enter). Dialect search matches both the English and Arabic
display names in either interface language.

## Claims (marketing and in-app)

- Every claim is checkable: review days 1, 3, 7, 14, 30, 60; 112 usage
  traps; the 30,000-word frequency list; MIT licence; no account; no API
  key; no ads.
  No user counts, no ratings, no testimonials, no "#1".
- Never claim the app default is "5 words daily" (shipped default is 10 new
  words/day; Settings offer 5/10/20/30). A number may only count items inside
  a post ("خمس أفعال في البوست ده").
- Never write "link in bio" (or «اللينك في البايو») until a clickable link is
  verified live on the profile: as of 2026-12-14 the account has no link field
  (personal accounts need 1,000 followers or a Verified Business Account).
- New copy never uses the former name/domain: brand Arabic is ڤوليش (with ڤ),
  never فوليش; VocabStudy / `vocabstudy.nagdista.com` only in dated history.
- Disclose the bias: comparison pages say plainly "we make VOLISH".
- The maker's credit ("Made by Mahmoud Elnagdy (@nagdista)") lives in exactly four places —
  setup footer, Settings → Help & about, the about-page footer, and every
  printed/PDF page — in ink, never brand colour, never in an activity or a
  popup ([design/teacher-marks.md](design/teacher-marks.md) → The maker's credit).
- State honest limits instead of hiding them: no built-in word lists or
  graded course beyond the 30 starter cards (the word of the day is fetched
  live each day, never bundled, and joins the library only when the learner
  adds it); no native iOS/Android app
  (installable PWA); no automatic sync (QR/file transfer by hand); a new,
  small, open-source project ([seo-strategy/job-audience-positioning.md](seo-strategy/job-audience-positioning.md) §3).

## Welcome greeting (proposed, not shipped)

[ROADMAP.md](ROADMAP.md) R1 proposes a first-open greeting in the learner's
dialect, in Latin script only (Egypt: "Ezzayyak?", Gulf/Iraq: "Shlonak?",
Levant: "Keefak?", Morocco: "Labas?") so it does not breach D-019.
Gender-neutral forms and native-speaker review are required. Decision
needed: ship Latin-script greetings, or amend D-019 with a third Arabic
home (not recommended there). Until decided, the shipped first-run copy in
[DESIGN.md](DESIGN.md) stands unchanged.

## Examples and learning copy

- Usage traps are hand-written: what learners say, what natives say, one
  line on why, and a pattern that finds the mistake. Add new ones in
  `app/js/core/usage-traps.js` and run `node tools/tests/test_traps.js`
  ([CONTRIBUTING.md](../CONTRIBUTING.md)).
- Example sentences come from the dictionary, Tatoeba ("More examples"), or
  the learner's own sentence — the learner's sentence is the first recall
  cue ("Where you met it").
- Localize the context where content is generated or chosen: examples and
  situations match the learner's chosen country and everyday life (school,
  work, travel, family), over a shared Arab base common to all. Shipped
  dictionary examples stay general English until a localized version
  exists, and another country's dialect is never presented as the
  learner's own.
- AI-written card content is English except the single `arabic` meaning
  line; per-level difficulty caps live in `core/ai-prompt.js`
  ([architecture/sharing-and-ai.md](architecture/sharing-and-ai.md) → Adding words with AI).
- The product promise is: "Your words, remembered for good — taught the way
  a good Arab teacher would." ([PRODUCT.md](PRODUCT.md)). Whether the
  search-facing taglines should be unified into one canonical pair is still
  open ([DOCS-AUDIT.md](DOCS-AUDIT.md) decision 11) — TBD.

## Reading pages (SEO surfaces)

- Answer first: each page opens with a direct answer in 2–3 sentences, then
  the detail. Tables and lists over walls of text; one idea per paragraph.
- Date everything: visible "last updated" plus `dateModified` in schema.
- Link out to official competitor sites and to sources for research claims.
- Machine-readable copies (`llms.txt`, `llms-full.txt`, `facts.md`,
  `features.md`, `pricing.md`) are citable surfaces: keep their wording
  aligned with [PRODUCT.md](PRODUCT.md) and the README, with named numbers,
  dates and limits. AI crawlers are allowed on purpose; there is still no
  analytics script ([seo-strategy/technical-and-geo.md](seo-strategy/technical-and-geo.md) §6–§7).
- Full rules: [seo-strategy/keywords-and-content.md](seo-strategy/keywords-and-content.md) §5.
