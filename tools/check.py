#!/usr/bin/env python3
"""Check the generated app before it ships.

    python3 tools/check.py

ERRORS: a file the page or the offline list needs is missing, a class in the
markup has no CSS rule, a screen re-implements a helper that lives in
core/, or a usage trap's pattern misses its own mistake (tools/tests/test_traps.js,
run when Node is installed). The app ships with no words, so there is no
word data to check.
"""

from __future__ import annotations

import json
import re
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "_site"   # the generated site: output checks read it, never the sources


def check_pages(errors: list[str]) -> None:
    if not (OUT / "index.html").exists():
        errors.append("_site/index.html is missing — run python3 tools/build.py")
    sw = OUT / "sw.js"
    if not sw.exists():
        errors.append("_site/sw.js is missing — run python3 tools/build.py")
    else:
        # One missing file in the precache list breaks offline install of the app.
        listed = re.search(r"const PRECACHE = (\[.*?\]);", sw.read_text(encoding="utf-8"), re.S)
        for f in json.loads(listed.group(1)) if listed else []:
            if not (OUT / f.split("?")[0]).exists():
                errors.append(f"sw.js precaches a missing file: {f}")
    manifest = OUT / "manifest.webmanifest"
    for icon in json.loads(manifest.read_text(encoding="utf-8")).get("icons", []) if manifest.exists() else []:
        if not (OUT / icon["src"]).exists():
            errors.append(f"manifest.webmanifest: missing icon {icon['src']}")
    for page in [OUT / "index.html"]:
        if not page.exists():
            continue
        for ref in re.findall(r'(?:src|href)="((?:\.\./)?(?:assets|data)/[^"?]+)', page.read_text(encoding="utf-8")):
            if not (page.parent / ref).resolve().exists():
                errors.append(f"{page.relative_to(ROOT)}: missing file {ref}")
    # One helper, one home: these must not be redefined outside core/.
    # (Web storage is banned repo-wide by check_storage; core/db.js is its only home.)
    for js in (ROOT / "app" / "js" / "views").glob("*.js"):
        text = js.read_text(encoding="utf-8")
        for helper in ("function escape", "replace(/[&<>", "Math.random() - .5"):
            if helper in text:
                errors.append(f"{js.relative_to(ROOT)}: uses '{helper}' — use the shared helper in core/ instead")


# Classes used only as hooks for JavaScript or as plain wrappers — no style needed.
# "guide" is the <body> hook in website/guide.html and "article" the wrapper
# element class in every website/content fragment: both are semantic hooks —
# the layout rides on element rules and .article-head (website/css/guide.css),
# so no .guide/.article rule is owed.
UNSTYLED_OK = {"spell-meta", "p-backs", "p-empty", "guide", "article"}


def check_styles(errors: list[str]) -> None:
    """Every class the markup uses must have a CSS rule — catches styles lost in edits."""
    css = " ".join(p.read_text(encoding="utf-8") for p in
                   list((ROOT / "app" / "css").rglob("*.css")) + list((ROOT / "website" / "css").rglob("*.css")))
    css = re.sub(r"/\*.*?\*/", "", css, flags=re.S)
    defined = set(re.findall(r"\.(-?[A-Za-z_][\w-]*)", css))
    sources = (list((ROOT / "app" / "js").rglob("*.js")) + [ROOT / "app" / "page.html"]
               + [ROOT / "website" / "about.html", ROOT / "website" / "guide.html"]
               + sorted((ROOT / "website" / "content").rglob("*.html"))
               # The guide generator emits the footer chrome: a deleted CSS
               # class must fail here too (Round-1 .lang-switch lesson).
               + [ROOT / "tools" / "build_guides.py"])
    for src in sources:
        text = src.read_text(encoding="utf-8")
        for m in re.finditer(r'class="([^"]*)"', text):
            static = re.sub(r"\$\{[^}]*\}", " ", m.group(1)).split()
            for cls in static:
                if not re.fullmatch(r"[A-Za-z][\w-]*[A-Za-z0-9]", cls) or cls.endswith("-"):
                    continue
                if cls not in defined and cls not in UNSTYLED_OK:
                    errors.append(f"{src.relative_to(ROOT)}: class “{cls}” has no CSS rule")


# Tokens the self-contained system pages copy inline from tokens.css. Their
# values must stay in step with tokens.css (see check_system_pages).
SYSTEM_PAGE_TOKENS = (
    "--paper", "--surface", "--surface-2", "--surface-3", "--line", "--line-strong",
    "--ink", "--ink-2", "--ink-3", "--brand", "--brand-hover", "--brand-soft", "--on-brand",
    "--brand-fill", "--brand-fill-hover", "--on-bad",
    "--mark", "--mark-soft", "--on-mark", "--on-mark-soft",
    "--good", "--good-soft", "--bad", "--bad-soft",
    "--note", "--note-soft", "--note-line", "--note-ink",
    "--r-xs", "--r-sm", "--r-md", "--r-lg",
    "--font-word", "--font-body", "--font-arabic", "--font-ipa", "--font-mono",
)


def _css_block_body(text: str, open_brace: int) -> str:
    """Body of the {…} block starting at open_brace (brace-counted)."""
    depth = 0
    for i in range(open_brace, len(text)):
        if text[i] == "{":
            depth += 1
        elif text[i] == "}":
            depth -= 1
            if depth == 0:
                return text[open_brace + 1:i]
    return text[open_brace + 1:]


def _css_custom_properties(body: str) -> tuple[dict[str, str], list[str]]:
    """--name: value; declarations in a block, whitespace-normalised.
    Returns the values (last declaration wins) and any duplicated names."""
    values: dict[str, str] = {}
    duplicates: list[str] = []
    for name, value in re.findall(r"(--[a-z0-9-]+)\s*:\s*([^;]+);", body):
        if name in values:
            duplicates.append(name)
        values[name] = " ".join(value.split())
    return values, duplicates


def _first_css_block(text: str, pattern: str) -> str:
    match = re.search(pattern, text)
    return _css_block_body(text, match.end() - 1) if match else ""


def check_system_pages(errors: list[str]) -> None:
    """404.html + offline.html: the pages a learner meets when something is
    wrong must ship with the site, stay out of the index (noindex), carry one
    heading, and never depend on an external script — they answer exactly
    when the usual machinery may be the thing that failed. They are
    hand-synced (build.py only copies them into _site/), so their inline
    design tokens are checked against assets/css/tokens.css here."""
    tokens_light: dict[str, str] = {}
    tokens_night: dict[str, str] = {}
    tokens_path = ROOT / "app" / "css" / "tokens.css"
    if not tokens_path.exists():
        errors.append("app/css/tokens.css is missing — cannot check 404/offline token sync")
    else:
        tokens_css = re.sub(r"/\*.*?\*/", "", tokens_path.read_text(encoding="utf-8"), flags=re.S)
        tokens_light, _ = _css_custom_properties(_first_css_block(tokens_css, r":root\s*\{"))
        # Generic night blocks only (not the per-accent ones, which these
        # pages never take): the main night block plus the later block that
        # sets --brand-hover/--brand-soft for every night accent.
        for match in re.finditer(
            r':root\[data-theme="night"\](?:\s*,\s*:root\[data-theme="night"\]\[data-accent\])?\s*\{',
            tokens_css,
        ):
            block, _ = _css_custom_properties(_css_block_body(tokens_css, match.end() - 1))
            tokens_night.update(block)
        if not tokens_light or not tokens_night:
            errors.append("app/css/tokens.css: could not parse its light/night token blocks")
    for name in ("404.html", "offline.html"):
        page = ROOT / "app" / name
        if not page.exists():
            errors.append(f"{name} is missing — the site needs its error pages")
            continue
        text = page.read_text(encoding="utf-8")
        if 'content="noindex' not in text:
            errors.append(f"{name}: missing noindex robots meta")
        if text.count("<h1") != 1:
            errors.append(f"{name}: expected exactly one <h1>")
        if "<script src" in text:
            errors.append(f"{name}: must not load an external script")
        if 'href="/"' not in text:
            errors.append(f"{name}: no absolute link home (it is served at any depth)")
        if tokens_light:
            stripped = re.sub(r"/\*.*?\*/", "", text, flags=re.S)
            inline_blocks = {
                "light": _first_css_block(stripped, r":root\s*\{"),
                "night": _first_css_block(
                    stripped, r"@media\s*\(prefers-color-scheme:\s*dark\)\s*\{\s*:root\s*\{"),
                # The data-theme duplicates (the head script sets data-theme,
                # so these are the blocks that actually paint): checked too
                # since 2026-12-15 — they were hand-synced and unverified.
                "light-theme": _first_css_block(stripped, r':root\[data-theme="light"\]\s*\{'),
                "night-theme": _first_css_block(stripped, r':root\[data-theme="night"\]\s*\{'),
            }
            for label, reference in (("light", tokens_light), ("night", tokens_night),
                                     ("light-theme", tokens_light), ("night-theme", tokens_night)):
                if not inline_blocks[label]:
                    errors.append(f"{name}: inline {label} :root token block not found")
                    continue
                inline, duplicates = _css_custom_properties(inline_blocks[label])
                for token in sorted(set(duplicates)):
                    errors.append(
                        f"{name}: token {token} is declared more than once in the inline {label} block "
                        "(dead declaration) — remove the overridden copy")
                for token in sorted(set(inline) & set(reference)):
                    if inline[token] != reference[token]:
                        errors.append(
                            f"{name}: token {token} drifted from tokens.css ({label}): "
                            f"inline {inline[token]!r} != tokens.css {reference[token]!r}")
                for token in SYSTEM_PAGE_TOKENS:
                    if (label.startswith("light") or token in reference) and token not in inline:
                        errors.append(
                            f"{name}: missing inline token {token} ({label}) — copy it from tokens.css")
            # The print palette block is deliberately divergent paper colours
            # (not tokens.css values); it must exist but is not value-checked.
            print_at = stripped.find("@media print")
            if print_at < 0 or ":root" not in stripped[print_at:print_at + 3000]:
                errors.append(f"{name}: inline @media print :root token block not found")


    # First-paint colours (2026-12-15): theme-color metas and the swap script
    # in the app/website heads must equal --paper in both themes, or the
    # first paint flashes the wrong desk colour.
    if tokens_light and tokens_night:
        for rel in ("app/page.html", "website/about.html", "app/404.html", "app/offline.html"):
            path = ROOT / rel
            if not path.exists():
                errors.append(f"{rel} is missing — first-paint colours cannot be checked")
                continue
            head = path.read_text(encoding="utf-8")
            for scheme, reference in (("light", tokens_light), ("dark", tokens_night)):
                m = re.search(
                    r'<meta name="theme-color"[^>]*media="\(prefers-color-scheme: '
                    + scheme + r'\)"[^>]*content="(#[0-9a-fA-F]+)"', head)
                want = reference.get("--paper", "")
                if not m:
                    errors.append(f"{rel}: theme-color meta ({scheme}) not found")
                elif m.group(1).lower() != want.lower():
                    errors.append(
                        f"{rel}: theme-color ({scheme}) {m.group(1)!r} != tokens.css --paper {want!r}")
            # Boot critical inline colours (page.html only: the other
            # heads' first style is the token blocks, checked above) must
            # be exactly --paper/--ink (light + night): the pre-stylesheet
            # first paint cannot use var(), so drift is silent without it.
            boot_style = re.search(r"<style>(.*?)</style>", head, re.S) if rel == "app/page.html" else None
            boot_allowed = {tokens_light.get("--paper", "").lower(),
                            tokens_night.get("--paper", "").lower(),
                            tokens_light.get("--ink", "").lower(),
                            tokens_night.get("--ink", "").lower()}
            if rel == "app/page.html" and not boot_style:
                errors.append(f"{rel}: inline boot style block not found")
            elif boot_style:
                for hexv in re.findall(r"#[0-9a-fA-F]{3,8}\b", boot_style.group(1)):
                    if hexv.lower() not in boot_allowed:
                        errors.append(
                            f"{rel}: boot style hex {hexv!r} is not --paper/--ink in tokens.css — first-paint colours drifted")
                for key, tok in (("sweepMs", "--boot-sweep-dur"), ("discMs", "--boot-disc-dur"),
                                 ("fadeMs", "--boot-fade-dur")):
                    if tok not in tokens_light:
                        continue
                    want = tokens_light[tok].removesuffix("ms")
                    got = re.search(rf"{key}:\s*(\d+)", head)
                    if not got or got.group(1) != want:
                        errors.append(
                            f"{rel}: VS_BOOT {key} {got.group(1) if got else None!r} != tokens.css {tok} {want!r}")
            swap = re.search(r'm\.content=night\?"(#[0-9a-fA-F]+)":"(#[0-9a-fA-F]+)"', head)
            if not swap:
                errors.append(f"{rel}: theme-color swap script not found")
            elif (swap.group(1).lower(), swap.group(2).lower()) != (
                    tokens_night.get("--paper", "").lower(), tokens_light.get("--paper", "").lower()):
                errors.append(
                    f"{rel}: theme-color swap {swap.groups()!r} != tokens.css --paper "
                    f"night {tokens_night.get('--paper')!r} / light {tokens_light.get('--paper')!r}")


def check_fonts(errors: list[str]) -> None:
    """Every font fonts.css names must ship, and the Noto Serif files together
    must cover the IPA the word cards use (stress ˈˌ, length ː, θ ð ʃ ʒ ŋ ɪ ʊ ə æ).
    A missing file breaks the face silently; a missing glyph renders the IPA
    with a fallback box. fontTools is optional: without it the cmap half warns
    instead of failing."""
    fonts_css = ROOT / "app" / "css" / "fonts.css"
    if not fonts_css.exists():
        errors.append("app/css/fonts.css is missing — cannot check shipped fonts")
        return
    css = fonts_css.read_text(encoding="utf-8")
    urls = sorted(set(re.findall(r"url\(\s*['\"]?(\.\./fonts/[^'\")\s]+)['\"]?\s*\)", css)))
    for url in urls:
        if not (fonts_css.parent / url).resolve().exists():
            errors.append(f"app/css/fonts.css: missing font file {url}")
    try:
        from fontTools.ttLib import TTFont
    except ImportError:
        print("  WARN     fontTools unavailable — Noto Serif cmap check skipped")
        return
    required = {0x02C8, 0x02CC, 0x02D0, 0x03B8, 0x00F0, 0x0283, 0x0292, 0x014B, 0x026A, 0x028A, 0x0259, 0x00E6}
    serif_urls: set[str] = set()
    for block in re.findall(r"@font-face\s*\{(.*?)\}", css, re.S):
        family = re.search(r"font-family\s*:\s*['\"]?([^;'\"]+)['\"]?\s*;", block)
        name = family.group(1).strip().strip("'\"").lower() if family else ""
        for url in re.findall(r"url\(\s*['\"]?([^'\")\s]+)['\"]?\s*\)", block):
            if name == "noto serif" or "noto-serif" in url.lower():
                serif_urls.add(url)
    covered: set[int] = set()
    for url in sorted(serif_urls):
        path = (fonts_css.parent / url).resolve()
        if not path.exists():
            continue
        try:
            font = TTFont(str(path))
            try:
                covered |= set(font.getBestCmap() or {})
            finally:
                font.close()
        except Exception as exc:
            errors.append(f"app/css/fonts.css: could not read {url} ({exc})")
    missing = sorted(required - covered)
    if missing:
        listing = ", ".join(f"U+{cp:04X}" for cp in missing)
        errors.append(f"app/css/fonts.css: Noto Serif cmap missing {listing}")


def check_brand(errors: list[str]) -> None:
    """The mark and wordmark are duplicated for offline-first static pages.
    Every copy must carry the canonical geometry, no retired geometry may
    survive, and every lockup must bind its face and tracking to the brand
    tokens. `docs/BRAND.md` is the contract."""
    underline = 'd="M6.4 21.6h19.2"'
    veed = 'd="M8.6 8.4 16 22.2 23.4 8.4"'
    copies = (
        "app/favicon.svg",
        "app/js/core/icons.js",
        "app/page.html",           # the splash mark + #appLoading mark
        "app/404.html",
        "app/offline.html",
        "website/about.html",      # header + footer
        "website/guide.html",
        "tools/build_guides.py",   # every generated guide/footer
    )
    for rel in copies:
        path = ROOT / rel
        if not path.exists():
            errors.append(f"{rel}: brand copy is missing — docs/BRAND.md §5")
            continue
        text = path.read_text(encoding="utf-8")
        for label, needle in (("underline", underline), ("V", veed)):
            if needle not in text:
                errors.append(
                    f"{rel}: brand mark drifted — {label} is not the canonical "
                    f"{needle} (docs/brand/mark-and-wordmark.md §1)")

    retired = ("M6 21.5h20", "M9.5 8.5 16 23l6.5-14.5")
    for base in ("app", "website", "tools"):
        for path in (ROOT / base).rglob("*"):
            if not path.is_file() or path.suffix not in {".html", ".js", ".py", ".svg", ".css"}:
                continue
            if path.resolve() == Path(__file__).resolve():
                continue  # the gate necessarily names the retired geometry
            text = path.read_text(encoding="utf-8", errors="ignore")
            for old in retired:
                if old in text:
                    rel = path.relative_to(ROOT).as_posix()
                    errors.append(
                        f"{rel}: retired logo geometry {old!r} — replace it with "
                        f"the canonical mark (docs/brand/mark-and-wordmark.md §1)")

    tokens = (ROOT / "app" / "css" / "tokens.css").read_text(encoding="utf-8")
    for token in ("--font-brand", "--logo-track"):
        if not re.search(rf"{re.escape(token)}\s*:", tokens):
            errors.append(f"app/css/tokens.css: missing {token} (docs/brand/mark-and-wordmark.md §2)")
    lockups = (
        ("app/css/shell.css", ".brand"),
        ("app/css/shell.css", ".boot-word"),
        ("website/css/site.css", ".brand"),
        ("website/css/footer.css", ".foot-brand-link"),
        ("app/css/views/print.css", ".p-brand"),
    )
    for rel, selector in lockups:
        path = ROOT / rel
        if not path.exists():
            errors.append(f"{rel}: missing the {selector} wordmark rule")
            continue
        rule = re.search(rf"{re.escape(selector)}\s*\{{([^}}]*)\}}", path.read_text(encoding="utf-8"))
        block = rule.group(1) if rule else ""
        if "var(--font-brand)" not in block:
            errors.append(f"{rel}: {selector} must use font-family: var(--font-brand)")
        if "var(--logo-track)" not in block:
            errors.append(f"{rel}: {selector} must use letter-spacing: var(--logo-track)")


