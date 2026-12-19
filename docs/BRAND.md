# Brand

The VOLISH logo is **the marked V**: a white V over a gold highlighter
underline on the logo-blue tile. It is the same mark at every size — the
favicon, the rail, the launch film and the printed page all show this
one drawing. The wordmark is written beside it, and on launch the name is
written on screen.

This file is the brand contract. The artwork is duplicated in a few
static pages for offline-first reasons; `tools/check.py` fails if any
copy drifts from the geometry, colour or type rules below.

## How this file is organized

| File | Sections |
| --- | --- |
| [brand/mark-and-wordmark.md](brand/mark-and-wordmark.md) | 1. The mark, 2. The wordmark |
| [brand/motion.md](brand/motion.md) | 3. Motion: the name is written |

## 4. Don't

- Don't stretch, skew, rotate or outline the mark.
- Don't recolour the V or the underline; don't put the gold on paper
  without the blue tile.
- Don't put the mark in a circle or a second container.
- Don't set the wordmark in another typeface, lowercase, italics or with
  a gradient.
- Don't use Bricolage for reading copy, labels, app headings or the
  tagline. Its display uses are the wordmark and the launch film's name
  only (the exported card's headword is Fraunces Bold since 2026-12-19).
- Don't animate the mark on scroll, on every hover or on a loop.
- Don't use the mark as a bullet, a background or a loading spinner.

## 5. Files

| File | Role |
| --- | --- |
| `app/favicon.svg` | canonical vector (browser tab, PWA source) |
| `app/icons/icon-192.png`, `icon-512.png` | installable app icons |
| `app/icons/maskable-512.png`, `apple-touch-icon.png` | full-bleed maskable / iOS |
| `app/icons/og.png` | shared-link card |
| `app/page.html` | launch film + app loading mark |
| `app/js/core/icons.js` | `VS.brandMark` (rail, Home masthead, stage, print, install) |
| `app/404.html`, `app/offline.html` | system pages (inline, must render without assets) |
| `website/about.html`, `website/guide.html` | static site header/footer |
| `app/fonts/bricolage-grotesque-*.woff2` | the wordmark face (self-hosted, OFL) |
| `tools/vendor.py` | fetches the Bricolage subsets with the other fonts |
| `app/css/tokens.css` | `--logo-*`, `--logo-track`, `--font-brand`, `--boot-*` beats |
| `app/css/shell.css`, `app/css/motion.css` | lockup layout and the film |
| `tools/check.py` | the brand-drift gate |
| `docs/SPLASH.md` | the launch-film contract |
| `docs/DESIGN.md` | the design system references to the mark |

Regenerate the PNGs after changing `app/favicon.svg`:

```bash
python3 tools/build_icons.py     # needs google-chrome or chromium
```

## 6. Rollout checklist

- [x] Direction locked with the founder: keep the V + underline; make the
      name-writing the signature animation
- [x] Motion prototype approved in a browser (lockup, write, pen tip,
      responsive at 320 / 375 / 1280)
- [x] Wordmark face chosen: Bricolage Grotesque 700
- [x] Mark redrawn in `favicon.svg`, `VS.brandMark`, the splash and the
      app loading state
- [x] Splash rewritten as the horizontal lockup + name write; warm and
      reduced-motion branches updated
- [x] System pages updated
- [x] Static website marks and the guide footer updated
- [x] Icons and OG regenerated
- [x] Brand book, SPLASH and DESIGN updated
- [x] `tools/check.py` brand-drift gate added
- [x] `python3 tools/build.py`, screenshots and browser checks green
- [x] Committed and pushed
