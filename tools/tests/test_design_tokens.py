#!/usr/bin/env python3
"""tools/tests/test_design_tokens.py — the design-token gate, both directions.

Drives check.check_design_tokens / check_a11y_floors with ROOT monkeypatched
to a temp fixture (mock content only; tools/ is not shipped or scanned):
  (i)   hex outside tokens.css in app-core is a violation,
  (ii)  border-radius: var(--r-lg) passes, var(--paper) fails (var loophole),
  (iii) hex in website CSS is a violation (website surface enforces),
  (iv)  an empty app-core scope errors instead of passing silently,
  (v)   a canonical breakpoint passes, 768px in app-core fails,
  (vi)  --tap below 44px fails the a11y floor,
  (vii) z-index var(--paper) / an undefined --z-* fail (var loophole),
  (viii) lazy print hex warns only (ratchet), never errors.

    python3 tools/tests/test_design_tokens.py   (tools/check.py runs it too)
"""
import importlib.util
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent.parent
spec = importlib.util.spec_from_file_location("volish_check", ROOT / "tools" / "check.py")
check = importlib.util.module_from_spec(spec)
spec.loader.exec_module(check)

fails = []


def expect(name, cond, detail=""):
    print(("  PASS  " if cond else "  FAIL  ") + name + (("  -- " + detail) if detail else ""))
    if not cond:
        fails.append(name)


TOKENS = """:root {
  --tap: 44px;
  --r-lg: 12px; --r-md: 8px;
  --z-dialog: 60; --z-base: 1;
  --paper: #f3f5f9; --surface: #ffffff;
  --ink: #141b2d; --ink-2: #465066; --ink-3: #56617a;
  --brand: #2b48d6; --brand-fill: var(--brand); --on-brand: #ffffff;
  --focus-ring: #556ede; /* ~80% brand mix, as in tokens.css Round 3 */
  --good: #0f744f; --good-soft: #dcf4e9;
  --bad: #b3302f; --bad-soft: #fce3e3; --on-bad: #ffffff;
  --mark: #ffe066; --on-mark: #4a3900;
  --note-soft: #eef2f8; --note-ink: #22344f;
  --lh-normal: 1.5; --lh-none: 1;
  --text-sm: .9375rem; --font-body: sans-serif; --shadow-1: 0 1px 2px #000; --ease: linear;
  --fast: 140ms; --base: 240ms; --slow: 320ms; --draw: 560ms;
  --track-word: .01em;
  --s-1: 4px; --s-2: 8px; --s-3: 12px;
}
@media screen {
  :root[data-theme="night"] {
    --paper: #15171c; --surface: #1c1f25;
    --ink: #e6e3dc; --ink-2: #b8b4ac; --ink-3: #a3a097;
    --good: #7cc59d; --good-soft: #19302a; --bad: #eaa293; --bad-soft: #38231f;
    --on-bad: #2e1512; --note-soft: #20262f; --note-ink: #d5dce8;
    --focus-ring: #aab6dd;
  }
}
"""

SYSTEM = """.x:focus-visible { outline: 2px solid var(--focus-ring); }
@media (prefers-reduced-motion: reduce) { .x { animation: none; } }
@media (forced-colors: active) { .x { outline: 1px solid Highlight; } }
"""

BENIGN = ".ok { color: var(--ink); }\n"

DEFAULT_FILES = {
    "tools/build.py": 'STYLES = ["app/css/tokens.css", "app/css/components.css", "app/css/system.css"]\n',
    "app/css/tokens.css": TOKENS,
    "app/css/system.css": SYSTEM,
    "app/css/components.css": BENIGN,
    "website/css/site.css": BENIGN,
    "website/css/about.css": BENIGN,
    "website/css/guide.css": BENIGN,
    "website/css/footer.css": BENIGN,
    "app/css/views/print.css": BENIGN,
    "app/css/views/word-image.css": BENIGN,
    "app/css/views/share.css": BENIGN,
    "app/css/views/pairs.css": BENIGN,
}