def check_static_summary(errors: list[str]) -> None:
    """The static crawlable summary is for no-JS readers / HTML source only:
    the inline boot controller hides it at init, so it never shows in the
    slow-store handover (docs/splash/timing.md → Exit and handover)."""
    page = (ROOT / "app" / "page.html").read_text(encoding="utf-8")
    if '<div class="page" data-static-summary>' not in page:
        errors.append(
            "app/page.html: static summary div must carry data-static-summary "
            "(docs/splash/timing.md → Exit and handover)")
    if 'querySelector("[data-static-summary]")' not in page or "summary.hidden = true" not in page:
        errors.append(
            "app/page.html: inline boot controller must hide [data-static-summary] "
            "(docs/splash/timing.md → Exit and handover)")
    shell = (ROOT / "app" / "css" / "shell.css").read_text(encoding="utf-8")
    if not re.search(r"\[data-static-summary\]\[hidden\]\s*\{\s*display:\s*none;\s*\}", shell):
        errors.append(
            "app/css/shell.css: [data-static-summary][hidden] must be display:none "
            "(docs/splash/timing.md → Exit and handover)")


def check_traps(errors: list[str]) -> None:
    """Every usage trap must catch its own mistake and leave good English alone."""
    node = shutil.which("node")
    if not node:
        return
    run = subprocess.run([node, str(ROOT / "tools" / "tests" / "test_traps.js")], capture_output=True, text=True)
    if run.returncode:
        fails = [line.strip() for line in run.stdout.splitlines() if "FAIL" in line]
        if fails:
            errors.extend(fails)
        else:
            # A crash has no FAIL line — report it instead of passing silently.
            detail = (run.stderr or run.stdout).strip().splitlines()
            errors.append("test_traps.js crashed: " + (detail[-1] if detail else f"exit {run.returncode}"))


def check_tapwords(errors: list[str]) -> None:
    """tapWords eligibility, selection tiers and the word pop (D-019)."""
    node = shutil.which("node")
    if not node:
        return
    run = subprocess.run([node, str(ROOT / "tools" / "tests" / "test_tapwords.js")], capture_output=True, text=True)
    if run.returncode:
        fails = [line.strip() for line in run.stdout.splitlines() if "FAIL" in line]
        if fails:
            errors.extend(fails)
        else:
            detail = (run.stderr or run.stdout).strip().splitlines()
            errors.append("test_tapwords.js crashed: " + (detail[-1] if detail else f"exit {run.returncode}"))


def check_arabic_gate(errors: list[str]) -> None:
    """The Arabic-display gate itself, driven both directions on fixtures."""
    run = subprocess.run([sys.executable, str(ROOT / "tools" / "tests" / "test_arabic_gate.py")], capture_output=True, text=True)
    if run.returncode:
        fails = [line.strip() for line in run.stdout.splitlines() if "FAIL" in line]
        if fails:
            errors.extend(fails)
        else:
            detail = (run.stderr or run.stdout).strip().splitlines()
            errors.append("test_arabic_gate.py crashed: " + (detail[-1] if detail else f"exit {run.returncode}"))


def check_design_gate(errors: list[str]) -> None:
    """The design-token gate itself, driven both directions on fixtures."""
    run = subprocess.run([sys.executable, str(ROOT / "tools" / "tests" / "test_design_tokens.py")], capture_output=True, text=True)
    if run.returncode:
        fails = [line.strip() for line in run.stdout.splitlines() if "FAIL" in line]
        if fails:
            errors.extend(fails)
        else:
            detail = (run.stderr or run.stdout).strip().splitlines()
            errors.append("test_design_tokens.py crashed: " + (detail[-1] if detail else f"exit {run.returncode}"))


def check_articles_fetch(errors: list[str]) -> None:
    """Articles runtime fetchers + worker (core/articles-fetch.js, workers/articles) behave as pinned."""
    node = shutil.which("node")
    if not node:
        return
    for name in ("test_articles_fetch.js", "test_articles_worker.js"):
        run = subprocess.run([node, str(ROOT / "tools" / "tests" / name)], capture_output=True, text=True)
        if run.returncode:
            fails = [line.strip() for line in run.stdout.splitlines() if "FAIL" in line]
            if fails:
                errors.extend(fails)
            else:
                detail = (run.stderr or run.stdout).strip().splitlines()
                errors.append(name + " crashed: " + (detail[-1] if detail else f"exit {run.returncode}"))

def check_pairs(errors: list[str]) -> None:
    """The AI comparison parser reads labelled answers and leaves odd input alone."""
    node = shutil.which("node")
    if not node:
        return
    run = subprocess.run([node, str(ROOT / "tools" / "tests" / "test_pairs.js")], capture_output=True, text=True)
    if run.returncode:
        fails = [line.strip() for line in run.stdout.splitlines() if "FAIL" in line]
        if fails:
            errors.extend(fails)
        else:
            detail = (run.stderr or run.stdout).strip().splitlines()
            errors.append("test_pairs.js crashed: " + (detail[-1] if detail else f"exit {run.returncode}"))


def check_votube(errors: list[str]) -> None:
    """Votube parsing (pasted links, channel RSS, channel pages) behaves as pinned."""
    node = shutil.which("node")
    if not node:
        return
    run = subprocess.run([node, str(ROOT / "tools" / "tests" / "test_votube.js")], capture_output=True, text=True)
    if run.returncode:
        fails = [line.strip() for line in run.stdout.splitlines() if "FAIL" in line]
        if fails:
            errors.extend(fails)
        else:
            # A crash has no FAIL line — report it instead of passing silently.
            detail = (run.stderr or run.stdout).strip().splitlines()
            errors.append("test_votube.js crashed: " + (detail[-1] if detail else f"exit {run.returncode}"))


def check_worker(errors: list[str]) -> None:
    """The votube Cloudflare Worker (workers/votube) routes and validates as pinned."""
    node = shutil.which("node")
    if not node:
        return
    run = subprocess.run([node, str(ROOT / "tools" / "tests" / "test_worker.js")], capture_output=True, text=True)
    if run.returncode:
        fails = [line.strip() for line in run.stdout.splitlines() if "FAIL" in line]
        if fails:
            errors.extend(fails)
        else:
            # A crash has no FAIL line — report it instead of passing silently.
            detail = (run.stderr or run.stdout).strip().splitlines()
            errors.append("test_worker.js crashed: " + (detail[-1] if detail else f"exit {run.returncode}"))


def check_ai_prompt(errors: list[str]) -> None:
    """The AI prompt is rebuilt at send time from the learner's level and dialect."""
    node = shutil.which("node")
    if not node:
        return
    try:
        run = subprocess.run([node, str(ROOT / "tools" / "tests" / "test_ai_prompt.js")], capture_output=True, text=True, timeout=40)
    except subprocess.TimeoutExpired:
        errors.append("test_ai_prompt.js: timed out")
        return
    if run.returncode:
        fails = [line.strip() for line in run.stdout.splitlines() if "FAIL" in line]
        if fails:
            errors.extend(fails)
        else:
            detail = (run.stderr or run.stdout).strip().splitlines()
            errors.append("test_ai_prompt.js crashed: " + (detail[-1] if detail else f"exit {run.returncode}"))


def check_icons(errors: list[str]) -> None:
    """Every icon("name") used in the app exists in core/icons.js (a missing one renders as an empty gap)."""
    src = (ROOT / "app" / "js" / "core" / "icons.js").read_text(encoding="utf-8")
    known = set(re.findall(r"^\s+\"?([a-z][a-z-]*)\"?:\s*'", src, re.M))
    for f in sorted((ROOT / "app" / "js").rglob("*.js")):
        for n, line in enumerate(f.read_text(encoding="utf-8").splitlines(), 1):
            for name in re.findall(r"icon\(\s*\"([a-z][a-z-]*)\"", line):
                if name not in known:
                    errors.append(f"{f.relative_to(ROOT)}:{n}: icon “{name}” doesn't exist in core/icons.js")


def check_starters(errors: list[str]) -> None:
    """The first five words are complete for every level: no half card reaches a learner."""
    node = shutil.which("node")
    path = ROOT / "app" / "data" / "starters.js"
    if not node or not path.exists():
        return
    script = (
        "const window={};" + path.read_text(encoding="utf-8") + r"""
;const S=window.VS_STARTERS||{}, levels=['A1','A2','B1','B2','C1','C2'], bad=[], seen={};
for(const lv of levels){
  const list=S[lv];
  if(!Array.isArray(list)||list.length!==5){bad.push(lv+': expected 5 cards, got '+(list?list.length:0));continue;}
  list.forEach((w,i)=>{
    const at=lv+'['+i+'] '+(w&&w.word?w.word:'?');
    for(const k of ['word','type','level','ipa','arabic','definition','example','memory'])
      if(!w||!w[k]||!String(w[k]).trim())bad.push(at+': missing '+k);
    if(!w)return;
    if(w.level!==lv)bad.push(at+': level is '+w.level+', not '+lv);
    if(!w.definition||String(w.definition).trim().split(/\s+/).filter(Boolean).length<4||!/[.!?]$/.test(String(w.definition).trim()))bad.push(at+': definition needs 4+ words ending in . ! or ?');
    if(!w.sense||!String(w.sense).trim()||String(w.sense).trim().split(/\s+/).filter(Boolean).length>4)bad.push(at+': sense needs 1-4 words');
    if(!/[\u0600-\u06FF]/.test(w.arabic||''))bad.push(at+': arabic is not Arabic');
    if((w.example||'').split(/\s+/).filter(Boolean).length>14)bad.push(at+': example over 14 words');
    if(!w.mistake||!String(w.mistake.wrong||'').trim()||!String(w.mistake.right||'').trim())
      bad.push(at+': mistake needs wrong and right');
    if(!Array.isArray(w.goes)||!w.goes.length)bad.push(at+': no collocations');
    const key=String(w.word||'').toLowerCase();
    if(seen[key])bad.push(at+': duplicate word (also '+seen[key]+')'); else seen[key]=lv;
  });
}
for(const lv of Object.keys(S))if(!levels.includes(lv))bad.push('unexpected level '+lv);
console.log(bad.join('\n'));
"""
    )
    run = subprocess.run([node, "-e", script], capture_output=True, text=True)
    if run.returncode:
        errors.append("starters.js does not load: " + run.stderr.strip()[:200])
    errors.extend("starters.js — " + line for line in run.stdout.splitlines() if line.strip())


def check_shelves(errors: list[str]) -> None:
    """Every shelf is complete: no half card reaches a learner from the catalogue."""
    node = shutil.which("node")
    path = ROOT / "app" / "data" / "shelves.js"
    if not node or not path.exists():
        return
    script = (
        # require() by path, never inline the file: the catalogue grows
        # shelf by shelf and an inlined -e script would outgrow argv.
        "const window={};require(" + json.dumps(str(path)) + ");" + r"""
;const S=window.VS_SHELVES, levels=['A1','A2','B1','B2','C1','C2'], kinds=['level','exam','collection'], bad=[], seenId={};
if(!Array.isArray(S)){bad.push('VS_SHELVES is not an array');}
(S||[]).forEach((shelf,si)=>{
  const at='shelf['+si+'] '+(shelf&&shelf.id?shelf.id:'?');
  if(!shelf||typeof shelf!=='object'){bad.push(at+': not an object');return;}
  if(!/^[a-z0-9][a-z0-9-]*$/.test(shelf.id||''))bad.push(at+': id must be a slug');
  else if(seenId[shelf.id])bad.push(at+': duplicate shelf id (also '+seenId[shelf.id]+')'); else seenId[shelf.id]=at;
  if(!shelf.title||!String(shelf.title).trim())bad.push(at+': missing title');
  if(!kinds.includes(shelf.kind))bad.push(at+': kind must be level, exam or collection');
  if(!shelf.blurb||!String(shelf.blurb).trim())bad.push(at+': missing blurb');
  if(shelf.kind==='level'&&!levels.includes(shelf.level))bad.push(at+': level shelf needs a CEFR level');
  if(shelf.level&&!levels.includes(shelf.level))bad.push(at+': level is '+shelf.level);
  const list=shelf.words;
  if(!Array.isArray(list)||list.length<8){bad.push(at+': shelf needs 8+ complete cards, got '+(list?list.length:0));return;}
  const seen={};
  list.forEach((w,i)=>{
    const wat=at+' word['+i+'] '+(w&&w.word?w.word:'?');
    for(const k of ['word','type','sense','ipa','arabic','definition','example','memory'])
      if(!w||!w[k]||!String(w[k]).trim())bad.push(wat+': missing '+k);
    if(!w)return;
    if(shelf.kind==='level'&&w.level!==shelf.level)bad.push(wat+': level is '+w.level+', shelf is '+shelf.level);
    else if(w.level&&!levels.includes(w.level))bad.push(wat+': level is '+w.level);
    if(!w.definition||String(w.definition).trim().split(/\s+/).filter(Boolean).length<4||!/[.!?]$/.test(String(w.definition).trim()))bad.push(wat+': definition needs 4+ words ending in . ! or ?');
    if(!w.sense||!String(w.sense).trim()||String(w.sense).trim().split(/\s+/).filter(Boolean).length>4)bad.push(wat+': sense needs 1-4 words');
    if(!/[\u0600-\u06FF]/.test(w.arabic||''))bad.push(wat+': arabic is not Arabic');
    if((w.example||'').split(/\s+/).filter(Boolean).length>14)bad.push(wat+': example over 14 words');
    if(!w.mistake||!String(w.mistake.wrong||'').trim()||!String(w.mistake.right||'').trim())
      bad.push(wat+': mistake needs wrong and right');
    if(!Array.isArray(w.goes)||!w.goes.length)bad.push(wat+': no collocations');
    const key=String(w.word||'').toLowerCase()+'|'+String(w.arabic||'').trim();
    if(seen[key])bad.push(wat+': duplicate word+meaning in shelf (also '+seen[key]+')'); else seen[key]=wat;
  });
});
console.log(bad.join('\n'));
"""
    )
    run = subprocess.run([node, "-e", script], capture_output=True, text=True)
    if run.returncode:
        errors.append("shelves.js does not load: " + run.stderr.strip()[:200])
    errors.extend("shelves.js — " + line for line in run.stdout.splitlines() if line.strip())


def check_pair_suggestions(errors: list[str]) -> None:
    """Every ready-made classic comparison is complete: no half pair reaches the form."""
    node = shutil.which("node")
    path = ROOT / "app" / "data" / "pair-suggestions.js"
    if not node or not path.exists():
        return
    script = (
        "const window={};" + path.read_text(encoding="utf-8") + r"""
;const S=window.VS_PAIR_SUGGESTIONS, bad=[], seen={};
const FIELDS=['a','b','difference','aWhen','aExample','bWhen','bExample','trap','wrong','right','memory'];
if(!Array.isArray(S)||S.length!==8){bad.push('VS_PAIR_SUGGESTIONS must hold exactly 8 pairs, got '+(S&&S.length));}
(S||[]).forEach((s,i)=>{
  const at='pair['+i+'] '+(s&&s.a&&s.b?s.a+'/'+s.b:'?');
  if(!s||typeof s!=='object'){bad.push(at+': not an object');return;}
  for(const k of FIELDS)
    if(!s[k]||!String(s[k]).trim())bad.push(at+': missing '+k);
  const lower=(v)=>String(v||'').toLowerCase();
  const a=lower(s.a), b=lower(s.b);
  if(a===b)bad.push(at+': the two words are the same');
  const key=[a,b].sort().join('|');
  if(seen[key])bad.push(at+': duplicate pair (also '+seen[key]+')'); else seen[key]=at;
  if(!lower(s.aExample).includes(a))bad.push(at+': aExample does not carry the first word');
  if(!lower(s.bExample).includes(b))bad.push(at+': bExample does not carry the second word');
  if(lower(s.wrong)===lower(s.right))bad.push(at+': wrong and right are the same sentence');
  if(!lower(s.wrong).includes(a)&&!lower(s.wrong).includes(b))bad.push(at+': wrong sentence carries neither word');
  if(!lower(s.right).includes(a)&&!lower(s.right).includes(b))bad.push(at+': right sentence carries neither word');
  for(const k of ['aExample','bExample','wrong','right'])
    if(s[k]&&String(s[k]).trim().split(/\s+/).filter(Boolean).length>14)bad.push(at+': '+k+' over 14 words');
  if(s.memory&&String(s.memory).trim().split(/\s+/).filter(Boolean).length>12)bad.push(at+': memory over 12 words');
});
console.log(bad.join('\n'));
"""
    )
    run = subprocess.run([node, "-e", script], capture_output=True, text=True)
    if run.returncode:
        errors.append("pair-suggestions.js does not load: " + run.stderr.strip()[:200])
    errors.extend("pair-suggestions.js — " + line for line in run.stdout.splitlines() if line.strip())


def check_old_safari(errors: list[str]) -> None:
    """No regex lookbehind in the app's JS: Safari before 16.4 can't parse it and the whole file stops working."""
    for f in sorted((ROOT / "app" / "js").rglob("*.js")):
        for n, line in enumerate(f.read_text(encoding="utf-8").splitlines(), 1):
            if "(?<=" in line or "(?<!" in line:
                errors.append(f"{f.relative_to(ROOT)}:{n}: regex lookbehind breaks older iPhones")


def check_overrides(errors: list[str]) -> None:
    """Every hand-checked meaning (assets/data/overrides.js) is complete: no half entries reach a learner."""
    node = shutil.which("node")
    path = ROOT / "app" / "data" / "overrides.js"
    if not node or not path.exists():
        return
    script = (
        "const window={};" + path.read_text(encoding="utf-8") +
        ";const bad=[];for(const [w,o] of Object.entries(window.VS_OVERRIDES)){"
        "for(const m of (o.senses||[o])){for(const k of ['type','arabic','definition','example'])"
        "if(!m[k]||!String(m[k]).trim())bad.push(w+': missing '+k);"
        "if(!/[\\u0600-\\u06FF]/.test(m.arabic||''))bad.push(w+': arabic is not Arabic');"
        "if((m.example||'').split(/\\s+/).length>14)bad.push(w+': example over 14 words');"
        "for(const k of String(m.keys||'').split(/\\s+/).filter(Boolean)){if(k.length<2)bad.push(w+': key too short: '+k);"
        "if(/^(i|me|my|you|your|he|him|his|she|her|it|its|we|us|our|they|them|their|the|a|an|to|of|and)$/.test(k))bad.push(w+': key is a pronoun or a little word: '+k);}}}"
        "for(const [a,b] of Object.entries(window.VS_OVERRIDE_ALIASES||{}))if(!window.VS_OVERRIDES[b])bad.push('alias '+a+' points to a missing entry '+b);"
        "console.log(bad.join('\\n'));"
    )
    run = subprocess.run([node, "-e", script], capture_output=True, text=True)
    if run.returncode:
        errors.append("overrides.js does not load: " + run.stderr.strip()[:200])
    errors.extend("overrides.js — " + line for line in run.stdout.splitlines() if line.strip())


