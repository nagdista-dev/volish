# Design

> **Snapshot note (2026-12-29):** this file is the pre-compaction full
> text kept when `DESIGN.md` became a map (2026-12-15). The live contract
> is [../DESIGN.md](../DESIGN.md) plus its `design/` subfiles; where this
> snapshot and them disagree, they win. Link prefixes were repaired to
> `../design/…` for this file's real location on 2026-12-29.

## Identity foundation: the Arab school desk

VOLISH looks and feels like Arab schooling: paper and books, blue ink, pencil
and eraser, the yellow highlighter, and the teacher's red pen writing in the
margins. The warmth is the warmth of paper and books, organized like a well
kept notebook - sections, margins, hairlines, one card per job. This is the
product identity because VOLISH is a study app, and it is designed on Arab
identity and for all Arabs, with their habits and everything that concerns
them. The school desk is our founding expression of that identity, not its
boundary: Arab identity in VOLISH means the whole life of Arab learners —
language and dialects, countries and cities, family, school, university,
work, travel and everyday situations — and it governs screens, copy,
examples, images and every generated asset. Arab identity is one of the
most important parts of the design and the
look, and it will keep growing in the coming rounds. It is carried by
materials, marks and language support - not by translating the app UI: the
learning content stays English in both interface languages (see Mixed direction in
[design/patterns-screens.md](../design/patterns-screens.md)), with the Arabic
meaning in its four sanctioned homes — the Library card, the lookup page
when opened, the card image exported from a word and a Shelves catalogue
card — while the external marketing
pages are Arabic by design so anyone can quickly understand and find
VOLISH.

The system below is the current base, not the ceiling. Spacing, radii,
shadows and screens will keep improving round by round through the design
tokens, judged first by readability on the phone (most Arab learners start
there) and equally by usability on tablet and desktop.

## Direction: "Study desk"

The learner is an Arabic-speaking English learner at any stage who may
study for **six hours a day**.
Everything serves long, focused sessions:

- **Light by default, Night for the dark room** (V6, Settings → Look → Theme:
  Light / Night / Auto). The app opens in the learner's saved theme: Light
  until they choose otherwise, Night when they chose Night, and the
  device's light or dark when they chose Auto. Night is **a lamplit night
  desk** (rebuilt from scratch for Gate 2, 2026-12-13), calm and low-glare
  for hours of study in a dark room:
  - **The room is soft charcoal, never black.** Four near-neutral steps
    carry the hierarchy (`--paper` `#15171c` → `--surface` `#1c1f25` →
    `--surface-2` `#24272e` → `--surface-3` `#2d3038`), with hairline
    borders (`#2e323a` / `#4c525d`) doing the elevation work. Black behind
    bright text was the old Night's glare.
  - **Ink is lamplit paper, not screen white:** `#e6e3dc` / `#b8b4ac` /
    `#a3a097` (13.3 / 8.1 / 6.2:1 on the surface, every soft ≥ 4.5:1).
  - **The study card is the pool of lamplight:** `--paper-card` is a warm
    charcoal of its own (`#24211c`), never a gold wash (gold mixed into
    cool grey read as olive) and never the quiet-fill grey.
  - **The highlighter glows instead of blazing.** Behind words
    (`.mark`, the New/Learning rows, the typed word, the summary number)
    it is a translucent lamp-gold band with cream ink (`--mark-band`
    `rgb(242 189 76 / .36)`, `--on-mark-band` `#fff3d6`, ≥ 5.5:1 on every
    surface), drawn at once; solid `--mark` (`#dcb562`, dark ink) is kept
    for small marks only — due counts, the goal fill, dots.
  - **The action blue is split by job:** `--brand-fill` is the logo blue's
    family one step deeper than the old night fill (`#3a54cf`, hover
    `#4a63d6`, white label ≥ 5:1) for buttons and fills; `--brand` is a
    quiet slate-blue tint (`#aab6dd`) for links, icons and focus rings.
    Each of the nine accents carries its own tint/fill pair and mixes its
    soft from the fill at 20% into the surface; hint ink stays ≥ 4.5:1 on
    every soft. Green / red stay right and wrong (`#7cc59d` / `#eaa293`,
    ≥ 4.5:1 on surfaces and their softs). An off switch rests on a mid
    slate (`--switch-off` `#6b727e`), not a pale pill.
  - The current place and the first-run stage keep the pinned logo blue
    with white ink in both themes (identity).
  Paper and PDFs are always light. The theme choice is mirrored to
  `localStorage` (`volish-theme` / `volish-accent`, written by
  `applySettings`) so a tiny script in `<head>` (`app/page.html`,
  the guides generator, `about.html`, and inline in `404.html` /
  `offline.html`) applies it before the first paint — no white flash,
  and the static pages follow the learner's own choice, not just the
  device. The inline first-paint colours (`#15171c` / `#e6e3dc`) and the
  system pages' inline tokens must stay in step with `tokens.css`
  (`tools/check.py` checks the system pages).
