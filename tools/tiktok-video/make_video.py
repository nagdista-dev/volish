#!/usr/bin/env python3
"""VOLISH TikTok word-video generator (canonical home: tools/tiktok-video/).

Renders one full-bleed 1080x1920 paper card per word with Pillow (matching
the app's word-image card identity), narrates word -> "The meaning: <core
meaning>" -> "For example: <sentence>" with a human local Kokoro voice by
default (D-054 locked engine, D-056 am_michael main male, D-061 uniform
speed 0.90); timings driving the synced marker sweep/karaoke are estimated
proportionally (Kokoro returns no WordBoundary), adds a silent Arabic
closing screen, and stitches segments with ffmpeg (fade in/out, H.264 +
AAC). The old edge-tts engine stays available via --engine edge. Decisions:
marketing/tiktok/DECISIONS.md D-036 (core-meaning definitions), D-037/D-038
(video cadence/sound/comments).

Input is a pack manifest.json (its `items` list) or a small words JSON with
the same item fields: word, ipa, definition, example, arabic_gloss, type, level.

Examples (from the repo root):
  python3 tools/tiktok-video/make_video.py --manifest marketing/tiktok/<pack>/manifest.json --out marketing/tiktok/<pack>/video.mp4
  python3 tools/tiktok-video/make_video.py --words words.json --bg wallpaper.jpg --voice am_michael
  python3 tools/tiktok-video/make_video.py --demo

Requires: Pillow, qrcode (pip install pillow qrcode), ffmpeg on PATH.
Kokoro speaks via the HyperFrames `tts` CLI (npx) and needs kokoro-onnx +
soundfile in the venv named by HYPERFRAMES_PYTHON (auto-detected: the
jan-short-prototype .venv, else ~/.venvs/volish-hyperframes). edge-tts is
only needed for --engine edge. See README.md in this folder.
"""

import argparse
import asyncio
import glob
import hashlib
import io
import json
import re
import math
import os
import subprocess
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageFont

W, H = 1080, 1920
FPS = 30

# Design tokens (app/css/tokens.css, light theme)
PAPER = (243, 245, 249)
SURFACE = (255, 255, 255)
SURFACE_2 = (234, 238, 245)
LINE = (217, 223, 233)
INK = (20, 27, 45)
INK_2 = (70, 80, 102)
INK_3 = (86, 97, 122)
BRAND = (43, 72, 214)
BRAND_SOFT = (229, 234, 255)
MARK = (255, 224, 102)

FONT_DIRS = [
    str(Path(__file__).resolve().parent / "assets" / "fonts"),
    "/usr/share/fonts/truetype/liberation",
    "/usr/share/fonts/truetype/dejavu",
    "/usr/share/fonts/truetype/noto",
    "/usr/local/share/fonts",
    str(Path.home() / ".local/share/fonts"),
]


def find_font(names, size):
    for d in FONT_DIRS:
        for name in names:
            p = Path(d) / name
            if p.exists():
                return ImageFont.truetype(str(p), size)
    for d in FONT_DIRS:
        hits = sorted(glob.glob(str(Path(d) / "**" / names[0]), recursive=True))
        if hits:
            return ImageFont.truetype(hits[0], size)
    raise FileNotFoundError(f"none of {names} found under {FONT_DIRS}")


def F(kind, size):
    table = {
        "bold": ["LiberationSans-Bold.ttf", "DejaVuSans-Bold.ttf", "NotoSans-Bold.ttf"],
        "reg": ["LiberationSans-Regular.ttf", "DejaVuSans.ttf", "NotoSans-Regular.ttf"],
        "italic": ["LiberationSans-Italic.ttf", "DejaVuSans-Oblique.ttf"],
        "serif": ["NotoSerif-Regular.ttf", "DejaVuSerif.ttf"],
        "serif-italic": ["NotoSerif-Italic.ttf", "DejaVuSerif-Italic.ttf"],
        "serif-bold-italic": ["DejaVuSerif-BoldItalic.ttf", "NotoSerif-BoldItalic.ttf"],
        # Word-image card faces (converted from app/fonts woff2 into assets/fonts)
        "fraunces": ["Fraunces-700.ttf"],
        "atkinson": ["Atkinson-400.ttf", "LiberationSans-Regular.ttf"],
        "caveat": ["Caveat-400.ttf"],
        "newsreader-it": ["Newsreader-Italic.ttf"],
        "amiri-b": ["Amiri-700.ttf"],
        "amiri": ["Amiri-400.ttf"],
        "ruqaa": ["ArefRuqaa-400.ttf"],
        "playpen": ["PlaypenSansArabic-Bold.ttf", "PlaypenSansArabic-SemiBold.ttf"],
        "arabic": [
            "IBMPlexSansArabic-700.ttf",
            "NotoSansArabic-Bold.ttf",
            "PlaypenSansArabic-SemiBold.ttf",
        ],
        "arabic-reg": [
            "IBMPlexSansArabic-600.ttf",
            "NotoSansArabic-Regular.ttf",
            "PlaypenSansArabic-Medium.ttf",
        ],
    }
    return find_font(table[kind], size)


SCRIPT_DIR = Path(__file__).resolve().parent


def draw_centered(draw, text, font, cx, cy, fill, direction="ltr"):
    """Draw text with its ink box centred on (cx, cy) — true optical centring
    instead of ascender estimates (matters for pills/stickers)."""
    bbox = draw.textbbox((0, 0), text, font=font, direction=direction)
    w, h = bbox[2] - bbox[0], bbox[3] - bbox[1]
    draw.text((cx - w / 2 - bbox[0], cy - h / 2 - bbox[1]), text,
              font=font, fill=fill, direction=direction)


def wrap(draw, text, font, max_w, direction="ltr"):
    words = text.split()
    lines, cur = [], ""
    for word in words:
        trial = f"{cur} {word}".strip()
        if draw.textlength(trial, font=font, direction=direction) <= max_w or not cur:
            cur = trial
        else:
            lines.append(cur)
            cur = word
    if cur:
        lines.append(cur)
    return lines


def fit_word_font(draw, word, max_w, start=132, minimum=64, step=8):
    size = start
    while size > minimum:
        f = F("bold", size)
        if draw.textlength(word, font=f) <= max_w:
            return f
        size -= step
    return F("bold", minimum)


def _is_hl(tok, needle):
    return needle in tok.lower().strip(".,!?;:\"'()")


def draw_highlighted_example(draw, x, y, text, word, max_w, base_font, hl_font, color, hl_color, lh,
                             hl_bg=None):
    """Wrap text keeping global char offsets so the target word can be recoloured."""
    needle = word.lower()
    lines, cur = [], []
    cur_w = 0.0
    space_w = draw.textlength(" ", font=base_font)
    for tok in text.split(" "):
        f = hl_font if _is_hl(tok, needle) else base_font
        tw = draw.textlength(tok, font=f)
        if cur and cur_w + space_w + tw > max_w:
            lines.append(cur)
            cur, cur_w = [], 0.0
        cur.append((tok, f, tw))
        cur_w += tw + (space_w if len(cur) > 1 else 0)
    if cur:
        lines.append(cur)

    for li, ltoks in enumerate(lines):
        cx = x
        ly = y + li * lh
        for j, (tok, f, tw) in enumerate(ltoks):
            if j > 0:
                cx += space_w
            hl = _is_hl(tok, needle)
            if hl and hl_bg:
                draw.rounded_rectangle(
                    [cx - 6, ly + 8, cx + tw + 6, ly + base_font.size + 16],
                    radius=10, fill=hl_bg)
            draw.text((cx, ly), tok, font=f, fill=hl_color if hl else color)
            cx += tw
    return len(lines)