def run_fixture(overrides, fn):
    with tempfile.TemporaryDirectory() as td:
        base = Path(td)
        files = dict(DEFAULT_FILES)
        files.update(overrides)
        for rel, text in files.items():
            p = base / rel
            p.parent.mkdir(parents=True, exist_ok=True)
            p.write_text(text, encoding="utf-8")
        errors, warnings = [], []
        old = check.ROOT
        check.ROOT = base
        try:
            fn(errors, warnings)
        finally:
            check.ROOT = old
        return errors, warnings


def design(overrides):
    return run_fixture(overrides, lambda e, w: check.check_design_tokens(e, w))


def a11y(overrides):
    return run_fixture(overrides, lambda e, w: check.check_a11y_floors(e, w))


def cascade(overrides):
    return run_fixture(overrides, lambda e, w: check.check_cascade_order(e))


# (i) Hex outside tokens.css in app-core is a violation; benign passes.
errors, _ = design({"app/css/components.css": ".bad { color: #ff0000; }\n"})
expect("(i) hex in app-core fails",
       any("components.css" in e and "design-token hex" in e for e in errors), "; ".join(errors))
errors, _ = design({})
expect("(i2) benign tree passes the design gate", not errors, "; ".join(errors))

# (ii) Radius var(): a defined --r-* passes; any other var fails.
errors, _ = design({"app/css/components.css": ".ok { border-radius: var(--r-lg); }\n"})
expect("(ii) border-radius var(--r-lg) passes",
       not any("design-token radius" in e for e in errors), "; ".join(errors))
errors, _ = design({"app/css/components.css": ".bad { border-radius: var(--paper); }\n"})
expect("(ii2) border-radius var(--paper) fails",
       any("design-token radius" in e for e in errors), "; ".join(errors))

# (iii) Website surface enforces hex too.
errors, _ = design({"website/css/site.css": ".bad { color: #123456; }\n"})
expect("(iii) hex in website CSS fails",
       any("website/css/site.css" in e and "design-token hex" in e for e in errors), "; ".join(errors))

# (iv) Empty scope guard: STYLES with nothing to scan must error, not pass.
errors, _ = design({"tools/build.py": 'STYLES = ["app/css/tokens.css"]\n'})
expect("(iv) empty app-core scope fails closed",
       any("design-token scope" in e and "empty" in e for e in errors), "; ".join(errors))

# (v) Canonical breakpoint passes; 768px in app-core fails.
errors, _ = design({"app/css/components.css":
                    "@media (min-width: 600px) { .ok { color: var(--ink); } }\n"})
expect("(v) canonical 600px breakpoint passes",
       not any("design-token breakpoint" in e for e in errors), "; ".join(errors))
errors, _ = design({"app/css/components.css":
                    "@media (min-width: 768px) { .ok { color: var(--ink); } }\n"})
expect("(v2) 768px breakpoint in app-core fails",
       any("design-token breakpoint" in e for e in errors), "; ".join(errors))

# (vi) --tap below the 44px floor fails; the benign 44px passes.
errors, _ = a11y({"app/css/tokens.css": TOKENS.replace("--tap: 44px;", "--tap: 40px;")})
expect("(vi) --tap 40px fails the a11y floor",
       any("--tap" in e for e in errors), "; ".join(errors))
errors, _ = a11y({})
expect("(vi2) benign tokens pass the a11y floors", not errors, "; ".join(errors))

# (vii) z-index var() loophole: non---z-* and undefined --z-* both fail.
errors, _ = design({"app/css/components.css": ".bad { z-index: var(--paper); }\n"})
expect("(vii) z-index var(--paper) fails",
       any("design-token z-index" in e for e in errors), "; ".join(errors))
errors, _ = design({"app/css/components.css": ".bad { z-index: var(--z-nope); }\n"})
expect("(vii2) z-index var(--z-nope) (undefined) fails",
       any("design-token z-index" in e and "does not define" in e for e in errors), "; ".join(errors))