def check_storage(errors: list[str]) -> None:
    """One database, one home: no web storage anywhere in the shipped app
    except the one-time legacy bridge in core/db.js, and no IndexedDB
    outside core/db.js. A new touchpoint has to argue its way in here."""
    db_js = ROOT / "app" / "js" / "core" / "db.js"
    targets = sorted((ROOT / "app" / "js").rglob("*.js")) + [
        ROOT / "app" / "page.html",
        ROOT / "tools" / "seed_learner.js",
    ]
    for f in targets:
        if f == db_js or not f.exists():
            continue
        for n, line in enumerate(f.read_text(encoding="utf-8").splitlines(), 1):
            # The sanctioned reads outside db.js: the pre-paint hints in
            # <head> (page.html template), read-only mirror keys: theme
            # and accent. Writes stay in db.js.
            if ("volish-theme" in line or "volish-accent" in line) and "localStorage.getItem" in line:
                continue
            # The language mirror read in the page.html <head> script:
            # the pre-paint hint for <html lang/dir> (2026-12-16 opt-in
            # Arabic interface). Its own sanction, standing alone — it
            # does not ride on the theme line above: remove the theme
            # read and this line must still pass, and only here. The
            # write (mirrorLang in core/db.js) is counted below. The
            # same read-only line in app/offline.html + app/404.html
            # (2026-12-16 sweep) swaps those system pages' copy when the
            # saved UI language is Arabic — read-only, no writes.
            if f in (ROOT / "app" / "page.html", ROOT / "app" / "offline.html", ROOT / "app" / "404.html") and "volish-lang" in line and "localStorage.getItem" in line:
                continue
            # The first-run draft (views/start.js): the two unfinished
            # choices ride in sessionStorage so restoring/duplicating
            # the tab mid-flow keeps them (a fresh tab does not),
            # without writing Settings early (which would strand the
            # learner in an empty library). Session-scoped, cleared on
            # finish, and both the literal key and sessionStorage must
            # be on the line.
            if f == ROOT / "app" / "js" / "views" / "start.js" and "volish-start-draft" in line and "sessionStorage" in line:
                continue
            for token in ("localStorage.", "localStorage[", "sessionStorage.", "sessionStorage[", "indexedDB"):
                if token in line:
                    errors.append(f"{f.relative_to(ROOT)}:{n}: '{token}' — persistence lives in core/db.js (VS.db / VS.store)")
    # db.js touches storage exactly five times: the legacy bridge
    # (readLegacy + purgeLegacy = 2), the theme mirror (mirrorTheme x2,
    # the pre-paint hint the <head> script reads; its presence also
    # tells the splash that this browser has opened VOLISH before), and
    # the language mirror (mirrorLang x1, 2026-12-16: the volish-lang
    # pre-paint hint for <html lang/dir>, read by the sanctioned line
    # above). If that ever changes, change this count on purpose, in
    # the same commit.
    if db_js.exists():
        bridge = db_js.read_text(encoding="utf-8").count("localStorage.")
        if bridge != 5:
            errors.append(f"app/js/core/db.js: has {bridge} localStorage touch(es), expected 5 (legacy bridge read+purge, theme mirror x2, lang mirror x1)")


def check_store(errors: list[str]) -> None:
    """Store logic (grading, totals, wallet, merge) behaves as pinned."""
    node = shutil.which("node")
    if not node:
        return
    run = subprocess.run([node, str(ROOT / "tools" / "tests" / "test_store.js")], capture_output=True, text=True)
    if run.returncode:
        fails = [line.strip() for line in run.stdout.splitlines() if "FAIL" in line or "CRASHED" in line]
        errors.extend(fails or ["test_store.js crashed: " + ((run.stderr or run.stdout).strip().splitlines() or ["?"])[-1]])


def check_notes(errors: list[str]) -> None:
    """Paper-note sanitizer + converters (core/note-format.js) behave as pinned."""
    node = shutil.which("node")
    if not node:
        return
    try:
        run = subprocess.run([node, str(ROOT / "tools" / "tests" / "test_notes.js")], capture_output=True, text=True, timeout=40)
    except subprocess.TimeoutExpired:
        errors.append("test_notes.js: timed out")
        return
    if run.returncode:
        fails = [line.strip() for line in run.stdout.splitlines() if "FAIL" in line]
        errors.extend(fails or [f"test_notes.js crashed: {((run.stderr or run.stdout).strip().splitlines() or ['?'])[-1]}"])


def check_todo(errors: list[str]) -> None:
    """To-do list store (core/store-todo.js) behaving as pinned."""
    node = shutil.which("node")
    if not node:
        return
    try:
        run = subprocess.run([node, str(ROOT / "tools" / "tests" / "test_todo.js")], capture_output=True, text=True, timeout=40)
    except subprocess.TimeoutExpired:
        errors.append("test_todo.js: timed out")
        return
    if run.returncode:
        fails = [line.strip() for line in run.stdout.splitlines() if "FAIL" in line]
        errors.extend(fails or [f"test_todo.js crashed: {((run.stderr or run.stdout).strip().splitlines() or ['?'])[-1]}"])


def check_split(errors: list[str]) -> None:
    """Split view pane specs (views/split.js) behaving as pinned."""
    node = shutil.which("node")
    if not node:
        return
    try:
        run = subprocess.run([node, str(ROOT / "tools" / "tests" / "test_split.js")], capture_output=True, text=True, timeout=40)
    except subprocess.TimeoutExpired:
        errors.append("test_split.js: timed out")
        return
    if run.returncode:
        fails = [line.strip() for line in run.stdout.splitlines() if "FAIL" in line]
        errors.extend(fails or [f"test_split.js crashed: {((run.stderr or run.stdout).strip().splitlines() or ['?'])[-1]}"])


def check_wotd(errors: list[str]) -> None:
    """Word-of-the-day parsing, enrichment picks and the day cache behave as pinned."""
    node = shutil.which("node")
    if not node:
        return
    run = subprocess.run([node, str(ROOT / "tools" / "tests" / "test_wotd.js")], capture_output=True, text=True)
    if run.returncode:
        fails = [line.strip() for line in run.stdout.splitlines() if "FAIL" in line or "CRASHED" in line]
        errors.extend(fails or ["test_wotd.js crashed: " + ((run.stderr or run.stdout).strip().splitlines() or ["?"])[-1]])


def check_db(errors: list[str]) -> None:
    """The IndexedDB record mapping round-trips and the flush diff is exact."""
    node = shutil.which("node")
    if not node:
        return
    run = subprocess.run([node, str(ROOT / "tools" / "tests" / "test_db.js")], capture_output=True, text=True)
    if run.returncode:
        fails = [line.strip() for line in run.stdout.splitlines() if "FAIL" in line]
        if fails:
            errors.extend(fails)
        else:
            detail = (run.stderr or run.stdout).strip().splitlines()
            errors.append("test_db.js crashed: " + (detail[-1] if detail else f"exit {run.returncode}"))


def check_sessions(errors: list[str]) -> None:
    """Session snapshots, route signatures, browse state and form drafts
    (core/sessions.js) behave as pinned; a missing test file is an error,
    not a silent pass."""
    test = ROOT / "tools" / "tests" / "test_sessions.js"
    if not test.exists():
        errors.append("tools/tests/test_sessions.js is missing")
        return
    node = shutil.which("node")
    if not node:
        return
    run = subprocess.run([node, str(test)], capture_output=True, text=True)
    if run.returncode:
        fails = [line.strip() for line in run.stdout.splitlines() if "FAIL" in line]
        if fails:
            errors.extend(fails)
        else:
            detail = (run.stderr or run.stdout).strip().splitlines()
            errors.append("test_sessions.js crashed: " + (detail[-1] if detail else f"exit {run.returncode}"))


def check_boot(errors: list[str]) -> None:
    """Boot hardening: a failed normalize blocks flushing, the whole-library
    guard refuses accidental deletes, Start over still clears, and a
    surviving legacy blob merges then purges (tools/tests/test_boot.js)."""
    node = shutil.which("node")
    if not node:
        return
    run = subprocess.run([node, str(ROOT / "tools" / "tests" / "test_boot.js")], capture_output=True, text=True)
    if run.returncode:
        fails = [line.strip() for line in run.stdout.splitlines() if "FAIL" in line or "CRASHED" in line]
        errors.extend(fails or ["test_boot.js crashed: " + ((run.stderr or run.stdout).strip().splitlines() or ["?"])[-1]])


def check_celebrate(errors: list[str]) -> None:
    """Celebration detection (wins and milestones) behaves as pinned."""
    test = ROOT / "tools" / "tests" / "test_celebrate.js"
    if not test.exists():
        errors.append("tools/tests/test_celebrate.js is missing")
        return
    node = shutil.which("node")
    if not node:
        return
    run = subprocess.run([node, str(test)], capture_output=True, text=True)
    if run.returncode:
        fails = [line.strip() for line in run.stdout.splitlines() if "FAIL" in line or "CRASHED" in line]
        errors.extend(fails or ["test_celebrate.js crashed: " + ((run.stderr or run.stdout).strip().splitlines() or ["?"])[-1]])


def check_paths(errors: list[str]) -> None:
    """Guided roadmaps (catalog, date math, daily generation) as pinned."""
    test = ROOT / "tools" / "tests" / "test_paths.js"
    if not test.exists():
        errors.append("tools/tests/test_paths.js is missing")
        return
    node = shutil.which("node")
    if not node:
        return
    run = subprocess.run([node, str(test)], capture_output=True, text=True)
    if run.returncode:
        fails = [line.strip() for line in run.stdout.splitlines() if "FAIL" in line or "CRASHED" in line]
        errors.extend(fails or ["test_paths.js crashed: " + ((run.stderr or run.stdout).strip().splitlines() or ["?"])[-1]])


def check_confirm_bodies(errors: list[str]) -> None:
    """VS.confirm writes title, body and labels with textContent (core/vs.js),
    so markup in a confirm body prints as raw tags. A VS.raw(...) confirm
    body is always that bug; bodies stay plain text (names included)."""
    for path in sorted((ROOT / "app" / "js").rglob("*.js")):
        rel = path.relative_to(ROOT).as_posix()
        for n, line in enumerate(path.read_text(encoding="utf-8").splitlines(), 1):
            if re.search(r"\bbody:\s*VS\.raw\(", line):
                errors.append(
                    f"{rel}:{n}: confirm body is written with textContent — "
                    "VS.raw(...) markup would print as raw tags; pass plain text")


def check_courses(errors: list[str]) -> None:
    """Courses (catalogue, progress math, sanitizing) as pinned."""
    test = ROOT / "tools" / "tests" / "test_courses.js"
    if not test.exists():
        errors.append("tools/tests/test_courses.js is missing")
        return
    node = shutil.which("node")
    if not node:
        return
    run = subprocess.run([node, str(test)], capture_output=True, text=True)
    if run.returncode:
        fails = [line.strip() for line in run.stdout.splitlines() if "FAIL" in line]
        if fails:
            errors.extend(fails)
        else:
            detail = (run.stderr or run.stdout).strip().splitlines()
            errors.append("test_courses.js crashed: " + (detail[-1] if detail else f"exit {run.returncode}"))


def check_notify(errors: list[str]) -> None:
    """Toast/notify behaviour (queue, freeze, seam, durations) as pinned."""
    test = ROOT / "tools" / "tests" / "test_notify.js"
    if not test.exists():
        errors.append("tools/tests/test_notify.js is missing")
        return
    node = shutil.which("node")
    if not node:
        return
    run = subprocess.run([node, str(test)], capture_output=True, text=True)
    if run.returncode:
        fails = [line.strip() for line in run.stdout.splitlines() if "FAIL" in line or "CRASHED" in line]
        errors.extend(fails or ["test_notify.js crashed: " + ((run.stderr or run.stdout).strip().splitlines() or ["?"])[-1]])


def check_i18n(errors: list[str]) -> None:
    """Opt-in Arabic UI (catalogue + runtime gate) behaves as pinned."""
    test = ROOT / "tools" / "tests" / "test_ui_ar.js"
    if not test.exists():
        errors.append("tools/tests/test_ui_ar.js is missing")
        return
    node = shutil.which("node")
    if not node:
        return
    run = subprocess.run([node, str(test)], capture_output=True, text=True)
    if run.returncode:
        fails = [line.strip() for line in run.stdout.splitlines() if "FAIL" in line or "CRASHED" in line]
        if fails:
            errors.extend(fails)
        else:
            # node:assert throws (its message is the first stderr line,
            # not the stack tail) — report that, never pass silently.
            detail = [line.strip() for line in (run.stderr or run.stdout).splitlines() if line.strip()]
            hit = next((line for line in detail if "AssertionError" in line), detail[0] if detail else f"exit {run.returncode}")
            errors.append("test_ui_ar.js crashed: " + hit)


def check_js_syntax(errors: list[str]) -> None:
    """Every shipped script parses. Node is required: a missing Node is an
    error here (once), not a silent skip of every Node-gated check below."""
    node = shutil.which("node")
    if not node:
        errors.append("Node.js is required to check JavaScript syntax and run the Node tests")
        return
    files = (sorted((ROOT / "app").glob("js/**/*.js")) + sorted((ROOT / "app").glob("data/*.js"))
             + sorted((ROOT / "app").glob("vendor/*.js")))
    if (OUT / "sw.js").exists():  # the generated service worker (its template carries {{PRECACHE}})
        files.append(OUT / "sw.js")
    for js in files:
        try:
            run = subprocess.run([node, "--check", str(js)], capture_output=True, text=True, timeout=30)
        except subprocess.TimeoutExpired:
            errors.append(f"{js.relative_to(ROOT)}: syntax check timed out")
            continue
        if run.returncode:
            detail = (run.stderr or run.stdout).strip().splitlines()
            errors.append(f"{js.relative_to(ROOT)}: syntax error — {detail[0] if detail else run.returncode}")


def check_custom_properties(errors: list[str]) -> None:
    """Every var(--x) used in CSS/JS is defined in CSS or set inline by JS.
    (The --card-paper rename shipped green without this: classes were
    checked, custom-property resolution was not.)"""
    defined: set[str] = set()
    for css in sorted((ROOT / "app" / "css").glob("**/*.css")) + sorted((ROOT / "website" / "css").glob("**/*.css")):
        defined |= set(re.findall(r"(--[a-z0-9-]+)\s*:", css.read_text(encoding="utf-8")))
    used: dict[str, str] = {}
    inline: set[str] = set()
    for f in sorted((ROOT / "app").glob("js/**/*.js")) + sorted((ROOT / "app").glob("data/*.js")):
        text = f.read_text(encoding="utf-8")
        inline |= set(re.findall(r"(--[a-z0-9-]+)\s*:", text))
        inline |= set(re.findall(r"setProperty\(\s*['\"](--[a-z0-9-]+)['\"]", text))
    for f in sorted((ROOT / "app" / "css").glob("**/*.css")) + sorted((ROOT / "website" / "css").glob("**/*.css")) + sorted((ROOT / "app").glob("js/**/*.js")) + sorted((ROOT / "app").glob("data/*.js")):
        for name in re.findall(r"var\(\s*(--[a-z0-9-]+)", f.read_text(encoding="utf-8")):
            used.setdefault(name, str(f.relative_to(ROOT)))
    for name in sorted(set(used) - defined - inline):
        errors.append(f"CSS variable {name} is used in {used[name]} but never defined")


