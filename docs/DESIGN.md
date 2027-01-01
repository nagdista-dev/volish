# Design — The Catalog Desk

The visual world of VOLISH, written 2026-12-31. One surface, one accent,
words first. This file is the contract; `app/css/tokens.css` is the values.

## Thesis

Every word is a catalog entry. The learner's library is a card catalog on a
warm desk: entries are ruled, numbered, and calm; the day's work is the next
entry to pull. The design refuses the dashboard: no KPI tiles, no nested
boxes, no saturated fills. Hierarchy comes from type size, spacing, and
alignment first; hairlines second; cards last and rarely.

## Palette

Day — warm paper, one temperature:

| Role | Value | Token |
| --- | --- | --- |
| Ground | `#F4EFE3` | `--paper` |
| Card | `#FFFDF4` | `--surface` |
| Quiet fill | `#ECE5D3` | `--surface-2` |
| Ink | `#24211A` | `--ink` |
| Secondary ink | `#5C5648` | `--ink-2` |
| Meta ink | `#655E4B` | `--ink-3` |
| Accent (ink blue) | `#2B48D6` | `--brand` / `--brand-fill` |
| Accent deep | `#2039B5` | `--brand-hover` |
| Accent soft | `#E5EAFF` | `--brand-soft` |
| Learning mark | `#FFE066` | `--mark` |
| Hairline | `#E2D9C4` | `--line` |
| Strong hairline | `#C9BC9C` | `--line-strong` |

Night — the same desk under a lamp: ground `#14120E`, card `#1B1913`,
fill `#24211C`, ink `#EDE6D6`, secondary `#B8B09C`, meta `#A79E88`, accent
fill `#3A54CF` with a white label, text tint `#AAB6DD`, mark
`#DCB562` (the yellow highlighter, lamplit at night), lines `#35301F` / `#4E4630`.

Rules: the accent is rationed to the one primary action and the current
state (current nav item, current step). Large areas stay paper or ink.
No gradients, no glass, no saturated stage fills. Green means right, red
means wrong, the pale teal mark means "the word being learned" — nothing
else borrows those meanings. The nine Settings accents still recolor
actions only, on top of this palette.

## Type

All faces are bundled locally in `app/fonts/` (OFL, via `tools/vendor.py`);
nothing is fetched.

| Face | Role |
| --- | --- |
| Playpen Sans | `--font-word`: English words and headlines; `--font-body`: interface chrome and body text; `--font-brand` for the wordmark |
| IBM Plex Sans Arabic | `--font-arabic`: Arabic chrome, set one step larger (`--arabic-scale`) |
| Playpen Sans + Noto Serif | `--font-ipa`: pronunciation, Noto behind it for IPA glyphs |

Scale: `--text-xs` (13px) is the floor; headings use the existing token
scale. Weights are restricted to 400/500/600/700. No negative tracking.

## Layout

- The margin is the navigation, unchanged: labelled rail from 1024px,
  five-stop floating pill dock below it, You page (`#/more`) holding the
  rest. No top app bar at any width.
- Pages sit on the paper ground. A catalog card is the one signature
  surface: the study card in activities keeps its double-rule frame
  and entry number; the session panel on Home is a single-rule card
  (the words waiting as chips, no entry number). Everything else is
  ruled sections on the ground, never boxes inside boxes.
- Home (`#/`): one centered column at `--home-max` (880px) at every
  width, every section sharing its edges, 48px between sections and
  16px inside them — masthead (greeting and date on one line), the
  session card as the one dominant element (next-step sentence, the
  words waiting as compact chips, the one primary button at natural
  width with its time estimate; a single hairline, no inner frame),
  then today's plan as a slim stepper (vertical on phones) with the
  daily goal bar under it, Your progress as one compact summary
  (streak, answers this week, mastery — or a single encouraging line
  while everything is zero), Word of the day as a quiet card with the
  phrase capped at 30px (a proverb is labelled a proverb), Your words
  as ruled rows only when they do not merely repeat the session
  card's chips, and Quick actions only while they hold words.
- Responsive bands are the canonical four: under 600, 600–1023, from
  1024, from 1200. Content measures are tokens (`--content-max`,
  `--home-max` for Home). Nothing scrolls sideways; touch targets stay
  at least 44px.

## Components

Shared pieces live in their existing CSS homes and take all color and
type from tokens: buttons (`.btn`), chips, sheets, progress meters, word
rows, the study card. The catalog frame is one pattern, defined once
for the study card: outer hairline, inner hairline offset by 8px,
entry number top-right. Meters use ink or the mark, never a second
saturated fill.

## Motion

Opacity and transform only, 140–320ms on the token easings. State changes
answer the learner's action; nothing animates on a timer. Reduced motion
collapses movement (system.css); forced-colors keeps every state legible
without color.

## Language and data rules that shape the pixels

- Learning content is English and left-to-right in both interface
  languages; chrome follows the learner's language (Arabic MSA
  pre-selected for a new learner, English available), with full RTL via
  CSS logical properties.
- A word's Arabic meaning appears only in its four established homes
  (Library word card, lookup page, exported card image, Shelves
  catalogue card). It never appears on Home.
- Home never fetches the word of the day; it reads the day cache only.

## Accessibility floors

WCAG AA contrast on every text token pair (enforced in `tools/check.py`);
visible 2px focus ring on keyboard focus only; state always in words,
never color alone; layouts hold at 1.25× text size.