errors, _ = design({"app/css/components.css": ".ok { z-index: var(--z-dialog); }\n"})
expect("(vii3) z-index var(--z-dialog) passes",
       not any("design-token z-index" in e for e in errors), "; ".join(errors))

# (viii) Lazy surface: hex is warn-only (ratchet), never an error.
errors, warnings = design({"app/css/views/print.css": ".bad { color: #888888; }\n"})
expect("(viii) lazy print hex warns, does not error",
       not any("print.css" in e and "design-token hex" in e for e in errors)
       and any("print.css" in w and "hex" in w and "warn-only" in w for w in warnings),
       f"errors={errors} warnings={warnings}")

# (ix) Exact-match gate (2026-12-15): a raw leading/tracking/spacing value
# equal to a token must use the token. (Off-token line-height literals now
# fail the typography role fold instead — see (ix2)/(xxx), D-017.)
errors, _ = design({"app/css/components.css": ".bad { line-height: 1.5; }\n"})
expect("(ix) line-height equal to --lh-normal fails",
       any("design-token line-height" in e for e in errors), "; ".join(errors))
errors, _ = design({"app/css/components.css": ".ok { line-height: 1.45; }\n"})
expect("(ix2) off-token line-height literal now fails the role fold (D-017)",
       any("design-token line-height" in e and "fold into roles" in e for e in errors), "; ".join(errors))
errors, _ = design({"app/css/components.css": ".bad { gap: 8px; }\n"})
expect("(ix3) gap equal to --s-2 fails",
       any("design-token spacing" in e for e in errors), "; ".join(errors))
errors, _ = design({"app/css/components.css": ".ok { gap: 5px; padding: 1px 3px; }\n"})
expect("(ix4) off-scale gap and hairlines pass",
       not any("design-token spacing" in e for e in errors), "; ".join(errors))
errors, _ = design({"app/css/components.css": ".bad { letter-spacing: .01em; }\n"})
expect("(ix5) letter-spacing equal to --track-word fails",
       any("design-token letter-spacing" in e and "equals a --track" in e for e in errors),
       "; ".join(errors))
errors, _ = design({"app/css/components.css": ".ok { border-bottom: 2px solid var(--ink); }\n"})
expect("(ix6) border widths are not spacing props",
       not any("design-token spacing" in e for e in errors), "; ".join(errors))

# (x) Accent contrast: a failing Settings accent fails the a11y floors.
bad_accent = ':root[data-accent="badacc"] { --brand: #ffffff; --brand-fill: #ffffff; --on-brand: #ffffff; --brand-soft: #ffffff; }\n'
errors, _ = a11y({"app/css/tokens.css": TOKENS + bad_accent})
expect("(x) failing accent contrast fails",
       any("accent badacc" in e for e in errors), "; ".join(errors))
errors, _ = a11y({})
expect("(x2) no accents, benign passes", not errors, "; ".join(errors))

# (xi) System pages: data-theme block drift and first-paint meta drift fail.
SYS_VALUES = {
    "--paper": "#f3f5f9", "--surface": "#ffffff", "--surface-2": "#eaeef5",
    "--surface-3": "#eaeef5", "--line": "#d9dfe9", "--line-strong": "#b9c2d3",
    "--ink": "#141b2d", "--ink-2": "#465066", "--ink-3": "#56617a",
    "--brand": "#2b48d6", "--brand-hover": "#2039b5", "--brand-soft": "#e5eaff",
    "--on-brand": "#ffffff", "--brand-fill": "var(--brand)",
    "--brand-fill-hover": "var(--brand-hover)", "--on-bad": "#ffffff",
    "--mark": "#ffe066", "--mark-soft": "#fff5c7", "--on-mark": "#4a3900",
    "--on-mark-soft": "#4a3900", "--good": "#0f744f", "--good-soft": "#dcf4e9",
    "--bad": "#b3302f", "--bad-soft": "#fce3e3", "--note": "#3b5b8c",
    "--note-soft": "#eef2f8", "--note-line": "#c8d3e6", "--note-ink": "#22344f",
    "--r-xs": "2px", "--r-sm": "6px", "--r-md": "8px", "--r-lg": "12px",
    "--font-word": "sans-serif", "--font-body": "sans-serif",
    "--font-arabic": "sans-serif", "--font-ipa": "serif", "--font-mono": "monospace",
}
NIGHT_VALUES = {"--paper": "#15171c", "--surface": "#1c1f25", "--ink": "#e6e3dc",
                "--ink-2": "#b8b4ac", "--ink-3": "#a3a097",
                "--good": "#7cc59d", "--good-soft": "#19302a",
                "--bad": "#eaa293", "--bad-soft": "#38231f", "--on-bad": "#2e1512",
                "--note-soft": "#20262f", "--note-ink": "#d5dce8",
                "--focus-ring": "#aab6dd"}


