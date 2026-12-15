# The boot splash

`app/page.html` + `.boot` in `app/css/shell.css` + `app/css/motion.css`.
This is the splash contract: what plays, how long, what may change, and
why it differs from the design prototype
(`my-screen-vision/VOLISH · Splash screen.html`).

The splash is **a true splash**: automatic, no CTA, no skip, never a
screen you must get through. It is a fixed, opaque overlay above the app.
The first screen renders and lays itself out underneath, and the overlay
uncovers it. The app under the overlay is `inert`, so no click or focus
can reach a screen that is still being prepared.

## Behaviour by launch

| Launch | What plays | Exit |
| --- | --- | --- |
| First open | Full film: tile settles, V draws, gold highlighter draws, **VOLISH is written** with a pen tip, tagline, review motif, status line | Sweep under "easy", 450ms hold, blue disc from the logo, 160ms fade |
| Warm open (theme mirror exists) | The lockup with the name written once in 240ms, no tagline or motif | 160ms fade, 300–560ms total |
| `prefers-reduced-motion` | Finished lockup and the real status line, no loops | One 160ms fade, 500–2500ms |
| Slow store | The same splash; the status line names the real stage | At the cap, hands over to `#appLoading` |
| Boot error | The splash fades; app.js renders the shared error screen | 180ms fade |

"Warm" is detected **before paint** by the existing `volish-theme` /
`volish-accent` localStorage mirrors (written by `app.js` after a
successful boot). No new storage key is added: the storage touch count in
`tools/check.py` stays 4.

## How this file is organized

| File | Sections |
| --- | --- |
| [splash/timing.md](splash/timing.md) | Constants, The timeline is a motif, not progress, Exit and handover |
| [splash/accessibility-and-performance.md](splash/accessibility-and-performance.md) | Accessibility, Performance |
| [splash/prototype-and-tweaks.md](splash/prototype-and-tweaks.md) | Deviations from the prototype, and why, How to tweak |

## Files

- `app/page.html` — markup, inline theme/warm detection, inline
  `VS_BOOT`, critical CSS, `#appLoading`, no-JS fallback.
- `app/css/tokens.css` — `--boot-*` timing and geometry.
- `app/css/shell.css` — `.boot` layout, `.app-loading`.
- `app/css/motion.css` — every `boot-*` keyframe, warm/reduced branches.
- `app/js/app.js` — `bootStage()` / `bootRelease()` / `boot.fail()`, the
  first `go()` under the overlay.
- `app/js/core/icons.js` — `VS.brandMark`, the still brand mark (the splash
  draws its own `.boot-mark` copy in page.html).
- `tools/check.py` — storage touch count (4) and the token/class gates.