def render_card_classic(item, idx, total, bg_path, out_png):
    word = item["word"]
    ipa = item.get("ipa", "")
    definition = item.get("definition", "")
    example = item.get("example", "")
    # The Arabic fonts here (IBM Plex Sans Arabic subset, Noto) lack "/" and
    # "·" glyphs (tofu boxes); the Arabic comma is present and reads fine.
    gloss = item.get("arabic_gloss", "").replace("/", "،").replace("·", "،")
    level = item.get("level", "")
    wtype = item.get("type", "")

    canvas = Image.new("RGB", (W, H), PAPER)
    if bg_path:
        bg = Image.open(bg_path).convert("RGB")
        scale = max(W / bg.width, H / bg.height)
        bg = bg.resize((math.ceil(bg.width * scale), math.ceil(bg.height * scale)), Image.LANCZOS)
        left, top = (bg.width - W) // 2, (bg.height - H) // 2
        bg = bg.crop((left, top, left + W, top + H)).filter(ImageFilter.GaussianBlur(8))
        dim = Image.new("RGB", (W, H), (10, 14, 25))
        bg = Image.blend(bg, dim, 0.45)
        canvas = bg

    draw = ImageDraw.Draw(canvas)
    CARD_X, CARD_W, PAD = 64, W - 128, 56
    cw = CARD_W - 2 * PAD

    # Measure content first so the card can be centred in TikTok's safe zone.
    word_font = fit_word_font(draw, word, cw, start=154)
    def_font = F("reg", 48)
    def_lines = wrap(draw, definition, def_font, cw) if definition else []
    def_size = 48
    while len(def_lines) > 4 and def_size > 38:
        def_size -= 4
        def_font = F("reg", def_size)
        def_lines = wrap(draw, definition, def_font, cw)
    gloss_font = F("arabic", 64)
    ex_font = F("serif-italic", 52)
    ex_lines_n = len(wrap(draw, example, ex_font, cw - 56)) if example else 0

    content_h = 0
    content_h += 54 + 40                                   # chip row
    content_h += 182                                       # word
    if ipa:
        content_h += 80 + 76                               # ipa + say-it pill row
    content_h += 44 + 2 + 44                               # divider spacing
    if def_lines:
        content_h += len(def_lines) * int(def_size * 1.45) + 34
    if gloss:
        content_h += 104
    if example:
        content_h += 70 + ex_lines_n * 74 + 44             # label + lines + padding
    content_h += 52                                        # footer

    BADGE_TOP = 210
    card_y = max(BADGE_TOP, (BADGE_TOP + 1560 - content_h) // 2 - 40)
    card_h = content_h + 2 * PAD
    card = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    cd = ImageDraw.Draw(card)
    cd.rounded_rectangle([CARD_X, card_y, CARD_X + CARD_W, card_y + card_h],
                         radius=36, fill=SURFACE + (255,), outline=LINE + (255,), width=3)
    x = CARD_X + PAD
    y = card_y + PAD

    # Chip row: level + type (left), counter (right)
    chip_text = "  ·  ".join(t for t in [level, wtype] if t)
    if chip_text:
        cf = F("bold", 34)
        tw = cd.textlength(chip_text, font=cf) + 48
        cd.rounded_rectangle([x, y, x + tw, y + 54], radius=27, fill=BRAND_SOFT)
        cd.text((x + 24, y + 8), chip_text, font=cf, fill=BRAND)
    cnt = f"{idx + 1} / {total}"
    kf = F("bold", 34)
    kw = cd.textlength(cnt, font=kf)
    cd.text((x + cw - kw, y + 10), cnt, font=kf, fill=INK_3)

    y += 54 + 40
    # Word with highlighter band
    ww = cd.textlength(word, font=word_font)
    band_y = y + 92
    cd.rounded_rectangle([x - 14, band_y, x + ww + 14, band_y + 84], radius=14, fill=MARK)
    cd.text((x, y), word, font=word_font, fill=INK)
    y += 182
    if ipa:
        cd.text((x, y), ipa, font=F("serif", 56), fill=INK_2)
        y += 80
        # Say-it pill: small triangle + label (the audio says the word here)
        pf = F("bold", 32)
        ptxt = "Say it out loud"
        pw = 28 + 18 + cd.textlength(ptxt, font=pf) + 32
        cd.rounded_rectangle([x, y, x + pw, y + 58], radius=29, fill=BRAND_SOFT)
        cd.polygon([(x + 26, y + 17), (x + 26, y + 41), (x + 46, y + 29)], fill=BRAND)
        cd.text((x + 58, y + 12), ptxt, font=pf, fill=BRAND)
        y += 76
    y += 44
    cd.line([x, y, x + cw, y], fill=LINE, width=3)
    y += 44
    if def_lines:
        for line in def_lines:
            cd.text((x, y), line, font=def_font, fill=INK)
            y += int(def_size * 1.45)
        y += 34
    if gloss:
        gw = cd.textlength(gloss, font=gloss_font, direction="rtl")
        cd.text((x + cw - gw, y), gloss, font=gloss_font, fill=BRAND, direction="rtl")
        y += 104
    if example:
        box_top = y
        box_h = 70 + ex_lines_n * 74 + 12
        cd.rounded_rectangle([x, box_top, x + cw, box_top + box_h], radius=24, fill=SURFACE_2)
        lf = F("bold", 30)
        cd.text((x + 28, box_top + 22), "E X A M P L E", font=lf, fill=BRAND)
        draw_highlighted_example(
            cd, x + 28, box_top + 70, example, word, cw - 56,
            ex_font, F("serif-bold-italic", 52), INK, BRAND, 74,
        )
        y += box_h + 44
    foot = "VOLISH"
    ff = F("bold", 34)
    fw = cd.textlength(foot, font=ff)
    cd.text((CARD_X + (CARD_W - fw) / 2, y), foot, font=ff, fill=INK_3)

    canvas.paste(card, (0, 0), card)
    canvas.save(out_png, format="PNG")
    return card_h


def _qr_image(size=640):
    """Homepage QR for the paper stamp, generated once and cached in assets/."""
    path = SCRIPT_DIR / "assets" / "qr-home.png"
    if path.exists():
        return Image.open(path).convert("RGB")
    import qrcode
    qr = qrcode.QRCode(error_correction=qrcode.constants.ERROR_CORRECT_M,
                       border=0, box_size=12)
    qr.add_data("https://nagdista-dev.github.io/volish/")
    qr.make(fit=True)
    img = qr.make_image(fill_color=(20, 27, 45), back_color=(255, 253, 246)).convert("RGB")
    img = img.resize((size, size), Image.NEAREST)
    path.parent.mkdir(parents=True, exist_ok=True)
    img.save(path)
    return img


def paper_ground(bg_path):
    """Cream wash + laid lines + grain + vignette (full-bleed sheet)."""
    import random as _random
    PAPER_HI = (255, 253, 246)
    PAPER = (251, 247, 237)
    PAPER_LO = (244, 238, 224)
    col = Image.new("RGB", (1, H))
    for yy in range(H):
        t = yy / (H - 1)
        if t < 0.45:
            c = tuple(round(a + (b - a) * (t / 0.45)) for a, b in zip(PAPER_HI, PAPER))
        else:
            c = tuple(round(a + (b - a) * ((t - 0.45) / 0.55)) for a, b in zip(PAPER, PAPER_LO))
        col.putpixel((0, yy), c)
    canvas = col.resize((W, H))
    if bg_path:
        bg = Image.open(bg_path).convert("RGB")
        scale = max(W / bg.width, H / bg.height)
        bg = bg.resize((math.ceil(bg.width * scale), math.ceil(bg.height * scale)), Image.LANCZOS)
        left, top = (bg.width - W) // 2, (bg.height - H) // 2
        bg = bg.crop((left, top, left + W, top + H)).filter(ImageFilter.GaussianBlur(10))
        paper_img = Image.new("RGB", (W, H), PAPER)
        canvas = Image.blend(bg, paper_img, 0.84)
    ov = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    od = ImageDraw.Draw(ov)
    for yy in range(2, H, 7):
        od.line([(0, yy), (W, yy)], fill=(62, 50, 30, 6), width=1)
    rng = _random.Random(4127)
    for _ in range(2600):
        od.point((rng.randrange(W), rng.randrange(H)),
                 fill=(62, 50, 30, 13) if rng.random() < 0.5 else (255, 255, 255, 34))
    for _ in range(70):
        gx, gy = rng.randrange(W), rng.randrange(H)
        od.line([(gx, gy), (gx + rng.randrange(2, 9), gy)], fill=(62, 50, 30, 11), width=1)
    canvas.paste(ov, (0, 0), ov)
    small = Image.new("L", (108, 192), 0)
    sp = small.load()
    for yy2 in range(192):
        for xx2 in range(108):
            dx, dy = xx2 / 108 - 0.5, yy2 / 192 - 0.44
            dist = math.sqrt(dx * dx + (dy * 0.5625) ** 2)
            sp[xx2, yy2] = int(max(0.0, min(1.0, (dist - 0.40) * 1.6)) * 42)
    vig = Image.new("RGBA", (W, H), (48, 39, 20, 0))
    vig.putalpha(small.resize((W, H), Image.BILINEAR))
    canvas.paste(vig, (0, 0), vig)
    return canvas


_PAPER_GROUND_CACHE = {}


def paper_ground_cached(bg_path):
    """Deterministic ground (seeded grain), generated once per bg and copied
    per render — essential for the animated highlight frames."""
    key = str(bg_path)
    if key not in _PAPER_GROUND_CACHE:
        _PAPER_GROUND_CACHE[key] = paper_ground(bg_path)
    return _PAPER_GROUND_CACHE[key].copy()


def _paper_header(d, with_counter=None, signature_text=None, signature_kind="caveat"):
    """Logo + VOLISH + follow signature + hair rule; returns hero start y."""
    INK = (28, 36, 51)
    INK2 = (76, 85, 101)
    INK3 = (90, 97, 110)
    HAIR = (216, 207, 189)
    GOOD = (15, 116, 79)            # --good #0f744f: logo tile identity (D-064)
    MARKC = (245, 217, 79)
    M = 100
    RIGHT = W - M
    y = 104
    mark = 56
    d.rounded_rectangle([M, y, M + mark, y + mark], radius=round(mark * 0.25), fill=GOOD)
    s = mark / 32
    d.line([(M + 6 * s, y + 21.5 * s), (M + 26 * s, y + 21.5 * s)], fill=MARKC, width=max(3, round(5 * s)))
    d.line([(M + 9.5 * s, y + 8.5 * s), (M + 16 * s, y + 23 * s), (M + 22.5 * s, y + 8.5 * s)],
           fill=(255, 255, 255), width=max(2, round(3.2 * s)), joint="curve")
    bf = F("playpen", 42)
    bw = d.textlength("VOLISH", font=bf)
    draw_centered(d, "VOLISH", bf, M + mark + 14 + bw / 2, y + mark / 2, INK)
    sig_txt = signature_text or "follow for a word a day"
    if signature_kind == "fraunces":
        sig_size = 34
        sig_f = F("fraunces", sig_size)
        while d.textlength(sig_txt, font=sig_f) > 520 and sig_size > 22:
            sig_size -= 2
            sig_f = F("fraunces", sig_size)
    else:
        # Unified Playpen English (D-064); the fraunces branch above stays
        # only for reading-video titles that explicitly ask for it.
        sig_size = 40
        sig_f = F("playpen", sig_size)
        while d.textlength(sig_txt, font=sig_f) > 520 and sig_size > 28:
            sig_size -= 2
            sig_f = F("playpen", sig_size)
    sw = d.textlength(sig_txt, font=sig_f)
    draw_centered(d, sig_txt, sig_f, RIGHT - sw / 2, y + mark / 2, INK)
    rule_y = y + mark + 26
    d.line([(M, rule_y), (RIGHT, rule_y)], fill=HAIR, width=2)
    if with_counter:
        cf = F("playpen", 30)
        cw_ = d.textlength(with_counter, font=cf)
        draw_centered(d, with_counter, cf, RIGHT - cw_ / 2, rule_y + 32, INK3)
    return rule_y + 84


def _paper_footer(d, canvas, stamp_y, date_str, cta_text="Keep this word."):
    """Keep-this-word lines + QR stamp + postmark (shared by card/outro)."""
    import datetime
    INK = (28, 36, 51)
    INK2 = (76, 85, 101)
    PAPER_LO = (244, 238, 224)
    POSTMARK = (158, 80, 70)
    M = 100
    RIGHT = W - M
    stamp_s = 262
    stamp_x = RIGHT - stamp_s
    fy = stamp_y + 20
    d.text((M - 2, fy), cta_text, font=F("playpen", 58), fill=INK)
    d.text((M, fy + 96), "Scan the code to keep it.", font=F("playpen", 30), fill=INK)
    d.text((M, fy + 138), "nagdista-dev.github.io/volish", font=F("playpen", 28), fill=INK2)
    d.rounded_rectangle([stamp_x + 6, stamp_y + 9, stamp_x + stamp_s + 6, stamp_y + stamp_s + 9],
                        radius=6, fill=(215, 206, 186))
    d.rectangle([stamp_x, stamp_y, stamp_x + stamp_s, stamp_y + stamp_s], fill=(255, 253, 246))
    d.rectangle([stamp_x + 10, stamp_y + 10, stamp_x + stamp_s - 10, stamp_y + stamp_s - 10],
                outline=(206, 205, 200), width=2)
    qr = _qr_image().resize((210, 210), Image.NEAREST)
    canvas.paste(qr, (stamp_x + (stamp_s - 210) // 2, stamp_y + (stamp_s - 210) // 2))
    try:
        dt = datetime.date.fromisoformat(str(date_str)[:10])
    except ValueError:
        dt = datetime.date.today()
    layer = Image.new("RGBA", (340, 340), (0, 0, 0, 0))
    ld = ImageDraw.Draw(layer)
    pmr = 132
    ld.ellipse([170 - pmr, 170 - pmr, 170 + pmr, 170 + pmr], outline=POSTMARK + (204,), width=5)
    ld.ellipse([170 - int(pmr * 0.83), 170 - int(pmr * 0.83), 170 + int(pmr * 0.83), 170 + int(pmr * 0.83)],
               outline=POSTMARK + (184,), width=3)
    day_txt = f"{dt.day} {dt.strftime('%b').upper()}"
    draw_centered(ld, day_txt, F("playpen", 40), 170, 170 - 14, POSTMARK)
    draw_centered(ld, str(dt.year), F("playpen", 30), 170, 170 + 30, POSTMARK)
    draw_centered(ld, "VOLISH", F("playpen", 26), 170, 170 + 68, POSTMARK)
    layer = layer.rotate(-8, expand=False, resample=Image.BICUBIC)
    pmx, pmy = stamp_x - 132 + 24, stamp_y + stamp_s // 2
    canvas.paste(layer, (int(pmx - 170), int(pmy - 170)), layer)
    return stamp_x, stamp_y


def _paper_def_lines(d, definition, max_w):
    """Core-meaning definition lines at the card's shrink-to-fit size."""
    def_text = spoken_meaning(definition)
    dsize = 50
    dfont = F("playpen", dsize)
    dlines = wrap(d, def_text, dfont, max_w)
    while len(dlines) > 5 and dsize > 38:
        dsize -= 4
        dfont = F("playpen", dsize)
        dlines = wrap(d, def_text, dfont, max_w)
    return dsize, dfont, dlines[:6]


def _paper_ex_lines(d, example, max_w):
    ef = F("playpen", 48)
    return ef, wrap(d, example, ef, max_w)[:4]


def render_card_paper(item, idx, total, bg_path, out_png, marker_progress=1.0,
                      def_line_progs=None, ex_line_progs=None):
    """Paper-note style matching the app's word-image card (Daylight paper,
    Story 1080x1920 metrics) but full-bleed: the cream sheet fills the whole
    frame instead of sitting on the desk. Paper palette from
    word-image-measure.js THEMES.paper; faces/colours follow the adopted
    shorts identity (D-055/D-064): unified Playpen English, Playpen SemiBold
    Arabic, green (--good) accents instead of blue/ink2 (app card unchanged)."""
    import datetime
    import random as _random

    word = item["word"]
    sense = item.get("sense", "")
    ipa = item.get("ipa", "")
    definition = item.get("definition", "")
    example = item.get("example", "")
    gloss = item.get("arabic_gloss", "").replace("/", "،").replace("·", "،")
    level = item.get("level", "")
    wtype = item.get("type", "")

    PAPER_HI = (255, 253, 246)
    PAPER = (251, 247, 237)
    PAPER_LO = (244, 238, 224)
    INK = (28, 36, 51)
    INK2 = (76, 85, 101)
    INK3 = (90, 97, 110)
    LABEL = (86, 93, 106)
    HAIR = (216, 207, 189)
    GOOD = (15, 116, 79)            # --good #0f744f: adopted gloss identity (D-064)
    MARKC = (245, 217, 79)          # ACCENTS.highlighter on paper
    POSTMARK = (158, 80, 70)

    M = 100
    CW = W - 2 * M
    RIGHT = W - M

    canvas = paper_ground_cached(bg_path)
    d = ImageDraw.Draw(canvas)

    def marker_band(x, y, w, h, seed, progress=1.0):
        # The app paints the marker with multiply at .68/.16/.06 alpha over
        # three passes at a fixed -1.5deg lean — replicated here as a mask
        # composited over a multiply of the sheet by the mark colour. Work
        # is cropped to the band's box (animated frames call this a lot).
        from PIL import ImageChops
        r = _random.Random(seed)
        rx0, ry0 = max(0, int(x) - 24), max(0, int(y) - 24)
        rx1, ry1 = min(W, int(x + w) + 24), min(H, int(y + h) + 24)
        mw, mh = rx1 - rx0, ry1 - ry0
        mask = Image.new("L", (mw, mh), 0)
        ld = ImageDraw.Draw(mask)
        slope = -w * 0.0262
        # Weak passes first, main pass last: mask drawing overwrites, so the
        # strongest pass must land on top (canvas alpha would accumulate).
        for (dx, dy, ln, scl, alpha) in ((0, -2.2, 0.95, 0.52, 0.06),
                                         (w * 0.01, 1.8, 0.98, 0.94, 0.16),
                                         (0, 0, 1.0, 1.0, 0.82)):
            x0 = x + dx + (r.random() - 0.5) * 1.2
            span = w * ln
            mid_y = y + h * 0.5 + dy
            cap = h * 0.10 * scl
            n = 36
            top, bot = [], []
            phase = r.random() * math.tau
            for i in range(n + 1):
                t = i / n
                xx = x0 + span * t
                fall = t / 0.14 if t < 0.14 else ((1 - t) / 0.10 if t > 0.9 else 1.0)
                ease = fall * fall * (3 - 2 * fall)
                press = 0.93 + 0.07 * math.sin(t * math.tau * 2 + phase)
                half = h * 0.5 * scl * (0.6 + 0.4 * ease) * press
                mid = mid_y + slope * (t - 0.5) + (r.random() - 0.5) * 0.6
                top.append((xx + cap - rx0, mid - half + (r.random() - 0.5) * 1.15 - ry0))
                bot.append((xx - cap - rx0, mid + half + (r.random() - 0.5) * 1.15 - ry0))
            ld.polygon(top + bot[::-1], fill=int(255 * alpha))
        if progress < 1.0:
            # Teacher's finger sweep: reveal the band only up to progress.
            sweep = Image.new("L", (mw, mh), 0)
            ImageDraw.Draw(sweep).rectangle(
                [0, 0, int(x + w * max(progress, 0.0)) - rx0, mh], fill=255)
            sweep = sweep.filter(ImageFilter.GaussianBlur(8))
            mask = ImageChops.darker(mask, sweep)
        box = (rx0, ry0, rx1, ry1)
        region = canvas.crop(box)
        multiplied = ImageChops.multiply(region, Image.new("RGB", (mw, mh), MARKC))
        canvas.paste(Image.composite(multiplied, region, mask), (rx0, ry0))

    # --- header: green logo tile + VOLISH, Playpen signature, hair rule ---
    y = _paper_header(d, with_counter=f"{idx + 1} / {total}")

    # --- hero word (unified Playpen English, D-064) with marker band ---
    size = 250
    wfont = F("playpen", size)
    while size > 64 and d.textlength(word, font=wfont) > CW:
        size -= 6
        wfont = F("playpen", size)
    if d.textlength(word, font=wfont) <= CW:
        lines = [word]
        widths = [d.textlength(word, font=wfont)]
        lh = int(size * 1.1)
    else:
        size = 118
        wfont = F("playpen", size)
        lines = wrap(d, word, wfont, CW)[:3]
        widths = [d.textlength(t, font=wfont) for t in lines]
        lh = int(size * 1.1)
    asc, desc = wfont.getmetrics()
    for i, line in enumerate(lines):
        baseline_y = y + asc + i * lh
        marker_band(M - size * 0.02, baseline_y - size * 0.40,
                    widths[i] + size * 0.065, size * 0.52, 17 + i * 7,
                    progress=marker_progress)
        d.text((M, y + i * lh), line, font=wfont, fill=INK)
    y += asc + desc + (len(lines) - 1) * lh + 18

    # --- sense ---
    if sense:
        sf = F("playpen", 54)
        for line in wrap(d, sense, sf, CW)[:2]:
            d.text((M, y), line, font=sf, fill=INK2)
            y += int(54 * 1.26)
        y += 6

    # --- meta row: type · IPA, circled level ---
    y += 20
    row_h = 58
    mx = M
    if wtype:
        tf = F("playpen", 34)
        d.text((mx, y + 10), wtype.lower(), font=tf, fill=INK2)
        mx += d.textlength(wtype.lower(), font=tf)
    if wtype and ipa:
        d.ellipse([mx + 10, y + 24, mx + 20, y + 34], fill=INK3)
        mx += 30
    if ipa:
        # IPA exception to unified Playpen (D-064): Playpen Sans Arabic has
        # no IPA glyphs (ə ɪ ˈ … render as tofu boxes) — serif stays here.
        ipf = F("serif", 40)
        d.text((mx, y + 4), ipa, font=ipf, fill=INK3)
        mx += d.textlength(ipa, font=ipf)
    if level:
        lx = mx + 44
        d.ellipse([lx, y, lx + 92, y + row_h], outline=INK, width=3)
        draw_centered(d, level.upper(), F("playpen", 30), lx + 46, y + row_h / 2, INK)
    y += row_h + 22

    # --- Arabic gloss: adopted shorts identity (D-055, D-064): Playpen Sans
    # Arabic SemiBold in one green (--good #0f744f) for main + alternative,
    # alt smaller on the SAME baseline — not the app card's Amiri/Ruqaa
    # ink/ink2 two-tone, which read as a broken two-font/two-colour crop. ---
    if gloss:
        gwords = gloss.split()
        gsize = 104
        single = len(gwords) == 1 and len(gloss) <= 5
        if single:
            gsize = int(gsize * 1.15)
        # split a trailing translation at the first comma/dash (<=8 words)
        main_text, alt_text = gloss, ""
        if len(gwords) <= 8:
            for sep in ("،", ","):
                if sep in gloss:
                    parts = gloss.split(sep, 1)
                    if parts[1].strip():
                        main_text, alt_text = parts[0].strip(), parts[1].strip()
                    break
        mf = find_font(["PlaypenSansArabic-SemiBold.ttf"], gsize)
        asc_m, desc_m = mf.getmetrics()
        box_h = asc_m + desc_m
        # Draw main+comma ONCE, right-aligned as one run: drawing the bare
        # main first and the comma version over it offset the two copies by
        # the comma width and smeared the glyphs (double-draw, D-064 fix).
        display_main = main_text + "،" if alt_text else main_text
        mw = d.textlength(display_main, font=mf, direction="rtl")
        d.text((RIGHT - mw, y), display_main, font=mf, fill=GOOD, direction="rtl")
        if alt_text:
            af = find_font(["PlaypenSansArabic-SemiBold.ttf"], int(gsize * 0.8))
            asc_a, desc_a = af.getmetrics()
            gap_x = int(gsize * 0.35)
            aw = d.textlength(alt_text, font=af, direction="rtl")
            if mw + gap_x + aw <= CW:
                # alt riding left on the main baseline (app drawArabic parity)
                d.text((RIGHT - mw - gap_x - aw, y + (asc_m - asc_a)),
                       alt_text, font=af, fill=GOOD, direction="rtl")
            else:
                y += box_h + int(gsize * 0.3)
                for aline in wrap(d, alt_text, af, CW, direction="rtl")[:2]:
                    aw2 = d.textlength(aline, font=af, direction="rtl")
                    d.text((RIGHT - aw2, y), aline, font=af, fill=GOOD, direction="rtl")
                    y += asc_a + desc_a
                y -= asc_a + desc_a
        y += box_h + 22

    # --- body: the meaning / as in ---
    y += 42
    if definition:
        d.text((M, y), "the meaning", font=F("playpen", 36), fill=LABEL)
        y += 36 * 1.35 + 17
        # Core meaning only on the card too (founder ruling 2026-12-22, D-036)
        dsize, dfont, dlines = _paper_def_lines(d, definition, CW)
        if def_line_progs is None:
            for line in dlines:
                d.text((M, y), line, font=dfont, fill=INK)
                y += int(dsize * 1.4)
        else:
            # One continuous marker stroke sweeping each line as it's read —
            # the same hand-drawn reveal as the hero word, not per-word blocks.
            # Text stays plain ink throughout (no grey-to-black change).
            space_w = d.textlength(" ", font=dfont)
            asc_d = dfont.getmetrics()[0]
            for li, line in enumerate(dlines):
                toks = line.split(" ")
                widths = [d.textlength(tok, font=dfont) for tok in toks]
                line_w = sum(widths) + space_w * max(len(toks) - 1, 0)
                prog = def_line_progs[li] if li < len(def_line_progs) else 1.0
                if line_w and prog > 0:
                    marker_band(M - 4, y + asc_d - dsize * 0.40, line_w + 8,
                                dsize * 0.62, 101 + li * 13, progress=prog)
                cx = M
                for j, tok in enumerate(toks):
                    d.text((cx, y), tok, font=dfont, fill=INK)
                    cx += widths[j] + space_w
                y += int(dsize * 1.4)
        y += 16
    if example:
        y += 34
        d.text((M, y), "as in", font=F("playpen", 36), fill=LABEL)
        y += 36 * 1.35 + 17
        ef, elines = _paper_ex_lines(d, example, CW - 12)
        qf = F("playpen", 58)
        qcol = tuple(round(PAPER[i] * 0.3 + INK[i] * 0.7) for i in range(3))
        d.text((M - 38, y - 6), "“", font=qf, fill=qcol)
        if ex_line_progs is not None:
            # Same continuous sweep over the whole example as it's read.
            # Text stays plain ink throughout (no grey-to-black change).
            space_w = d.textlength(" ", font=ef)
            asc_e = ef.getmetrics()[0]
            for li, line in enumerate(elines):
                toks = line.split(" ")
                widths = [d.textlength(tok, font=ef) for tok in toks]
                line_w = sum(widths) + space_w * max(len(toks) - 1, 0)
                prog = ex_line_progs[li] if li < len(ex_line_progs) else 1.0
                if line_w and prog > 0:
                    marker_band(M - 4, y + asc_e - 48 * 0.40, line_w + 8,
                                48 * 0.62, 211 + li * 13, progress=prog)
                cx = M
                for j, tok in enumerate(toks):
                    d.text((cx, y), tok, font=ef, fill=INK)
                    cx += widths[j] + space_w
                y += int(48 * 1.4)
        else:
            for line in elines:
                d.text((M, y), line, font=ef, fill=INK)
                y += int(48 * 1.4)
        last_w = d.textlength(elines[-1], font=ef) if elines else 0
        d.text((M + last_w + 4, y - int(48 * 1.4) + 8), "”", font=qf, fill=qcol)
        y += 10

    # --- footer: Keep this word. + QR stamp + postmark ---
    # (The growth CTA now lives on the dedicated closing screen, see
    # render_outro_paper — the last word card stays a faithful card.)
    stamp_s = 262
    stamp_x, stamp_y = RIGHT - stamp_s, H - 104 - stamp_s
    fy = stamp_y + 20
    d.text((M - 2, fy), "Keep this word.", font=F("playpen", 50), fill=INK)
    d.text((M, fy + 96), "Scan the code to keep it.", font=F("playpen", 30), fill=INK)
    d.text((M, fy + 138), "nagdista-dev.github.io/volish", font=F("playpen", 28), fill=INK2)

    d.rounded_rectangle([stamp_x + 6, stamp_y + 9, stamp_x + stamp_s + 6, stamp_y + stamp_s + 9],
                        radius=6, fill=(215, 206, 186))
    d.rectangle([stamp_x, stamp_y, stamp_x + stamp_s, stamp_y + stamp_s], fill=(255, 253, 246))
    # No perforation cuts: on the full-bleed sheet there is no desk under the
    # stamp for them to reveal, so the stamp keeps a clean edge + inner border.
    d.rectangle([stamp_x + 10, stamp_y + 10, stamp_x + stamp_s - 10, stamp_y + stamp_s - 10],
                outline=(206, 205, 200), width=2)
    qr = _qr_image().resize((210, 210), Image.NEAREST)
    d._image.paste(qr, (stamp_x + (stamp_s - 210) // 2, stamp_y + (stamp_s - 210) // 2))

    # postmark (rotated date ring overlapping the stamp's left edge)
    raw_date = item.get("_date", "")
    try:
        dt = datetime.date.fromisoformat(str(raw_date)[:10])
    except ValueError:
        dt = datetime.date.today()
    layer = Image.new("RGBA", (340, 340), (0, 0, 0, 0))
    ld = ImageDraw.Draw(layer)
    pmr = 132
    ld.ellipse([170 - pmr, 170 - pmr, 170 + pmr, 170 + pmr], outline=POSTMARK + (204,), width=5)
    ld.ellipse([170 - int(pmr * 0.83), 170 - int(pmr * 0.83), 170 + int(pmr * 0.83), 170 + int(pmr * 0.83)],
               outline=POSTMARK + (184,), width=3)
    day_txt = f"{dt.day} {dt.strftime('%b').upper()}"
    draw_centered(ld, day_txt, F("playpen", 40), 170, 170 - 14, POSTMARK)
    draw_centered(ld, str(dt.year), F("playpen", 30), 170, 170 + 30, POSTMARK)
    draw_centered(ld, "VOLISH", F("playpen", 26), 170, 170 + 68, POSTMARK)
    layer = layer.rotate(-8, expand=False, resample=Image.BICUBIC)
    pmx, pmy = stamp_x - 132 + 24, stamp_y + stamp_s // 2
    canvas.paste(layer, (int(pmx - 170), int(pmy - 170)), layer)

    canvas.save(out_png, format="PNG")
    return y


def render_outro_paper(bg_path, date_str, out_png):
    """Closing screen (paper style): engagement prompts on the same sheet.
    Save / share / follow cards with drawn glyph badges, a comment question,
    then the usual Keep-this-word footer with QR stamp + postmark."""
    INK = (28, 36, 51)
    INK2 = (76, 85, 101)
    GOOD = (15, 116, 79)            # --good #0f744f: badge identity (D-064)
    M = 100
    CW = W - 2 * M
    RIGHT = W - M

    canvas = paper_ground(bg_path)
    d = ImageDraw.Draw(canvas)
    y = _paper_header(d)

    # Headline
    head = "عجبك الفيديو؟"
    hf = F("playpen", 96)
    hw = d.textlength(head, font=hf, direction="rtl")
    while hw > CW and hf.size > 56:
        hf = F("playpen", hf.size - 8)
        hw = d.textlength(head, font=hf, direction="rtl")
    asc_h, desc_h = hf.getmetrics()
    d.text(((W - hw) / 2, y), head, font=hf, fill=INK, direction="rtl")
    y += asc_h + desc_h + 30
    sub = "احفظه وتابعنا، وخلّي الإنجليزي عادة يومية"
    sf = find_font(["PlaypenSansArabic-SemiBold.ttf"], 44)
    sw2 = d.textlength(sub, font=sf, direction="rtl")
    d.text(((W - sw2) / 2, y), sub, font=sf, fill=INK2, direction="rtl")
    y += 42 + 58

    def badge(cx, cy, kind):
        r = 46
        d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=GOOD)
        if kind == "save":  # bookmark
            d.polygon([(cx - 20, cy - 26), (cx + 20, cy - 26), (cx + 20, cy + 28),
                       (cx, cy + 12), (cx - 20, cy + 28)], fill=(255, 255, 255))
        elif kind == "share":  # three nodes + links
            pts = [(cx - 24, cy), (cx + 22, cy - 24), (cx + 22, cy + 24)]
            for (ax, ay) in (pts[1], pts[2]):
                d.line([(pts[0][0], pts[0][1]), (ax, ay)], fill=(255, 255, 255), width=7)
            for (px2, py2) in pts:
                d.ellipse([px2 - 11, py2 - 11, px2 + 11, py2 + 11], fill=(255, 255, 255))
        else:  # follow: plus
            d.line([(cx - 24, cy), (cx + 24, cy)], fill=(255, 255, 255), width=11)
            d.line([(cx, cy - 24), (cx, cy + 24)], fill=(255, 255, 255), width=11)

    actions = [
        ("save", "احفظ الفيديو عشان ترجع للكلمات دي"),
        ("share", "ابعته لصاحبك وهيستفيد زيك بالظبط"),
        ("follow", "تابعنا عشان توصلك كلمة جديدة كل يوم"),
    ]
    card_h, gap = 152, 36
    for kind, text in actions:
        d.rounded_rectangle([M + 9, y + 12, RIGHT + 9, y + card_h + 12], radius=32,
                            fill=(215, 206, 186))
        d.rounded_rectangle([M, y, RIGHT, y + card_h], radius=32, fill=(255, 253, 246))
        tf_size = 52
        tf = F("playpen", tf_size)
        while d.textlength(text, font=tf, direction="rtl") > CW - 220 and tf_size > 34:
            tf_size -= 4
            tf = F("playpen", tf_size)
        tw = d.textlength(text, font=tf, direction="rtl")
        # text right-aligned (RTL), badge at the card's left end
        draw_centered(d, text, tf, RIGHT - 44 - tw / 2, y + card_h / 2, INK, direction="rtl")
        badge(M + 92, y + card_h / 2, kind)
        y += card_h + gap

    # Comment question panel (mark-tinted)
    y += 6
    panel_h = 196
    d.rounded_rectangle([M + 9, y + 12, RIGHT + 9, y + panel_h + 12], radius=32,
                        fill=(215, 206, 186))
    d.rounded_rectangle([M, y, RIGHT, y + panel_h], radius=32, fill=(253, 243, 196))
    q1 = "اكتب في كومنت:"
    q1f = F("playpen", 56)
    draw_centered(d, q1, q1f, W / 2, y + panel_h / 2 - 34, INK, direction="rtl")
    q2 = "جملة من تأليفك بكلمة من الفيديو"
    q2f = find_font(["PlaypenSansArabic-SemiBold.ttf"], 44)
    draw_centered(d, q2, q2f, W / 2, y + panel_h / 2 + 42, INK2, direction="rtl")
    y += panel_h + 40

    stamp_s = 262
    stamp_y = H - 104 - stamp_s
    _paper_footer(d, canvas, stamp_y, date_str, cta_text="Keep learning.")
    canvas.save(out_png, format="PNG")
    return y


def render_card_full(item, idx, total, bg_path, out_png):
    """Full-bleed poster style: brand-blue gradient fills the whole 1080x1920
    frame, huge word in a yellow sticker, big Arabic gloss, white example
    panel. No floating-card margins (except TikTok's own UI zones)."""
    word = item["word"]
    ipa = item.get("ipa", "")
    definition = item.get("definition", "")
    example = item.get("example", "")
    gloss = item.get("arabic_gloss", "").replace("/", "،").replace("·", "،")
    level = item.get("level", "")
    wtype = item.get("type", "")

    BLUE_TOP, BLUE_BOT = (48, 80, 224), (24, 40, 138)
    if bg_path:
        bg = Image.open(bg_path).convert("RGB")
        scale = max(W / bg.width, H / bg.height)
        bg = bg.resize((math.ceil(bg.width * scale), math.ceil(bg.height * scale)), Image.LANCZOS)
        left, top = (bg.width - W) // 2, (bg.height - H) // 2
        bg = bg.crop((left, top, left + W, top + H)).filter(ImageFilter.GaussianBlur(10))
        tint = Image.new("RGB", (W, H), BLUE_BOT)
        canvas = Image.blend(bg, tint, 0.62)
    else:
        grad = Image.new("RGB", (1, H))
        for yy in range(H):
            t = yy / (H - 1)
            grad.putpixel((0, yy), tuple(round(a + (b - a) * t)
                                         for a, b in zip(BLUE_TOP, BLUE_BOT)))
        canvas = grad.resize((W, H))

    d = ImageDraw.Draw(canvas)
    overlay = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    od = ImageDraw.Draw(overlay)
    od.ellipse([-150, -190, 380, 340], fill=MARK + (46,))
    od.ellipse([820, 1450, 1260, 1890], fill=(255, 255, 255, 30))
    od.ellipse([-260, 1580, 300, 2140], fill=(255, 255, 255, 22))
    od.ellipse([880, 60, 1030, 210], outline=(255, 255, 255, 70), width=6)
    od.ellipse([-60, 1080, 60, 1200], outline=MARK + (90,), width=6)
    canvas.paste(overlay, (0, 0), overlay)
    d = ImageDraw.Draw(canvas)

    M = 72            # side margin
    CW = W - 2 * M    # content width

    # Ghost word behind the hero (rotated, faint)
    ghost = Image.new("RGBA", (1500, 460), (0, 0, 0, 0))
    gd = ImageDraw.Draw(ghost)
    gf = fit_word_font(gd, word.upper(), 1400, start=330, minimum=90)
    gw = gd.textlength(word.upper(), font=gf)
    gd.text(((1500 - gw) / 2, 60), word.upper(), font=gf, fill=(255, 255, 255, 20))
    ghost = ghost.rotate(-7, expand=True, resample=Image.BICUBIC)
    canvas.paste(ghost, ((W - ghost.width) // 2, 120), ghost)
    d = ImageDraw.Draw(canvas)

    WHITE = (255, 255, 255)
    SOFT = (196, 209, 255)
    y = 96

    # Top bar: VOLISH sticker (left) + counter pill (right)
    bf = F("bold", 38)
    label = "VOLISH"
    lw = d.textlength(label, font=bf) + 56
    d.rounded_rectangle([M, y, M + lw, y + 68], radius=34, fill=MARK)
    draw_centered(d, label, bf, M + lw / 2, y + 34, INK)
    cnt = f"{idx + 1} / {total}"
    kf = F("bold", 36)
    kw = d.textlength(cnt, font=kf) + 52
    d.rounded_rectangle([W - M - kw, y, W - M, y + 68], radius=34,
                        outline=(255, 255, 255), width=3)
    draw_centered(d, cnt, kf, W - M - kw / 2, y + 34, WHITE)
    y += 68 + 110

    # Hero word in a yellow sticker pill
    word_font = fit_word_font(d, word, CW - 110, start=212, minimum=72)
    ww = d.textlength(word, font=word_font)
    pill_h = int(word_font.size * 1.32)
    px = (W - ww) / 2 - 44
    d.rounded_rectangle([px + 10, y + 14, px + ww + 88 + 10, y + pill_h + 14],
                        radius=36, fill=(16, 30, 104))
    d.rounded_rectangle([px, y, px + ww + 88, y + pill_h], radius=36, fill=MARK)
    draw_centered(d, word, word_font, W / 2, y + pill_h / 2, INK)
    y += pill_h + 40

    if ipa:
        ipf = F("serif", 60)
        iw = d.textlength(ipa, font=ipf) + 68
        pill = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        pd = ImageDraw.Draw(pill)
        pd.rounded_rectangle([(W - iw) / 2, y, (W + iw) / 2, y + 100], radius=50,
                             fill=(255, 255, 255, 42))
        canvas.paste(pill, (0, 0), pill)
        d = ImageDraw.Draw(canvas)
        draw_centered(d, ipa, ipf, W / 2, y + 50, WHITE)
        y += 100 + 34
        meta = " · ".join(t for t in [level, wtype] if t)
        if meta:
            mf = F("bold", 36)
            d.text(((W - d.textlength(meta, font=mf)) / 2, y), meta, font=mf, fill=SOFT)
            y += 36 + 30

    # Definition (centred, up to 5 lines)
    def_size = 57
    def_font = F("reg", def_size)
    def_lines = wrap(d, definition, def_font, CW - 40) if definition else []
    while len(def_lines) > 5 and def_size > 42:
        def_size -= 4
        def_font = F("reg", def_size)
        def_lines = wrap(d, definition, def_font, CW - 40)
    for line in def_lines:
        lw2 = d.textlength(line, font=def_font)
        d.text(((W - lw2) / 2, y), line, font=def_font, fill=WHITE)
        y += int(def_size * 1.55)
    y += 44

    # Arabic gloss — big and yellow, the scroll-stopper for Arabic learners
    if gloss:
        gsize = 96
        gloss_font = F("arabic", gsize)
        while d.textlength(gloss, font=gloss_font, direction="rtl") > CW and gsize > 48:
            gsize -= 8
            gloss_font = F("arabic", gsize)
        gw2 = d.textlength(gloss, font=gloss_font, direction="rtl")
        draw_centered(d, gloss, gloss_font, W / 2, y + gsize / 2, MARK, direction="rtl")
        bar_w = max(gw2 * 0.42, 120)
        d.rounded_rectangle([(W - bar_w) / 2, y + gsize + 14, (W + bar_w) / 2, y + gsize + 26],
                            radius=6, fill=MARK)
        y += gsize + 60

    # Example panel (white, full content width)
    if example:
        ex_font = F("serif-italic", 56)
        ex_lines_n = len(wrap(d, example, ex_font, CW - 84))
        box_h = 84 + ex_lines_n * 86 + 34
        d.rounded_rectangle([M + 10, y + 14, W - M + 10, y + box_h + 14],
                            radius=32, fill=(16, 30, 104))
        d.rounded_rectangle([M, y, W - M, y + box_h], radius=32, fill=WHITE)
        d.text((M + 42, y + 30), "E X A M P L E", font=F("bold", 34), fill=BRAND)
        draw_highlighted_example(
            d, M + 42, y + 88, example, word, CW - 84,
            ex_font, F("serif-bold-italic", 56), INK, BRAND, 86, hl_bg=MARK)
        y += box_h + 56

    # CTA only on the last segment; brand footer on every segment
    if idx == total - 1:
        cta = "احفظ الفيديو وتابعنا لكلمة جديدة كل يوم"
        csize = 48
        cfont = find_font(["IBMPlexSansArabic-600.ttf",
                           "PlaypenSansArabic-SemiBold.ttf",
                           "NotoSansArabic-Bold.ttf"], csize)
        while d.textlength(cta, font=cfont, direction="rtl") > CW - 90 and csize > 32:
            csize -= 4
            cfont = find_font(["IBMPlexSansArabic-600.ttf",
                               "PlaypenSansArabic-SemiBold.ttf",
                               "NotoSansArabic-Bold.ttf"], csize)
        cw2 = d.textlength(cta, font=cfont, direction="rtl") + 88
        d.rounded_rectangle([(W - cw2) / 2 + 8, y + 12, (W + cw2) / 2 + 8, y + 116],
                            radius=52, fill=(16, 30, 104))
        d.rounded_rectangle([(W - cw2) / 2, y, (W + cw2) / 2, y + 104], radius=52, fill=MARK)
        draw_centered(d, cta, cfont, W / 2, y + 52, INK, direction="rtl")
        y += 104 + 40
        foot_y = y
    else:
        foot_y = max(y, 1756)
    foot = "VOLISH · nagdista-dev.github.io/volish"
    ff = F("bold", 34)
    draw_centered(d, foot, ff, W / 2, foot_y + 20, SOFT)

    canvas.save(out_png, format="PNG")
    return y


def _edge_tts():
    try:
        import edge_tts
    except ImportError:
        raise SystemExit("edge-tts is not installed: pip install edge-tts "
                         "(only needed for --engine edge; Kokoro is the default)")
    return edge_tts


async def speak(text, voice, rate, out_mp3):
    if out_mp3.exists() and out_mp3.stat().st_size > 0:
        return
    await _edge_tts().Communicate(text, voice, rate=rate).save(str(out_mp3))


def _estimate_bounds(text, duration):
    """Kokoro returns no word timings, so spread the clip's duration over
    its tokens proportionally to letters (+ a pause weight after sentence
    punctuation). The marker tracker's velocity cap absorbs the drift, so
    line-level sync stays exact and in-line sweep stays calm."""
    tokens = text.split()
    if not tokens or duration <= 0:
        return []
    weights = []
    for tok in tokens:
        w = max(1.0, float(sum(ch.isalpha() for ch in tok)))
        if tok.endswith((",", ".", ":", ";", "?", "!")):
            w += 2.0
        weights.append(w)
    total_w = sum(weights)
    bounds, start = [], 0.0
    for tok, w in zip(tokens, weights):
        dur = duration * w / total_w
        bounds.append((tok, round(start, 3), round(dur, 3)))
        start += dur
    return bounds


_KOKORO_VENV_PY = [
    SCRIPT_DIR / ".." / ".." / "marketing" / "tiktok" / "experiments"
    / "jan-short-prototype" / ".venv" / "bin" / "python",
    Path.home() / ".venvs" / "volish-hyperframes" / "bin" / "python",
]


def _kokoro_speak(text, voice, speed, out_wav):
    """Speak one line with Kokoro via the HyperFrames `tts` CLI — the same
    route the jan-short prototypes used (D-054). HYPERFRAMES_PYTHON wins;
    otherwise the known venvs with kokoro-onnx are auto-detected."""
    if out_wav.exists() and out_wav.stat().st_size > 0:
        return
    env = dict(os.environ)
    if not env.get("HYPERFRAMES_PYTHON"):
        for cand in _KOKORO_VENV_PY:
            if cand.exists():
                env["HYPERFRAMES_PYTHON"] = str(cand)
                break
    try:
        run(["npx", "-y", "hyperframes", "tts", text, "--voice", voice,
             "--speed", f"{speed:.2f}", "-o", str(out_wav)], env=env)
    except FileNotFoundError:
        raise SystemExit("npx not found: Kokoro needs Node/npx on PATH "
                         "(or use --engine edge)")


def resolve_engine(engine_arg, voice):
    """--engine wins; otherwise an edge-style voice name (*Neural) selects
    edge-tts, anything else (am_michael, af_sky, ...) selects Kokoro."""
    if engine_arg:
        return engine_arg
    return "edge" if "Neural" in (voice or "") else "kokoro"


def speak_with_timings(text, voice, rate, out_path, engine="kokoro", speed=0.90):
    """Speak and return timings [(text, offset_s, dur_s), ...] for the
    moving highlight. Edge-tts supplies real WordBoundary timings; Kokoro
    timings are estimated (see _estimate_bounds). Timings are cached in a
    JSON sidecar next to the audio so re-renders don't re-speak."""
    sidecar = out_path.with_suffix(".json")
    if out_path.exists() and out_path.stat().st_size > 0 and sidecar.exists():
        return [(b[0], b[1], b[2]) for b in json.loads(sidecar.read_text())]
    if engine == "kokoro":
        _kokoro_speak(text, voice, speed, out_path)
        bounds = _estimate_bounds(text, probe_duration(out_path))
        sidecar.write_text(json.dumps(bounds))
        return bounds
    bounds = []

    async def _collect():
        comm = _edge_tts().Communicate(text, voice, rate=rate,
                                       boundary="WordBoundary")
        with open(out_path, "wb") as fh:
            async for chunk in comm.stream():
                if chunk["type"] == "audio":
                    fh.write(chunk["data"])
                elif chunk["type"] == "WordBoundary":
                    bounds.append((chunk["text"], chunk["offset"] / 1e7,
                                   chunk["duration"] / 1e7))

    asyncio.run(_collect())
    sidecar.write_text(json.dumps(bounds))
    return bounds


def run(cmd, env=None):
    print("+", " ".join(str(c) for c in cmd[:6]), "..." if len(cmd) > 6 else "")
    r = subprocess.run([str(c) for c in cmd], capture_output=True, text=True,
                       env=env)
    if r.returncode != 0:
        print(r.stderr[-3000:], file=sys.stderr)
        raise SystemExit(f"command failed: {cmd[0]}")


def measure_loudness(path):
    r = subprocess.run(
        ["ffmpeg", "-i", str(path), "-af", "loudnorm=print_format=json",
         "-f", "null", "-"],
        capture_output=True, text=True,
    )
    start = r.stderr.rfind("{")
    stats = json.loads(r.stderr[start:r.stderr.rfind("}") + 1])
    return {k: float(v) for k, v in stats.items()
            if k in ("input_i", "input_tp", "input_lra")}


def probe_duration(path):
    r = subprocess.run(
        ["ffprobe", "-v", "quiet", "-show_entries", "format=duration",
         "-of", "csv=p=0", str(path)],
        capture_output=True, text=True, check=True,
    )
    return float(r.stdout.strip())


def spoken_meaning(definition):
    """The core meaning only: the definition's first sentence. Usage-trap
    notes that follow in the stored definition are not read aloud."""
    s = str(definition or "").strip()
    first = re.split(r"\.\s+", s, maxsplit=1)[0].strip()
    if len(first.split()) < 4:
        return s
    return first if first.endswith(".") else first + "."


def build_segment(idx, item, work, voice, word_rate, ex_rate, bg, no_tts, lufs=-16.0,
                  style="paper", engine="kokoro", speed=0.90):
    stem = work / f"seg-{idx:02d}"
    quoted = " ".join(item["word"].split())
    render = {"paper": render_card_paper, "full": render_card_full}.get(style, render_card_classic)
    render(item, idx, build_segment.total, bg, stem.with_suffix(".png"))
    word_bounds = ex_bounds = mean_bounds = None

    if no_tts:
        run(["ffmpeg", "-y", "-f", "lavfi", "-i", "anullsrc=cl=mono:r=44100",
             "-t", "3", stem.with_suffix(".wav")])
    else:
        # Cache keyed by engine+text+voice+rate/speed hash: changing any of
        # them re-speaks (old edge mp3 caches never collide with Kokoro wav).
        def tts_path(kind, text, rate):
            key = f"{speed:.2f}" if engine == "kokoro" else rate
            h = hashlib.md5(f"{engine}|{voice}|{key}|{text}".encode()).hexdigest()[:10]
            ext = "wav" if engine == "kokoro" else "mp3"
            return work / f"tts-{idx:02d}-{kind}-{h}.{ext}"

        w_mp3 = tts_path("word", quoted, word_rate)
        # Paper narration: word -> "Meaning: <definition>" -> "For example: <sentence>"
        ex_text = ("For example: " + item["example"]) if style == "paper" else item["example"]
        e_mp3 = tts_path("ex", ex_text, ex_rate)
        speak_kwargs = dict(engine=engine, speed=speed)
        word_bounds = speak_with_timings(quoted, voice, word_rate, w_mp3, **speak_kwargs)
        ex_bounds = speak_with_timings(ex_text, voice, ex_rate, e_mp3, **speak_kwargs)
        sil = work / f"sil-{idx:02d}.wav"
        run(["ffmpeg", "-y", "-f", "lavfi", "-i", "anullsrc=cl=mono:r=44100",
             "-t", "0.5", str(sil)])
        if style == "paper":
            # "The meaning" + core meaning only (edge: a touch slower at
            # -10%; Kokoro: the same uniform speed as every other line).
            mean_text = "The meaning: " + spoken_meaning(item["definition"])
            m_mp3 = tts_path("mean", mean_text, "-10%")
            mean_bounds = speak_with_timings(mean_text, voice, "-10%", m_mp3,
                                             **speak_kwargs)
            seq = [w_mp3, sil, m_mp3, sil, e_mp3]
        else:
            seq = [w_mp3, sil, e_mp3]
        inputs, parts = [], []
        for si, s in enumerate(seq):
            inputs += ["-i", str(s)]
            parts.append(f"[{si}:a]aresample=44100[a{si}]")
        parts.append("".join(f"[a{si}]" for si in range(len(seq)))
                     + f"concat=n={len(seq)}:v=0:a=1[out]")
        run(["ffmpeg", "-y", *inputs, "-filter_complex", ";".join(parts),
             "-map", "[out]", stem.with_suffix(".wav")])
        if lufs:  # LUFS targets are negative; 0 disables this step
            # Single-pass loudnorm under-corrects short clips, so measure the
            # segment and apply a gain that hits the LUFS target without
            # pushing true peak past -1.5 dBTP.
            stats = measure_loudness(stem.with_suffix(".wav"))
            gain = min(lufs - stats["input_i"], -1.5 - stats["input_tp"])
            if gain > 0.1:
                boosted = work / f"{stem.name}.boost.wav"
                run(["ffmpeg", "-y", "-i", str(stem.with_suffix(".wav")),
                     "-af", f"volume={gain:.2f}dB", str(boosted)])
                boosted.replace(stem.with_suffix(".wav"))

    audio_dur = probe_duration(stem.with_suffix(".wav"))
    total = round(audio_dur + 0.95, 3)  # 0.35s head + 0.6s tail
    padded = work / f"seg-{idx:02d}.audio.wav"
    run(["ffmpeg", "-y", "-i", str(stem.with_suffix(".wav")),
         "-af", f"adelay=350,apad=whole_dur={total}",
         "-t", str(total), str(padded)])

    seg = stem.with_suffix(".mp4")
    if style == "paper" and not no_tts and word_bounds is not None:
        # Animated highlight: the marker sweeps across the hero word while it
        # is pronounced, then lights the same word inside the example when
        # the voice reaches it — the teacher pointing as he reads.
        w_dur = probe_duration(w_mp3)
        m_dur = probe_duration(m_mp3) if mean_bounds is not None else 0.0
        wb = word_bounds[0] if word_bounds else (item["word"], 0.0, w_dur)
        t0 = 0.35 + wb[1]
        wdur = max(wb[2], 0.2)
        def_abs = 0.35 + w_dur + 0.5
        ex_abs = def_abs + m_dur + 0.5
        _mi = next((i for i, b in enumerate(mean_bounds or [])
                    if b[0].lower().startswith("meaning")), -1)
        def_toks = mean_bounds[_mi + 1:] if _mi >= 0 else (mean_bounds or [])
        ex_toks = (ex_bounds[2:] if ex_bounds and len(ex_bounds) > 2
                   and ex_bounds[0][0].lower() == "for" else (ex_bounds or []))

        # Per-line sweep tracking with a velocity cap: raw boundary timings
        # make short tokens flash by and the marker lurches calm-then-fast.
        # Each line's progress chases its target with a first-order lag
        # (tau=0.16s) whose speed is capped at 1.9x the line's average speech
        # speed, so bursts are absorbed and caught up calmly afterwards.
        cw_line = W - 200
        scratch = ImageDraw.Draw(Image.new("RGB", (1, 1)))

        def _lines_info(lines, font, toks_bounds, abs_start):
            space_w = scratch.textlength(" ", font=font)
            infos = []
            ti = 0
            for line in lines:
                ltoks = line.split(" ")
                widths = [scratch.textlength(tok, font=font) for tok in ltoks]
                line_w = sum(widths) + space_w * max(len(ltoks) - 1, 0)
                idxs = list(range(ti, ti + len(ltoks)))
                starts = [abs_start + toks_bounds[i][1] for i in idxs if i < len(toks_bounds)]
                ends = [abs_start + toks_bounds[i][1] + toks_bounds[i][2]
                        for i in idxs if i < len(toks_bounds)]
                dur = (max(ends) - min(starts)) if starts and ends else 1.0
                infos.append({"idxs": idxs, "widths": widths, "line_w": line_w,
                              "space_w": space_w, "vmax": 1.9 / max(dur, 0.3), "pos": 0.0})
                ti += len(ltoks)
            return infos

        def _line_target(info, toks_bounds, abs_start, t):
            if not info["line_w"]:
                return 1.0
            spoken = 0.0
            for j, i in enumerate(info["idxs"]):
                if i >= len(toks_bounds):
                    break
                b = toks_bounds[i]
                fr = min(1.0, max(0.0, (t - (abs_start + b[1])) / max(b[2], 0.05)))
                spoken += info["widths"][j] * fr + (
                    info["space_w"] if fr >= 1 and j < len(info["idxs"]) - 1 else 0)
            return min(spoken / info["line_w"], 1.0)

        _, _dfont0, _dlines0 = _paper_def_lines(scratch, item["definition"], cw_line)
        _ef0, _elines0 = _paper_ex_lines(scratch, item["example"], cw_line - 12)
        def_infos = _lines_info(_dlines0, _dfont0, def_toks, def_abs)
        ex_infos = _lines_info(_elines0, _ef0, ex_toks, ex_abs)

        cache = {}
        state = {"hero": 0.0, "t": None}

        def frame_at(t):
            dt = 0.0 if state["t"] is None else max(t - state["t"], 0.0)
            state["t"] = t

            def advance(pos, target, vmax):
                if dt <= 0:
                    return pos
                step = max(-vmax * dt, min(vmax * dt, (target - pos) / 0.16 * dt))
                return min(1.0, max(0.0, pos + step))

            target_prog = min(1.0, max(0.0, (t - t0) / wdur))
            state["hero"] = advance(state["hero"], target_prog, 1.9 / max(wdur, 0.3))
            dps = []
            for info in def_infos:
                info["pos"] = advance(info["pos"],
                                      _line_target(info, def_toks, def_abs, t), info["vmax"])
                dps.append(info["pos"])
            eps = []
            for info in ex_infos:
                info["pos"] = advance(info["pos"],
                                      _line_target(info, ex_toks, ex_abs, t), info["vmax"])
                eps.append(info["pos"])
            key = (round(state["hero"], 2), tuple(round(p, 2) for p in dps),
                   tuple(round(p, 2) for p in eps))
            if key not in cache:
                buf = io.BytesIO()
                render_card_paper(item, idx, build_segment.total, bg, buf,
                                  marker_progress=state["hero"],
                                  def_line_progs=dps, ex_line_progs=eps)
                cache[key] = buf.getvalue()
            return cache[key]

        cmd = ["ffmpeg", "-y", "-f", "image2pipe", "-vcodec", "png",
               "-framerate", str(FPS), "-i", "-",
               "-i", str(padded),
               "-filter_complex",
               f"[0:v]scale={W}:{H},fps={FPS},"
               f"fade=t=in:st=0:d=0.25,fade=t=out:st={max(total - 0.3, 0):.3f}:d=0.3,format=yuv420p[v]",
               "-map", "[v]", "-map", "1:a", "-t", str(total),
               "-c:v", "libx264", "-preset", "veryfast", "-crf", "20", "-r", str(FPS),
               "-c:a", "aac", "-b:a", "128k", "-ar", "44100", "-movflags", "+faststart",
               str(seg)]
        proc = subprocess.Popen(cmd, stdin=subprocess.PIPE,
                                stdout=subprocess.DEVNULL, stderr=subprocess.PIPE)
        try:
            for i in range(int(math.ceil(total * FPS))):
                proc.stdin.write(frame_at(i / FPS))
            proc.stdin.close()
        except BrokenPipeError:
            pass
        err = proc.stderr.read().decode(errors="replace") if proc.stderr else ""
        if proc.wait() != 0:
            raise SystemExit(err[-3000:])
    else:
        run(["ffmpeg", "-y", "-loop", "1", "-framerate", str(FPS), "-i", str(stem.with_suffix(".png")),
             "-i", str(padded),
             "-filter_complex",
             f"[0:v]scale={W}:{H},fps={FPS},"
             f"fade=t=in:st=0:d=0.25,fade=t=out:st={max(total - 0.3, 0):.3f}:d=0.3,format=yuv420p[v]",
             "-map", "[v]", "-map", "1:a", "-t", str(total),
             "-c:v", "libx264", "-preset", "veryfast", "-crf", "20", "-r", str(FPS),
             "-c:a", "aac", "-b:a", "128k", "-ar", "44100", "-movflags", "+faststart",
             str(seg)])
    return seg, total


OUTRO_AR_PHRASES = ["احفظ الفيديو،", "ابعته لصاحبك،",
                    "وتابعنا عشان توصلك كلمة جديدة كل يوم."]
OUTRO_EN_TEXT = "Save this video, share it with a friend, and follow VOLISH for a word a day."
OUTRO_VOICE = "ar-EG-SalmaNeural"


async def _speak_fresh(text, voice, out_mp3, rate="+0%"):
    await _edge_tts().Communicate(text, voice, rate=rate).save(str(out_mp3))


def build_outro_segment(work, bg, date_str, no_tts, lufs=-16.0, outro_audio=None):
    """Closing screen segment: paper outro card + Arabic TTS (Egyptian voice,
    English line as fallback) + same loudnorm/fade treatment as word segments."""
    png = work / "outro.png"
    render_outro_paper(bg, date_str, png)
    stem = work / "outro"
    if no_tts:
        run(["ffmpeg", "-y", "-f", "lavfi", "-i", "anullsrc=cl=mono:r=44100",
             "-t", "3.5", stem.with_suffix(".wav")])
    elif outro_audio:
        # The founder's own recording always beats TTS: use it as-is.
        run(["ffmpeg", "-y", "-i", str(outro_audio), "-af", "aresample=44100",
             stem.with_suffix(".wav")])
    else:
        # Silent closing screen (founder ruling 2026-12-22): the Arabic text
        # stays on screen for a few seconds with no voice at all — every TTS
        # read here sounded robotic. --outro-audio remains as an opt-in.
        run(["ffmpeg", "-y", "-f", "lavfi", "-i", "anullsrc=cl=mono:r=44100",
             "-t", "4.5", stem.with_suffix(".wav")])
        if lufs:
            stats = measure_loudness(stem.with_suffix(".wav"))
            gain = (min(lufs - stats["input_i"], -1.5 - stats["input_tp"])
                    if stats["input_i"] > -60 else 0.0)  # silence: nothing to gain
            if gain > 0.1:
                boosted = work / "outro.boost.wav"
                run(["ffmpeg", "-y", "-i", str(stem.with_suffix(".wav")),
                     "-af", f"volume={gain:.2f}dB", str(boosted)])
                boosted.replace(stem.with_suffix(".wav"))
    audio_dur = probe_duration(stem.with_suffix(".wav"))
    total = round(audio_dur + 0.95, 3)
    padded = work / "outro.audio.wav"
    run(["ffmpeg", "-y", "-i", str(stem.with_suffix(".wav")),
         "-af", f"adelay=350,apad=whole_dur={total}",
         "-t", str(total), str(padded)])
    seg = stem.with_suffix(".mp4")
    run(["ffmpeg", "-y", "-loop", "1", "-framerate", str(FPS), "-i", str(png),
         "-i", str(padded),
         "-filter_complex",
         f"[0:v]scale={W}:{H},fps={FPS},"
         f"fade=t=in:st=0:d=0.25,fade=t=out:st={max(total - 0.3, 0):.3f}:d=0.3,format=yuv420p[v]",
         "-map", "[v]", "-map", "1:a", "-t", str(total),
         "-c:v", "libx264", "-preset", "veryfast", "-crf", "20", "-r", str(FPS),
         "-c:a", "aac", "-b:a", "128k", "-ar", "44100", "-movflags", "+faststart",
         str(seg)])
    return seg, total


def load_items(args):
    if args.demo:
        return [
            {"word": "advice", "ipa": "/ədˈvaɪs/", "type": "noun", "level": "A2",
             "definition": "Helpful ideas you give someone about what to do.",
             "example": "He gave me some advice.", "arabic_gloss": "نصيحة"},
            {"word": "sensible", "ipa": "/ˈsensəbl/", "type": "adjective", "level": "B1",
             "definition": "Reasonable and practical, showing good judgment.",
             "example": "It is sensible to save some money each month.",
             "arabic_gloss": "عاقل / منطقي"},
        ]
    path = Path(args.manifest or args.words)
    data = json.loads(path.read_text(encoding="utf-8"))
    items = data["items"] if isinstance(data, dict) else data
    if not items:
        raise SystemExit("no items found in input")
    if isinstance(data, dict) and data.get("date"):
        for it in items:
            it.setdefault("_date", data["date"])
    return items


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--manifest", help="pack manifest.json (uses its items[])")
    ap.add_argument("--words", help="JSON list of word items (or {items:[...]})")
    ap.add_argument("--demo", action="store_true", help="built-in 2-word demo")
    ap.add_argument("--bg", help="background image (cover-cropped, blurred, dimmed)")
    ap.add_argument("--style", choices=["paper", "full", "classic"], default="paper",
                    help="paper = cream word-card identity (default); full = blue poster; "
                         "classic = floating light card")
    ap.add_argument("--engine", choices=["kokoro", "edge"], default=None,
                    help="narration engine (default: kokoro for Kokoro voice "
                         "names, edge for *Neural voice names)")
    ap.add_argument("--voice", default="am_michael",
                    help="Kokoro voice (default am_michael; per-video casting "
                         "D-057, e.g. af_sky / bf_isabella / am_adam) or an "
                         "edge-tts voice such as en-US-AriaNeural with --engine edge")
    ap.add_argument("--speed", type=float, default=0.90,
                    help="Kokoro uniform speed for every line (default 0.90, D-061)")
    ap.add_argument("--word-rate", default="-15%",
                    help="(edge engine only) word rate")
    ap.add_argument("--example-rate", default="+0%",
                    help="(edge engine only) example rate")
    ap.add_argument("--lufs", type=float, default=-16.0,
                    help="per-segment loudnorm target (0 = off)")
    ap.add_argument("--no-tts", action="store_true", help="silent 3s/word (offline card check)")
    ap.add_argument("--outro-audio", help="your own recording for the closing screen "
                    "(mp3/wav; replaces the Arabic TTS)")
    ap.add_argument("--out", help="output mp4 path")
    ap.add_argument("--workdir", default=str(SCRIPT_DIR / "work"))
    args = ap.parse_args()

    if not (args.manifest or args.words or args.demo):
        ap.error("give --manifest, --words or --demo")

    engine = resolve_engine(args.engine, args.voice)
    print(f"narration: {engine} voice={args.voice}"
          + (f" speed={args.speed:.2f}" if engine == "kokoro" else ""))

    items = load_items(args)
    work = Path(args.workdir)
    work.mkdir(parents=True, exist_ok=True)
    out = Path(args.out) if args.out else SCRIPT_DIR / "out" / "volish-video.mp4"
    out.parent.mkdir(parents=True, exist_ok=True)
    bg = Path(args.bg) if args.bg else None

    build_segment.total = len(items)
    segments, durations = [], []
    for i, item in enumerate(items):
        print(f"[{i + 1}/{len(items)}] {item.get('word','?')}")
        seg, dur = build_segment(i, item, work, args.voice,
                                 args.word_rate, args.example_rate, bg, args.no_tts, args.lufs,
                                 args.style, engine=engine, speed=args.speed)
        segments.append(seg)
        durations.append(dur)

    if args.style == "paper":
        print(f"[{len(items) + 1}/{len(items) + 1}] outro (closing screen)")
        date_str = items[0].get("_date", "") if items else ""
        seg, dur = build_outro_segment(work, bg, date_str, args.no_tts, args.lufs,
                                       args.outro_audio)
        segments.append(seg)
        durations.append(dur)

    list_file = work / "concat.txt"
    list_file.write_text("".join(f"file '{s.resolve()}'\n" for s in segments))
    run(["ffmpeg", "-y", "-f", "concat", "-safe", "0", "-i", str(list_file),
         "-c", "copy", "-movflags", "+faststart", str(out)])

    # Mid-segment frames + contact sheet for a quick visual check
    frames = []
    t = 0.0
    for i, dur in enumerate(durations):
        fp = work / f"frame-{i:02d}.jpg"
        run(["ffmpeg", "-y", "-ss", f"{t + dur / 2:.2f}", "-i", str(out),
             "-frames:v", "1", "-q:v", "3", str(fp)])
        frames.append(fp)
        t += dur
    cols = 2
    tw, th = 360, 640
    rows = math.ceil(len(frames) / cols)
    sheet = Image.new("RGB", (cols * tw + (cols + 1) * 12, rows * th + (rows + 1) * 12), (215, 209, 196))
    for i, fp in enumerate(frames):
        im = Image.open(fp).convert("RGB").resize((tw, th), Image.LANCZOS)
        x, y = 12 + (i % cols) * (tw + 12), 12 + (i // cols) * (th + 12)
        sheet.paste(im, (x, y))
    sheet_path = out.with_name(out.stem + "-contact-sheet.jpg")
    sheet.save(sheet_path, quality=90)

    print(f"\nDONE  {out}  ({probe_duration(out):.1f}s, {len(items)} words)")
    print(f"frames -> {sheet_path}")


if __name__ == "__main__":
    main()