def _block(selector, values):
    body = " ".join(f"{k}: {v};" for k, v in values.items())
    return f"{selector} {{ {body} }}"


def syspage(meta_dark="#15171c", night_theme_paper="#15171c", boot_hex="#f3f5f9"):
    night = dict(SYS_VALUES)
    night.update(NIGHT_VALUES)
    night_theme = dict(night)
    night_theme["--paper"] = night_theme_paper
    return (
        "<!doctype html><html><head>"
        '<meta name="robots" content="noindex">'
        '<meta name="theme-color" media="(prefers-color-scheme: light)" content="#f3f5f9">'
        f'<meta name="theme-color" media="(prefers-color-scheme: dark)" content="{meta_dark}">'
        f"<style>html{{background:{boot_hex}}}html[data-theme=\"night\"]{{background:#15171c}}</style>"
        "<style>"
        + _block(":root", SYS_VALUES)
        + "@media (prefers-color-scheme: dark) { " + _block(":root", night) + " }"
        + _block(':root[data-theme="light"]', SYS_VALUES)
        + _block(':root[data-theme="night"]', night_theme)
        + "@media print { :root { --paper: #ffffff; } }"
        + "</style><script>m.content=night?\"#15171c\":\"#f3f5f9\";</script>"
        "</head><body><h1>Lost</h1><a href=\"/volish/\">Home</a></body></html>")


def syspages(overrides):
    files = {"app/404.html": syspage(), "app/offline.html": syspage(),
             "app/page.html": syspage(), "website/about.html": syspage()}
    return run_fixture({**files, **overrides}, lambda e, w: check.check_system_pages(e))


errors, _ = syspages({})
expect("(xi) benign system pages pass", not errors, "; ".join(errors))
errors, _ = syspages({"app/404.html": syspage(night_theme_paper="#000000")})
expect("(xi2) data-theme night drift fails",
       any("night-theme" in e and "drifted" in e for e in errors), "; ".join(errors))
errors, _ = syspages({"website/about.html": syspage(meta_dark="#000000")})
expect("(xi3) theme-color meta drift fails",
       any("theme-color (dark)" in e for e in errors), "; ".join(errors))
errors, _ = syspages({"app/page.html": syspage(boot_hex="#000000")})
expect("(xi4) boot inline hex drift fails",
       any("boot style hex" in e for e in errors), "; ".join(errors))

# (xii) ID selectors for styling fail everywhere (Round 2); hex/url/strings don't.
errors, _ = design({"app/css/components.css": "#x { color: var(--ink); }\n"})
expect("(xii) ID selector in app-core fails",
       any("design-token id-selector" in e for e in errors), "; ".join(errors))
errors, _ = design({"app/css/components.css": ".ok[href=\"#x\"] { color: var(--ink); }\n"})
expect("(xii2) href fragment is not an ID selector",
       not any("id-selector" in e for e in errors), "; ".join(errors))
errors, _ = design({"app/css/components.css": "@media print { #x { color: var(--ink); } }\n"})
expect("(xii3) ID selector inside @media print still fails",
       any("design-token id-selector" in e for e in errors), "; ".join(errors))
