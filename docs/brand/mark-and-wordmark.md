# Brand: the mark and the wordmark

Part of the brand contract; the index is [BRAND.md](../BRAND.md).

## 1. The mark

Canvas `0 0 32 32`. Blue tile, gold underline, white V, in that paint
order so the V sits on the highlighter.

| Part | Geometry | Colour | Notes |
| --- | --- | --- | --- |
| Tile | `rect 32×32`, `rx 8` | `--logo-blue` `#2b48d6` | corner = ¼ of the tile, the app's tile family |
| Underline | `M6.4 21.6h19.2` | `--logo-yellow` `#ffe066` | width `4.8`, round caps; it is the highlighter, wider than the V |
| V | `M8.6 8.4 16 22.2 23.4 8.4` | `--logo-white` `#ffffff` | width `3.4`, round caps and join; the point rests in the underline |

Why these numbers:

- The V path is 14.8 wide and 13.8 tall in a 32 tile: large enough to
  read at 16px, with about 6.7px of air on each side after the stroke.
- The underline is 19.2 wide and 4.8 thick — a marker stroke, not a rule.
  It is 2.2px wider than the V on each side, so the mark reads as a V
  *marked*, not a V underlined by accident.
- The V's tip stops at the underline's lower edge: the gold stays one
  continuous stroke behind the letter, so the mark reads as a highlighter
  mark, never as a V spearing a broken line.
- White on blue is 7.0:1; gold on blue is 5.4:1. Both clear the 3:1
  non-text contrast floor. Gold on paper is 1.2:1, so the mark never
  appears on paper without its blue tile (the first-run stage is a blue
  field, so its tile disappears into the field but the field is blue).
- The 8px tile radius is the same ¼-step as the app's icon tiles
  (`docs/design/system.md`, Shape). The mark never gets a shadow, gradient,
  outline, rotation or second colour.

The mark alone is the app icon and the favicon. The horizontal lockup is
the mark plus the wordmark.

## 2. The wordmark

`VOLISH` in **Bricolage Grotesque 700**, uppercase, tracking
`--logo-track` (`.02em`), no other styling.

Bricolage is the display companion: a contemporary grotesque with a
slightly flared, cut-in skeleton, compact enough for the rail and
confident at film sizes. It is **not** a reading face — Atkinson
Hyperlegible Next stays the product's voice for every word, label and
paragraph. Bricolage is reserved for the wordmark and the launch film's
name only (the exported card image's headword is Fraunces Bold since
2026-12-19); further brand display waits for a decision.

| Context | Mark | Wordmark | Gap |
| --- | --- | --- | --- |
| Home masthead (below 1024px) | 30px | 18px | 8px |
| Rail (≥1024px) | 32px | 18px | 8px |
| Launch film | `clamp(76px, 16.5cqmin, 116px)` | `clamp(34px, 9.5cqmin, 58px)` | `clamp(12px, 2.6cqmin, 22px)` |
| Website header | 32px | 1.15rem | 9px |
| Website footer | 32px | 17px | 10px |
| Print header | 18px | inherited | 6px |

- The mark and the wordmark are optically centred on one horizontal
  axis, not baseline-aligned. The mark is a tile; the wordmark is a
  cap-height run.
- **Clear space:** at least ¼ of the mark's height on all sides of the
  lockup, and at least ⅛ of the mark's height between mark and wordmark.
  Nothing enters that space: no text, rules, badges or images.
- **Minimum sizes:** mark 16px (favicon); lockup 24px mark with a 13px
  wordmark. Below that, use the mark alone.
- On the blue first-run stage the same SVG is used; the tile and field
  are the same blue, so only the V and its underline are visible. That is
  intentional: the stage shows the mark alone, never a capsule.
