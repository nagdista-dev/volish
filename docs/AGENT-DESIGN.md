# Agent design rules

How an AI agent must behave when designing anything new in VOLISH.
[DESIGN.md](DESIGN.md) is the visual contract (tokens, patterns, motion);
this file is the agent-facing summary of it. Where this file and a generic
design guide disagree, this file and [DESIGN.md](DESIGN.md) win.

## Core rule

> The identity is fixed; the design is free to change.
> Fixed (never invent per screen): token values in `tokens.css`,
> typefaces and their roles, the breakpoints, the teacher's marks, the
> brand geometry — see [DESIGN.md](DESIGN.md).
> Free (redesign whenever the current shape is bad): composition,
> layout, hierarchy, spacing rhythm from tokens, component structure,
> new components, screen patterns. An ugly screen is a defect, not a
> constraint — keeping a bad layout because it exists is forbidden.
> Inspect existing pages, components and tokens first: reuse is the
> default, not a cage. If a component's shape causes the problem
> (nested boxes, a generic card look, weak hierarchy), rebuild or
> replace it in its home file using tokens and say why in the commit.
> Never fork a screen-local restyle of a shared component; never add a
> one-screen stylesheet.
> Mobile-first, single-column by default (deviate when the task needs
> it, documented in the DESIGN.md subfile).

## Before building

1. Inspect the existing pages for the same job: `app/js/views/` for screens,
   `app/css/views/` for their styles, and the shared component files
   (`shell.css`, `components.css`, `overlays.css`, `forms.css`,
   `word-bits.css`, `ai-bits.css`).
2. Reuse the existing component, token and pattern. Components live in the
   component files — a component another screen uses is defined there,
   never in a view stylesheet. View CSS styles only that view's own layout.
3. If no component fits — or the fitting component's shape is the
   defect (nested boxes, a generic look, weak hierarchy) — extend,
   rebuild or replace it in its home file using the same tokens, and
   tell the user why in the commit. If a screen needs an exception to a
   pattern in [DESIGN.md](DESIGN.md), document it in a comment where it
   happens.
4. For a redesign, audit first: screenshot the current screen and its
   states (`python3 tools/screenshots.py`), inventory the components,
   tokens and patterns it already uses, and note any drift from DESIGN.md.
   Rebuild bottom-up (tokens → components → screens), then retake the same
   screenshots and compare.
5. Brand elements follow [BRAND.md](BRAND.md): the marked-V geometry is
   checked by `tools/check.py`, and Bricolage Grotesque is the brand
   display face — the wordmark and the launch film's name only — never
   reading copy or app UI. (The exported card image's headword is
   Fraunces Bold, a canvas-only exception since 2026-12-19.)
6. Arab identity test: the whole design and app are built on Arab identity,
   for all Arabs. Every new screen, image or generated asset must strengthen
   it — Arab life in full (language and dialects, countries and cities,
   family, school, work, travel, everyday situations), expressed through
   our paper, books, margins and teacher's marks, not schooling alone —
   and never pass as a generic app. Judge it for Arabs
   collectively, not one country or dialect, and avoid clichéd motifs. If
   an element fails, cut it or tell the user why it stays.

## Tokens and system rules (enforced by `tools/check.py`)

- Colours, fonts, sizes, spacing, radii and shadows come only from
  `app/css/tokens.css`, named by purpose (`--paper`, `--brand-fill`,
  `--r-lg`, `--s-3`). No hex, px radius, raw z-index or literal width
  outside tokens. Creating a new token in `tokens.css` (with its Night
  pair, its DESIGN.md subfile row and gate coverage) is the sanctioned
  way to add a spacing or colour role — banned is only the screen-local
  literal, or a purpose-less value invented for one screen.
- Breakpoints: only the four canonical widths (the <600, 600–1023, ≥1024 and
  ≥1200 bands in [design/system.md](design/system.md)). New widths are bugs; documented
  exceptions live in DESIGN.md, nowhere else.
- One action accent at a time; yellow means memory only; green/red mean
  right/wrong only. Never use colour alone to carry state. Saturated
  brand-fill is rationed by area: at most two saturated blocks per viewport
  (the current nav item and the one primary action). Meters and progress
  use `--ink-2`; solid `--mark` is for small marks only (a ruler cell, a due
  count), never a ground (founder ruling 2026-12-29).
- Touch targets ≥44px everywhere (documented sub-44 exceptions aside);
  type floor 13px; one 2px soft focus ring (`--focus-ring`, keyboard
  focus only — never on mouse click). See the touch-floor and focus rules
  in [design/system.md](design/system.md) → The system.