# ── Arabic-display gate. A word's Arabic meaning is shown in exactly
# four sanctioned homes only: the Library word card's "In Arabic" field
# in views/shared.js, the word/selection lookup popup in
# views/word-pop.js, the exported card image's canvas line in
# views/word-image-draw.js, and the Shelves catalogue card's gloss line
# in views/shelves.js (bundled catalogue words only; D-019 as amended
# 2026-12-22). Since 2026-12-16 the
# learner may also opt into an Arabic interface: UI chrome text then
# comes from the catalogue in app/data/ui-ar.json (a data file, excluded
# from R2 by name below) plus the six pinned bilingual splash lines in
# app/page.html. Learning content stays English in both languages. ────
# R1: a word's `.arabic` field interpolated (${…}) or assigned via
#     textContent outside the sanctioned display helpers (arabicLine() in
#     views/shared.js; popArabicLine() in views/word-pop.js;
#     shelfArabicLine() in views/shelves.js), scanned
#     over views/, core/, shell-*.js and
#     app.js. The third home — the exported card image — paints the
#     word's field on a canvas in views/word-image-draw.js; canvas text
#     is not HTML interpolation, so R1 does not apply to it.
#     Data-transport lines are not flagged because they never
#     interpolate: the Backup CSV row in views/data.js (array join) and
#     the share payload lines in views/share.js (delete out.arabic /
#     walletAdd(… w.arabic)) carry the field as data, not display.
#     User-content conditional lang attributes (VS.raw('lang="ar"…'))
#     render the learner's own text and never interpolate `.arabic`, so
#     R1 leaves them alone. Known limit: aliasing or concatenation
#     (`const a = w.arabic`) evades a line-based scan — review catches it.
# R2: no Arabic-script literal (or \u06XX escape) in the scanned code
#     surfaces (views/, core/, shell-*.js, app.js, page/404/offline
#     HTML — extended to core/ + shell-*.js by the 2026-12-16 review
#     fix), except the allowlist below, comment text (// lines and
#     /* … */ spans are stripped before scanning), and the named data
#     exclusion (ARABIC_R2_DATA_EXCLUDED: app/data/ui-ar.json IS in the
#     candidate list and is skipped only by that named set, so removing
#     the set entry makes fixture (m) fail). No whole-file exemptions
#     for code: every .js home in the scan stays scanned line by line.
# R3: no `cardFront` token anywhere under assets/js/ — Arabic-first
#     study cards are abolished.
# R4: banned docs claims in the app docs (never ../management).
# Allowlist entries are permanent-legitimate only, DESIGN_TOKEN_ALLOWLIST
# style: each entry is tied to its reason.
ARABIC_R1_ALLOWLIST = [
    # The first rendering home, created by a later task: the Library
    # card's "In Arabic" field goes through arabicLine() in
    # views/shared.js. Exempt any line that calls/defines it there.
    {"file": "app/js/views/shared.js", "needle": "arabicLine: (w)"},
    # The lookup popup's Arabic primary line (views/word-pop.js, D-019):
    # shown when the learner opens the lookup (tap a word or choose
    # Translate in the selection toolbar), English definition secondary
    # below it — never ambient, never a persisted display preference.
    {"file": "app/js/views/word-pop.js", "needle": "popArabicLine: (sense)"},
    # The Shelves catalogue card's gloss line (views/shelves.js, D-019 as
    # amended 2026-12-22): bundled catalogue words only — the fourth
    # sanctioned home. One helper line; any other .arabic render in
    # shelves.js still fails closed.
    {"file": "app/js/views/shelves.js", "needle": "shelfArabicLine: (entry)"},
    # The <input> for the arabic field itself in the AI-check rows
    # (views/import-ai.js): editing the field, not rendering a meaning.
    {"file": "app/js/views/import-ai.js", "needle": 'data-ai-k="arabic"'},
]
ARABIC_R2_ALLOWLIST = [
    # POS labels in the lookup popup (views/word-pop.js, D-019 beginner
    # aid): the single enumerated POP_POS_AR line only. The full-line
    # shape names every key in order, so any added/unlisted key or any
    # other Arabic literal in the file fails closed.
    {"file": "app/js/views/word-pop.js",
     "pattern": r'^const POP_POS_AR = \{ noun: "[^"]+", verb: "[^"]+", adjective: "[^"]+", adverb: "[^"]+", pronoun: "[^"]+", preposition: "[^"]+", conjunction: "[^"]+", interjection: "[^"]+", exclamation: "[^"]+", article: "[^"]+", determiner: "[^"]+", abbreviation: "[^"]+", idiom: "[^"]+", phrase: "[^"]+", "phrasal verb": "[^"]+" \};$'},
    # Arabic help lines in the lookup popup (views/word-pop.js, Stage-2):
    # the single enumerated frozen POP_HELP line only, same fail-closed
    # full-line shape. Home #2 now also carries short help lines when a
    # lookup cannot be completed (or no gloss exists) — nowhere else.
    {"file": "app/js/views/word-pop.js",
     "pattern": r'^const POP_HELP = Object\.freeze\(\{ autofillOff: "[^"]+", offline: "[^"]+", noWord: "[^"]+", noPhrase: "[^"]+", noGloss: "[^"]+", inBox: "[^"]+", tapOneWord: "[^"]+" \}\);$'},
    # Share-the-app invitation texts in views/shared.js (APP_SHARE_AR,
    # one per dialect, plus the email subject built from the same text):
    # the D-005 marketing surface, not the learning environment. Each
    # needle is a distinctive phrase from one legit line.
    {"file": "app/js/views/shared.js", "needle": "إذا كنت تتعلم الإنجليزية"},  # msa
    {"file": "app/js/views/shared.js", "needle": "لو بتتعلم إنجليزي"},  # eg
    {"file": "app/js/views/shared.js", "needle": "يحفظ الكلمات اللي تقابلك، ويرجّعها لك في الأيام"},  # gulf
    {"file": "app/js/views/shared.js", "needle": "إذا عم تتعلم إنجليزي"},  # lev
    {"file": "app/js/views/shared.js", "needle": "يحفظ الكلمات اللي تصادفك، ويرجّعها لك بالأيام"},  # iq
    {"file": "app/js/views/shared.js", "needle": "ليك في الأيام اللي بتنساها"},  # sd
    {"file": "app/js/views/shared.js", "needle": "إذا راك تتعلم إنجليزي"},  # mag
    {"file": "app/js/views/shared.js", "needle": 'channel === "email"'},  # email subject
    # Arabic keyboard map in views/shared.js (AR_KEYS): the Arabic letters
    # are source keys mapped to Latin keys, never displayed. Continuation
    # lines start with a quoted key; the first line carries the declaration
    # prefix, hence the optional `const AR_KEYS = { ` before the key.
    {"file": "app/js/views/shared.js",
     "pattern": r'^(?:const AR_KEYS = \{ )?"[\u0600-\u06FF]":'},
    # Schema alternateName for the brand on reading pages
    # (app/page.html): machine-readable site identity, not a
    # word meaning shown in the learning environment.
    {"file": "app/page.html", "needle": "ڤوليش"},
    # Bilingual splash copy in app/page.html (VS_BOOT, 2026-12-16): the
    # six status lines in Arabic, chosen by the pre-paint volish-lang
    # mirror before IndexedDB answers, plus the skip-link text swapped
    # by the same pair. Each needle pins the exact
    # key + string of one line, so any other Arabic in page.html —
    # another splash line, a sticker, a comment-free literal —
    # fails closed.
    {"file": "app/page.html", "needle": 'opening: "جارٍ فتح مكتبتك"'},
    {"file": "app/page.html", "needle": 'words: "جارٍ تحميل كلماتك"'},
    {"file": "app/page.html", "needle": 'plan: "جارٍ تجهيز خطة اليوم"'},
    {"file": "app/page.html", "needle": 'ready: "جاهز"'},
    {"file": "app/page.html", "needle": 'timeout: "ما زلنا نفتح مكتبتك"'},
    {"file": "app/page.html", "needle": 'failed: "تعذّر فتح مكتبتك"'},
    {"file": "app/page.html", "needle": 'skip: "انتقل إلى المحتوى"'},
    {"file": "app/page.html", "needle": 'hint: "قد يستغرق هذا لحظات إذا كان اتصالك بطيئًا."'},
    {"file": "app/page.html", "needle": 'retry: "أعد تحميل ڤوليش"'},
    # Bilingual offline/404 system pages (2026-12-16 sweep): the inline
    # volish-lang swap copy, one pin per Arabic line in each page's ar
    # object (default HTML stays English). Any other Arabic in those
    # files fails closed.
    {"file": "app/offline.html", "needle": 'title: "أنت غير متصل'},
    {"file": "app/offline.html", "needle": 'skip: "انتقل إلى المحتوى"'},
    {"file": "app/offline.html", "needle": 'brand: "ڤوليش — الرئيسية"'},
    {"file": "app/offline.html", "needle": 'heading: "أنت '},
    {"file": "app/offline.html", "needle": 'lede: "هذه الصفحة ليست محفوظة'},
    {"file": "app/offline.html", "needle": 'retry: "حاول مجددًا"'},
    {"file": "app/offline.html", "needle": 'open: "افتح VOLISH"'},
    {"file": "app/offline.html", "needle": 'guides: "الأدلة وعن التطبيق"'},
    {"file": "app/offline.html", "needle": 'guideAr: "الدليل بالعربية"'},
    {"file": "app/offline.html", "needle": 'guideEn: "الدليل بالإنجليزية"'},
    {"file": "app/offline.html", "needle": 'about: "عن ڤوليش"'},
    {"file": "app/offline.html", "needle": 'footer: "VOLISH · مجاني ومفتوح المصدر'},
    {"file": "app/404.html", "needle": 'title: "الصفحة غير موجودة'},
    {"file": "app/404.html", "needle": 'skip: "انتقل إلى المحتوى"'},
    {"file": "app/404.html", "needle": 'brand: "ڤوليش — الرئيسية"'},
    {"file": "app/404.html", "needle": 'heading: "ضاعت هذه الصفحة."'},
    {"file": "app/404.html", "needle": 'ledeBefore: "العنوان "'},
    {"file": "app/404.html", "needle": 'ledeAfter: " ليس صفحة في ڤوليش.'},
    {"file": "app/404.html", "needle": 'hint: "يبدو أنك غير متصل أيضًا.'},
    {"file": "app/404.html", "needle": 'library: "انتقل إلى مكتبتك"'},
    {"file": "app/404.html", "needle": 'retry: "حاول مجددًا"'},
    {"file": "app/404.html", "needle": 'guides: "الأدلة وعن التطبيق"'},
    {"file": "app/404.html", "needle": 'guideAr: "الدليل بالعربية"'},
    {"file": "app/404.html", "needle": 'guideEn: "الدليل بالإنجليزية"'},
    {"file": "app/404.html", "needle": 'about: "عن ڤوليش"'},
    {"file": "app/404.html", "needle": 'footer: "VOLISH · مجاني ومفتوح المصدر'},
    # views/import-ai.js parses the learner's own typed text: splitting on
    # the Arabic comma and joining an Arabic receipt back with it. Parsing
    # and echoing the learner's text, not displaying a translation.
    {"file": "app/js/views/import-ai.js", "needle": r"[\n,،;]+"},
    {"file": "app/js/views/import-ai.js", "needle": '"، "'},
    # Arabic-detection utilities in views/shared.js: script-range regexes
    # and the keyboard digraph/fold they feed. They classify the
    # learner's typing; nothing here is rendered.
    {"file": "app/js/views/shared.js", "pattern": r"^const ARABIC = "},
    {"file": "app/js/views/shared.js", "pattern": r"replace\(/لا/g"},
    {"file": "app/js/views/shared.js", "pattern": r"^const JOIN = "},
    # \u06XX escape forms of the same detection ranges in shared.js.
    {"file": "app/js/views/shared.js", "pattern": r"\\u06[0-9A-Fa-f]{2}"},
    # ── core/ + shell-*.js, scan extended by the 2026-12-16 review fix.
    # Every pre-existing Arabic-script / \u06XX line in core/ is a
    # detection, normalization, parsing or dialect-data line, pinned
    # here by its exact full line (file + needle, never whole-file).
    # shell-*.js had no Arabic-script lines at extension time, so
    # there is nothing of theirs to pin. Per-file reasons:
    # app/js/core/ai-prompt.js — Arabic field-name aliases parsed from AI answers, Arabic 'no value' phrases, Arabic script-range test (detection/parsing, never rendered).
    # app/js/core/autofill.js — Arabic script-range test, letter folds, Arabic-comma split and article stripping on learner/AI Arabic text (normalization, never rendered).
    # app/js/core/importer.js — Arabic CSV header aliases and header key folding (parsing learner files, never rendered).
    # app/js/core/learner-profile.js — Dialect catalogue rows and per-dialect sample phrases — the pre-existing dialect-data home (AI-prompt dialect anchors).
    # app/js/core/pair-parse.js — Word-character range including the Arabic block (parsing learner text).
    # app/js/core/share.js — Keep-only-real-Arabic guard regex on shared word data.
    # app/js/core/vs.js — arKey diacritic/letter folds, meaningTier Arabic particles/stems, 'no value' phrases, Arabic-comma tag split, Arabic question-mark sentence tests (normalization/detection, never rendered).
    {"file": 'app/js/core/ai-prompt.js', "needle": 'word: "word", headword: "word", arabic: "arabic", "arabic meaning": "arabic", meaning: "arabic", "المعنى": "arabic", "عربي": "arabic",'},  # :242
    {"file": 'app/js/core/ai-prompt.js', "needle": 'const AI_NONE = /^(?:—|–|-|n\\/?a|none|null|nil|nothing|لا يوجد|لا|غير متاح|<.*>)$/i;'},  # :255
    {"file": 'app/js/core/ai-prompt.js', "needle": 'const hasArabic = (s) => /[\\u0600-\\u06FF]/.test(s || "");'},  # :256
    {"file": 'app/js/core/ai-prompt.js', "needle": 'const m = /^\\s*(?:[-*•]|\\u274C|\\u2705)?\\s*\\**\\s*([A-Za-z\\u0600-\\u06FF ]{2,24}?)\\s*\\**\\s*[:：]\\s*(.+)$/.exec(line);'},  # :300
    {"file": 'app/js/core/autofill.js', "needle": 'const hasArabic = (s) => /[\u0600-ۿ]/.test(s || "");'},  # :42
    {"file": 'app/js/core/autofill.js', "needle": 'let w = String(a || "").replace(/[ً-ْـ]/g, "").replace(/[أإآ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه")'},  # :185
    {"file": 'app/js/core/autofill.js', "needle": '.trim().replace(/^ال/, "");'},  # :186
    {"file": 'app/js/core/autofill.js', "needle": 'if (w.length > 3 && /[يا]$/.test(w)) w = w.slice(0, -1);           // تحدي → تحد'},  # :187
    {"file": 'app/js/core/autofill.js', "needle": 'if (w.length > 3 && /^[يتان]/.test(w)) w = w.slice(1);              // يتلقى → تلق'},  # :188
    {"file": 'app/js/core/autofill.js', "needle": 'String(t || "").replace(/[.。]+$/, "").split(/[,،;؛]/).forEach((part) => {'},  # :273
    {"file": 'app/js/core/autofill.js', "needle": 'const p = part.trim().replace(/^(أن|ان)\\s+/, "");'},  # :274
    {"file": 'app/js/core/autofill.js', "needle": 'if (/^to\\s/i.test(term(m))) ar = ar.trim().replace(/^ل(?=[ء-ي]{3})/, "");'},  # :375
    {"file": 'app/js/core/importer.js', "needle": 'arabic: ["arabic", "ar", "translation", "arabicmeaning", "meaningar", "عربي", "المعنى", "الترجمة"],'},  # :33
    {"file": 'app/js/core/importer.js', "needle": 'antonyms: ["antonyms", "antonym", "opposites", "opposite", "oppositewords", "عكس"],'},  # :36
    {"file": 'app/js/core/importer.js', "needle": 'mistakeWrong: ["wrong", "wrongsentence", "commonmistake", "mistake", "خطأ"],'},  # :39
    {"file": 'app/js/core/importer.js', "needle": 'mistakeRight: ["right", "rightsentence", "correct", "correctsentence", "الصواب"],'},  # :40
    {"file": 'app/js/core/importer.js', "needle": 'mistakeWhy: ["why", "reason", "rule", "explanation", "السبب"],'},  # :41
    {"file": 'app/js/core/importer.js', "needle": 'const key = (s) => String(s).toLowerCase().replace(/[^a-z\u0600-ۿ]/g, "");'},  # :49
    {"file": 'app/js/core/learner-profile.js', "needle": '["msa", "clear Modern Standard Arabic (الفصحى)", "الفصحى"],'},  # :22
    {"file": 'app/js/core/learner-profile.js', "needle": '["eg", "Egyptian Arabic (العامية المصرية)", "مصر"],'},  # :23
    {"file": 'app/js/core/learner-profile.js', "needle": '["sa", "Saudi Arabic (اللهجة السعودية / النجدية والحجازية)", "السعودية"],'},  # :24
    {"file": 'app/js/core/learner-profile.js', "needle": '["ae", "Emirati Arabic (اللهجة الإماراتية)", "الإمارات"],'},  # :25
    {"file": 'app/js/core/learner-profile.js', "needle": '["kw", "Kuwaiti Arabic (اللهجة الكويتية)", "الكويت"],'},  # :26
    {"file": 'app/js/core/learner-profile.js', "needle": '["qa", "Qatari Arabic (اللهجة القطرية)", "قطر"],'},  # :27
    {"file": 'app/js/core/learner-profile.js', "needle": '["bh", "Bahraini Arabic (اللهجة البحرينية)", "البحرين"],'},  # :28
    {"file": 'app/js/core/learner-profile.js', "needle": '["om", "Omani Arabic (اللهجة العمانية)", "عُمان"],'},  # :29
    {"file": 'app/js/core/learner-profile.js', "needle": '["ye", "Yemeni Arabic (اللهجة اليمنية)", "اليمن"],'},  # :30
    {"file": 'app/js/core/learner-profile.js', "needle": '["iq", "Iraqi Arabic (اللهجة العراقية)", "العراق"],'},  # :31
    {"file": 'app/js/core/learner-profile.js', "needle": '["sy", "Syrian Arabic (اللهجة الشامية السورية)", "سوريا"],'},  # :32
    {"file": 'app/js/core/learner-profile.js', "needle": '["lb", "Lebanese Arabic (اللهجة اللبنانية)", "لبنان"],'},  # :33
    {"file": 'app/js/core/learner-profile.js', "needle": '["jo", "Jordanian Arabic (اللهجة الأردنية)", "الأردن"],'},  # :34
    {"file": 'app/js/core/learner-profile.js', "needle": '["ps", "Palestinian Arabic (اللهجة الفلسطينية)", "فلسطين"],'},  # :35
    {"file": 'app/js/core/learner-profile.js', "needle": '["sd", "Sudanese Arabic (اللهجة السودانية)", "السودان"],'},  # :36
    {"file": 'app/js/core/learner-profile.js', "needle": '["ly", "Libyan Arabic (اللهجة الليبية)", "ليبيا"],'},  # :37
    {"file": 'app/js/core/learner-profile.js', "needle": '["tn", "Tunisian Arabic (الدارجة التونسية)", "تونس"],'},  # :38
    {"file": 'app/js/core/learner-profile.js', "needle": '["dz", "Algerian Arabic (الدارجة الجزائرية)", "الجزائر"],'},  # :39
    {"file": 'app/js/core/learner-profile.js', "needle": '["ma", "Moroccan Arabic (الدارجة المغربية)", "المغرب"],'},  # :40
    {"file": 'app/js/core/learner-profile.js', "needle": '["mr", "Hassaniya Arabic of Mauritania (الحسانية)", "موريتانيا"],'},  # :41
    {"file": 'app/js/core/learner-profile.js', "needle": '["so", "the Arabic used in Somalia (simple Modern Standard Arabic)", "الصومال"],'},  # :42
    {"file": 'app/js/core/learner-profile.js', "needle": '["dj", "the Arabic used in Djibouti (simple Modern Standard Arabic)", "جيبوتي"],'},  # :43
    {"file": 'app/js/core/learner-profile.js', "needle": '["km", "the Arabic used in Comoros (simple Modern Standard Arabic)", "جزر القمر"],'},  # :44
    {"file": 'app/js/core/learner-profile.js', "needle": 'eg: { want: "عايز", now: "دلوقتي", very: "أوي", yes: "عايز أروح", no: "أريد الذهاب" },'},  # :254
    {"file": 'app/js/core/learner-profile.js', "needle": 'sa: { want: "أبغى", now: "الحين", very: "مرة", yes: "أبغى أروح", no: "أريد الذهاب" },'},  # :255
    {"file": 'app/js/core/learner-profile.js', "needle": 'ae: { want: "أبغي", now: "الحين", very: "وايد", yes: "أبغي أروح", no: "أريد الذهاب" },'},  # :256
    {"file": 'app/js/core/learner-profile.js', "needle": 'kw: { want: "أبي", now: "الحين", very: "وايد", yes: "أبي أروح", no: "أريد الذهاب" },'},  # :257
    {"file": 'app/js/core/learner-profile.js', "needle": 'qa: { want: "أبي", now: "الحين", very: "وايد", yes: "أبي أروح", no: "أريد الذهاب" },'},  # :258
    {"file": 'app/js/core/learner-profile.js', "needle": 'bh: { want: "أبي", now: "الحين", very: "وايد", yes: "أبي أروح", no: "أريد الذهاب" },'},  # :259
    {"file": 'app/js/core/learner-profile.js', "needle": 'om: { want: "أبغي", now: "الحين", very: "واجد", yes: "أبغي أروح", no: "أريد الذهاب" },'},  # :260
    {"file": 'app/js/core/learner-profile.js', "needle": 'iq: { want: "أريد", now: "هسّه", very: "كلش", yes: "أريد أروح", no: "أرغب في الذهاب" },'},  # :261
    {"file": 'app/js/core/learner-profile.js', "needle": 'sy: { want: "بدي", now: "هلّق", very: "كتير", yes: "بدي روح", no: "أريد أن أذهب" },'},  # :262
    {"file": 'app/js/core/learner-profile.js', "needle": 'lb: { want: "بدي", now: "هلأ", very: "كتير", yes: "بدي روح", no: "أريد أن أذهب" },'},  # :263
    {"file": 'app/js/core/learner-profile.js', "needle": 'jo: { want: "بدي", now: "هلأ", very: "كتير", yes: "بدي روح", no: "أريد أن أذهب" },'},  # :264
    {"file": 'app/js/core/learner-profile.js', "needle": 'ps: { want: "بدي", now: "هلأ", very: "كتير", yes: "بدي روح", no: "أريد أن أذهب" },'},  # :265
    {"file": 'app/js/core/learner-profile.js', "needle": 'sd: { want: "داير", now: "هسّي", very: "شديد", yes: "داير أمشي", no: "أريد الذهاب" },'},  # :266
    {"file": 'app/js/core/learner-profile.js', "needle": 'ma: { want: "بغيت", now: "دابا", very: "بزاف", yes: "بغيت نمشي", no: "أريد الذهاب" },'},  # :267
    {"file": 'app/js/core/learner-profile.js', "needle": 'dz: { want: "نحب", now: "دروك", very: "بزاف", yes: "نحب نروح", no: "أريد الذهاب" },'},  # :268
    {"file": 'app/js/core/learner-profile.js', "needle": 'tn: { want: "نحب", now: "توّا", very: "برشا", yes: "نحب نمشي", no: "أريد الذهاب" },'},  # :269
    {"file": 'app/js/core/learner-profile.js', "needle": 'ly: { want: "نبي", now: "توا", very: "هلبا", yes: "نبي نمشي", no: "أريد الذهاب" },'},  # :270
    {"file": 'app/js/core/pair-parse.js', "needle": '.replace(/[^\\w\\u00C0-\\u024F\\u0600-\\u06FF ]+/g, " ")'},  # :28
    {"file": 'app/js/core/share.js', "needle": 'if (w.arabic && !/[\u0600-ۿ]/.test(w.arabic)) delete w.arabic;    // only real Arabic is kept as Arabic'},  # :78
    {"file": 'app/js/core/vs.js', "needle": '.replace(/[\\u0610-\\u061A\\u064B-\\u065F\\u0670\\u06D6-\\u06ED\\u0640]/g, "")'},  # :47
    {"file": 'app/js/core/vs.js', "needle": '.replace(/[أإآٱ]/g, "ا")'},  # :48
    {"file": 'app/js/core/vs.js', "needle": '.replace(/ى/g, "ي")'},  # :49
    {"file": 'app/js/core/vs.js', "needle": '.replace(/ة/g, "ه")'},  # :50
    {"file": 'app/js/core/vs.js', "needle": '.replace(/[.,،؛;:!?؟\'"“”‘’()\\[\\]{}<>\\/\\\\|+\\-_=*&^%$#@~`]/g, " ")'},  # :51
    {"file": 'app/js/core/vs.js', "needle": '.replace(/^ال(?=\\S{3,})/, "");'},  # :55
    {"file": 'app/js/core/vs.js', "needle": 'const MT_AR_PARTICLES = new Set(("في من إلى الي على علي عن ما لا هو هي أن إن ان").split(" "));'},  # :92
    {"file": 'app/js/core/vs.js', "needle": 'if (w.startsWith("ال")) w = w.slice(2);'},  # :95
    {"file": 'app/js/core/vs.js', "needle": 'if (w.length > 3 && /^[يتان]/.test(w)) w = w.slice(1);'},  # :96
    {"file": 'app/js/core/vs.js', "needle": 'if (w.length > 3 && /[يا]$/.test(w)) w = w.slice(0, -1);'},  # :97
    {"file": 'app/js/core/vs.js', "needle": 'const NO_VALUE = /^(?:—|–|-|n\\/?a|none|null|nil|nothing|لا يوجد|لا|غير متاح|<.*>)$/i;'},  # :217
    {"file": 'app/js/core/vs.js', "needle": 'VS.parseTags = (text) => [...new Set(String(text || "").split(/[,;،#]+/).map((t) => t.trim()).filter(Boolean))].slice(0, 12);'},  # :323
    {"file": 'app/js/core/vs.js', "needle": 'if (/[?!؟]$/.test(t)) return false;'},  # :629
    {"file": 'app/js/core/vs.js', "needle": 'const first = s.match(/^[^.!?\\u061F]+[.!?\\u061F]+/);'},  # :640
    {"file": 'app/js/core/vs.js', "needle": 'const sentences = (s.match(/[.!?\\u061F]+/g) || []).length;'},  # :641
]
# The Arabic UI catalogue is a DATA file, not code: R2 scans code homes
# for display literals, and pinning ~1,200 catalogue entries one by one
# would be noise that hides real drift. So app/data/ui-ar.json is
# excluded by name here — explicitly, never by an extension-wide rule.
# The exclusion is correct only because the file is data consumed by
# core/ui-ar.js behind VS.t/msg/uiCount (gated when lang=ar): no view
# renders catalogue Arabic outside the opt-in interface language. Every
# .js home in the R2 scan stays scanned; any future data file joins
# this set only with its own written reason.
ARABIC_R2_DATA_EXCLUDED = {"app/data/ui-ar.json"}
_ARABIC_SCRIPT = re.compile("[\u0600-\u06FF]")
_ARABIC_ESCAPE = re.compile(r"\\u06[0-9A-Fa-f]{2}")
_ARABIC_FIELD = re.compile(r"\.arabic\b|\[\"arabic\"\]")
_ARABIC_DOCS_NEEDLES = (
    "Arabic only where it teaches",
    "Arabic appears where it teaches",
    "Arabic appears in meanings and traps",
    # The llms.txt form of the same banned claim ("Arabic appears in
    # meanings and explanations", 2026-12-14 fix): matched on its
    # line-start fragment, since the claim was wrapped across two lines
    # and a whole-phrase needle missed it.
    "Arabic appears in meanings",
    "Arabic meaning on every card",
    "Arabic-first explanations",
    "Arabic as fallback",
)


