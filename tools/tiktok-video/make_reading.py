#!/usr/bin/env python3
"""VOLISH TikTok reading videos (second format, D-039): a level-graded passage
read aloud (male US voice by default) over the paper identity, text scrolling
smoothly upward as it's read with the marker stroke drawing word by word;
no closing screen — the piece ends on the text.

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
import shutil
import subprocess
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageChops

import make_video as mv

W, H, FPS = mv.W, mv.H, mv.FPS
MARKC = (245, 217, 79)
INK = (28, 36, 51)

LEVEL_RATES = {"A1": "-15%", "A2": "-10%", "B1": "-5%",
               "B2": "+0%", "C1": "+5%", "C2": "+10%"}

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


def build_band_mask(lines_count, line_tops, line_widths, font_size, asc, lh, max_w, text_h):
    """Static full-progress marker stroke mask for every text line."""
    mask = Image.new("L", (max_w, text_h), 0)
    d = ImageDraw.Draw(mask)
    band_h = font_size * 0.62
    for i in range(lines_count):
        w = line_widths[i]
        if not w:
            continue
        x = -4
        baseline = line_tops[i] + asc
        y = baseline - font_size * 0.40
        slope = -w * 0.0262
        n = 36
        top, bot = [], []
        for k in range(n + 1):
            t = k / n
            fall = t / 0.14 if t < 0.14 else ((1 - t) / 0.10 if t > 0.9 else 1.0)
            ease = fall * fall * (3 - 2 * fall)
            half = band_h * 0.5 * (0.6 + 0.4 * ease)
            mid = y + band_h * 0.5 + slope * (t - 0.5)
            xx = x + w * t
            top.append((xx, mid - half))
            bot.append((xx, mid + half))
        d.polygon(top + bot[::-1], fill=int(255 * 0.82))
    return mask


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--text", help="passage .txt (paragraphs separated by blank lines)")
    ap.add_argument("--json", help="JSON {title, level, body}")
    ap.add_argument("--demo", action="store_true", help="built-in B1 demo passage")
    ap.add_argument("--title", default="")
    ap.add_argument("--level", default="B1", choices=list(LEVEL_RATES))
    ap.add_argument("--rate", help="TTS rate override (default by level)")
    ap.add_argument("--voice", default="en-US-GuyNeural",
                    help="reading voice (male US by default; word videos keep Aria)")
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
    rate = args.rate or LEVEL_RATES.get(level, "+0%")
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
    band_mask = build_band_mask(len(line_tops), line_tops, line_widths,
                                font.size, asc, lh, VW, text_h)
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
    title_w = 0
    if title:
        _ts = 42
        _tf = mv.F("fraunces", _ts)
        while d.textlength(title, font=_tf) > 520 and _ts > 26:
            _ts -= 2
            _tf = mv.F("fraunces", _ts)
        title_w = d.textlength(title, font=_tf)
    VY = y0 + 30
    VH = 1500 - VY
    # Footer without QR/scan text: Keep reading + domain + postmark; the
    # pulsing heart (drawn per frame) sits where the QR stamp used to be.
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
    _pmx, _pmy = stamp_x - 132 + 24, stamp_y + stamp_s // 2
    canvas.paste(_layer, (int(_pmx - 170), int(_pmy - 170)), _layer)
    heart_cx, heart_cy = stamp_x + stamp_s // 2, stamp_y + stamp_s // 2
    base_frame = canvas.copy()

    # --- audio: whole passage with word boundaries ---
    stem = work / "reading"
    if args.no_tts:
        run_silent = max(3.0, len(line_tops) * 0.45)
        mv.run(["ffmpeg", "-y", "-f", "lavfi", "-i", "anullsrc=cl=mono:r=44100",
                "-t", str(run_silent), stem.with_suffix(".wav")])
        bounds = [(tok, i * 0.35, 0.3) for i, tok in enumerate(" ".join(body.split()).split())]
        speech_dur = run_silent
    else:
        flat = " ".join(body.split())
        h = hashlib.md5(f"{args.voice}|{rate}|{flat}".encode()).hexdigest()[:10]
        mp3 = work / f"tts-reading-{h}.mp3"
        log = work / f"tts-reading-{h}.json"
        if mp3.exists() and mp3.stat().st_size > 0 and log.exists():
            bounds = [(b[0], b[1], b[2]) for b in json.loads(log.read_text())]
        else:
            async def _stream():
                out_bounds = []
                comm = mv.edge_tts.Communicate(flat, args.voice, rate=rate, boundary="WordBoundary")
                with open(mp3, "wb") as fh:
                    async for chunk in comm.stream():
                        if chunk["type"] == "audio":
                            fh.write(chunk["data"])
                        elif chunk["type"] == "WordBoundary":
                            out_bounds.append((chunk["text"], chunk["offset"] / 1e7,
                                               chunk["duration"] / 1e7))
                return out_bounds
            bounds = asyncio.run(_stream())
            log.write_text(json.dumps(bounds))
        mv.run(["ffmpeg", "-y", "-i", str(mp3), "-af", "aresample=44100",
                stem.with_suffix(".wav")])
        stats = mv.measure_loudness(stem.with_suffix(".wav"))
        gain = min(-16.0 - stats["input_i"], -1.5 - stats["input_tp"])
        if gain > 0.1 and stats["input_i"] > -60:
            boosted = work / "reading.boost.wav"
            mv.run(["ffmpeg", "-y", "-i", str(stem.with_suffix(".wav")),
                    "-af", f"volume={gain:.2f}dB", str(boosted)])
            boosted.replace(stem.with_suffix(".wav"))
        speech_dur = mv.probe_duration(stem.with_suffix(".wav"))

    total = round(speech_dur + 0.95, 3)  # 0.35 head + 0.6 tail
    padded = work / "reading.audio.wav"
    mv.run(["ffmpeg", "-y", "-i", str(stem.with_suffix(".wav")),
            "-af", f"adelay=350,apad=whole_dur={total}",
            "-t", str(total), str(padded)])

    # --- scroll tracking (same velocity-capped tracker as word videos) ---
    anchor_local = int(VH * 0.38)
    max_offset = max(0, text_h - VH - 60)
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

    def draw_heart(fd, cx, cy, s, fill):
        # Two lobe circles + tapering triangle: a solid heart silhouette
        # (the parametric curve's polygon fill rasterizes unreliable).
        r = 42 * s
        fd.ellipse([cx - 40 * s - r, cy - 28 * s - r, cx - 40 * s + r, cy - 28 * s + r], fill=fill)
        fd.ellipse([cx + 40 * s - r, cy - 28 * s - r, cx + 40 * s + r, cy - 28 * s + r], fill=fill)
        fd.polygon([(cx - 76 * s, cy - 4 * s), (cx + 76 * s, cy - 4 * s),
                    (cx, cy + 92 * s)], fill=fill)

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
    state = {"tp": 0.0, "t": None, "off": 0.0}
    scroll_vmax = 1.9 * max_offset / max(speech_dur, 0.5) if max_offset > 0 else 60.0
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
            # Continuous scroll: interpolate between line tops by reading
            # progress within the line, then chase it with the same
            # velocity-capped tracker — no per-line jumps.
            if line_tops:
                cnt = tok_counts[li] or 1
                lp = min(max((state["tp"] - line_tok_start[li]) / cnt, 0.0), 1.0)
                next_top = line_tops[li + 1] if li + 1 < len(line_tops) else line_tops[li] + lh
                target_off = min(max(line_tops[li] + (next_top - line_tops[li]) * lp
                                     - anchor_local, 0), max_offset)
            else:
                target_off = 0.0
            if dt > 0:
                step = max(-scroll_vmax * dt,
                           min(scroll_vmax * dt, (target_off - state["off"]) / 0.16 * dt))
                state["off"] = min(max(state["off"] + step, 0.0), float(max_offset))
            offset = int(round(state["off"]))
            frame = base_frame.copy()
            window = layer.crop((0, offset, VW, offset + VH))
            window.putalpha(ImageChops.darker(window.getchannel("A"), fade_mask))
            frame.paste(window, (VX, VY), window)
            # reveal mask: everything above the current point (reading order)
            if state["tp"] > 0:
                reveal = Image.new("L", (VW, VH), 0)
                rd = ImageDraw.Draw(reveal)
                band_top_v = line_tops[li] - offset
                band_bot_v = band_top_v + lh
                rd.rectangle([0, 0, VW, band_bot_v], fill=255)
                rd.rectangle([0, band_top_v, int(cur_x), band_bot_v], fill=255)
                reveal = reveal.filter(ImageFilter.GaussianBlur(18))
                mask_crop = band_mask.crop((0, offset, VW, offset + VH))
                combined = ImageChops.darker(ImageChops.darker(mask_crop, reveal), fade_mask)
                region = frame.crop((VX, VY, VX + VW, VY + VH))
                multiplied = ImageChops.multiply(region, Image.new("RGB", (VW, VH), MARKC))
                frame.paste(Image.composite(multiplied, region, combined), (VX, VY))
            # Animated extras: title underline draws in, heart pulses gently.
            fd = ImageDraw.Draw(frame)
            if title_w:
                tp_ = min(max((t - 0.25) / 1.1, 0.0), 1.0)
                if tp_ > 0:
                    ux0 = (W - M) - title_w
                    fd.rounded_rectangle([ux0, 158, ux0 + title_w * tp_, 170],
                                         radius=6, fill=MARKC)
            _phase = (t % 1.15) / 1.15
            _hs = 1.0 + 0.13 * (0.5 - 0.5 * math.cos(2 * math.tau * _phase))
            draw_heart(fd, heart_cx + 6, heart_cy + 9, _hs, (215, 206, 186))
            draw_heart(fd, heart_cx, heart_cy, _hs, (225, 29, 72))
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