- Improvements land token first, round by round, in the owning DESIGN.md
  subfile — never as screen-local values. A new token is an improvement
  landed properly, not a licence to restyle identity values: existing
  token values change only by an explicit identity decision recorded in
  DECISIONS.md. Night lives in the token layer
  (tokens.css → Night); use its tokens, never a screen-local night colour,
  and test both themes.

## Layout and page patterns

- Mobile-first, single-column base; desktop built on top. Most Arab
  learners start on a phone, so mobile is the priority — never an excuse to
  neglect tablet or desktop: every screen must be equally usable and
  finished there too. Nothing scrolls sideways; an input never widens
  its page.
- No global top app bar at any width. Navigation is the margin: the labelled
  rail from 1024px, the five-stop dock below it, and the You page
  ([design/margin-and-practice.md](design/margin-and-practice.md) → The margin). Exactly one Main landmark and one
  `aria-current="page"`, only on the visible projection.
- **The page head is the h1 and the page's actions.** A line under the title
  is live status (a count, a date, a sender) or a safety line (a destructive
  warning, what is never sent). It never explains what the screen does: the
  controls, numbered steps, cards and empty states must carry that. The h1
  is one size at every width (`--text-2xl`), so the screen's own work stays
  above the fold; the one-pair head is the exception, where the two words
  are the subject and keep the word face (`design/pairs-page.md`). An
  explainer line is a bug, not copy (2026-12-15).
- Activities are one task per screen: activity header, one page/sheet, one
  answer bar, ending through the shared summary/empty factory. One primary
  action per screen; the next step is always clear. Recall/Quick are pages,
  not boxes (see patterns-study → Recall is a page, not a box).
- New practice views join the practice desk contract (`.activity.pd-desk`)
  or document their exception — never a second top bar or a floating rail
  ([design/patterns-study.md](design/patterns-study.md) → Study card and activities).
- Widths are named tokens (`--content-max`, `--card-max`, `--activity-max`,
  …). Screens combine components by default; a defective component
  shape is rebuilt in its home file, never forked in a view.
- Page widths are capped by kind at every screen size (2026-12-29): fluid
  below the cap, capped at it — reading/content pages `--content-max`,
  long-form `--reading-max`, the Articles index `--articles-wide`, the word
  page `--word-page-max`; entry pages may tier their measure within their
  caps (Word of the day: 680→920px→`--content-max` at ≥1200px). Typography is
  fixed at every width (2026-12-29 founder correction): no font-size steps
  inside media or container queries on any screen — a role keeps its token
  size on phone, tablet and desk; only the page width moves, and only to
  its cap. The earlier Home width prescriptions (the 680px strand, the
  880px/1600px tiers, and the one-column-full-width rule) are withdrawn as
  wrong: Home runs on one 12-column grid at ≥1024px (founder steer,
  2026-12-29) — every section spans whole columns (stage 7, plan 5,
  doors/recent/week 4 each, strips full width), one gutter (`--s-5`), one
  row gap (`--s-6`), tops aligned because each row shares one grid row.
  Below 1024px the same sections stack in one column in DOM order — the
  mobile order never changes. Study sheets hold the 660px reading measure inside a
  full-bleed page. No page strands a narrow column on a wide screen without
  a recorded reason.
- One system everywhere (2026-12-29): design tokens, typography roles and
  UI/UX patterns are unified across all pages. A new screen or pattern
  lands inside the system (token-first, role-first) or records its
  exception in the owning DESIGN.md subfile; per-page one-off systems are
  forbidden.

## The shape must be good, not just compliant

Token compliance is not good design: `tools/check.py` gates values;
screenshots judge shape. A screen that passes every token check and
still looks like a template any AI ships for a flashcard app fails this
section. Before building any screen or redesign, write its one-line
composition thesis (what the eye hits first, what it refuses) — no
thesis, no build.

- **Redesign means redesign** (founder ruling 2026-12-29): when the
  founder says redesign, deliver a new composition and style inside the
  fixed identity — never a polish pass on the old shape. Refinement is
  the opposite move: small fixes that preserve the current design. Do
  not split the difference.
- **Pages, not boxes** (founder ruling 2026-12-29): every screen is a
  page on the desk ground. Cards exist only for discrete, repeatable
  items (tiles, options, catalog rows); a page-level container is a
  sheet/page-flat surface — never a floating boxed card, never a card
  inside a card.
- Banned shapes: nested cards (a card inside a card); same-size
  icon+heading+text card grids as page structure; everything centered
  by default; teaching boxed inside a card when the margin/ruler
  pattern fits; generic flashcard chrome (the word alone in a floating
  card with stats competing around it); a grey box nested in the sheet
  for what should be a ruled margin line.
