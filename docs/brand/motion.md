# Brand: motion

Part of the brand contract; the index is [BRAND.md](../BRAND.md).

## 3. Motion: the name is written

The film is a one-shot, not a loop. It answers a launch, tells the
learner the app is opening, and then gets out of the way. The real status
line remains the only loading truth (`docs/SPLASH.md`).

| Beat | Start | What happens |
| --- | --- | --- |
| Tile | 40ms | tile settles in (scale .86 → 1 with a 1.5% overshoot), 380ms |
| V | 210ms | the V draws left-to-right in 360ms |
| Underline | 430ms | the gold highlighter draws under it in 360ms |
| Name | 640ms | **VOLISH is written** left-to-right in 620ms; a 2px gold pen tip travels with the reveal and fades at the full stop |
| Tagline | 1260ms | settles in as the name lands (opacity + 8px, no blur) |
| Review motif | 1350ms | rail draws, then the six real days (1·3·7·14·30·60) land 90ms apart |
| Status | 1450ms | the real boot stage appears |

- The name is written with a clip-path reveal on the wordmark and a pen
  tip that moves with `transform` (never `left`). The reveal is the only
  non-composited property besides the two one-shot SVG stroke draws; the
  surface is small and this happens while the first screen is already
  rendering underneath.
- Easing: `cubic-bezier(.45, .05, .25, 1)` for the write, `cubic-bezier(.5,
  .05, .25, 1)` for the draws. Nothing bounces except the tile's 1.5%
  settle and the review nodes' arrival.
- **Warm open:** the lockup alone, no tagline, motif or visible status
  (timings in [SPLASH.md](../SPLASH.md)).
- **Reduced motion:** the finished lockup and the real status line, one
  fade. No draw, no write, no loops.
- **Hover:** the rail mark is still. The film is a launch moment, not
  an ambient effect; nothing loops (the splash's status dots are the
  documented status exception and stop on release).
- The pen tip and all decorative motion are `aria-hidden`. The SVG is
  `role="img" aria-label="VOLISH"` in the splash and `aria-hidden` beside
  visible text; the link keeps `aria-label="VOLISH — home"`.