def _arabic_allowlisted(allowlist: list[dict], rel: str, line: str) -> bool:
    # Entries carry a literal "needle" or a "pattern" regex (matched
    # against the stripped line, so ^ anchors at the first code char).
    for a in allowlist:
        if a["file"] != rel:
            continue
        if "needle" in a and a["needle"] in line:
            return True
        if "pattern" in a and re.search(a["pattern"], line.lstrip()):
            return True
    return False


def check_arabic_display(errors: list[str]) -> None:
    """A word's Arabic meaning is displayed only in its four sanctioned
    homes (D-019): the Library card, the lookup page, the exported
    card image and the Shelves catalogue card. Arabic UI chrome (2026-12-16, opt-in) lives only in the
    catalogue data file and the six pinned splash lines; R1 stays
    fail-closed on `.arabic` interpolation outside the helpers."""
    # R1 — `.arabic` interpolated into template/HTML output.
    r1_files = (
        sorted((ROOT / "app" / "js" / "views").glob("*.js"))
        + sorted((ROOT / "app" / "js" / "core").glob("*.js"))
        + sorted((ROOT / "app" / "js").glob("shell-*.js"))
        + [ROOT / "app" / "js" / "app.js"]
    )
    for f in r1_files:
        if not f.exists():
            continue
        rel = str(f.relative_to(ROOT))
        for n, line in enumerate(f.read_text(encoding="utf-8").splitlines(), 1):
            # FACE.arabic is a font-face token (word-image canvas), not the
            # word's arabic field. \b in _ARABIC_FIELD keeps arabicKeys /
            # arabicWord (different properties) out.
            scrubbed = re.sub(r"FACE\.arabic\b", "FACE.font", line)
            if not _ARABIC_FIELD.search(scrubbed):
                continue
            # textContent assignment is rendering too, template or not.
            if ".textContent" in scrubbed and "=" in scrubbed.split(".textContent", 1)[1]:
                if not _arabic_allowlisted(ARABIC_R1_ALLOWLIST, rel, line):
                    errors.append(
                        f"{rel}:{n}: arabic-display R1 — .arabic rendered via textContent "
                        "outside the sanctioned arabicLine/popArabicLine/shelfArabicLine helpers")
                continue
            if "${" not in line:
                continue
            # Any ${…arabic…} interpolation counts, marker or not, so a
            # multi-line template cannot hide the interpolation on its
            # own line. Limit: an alias (`const a = w.arabic; ${a}`) or
            # string concatenation still evades this line-based gate —
            # review must catch what the regex cannot.
            if _arabic_allowlisted(ARABIC_R1_ALLOWLIST, rel, line):
                continue
            errors.append(
                f"{rel}:{n}: arabic-display R1 — .arabic rendered into template/HTML "
                "outside the sanctioned arabicLine/popArabicLine/shelfArabicLine helpers")
    # R2 — Arabic-script literals.
    r2_files = (
        sorted((ROOT / "app" / "js" / "views").glob("*.js"))
        + sorted((ROOT / "app" / "js" / "core").glob("*.js"))
        + sorted((ROOT / "app" / "js").glob("shell-*.js"))
        + [ROOT / "app" / "js" / "app.js",
           ROOT / "app" / "offline.html",
           ROOT / "app" / "404.html",
           ROOT / "app" / "page.html",
           # In the candidate list on purpose: skipped only by the
           # named ARABIC_R2_DATA_EXCLUDED set below, so the exclusion
           # does real, test-covered work (fixture (m) fails without it).
           ROOT / "app" / "data" / "ui-ar.json"]
    )
    for f in r2_files:
        if not f.exists():
            continue
        rel = str(f.relative_to(ROOT))
        # Named data-file exclusion (see ARABIC_R2_DATA_EXCLUDED): the
        # catalogue is data, not a code home. The guard keeps the
        # exclusion explicit even if the scan list ever grows.
        if rel in ARABIC_R2_DATA_EXCLUDED:
            continue
        in_block_comment = False
        for n, line in enumerate(f.read_text(encoding="utf-8").splitlines(), 1):
            # Comment text is not display text: skip // lines and strip
            # /* … */ spans (state carried across lines, so a block
            # comment's continuation lines are skipped too).
            work = line
            if in_block_comment:
                end = work.find("*/")
                if end == -1:
                    continue
                work, in_block_comment = work[end + 2:], False
                if not work.strip():
                    continue
            start = work.find("/*")
            # A /* inside a string/regex on this line is not a comment
            # opener: an odd quote count before it means we are mid-string.
            if start != -1 and (work[:start].count('"') % 2 or work[:start].count("'") % 2 or work[:start].count("`") % 2):
                start = -1
            if start != -1:
                close = work.find("*/", start)
                if close == -1:
                    in_block_comment, work = True, work[:start]
                else:
                    work = work[:start] + work[close + 2:]
            if work.lstrip().startswith("//"):
                continue
            if (_ARABIC_SCRIPT.search(work) or _ARABIC_ESCAPE.search(work)) and not _arabic_allowlisted(ARABIC_R2_ALLOWLIST, rel, work):
                errors.append(
                    f"{rel}:{n}: arabic-display R2 — Arabic-script literal "
                    "(allowed only in the four word-meaning homes, the pinned splash lines, "
                    "and the other allowlisted lines; UI Arabic otherwise comes from app/data/ui-ar.json)")
    # R3 — cardFront anywhere under assets/js/.
    for f in sorted((ROOT / "app" / "js").rglob("*.js")):
        rel = str(f.relative_to(ROOT))
        for n, line in enumerate(f.read_text(encoding="utf-8").splitlines(), 1):
            if "cardFront" in line:
                errors.append(
                    f"{rel}:{n}: arabic-display R3 — 'cardFront' (Arabic-first study cards are abolished)")
    # R4 — banned docs claims, app docs only.
    for rel in ("docs/PRODUCT.md", "docs/DESIGN.md", "website/features.md",
                "website/facts.md", "website/llms.txt", "README.md", "CONTRIBUTING.md",
                *(f"docs/design/{p.name}" for p in sorted((ROOT / "docs" / "design").glob("*.md")))):
        f = ROOT / rel
        if not f.exists():
            continue
        for n, line in enumerate(f.read_text(encoding="utf-8").splitlines(), 1):
            for needle in _ARABIC_DOCS_NEEDLES:
                if needle in line:
                    errors.append(
                        f"{rel}:{n}: arabic-display R4 — banned claim {needle!r}")


# ── Design-token gate (DESIGN.md system rules, made enforceable) ─────
# Warn-first ratchet (Phase 1b): the gate ran warn-only first (15 findings:
# 8 provider hexes, 7 raw z-indexes), the tree was fixed to green, and it
# lands enforcing here in the same commit. Wave 3 (2026-12-15) splits the
# gate into per-surface scopes (app-core / website / lazy — see
# check_design_tokens); lazy hex/radius stay warn-only ratchets.
DESIGN_TOKENS_WARN_ONLY = False

# Canonical breakpoint widths (tools/build.py STYLES scope only — see
# check_design_tokens). Height and container-query values are the
# documented exceptions in DESIGN.md ("Documented breakpoint exceptions").
_DESIGN_MEDIA_WIDTHS = {374, 599, 600, 1023, 1024, 1199, 1200}
_DESIGN_MEDIA_HEIGHTS = {540, 820, 821}
_DESIGN_CONTAINER_WIDTHS = {374, 420, 599, 600, 680, 680.01, 1023, 1024, 1200}
# Website surface widths: canonical plus the two documented reading-page
# widths (700px scroll-padding, 860px about hero — docs/design/design-system.md).
_DESIGN_WEBSITE_WIDTHS = _DESIGN_MEDIA_WIDTHS | {700, 860}
def _website_surface_files() -> list[str]:
    # Globbed at run time (not a fixed tuple) so a future website
    # stylesheet enters the gate automatically; resolved against the
    # current ROOT so the fixture tests' temp ROOTs work.
    return sorted(p.relative_to(ROOT).as_posix()
                  for p in (ROOT / "website/css").glob("*.css"))
# The lazy screens' stylesheets (same files as _DESIGN_LAZY_EXCLUDED below):
# z-index/breakpoints enforced, hex/radius warn-only (mock/print palettes).
_DESIGN_LAZY_SURFACE = (
    "app/css/views/print.css", "app/css/views/word-image.css",
    "app/css/views/share.css", "app/css/views/pairs.css",
)
_DESIGN_LAZY_EXCLUDED = {
    "app/css/views/print.css", "app/css/views/word-image.css",
    "app/css/views/share.css", "app/css/views/pairs.css",
}
# Explicit allowlist — each entry carries its written reason (Round 2:
# the confetti z-index wart and the .final radius are tokenised now
# (--z-rain / --r-xl), so those entries are gone). New entries need a
# reason a reviewer can falsify, per DESIGN_SYSTEM.md "how to add an
# exception".
DESIGN_TOKEN_ALLOWLIST = [
    # font-size: the about-page .mini-* mock is a miniature of the phone UI
    # at specimen scale; its sub-13px sizes are the specimen, not text.
    *[{"file": "website/css/about.css", "kind": "font-size", "value": v}
      for v in ("8.5px", "9px", "9.5px", "10px", "10.5px", "11px", "14px", "16px")],
    # font-size: iOS zoom floor on the profile search input; max() would
    # compute 17px here (text-sm), a visible change for a 1px floor.
    {"file": "app/css/profile-sheet.css", "kind": "font-size", "value": "16px"},
    # font-size: the print sheet's screen base size (print.css .print-*
    # controls at 16px before the pt sheet sizes take over on paper).
    {"file": "app/css/views/print.css", "kind": "font-size", "value": "16px"},
    # font-size: Learn's word-fit clamp is dynamic geometry (scales the
    # word to fit the card), not a type step.
    {"file": "app/css/views/learn.css", "kind": "font-size",
     "value": "clamp(1.25rem, calc((100vw - 5.5rem) * var(--word-fit, .2)), var(--text-word))"},
    # font-family: the articles reader aliases the font tokens into its
    # light/dark reader scopes (--read-face defined in articles.css).
    {"file": "app/css/views/articles.css", "kind": "font-family",
     "value": "var(--read-face)"},
    # !important outside the sanctioned media (reduced-motion, forced-
    # colors, print): warm-boot lockup must beat the boot animations in
    # the same file; the pointer-modality suppression is the keyboard-only
    # ring rule (system.css comment); the pdf-render hide runs on screen
    # during canvas capture, outside @media print by design.
    {"file": "app/css/motion.css", "kind": "important",
     "value": "animation: none !important"},
    {"file": "app/css/system.css", "kind": "important",
     "value": "outline: none !important"},
    {"file": "app/css/views/print.css", "kind": "important",
     "value": "display: none !important"},
]