- Operate screens: the cue and the primary action are understandable
  in seconds. Supporting information (history, rulers, similar words)
  never competes with the task.
- Every button reads as a button at rest (founder ruling 2026-12-29):
  secondary actions are tonal/outlined buttons, never ghost text that
  could be mistaken for a label — on touch there is no hover to reveal
  them. Recall/Quick are pages, not boxes, at every width.
- Redesigns are screenshot-compared: capture the current screen and
  every state first, build, recapture the same states/sizes/themes,
  and compare side by side. "Looks like a template" after the rebuild
  is a fail, even with zero token violations. An ugly layout is a
  defect to fix in the same change, never preserved for consistency.

## States

- Loading: the boot splash is the contract ([SPLASH.md](SPLASH.md)); screens
  never fake progress. Real stages only (`opening → words → plan → ready`),
  1.8s floor and 3.5s ceiling, warm open 300–560ms, reduced motion one
  160ms fade; the controller runs inline in `page.html` before `app.js`.
  A boot failure, a failed lazy screen and an unknown route share the
  `.empty.system-state` anatomy.
- Empty, error and offline: say what happened, reassure that words are safe,
  offer a way home — never a dead end. Bars return on empty/results states
  so no screen is a dead end.
- Confirmations use the shared `.confirm` sheet (title names the exact
  scope; red only at the final button, and only when the loss is real —
  `danger`/`remove`/`reset`/`go` tones in core/vs.js say how much is at
  stake, each with its own mark). Never `confirm()`/`alert()`.
- Toasts and the update bar float above navigation, never over a primary
  button. The non-modal install nudge reserves its height above the dock
  on uninstalled phones and tablets. Later or a horizontal swipe hides
  it for 24 hours. It yields to other footer notices and controls, while
  large fine-pointer screens use the browser's install affordance.

## Accessibility and motion

- Preserve focus across re-renders by `data-nav-id`; move focus deliberately
  on view changes (to the view root or the new heading). Activities keep
  Practice current; hidden navigation never carries `aria-current`.
- Text size in Settings multiplies everything; layouts must hold at 1.25×
  text with no horizontal scroll (verified at 320px for first run).
- `prefers-reduced-motion` collapses animation; forced colours keep status
  and the highlighter meaningful. Full keyboard control stays (`n`, `/`,
  `Space`, `1`–`4`, `Enter`).
- Motion: opacity and transform only, under a second — except the boot
  splash and celebration rain. The install nudge never pulses.
  ([design/motion-and-celebrations.md](design/motion-and-celebrations.md) → Motion.)
- Durations come from tokens (`--fast`, `--base`, `--slow`, `--draw`) on one
  easing; text about to be read never fades in piece by piece, and nothing
  animates layout or blur.
- View Transitions, where used, are opacity-only root crossfades: never
  between primary places, never around lazy loads, dialogs or re-renders,
  and suppressed under reduced motion ([design/motion-and-celebrations.md](design/motion-and-celebrations.md) → Motion).

## Language and data

- Learning content is English everywhere in the app, in both interface
  languages; the chrome follows the learner's choice (Arabic MSA
  pre-selected at first run for a new learner, English available there
  and in Settings; existing learners stay in English until they switch).
  The app-supplied Arabic meaning appears only in its four homes — the
  Library card, the lookup page, the Arabic meaning on the card image
  exported from a word, and a Shelves catalogue card (D-019 — see
  [PRODUCT.md](PRODUCT.md)). The build enforces this.
- Local first: no new server, account, CDN or analytics. Any network call
  is optional, sends only what the feature needs, and gets a Settings switch
  that says what it sends.
- Edit sources (`app/`, `website/content/`), never generated files (`_site/`).

## Definition of done for a new or changed screen

- [ ] Identity unchanged (`tokens.css` values, typefaces and marks
      diff-clean), or any token change landed token-first with its
      DESIGN subfile row; composition changes are screenshot-compared
      (see "The shape must be good").
- [ ] `python3 tools/build.py` passes (includes `tools/check.py`).
- [ ] Checked at 375, 768, 1024 and 1280px in Light and Night; no
      sideways scroll on any of them.
- [ ] Arab identity test passed, for the screen and any generated image.
- [ ] One primary action; empty/loading/error states covered, no dead end.
- [ ] Focus, keyboard and `aria-current` verified; reduced motion respected.
- [ ] Screenshots taken when the change is visual
      (`python3 tools/screenshots.py`).

## Superseded generic tips file

`docs/ui-ux-claude-tips-tricks.md` was removed on 2026-12-13 after its
project-relevant rules were consolidated here and in the DESIGN.md
subfiles; git history retains it. This file plus [DESIGN.md](DESIGN.md)
are the VOLISH contract.
