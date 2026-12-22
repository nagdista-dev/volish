#!/usr/bin/env python3
"""VOLISH TikTok reading videos (second format, D-039): a level-graded passage
over the paper identity — no voice; a generated human-beatbox percussion loop
(mouth sounds only, no music) runs underneath while the text scrolls upward
at a constant rhythm from the bottom like end credits, the marker stroke
drawing word by word at a steady virtual reading pace (WPM by level) to guide
the eye; scrolling continues past the end of the text until the viewport is
blank paper, then it fades out. No closing screen — the piece ends on the text.

Shares the paper ground/header/footer/marker machinery with make_video.py
(the word-video generator in this folder).

Examples (from the repo root):
  python3 tools/tiktok-video/make_reading.py --text passage.txt --title "My Morning" --level B1 --out video.mp4
  python3 tools/tiktok-video/make_reading.py --json reading.json --out video.mp4
  python3 tools/tiktok-video/make_reading.py --demo --out demo.mp4

Requires: Pillow, edge-tts, qrcode, ffmpeg on PATH (see make_video.py).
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


def build_text_layer(body, font, max_w):
    """Render the passage once onto a tall transparent layer; return
    (layer, line_tops, line_token_counts, line_widths, space_w, lh, asc)."""
    lh = int(font.size * 1.52)
    gap = 44
    asc, desc = font.getmetrics()
    scratch = ImageDraw.Draw(Image.new("RGB", (1, 1)))
    lines = []  # (text or None for paragraph gap)
    for para in body.strip().split("\n\n"):
        para = " ".join(para.split())
        if not para:
            continue
        for line in mv.wrap(scratch, para, font, max_w):
            lines.append(line)
        lines.append(None)
    if lines and lines[-1] is None:
        lines.pop()
    pad_top, pad_bottom = 30, 400
    height = pad_top + pad_bottom + sum(gap if t is None else lh for t in lines)
    layer = Image.new("RGBA", (max_w, height), (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    line_tops, tok_counts, line_widths = [], [], []
    space_w = d.textlength(" ", font=font)
    y = pad_top
    for text in lines:
        line_tops.append(y)
        if text is None:
            tok_counts.append(0)
            line_widths.append(0)
            y += gap
            continue
        toks = text.split(" ")
        line_widths.append(d.textlength(text, font=font))
        tok_counts.append(len(toks))
        d.text((0, y), text, font=font, fill=INK + (255,))
        y += lh
    return layer, line_tops, tok_counts, line_widths, space_w, lh, asc


# (Per-line marker strokes are drawn live in the frame loop — see sweep_band.)


def make_vocal_percussion(duration, out_wav):
    """Generate a human-beatbox rhythm track (mouth percussion only: kick /
    snare / hats synthesized from pitch-swept sines and filtered noise —
    no instruments, no melody/music) at 96 BPM with light humanization."""
    import wave as _wave
    import numpy as np

    sr = 44100
    rng = np.random.default_rng(20261222)
    n = int(duration * sr)
    mix = np.zeros(n, dtype=np.float64)
    step = 60.0 / 96 / 4.0  # 16th note at 96 BPM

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
        ev = []
        kicks = [0, 7, 8] if bar % 2 == 0 else [0, 6, 8, 11]
        for s in kicks:
            ev.append((s, "k", 0.95 if s == 0 else 0.8))
        for s in (4, 12):
            ev.append((s, "s", 0.9))
        for s in range(16):
            ev.append((s, "h", 0.5 if s % 4 == 0 else 0.32 if s % 2 == 0 else 0.2))
        ev.append((14, "o", 0.35))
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

    mix = np.tanh(mix * 1.4)
    peak = np.max(np.abs(mix)) or 1.0
    mix *= 0.75 / peak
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
    ap.add_argument("--rate", help="(ignored: reading videos are silent)")
    ap.add_argument("--voice", default="en-US-GuyNeural",
                    help="(ignored: reading videos are silent; word videos keep Aria)")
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
    layer, line_tops, tok_counts, line_widths, space_w, lh, asc = build_text_layer(body, font, VW)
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
    d.text((M, fy + 100), "volish.nagdista.com", font=mv.F("atkinson", 27), fill=(76, 85, 101))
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
    if args.no_bg_sound:
        mv.run(["ffmpeg", "-y", "-f", "lavfi", "-i", "anullsrc=cl=mono:r=44100",
                "-t", str(read_dur), stem.with_suffix(".wav")])
    else:
        # Human-beatbox background (mouth percussion only, no music):
        # generated rhythm loop under the silent reading, gently normalized.
        make_vocal_percussion(read_dur, stem.with_suffix(".wav"))
        stats = mv.measure_loudness(stem.with_suffix(".wav"))
        gain = (min(-19.0 - stats["input_i"], -1.5 - stats["input_tp"])
                if stats["input_i"] > -60 else 0.0)
        if gain > 0.1:
            boosted = work / "reading.boost.wav"
            mv.run(["ffmpeg", "-y", "-i", str(stem.with_suffix(".wav")),
                    "-af", f"volume={gain:.2f}dB", str(boosted)])
            boosted.replace(stem.with_suffix(".wav"))

    # (total duration is computed below, once the scroll phases are known;
    # the padded audio is built right after it.)

    # --- scroll tracking (same velocity-capped tracker as word videos) ---
    # Phase 1: constant-velocity rise from OFF_MIN until the last line rests
    # at the anchor zone. Phase 2: keep rising at the SAME velocity until
    # the viewport is blank paper — so the marker always finishes the last
    # lines while they're still on screen (never scrolled away unmarked).
    off_end = max(float(OFF_MIN), float(text_h - 120))
    anchor_local = int(VH * 0.38)
    _last_li = max((i for i, c in enumerate(tok_counts) if c > 0), default=0)
    anchor_end = min(max(line_tops[_last_li] - anchor_local, OFF_MIN), off_end) \
        if line_tops else float(OFF_MIN)
    v1 = max((anchor_end - OFF_MIN) / max(speech_dur, 0.1), 60.0)
    ext = min(max((off_end - anchor_end) / v1, 0.8), 6.0)
    total = round(0.35 + speech_dur + ext + 0.9, 3)  # head + reading + exit scroll + blank hold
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

    def sweep_band(frame, x, y, w, h, seed, progress):
        """One hand-drawn marker stroke along a line, revealed up to
        `progress` — the same tapered multiply stroke as the hero word,
        cropped to the band's box. Drawn over the text (multiply keeps
        black ink black), so it reads as a marker moving with the voice."""
        if progress <= 0 or w <= 0:
            return
        r = random.Random(seed)
        rx0, ry0 = max(0, int(x) - 24), max(0, int(y) - 24)
        rx1, ry1 = min(W, int(x + w) + 24), min(H, int(y + h) + 24)
        mw, mh = rx1 - rx0, ry1 - ry0
        mask = Image.new("L", (mw, mh), 0)
        ld = ImageDraw.Draw(mask)
        slope = -w * 0.0262
        for (dx, dy, ln, scl, alpha) in ((0, -2.2, 0.95, 0.52, 0.16),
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
            sweep = Image.new("L", (mw, mh), 0)
            ImageDraw.Draw(sweep).rectangle(
                [0, 0, int(x + w * progress) - rx0, mh], fill=255)
            sweep = sweep.filter(ImageFilter.GaussianBlur(8))
            mask = ImageChops.darker(mask, sweep)
        region = frame.crop((rx0, ry0, rx1, ry1))
        multiplied = ImageChops.multiply(region, Image.new("RGB", (mw, mh), MARKC))
        frame.paste(Image.composite(multiplied, region, mask), (rx0, ry0))

    seg = stem.with_suffix(".mp4")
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
            # Constant-rhythm credits scroll in two phases at the SAME
            # velocity: rise while reading, keep rising after the reading
            # ends until the viewport is blank paper.
            if t <= 0.35 + speech_dur:
                _prog = min(max((t - 0.35) / max(speech_dur, 0.1), 0.0), 1.0)
                target_off = OFF_MIN + (anchor_end - OFF_MIN) * _prog
            else:
                target_off = min(anchor_end + v1 * (t - 0.35 - speech_dur), off_end)
            if dt > 0:
                step = max(-scroll_vmax * dt,
                           min(scroll_vmax * dt, (target_off - state["off"]) / 0.16 * dt))
                state["off"] = min(max(state["off"] + step, float(OFF_MIN)), float(off_end))
            offset = int(round(state["off"]))
            frame = base_frame.copy()
            window = layer.crop((0, offset, VW, offset + VH))
            window.putalpha(ImageChops.darker(window.getchannel("A"), fade_mask))
            frame.paste(window, (VX, VY), window)
            # Marker strokes drawing along each visible line as it's read.
            if state["tp"] > 0:
                for li2 in range(len(line_tops)):
                    if tok_counts[li2] == 0:
                        continue
                    top_v = line_tops[li2] - offset
                    if top_v > VH or top_v + lh < 0:
                        continue
                    lp2 = min(max((state["tp"] - line_tok_start[li2]) / tok_counts[li2], 0.0), 1.0)
                    if lp2 <= 0:
                        continue
                    by = VY + top_v + asc - font.size * 0.40
                    sweep_band(frame, VX - 4, by, line_widths[li2] + 8,
                               font.size * 0.62, 101 + li2 * 13, lp2)
            buf = io.BytesIO()
            frame.save(buf, format="PNG")
            proc.stdin.write(buf.getvalue())
        proc.stdin.close()
    except BrokenPipeError:
        pass
    err = proc.stderr.read().decode(errors="replace") if proc.stderr else ""
    if proc.wait() != 0:
        raise SystemExit(err[-3000:])

    # No closing screen for reading videos (founder ruling): the piece ends
    # on the text itself with the standard fade-out.
    if seg.resolve() != out.resolve():
        shutil.copyfile(seg, out)
    print(f"\nDONE  {out}  ({mv.probe_duration(out):.1f}s, reading {level}, {total_tokens} tokens)")


def body_date(args):
    import datetime
    return datetime.date.today().isoformat()


if __name__ == "__main__":
    main()
