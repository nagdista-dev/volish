# Design - Tokens, type and sound traps

Part of [DESIGN.md](../DESIGN.md) - start there.

## Tokens (`app/css/tokens.css`)

| Token | Value | Use |
| --- | --- | --- |
| `--paper` | `#f5f4ef` (warmed 2026-12-29: grounds share the paper-card temperature; blue ink carries the cool) | page background |
| `--surface` | `#ffffff` | cards |
| Night surfaces and ink | `--paper` `#171512` → `--surface` `#1e1c18` → `--surface-2` `#26241f` → `--surface-3` `#2e2b25`; lines `#37332b` / `#4f4a3e`; ink `#e6e3dc` / `#b8b4ac` / `#a8a59c` | the lamplit night desk, warmed to the paper-card family 2026-12-29 (tokens.css → Night; DESIGN.md → Direction) |
| `--ink` / `--ink-2` / `--ink-3` | `#141b2d` / `#465066` / `#56617a` | text, secondary, hints |
| `--brand` | `#2b48d6` | actions as text/links/rings (night: a quiet slate-blue tint, `#aab6dd`) |
| `--brand-fill` / `-hover` | `var(--brand)` / `var(--brand-hover)` | the saturated button/fill form of the action blue (night: `#3a54cf` / `#4a63d6`, white label); every accent defines its own pair at night |
| `--logo-blue` / `--logo-yellow` / `--logo-white` | `#2b48d6` / `#ffe066` / `#ffffff` | logo primitives sampled from `favicon.svg` + `icon-192.png` — never accent/theme-overridden (in `:root` only); the stage, brand mark and boot mark pin to these so the in-app logo always matches the favicon |
| `--logo-track` | `.02em` | the wordmark's tracking at every size; used only with `--font-brand` (`docs/BRAND.md`) |
| `--on-bad` | `#ffffff` | label on a solid `--bad` fill (night: `#2e1512`, dark maroon on the salmon) |
| accent sets | teal `#0a6f6a`, sky `#0e6688`, violet `#6a3fc4`, plum `#8a2f6b`, rose `#b8325f`, cocoa `#7a4a2b`, amber `#8a5600`, graphite `#3d4452` | optional action colours; each brings its own hover and soft tint |
| `--mark` | `#ffe066` | the highlighter: **memory only** — the word being learned, the count that is due, and New/Learning word-row bands (night: lamp gold `#dcb562`, for small solid marks only) |
| `--mark-band` / `--on-mark-band` | `var(--mark)` / `var(--on-mark)` | the highlighter behind words being read (`.mark`, New/Learning rows, the typed word, the summary number); night: a lamplit glow, `rgb(242 189 76 / .36)` with cream ink `#fff3d6` (≥ 5.5:1 on every surface) |
| `--note` / `-soft` / `-line` / `-ink` | `#3b5b8c` / `#f0efe9` / `#d6cfbd` / `#22344f` (soft/line warmed with the grounds 2026-12-29) | the app asking or warning: spelling checks, flags, status lines, milestones |
| `--good` / `--bad` | `#0f744f` / `#b3302f` | right / wrong (≥ 5:1 on their soft fills) |
| `--lvl-a/b/c` | teal / blue / violet | CEFR level badges |
| `--paper-card` | mark-soft 16% over surface, softened from 38% on 2026-12-29 — at 38% large faces read as a yellow wash (night: `#24211c`, a warm charcoal — the pool of lamplight, never a gold wash) | warm paper of study cards, Articles and the word page's memory register — defined once in tokens.css |
| `--surface-3` | `#ece9e0` (night `#2e2b25`) | raised panels: the night toast and update bar |
| `--card-max` / `--card-pad` | `660px` / `clamp(20px, 4vw, 36px)` | the reading measure study pages hold to (page-flat faces centre content at this measure by padding, so the page edge and the text measure are different things); inside the desk clamp the stage track takes priority at this width and grows past it once the rail sits at its 240px floor; the desk itself caps at `--content-max` from a 1360px viewport |
| `--activity-wide` / `--narrow-max` / `--start-panel-max` | `860px` / `700px` / `560px` | Match + Pairs / reset + first-run tablet page / the first-run panel's measure beside the stage |
| `--print-max` / `--form-narrow` / `--state-max` | `1320px` / `440px` / `560px` | print controls + sheet / the Spell form / system states (the lookup page rides `--content-max` like every screen; the old 760px dialog measure was retired 2026-12-19) |
| `--pairs-rail-w` | `300px` | Words you mix up: the other-pairs and What you keep rail (≥1200px two-column layout) |
| `--practice-rail-w` | `300px` | the Practice page's Focus rail (≥1200px two-column layout); the practice desk rail (all five practice views; floor `--rail-w` 240px via clamp) |
| `--word-page-max` / `--word-pad` / `--word-ar-w` | `1120px` / `40px` (20px ≤599px) / `240px` | the word page canvas, the phone's side padding (the page is full-bleed there), and the hero's Arabic column from 1200px |
| `--sheet-narrow` | `440px` | narrow sheets and their kin: toast, install invitation, confirm, the word card's own toast |
| `--provider-openai` / `-soft`, `--provider-claude` / `-soft` | OpenAI `#0b785a`/`#e4f5ef`, Claude `#a54d2f`/`#faebe4` (night pairs in tokens.css) | the AI provider tiles' brand colours — primitives, so no hex lives outside tokens.css |
| `--switch-off` | `var(--ink-3)` (night `#6b727e`) | an off switch's track: ≥ 3:1 on its surface in both themes, never a pale pill at night |
| `--rail-w` / `--rail-offset` | `15rem` / `0px` (→ `15rem` from 1024px) | the rail's width and the layout shift it causes on `#view`; splash/start force the offset back to 0 |
| `--rail-bg` / `--rail-line` / `--rail-hover` / `--rail-current` | `var(--paper)` / `var(--line)` / `var(--surface-2)` / `var(--hero-bg)` | the rail is the page's own paper field in both themes; current is the pinned stage fill (logo blue), its label/detail in `--hero-ink` (detail at 94%) |
| `--dock-h` / `--dock-clear` | `60px` (`64px` from 600px) / dock + 18px + safe area (0 from 1024px) | the dock's height and the offset pages and messages keep above it; an activity or the studio can zero the clearance (stop labels take the caption role, `--text-xs`) |
| `--hero-bg` / `--hero-ink` / `--hero-ink-2` / `--hero-line` / `--hero-track` / `--hero-focus` | `var(--logo-blue)` / `var(--logo-white)` / white at 84% / white at 58% / white at 8% / `var(--hero-ink)` | the pinned stage (first-run hero; also the rail's current card): stage, text, quiet text, rules, tracks and the on-stage focus ring — identical in both themes |
| `--hero-btn-bg` / `--hero-btn-ink` | `var(--logo-white)` / `var(--logo-blue)` | the stage's inverted key (white fill, logo-blue ink) — night: key fill softens to `--ink` |
| `--home-rail-w` / `--home-side-w` / `--print-side-w` | `320px` / `196px` / `340px` (≥1024px: `300px` / `232px` / `300px`) | right-rail widths on two-column screens, the Articles side column (`--home-side-w`; Home's stage margin and side column both use `--home-rail-w`), and the print shelf width; the rail takes its 240px and these give back the rest. Home uses its side column from 1200px |
| `--font-word` / `--font-body` | Atkinson Hyperlegible Next, then IBM Plex Sans Arabic | Latin UI and mixed fields — the word, body, headings and labels (Plex after Atkinson covers Arabic runs inside them) |
| `--font-brand` | Bricolage Grotesque 700, then Atkinson Hyperlegible Next | The VOLISH wordmark and the launch film's name only; never reading copy (`docs/BRAND.md`) |
| `--font-arabic` | IBM Plex Sans Arabic, then Atkinson Hyperlegible Next | The Library card's "In Arabic" field and the learner's own Arabic runs (notes, typed Arabic); Atkinson after Plex covers Latin strays inside Arabic runs |
| `--font-ipa` | Noto Serif 400 | IPA upright and example sentences italic — see Type |
| `--font-mono` | `ui-monospace, "Cascadia Mono", Consolas, monospace` | file types, reset counts, lost paths — the one mono stack, never spelled out again |
| `--scrim` | `rgb(10 14 25 / .45)` | sheet and dialog backdrop |
| `--lh-tight` / `-compact` / `-normal` / `-relaxed` | `1.3` / `1.4` / `1.5` / `1.6` | leading steps (1.45/1.55 stay literal: they sit between steps) |
| `--lh-word` / `-none` / `-display` / `-arabic` / `-guide` | `1.25` / `1` / `1.12` / `1.7` / `1.75` | the remaining documented tiers, tokenised 2026-12-15 (exact-match gate: a raw value equal to any `--lh-*` must use the var) |
| `--lh-145` | `1.45` | caption/secondary leading (the `--lh-155` tier was retired by the typography pass, D-014; its sites took their role's leading) |
| `--track-word` / `-head` / `-caps` | `.01em` / `.005em` / `.06em` | tracking tiers (the word, 20/24px heads, uppercase labels); same exact-match gate |
| `--s-05` / `-15` / `-25` / `-45` | `2px` / `6px` / `10px` / `20px` | half-steps of the 4px grid (name = the lower step + 5) |
| `--icon-xs` … `--icon-xl` | `14px` … `32px` | the shell icon sizes (`.icon` steps in `shell.css`) |
| `--ring-good` / `--ring-bad` | `0 0 0 3px` soft halos | right/wrong answer rings |
| `--ring-inset-logo` / `--ring-inset-sw` + `--shadow-mic` | inset 1px logo/sw-blue edges; `0 0 0 14px transparent` | level-card selected edges; mic-pulse keyframe ring |
| `--ring-brand` / `--ring-inset-brand` | `0 0 0 3px var(--brand-soft)` / `inset 0 0 0 1px var(--brand)` | the chosen halo and the selected-card edge (named 2026-12-15) |
| `--btn-lg-h` / `--gap-icon` | `52px` / `5px` | `.btn-lg` height; the icon+label optical gap (off-grid by intent) |
| `--row-lg` / `--box-36` / `--dot` / `--field-lg` | `56px` / `36px` / `7px` / `58px` | Round 2 geometry tokenisations at exact values (two-line rows, square discs, status dots, large fields) |
| `--qr-max` / `--reset-step` | `360px` / `36px` | QR/transfer cap; reset checkbox-row step (grid column + calc pair) |
| `--r-xl` / `--z-rain` | `16px` / `70` | website closing-card radius; celebration rain layer (replaces two Round 1 allowlist warts) |
| `--ease-out` / `--ease-spring` / `--ease-linear` | `.2,.8,.2,1` / `.2,1.35,.35,1` / `linear` | the three non-boot easings, tokenised in Round 2 |
| `--text-brand` | `1.125rem` | the wordmark lockup size only (`.brand`) |
| `--shadow-tray` | a soft seat shadow | the word tray's named exception to the two shadow levels |
| `--site-max` / `--sheet-gutter` / `--disabled-opacity` | `1080px` / `32px` / `.45` | website reading measure / a sheet's side inset / the components' disabled value |
| `--channel-whatsapp` / `-telegram` / `-x` / `-facebook` / `-linkedin` | third-party brand hexes | share tiles' primitives, fixed in both themes |
| `--studio-*` | the dark-desk palette | the card studio stage (fixed in both themes; `--studio-mark` is the studio's own gold, not `--mark`) |
| `--print-ink` / `-mid` / `-soft` / `-line` … | paper greys | the print sheet on always-light paper (`.print-doc` block) |

**Website:** the about + guide pages load `components.css` beside
`tokens.css`, so app components (buttons) style there unchanged; the
website pill is therefore `.site-pill` (`guide.css`), never the app's
`.pill`.
## Type

| Role | Font | Why |
| --- | --- | --- |
| Words being learned, all body text, screen headings, labels and meta | Atkinson Hyperlegible Next only | Look-alike letters (l I 1, rn m, O 0) can't be confused; one Latin face for the whole UI |
| The VOLISH wordmark (identity only) | Bricolage Grotesque 700, uppercase, tracking `--logo-track` | A contemporary display grotesque for the name; never used for reading copy, labels or app headings (`docs/BRAND.md`) |
| The exported card image's headword (canvas only) | Fraunces Bold 700, tracking −2% single word / −1% phrases + .15em word spacing | The one serif hero: its bold strokes stay legible downsized in phone feeds, and its curves sit with Caveat's hand asides on the cream sheet (2026-12-19; DECISIONS). A canvas exception — the app UI keeps Atkinson and the no-negative-tracking rule below |
| Arabic | IBM Plex Sans Arabic (arabic-subset files only), set ×1.12, letter-spacing 0 always | Set a step larger than the English, which looks the same size. Positive tracking breaks joining, so Arabic is never tracked. Line-height: 1.7 in the app, 1.75 for guides body, 1.40–1.50 for headings. Canvas exception: the exported card's Arabic meaning is Aref Ruqaa 400 at 1.8 leading, for its tall ascenders and harakat |
| IPA and example sentences | Noto Serif 400 — upright for IPA, italic for examples | The previous IPA subsets lacked ˈ U+02C8, ˌ U+02CC, ː U+02D0 and θ U+03B8 despite their unicode-range advertising (cmap-verified). The vendor now ships the greek subset for the Noto normal face, guarded by a cmap check in `tools/vendor.py` / `tools/check.py` |

**Faces:** Atkinson ships as discrete `{400, 500, 600, 700}` weights declared
on one variable file — the vendor keeps the discrete descriptors for
canvas/PDF raster safety, and the intermediate 650 tier is deleted (it left
synthetic-weight ambiguity: the same nominal weight rendered differently by
surface). Bricolage Grotesque ships beside it as the brand face; its 700
sets the wordmark and the launch film's name only. Fraunces Bold sets
only the exported card image's headword (canvas; −2% tracking for a
single word, −1% plus .15em word spacing for phrases), with Atkinson
carrying everything read on the card.

**Heading tiers (Atkinson only). No negative letter-spacing on
learner-facing text — enforced by `check_design_tokens()` in
`tools/check.py` (per-surface scopes: app-core enforced, website enforced
with its two documented widths, lazy hex/radius warn-only; breakpoints
from query text, no px radius literals, token-only radius/z-index vars,
no hex outside `tokens.css` — gate table in
[design-system.md](design-system.md)):**

Roles (one size per role at every width; full table + decisions in
[design-system/TYPOGRAPHY.md](../../design-system/TYPOGRAPHY.md) and
DECISIONS D-013…D-019; the gate enforces heading role sizes,
line-height-through-tokens, and the 13px floor — 12px badge numerals excepted).
One named responsive exception, inside the system: the Word of the day entry
definition steps `--text-xl` → `--text-2xl` at ≥1200px with its wider page
measure (680→920px→`--content-max` tiers) — a responsive role recorded here, not a
per-page invention:

| Role | Size | Weight / line-height / letter-spacing |
| --- | --- | --- |
| display (website h1, summaries) | `--text-3xl` clamp 32–48px | 700 / 1.12 / 0 |
| display-hero (first-run welcome only) | `--text-display` clamp 40–56px | 700 / 1.12 / 0 |
| title (first-run steps only) | `--text-title` clamp 30–40px | 700 / 1.25 / 0 |
| page-title (h1) | 30px (`--text-2xl`) | 700 / 1.25 / 0 |
| title-compact (activity screens' h1) | 20px (`--text-lg`) | 600 / 1.30 / +.005em |
| section-title (h2) | 24px (`--text-xl`) | 600 / 1.30 / +.005em |
| card-title (h3) | 20px (`--text-lg`) | 600 / 1.30 / +.005em |
| item-title (list rows) | 17px (`--text-md`) | 700 / 1.30 / 0 |
| the word | `--text-word` clamp | 700 / 1.25 / +.01em |
| body | 17px | 400 / 1.60 / 0 |
| secondary | 15px | 400 / 1.45 / 0 |
| caption/meta | 13px (`--text-xs`) | 500 / 1.45 / 0 |
| label (non-heading eyebrows) | 13px | 600 / 1.30 / caps-tracking if uppercase |
| badge numerals only | 12px (`--text-badge`) | 600–700 / 1 / 0 |

Scale: tuned for phones — 12 / 13 / 15 / 17 / 20 / 24 / 30 / 32–56px (13px floor for learner-facing text; 12px only for numerals in badges, and phone form controls floor at 16px). The first run has two named tokens beyond the scale, `--text-display` (its welcome line) and `--text-title` (its step questions), so its opening voice is not an invented clamp; no other screen uses them. `--text-2xs` was retired by the typography pass (it duplicated `--text-xs` exactly).
Settings → Text size multiplies everything (`--text-scale`: Normal, Large 1.12,
Larger 1.25).

**The word being learned has one size everywhere:** `--text-word`, in
`tokens.css`, on every study face — Learn, Recall, Quiz, Spell, Speak,
Use it, and the word page's title. No activity invents its own clamp;
before this rule the same word measured 2.6rem in Use it, 2.8rem in Recall
and 3.3rem in Learn. Headings
are the same Atkinson face at the tiers above; labels and tags at 13–15px
never exceed 600 (13px meta is 500), and nothing learner-facing carries
negative letter-spacing.
## Sound traps and the keyboard note

Advice, not errors: `.traps` is quiet ink on a soft fill (never red/green);
`.kb-warn` ("Your keyboard is in Arabic") uses `--note-soft` (the app's quiet slate).