# Typography role gates (D-013..D-019, 2026-12-15). Heading elements take
# heading-role sizes only; title/head classes take >= item size, except the
# diarised label-role exemptions below (label text is xs on NON-headings).
TYPE_ELEM_OK = {"lg", "xl", "2xl", "3xl", "word", "display", "title"}
TYPE_CLASS_OK = TYPE_ELEM_OK | {"md"}
TYPE_LABEL_EXEMPTIONS = {  # (file, selector needle) — label role, verified non-heading markup
    ("app/css/views/more.css", ".you-group-title"),          # <p> group label (converted)
    ("app/css/views/library.css", ".filter-group-title"),    # <p> sheet label
    ("app/css/views/library.css", ".lib-table-head"),        # <th> label row
    ("app/css/views/library.css", ".lib-menu-head"),         # menu label div
    ("app/css/views/activities.css", ".match-cols-head"),    # <p> column label
    ("app/css/views/activities.css", ".write-note-title"),   # <p> note label
    ("app/css/word-bits.css", ".mine-head"),                 # <p> label
    ("app/css/shell.css", ".nav-group-title"),               # <p> rail group label
    ("app/css/components.css", ".pd-side-title"),            # <p> practice-desk label
    ("app/css/overlays.css", ".toast-title"),                # <p> toast title (vs.js creates <p>)
    ("app/css/views/home.css", ".home-today-title"),         # <p> label (converted)
    ("app/css/views/home.css", ".home-mastery-head"),        # label row (non-heading)
    ("app/css/views/articles.css", ".reading-mini-title"),   # <span> mini label
    ("app/css/views/articles.css", ".reading-head-meta"),    # meta line under title (non-heading)
    ("app/css/views/articles.css", ".reading-contents-title"),  # <p> (converted)
    ("app/css/views/articles.css", ".reading-pref-title"),   # <p> pref label
    ("app/css/views/learn.css", ".learn-head-sub"),          # <p> sub-line
    ("app/css/views/votube.css", ".votube-mini-title"),      # mini card label
    ("website/css/footer.css", ".foot-head"),                # <p> (converted)
}
# Line-height literals survive only as documented geometry/brand type.
TYPE_LH_EXEMPTIONS = {  # (file, selector needle)
    ("app/css/forms.css", ".tap-word.is-single"),       # 24px hit-area geometry
    ("app/css/shell.css", ".brand"),                    # wordmark lockup 1.1
    ("app/css/shell.css", ".brand-name"),
    ("website/css/site.css", ".brand"),
    ("website/css/site.css", ".brand-name"),
    ("app/css/profile-sheet.css", ".flag-chip"),        # lh 0 glyph box
    ("app/css/components.css", ".icon-btn .count"),     # /18px disc geometry
}
# tabular-nums only where values align (counters/stats/timers/columns).
TYPE_TABULAR_OK = {  # (file, selector needle) — enumerated 2026-12-15 (72 sites)
    ("app/css/components.css", ".chip-n"), ("app/css/components.css", ".activity-head .count"),
    ("app/css/components.css", ".summary-stat b"), ("app/css/components.css", ".pd-row b"),
    ("app/css/components.css", ".pd-side-big"), ("app/css/components.css", ".step-n"),
    ("app/css/components.css", ".word-row-freq"), ("app/css/components.css", ".word-row-type"),
    ("app/css/components.css", ".word-row-level"), ("app/css/components.css", ".level-code"),
    ("app/css/overlays.css", ".settings-sec-hint b"),
    ("app/css/shell.css", ".boot-node em"), ("app/css/shell.css", ".nav-link .count"),
    ("app/css/shell.css", ".nav-profile-avatar"), ("app/css/shell.css", ".dock-link .count"),
    ("app/css/views/activities.css", ".match-bar"),
    ("app/css/views/articles.css", ".articles-countline"),
    ("app/css/views/articles.css", ".reading-progress-text"),
    ("app/css/views/data.css", ".data-facts dd"), ("app/css/views/data.css", ".data-picked-facts"),
    ("app/css/views/data.css", ".qr-count"),
    ("app/css/views/home.css", ".home-streak-copy b"), ("app/css/views/home.css", ".home-step-node"),
    ("app/css/views/home.css", ".home-goal-value"), ("app/css/views/home.css", ".home-week-number b"),
    ("app/css/views/home.css", ".home-mastery-head b"),
    ("app/css/views/import.css", ".text-passage-count"), ("app/css/views/import.css", ".ai-add-ready b"),
    ("app/css/views/learn.css", ".learn-count"),
    ("app/css/views/library.css", ".lib-tab-n"),
    ("app/css/views/more.css", ".you-stat-value"), ("app/css/views/more.css", ".you-row-count"),
    ("app/css/views/pairs.css", ".pairs-page .step-n"),
    # Courses (2026-12-17): percent stats, lesson numbers and lesson clocks.
    ("app/css/views/courses.css", ".courses-card-pct"), ("app/css/views/courses.css", ".courses-plan-pct"),
    ("app/css/views/courses.css", ".courses-plan-time"), ("app/css/views/courses.css", ".courses-lesson-node"),
    ("app/css/views/courses.css", ".courses-lesson-meta"), ("app/css/views/courses.css", ".courses-player-dur"),
    ("app/css/views/courses.css", ".courses-watch-progress-line"),
    # Shadowing room transcript (2026-12-22): timestamp and score columns align.
    ("app/css/views/shadow.css", ".shadow-tx-time"), ("app/css/views/shadow.css", ".shadow-tx-score"),
    ("app/css/views/paths.css", ".paths-plan-weeks b"), ("app/css/views/paths.css", ".paths-phase-node"),
    ("app/css/views/paths.css", ".paths-skill-pct"),
    ("app/css/views/practice.css", ".practice-sec-count"), ("app/css/views/practice.css", ".practice-stage-node"),
    ("app/css/views/practice.css", ".practice-count"),
    ("app/css/views/reset.css", ".reset-ledger dd"),
    ("app/css/views/share.css", ".act-n"), ("app/css/views/share.css", ".share-picked"),
    ("app/css/views/start.css", ".start-step-label"), ("app/css/views/start.css", ".start-five-num"),
    ("app/css/views/start.css", ".start-check-count"),   # level-check "Question n of 12" counter (2026-12-19)
    ("app/css/views/stats.css", ".stat-tiles dd"), ("app/css/views/stats.css", ".chart-table td + td"),
    ("app/css/views/stats.css", ".fc-bars li"), ("app/css/views/stats.css", ".wk-numbers dd"),
    ("app/css/views/today.css", ".paths-stat-value"), ("app/css/views/today.css", ".paths-week-dot"),
    ("app/css/views/today.css", ".paths-tasks-minutes"),
    ("app/css/views/votube.css", ".votube-shelf-count"), ("app/css/views/votube.css", ".votube-shelf-left"),
    ("app/css/views/votube.css", ".votube-duration"), ("app/css/views/votube.css", ".votube-timestamp"),
    ("app/css/views/votube.css", ".votube-list-count"),
    ("app/css/views/wallet.css", ".wallet-count"), ("app/css/views/wallet.css", ".wallet-bulk-count b"),
    ("app/css/views/wallet.css", ".wallet-ways li::before"), ("app/css/views/wallet.css", ".wallet-folder-n"),
    ("app/css/views/wallet.css", ".wallet-move-n"),
    ("app/css/views/word-image.css", ".studio-chip"), ("app/css/views/word-image.css", ".studio-export"),
    ("app/css/views/word-image.css", ".studio-veil-sub"),
    ("app/css/word-bits.css", ".meaning-n"), ("app/css/word-bits.css", ".ruler-mini"),
    ("app/css/word-card.css", ".word-recall-head b"), ("app/css/word-card.css", ".word-recall-score"),
    ("website/css/about.css", ".mini-top"),
    ("website/css/site.css", ".step-n"), ("website/css/site.css", ".ruler b"),
}


def _design_allowlisted(rel: str, kind: str, value: str) -> bool:
    return any(a["file"] == rel and a["kind"] == kind and a["value"] == value
               for a in DESIGN_TOKEN_ALLOWLIST)


def _strip_css_comments(text: str) -> str:
    """Blank /* … */ comments but keep newlines/offsets for line numbers."""
    def blank(m: re.Match) -> str:
        return "".join("\n" if c == "\n" else " " for c in m.group(0))
    return re.sub(r"/\*.*?\*/", blank, text, flags=re.S)


def _blank_print_blocks(text: str) -> str:
    """Blank @media print {…} blocks (offsets kept): print hexes and radii
    are the paper's, not the screen system's (DESIGN.md scope rule)."""
    out = list(text)
    for m in re.finditer(r"@media\s+print\b[^{]*\{", text):
        open_brace = m.end() - 1
        body = _css_block_body(text, open_brace)
        end = open_brace + 1 + len(body) + 1  # opening brace + body + closing brace
        for i in range(m.start(), min(end, len(out))):
            if out[i] != "\n":
                out[i] = " "
    return "".join(out)


def _design_styles_scope() -> list[str]:
    """build.py STYLES (parsed, not executed) minus tokens.css and the
    lazy view stylesheets — the core files the gate polices."""
    import ast
    src = (ROOT / "tools" / "build.py").read_text(encoding="utf-8")
    tree = ast.parse(src)
    styles: list[str] = []
    for node in tree.body:
        if isinstance(node, ast.Assign) and any(
                isinstance(t, ast.Name) and t.id == "STYLES" for t in node.targets):
            styles = [e.value for e in node.value.elts
                      if isinstance(e, ast.Constant) and isinstance(e.value, str)]
            break
    return [s for s in styles if s.rsplit("/", 1)[-1] != "tokens.css"
            and s not in _DESIGN_LAZY_EXCLUDED]


def _design_defined_tokens() -> tuple[set[str], set[str]]:
    """--r-* and --z-* names defined in tokens.css (the gate's var() proof:
    a radius/z-index var must exist there, not merely match the prefix)."""
    path = ROOT / "app" / "css" / "tokens.css"
    if not path.exists():
        return set(), set()
    text = _strip_css_comments(path.read_text(encoding="utf-8"))
    return (set(re.findall(r"(--r-[a-z0-9-]+)\s*:", text)),
            set(re.findall(r"(--z-[a-z0-9-]+)\s*:", text)))


def _design_radius_bad(value: str, defined_r: set[str]) -> str | None:
    """Why a border-radius value breaks the rules, or None if it complies:
    calc() must be calc(var(--r-*) ±1px); every var() must be a defined
    --r-* token; no other literals beyond 0/50%/inherit."""
    for cm in re.finditer(r"calc\((?:[^()]|\([^()]*\))*\)", value):
        expr = " ".join(cm.group(0).split())
        if not re.fullmatch(r"calc\(var\(--r-[a-z0-9-]+\)(?:\s*[+-]\s*1px)?\)", expr):
            return (f"border-radius calc {expr!r} in {value!r} — calc must reference "
                    f"var(--r-*) with no bare px beyond ±1px")
    for name in re.findall(r"var\(\s*(--[a-z0-9-]+)\s*\)", value):
        if not name.startswith("--r-"):
            return f"border-radius {value!r} uses {name} — radius vars must be var(--r-*)"
        if name not in defined_r:
            return f"border-radius {value!r} uses {name}, which tokens.css does not define"
    rest = re.sub(r"calc\((?:[^()]|\([^()]*\))*\)", " ", value)
    rest = re.sub(r"var\(--[a-z0-9-]+\)", " ", rest)
    for token in rest.split():
        if token not in ("0", "50%", "inherit"):
            return f"border-radius literal {token!r} in {value!r} — use var(--r-*)"
    return None


