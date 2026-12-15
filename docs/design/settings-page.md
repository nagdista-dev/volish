# Design - The Settings page

Part of [DESIGN.md](../DESIGN.md) - start there. Split out of
[patterns-screens.md](patterns-screens.md) when the page was rebuilt
(screen rebuild 9, 2026-12-13). Markup: `app/js/shell-settings.js`;
styles: the Settings block in `app/css/overlays.css`.

## Settings (`#/settings`)

- Rebuilt 2026-12-13 (screen rebuild 9) on the standard `.page` frame: the
  shared `.page-head` (h1 Settings; no description line — the section
  headings and row hints say what each control does, and "Your data & the
  app" says everything stays on this device and saves as you change it),
  no Back button of
  its own (the rail row, the dock's You stop and the browser's Back lead out,
  as on every page).
- Every section is open: a `.section-title` h2 with one hint line under it
  and one white hairline list card of rows (a group of discrete controls;
  no card inside a card). Learning's hint line is the live daily rhythm
  (new words a day · goal · round size · break), replacing the old boxed
  "In short" summary. Start again's card is edged in `--bad`.
- Section index: from 1200px a sticky rail beside the sections with a live
  one-line summary per section; the current one is a surface row with the
  identity-blue start edge (`aria-current="location"`), never a second
  filled block beside the app rail's own current row. Below 1200px (the
  1024-1199 band included, where a second 240px rail left rows ~400px
  wide) a full-bleed chip strip sticks to the top of the window
  (`aria-pressed`, the shared `.chip`). Headings carry a scroll margin
  that clears the strip.
- A jump scrolls to and focuses the section heading with no re-render.
  A scroll spy (one passive scroll listener, attached in `mount`, removed
  in `leave`) marks the section being read in both navs and slides the
  pressed chip into view; it stands back during a jump's smooth scroll,
  and at the page's end the last section wins. Each entry starts at the
  first section.
- Rows read label-left / control-right and stack on a phone (segmented
  controls fill the width, buttons too). Wide rows (profile chip, quiz
  checks, accent discs, install) stack under their label below 1200px.
  Hints are `--ink-2`, at most 60ch.
- Binary prefs are switches (`.switch`), including Auto-fill meanings and
  Word of the day (both on by default); multi-way prefs and tri-state
  ones (Grammar check, Votube feed: ask / on / off) stay segmented.
- Sound opens with the hear preview (a speak button, so the current voice,
  speed and recorded choice are heard before changed): full width on a
  phone, its own width from 600px. Look opens with the study-surface
  preview (`.mark` word; the IPA line only while Pronunciation is on),
  theme thumbnail cards, and the accent circle swatches.
- Language & level opens with the Interface language row: a segmented
  English / العربية control (each label in its own script island) that
  saves immediately, flips `<html lang/dir>` and the first-paint mirror,
  and re-renders the page in the new language. Words, definitions and
  lessons stay English in both languages; the row's hint says so.