errors, warnings = design({"app/css/views/print.css": ".ok { color: #888888; content: \"#x\"; }\n"})
expect("(xii4) hex and content strings are not ID selectors",
       not any("id-selector" in e for e in errors), "; ".join(errors))

# (xiii) font-size must map to a defined --text-* token or a documented pattern.
errors, _ = design({"app/css/components.css": ".bad { font-size: 19px; }\n"})
expect("(xiii) raw font-size fails",
       any("design-token font-size" in e for e in errors), "; ".join(errors))
errors, _ = design({"app/css/components.css": ".ok { font-size: var(--text-sm); }\n"})
expect("(xiii2) defined --text-* passes",
       not any("font-size" in e for e in errors), "; ".join(errors))
errors, _ = design({"app/css/components.css": ".bad { font-size: var(--text-nope); }\n"})
expect("(xiii3) undefined --text-* fails",
       any("does not define" in e for e in errors), "; ".join(errors))

# (xiv) font-family must be a defined --font-* token.
errors, _ = design({"app/css/components.css": ".bad { font-family: Arial, sans-serif; }\n"})
expect("(xiv) raw font stack fails",
       any("design-token font-family" in e for e in errors), "; ".join(errors))
errors, _ = design({"app/css/components.css": ".ok { font-family: var(--font-body); }\n"})
expect("(xiv2) --font-body passes",
       not any("font-family" in e for e in errors), "; ".join(errors))

# (xv) box-shadow: pure literals fail in enforced surfaces; composites warn.
errors, _ = design({"app/css/components.css": ".bad { box-shadow: 0 2px 8px #000; }\n"})
expect("(xv) pure-literal box-shadow fails",
       any("design-token box-shadow" in e for e in errors), "; ".join(errors))
errors, warnings = design({"app/css/components.css": ".ok { box-shadow: var(--shadow-1), inset 0 0 0 1px var(--ink); }\n"})
expect("(xv2) composite shadow warns, does not error",
       not any("box-shadow" in e for e in errors)
       and any("box-shadow" in w for w in warnings), f"errors={errors} warnings={warnings}")

# (xvi) durations equal to motion tokens fail; boot scope is exempt.
errors, _ = design({"app/css/components.css": ".bad { transition: opacity 320ms; }\n"})
expect("(xvi) raw 320ms duration fails",
       any("design-token duration" in e for e in errors), "; ".join(errors))
errors, warnings = design({"app/css/components.css": ".boot-x { transition: opacity 320ms; }\n"})
expect("(xvi2) boot-scoped duration passes silently",
       not any("duration" in e for e in errors) and not any("duration" in w for w in warnings),
       f"errors={errors} warnings={warnings}")
errors, _ = design({"app/css/components.css": ".bad { transition: opacity 1ms cubic-bezier(.2,.8,.2,1); }\n"})
expect("(xvi3) raw cubic-bezier easing fails",
       any("design-token easing" in e for e in errors), "; ".join(errors))

# (xvii) !important outside sanctioned media fails.
errors, _ = design({"app/css/components.css": ".bad { color: var(--ink) !important; }\n"})
expect("(xvii) unsanctioned !important fails",
       any("design-token important" in e for e in errors), "; ".join(errors))
errors, _ = design({"app/css/components.css":
                    "@media (prefers-reduced-motion: reduce) { .ok { animation: none !important; } }\n"})
expect("(xvii2) reduced-motion !important passes",
       not any("important" in e for e in errors), "; ".join(errors))

# (xviii) unused tokens fail; used tokens pass.
errors, _ = run_fixture({"app/css/tokens.css": TOKENS + "\n:root { --dead-token: 1px; }\n"},
                        lambda e, w: check.check_unused_tokens(e))
expect("(xviii) unused token fails",
       any("--dead-token" in e for e in errors), "; ".join(errors))
expect("(xviii2) used token --ink not flagged",
       not any("--ink is defined" in e for e in errors), "; ".join(errors))