def check_design_tokens(errors: list[str], warnings: list[str] | None = None) -> None:
    """The DESIGN.md contract, enforced per surface (gate table in
    docs/design/design-system.md):

    - app-core (build.py STYLES minus tokens.css and the lazy four):
      breakpoints canonical, radius token-only, z-index token-only,
      no hex outside tokens.css, no negative letter-spacing.
    - website (site/about/guide/footer.css): the same, with the two
      documented extra widths (700px scroll-padding, 860px hero).
    - lazy (print, word-image, share, pairs): z-index, breakpoints and
      letter-spacing enforced; hex and radius are a warn-only ratchet
      (mock/print palettes — counts per file, baseline documented).

    Breakpoints read query text only (declaration bodies never match);
    radius vars must be defined --r-* tokens in tokens.css and z-index
    vars defined --z-* tokens (calc(var(--z-*) +≤2) allowed); hex is
    barred except exactly #000 inside mask-image declarations (the
    scroll-fade masks) and the allowlist above. An empty surface is an
    error: a gate that scans nothing must never pass silently.
    """
    if warnings is None:
        warnings = []
    findings: list[str] = []
    warn_counts: dict[tuple[str, str], list] = {}

    def fail(rel: str, text: str, pos: int, kind: str, detail: str) -> None:
        line = text.count("\n", 0, pos) + 1
        findings.append(f"{rel}:{line}: design-token {kind} — {detail}")

    def warn(rel: str, text: str, pos: int, kind: str) -> None:
        line = text.count("\n", 0, pos) + 1
        entry = warn_counts.setdefault((rel, kind), [0, line])
        entry[0] += 1

    defined_r, defined_z = _design_defined_tokens()
    # Token values for the exact-match gate (first :root block of tokens.css).
    _tokens_text = _strip_css_comments(
        (ROOT / "app/css/tokens.css").read_text(encoding="utf-8")) \
        if (ROOT / "app/css/tokens.css").exists() else ""
    _root_props, _ = _css_custom_properties(_first_css_block(_tokens_text, r":root\s*\{"))

    def _num_values(prefix: str, suffix: str) -> set[float]:
        out: set[float] = set()
        for name, value in _root_props.items():
            if name.startswith(prefix) and value.endswith(suffix):
                try:
                    out.add(float(value[:-len(suffix)] if suffix else value))
                except ValueError:
                    pass
        return out

    duration_token_values = set()
    for _dn in ("--fast", "--base", "--slow", "--draw"):
        _dv = _root_props.get(_dn, "")
        if _dv.endswith("ms"):
            try:
                duration_token_values.add(float(_dv[:-2]))
            except ValueError:
                pass
    lh_token_values = _num_values("--lh-", "")
    track_token_values = _num_values("--track-", "em")
    spacing_token_values = _num_values("--s-", "px")
    # Typography floor (D-018): no --text-* token below 12px at scale 1.
    for _tn, _tv in sorted(_root_props.items()):
        if not _tn.startswith("--text-"):
            continue
        _px = None
        _m = re.fullmatch(r"([\d.]+)rem", _tv) or re.fullmatch(r"clamp\(([\d.]+)rem,.*\)", _tv)
        if not _m and _tv.startswith("calc("):
            _rems = [float(x) for x in re.findall(r"([\d.]+)rem", _tv)]
            if _rems:
                _m = None
                _px = min(_rems) * 16
        if _m:
            _px = float(_m.group(1)) * 16
        elif _tv.endswith("px"):
            try:
                _px = float(_tv[:-2])
            except ValueError:
                pass
        if _px is not None and _px < 12:
            findings.append(f"app/css/tokens.css: design-token type-floor — {_tn} is {_tv} (<12px; D-018)")
    defined_text_tokens = {n for n in _root_props if n.startswith("--text-")}
    defined_font_tokens = {n for n in _root_props if n.startswith("--font-")}
    # Documented font-size patterns (Round 2): Arabic-scale mechanism,
    # iOS 16px floor, context-relative em tiers, optical ±1px, hero clamps.
    # Anything else must be var(--text-*) or an allowlist tuple.
    FONT_SIZE_PATTERNS = [re.compile(p) for p in (
        r"calc\(100% \* var\(--text-scale(?:\s*,\s*[^)]+)?\)\)",
        r"calc\((?:var\(--text-[a-z0-9-]+\)|1em|[\d.]+rem) \* var\(--arabic-scale(?:\s*,\s*[^)]+)?\)\)",
        r"calc\(var\(--text-[a-z0-9-]+\) [+-] 1px\)",
        r"calc\(var\(--text-word\) \* [\d.]+\)",
        r"-?[\d.]+em",
        r"max\(16px,\s*(?:1em|var\(--text-[a-z0-9-]+\))\)",
        r"[\d.]+pt",
        r"clamp\([\d.]+rem,\s*[\d.]+rem \+ [\d.]+vw,\s*[\d.]+rem\)",
        r"clamp\(var\(--text-[a-z0-9-]+\),\s*calc\(var\(--text-[a-z0-9-]+\) \+ [\d.]+vw\),\s*var\(--text-[a-z0-9-]+\)\)",
        r"clamp\([\d.]+rem,\s*calc\(var\(--text-[a-z0-9-]+\) \+ [\d.]+vw\),\s*[\d.]+rem\)",
    )]
    FONT_SIZE_BOOT = re.compile(r"clamp\(\d+px,\s*[\d.]+cqmin,\s*\d+px\)")
    surfaces = [
        ("app-core", _design_styles_scope(), True, _DESIGN_MEDIA_WIDTHS),
        ("website", _website_surface_files(), True, _DESIGN_WEBSITE_WIDTHS),
        ("lazy", list(_DESIGN_LAZY_SURFACE), False, _DESIGN_MEDIA_WIDTHS),
    ]
    for label, files, _strict, _widths in surfaces:
        if not files:
            findings.append(
                f"tools/check.py: design-token scope — the {label} surface "
                "resolved empty; the gate would be a no-op")
    _heading_class_sizes: list[tuple[str, str, str, int]] = []  # (class, css file, size value, line)
    for _label, files, strict, widths in surfaces:
        for rel in files:
            path = ROOT / rel
            if not path.exists():
                findings.append(f"{rel}: missing — design-token gate cannot run on this file")
                continue
            text = _blank_print_blocks(_strip_css_comments(path.read_text(encoding="utf-8")))
            # Breakpoints: query text before "{" only.
            for m in re.finditer(r"@(media|container)\b([^{]*)\{", text):
                kind, query = m.group(1), m.group(2)
                for dim in re.finditer(r"(min|max)-(width|height)\s*:\s*(\d+(?:\.\d+)?)px", query):
                    edge, axis, width = dim.group(1), dim.group(2), float(dim.group(3))
                    if kind == "container":
                        allowed, what = _DESIGN_CONTAINER_WIDTHS, "container-query width"
                    elif axis == "height":
                        allowed, what = _DESIGN_MEDIA_HEIGHTS, "height query"
                    else:
                        allowed, what = widths, "breakpoint width"
                    if width not in allowed:
                        fail(rel, text, m.start(), "breakpoint",
                             f"{what} {edge}-{axis}: {width}px is not canonical "
                             f"(allowed {sorted(allowed)}; DESIGN.md breakpoints)")
            # Radius: token forms only (lazy: warn-only ratchet).
            for m in re.finditer(r"border-radius\s*:\s*([^;{}]+);", text):
                value = m.group(1).strip()
                if _design_allowlisted(rel, "radius", value):
                    continue
                bad = _design_radius_bad(value, defined_r)
                if bad is not None:
                    if strict:
                        fail(rel, text, m.start(), "radius", bad)
                    else:
                        warn(rel, text, m.start(), "radius")
            # z-index: defined tokens only (plus the confetti allowlist).
            for m in re.finditer(r"z-index\s*:\s*([^;{}]+);", text):
                value = " ".join(m.group(1).split())
                if _design_allowlisted(rel, "z-index", value):
                    continue
                vm = re.fullmatch(r"var\((--[a-z0-9-]+)\)", value)
                if vm and vm.group(1).startswith("--z-") and vm.group(1) in defined_z:
                    continue
                cm = re.fullmatch(r"calc\(var\((--[a-z0-9-]+)\)\s*\+\s*(\d+)\)", value)
                if cm and cm.group(1).startswith("--z-") and cm.group(1) in defined_z \
                        and int(cm.group(2)) <= 2:
                    continue
                used = vm.group(1) if vm else (cm.group(1) if cm else None)
                if used is not None and used.startswith("--z-") and used not in defined_z:
                    detail = f"z-index {value!r} uses {used}, which tokens.css does not define"
                elif used is not None and not used.startswith("--z-"):
                    detail = f"z-index {value!r} uses {used} — z-index vars must be var(--z-*)"
                else:
                    detail = f"z-index {value!r} — use var(--z-*) or calc(var(--z-*)+≤2)"
                fail(rel, text, m.start(), "z-index", detail)
            # Hex: none outside tokens.css except exactly #000 inside
            # mask-image/-webkit-mask-image declarations (lazy: warn-only).
            mask_spans = [(m.start(), m.end()) for m in
                          re.finditer(r"(?:-webkit-)?mask-image\s*:[^;{}]+;", text)]
            for m in re.finditer(r"(?<![\w-])#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{4}|[0-9a-fA-F]{3})(?![\w-])", text):
                if m.group(0) == "#000" and any(start <= m.start() < end for start, end in mask_spans):
                    continue
                if _design_allowlisted(rel, "hex", m.group(0)):
                    continue
                if strict:
                    fail(rel, text, m.start(), "hex",
                         f"hex {m.group(0)} — colours live in tokens.css (provider brands: --provider-*)")
                else:
                    warn(rel, text, m.start(), "hex")
            # ID selectors for styling: banned (2026-12-15 Round 2). Scans
            # selector preludes only (text since the last { } ;), strings
            # blanked, on the comment-stripped but NOT print-blanked text —
            # hex colours and url(#…) live in bodies, never preludes, so
            # they cannot false-positive; @media print gets no blind spot.
            raw_text = _strip_css_comments(path.read_text(encoding="utf-8"))
            seg_start = 0
            for pos, ch in enumerate(raw_text):
                if ch not in "{};":
                    continue
                if ch == "{":
                    prelude = raw_text[seg_start:pos]
                    if not prelude.lstrip().startswith("@"):
                        blanked = re.sub(r'"[^"\n]*"|\'[^\'\n]*\'',
                                         lambda m: " " * len(m.group(0)), prelude)
                        for m in re.finditer(r"(?<![\w-])#(-?[A-Za-z_][\w-]*)", blanked):
                            fail(rel, raw_text, seg_start + m.start(), "id-selector",
                                 f"ID selector #{m.group(1)} — style with classes or data-* hooks")
                seg_start = pos + 1
            # Letter-spacing: never negative (DESIGN.md Type).
            for m in re.finditer(r"letter-spacing\s*:\s*-\s*[\d.]", text):
                fail(rel, text, m.start(), "letter-spacing",
                     "negative letter-spacing — DESIGN.md forbids it on learner-facing text")
            # Exact-match literals (2026-12-15 unification): a raw value that
            # equals a token exactly must use the token, or the scale drifts
            # silently. Enforced surfaces and (since the fix loop) the lazy
            # four; off-scale values, hairlines (1px/3px), calc() interiors
            # and negatives stay literal. @media print blocks are blanked
            # above, so paper rules are exempt by construction.
            if strict or _label == "lazy":
                for m in re.finditer(r"line-height\s*:\s*([^;{}]+);", text):
                    value = m.group(1).strip()
                    try:
                        if float(value) in lh_token_values:
                            fail(rel, text, m.start(), "line-height",
                                 f"line-height {value!r} equals a --lh-* token — use var(--lh-*)")
                    except ValueError:
                        pass
                for m in re.finditer(r"letter-spacing\s*:\s*([^;{}]+);", text):
                    value = m.group(1).strip()
                    if value.endswith("em"):
                        try:
                            if float(value[:-2]) in track_token_values:
                                fail(rel, text, m.start(), "letter-spacing",
                                     f"letter-spacing {value!r} equals a --track-* token — use var(--track-*)")
                        except ValueError:
                            pass
                for m in re.finditer(
                        r"(?<![a-z-])(?:margin|padding|gap|row-gap|column-gap|top|right|bottom|left|inset)[a-z-]*\s*:\s*([^;{}]+);",
                        text):
                    value = re.sub(r"calc\((?:[^()]|\([^()]*\))*\)", " ", m.group(1))
                    for pm in re.finditer(r"(?<![\d.-])(\d+(?:\.\d+)?)px", value):
                        if float(pm.group(1)) in spacing_token_values:
                            fail(rel, text, m.start(), "spacing",
                                 f"spacing {pm.group(0)!r} in {m.group(0).strip()[:60]!r} equals a --s-* token — use var(--s-*)")
                            break
            # Round 2 gates (2026-12-15): font-size, font-family and
            # box-shadow must map to tokens; raw durations/easings equal
            # to motion tokens (or raw easings) fail outside boot scope;
            # !important only inside reduced-motion / forced-colors /
            # print, or an allowlist tuple with a written reason.
            for m in re.finditer(r"font-size\s*:\s*([^;{}]+);", text):
                value = " ".join(m.group(1).split()).removesuffix("!important").strip()
                if _design_allowlisted(rel, "font-size", value):
                    continue
                vm = re.fullmatch(r"var\((--text-[a-z0-9-]+)\)", value)
                if vm:
                    if vm.group(1) not in defined_text_tokens:
                        fail(rel, text, m.start(), "font-size",
                             f"font-size uses {vm.group(1)}, which tokens.css does not define")
                    continue
                if value in ("inherit", "var(--read-size)"):
                    continue
                if rel.endswith("app/css/shell.css") and FONT_SIZE_BOOT.fullmatch(value):
                    continue
                if any(p.fullmatch(value) for p in FONT_SIZE_PATTERNS):
                    continue
                fail(rel, text, m.start(), "font-size",
                     f"font-size {value!r} is not a --text-* token or a documented pattern — map it to the type scale")
            for m in re.finditer(r"font-family\s*:\s*([^;{}]+);", text):
                if rel.endswith("fonts.css"):
                    continue  # @font-face declarations ARE the definitions (token source companion)
                value = " ".join(m.group(1).split()).removesuffix("!important").strip()
                if _design_allowlisted(rel, "font-family", value) or value == "inherit":
                    continue
                vm = re.fullmatch(r"var\((--font-[a-z0-9-]+)\)", value)
                if vm and vm.group(1) in defined_font_tokens:
                    continue
                fail(rel, text, m.start(), "font-family",
                     f"font-family {value!r} is not a --font-* token — type stacks live in tokens.css")
            # Typography roles (D-013..D-019): selector-aware scan.
            for rm in re.finditer(r"([^{}]+)\{([^{}]*)\}", text):
                sel = " ".join(rm.group(1).split())
                if sel.startswith("@") or not sel:
                    continue
                decls = {}
                for dm in re.finditer(r"([a-z-]+)\s*:\s*([^;{}]+);", rm.group(2)):
                    decls[dm.group(1)] = " ".join(dm.group(2).split()).removesuffix("!important").strip()
                rpos = rm.start()
                _lasts = [re.split(r"[\s>+~]+", _s.strip())[-1] for _s in sel.split(",")]
                _last_join = " ".join(_lasts)
                def _needle(_n, _hay):
                    # Exemption needles match at a segment's END (the styled
                    # element), never as an ancestor or class-name prefix.
                    return any(re.search(re.escape(_n) + r"(?![\w-])\s*$", _s.strip())
                               for _s in _hay.split(","))
                _fshort = decls.get("font", "")
                _short_toks = re.findall(r"var\((--text-[a-z0-9-]+)\)", _fshort)
                _fsizes = []
                if decls.get("font-size"):
                    _fsizes.append(decls["font-size"])
                elif _short_toks:
                    _fsizes.append(" ".join(_short_toks))
                for _last in _lasts:
                    for _cls in re.findall(r"\.([a-zA-Z][a-zA-Z0-9_-]*)", _last):
                        for _sv in _fsizes:
                            _heading_class_sizes.append((_cls, rel, _sv, text.count("\n", 0, rpos) + 1))
                if "font-feature-settings" in decls:
                    fail(rel, text, rpos, "font-features",
                         "font-feature-settings — raw font features are banned; "
                         "use font-variant-* properties (the zero glyph is the font's, D-013)")
                _fvn = decls.get("font-variant-numeric") or decls.get("font-variant", "")
                if _fvn:
                    if "tabular-nums" in _fvn:
                        if not any(rel == _f and _needle(_n, sel) for _f, _n in TYPE_TABULAR_OK):
                            fail(rel, text, rpos, "numeric",
                                 f"tabular-nums on {sel[:50]!r} — only counters/stats/timers/aligning columns "
                                 "may use it (D-017); classify the site in TYPE_TABULAR_OK with a reason")
                    elif _fvn != "normal":
                        fail(rel, text, rpos, "numeric",
                             f"font-variant-numeric {_fvn!r} — only tabular-nums (aligned) or normal")
                _lh_ex = any(rel == _f and _needle(_n, sel) for _f, _n in TYPE_LH_EXEMPTIONS)
                _lh = decls.get("line-height", "")
                _lh_lit = re.fullmatch(r"\d+(?:\.\d+)?(?:px)?", _lh)
                if not _lh_lit:
                    _cm = re.fullmatch(r"calc\((\d+(?:\.\d+)?)(?:\s*([*\/])\s*(\d+(?:\.\d+)?))?\)", _lh)
                    if _cm:
                        _lh_val = float(_cm.group(1))
                        if _cm.group(2) == "*":
                            _lh_val *= float(_cm.group(3))
                        elif _cm.group(2) == "/":
                            _lh_val /= float(_cm.group(3))
                        _lh_lit = True
                if _lh_lit and not _lh_ex:
                    fail(rel, text, rpos, "line-height",
                         f"line-height {_lh!r} on {sel[:50]!r} — line-heights fold into roles via var(--lh-*) (D-017)")
                _sm = re.search(r"/(\d+(?:\.\d+)?(?:px)?)\s+(?:var\(--font|['\"])", _fshort)
                if _sm and not _lh_ex:
                    fail(rel, text, rpos, "line-height",
                         f"font shorthand /{_sm.group(1)} on {sel[:50]!r} — split into longhands with var(--lh-*) (D-017)")
                if (re.search(r"\[lang\s*[\^$*~|]?=\s*\"?ar\b", sel) or ":dir(rtl)" in sel) and "letter-spacing" in decls:
                    if decls["letter-spacing"] not in ("0", "normal"):
                        fail(rel, text, rpos, "letter-spacing",
                             f"Arabic rule {sel[:50]!r} tracks text — Arabic letter-spacing is always 0 (joining)")
                if _fsizes and rel.endswith("app/css/views/print.css"):
                    for _fs in _fsizes:
                        _em = re.fullmatch(r"([\d.]+)em", _fs)
                        _pt = re.fullmatch(r"([\d.]+)pt", _fs)
                        if (_em and float(_em.group(1)) < 0.9) or (_pt and float(_pt.group(1)) < 9):
                            fail(rel, text, rpos, "type-floor",
                                 f"print font-size {_fs!r} on {sel[:50]!r} — below the 9pt (12px) paper floor (D-018)")
                if _fsizes and not rel.endswith("app/css/views/print.css"):
                    for _seg, _last in zip(sel.split(","), _lasts):
                        _is_elem = re.search(r"(?<![\w-])h[1-6](?=[^\w-]|$|:)", _last)
                        _is_class = re.search(r"\.(?:[a-z0-9_-]*?(?:title|head)[a-z0-9_-]*)", _last, re.I)
                        if not (_is_elem or _is_class):
                            continue
                        _okset = TYPE_ELEM_OK if _is_elem else TYPE_CLASS_OK
                        _failed = False
                        for _fs in _fsizes:
                            _toks = re.findall(r"var\((--text-[a-z0-9-]+)\)", _fs)
                            _calc_ok = ("arabic-scale" in _fs or _fs.startswith("calc(var(--text-word)"))
                            if _toks and all(_t.removeprefix("--text-") in _okset for _t in _toks) and ("calc(" not in _fs or _calc_ok):
                                continue
                            if _design_allowlisted(rel, "font-size", _fs):
                                continue
                            if not _is_elem and any(rel == _f and _needle(_n, sel) for _f, _n in TYPE_LABEL_EXEMPTIONS):
                                continue
                            fail(rel, text, rpos, "type-role",
                                 f"{_seg.strip()[:60]!r} font-size {_fs!r} is not its role's size — "
                                 "heading elements take >= --text-lg, title classes >= --text-md; "
                                 "label-size text belongs on non-heading label elements (D-014/D-016)")
                            _failed = True
                            break
                        if _failed:
                            break
            for m in re.finditer(r"box-shadow\s*:\s*([^;{}]+);", text):
                value = " ".join(m.group(1).split()).removesuffix("!important").strip()
                if value == "none" or _design_allowlisted(rel, "box-shadow", value):
                    continue
                if re.fullmatch(r"var\(--(?:shadow|ring)-[a-z0-9-]+\)", value):
                    continue
                # Round 3 G1: a comma list whose every layer is itself a
                # --shadow/--ring token is tokenised (notes.css false positive).
                layers = [lay.strip() for lay in value.split(",")]
                if layers and all(re.fullmatch(r"var\(--(?:shadow|ring)-[a-z0-9-]+\)", lay)
                                   for lay in layers):
                    continue
                if "var(" not in value:
                    if strict:
                        fail(rel, text, m.start(), "box-shadow",
                             f"pure-literal box-shadow {value[:50]!r} — shadows live in tokens.css")
                    else:
                        warn(rel, text, m.start(), "box-shadow-pure")
                else:
                    warn(rel, text, m.start(), "box-shadow")
            # Motion + !important stack pass (unblanked text: print rules
            # are visible here and sanctioned by their @media prelude).
            stack: list[str] = []
            seg_start = 0
            for pos, ch in enumerate(raw_text):
                if ch not in "{};":
                    continue
                if ch == "{":
                    stack.append(raw_text[seg_start:pos].strip())
                    seg_start = pos + 1
                    continue
                if ch == "}":
                    if stack:
                        stack.pop()
                    seg_start = pos + 1
                    continue
                seg = raw_text[seg_start:pos]
                decl_pos = seg_start
                seg_start = pos + 1
                if not stack:
                    continue
                dm = re.match(r"\s*([a-z-]+)\s*:\s*(.*)$", seg, re.S)
                if not dm:
                    continue
                prop = dm.group(1)
                val = " ".join(dm.group(2).split())
                preludes = " ".join(stack)
                is_boot = "boot" in preludes
                is_reduced = "prefers-reduced-motion" in preludes
                is_print = bool(re.search(r"@media[^{]*\bprint\b", preludes))
                if "!important" in seg:
                    sanctioned = (is_reduced or "forced-colors" in preludes or is_print
                                  or _design_allowlisted(rel, "important", seg.strip()))
                    if not sanctioned:
                        fail(rel, raw_text, decl_pos, "important",
                             f"{seg.strip()[:60]!r} — !important is sanctioned only under reduced-motion, forced-colors or print (or an allowlist tuple with a reason)")
                if prop not in ("transition", "transition-duration", "transition-delay",
                                "animation", "animation-duration", "animation-delay",
                                "animation-timing-function", "transition-timing-function"):
                    continue
                if is_boot or is_reduced or is_print:
                    continue
                # Round 3 G3: blank calc()/var() repeatedly so nested
                # calc(min(var(--i, 0), 7) * 40ms) staggers do not leak their
                # step as a raw duration (was inconsistent with flat calcs).
                blanked = val
                for _pass in range(6):
                    nxt = re.sub(r"var\([^)]*\)", " ",
                                 re.sub(r"calc\((?:[^()]|\([^()]*\))*\)", " ", blanked))
                    if nxt == blanked:
                        break
                    blanked = nxt
                # Round 3 G2: leading-dot durations (.32s) parse as seconds.
                raw_durs = [(float(n) * (1000 if u == "s" else 1), n + u)
                            for n, u in re.findall(r"(\d+(?:\.\d+)?|\.\d+)(ms|s)\b", blanked)]
                for ms, tok in raw_durs:
                    if ms in duration_token_values:
                        fail(rel, raw_text, decl_pos, "duration",
                             f"raw duration {tok!r} equals a motion token — use var(--fast/--base/--slow/--draw)")
                if re.search(r"cubic-bezier\(|\b(linear|ease-in-out|ease-in|ease-out|ease|step-start|step-end)\b", blanked):
                    fail(rel, raw_text, decl_pos, "easing",
                         f"raw easing in {seg.strip()[:60]!r} — use the --ease* tokens")
                elif raw_durs:
                    warn(rel, raw_text, decl_pos, "duration")
    # B2 join: a heading element carrying a class sized below its role
    # evades the selector scan (the class, not the element, sets the size).
    # Join template heading classes to their CSS font-sizes.
    _size_by_class: dict[str, list[tuple[str, str, int]]] = {}
    for _cls, _crel, _cval, _cline in _heading_class_sizes:
        _size_by_class.setdefault(_cls, []).append((_crel, _cval, _cline))
    _tmpl_roots = [ROOT / "app" / "js", ROOT / "app" / "page.html", ROOT / "app" / "404.html",
                   ROOT / "app" / "offline.html", ROOT / "website", ROOT / "tools" / "build_guides.py"]
    for _root in _tmpl_roots:
        _paths = [_root] if _root.is_file() else sorted([p for p in _root.rglob("*") if p.is_file() and p.suffix in (".js", ".html")]) if _root.exists() else []
        for _tp in _paths:
            if "vendor" in _tp.parts:
                continue
            _tt = _tp.read_text(encoding="utf-8", errors="ignore")
            for _hm in re.finditer(r"<h([1-6])\b[^>]*?\bclass=(?:\"([^\"]+)\"|'([^']+)')", _tt):
                _cls_attr = _hm.group(2) or _hm.group(3) or ""
                _tline = _tt.count("\n", 0, _hm.start()) + 1
                _trel = str(_tp.relative_to(ROOT)) if _tp.is_relative_to(ROOT) else str(_tp)
                for _cls in _cls_attr.split():
                    if _cls in ("reading-h2", "reading-h3"):
                        continue  # reader sizes are user settings (em of --read-size); F3 clamps their levels
                    for _crel, _cval, _cline in _size_by_class.get(_cls, []):
                        if _design_allowlisted(_crel, "font-size", _cval):
                            continue
                        _toks = re.findall(r"var\((--text-[a-z0-9-]+)\)", _cval)
                        _calc_ok = ("arabic-scale" in _cval or _cval.startswith("calc(var(--text-word)"))
                        if _toks and all(_t.removeprefix("--text-") in TYPE_ELEM_OK for _t in _toks) and ("calc(" not in _cval or _calc_ok):
                            continue
                        findings.append(
                            f"{_trel}:{_tline}: design-token type-role — heading class .{_cls} sets "
                            f"font-size {_cval!r} in {_crel}:{_cline}, below heading-role sizes "
                            "(a class must not shrink the heading it dresses; D-014)")
    for (rel, kind), (count, first_line) in sorted(warn_counts.items()):
        warnings.append(
            f"{rel}:{first_line}: design-token {kind} (warn-only ratchet) — "
            f"{count} literal(s) outside tokens.css; baseline in "
            "docs/design/design-system.md gate table")
    if DESIGN_TOKENS_WARN_ONLY:
        warnings.extend(findings)
    else:
        errors.extend(findings)


def check_unused_tokens(errors: list[str]) -> None:
    """Every token defined in tokens.css must be consumed outside it
    (Round 2): a token nothing uses is deleted, not kept. References are
    var(--name) in app/website CSS+HTML+JS (vendor excluded); a JS string
    mention of the exact name also counts (getPropertyValue reads)."""
    tokens_path = ROOT / "app" / "css" / "tokens.css"
    if not tokens_path.exists():
        errors.append("app/css/tokens.css: missing — unused-token gate cannot run")
        return
    tokens_text = _strip_css_comments(tokens_path.read_text(encoding="utf-8"))
    defined = list(dict.fromkeys(re.findall(r"(--[a-z0-9-]+)\s*:", tokens_text)))
    corpus_parts = []
    for base in ("app", "website"):
        for path in sorted((ROOT / base).rglob("*")):
            if path.is_file() and path.suffix in (".css", ".html", ".js") \
                    and "vendor" not in path.parts and path != tokens_path:
                corpus_parts.append(path.read_text(encoding="utf-8", errors="ignore"))
    corpus = "\n".join(corpus_parts)
    direct_used = {name for name in defined
                   if re.search(r"var\(\s*" + re.escape(name) + r"\b", corpus)
                   or f"'{name}'" in corpus or f'"{name}"' in corpus}
    # Round 3: usage propagates through token chains (--shadow-nav-current
    # references --nav-card-edge inside tokens.css; the referenced token is
    # consumed whenever its referrer is).
    refs_of: dict[str, set[str]] = {}
    for def_name, def_value in re.findall(r"(--[a-z0-9-]+)\s*:\s*([^;]+);", tokens_text):
        refs_of.setdefault(def_name, set()).update(
            re.findall(r"var\(\s*(--[a-z0-9-]+)\b", def_value))
    used = set(direct_used)
    frontier = list(direct_used)
    while frontier:
        nxt = []
        for tok in frontier:
            for ref in refs_of.get(tok, ()):
                if ref not in used:
                    used.add(ref); nxt.append(ref)
        frontier = nxt
    for name in defined:
        if name not in used:
            errors.append(
                f"app/css/tokens.css: token {name} is defined but never used outside tokens.css — delete it or use it")


