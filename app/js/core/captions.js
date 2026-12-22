/* core/captions.js — the Shadowing room's caption arithmetic.
   ------------------------------------------------------------------
   Pure functions only (pinned in Node by tools/tests/test_captions.js):
   take timed subtitle segments in either shape the room meets —
   the reader worker's normalised segments ({start, dur, text,
   words:[{w,t}]}) or raw YouTube json3 events ({tStartMs,
   dDurationMs, segs:[{utf8, tOffsetMs}]}) — and produce one safe
   segment shape with a time range per word:

       {start, dur, text, words: [{w, start, end}]}

   Word times come from seg offsets when a track carries them
   (auto-generated captions time most words), otherwise they are
   interpolated by character length inside their segment (manual
   captions time whole lines). On top of that: rolling-window
   cleanup for ASR-style overlapping events, cutting segments into
   speakable chunks, the tap-a-word loop range, and word-level
   scoring of a spoken phrase against its target (Say it).

   Nothing here touches the DOM, the network or the store; the
   worker transport (fetchCaptions) and all state live elsewhere. */
(function () {
  "use strict";

  const MAX_SEGMENTS = 4000;
  const round2 = (n) => Math.round(n * 100) / 100;
  const num = (v) => {
    const n = Number(v);
    return Number.isFinite(n) ? n : NaN;
  };
  const collapse = (s) => String(s == null ? "" : s).replace(/\s+/g, " ").trim();
  const splitWords = (text) => collapse(text).split(" ").filter(Boolean);

  /* ── Word time assignment ───────────────────────────────────────
     hints[i] (seconds, may be null) is word i's start when the
     track timed it; the rest spread by character length across
     the segment, which is how a whole-line manual cue times its
     words well enough for tap-to-seek (the room adds a small
     pre-roll before the tapped word). Ends chain to the next
     word's start, the last word ends at the segment end. */
  function assignWordTimes(words, hints, start, dur) {
    const effDur = dur > 0 ? dur : Math.max(0.4, words.length * 0.35);
    const segEnd = start + effDur;
    const total = words.reduce((a, w) => a + w.length, 0) + Math.max(0, words.length - 1);
    let seen = 0;
    let prevStart = start;
    const out = words.map((w, i) => {
      const hint = hints && Number.isFinite(hints[i]) ? hints[i] : NaN;
      let s = Number.isFinite(hint)
        ? Math.min(Math.max(hint, start), segEnd)
        : start + effDur * (total > 0 ? seen / total : 0);
      seen += w.length + 1;
      s = Math.max(round2(s), prevStart);
      prevStart = s;
      return { w, start: s, end: 0 };
    });
    out.forEach((word, i) => {
      word.end = round2(i + 1 < out.length ? Math.max(out[i + 1].start, word.start) : segEnd);
    });
    return { words: out, dur: round2(effDur) };
  }

  /* One raw item (either shape) → intermediate {start, dur, words,
     hints}, or null when it carries no usable words. */
  function normaliseItem(raw) {
    if (!raw || typeof raw !== "object") return null;
    if (Array.isArray(raw.segs)) {
      /* Raw json3 event. */
      const start = num(raw.tStartMs) / 1000;
      if (!Number.isFinite(start) || start < 0) return null;
      const evDur = num(raw.dDurationMs) / 1000;
      const evEnd = start + (evDur > 0 ? evDur : 0);
      const words = [];
      const hints = [];
      raw.segs.forEach((seg, i) => {
        const segWords = splitWords(seg && seg.utf8);
        if (!segWords.length) return;
        const off = num(seg && seg.tOffsetMs);
        const segStart = start + (Number.isFinite(off) && off > 0 ? off / 1000 : 0);
        let segEnd = evEnd;
        for (let j = i + 1; j < raw.segs.length; j++) {
          const noff = num(raw.segs[j] && raw.segs[j].tOffsetMs);
          if (Number.isFinite(noff) && noff > 0) { segEnd = start + noff / 1000; break; }
        }
        if (segWords.length === 1) {
          words.push(segWords[0]);
          hints.push(round2(segStart));
          return;
        }
        const segTotal = segWords.reduce((a, w) => a + w.length, 0) + segWords.length - 1;
        let seen = 0;
        for (const w of segWords) {
          words.push(w);
          hints.push(round2(segStart + Math.max(0, segEnd - segStart) * (segTotal > 0 ? seen / segTotal : 0)));
          seen += w.length + 1;
        }
      });
      if (!words.length) return null;
      return { start: round2(start), dur: round2(evEnd - start), words, hints };
    }
    /* Worker-normalised segment (or an SRT/VTT cue already parsed
       to this shape by parseSubtitleFile below). */
    const start = num(raw.start);
    if (!Number.isFinite(start) || start < 0) return null;
    let words = splitWords(raw.text);
    if (!words.length && Array.isArray(raw.words)) {
      words = raw.words.map((x) => collapse(x && (x.w != null ? x.w : x.text))).filter(Boolean);
    }
    if (!words.length) return null;
    const hints = words.map((_, i) => {
      const h = Array.isArray(raw.words) ? raw.words[i] : null;
      const t = h ? num(h.t != null ? h.t : h.start) : NaN;
      return Number.isFinite(t) ? t : null;
    });
    const dur = num(raw.dur != null ? raw.dur : raw.end != null && Number.isFinite(num(raw.end)) ? num(raw.end) - start : NaN);
    return { start: round2(start), dur: Number.isFinite(dur) ? round2(dur) : 0, words, hints };
  }

  /* coerceSegments(raw) → safe segments, sorted, capped. Never
     throws: a bad item is dropped, never fatal. */
  function coerceSegments(raw) {
    if (!Array.isArray(raw)) return [];
    const out = [];
    for (const item of raw) {
      const n = normaliseItem(item);
      if (!n) continue;
      const timed = assignWordTimes(n.words, n.hints, n.start, n.dur);
      out.push({
        start: n.start,
        dur: timed.dur,
        text: n.words.join(" "),
        words: timed.words,
      });
      if (out.length >= MAX_SEGMENTS) break;
    }
    out.sort((a, b) => a.start - b.start);
    return out;
  }

  const normKey = (text) => collapse(text).toLowerCase();

  /* dedupeRolling(segments) — auto captions sometimes re-say a
     growing window ("hello everyone" → "hello everyone welcome")
     as overlapping events. Collapse those to the longest form,
     keeping first-appearance word times and extending the end.
     Sequential cues never overlap in time, so manual subtitles
     and the worker's already-sequential ASR fragments pass
     through untouched — including a legitimately repeated line. */
  function dedupeRolling(segments) {
    const list = Array.isArray(segments) ? segments : [];
    const out = [];
    for (const seg of list) {
      if (!seg || !Array.isArray(seg.words) || !seg.words.length) continue;
      const clean = {
        start: seg.start,
        dur: seg.dur,
        text: seg.text,
        words: seg.words.map((w) => ({ w: w.w, start: w.start, end: w.end })),
      };
      const last = out[out.length - 1];
      if (last) {
        const lastEnd = last.start + last.dur;
        const overlaps = clean.start < lastEnd - 0.001;
        if (overlaps) {
          const key = normKey(clean.text);
          const lastKey = normKey(last.text);
          if (key && lastKey) {
            if (key === lastKey || lastKey.startsWith(key + " ")) continue;
            if (key.startsWith(lastKey + " ")) {
              const keep = last.words.length;
              clean.words.forEach((w, i) => { if (i < keep) w.start = last.words[i].start; });
              last.text = clean.text;
              last.words = clean.words;
              const cleanEnd = clean.start + clean.dur;
              last.dur = round2(Math.max(last.dur, cleanEnd - last.start));
              continue;
            }
          }
        }
      }
      out.push(clean);
    }
    return out;
  }

  const SENTENCE_END = /[.!?…]+["'”’)\]}]*$/u;

  /* chunkSegments(segments, opts) — cut the word stream into
     speakable chunks. A cut lands after a word when it ends a
     sentence, when the next word starts after a real gap, or when
     the chunk reaches the word/duration caps (defaults: 12 words,
     7 seconds, 700ms gap). Chunk words keep their absolute times
     so tap-a-word can seek inside any chunk. */
  function chunkSegments(segments, opts) {
    const o = Object.assign({ maxWords: 12, maxDur: 7, gapMs: 700 }, opts || {});
    const maxWords = Number.isFinite(Number(o.maxWords)) && Number(o.maxWords) > 0 ? Math.floor(Number(o.maxWords)) : 12;
    const maxDur = Number.isFinite(Number(o.maxDur)) && Number(o.maxDur) > 0 ? Number(o.maxDur) : 7;
    const gapSec = Number.isFinite(Number(o.gapMs)) && Number(o.gapMs) > 0 ? Number(o.gapMs) / 1000 : 0;
    const flat = [];
    (Array.isArray(segments) ? segments : []).forEach((seg) => {
      if (seg && Array.isArray(seg.words)) seg.words.forEach((w) => flat.push(w));
    });
    const chunks = [];
    let cur = [];
    const flush = () => {
      if (!cur.length) return;
      chunks.push({
        start: cur[0].start,
        end: cur[cur.length - 1].end,
        text: cur.map((w) => w.w).join(" "),
        words: cur.slice(),
      });
      cur = [];
    };
    flat.forEach((word, i) => {
      cur.push(word);
      const next = flat[i + 1] || null;
      let cut = SENTENCE_END.test(word.w);
      if (!cut && gapSec > 0 && next && next.start - word.end >= gapSec) cut = true;
      if (!cut && cur.length >= maxWords) cut = true;
      if (!cut && word.end - cur[0].start >= maxDur) cut = true;
      if (cut) flush();
    });
    flush();
    return chunks;
  }

  /* loopRangeAt(chunks, time) — where a tap-a-word loop runs: from
     the tapped moment to its chunk's end, extended to the next
     chunk's end when less than 1.5s would remain (a two-word tail
     loop teaches nothing). A tap in the silence between chunks
     lands on the next chunk; a tap before the first clamps to it. */
  function loopRangeAt(chunks, time) {
    const list = Array.isArray(chunks) ? chunks : [];
    if (!list.length) return null;
    const t = Number.isFinite(Number(time)) ? Number(time) : list[0].start;
    let index = list.findIndex((c) => t < c.end);
    if (index < 0) index = list.length - 1;
    const chunk = list[index];
    if (t < chunk.start) {
      return { start: round2(chunk.start), end: round2(chunk.end), index };
    }
    let end = chunk.end;
    if (chunk.end - t < 1.5 && list[index + 1]) end = list[index + 1].end;
    return { start: round2(t), end: round2(end), index };
  }

  /* scorePhrase(target, heard) — Say-it scoring. Both sides are
     normalised to bare words (case and punctuation stripped,
     apostrophes dropped: "don't" and "dont" are the same word).
     Target words are matched in order against the heard stream;
     extra heard words around them are ignored, so a learner who
     adds a filler word is not punished. Returns 0–100 plus the
     per-word marks the room renders. */
  function normWord(w) {
    return String(w || "")
      .toLowerCase()
      .replace(/[\u2018\u2019]/g, "'")
      .replace(/[^a-z0-9']/g, "")
      .replace(/'/g, "");
  }

  function scorePhrase(targetText, heardText) {
    const target = splitWords(targetText);
    const heard = splitWords(heardText).map(normWord).filter(Boolean);
    const marks = [];
    let ptr = 0;
    let right = 0;
    let countable = 0;
    for (const display of target) {
      const want = normWord(display);
      if (!want) { marks.push({ w: display, result: "skip" }); continue; }
      countable++;
      let found = -1;
      for (let i = ptr; i < heard.length; i++) {
        if (heard[i] === want) { found = i; break; }
      }
      if (found >= 0) { right++; ptr = found + 1; marks.push({ w: display, result: "right" }); }
      else marks.push({ w: display, result: "missed" });
    }
    return {
      score: countable ? Math.round((right / countable) * 100) : 0,
      marks,
      heard: collapse(heardText),
    };
  }

  /* ── Subtitle-file fallback (SRT / WebVTT) ──────────────────────
     For videos whose captions no reader can fetch, the learner's
     own .srt/.vtt file is the way in. One forgiving parser serves
     both: find the "-->" timing line in each blank-line block,
     take the lines after it as the cue text. */
  function parseTimestamp(s) {
    const m = /(\d{1,2}):(\d{2})(?::(\d{2}))?[.,](\d{1,3})/.exec(String(s || ""));
    if (!m) return NaN;
    const hasHours = m[3] != null;
    const h = hasHours ? Number(m[1]) : 0;
    const min = hasHours ? Number(m[2]) : Number(m[1]);
    const sec = hasHours ? Number(m[3]) : Number(m[2]);
    const ms = Number((m[4] + "000").slice(0, 3));
    return h * 3600 + min * 60 + sec + ms / 1000;
  }

  function parseSubtitleFile(text, name) {
    const body = String(text == null ? "" : text).replace(/^\uFEFF/, "");
    const isVtt = /^\s*WEBVTT/.test(body) || /\.vtt$/i.test(String(name || ""));
    const raw = [];
    body.split(/\r?\n\r?\n/).forEach((block) => {
      const lines = block.split(/\r?\n/);
      const at = lines.findIndex((l) => l.includes("-->"));
      if (at < 0) return;
      const m = /^\s*(.+?)\s+-->\s+(.+?)(?:\s+.*)?$/.exec(lines[at]);
      if (!m) return;
      const start = parseTimestamp(m[1]);
      const end = parseTimestamp(m[2]);
      if (!Number.isFinite(start)) return;
      let cue = lines.slice(at + 1).join(" ");
      if (isVtt) cue = cue.replace(/<[^>]+>/g, " ");
      cue = collapse(cue);
      if (!cue) return;
      raw.push({
        start: round2(start),
        dur: Number.isFinite(end) && end > start ? round2(end - start) : 0,
        text: cue,
      });
    });
    return coerceSegments(raw);
  }

  /* ── Reader transport ─────────────────────────────────────────
     One narrow call to the app's one reader (core/votube.js owns
     the URL): GET /captions?video=<id> sends only the validated
     video id. The answer is re-validated through coerceSegments
     before anyone trusts it, and every failure lands on a named
     code the room can speak honestly (no-captions / too-long /
     quota / offline / failed). */
  const VIDEO_RE = /^[0-9A-Za-z_-]{11}$/;
  const CAPTIONS_TIMEOUT_MS = 10000;

  function parseCaptionsAnswer(status, text) {
    let body = null;
    try { body = JSON.parse(String(text || "")); } catch (e) { /* not JSON: failed below */ }
    const errCode = body && typeof body.error === "string" ? body.error : "";
    if (status === 200 && body && Array.isArray(body.segments)) {
      return {
        ok: true,
        videoId: typeof body.videoId === "string" ? body.videoId : "",
        title: typeof body.title === "string" ? body.title : "",
        durationSec: num(body.durationSec) || 0,
        track: {
          lang: body.track && typeof body.track.lang === "string" ? body.track.lang : "",
          kind: body.track && body.track.kind === "asr" ? "asr" : "manual",
        },
        segments: coerceSegments(body.segments),
      };
    }
    if (status === 404 && errCode === "no-captions") return { ok: false, code: "no-captions" };
    if (status === 400 && errCode === "too-long") return { ok: false, code: "too-long" };
    if (status === 429) return { ok: false, code: "quota" };
    return { ok: false, code: "failed" };
  }

  async function fetchCaptions(videoId) {
    if (!VIDEO_RE.test(videoId || "")) return { ok: false, code: "failed" };
    const base = VS.votube && typeof VS.votube.workerBase === "function"
      ? String(VS.votube.workerBase() || "") : "";
    if (!base) return { ok: false, code: "failed" };
    const offlineNow = () => typeof navigator !== "undefined" && navigator.onLine === false;
    if (offlineNow()) return { ok: false, code: "offline" };
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), CAPTIONS_TIMEOUT_MS);
    let resp;
    try {
      resp = await fetch(base + "/captions?video=" + encodeURIComponent(videoId), {
        signal: controller.signal, credentials: "omit", cache: "no-store",
      });
    } catch (e) {
      return { ok: false, code: offlineNow() ? "offline" : "failed" };
    } finally {
      clearTimeout(timer);
    }
    let text = "";
    try { text = await resp.text(); } catch (e) { return { ok: false, code: "failed" }; }
    return parseCaptionsAnswer(resp.status, text);
  }

  VS.captions = {
    MAX_SEGMENTS,
    coerceSegments,
    dedupeRolling,
    chunkSegments,
    loopRangeAt,
    scorePhrase,
    parseSubtitleFile,
    parseCaptionsAnswer,
    fetchCaptions,
  };
})();