# (xix) keyword easings and undefined font tokens also fail (V1 flags).
errors, _ = design({"app/css/components.css": ".bad { transition: opacity 99ms ease; }\n"})
expect("(xix) raw ease keyword fails",
       any("design-token easing" in e for e in errors), "; ".join(errors))
errors, _ = design({"app/css/components.css": ".bad { font-family: var(--font-nope); }\n"})
expect("(xix2) undefined --font-* fails",
       any("design-token font-family" in e for e in errors), "; ".join(errors))
errors, warnings = design({"app/css/views/print.css": ".ok { box-shadow: 0 2px 8px #000; }\n"})
expect("(xix3) lazy pure shadow warns, does not error",
       not any("box-shadow" in e for e in errors)
       and any("box-shadow-pure" in w for w in warnings), f"errors={errors} warnings={warnings}")
# (xx-xxii) Round 3 gate-artifact fixes G1/G2/G3 (Audit B).
errors, warnings = design({"app/css/components.css": ".ok { box-shadow: var(--shadow-1), var(--ring-brand); }\n"})
expect("(xx) multi-token shadow list passes clean",
       not any("box-shadow" in e for e in errors)
       and not any("box-shadow" in w for w in warnings), f"errors={errors} warnings={warnings}")
errors, _ = design({"app/css/components.css": ".bad { animation: x .32s var(--ease) both; }\n"})
expect("(xxi) leading-dot .32s equals --slow and fails",
       any("design-token duration" in e for e in errors), "; ".join(errors))
errors, warnings = design({"app/css/components.css": ".ok { animation-delay: calc(min(var(--i, 0), 7) * 40ms); }\n"})
expect("(xxii) nested-calc stagger step does not warn",
       not any("duration" in e for e in errors)
       and not any("duration" in w for w in warnings), f"errors={errors} warnings={warnings}")

# (xxiii) Round 3 D2: negative letter-spacing fails (was GAP, Audit D-E).
errors, _ = design({"app/css/components.css": ".bad { letter-spacing: -.01em; }\n"})
expect("(xxiii) negative letter-spacing fails",
       any("letter-spacing" in e for e in errors), "; ".join(errors))
# (xxiv) Round 3 D2: removing the focus ring / reduced-motion / forced-colors
# blocks from system.css fails the a11y floors presence checks (was GAP).
errors, _ = a11y({"app/css/system.css": ".x { color: var(--ink); }\n"})
joined = "; ".join(errors)
expect("(xxiv) missing focus-visible ring block fails",
       ":focus-visible" in joined and "focus-ring" in joined, joined)
expect("(xxiv2) missing reduced-motion block fails",
       "prefers-reduced-motion block" in joined, joined)
expect("(xxiv3) missing forced-colors block fails",
       "forced-colors block" in joined, joined)
# (xxv-xxvii) Round 3 D2: system-page structure mutations fail (were GAPs).
errors, _ = syspages({"app/404.html": syspage().replace('content="noindex"', 'content="index"')})
expect("(xxv) missing noindex fails",
       any("missing noindex" in e for e in errors), "; ".join(errors))
errors, _ = syspages({"app/404.html": syspage().replace("<h1>Lost</h1>", "<h1>Lost</h1><h1>Again</h1>")})
expect("(xxvi) two h1 elements fail",
       any("exactly one <h1>" in e for e in errors), "; ".join(errors))
errors, _ = syspages({"app/404.html": syspage().replace("</body>", '<script src="/x.js"></script></body>')})
expect("(xxvii) external script on system page fails",
       any("external script" in e for e in errors), "; ".join(errors))

# (xxviii) Round 3 cascade gate: a @media rule in an earlier-loaded file with
# a different value than a later base rule for the same selector fails (the
# quiz-options phone bug class); equal values pass.
errors, _ = cascade({
    "app/css/components.css": "@media (max-width: 599px) { .x { padding: 0; } }\n",
    "app/css/system.css": ".x { padding: 4px; }\n",
})
expect("(xxviii) media-before-base cascade fails",
       any("cascade" in e for e in errors), "; ".join(errors))
