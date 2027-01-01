#!/usr/bin/env python3
"""VOLISH TikTok reading videos (second format, D-039): a level-graded passage
over the paper identity — no voice; a generated human-beatbox percussion loop
(mouth sounds only, no music) runs underneath while the text scrolls upward
at a constant rhythm from the bottom like end credits, the marker stroke
drawing word by word at a steady virtual reading pace (WPM by level) to guide
the eye; scrolling continues past the end of the text until the viewport is
blank paper, then (founder creative touch, 2026-12-23) a clean end screen
with a vocab table — the story's key words with their Arabic meanings —
fades in on the same paper, holds, and fades out.

Shares the paper ground/header/footer/marker machinery with make_video.py
(the word-video generator in this folder).

Examples (from the repo root):
  python3 tools/tiktok-video/make_reading.py --text passage.txt --title "My Morning" --level B1 --out video.mp4
  python3 tools/tiktok-video/make_reading.py --json reading.json --out video.mp4
  python3 tools/tiktok-video/make_reading.py --demo --out demo.mp4

Requires: Pillow, qrcode, ffmpeg on PATH (see make_video.py; reading
videos are silent, so no TTS engine is needed here).
"""

import argparse
import asyncio
import hashlib
import io
import json
import math
import random
import shutil
import subprocess
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageChops

import make_video as mv

W, H, FPS = mv.W, mv.H, mv.FPS
MARKC = (245, 217, 79)
INK = (28, 36, 51)

LEVEL_WPM = {"A1": 90, "A2": 100, "B1": 115,
             "B2": 135, "C1": 155, "C2": 175}

SCRIPT_DIR = Path(__file__).resolve().parent

DEMO = {
    "title": "Learning with AI",
    "level": "B1",
    "body": (
        "Every morning, Sara opens her phone and types a short prompt. She asks the AI to "
        "explain one new English word with a simple example. The AI answers in seconds, and "
        "Sara reads the sentence out loud two or three times.\n\n"
        "At first, her prompts were short and the answers were difficult. Then she learned to "
        "ask for easy words and short sentences. She also asks the chatbot to check her grammar "
        "and to correct her mistakes gently.\n\n"
        "After a month, Sara can read short stories without a dictionary. She still uses her "
        "notebook every day, because the data on her phone is not her memory. The software "
        "helps her, but the words become hers only when she uses them."
    ),
}


def load_reading(args):
    if args.demo:
        return DEMO["title"], DEMO["level"], DEMO["body"]
    if args.json:
        data = json.loads(Path(args.json).read_text(encoding="utf-8"))
        return data.get("title", ""), data.get("level", args.level), data["body"]
    body = Path(args.text).read_text(encoding="utf-8")
    return args.title, args.level, body


