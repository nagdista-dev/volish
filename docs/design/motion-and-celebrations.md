# Design - Motion and celebrations

Part of [DESIGN.md](../DESIGN.md) - start there.

## Motion (`app/css/motion.css`)

Motion shows what just happened and is over in under a second — with
documented exceptions: the boot splash (a true boot sequence, 1.8–3.5s,
[SPLASH.md](../SPLASH.md)), the celebration rain tiers (see Celebrations
below), which fall 2.3–3.2s per piece with a gentle sway and flutter —
tier 2 gone by ~3.9s, tier 3's last wave by ~4.3s. Everything else is
still under a second. Four durations
and one easing, from `tokens.css`: `--fast` 140ms (hover, press),
`--base` 240ms (opening, leaving, answering), `--slow` 320ms (a screen
arriving), `--draw` 560ms (the highlighter and meters), all on `--ease`.
The splash is the one scripted exception: its beat sheet is the
`--boot-*` group (see [splash/timing.md](../splash/timing.md)), and its fades are `linear`.
**Text you are about to read never fades in piece by piece** — the screen
fades in once, and only marks that carry meaning draw. Nothing
animates layout: only opacity and transform move (the highlighter's
`background-size` and the mic's shadow are paint-only). No *animated* blur:
the only blurs are static backdrop tints (the studio veil).

| Moment | Animation |
| --- | --- |
| A new screen | one 240ms fade (`.view-enter`, opacity floored at .4; no lift on the screen itself — small blocks settling into a live screen keep theirs) — or, on a drill-down where the View Transitions API is available, an opacity-only root crossfade at the same 240ms (`forward`/`backward` types from the hash history; no directional drift, because the root snapshot includes the persistent rail and dock and sliding them reads as a jump; never wrapped around lazy loads, dialogs or re-renders, and suppressed under reduced motion). Switching between the primary places (Home, Library, Practice, Pocket, Progress) skips the View Transition entirely: capturing the old page leaves the tap unanswered, and a tab must answer in the same frame — the pressed tab's current state is drawn before any transition starts, and the fade alone carries the switch. A navigation that restores a saved scroll place applies it before the new snapshot is captured, so the reveal never jumps from the list top to the saved place. Re-rendering the same screen drops the class first, so typing, filtering and answering never replay it |
| Home on arrival | streak chip pops, goal track fills; the chips are already still. The stage sentence's highlighter draws in, the plan's marks settle in reading order, the week's bars rise from their base with a capped 40ms stagger (first eight), and the doors and newest cards settle once in sequence (capped at eight) — every entrance floored at opacity .4, over in under a second, replayed only on a fresh arrival (`.view-enter` is dropped before a same-screen re-render). Crossing the daily goal or moving the streak pops once (`.is-just-done` / `.is-fresh`, compared against the previous strip) |
| Pocket slips on arrival | settle in sequence, opacity only from the .4 floor (`.view-enter .wallet-slip`, capped 40ms stagger over the first nine slips, nothing past a second); a just-saved slip keeps its own background pulse instead — see [wallet-page.md](wallet-page.md) |
| Practice on arrival | the plan's stage marks settle in order, the next step's count draws its highlighter, and the mode tiles settle as one grid (capped 40ms staggers, under a second) |
| First run | view-enter fade; one 240ms settle per step; the preview word and badge swap 240ms; the stage highlighter and review rail draw once on arrival; reduced motion removes it all |
| A new quiz question | question and options settle in together (`q-fresh`, the `.view-enter` lift) |
| A new spelling or recall card | card settles in (`spell-fresh`, `recall-fresh`); in Recall the next card enters from the side just answered (good/easy from the right, again from the left). Match's next board and Speak's next word enter the same way, once |
| Learn fold | the answer settles down from the crease (240ms, opacity .4 → 1, 6px); one-way, never a 3-D flip. Reduced motion opens it in the same frame |
| A new word | highlighter draws in (560ms) |
| Study card answered | card flies right (know) / left (learning); swipe on phones |
| Right / wrong | pop / shake; the option's icon pops |
| Streak of right answers | combo badge pulses |
| Results | arrive with their screen; the title's highlighter draws and a milestone block pops. A perfect retrieval round of 8-19 gets sound and a block only (tier 1, no rain); rain (tier 2) is only for an exceptional perfect round of 20+, a first completed Learn session, a first mastered word, or mastered 25/50; tier 3 waves for mastered 100+. Match perfects never qualify; a mastery rain can still fire after a Match round because it rewards the mastery, not the Match. |
| Sheets, menus, opened rows | sheet lifts from the bottom edge (`sheet-in`), a menu fades from its trigger, a row body fades down |
| Practise / More actions opens | the whole page dims behind one scrim, margin included; the menu is the only paper in the light and a tap anywhere outside it closes it |
| An AI answer arrives | its closed rows cascade 24ms apart; opening one fades its fields down |
| A word is deleted | the row fades out for 170ms before the list closes the gap |
| The share sheet | the same bottom-edge arrival as every other sheet |
| Charts and meters | bars rise from their base with a capped 40ms stagger (first eight); the week milestone track and every progress/goal bar grow by `scaleX` — never by `width` |
| Boot splash | the tile settles, the V and the gold highlighter draw, then **VOLISH is written** left-to-right with a gold pen tip, the tagline settles, and the log-spaced review motif (1·3·7·14·30·60 days) draws once with its nodes; the status line reports the real boot stage. On release the highlighter sweeps under "easy", holds 450ms, a blue disc grows from the logo and the overlay fades (160ms); the first screen is already underneath. A warm open is the lockup with the name written in 240ms (300–560ms); reduced motion is the finished lockup, the status line and one fade |
| A nav switch | the newly current card lands once (240ms, 0.985 → 1, `card-land`); a due count that changed pops once; no sliding indicator |
| Presses | options and tiles sink 1.5% while held, nav icons 6%; the hero arrow leans on hover |
| Speak | the mic pulses only while it is listening — the app's one loop once the splash is gone |
| The install nudge | enters once above the dock; follows a horizontal swipe, then slides out or settles back. Later fades it out. Reduced motion skips the exit animation. |

Entrance inventory (consolidated 2026-12-29): three entrances only —
`screen-in` (whole screen), `view-in` (block arrival, AI rows, opened row
bodies), `sheet-in` (sheets/bars from the bottom edge) — plus `fade-in`
(opacity-only small surfaces/backdrops). Kept as authored moments, not
entrances: `mark-draw` (the highlighter draws under a new word),
`fold-open`, `recall-from-good/again`, Learn `fly-*`/`card-in` (the sheet
leaves toward your answer), `pop`/`shake`/`bump` (verdict and combo state),
`badge-soft` (small state pops), `row-out` (a deleted row leaves), `rise`/
`grow-x` (charts and meters), `ai-bar-in-fixed` (technical: keeps the
centred fixed bar's −50% shift), boot and celebration keyframes. Deleted
as duplicates: `sheet-up`, `menu-in`, `open-in`, `ai-row-in`,
`ai-fields-in`, `ai-bar-in`, `badge-in` — their classes now use the three
entrances above. Hover lifts on options/tiles were removed the same day
(border and fill carry hover; press keeps its sink).

The screen entrance (`.view-enter`) runs `view-in` with no fill mode. `both`
would leave the final transform on `.page`, create a stacking context and trap
the fixed Practise / More actions scrim below the rail and the dock. A future
entrance that needs a fill uses `backwards`, never `both`. Where a View
Transition runs instead, `.view-enter` is stripped for that render (the
snapshots would otherwise freeze it) and the fallback path is unchanged.

`prefers-reduced-motion` sets every animation and transition to 1ms and every
delay to 0 (`base.css`), so nothing is still waiting to start after the screen
is already visible.

### Celebrations

Celebrations are delivered only in summary blocks and in the home strip —
never mid-activity, never as a floating card over work in progress. Tier 1
(small) is capped at 3 a day; tier 2 rain at 1 a day, by priority, never
stacked. The 1/day tier-2 cap binds session events (perfect/first-Learn
via `mediumDate`); mastered milestones are exempt — once-ever, finite
thresholds. Celebration copy is English only — the learner lives in English
from first tap to celebration (founder ruling, 2026-12-09); the Arabic
meaning is shown in the Library word card's "In Arabic" field, the lookup
page when opened, and the card image exported from a word — those three
only — never in chrome. The
Celebrations
setting gates the rain and the celebration
blocks; a mastered milestone's information still shows,
only its rain is off.

The rain falls gently and evenly: mixed pieces — strips, dots and
squares at varied sizes and opacities (depth-driven) — each fall
2.3–3.2s with a gentle sway and flutter on translate/rotate keyframes
(motion.css §7), distributed evenly across the viewport width with edge
clamping and per-piece `--d`/`--sway`/`--o` set in `shared.js`. Negative
delays at a 0.85 factor pre-populate the screen, so it is already raining
at the first frame — transform and opacity only, opacity ceiling 0.85.
Tier 2 is 84 pieces in two sub-waves (42 + 42, staggered 600ms), the
last gone by ~3.9s; tier 3 is three waves of 45 pieces (135 total),
staggered 0/500/1000ms, the last gone by ~4.3s.

Two inherited exceptions are documented here pending a redesign, not
introduced with the celebration tiers: the confetti layer sits at
`calc(var(--z-dialog) + 10)` — 70, above the dialog layer at 60 — and
every third strip (3n+1) is `--good`, against the rule that green/red are
only for right/wrong. Both pre-date this system; fix them together,
deliberately, not by accident in a tier change.