errors, _ = cascade({
    "app/css/components.css": "@media (max-width: 599px) { .x { padding: 4px; } }\n",
    "app/css/system.css": ".x { padding: 4px; }\n",
})
expect("(xxviii2) equal-value media-before-base passes", not errors, "; ".join(errors))

# (xxix) Typography role gates (D-013..D-019): heading sizes, lh literals,
# numeric features, floors, Arabic tracking — both directions each.
TOK_XL = TOKENS.replace("--text-sm: .9375rem;",
                        "--text-xs: .8125rem; --text-sm: .9375rem; --text-md: 1.0625rem;\n  --text-lg: 1.25rem; --text-xl: 1.5rem; --lh-tight: 1.3; --arabic-scale: 1.12;")
def design_t(overrides):
    base = {"app/css/tokens.css": TOK_XL}
    base.update(overrides)
    return design(base)
errors, _ = design_t({"app/css/components.css": "h2 { font-size: var(--text-xl); }\n"})
expect("(xxix) h2 at section size passes", not any("type-role" in e for e in errors), "; ".join(errors))
errors, _ = design_t({"app/css/components.css": "h2 { font-size: var(--text-xs); }\n"})
expect("(xxix2) h2 at caption size fails type-role",
       any("design-token type-role" in e for e in errors), "; ".join(errors))
errors, _ = design_t({"app/css/components.css": ".card-title { font-size: var(--text-lg); }\n"})
expect("(xxix3) title class at card size passes", not any("type-role" in e for e in errors), "; ".join(errors))
errors, _ = design_t({"app/css/components.css": ".card-title { font-size: var(--text-sm); }\n"})
expect("(xxix4) title class at secondary size fails type-role",
       any("design-token type-role" in e for e in errors), "; ".join(errors))
errors, _ = design_t({
    "tools/build.py": 'STYLES = ["app/css/tokens.css", "app/css/components.css", "app/css/system.css", "app/css/views/more.css"]\n',
    "app/css/views/more.css": ".you-group-title { font-size: var(--text-xs); font-weight: 600; }\n",
})
expect("(xxix5) exempt label title passes", not any("type-role" in e for e in errors), "; ".join(errors))
errors, _ = design_t({"app/css/components.css": "h1 { font-size: calc(var(--text-xl) * var(--arabic-scale)); }\n"})
expect("(xxix6) Arabic-scaled heading size passes", not any("type-role" in e for e in errors), "; ".join(errors))
errors, _ = design_t({"app/css/components.css": ".ok { line-height: 1.35; }\n"})
expect("(xxx) raw line-height literal fails the role fold",
       any("fold into roles" in e for e in errors), "; ".join(errors))
errors, _ = design_t({"app/css/components.css": ".ok { font: 600 var(--text-sm)/1.35 var(--font-body); }\n"})
expect("(xxx2) shorthand /literal fails the role fold",
       any("fold into roles" in e or "split into longhands" in e for e in errors), "; ".join(errors))
errors, _ = design_t({"app/css/components.css": '.ok { font-feature-settings: "zero" 1; }\n'})
expect("(xxxi) raw font-feature-settings fails",
       any("font-feature-settings" in e for e in errors), "; ".join(errors))
errors, _ = design_t({"app/css/components.css": ".ok { font-variant-numeric: tabular-nums; }\n"})
expect("(xxxi2) tabular-nums on prose fails",
       any("design-token numeric" in e for e in errors), "; ".join(errors))
errors, _ = design_t({"app/css/components.css": ".step-n { font-variant-numeric: tabular-nums; }\n"})
expect("(xxxi3) tabular-nums on an enumerated counter passes",
       not any("design-token numeric" in e for e in errors), "; ".join(errors))
errors, _ = design_t({"app/css/components.css": ".ok { font-variant-numeric: slashed-zero; }\n"})
expect("(xxxi4) slashed-zero variant fails",
       any("design-token numeric" in e for e in errors), "; ".join(errors))
