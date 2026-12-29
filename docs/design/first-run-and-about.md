# Design - First run and the About page

Part of [DESIGN.md](../DESIGN.md) - start there.

## First run (`#/start`)

The gate is `firstRun()` in `app.js`: no profile, no words and no wallet.
Opening `#/` or `#/library` then replaces the entry with `#/start` (an empty
Home is never a place to go back to), and all chrome hides (`body[data-mode="start"]`).

- **Four short steps, language first.** Language (which carries the
  welcome on a new install), country, level, ready. A four-segment
  progress rail, "Step N of 4" and a Back control are the persistent
  chrome; the primary action is pinned at the panel's foot on every step
  and every width, above the safe area. The browser Back button walks
  the steps (one `pushState` per forward step, `popstate` re-renders
  without pushing); moving to a step focuses its title and returns to
  the top. Step 1 is the welcome — a promise, one lede naming the six
  review days, and the first real question (the interface language) —
  so no tap is spent on a screen that only says hello. Picking a
  language flips `<html lang/dir>` live and re-renders the current step
  in that language in place (the setting is written only at the final
  action); the two cards are the level cards' native-radio pattern,
  each label in its own script island (English / العربية).
- **A split desk.** From 1024px the logo-blue stage is 44% (clamped
  420–640px), sticky and full height, carrying a custom flat SVG word card
  (`advice`, IPA, sense) over a log-spaced 1·3·7·14·30·60 review rail; the
  paper panel holds the steps at `--start-panel-max` (560px). Below 1024px
  the stage stacks above the panel and, once step 1 is answered, collapses
  to the brand bar so the question owns the screen. Below 1024px the credit
  and method line step aside; on a phone most of the stage padding does
  too, so the first question clears the pinned action. A short-landscape
  phone drops the art. The SVG is decorative (`aria-hidden`) — the stage
  line and the real card carry the meaning — and uses only paper geometry:
  no mascot, no gradients, no Arabic. The stage brand is the mark alone —
  the V and its gold highlighter directly on the field, no capsule and no
  wordmark; the link keeps the accessible name "VOLISH — home".
- **Country is a visible native select**, 23 English options grouped by
  `VS.REGIONS` with Clear Arabic first as a register, not a country. The
  live panel under it names the dialect and says, in one sentence, what
  future meanings will be written in; no stored-meaning Arabic is
  displayed there (in Arabic UI mode the panel text itself follows the
  catalogue like all chrome). Defaults are the saved setting, then this
  session's draft, then the browser language's region, then Egypt (A2
  for level; the language step defaults saved → draft → Arabic for a
  brand-new learner — founder amendment 2026-12-16 — flipping the
  runtime before the first render so the Arabic card is already live),
  so the action works on the first tap.
- **Level is six native radio cards** on one visible A1→C2 scale: code,
  name, note, and a check. Two-up from 600px (one per row inside the narrow
  1024–1199 split panel), one per row on phones. A live hint names the first
  word the level will seed and updates in place on a change, with no
  re-render and no focus loss.
- **The level check is a detour, not a fifth step.** From the level
  cards, "Not sure of your level?" opens twelve English questions inside
  the same desk (the rail still reads Step 3 of 4; the pinned foot hides
  and each phase carries its own actions; browser Back returns to the
  cards). No right/wrong colour ever shows, and "I don't know" is always
  offered, so guessing cannot push the suggestion up. The result names
  the suggested level with its tip and a plain score line; "Use this
  level" checks that card and patches the live first word exactly like
  a manual pick, and "Choose a different level" simply returns.
- **Ready shows the actual first card**: the chosen level's first starter on
  the cream study surface — word, IPA, definition, example, speak and level
  badge — followed by the five words as compact chips. New learners get
  "Add 5 words"; returning learners get "Everything is set." and "Save and
  go Home", with the five hidden. A returning learner also has a Home
  exit on the stage. The action never promises a lesson it does not open:
  the seeds land in the library and Home opens.
- **Nothing is saved until the final action.** An unfinished choice
  (language included — the draft carries `lang` beside country and
  level) rides in the session draft (`volish-start-draft`, the sanctioned
  exception in `tools/check.py`), which survives a tab
  restore/duplicate — not a fresh tab. The last action seeds the five
  complete starters
  (`app/data/starters.js`, offline, no AI call; every starter carries a
  ≤4-word `sense` and a ≥4-word definition ending in terminal punctuation,
  verified by `tools/check.py`) only if the library is empty; on failure it
  stays here with a toast. Returning learners seed nothing. An emptied
  library later shows one compact recovery card — Add a word, or "Get 5
  starter words" — not a marketing lesson.
- **Accessibility and fit:** step changes move focus to the new title and
  scroll to the top; the rail is a real progressbar (1–4); the level field is
  a fieldset with one legend; the dialect panel announces changes politely,
  and the live first word is its own polite status. Every focused control
  clears the pinned foot via `scroll-margin-bottom`, and all controls clear
  the 44px touch floor. Verified at 320px and 1.25× text with no horizontal
  scroll, in both themes; forced colours fall back to native controls.
  Reduced motion removes every entrance; the preview word settles on a
  change and the stage mark and rail draw once.
## The About page (`about.html`)

`about.html` is an Arabic-first static surface (`website/css/about.css`, no app JS), a sibling of the `/ar/` hub and guides generated by `tools/build_guides.py`; the marketing layer is Arabic by design; the app's learning content is English in both interface languages (the chrome follows the learner's choice). Its layout: sticky paper header (centred brand row, centred section nav), a two-column
hero whose preview is a CSS-drawn mini home screen (decorative, `aria-hidden`,
so it can never drift from the real UI), numbered step cards, a six-tick
ruler, teacher specimens, a hairline feature list, a split privacy card, install
cards, a native FAQ and a tinted final CTA. Arabic headings use IBM Plex Sans Arabic;
English labels are isolated LTR islands and tap sequences use "ثم", never a
bidi arrow. Every anchor clears the sticky header via `html`
`scroll-padding-top: 120px` in `site.css` (144px at ≤700px, where the
header wraps to two rows); no horizontal scroll at 320px or 1.25× text.