- **One action accent at a time** — ink blue by default, plus eight alternates in
  Settings → Look (teal, sky, violet, plum, rose, cocoa, amber, graphite) —
  and **one for memory** (highlighter yellow). All nine flat colours pass AA on
  their surfaces. The picker is a row of circle swatches (44px targets,
  28px discs) that wraps; the name rides on the button for screen readers,
  with no visible label on the disc.
- **Green / red only for right / wrong.** Never decoration.
- **One pinned stage, then scarcity.** The first-run hero is the logo-blue
  stage (`--hero-bg` = `--logo-blue`, sampled from the favicon) in both
  themes — the founder identity (blue field, yellow dash), never recoloured
  by the chosen accent or theme. Home's hero is its paper counterpart: an
  index card on `--surface`, not a blue panel (see "The signature").
  Personalization lives in content actions. **VOLISH blue is `#2b48d6`
  solid or it is not blue at all — the action blue is never used as a tint: blue is a solid field, a line, or text, and light blue is simply not our colour. The cool neutrals (`--paper`, `--note-soft`) are slate greys, not blue tints, and the night `--brand-fill` (`#3a54cf`) is the same blue in its dark-room form, not a second brand blue.** Selected/current is that same solid
  reversal everywhere (the rail's current card, the dock's active tile,
  chips, segmented controls — logo blue with white text); large form cards
  (Start levels) and choice cards (see Buttons) are the documented
  exceptions: paper fill with a blue edge (Start levels: 2px logo-blue and
  a check; choice cards: the `--brand` border). Speak buttons and counts are neutral; yellow
  stays memory only (due count, goal fill, New/Learning row bands, the
  typed word). Scarcity is what makes the spend read.
- **Motion answers the learner** and finishes in under a second (two documented
  exceptions: the boot splash and the celebration rain — see Motion). Nothing
  loops — except the mic while it is listening (Speak), which is a live status.
- **Local first.** Fonts ship with the app (`app/fonts`, `tools/vendor.py`);
  no font server, no CDN.
- **Breaks are built in** (Settings → Break reminder, default every 50 minutes).

**Night rebuild (Gate 2, 2026-12-13).** The founder judged the first
Night not good enough; it was recreated from scratch as the lamplit desk
above, and the app now opens by the learner's saved preference. The
contrast ratios are recorded in the Gate 2 pull request; the rebuilt
Night still owes its screenshot baseline (four widths) before Gate 2 is
called passed.

## How this document is organized

| File | Sections |
| --- | --- |
| [design/design-system.md](../design/design-system.md) | The map: token sections, component homes, variants, how-to, the gate |
| [design/tokens-and-type.md](../design/tokens-and-type.md) | Tokens, Type, Sound traps and the keyboard note |
| [design/system.md](../design/system.md) | The system, Words we use (glossary) |
| [design/teacher-marks.md](../design/teacher-marks.md) | The teacher's marks |
| [design/home-and-layout.md](../design/home-and-layout.md) | The signature (Home), Layout |
| [design/first-run-and-about.md](../design/first-run-and-about.md) | First run, The About page |
| [design/patterns-study.md](../design/patterns-study.md) | Patterns intro, Study card and activities, Phones first, System states |
| [design/patterns-word.md](../design/patterns-word.md) | The word page, The word lookup page |
| [design/patterns-add-wallet-paths.md](../design/patterns-add-wallet-paths.md) | Add words, The wallet, Paths |
| [design/margin-and-practice.md](../design/margin-and-practice.md) | The margin |
| [design/practice-page.md](../design/practice-page.md) | The Practice page |
| [design/patterns-screens.md](../design/patterns-screens.md) | Match and Quiz, Share, The card studio, Confirmations, Mixed direction |
| [design/settings-page.md](../design/settings-page.md) | The Settings page |
| [design/backup-page.md](../design/backup-page.md) | The Backup & move page |
| [design/pairs-page.md](../design/pairs-page.md) | Words you mix up (Pairs): how it is found, the list, one pair, the compare form |
| [design/votube.md](../design/votube.md) | VoTube: the feed, channel strip, video cards, one channel, the watch page |
| [design/articles-page.md](../design/articles-page.md) | Articles, the reader, reading sources and the Easier shelf |
| [design/notes-page.md](../design/notes-page.md) | Paper notes: the shelf, the sheet and its toolbar, AI help, print/PDF/download |
| [design/motion-and-celebrations.md](../design/motion-and-celebrations.md) | Motion, Celebrations |

Brand artwork rules live in [BRAND.md](../BRAND.md) and boot timing in
[SPLASH.md](../SPLASH.md).

## Files

App load chain (`tools/build.py` STYLES): `fonts.css` → `tokens.css` → `base.css` → `shell.css` → `components.css` → `overlays.css` → `forms.css` → `word-bits.css` → `ai-bits.css` → `profile-sheet.css` → `views/*.css` → `word-card.css` → `motion.css` → `celebrate.css` → `system.css`, with the lazy four (`app/css/views/print.css`, `app/css/views/word-image.css`, `app/css/views/share.css`, `app/css/views/pairs.css`) loaded on demand. Screens combine components; they never restyle them. The website pages load `fonts.css` + `tokens.css` + `components.css`, then `website/css/{site,about,guide,footer}.css` (see [design/design-system.md](../design/design-system.md)).