TOK_LOW = TOK_XL.replace("--text-xs: .8125rem;", "--text-xs: .5rem;")
errors, _ = design({"app/css/tokens.css": TOK_LOW})
expect("(xxxii) sub-12px text token fails the floor",
       any("type-floor" in e for e in errors), "; ".join(errors))
errors, _ = design_t({"app/css/views/print.css": ".p-x { font-size: .85em; }\n"})
expect("(xxxii2) print .85em fails the paper floor",
       any("type-floor" in e for e in errors), "; ".join(errors))
errors, _ = design_t({"app/css/views/print.css": ".p-x { font-size: .9em; }\n"})
expect("(xxxii3) print .9em passes the paper floor",
       not any("type-floor" in e for e in errors), "; ".join(errors))
errors, _ = design_t({"app/css/components.css": '[lang="ar"] .x { letter-spacing: .02em; }\n'})
expect("(xxxiii) tracked Arabic fails",
       any("Arabic rule" in e for e in errors), "; ".join(errors))
errors, _ = design_t({"app/css/components.css": '[lang="ar"] .x { letter-spacing: 0; }\n'})
expect("(xxxiii2) untracked Arabic passes", not any("Arabic rule" in e for e in errors), "; ".join(errors))
# (xxxiv) Hardening round (Phase 5 gate review B1–B8): equivalent evasions fail too.
errors, _ = design_t({"app/css/components.css": "h2 { font: 600 var(--text-xs)/var(--lh-tight) var(--font-body); }\n"})
expect("(xxxiv) h2 sized via font shorthand fails type-role",
       any("design-token type-role" in e for e in errors), "; ".join(errors))
errors, _ = design_t({"app/css/components.css": ".ok { line-height: calc(1.35); }\n"})
expect("(xxxiv2) calc() literal line-height fails the fold",
       any("fold into roles" in e for e in errors), "; ".join(errors))
errors, _ = design_t({"app/css/components.css": ".step-n .mutb4 { font-variant-numeric: tabular-nums; }\n"})
expect("(xxxiv3) tabular under an exempt ancestor fails numeric",
       any("design-token numeric" in e for e in errors), "; ".join(errors))
errors, _ = design_t({"app/css/components.css": ".ok { font-variant: tabular-nums; }\n"})
expect("(xxxiv4) tabular via font-variant shorthand fails numeric",
       any("design-token numeric" in e for e in errors), "; ".join(errors))
errors, _ = design_t({"app/css/components.css": "[lang=ar] .x { letter-spacing: .03em; }\n"})
expect("(xxxiv5) unquoted [lang=ar] tracking fails",
       any("Arabic rule" in e for e in errors), "; ".join(errors))
errors, _ = design_t({"app/css/views/print.css": ".p-x { font-size: 8.5pt; }\n"})
expect("(xxxiv6) print 8.5pt fails the paper floor",
       any("type-floor" in e for e in errors), "; ".join(errors))
TOK_CALC = TOK_XL.replace("--text-xs: .8125rem;", "--text-xs: calc(.5rem);")
errors, _ = design({"app/css/tokens.css": TOK_CALC})
expect("(xxxiv7) calc() sub-12px token fails the floor",
       any("type-floor" in e for e in errors), "; ".join(errors))
errors, _ = design_t({
    "app/css/components.css": ".mut-small { font-size: var(--text-xs); }\n",
    "app/js/views/home.js": 'const x = `<h2 class="mut-small">Title</h2>`;\n',
})
expect("(xxxiv8) heading dressed in a small class fails the join",
       any("heading class .mut-small" in e for e in errors), "; ".join(errors))
errors, _ = design_t({
    "app/css/components.css": ".mut-small { font-size: var(--text-xs); }\n",
    "app/js/views/home.js": 'const x = `<p class="mut-small">Label</p>`;\n',
})
expect("(xxxiv9) same class on a <p> label passes the join",
       not any("heading class" in e for e in errors), "; ".join(errors))

print(f"design-tokens FAILED: {len(fails)} check(s)" if fails else "design-tokens OK")
sys.exit(1 if fails else 0)