def check_cascade_order(errors: list[str]) -> None:
    """Round 3 cascade gate: a responsive @media/@container rule must not
    load before a base rule for the same selector with a different value
    for the same property — the later base would silently win at every
    width (the quiz-options phone bug: components.css ≤599px rules lost to
    activities.css's later 2-column base). Print/forced-colors/reduced-motion
    blocks are exempt (system.css floors load last by design). Documented
    proven-safe overlaps live in CASCADE_ALLOWLIST with reasons."""
    cascade_allowlist = {
        # system.css tap floor (44px) intentionally caps these shell rows;
        # dock bar is height-fixed and links stretch, rail profile content
        # is ≥52px tall at desktop — captures identical (Round 3 sweep).
        (".dock-link", "min-height"): "system tap floor wins; dock bar is height-fixed",
        (".nav-profile", "min-height"): "system tap floor wins; content height governs at desktop",
        (".nav-rail", "z-index"): "system base z-bar wins; rail/dock never co-exist ≥1024px",
        # motion.css transition list is a superset for background-color;
        # its transform transition is inert on phone dock icons.
        (".dock-ico", "transition"): "motion base transition superset wins; harmless",
        # word-card.css:337 text-variant base intentionally supersedes the
        # 311/316 square sizing; word captures identical to pre-Round-2.
        (".word-hear", "width"): "text-variant base intentionally supersedes square sizing",
        (".word-hear", "height"): "text-variant base intentionally supersedes square sizing",
    }
    tokens_path = ROOT / "app" / "css" / "tokens.css"
    root_props: dict[str, str] = {}
    if tokens_path.exists():
        toks = _strip_css_comments(tokens_path.read_text(encoding="utf-8"))
        root_props, _ = _css_custom_properties(_first_css_block(toks, r":root\s*\{"))

    def resolve_value(v: str, depth: int = 0) -> str:
        v = re.sub(r"\s+", " ", v.strip()).lower()
        if depth > 5:
            return v
        m = re.fullmatch(r"var\((--[a-z0-9-]+)\)", v)
        if m and m.group(1) in root_props:
            return resolve_value(root_props[m.group(1)], depth + 1)
        return v

    def split_selectors(prelude: str) -> list[str]:
        parts, depth, cur = [], 0, ""
        for ch in prelude:
            if ch in "([":
                depth += 1
            elif ch in ")]":
                depth -= 1
            if ch == "," and depth == 0:
                parts.append(cur.strip()); cur = ""
            else:
                cur += ch
        if cur.strip():
            parts.append(cur.strip())
        return [re.sub(r"\s+", " ", p).strip() for p in parts if p.strip()]

    exempt_media = ("print", "forced-colors", "prefers-reduced-motion")
    occ: dict[str, list] = {}
    order = 0
    files = _design_styles_scope() + list(_DESIGN_LAZY_SURFACE)
    for rel in files:
        path = ROOT / rel
        if not path.exists():
            continue
        text = _blank_print_blocks(_strip_css_comments(path.read_text(encoding="utf-8")))
        stack: list[str] = []
        seg_start = 0
        for pos, ch in enumerate(text):
            if ch == "{":
                prelude = text[seg_start:pos].strip()
                stack.append(prelude)
                seg_start = pos + 1
                if not prelude or prelude.startswith("@"):
                    continue
                ancestors = stack[:-1]
                if any(a.startswith("@keyframes") or a.startswith("@-webkit-keyframes") for a in ancestors):
                    continue
                medias = [a for a in ancestors if a.startswith(("@media", "@supports", "@container"))]
                if medias and all(any(x in a for x in exempt_media) for a in medias):
                    continue
                depth_b, j = 1, pos + 1
                while j < len(text) and depth_b:
                    if text[j] == "{":
                        depth_b += 1
                    elif text[j] == "}":
                        depth_b -= 1
                    j += 1
                decls: dict[str, str] = {}
                for d in text[pos + 1:j - 1].split(";"):
                    if ":" in d:
                        k, v = d.split(":", 1)
                        decls[k.strip().lower()] = resolve_value(v)
                for sel in split_selectors(prelude):
                    if sel in ("from", "to") or re.fullmatch(r"[\d.]+%", sel):
                        continue
                    occ.setdefault(sel, []).append((order, rel, bool(medias), decls))
                order += 1
            elif ch == "}":
                if stack:
                    stack.pop()
                seg_start = pos + 1
            elif ch == ";":
                seg_start = pos + 1
    flagged: set[tuple[str, str, str]] = set()
    for sel, lst in occ.items():
        bases = [x for x in lst if not x[2]]
        if not bases:
            continue
        for mord, mrel, mmedia, mdecls in lst:
            if not mmedia:
                continue
            for bord, brel, _bmedia, bdecls in bases:
                if bord <= mord:
                    continue
                for prop in sorted(set(mdecls) & set(bdecls)):
                    if mdecls[prop] == bdecls[prop]:
                        continue
                    if (sel, prop) in cascade_allowlist:
                        continue
                    key = (sel, prop, mrel)
                    if key in flagged:
                        continue
                    flagged.add(key)
                    errors.append(
                        f"{mrel}: design-token cascade — @media rule for {sel} "
                        f"({prop}: {mdecls[prop]}) loads before base rule in {brel} "
                        f"({prop}: {bdecls[prop]}); responsive rules must follow "
                        "their base rules (Round 3 cascade gate)")


def check_a11y_floors(errors: list[str], warnings: list[str] | None = None) -> None:
    """The static accessibility floors (docs/design/design-system.md):
    --tap ≥ 44px in tokens.css; system.css carries a :focus-visible ring
    in var(--focus-ring), a prefers-reduced-motion block and a
    forced-colors block; token contrast pairs (light + night) hold
    4.5:1 for text and 3:1 for the focus ring. outline:none/0 in
    app-core CSS is a warn-only inventory — delegated-ring patterns
    (a wrapping field carries the ring) are sanctioned, so it never
    fails the build."""
    if warnings is None:
        warnings = []
    tokens_path = ROOT / "app" / "css" / "tokens.css"
    system_path = ROOT / "app" / "css" / "system.css"
    if not tokens_path.exists():
        errors.append("app/css/tokens.css: missing — a11y floors cannot run")
        return
    tokens_css = _strip_css_comments(tokens_path.read_text(encoding="utf-8"))
    light, _ = _css_custom_properties(_first_css_block(tokens_css, r":root\s*\{"))
    # Night = the generic blocks only (main + the shared derived block).
    # Per-accent night blocks are collected separately and contrast-checked
    # below (2026-12-15: previously they merged into one dict, so the
    # "night" brand pair silently tested whichever accent block came last).
    night = dict(light)
    night_accents: dict[str, dict[str, str]] = {}
    for match in re.finditer(r'(:root\[data-theme="night"\][^{]*)\{', tokens_css):
        block, _ = _css_custom_properties(_css_block_body(tokens_css, match.end() - 1))
        accent = re.search(r'data-accent="([^"]+)"', match.group(1))
        if accent:
            night_accents[accent.group(1)] = block
        else:
            night.update(block)
    light_accents: dict[str, dict[str, str]] = {}
    for match in re.finditer(r':root\[data-accent="([^"]+)"\]\s*\{', tokens_css):
        block, _ = _css_custom_properties(_css_block_body(tokens_css, match.end() - 1))
        light_accents.setdefault(match.group(1), {}).update(block)
    if not light:
        errors.append("app/css/tokens.css: could not parse its :root token block — a11y floors cannot run")
        return
    # Touch floor.
    tap = light.get("--tap", "")
    tap_m = re.fullmatch(r"(\d+(?:\.\d+)?)px", tap)
    if not tap_m:
        errors.append(f"app/css/tokens.css: --tap is {tap!r} — the touch floor needs a px value ≥ 44px")
    elif float(tap_m.group(1)) < 44:
        errors.append(
            f"app/css/tokens.css: design-token a11y — --tap is {tap_m.group(1)}px, "
            "below the 44px touch floor (DESIGN.md Touch)")
    # Focus, motion and forced-colours blocks in system.css.
    if not system_path.exists():
        errors.append("app/css/system.css: missing — a11y floors cannot run")
    else:
        system_css = system_path.read_text(encoding="utf-8")
        if not re.search(r":focus-visible[^{]*\{[^}]*var\(--focus-ring\)", system_css):
            errors.append(
                "app/css/system.css: design-token a11y — no :focus-visible rule uses "
                "var(--focus-ring); the keyboard focus ring is the contract")
        if not re.search(r"@media\s*\(prefers-reduced-motion\s*:\s*reduce\)", system_css):
            errors.append(
                "app/css/system.css: design-token a11y — no prefers-reduced-motion block")
        if not re.search(r"@media\s*\(forced-colors\s*:\s*active\)", system_css):
            errors.append(
                "app/css/system.css: design-token a11y — no forced-colors block")
    # outline inventory (warn-only, per file).
    for rel in _design_styles_scope():
        path = ROOT / rel
        if not path.exists():
            continue
        text = _strip_css_comments(path.read_text(encoding="utf-8"))
        count = len(re.findall(r"outline\s*:\s*(?:none|0)\b", text))
        if count:
            warnings.append(
                f"{rel}: a11y outline (warn-only inventory) — {count} outline:none/0 "
                "declaration(s); delegated-ring patterns are sanctioned "
                "(docs/design/design-system.md)")
    # Contrast pairs. Values resolve through var() chains and simple
    # two-colour color-mix() mixes; anything unresolvable is skipped
    # with a warning, never silently passed.
    def resolve(value: str, theme: dict[str, str], depth: int = 0) -> str:
        value = value.strip()
        if depth > 6:
            return value
        m = re.fullmatch(r"var\((--[a-z0-9-]+)\)", value)
        if m:
            return resolve(theme.get(m.group(1), value), theme, depth + 1)
        m = re.fullmatch(r"color-mix\(in srgb,\s*(.+?)\s+(\d+(?:\.\d+)?)%,\s*(.+)\)", value)
        if m:
            a, b = hexrgb(resolve(m.group(1), theme, depth + 1)), hexrgb(resolve(m.group(3), theme, depth + 1))
            if a and b:
                p = float(m.group(2)) / 100
                return "#%02x%02x%02x" % tuple(round(a[i] * p + b[i] * (1 - p)) for i in range(3))
        return value

    def hexrgb(value: str):
        value = value.strip().lower()
        if value == "white":
            return (255, 255, 255)
        if value == "black":
            return (0, 0, 0)
        m = re.fullmatch(r"#([0-9a-f]{3}|[0-9a-f]{6})", value)
        if not m:
            return None
        h = m.group(1)
        if len(h) == 3:
            h = "".join(c * 2 for c in h)
        return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))

    def luminance(rgb) -> float:
        def f(c: float) -> float:
            c = c / 255
            return c / 12.92 if c <= 0.03928 else ((c + 0.055) / 1.055) ** 2.4
        r, g, b = (f(c) for c in rgb)
        return 0.2126 * r + 0.7152 * g + 0.0722 * b

    def ratio(fg, bg) -> float:
        hi, lo = max(luminance(fg), luminance(bg)), min(luminance(fg), luminance(bg))
        return (hi + 0.05) / (lo + 0.05)

    text_pairs = [(fg, bg) for fg in ("--ink", "--ink-2", "--ink-3")
                  for bg in ("--surface", "--paper")]
    text_pairs += [("--on-brand", "--brand-fill"), ("--good", "--good-soft"),
                   ("--bad", "--bad-soft"), ("--on-mark", "--mark"),
                   ("--note-ink", "--note-soft"), ("--on-bad", "--bad")]
    # Round 3 A2 (full 9x2 matrix, /tmp matrix script): every pair below
    # computes >= 4.5:1 in light+night (worst: --ink-3/--mark-soft night 4.53).
    text_pairs += [
        ("--ink-3", "--surface-2"), ("--ink-3", "--surface-3"), ("--ink-3", "--good-soft"),
        ("--ink-3", "--bad-soft"), ("--ink-3", "--note-soft"), ("--ink-3", "--mark-soft"),
        ("--ink-3", "--paper-card"), ("--ink", "--surface-2"), ("--ink", "--surface-3"),
        ("--ink", "--paper-card"), ("--ink-2", "--surface-2"), ("--ink-2", "--surface-3"),
        ("--ink-2", "--paper-card"), ("--good", "--surface"), ("--good", "--paper"),
        ("--good", "--surface-2"), ("--bad", "--surface"), ("--bad", "--paper"),
        ("--bad", "--surface-2"), ("--logo-white", "--logo-blue"), ("--hero-ink", "--hero-bg"),
        ("--hero-btn-ink", "--hero-btn-bg"), ("--on-mark-soft", "--mark-soft"),
        ("--lvl-a", "--surface"), ("--lvl-b", "--surface"), ("--lvl-c", "--surface"),
        ("--lvl-a", "--surface-2"), ("--lvl-b", "--surface-2"), ("--lvl-c", "--surface-2"),
        ("--provider-openai", "--surface"), ("--provider-openai", "--provider-openai-soft"),
        ("--provider-claude", "--surface"), ("--provider-claude", "--provider-claude-soft")]
    worst_text, worst_focus = None, None

    def check_pairs(theme_name: str, theme: dict[str, str], pairs: list) -> None:
        nonlocal worst_text, worst_focus
        for fg, bg, threshold in pairs:
            fgc, bgc = hexrgb(resolve(theme.get(fg, ""), theme)), hexrgb(resolve(theme.get(bg, ""), theme))
            if fgc is None or bgc is None:
                warnings.append(
                    f"app/css/tokens.css: a11y contrast ({theme_name}) — pair {fg} on {bg} "
                    "skipped: value does not resolve to a solid colour "
                    f"({fg}={theme.get(fg, '')!r}, {bg}={theme.get(bg, '')!r})")
                continue
            value = ratio(fgc, bgc)
            if threshold == 4.5:
                worst_text = value if worst_text is None else min(worst_text, value)
            else:
                worst_focus = value if worst_focus is None else min(worst_focus, value)
            if value < threshold:
                errors.append(
                    f"app/css/tokens.css: design-token a11y — contrast {fg} on {bg} "
                    f"({theme_name}) is {value:.2f}:1, below the {threshold}:1 floor; "
                    "report, do not silently retune (docs/design/design-system.md)")
    for theme_name, theme in (("light", light), ("night", night)):
        pairs = [(fg, bg, 4.5) for fg, bg in text_pairs]
        pairs += [("--focus-ring", "--paper", 3.0), ("--focus-ring", "--surface", 3.0),
                  ("--focus-ring", "--surface-2", 3.0), ("--focus-ring", "--brand-soft", 3.0),
                  ("--focus-ring", "--surface-3", 3.0), ("--focus-ring", "--good-soft", 3.0),
                  ("--focus-ring", "--bad-soft", 3.0), ("--focus-ring", "--note-soft", 3.0),
                  ("--focus-ring", "--mark-soft", 3.0), ("--focus-ring", "--paper-card", 3.0),
                  ("--chart-brand", "--surface", 3.0), ("--chart-brand", "--paper", 3.0),
                  ("--chart-brand", "--surface-2", 3.0), ("--switch-off", "--surface", 3.0)]
        # Deliberately NOT gated (Round 3 A2 matrix, documented in DECISIONS.md):
        # --mark on --surface (1.30) and --line-strong on --surface (1.79) are
        # decorative highlight/border grounds whose text/labels carry meaning
        # (--on-mark on --mark is gated); night --brand-fill fills on surfaces
        # (2.36-2.95) always carry adjacent %/count text and the data-viz token
        # --chart-brand above is the gated fill. --focus-ring on --brand-fill:
        # the ring is drawn outside the filled button, its adjacent ground is
        # the page surface (gated), not the fill.
        check_pairs(theme_name, theme, pairs)
    # Every accent (Settings → Look), light and night (2026-12-15): the
    # brand pairs must hold AA in all nine colours, not just the default.
    accent_pairs = [("--on-brand", "--brand-fill", 4.5), ("--brand", "--surface", 4.5),
                    ("--brand", "--brand-soft", 4.5),
                    # Round 3 A2: hover fills, brand text on every ground, ink on
                    # the accent-tinted soft (worst 4.61 violet/night hover label).
                    ("--on-brand", "--brand-fill-hover", 4.5), ("--brand-hover", "--surface", 4.5),
                    ("--brand-hover", "--brand-soft", 4.5), ("--brand-hover", "--paper", 4.5),
                    ("--brand", "--paper", 4.5), ("--brand", "--surface-2", 4.5),
                    ("--brand", "--surface-3", 4.5), ("--ink", "--brand-soft", 4.5),
                    ("--ink-2", "--brand-soft", 4.5), ("--ink-3", "--brand-soft", 4.5),
                    ("--chart-brand", "--surface", 3.0), ("--chart-brand", "--surface-2", 3.0)]
    # Per-accent focus grounds (light ring is accent-derived; matrix worst
    # 3.26 teal/--bad-soft at the Round 3 80% mix).
    accent_focus = [("--focus-ring", g, 3.0) for g in
                    ("--paper", "--surface", "--surface-2", "--surface-3", "--brand-soft",
                     "--good-soft", "--bad-soft", "--note-soft", "--mark-soft", "--paper-card")]
    for accent_name, overrides in sorted(light_accents.items()):
        theme = dict(light)
        theme.update(overrides)
        check_pairs(f"light accent {accent_name}", theme, accent_pairs + accent_focus)
    for accent_name, overrides in sorted(night_accents.items()):
        theme = dict(night)
        theme.update(overrides)
        check_pairs(f"night accent {accent_name}", theme, accent_pairs + accent_focus)
    if worst_text is not None and worst_focus is not None:
        print(f"  INFO     a11y floors: contrast holds — worst text pair "
              f"{worst_text:.2f}:1 (floor 4.5:1), worst focus-ring pair "
              f"{worst_focus:.2f}:1 (floor 3:1)")

def main(argv: list[str]) -> int:
    errors: list[str] = []
    check_js_syntax(errors)
    check_pages(errors)
    check_system_pages(errors)
    check_fonts(errors)
    check_brand(errors)
    check_static_summary(errors)
    check_storage(errors)
    check_db(errors)
    check_notes(errors)
    check_todo(errors)
    check_split(errors)
    check_sessions(errors)
    check_store(errors)
    check_wotd(errors)
    check_boot(errors)
    check_celebrate(errors)
    check_paths(errors)
    check_courses(errors)
    check_shelves(errors)
    check_pair_suggestions(errors)
    check_confirm_bodies(errors)
    check_notify(errors)
    check_i18n(errors)
    check_styles(errors)
    check_custom_properties(errors)
    check_traps(errors)
    check_tapwords(errors)
    check_arabic_gate(errors)
    check_articles_fetch(errors)
    check_pairs(errors)
    check_votube(errors)
    check_worker(errors)
    check_ai_prompt(errors)
    check_overrides(errors)
    check_starters(errors)
    check_old_safari(errors)
    check_icons(errors)
    check_arabic_display(errors)
    check_design_gate(errors)
    design_warnings: list[str] = []
    check_design_tokens(errors, design_warnings)
    check_a11y_floors(errors, design_warnings)
    check_unused_tokens(errors)
    check_cascade_order(errors)
    for w in design_warnings:
        print(f"  WARN     design-tokens: {w}")
    if design_warnings:
        print(f"design-tokens WARN ratchet: {len(design_warnings)} warning(s) "
              "(lazy hex/radius + outline inventory — docs/design/design-system.md)")
    for e in errors:
        print(f"  ERROR    {e}")
    print(f"check {'FAILED' if errors else 'OK'}: {len(errors)} error(s)")
    return 1 if errors else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