def build_text_layer(body, font, max_w, title="", vocab_words=frozenset()):
    """Render the passage once onto a tall transparent layer, opening with
    the big centred story title; return
    (layer, line_tops, line_token_counts, line_widths, space_w, lh, asc)."""
    lh = int(font.size * 1.52)
    gap = 44
    asc, desc = font.getmetrics()
    scratch = ImageDraw.Draw(Image.new("RGB", (1, 1)))
    entries = []  # (kind, text) — kind: title | body | gap | titlegap
    if title:
        tf = mv.F("fraunces", 76)
        for line in mv.wrap(scratch, title, tf, max_w):
            entries.append(("title", line))
        entries.append(("titlegap", None))
    for para in body.strip().split("\n\n"):
        para = " ".join(para.split())
        if not para:
            continue
        for line in mv.wrap(scratch, para, font, max_w):
            entries.append(("body", line))
        entries.append(("gap", None))
    if entries and entries[-1][0] == "gap":
        entries.pop()
    tf_big = mv.F("fraunces", 76)
    lh_t = int(76 * 1.15)
    pad_top, pad_bottom = 30, 400

    def _h(kind):
        return lh_t if kind == "title" else 96 if kind == "titlegap" else gap if kind == "gap" else lh

    height = pad_top + pad_bottom + sum(_h(k) for k, _ in entries)
    layer = Image.new("RGBA", (max_w, height), (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    line_tops, tok_counts, line_widths = [], [], []
    space_w = d.textlength(" ", font=font)
    y = pad_top
    def _hl(x, yy, tw_, hh):
        # Founder 2026-12-23: NO marker box (distracts the eye) — a small
        # blue dotted underline under the word only.
        uy = yy + hh - 10
        cx = x
        while cx < x + tw_:
            d.line([(cx, uy), (min(cx + 12, x + tw_), uy)], fill=(47, 111, 178, 255), width=5)
            cx += 22
    def _is_vocab(tok):
        return tok.strip(".,!?;:'\"()[]").lower() in vocab_words
    for kind, text in entries:
        line_tops.append(y)
        if kind == "title":
            tw = d.textlength(text, font=tf_big)
            tok_counts.append(0)
            line_widths.append(tw)
            if vocab_words:
                cx = (max_w - tw) / 2
                _sp = d.textlength(" ", font=tf_big)
                for tok in text.split(" "):
                    otw = d.textlength(tok, font=tf_big)
                    if _is_vocab(tok):
                        _hl(cx, y, otw, lh_t)
                    cx += otw + _sp
            d.text(((max_w - tw) / 2, y), text, font=tf_big, fill=INK + (255,))
            y += lh_t
        elif kind in ("gap", "titlegap"):
            tok_counts.append(0)
            line_widths.append(0)
            y += _h(kind)
        else:
            toks = text.split(" ")
            lw = d.textlength(text, font=font)
            line_widths.append(lw)
            tok_counts.append(len(toks))
            # Founder 2026-12-23: scrolling lines are CENTERED, not left-aligned.
            if vocab_words:
                cx = (max_w - lw) / 2
                for tok in toks:
                    otw = d.textlength(tok, font=font)
                    if _is_vocab(tok):
                        _hl(cx, y, otw, lh)
                    cx += otw + space_w
            d.text(((max_w - lw) / 2, y), text, font=font, fill=INK + (255,))
            y += lh
    return layer, line_tops, tok_counts, line_widths, space_w, lh, asc


# (Per-line marker strokes are drawn live in the frame loop — see sweep_band.)


# Calm reading-bed rotation (founder 2026-12-23: vary the background bed
# every story, always calm/comfortable for reading). The pack passes an
# explicit --bg-seed (logged in manifest/status); variant + tempo derive
# deterministically from it so every story gets a different bed:
#   seed % 4 == 0 -> variant 0, 76 BPM (original sparse pulse)
#   seed % 4 == 1 -> variant 1, 72 BPM (sparser, softer ticks)
#   seed % 4 == 2 -> variant 2, 80 BPM (gentle even pulse, brushed offbeats)
#   seed % 4 == 3 -> variant 3, 74 BPM (soft sway, kick on 0/+10)
BG_VARIANTS = [(76, 0), (72, 1), (80, 2), (74, 3)]


def make_vocal_percussion(duration, out_wav, seed=20261222, bpm=76, variant=0):
    """Generate a calm human-beatbox rhythm track (mouth percussion only:
    soft kick / brush ticks synthesized from pitch-swept sines and filtered
    noise — no instruments, no melody/music) with light humanization, kept
    quiet so it supports reading instead of competing. `seed` rotates the
    bed per story (see BG_VARIANTS); velocities stay soft in every variant."""
    import wave as _wave
    import numpy as np

    sr = 44100
    rng = np.random.default_rng(seed)
    n = int(duration * sr)
    mix = np.zeros(n, dtype=np.float64)
    step = 60.0 / bpm / 4.0  # 16th note at the variant tempo (calm reading pace)

    def add(sig, at):
        s = int(at * sr)
        e = min(n, s + len(sig))
        if 0 <= s < n and e > s:
            mix[s:e] += sig[:e - s]

    def kick(vel):
        m = int(0.16 * sr)
        t = np.arange(m) / sr
        f = 38 + 72 * np.exp(-t * 26)
        phase = 2 * np.pi * np.cumsum(f) / sr
        sig = np.sin(phase) * np.exp(-t * 20) * vel
        click = rng.standard_normal(min(220, m)) * 0.12 * vel
        sig[:len(click)] += click * np.exp(-np.arange(len(click)) / 40)
        return sig

    def noise_burst(dur_s, vel, tau, hp):
        m = int(dur_s * sr)
        t = np.arange(m) / sr
        x = rng.standard_normal(m)
        if hp:
            x = np.diff(x, prepend=0)
        else:
            x = np.convolve(x, np.ones(5) / 5, mode="same")
        return x * np.exp(-t / tau) * vel

    def snare(vel):
        m = int(0.18 * sr)
        t = np.arange(m) / sr
        body = np.sin(2 * np.pi * 185 * t) * np.exp(-t * 38) * 0.5 * vel
        return body + noise_burst(0.18, vel * 0.8, 0.045, hp=True)

    def hat(vel, open_=False):
        return noise_burst(0.16 if open_ else 0.05, vel,
                           0.09 if open_ else 0.018, hp=True)

    def pattern(bar):
        # Sparse and soft in every variant: brushed ticks carry the pulse,
        # kicks stay low. Variants only reshuffle where the soft hits land.
        ev = []
        if variant == 1:
            # sparsest: root kick, one soft snare, eighth-note ticks only
            ev.append((0, "k", 0.50))
            if bar % 2 == 1:
                ev.append((10, "k", 0.36))
            ev.append((4, "s", 0.26))
            for s in range(0, 16, 2):
                ev.append((s, "h", 0.16 if s % 4 == 0 else 0.10))
            return ev
        if variant == 2:
            # even gentle pulse, brushed lowpass ticks lean on the offbeats
            for s in ([0, 8] if bar % 2 == 0 else [0, 6, 8]):
                ev.append((s, "k", 0.52 if s == 0 else 0.40))
            for s in (4, 12):
                ev.append((s, "s", 0.30))
            for s in range(16):
                ev.append((s, "h", 0.12 if s % 2 == 0 else 0.17))
            return ev
        if variant == 3:
            # soft sway: kick answers on 0 and +10, ticks breathe in eighths
            for s in ([0, 10] if bar % 2 == 0 else [0, 8]):
                ev.append((s, "k", 0.54 if s == 0 else 0.40))
            for s in (4, 12):
                ev.append((s, "s", 0.28))
            for s in range(0, 16, 2):
                ev.append((s, "h", 0.20 if s % 4 == 0 else 0.11))
            if bar % 4 == 3:
                ev.append((14, "o", 0.10))
            return ev
        kicks = [0, 8] if bar % 2 == 0 else [0, 7, 10]
        for s in kicks:
            ev.append((s, "k", 0.55 if s == 0 else 0.42))
        for s in (4, 12):
            ev.append((s, "s", 0.30))
        for s in range(16):
            ev.append((s, "h", 0.22 if s % 4 == 0 else 0.13 if s % 2 == 0 else 0.08))
        if bar % 2 == 1:
            ev.append((14, "o", 0.12))
        return ev

    total_steps = int(duration / step) + 1
    for idx in range(total_steps):
        bar, s16 = divmod(idx, 16)
        for (s, kind, vel) in pattern(bar):
            if s != s16:
                continue
            at = idx * step + (rng.random() - 0.5) * 0.006
            v = vel * (0.9 + 0.2 * rng.random())
            if kind == "k":
                add(kick(v), at)
            elif kind == "s":
                add(snare(v), at)
            elif kind == "o":
                add(hat(v, True), at)
            else:
                add(hat(v), at)

    mix = np.tanh(mix * 1.2)
    peak = np.max(np.abs(mix)) or 1.0
    mix *= 0.5 / peak
    fin = min(int(0.6 * sr), n)
    fout = min(int(0.9 * sr), n)
    mix[:fin] *= np.linspace(0, 1, fin)
    mix[-fout:] *= np.linspace(1, 0, fout)
    pcm = (np.clip(mix, -1, 1) * 32767).astype(np.int16)
    with _wave.open(str(out_wav), "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(sr)
        wf.writeframes(pcm.tobytes())


def build_vocab_layer(pairs, end_question=""):
    """End card (founder 2026-12-23): clean vocab table + story question on
    transparent layer; the frame loop rises it from the bottom of the
    viewport and settles it at rest (no blank gap after the story)."""
    M = 100
    VW = W - 2 * M
    x0, x1 = 30, VW - 30
    hf = mv.F("fraunces", 64)
    heading = "Words from the story"
    word_font = mv.F("fraunces", 46)
    ar_font = mv.F("amiri-b", 50)
    row_h = 88
    hy = 64
    rule_y = hy + 112
    top = rule_y + 56
    en_lines, ar_lines = [], []
    qf_en = mv.F("atkinson", 44)
    qf_ar = mv.F("amiri-b", 44)
    en_lh, ar_lh = 62, 64
    qdiv = top + len(pairs) * row_h + 26
    q_h = 0
    if end_question:
        parts = end_question.split(" | ")
        scratch = ImageDraw.Draw(Image.new("RGB", (1, 1)))
        en_lines = mv.wrap(scratch, parts[0].strip(), qf_en, x1 - x0)
        if len(parts) > 1 and parts[1].strip():
            ar_lines = mv.wrap(scratch, parts[1].strip(), qf_ar, x1 - x0)
        q_h = 32 + len(en_lines) * en_lh + (12 + len(ar_lines) * ar_lh if ar_lines else 0)
    card_h = (qdiv + q_h + 24) if end_question else (top + len(pairs) * row_h + 24)
    layer = Image.new("RGBA", (VW, int(card_h)), (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    d.text((VW / 2, hy), heading, font=hf, fill=INK + (255,), anchor="ma")
    d.line([(x0, rule_y), (x1, rule_y)], fill=(193, 180, 150, 255), width=4)
    for i, (w, a) in enumerate(pairs):
        ry = top + i * row_h
        if i > 0:
            d.line([(x0, ry - 14), (x1, ry - 14)], fill=(214, 204, 182, 255), width=3)
        d.text((x0, ry), w, font=word_font, fill=INK + (255,))
        d.text((x1, ry), a, font=ar_font, fill=INK + (255,), anchor="ra")
    if end_question:
        # Founder 2026-12-23: plain English question only — no marker boxes,
        # no Arabic translation line.
        d.line([(x0, qdiv), (x1, qdiv)], fill=(193, 180, 150, 255), width=4)
        qy = qdiv + 32
        cx = VW / 2
        for line in en_lines:
            d.text((cx, qy), line, font=qf_en, fill=INK + (255,), anchor="ma")
            qy += en_lh
    return layer

def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--text", help="passage .txt (paragraphs separated by blank lines)")
    ap.add_argument("--json", help="JSON {title, level, body}")
    ap.add_argument("--demo", action="store_true", help="built-in B1 demo passage")
    ap.add_argument("--title", default="")
    ap.add_argument("--level", default="B1", choices=list(LEVEL_WPM))
    ap.add_argument("--wpm", type=int, default=0,
                    help="reading pace override (words/min; default by level)")
    ap.add_argument("--no-bg-sound", action="store_true",
                    help="keep the reading track silent (default: vocal-percussion loop)")
    ap.add_argument("--vocab", default="",
                    help="end-screen vocab table: 'umbrella=شمسية;bench=مقعد;...' (founder 2026-12-23 creative touch; 4-8 word=arabic pairs; omit for no end screen)")
    ap.add_argument("--end-question", default="",
                    help="story question shown under the vocab table on the end screen, inviting comment answers (founder 2026-12-23)")
    ap.add_argument("--bg-seed", type=int, default=20261222,
                    help="reading-bed rotation seed (founder 2026-12-23: pass a new seed per story; seed%%4 picks variant+tempo from BG_VARIANTS; log it in the pack manifest/status)")
    ap.add_argument("--rate", help="(ignored: reading videos are silent)")
    ap.add_argument("--voice", default="am_michael",
                    help="(ignored: reading videos are silent; word videos use Kokoro, see make_video.py)")
    ap.add_argument("--bg", help="background image under the paper wash")
    ap.add_argument("--date", default="", help="postmark date YYYY-MM-DD (default today)")
    ap.add_argument("--no-tts", action="store_true", help="silent scroll check (3s/10 lines)")
    ap.add_argument("--outro-audio", help="(deprecated: reading videos have no closing "
                    "screen; accepted and ignored)")
    ap.add_argument("--out", help="output mp4 path")
    ap.add_argument("--workdir", default=str(SCRIPT_DIR / "work-reading"))
    args = ap.parse_args()

    if not (args.text or args.json or args.demo):
        ap.error("give --text, --json or --demo")

    title, level, body = load_reading(args)
    _early_vocab = []
    for _chunk in (args.vocab or "").split(";"):
        if "=" in _chunk:
            _w, _a = _chunk.split("=", 1)
            if _w.strip() and _a.strip():
                _early_vocab.append((_w.strip(), _a.strip()))
    work = Path(args.workdir)
    work.mkdir(parents=True, exist_ok=True)
    out = Path(args.out) if args.out else SCRIPT_DIR / "out" / "reading-video.mp4"
    out.parent.mkdir(parents=True, exist_ok=True)
    bg = Path(args.bg) if args.bg else None
    date_str = args.date or body_date(args)

    # --- layout constants (paper identity, fixed header/footer) ---
    M = 100
    CW = W - 2 * M
    VX, VW = M, CW
    font = mv.F("atkinson", 62)
    layer, line_tops, tok_counts, line_widths, space_w, lh, asc = build_text_layer(body, font, VW, title, vocab_words=frozenset(w.lower() for w, _ in _early_vocab))
    text_h = layer.height
    # cumulative token index at each line start
    line_tok_start = []
    _acc = 0
    for c in tok_counts:
        line_tok_start.append(_acc)
        _acc += c
    total_tokens = _acc
    # per-line token pixel widths (for within-line x interpolation)
    scratch = ImageDraw.Draw(Image.new("RGB", (1, 1)))
    line_tok_widths = []
    _ti = 0
    for c in tok_counts:
        if c == 0:
            line_tok_widths.append([])
            continue
        toks_flat = " ".join(body.split("\n\n")).split()
        line_tok_widths.append([scratch.textlength(t, font=font) for t in toks_flat[_ti:_ti + c]])
        _ti += c

    # --- base frame: ground + header + title + footer (static) ---
    canvas = mv.paper_ground_cached(bg)
    d = ImageDraw.Draw(canvas)
    # Title lives in the header where the Caveat signature used to be.
    y0 = mv._paper_header(d, with_counter=level,
                          signature_text=title or None,
                          signature_kind="fraunces" if title else "caveat")
    VY = y0 + 30
    VH = 1500 - VY
    # Credits-style start: the first line enters from the bottom edge and
    # rises as it's read (negative offset = text shifted below the viewport).
    OFF_MIN = 170 - VH
    # Footer without QR/scan text: Keep reading + domain + postmark
    # (postmark in the stamp's place; no QR, no heart in reading videos).
    stamp_s = 262
    stamp_y = H - 104 - stamp_s
    stamp_x = (W - M) - stamp_s
    fy = stamp_y + 20
    d.text((M - 2, fy), "Keep reading.", font=mv.F("caveat", 64), fill=INK)
    d.text((M, fy + 100), "nagdista-dev.github.io/volish", font=mv.F("atkinson", 27), fill=(76, 85, 101))
    import datetime as _dt
    try:
        _pd = _dt.date.fromisoformat(str(date_str)[:10])
    except ValueError:
        _pd = _dt.date.today()
    _layer = Image.new("RGBA", (340, 340), (0, 0, 0, 0))
    _ld = ImageDraw.Draw(_layer)
    _pmr = 132
    _ld.ellipse([170 - _pmr, 170 - _pmr, 170 + _pmr, 170 + _pmr], outline=(158, 80, 70, 204), width=5)
    _ld.ellipse([170 - int(_pmr * 0.83), 170 - int(_pmr * 0.83),
                 170 + int(_pmr * 0.83), 170 + int(_pmr * 0.83)],
                outline=(158, 80, 70, 184), width=3)
    mv.draw_centered(_ld, f"{_pd.day} {_pd.strftime('%b').upper()}",
                     mv.F("atkinson", 40), 170, 170 - 14, (158, 80, 70))
    mv.draw_centered(_ld, str(_pd.year), mv.F("atkinson", 30), 170, 170 + 30, (158, 80, 70))
    mv.draw_centered(_ld, "VOLISH", mv.F("bold", 24), 170, 170 + 68, (158, 80, 70))
    _layer = _layer.rotate(-8, expand=False, resample=Image.BICUBIC)
    # Postmark sits where the QR stamp was (no QR, no heart in reading videos)
    _pmx, _pmy = stamp_x + stamp_s // 2, stamp_y + stamp_s // 2
    canvas.paste(_layer, (int(_pmx - 170), int(_pmy - 170)), _layer)
    base_frame = canvas.copy()

    # --- silent reading pace: virtual token timings at a steady WPM ---
    # No audio at all (founder ruling): the marker advances token by token
    # at a constant pace to guide the eye; scroll never stops.
    stem = work / "reading"
    wpm = args.wpm or LEVEL_WPM.get(level, 140)
    flat_tokens = " ".join(body.split()).split()
    read_dur = max(len(flat_tokens) / wpm * 60.0, 3.0)
    slice_dur = read_dur / max(len(flat_tokens), 1)
    bounds = [(tok, i * slice_dur, slice_dur) for i, tok in enumerate(flat_tokens)]
    speech_dur = read_dur
    vocab_pairs = []
    for _chunk in (args.vocab or "").split(";"):
        if "=" in _chunk:
            _w, _a = _chunk.split("=", 1)
            if _w.strip() and _a.strip():
                vocab_pairs.append((_w.strip(), _a.strip()))
    vocab_pairs = vocab_pairs[:8]
    ext = 2.5
    vocab_dur = (3.8 if args.end_question else 3.5) if vocab_pairs else 0.0
    hold_dur = 0.0 if vocab_pairs else 2.0  # founder 2026-12-23: no blank gap before the end card
    total_dur = round(0.35 + speech_dur + ext + hold_dur + vocab_dur, 3)
    # Founder 2026-12-23: the end card is the story's outro in the SAME
    # continuous scroll (no blank gap): it follows the last story line at
    # the scroll velocity and stops when it reaches its rest position.
    card_gap = 80  # heading rides 80px below the last story line: one continuous scroll, no blank stretch
    off_rest = (text_h - 400) + card_gap
    _v1_0 = (max(float(OFF_MIN), float(text_h - 120)) - OFF_MIN) / max(speech_dur + ext, 0.1)
    scroll_dur = max(speech_dur + ext, (off_rest - OFF_MIN) / _v1_0) if vocab_pairs else (speech_dur + ext)
    if vocab_pairs:
        total_dur = round(0.35 + scroll_dur + 4.0, 3)  # scroll to rest + 4s settled hold
    if args.no_bg_sound:
        mv.run(["ffmpeg", "-y", "-f", "lavfi", "-i", "anullsrc=cl=mono:r=44100",
                "-t", str(total_dur), stem.with_suffix(".wav")])
    else:
        # Human-beatbox background (mouth percussion only, no music):
        # generated rhythm loop under the silent reading, gently normalized.
        _bpm, _variant = BG_VARIANTS[args.bg_seed % 4]
        make_vocal_percussion(total_dur, stem.with_suffix(".wav"),
                              seed=args.bg_seed, bpm=_bpm, variant=_variant)
        stats = mv.measure_loudness(stem.with_suffix(".wav"))
        gain = (min(-23.5 - stats["input_i"], -1.5 - stats["input_tp"])
                if stats["input_i"] > -60 else 0.0)
        if gain > 0.1:
            boosted = work / "reading.boost.wav"
            mv.run(["ffmpeg", "-y", "-i", str(stem.with_suffix(".wav")),
                    "-af", f"volume={gain:.2f}dB", str(boosted)])
            boosted.replace(stem.with_suffix(".wav"))

    # (total duration is computed below, once the scroll phases are known;
    # the padded audio is built right after it.)

    # --- scroll tracking (same velocity-capped tracker as word videos) ---
    # One constant-velocity rise from OFF_MIN (first line at the bottom edge)
    # to off_end (blank paper) across the whole scroll duration, then a hold.
    off_end = max(float(OFF_MIN), float(text_h - 120))
    # One constant-velocity rise for the whole piece (reading + 2.5s exit),
    # then a blank-paper hold, then the optional vocab end screen.
    v1 = (off_end - OFF_MIN) / max(speech_dur + ext, 0.1)
    total = total_dur  # head + reading + exit scroll + hold + vocab end screen
    padded = work / "reading.audio.wav"
    mv.run(["ffmpeg", "-y", "-i", str(stem.with_suffix(".wav")),
            "-af", f"adelay=350,apad=whole_dur={total}",
            "-t", str(total), str(padded)])
    tok_vmax = 1.9 * (total_tokens / max(speech_dur, 0.5)) if total_tokens else 4.0

    def token_at(tp):
        """(line_idx, x_in_line_px, line_top) for fractional token position tp."""
        li = 0
        while li + 1 < len(line_tok_start) and tp >= line_tok_start[li + 1]:
            li += 1
        # blank gap lines share the next text line's start index; skip forward
        while li < len(line_tok_start) and tok_counts[li] == 0 and li + 1 < len(line_tok_start):
            li += 1
        within = min(max(tp - line_tok_start[li], 0.0), tok_counts[li] or 0)
        whole = int(within)
        frac = within - whole
        x = sum(line_tok_widths[li][:whole]) + space_w * whole
        if whole < len(line_tok_widths[li]):
            x += line_tok_widths[li][whole] * frac
        return li, x

    # Soft fade at the viewport's top/bottom edges so lines slide in/out
    # smoothly instead of being hard-clipped by the frame boundary.
    fade_mask = Image.new("L", (VW, VH), 255)
    _fd = ImageDraw.Draw(fade_mask)
    for _fy in range(70):
        _fd.line([(0, _fy), (VW, _fy)], fill=int(255 * _fy / 70))
        _fd.line([(0, VH - 1 - _fy), (VW, VH - 1 - _fy)], fill=int(255 * _fy / 70))

    # (No marker in reading videos — removed by founder ruling: the scroll
    # and the beatbox carry it; text stays plain ink throughout.)

    rise_t = 0.35 + speech_dur + hold_dur  # overlaps the final text exit: no blank gap
    vocab_layer = build_vocab_layer(vocab_pairs, args.end_question) if vocab_pairs else None

    seg = stem.with_suffix(".mp4")
    cmd = ["ffmpeg", "-y", "-f", "image2pipe", "-vcodec", "png",
           "-framerate", str(FPS), "-i", "-",
           "-i", str(padded),
           "-filter_complex",
           f"[0:v]scale={W}:{H},fps={FPS},"
           f"fade=t=out:st={max(total - 0.45, 0):.3f}:d=0.45,format=yuv420p[v]",
           "-map", "[v]", "-map", "1:a", "-t", str(total),
           "-c:v", "libx264", "-preset", "veryfast", "-crf", "20", "-r", str(FPS),
           "-c:a", "aac", "-b:a", "128k", "-ar", "44100", "-movflags", "+faststart",
           str(seg)]
    proc = subprocess.Popen(cmd, stdin=subprocess.PIPE,
                            stdout=subprocess.DEVNULL, stderr=subprocess.PIPE)
    state = {"tp": 0.0, "t": None, "off": float(OFF_MIN)}
    scroll_vmax = 1.4 * v1
    try:
        for i in range(int(math.ceil(total * FPS))):
            t = i / FPS
            # target token position from boundaries (0.35s head delay)
            tt = t - 0.35
            target = 0.0
            for bi, b in enumerate(bounds):
                if tt >= b[1] + b[2]:
                    target = bi + 1.0
                elif tt > b[1]:
                    target = bi + min(1.0, max(0.0, (tt - b[1]) / max(b[2], 0.05)))
                    break
                else:
                    break
            dt = 0.0 if state["t"] is None else max(t - state["t"], 0.0)
            state["t"] = t
            if dt > 0:
                step = max(-tok_vmax * dt, min(tok_vmax * dt, (target - state["tp"]) / 0.16 * dt))
                state["tp"] = min(max(state["tp"] + step, 0.0), float(total_tokens))
            li, cur_x = token_at(state["tp"])
            # Constant-rhythm credits scroll: one linear rise over the whole
            # scroll duration (reading + exit), then a blank-paper hold.
            _prog = min(max((t - 0.35) / max(scroll_dur, 0.1), 0.0), 1.0)
            _off_end_now = off_rest if vocab_pairs else off_end
            target_off = OFF_MIN + (_off_end_now - OFF_MIN) * _prog
            if dt > 0:
                step = max(-scroll_vmax * dt,
                           min(scroll_vmax * dt, (target_off - state["off"]) / 0.16 * dt))
                state["off"] = min(max(state["off"] + step, float(OFF_MIN)), float(off_rest if vocab_pairs else off_end))
            offset = int(round(state["off"]))
            # Story text always drawn first; the end card then rides over
            # the same scroll below it (never cut the story when the card
            # enters — founder 2026-12-23: that cut read as a blank gap).
            frame = base_frame.copy()
            window = layer.crop((0, offset, VW, offset + VH))
            window.putalpha(ImageChops.darker(window.getchannel("A"), fade_mask))
            frame.paste(window, (VX, VY), window)
            if vocab_layer is not None and t >= 0.35:
                cy = int(round(VY + (text_h - 400 + card_gap) - state["off"]))
                if cy < (VY + VH):
                    vis_h = min(vocab_layer.height, (VY + VH) - cy)
                    if vis_h > 0:
                        piece = vocab_layer.crop((0, 0, VW, vis_h))
                        frame.paste(piece, (VX, cy), piece)
            # (No marker strokes in reading videos — plain ink, scroll only.)
            buf = io.BytesIO()
            frame.save(buf, format="PNG")
            proc.stdin.write(buf.getvalue())
        proc.stdin.close()
    except BrokenPipeError:
        pass
    err = proc.stderr.read().decode(errors="replace") if proc.stderr else ""
    if proc.wait() != 0:
        raise SystemExit(err[-3000:])

    # End screen (founder 2026-12-23 creative touch, supersedes the earlier
    # no-closing-screen ruling): vocab table fades in after the blank-paper
    # hold and the piece fades out on it. Without --vocab, ends on the text.
    if seg.resolve() != out.resolve():
        shutil.copyfile(seg, out)
    print(f"\nDONE  {out}  ({mv.probe_duration(out):.1f}s, reading {level}, {total_tokens} tokens)")


def body_date(args):
    import datetime
    return datetime.date.today().isoformat()


if __name__ == "__main__":
    main()
