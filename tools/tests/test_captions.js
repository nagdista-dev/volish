#!/usr/bin/env node
/* tools/tests/test_captions.js — Shadowing-room caption core
   (core/captions.js): segment coercion (worker shape + raw json3),
   per-word timing (real seg offsets vs interpolation), rolling-ASR
   dedupe, chunk cutting, tap-a-word loop ranges, Say-it phrase
   scoring, and SRT/VTT fallback parsing. Fixture shapes mirror
   live captures from the 2026-12-22 spike (manual = one seg per
   event; ASR = per-word tOffsetMs segs + empty window clears).
   ------------------------------------------------------------------
        node tools/tests/test_captions.js        (no dependencies)
   ------------------------------------------------------------------ */
"use strict";
const path = require("path");

global.VS = {};
require(path.join(__dirname, "..", "..", "app", "js", "core", "captions.js"));
const C = VS.captions;

let failed = 0, cases = 0;
const fail = (m) => { failed++; console.log("  FAIL  " + m); };
const eq = (name, got, want) => {
  cases++;
  if (JSON.stringify(got) !== JSON.stringify(want)) {
    fail(name + ": got " + JSON.stringify(got) + ", expected " + JSON.stringify(want));
  }
};
const ok = (name, cond) => { cases++; if (!cond) fail(name); };
const near = (name, got, want, tol) => {
  cases++;
  if (!(typeof got === "number" && Math.abs(got - want) <= (tol == null ? 0.011 : tol))) {
    fail(name + ": got " + got + ", expected ~" + want);
  }
};

/* ── coerceSegments: garbage in, empty out, never throws ────────── */
eq("null coerces to []", C.coerceSegments(null), []);
eq("non-array coerces to []", C.coerceSegments("nope"), []);
eq("junk items dropped", C.coerceSegments([null, 42, {}, { start: "x" }, { text: "no time" }]), []);

/* Worker shape with word hints: hint times rule, ends chain on. */
const wseg = C.coerceSegments([
  { start: 1, dur: 2, text: "Hello brave world", words: [{ w: "Hello", t: 1 }, { w: "brave", t: 2 }, { w: "world", t: 2.6 }] },
]);
eq("worker shape: one segment", wseg.length, 1);
eq("worker shape: word texts", wseg[0].words.map((x) => x.w), ["Hello", "brave", "world"]);
eq("worker shape: word starts from hints", wseg[0].words.map((x) => x.start), [1, 2, 2.6]);
eq("worker shape: word ends chain to segment end", wseg[0].words.map((x) => x.end), [2, 2.6, 3]);

/* No hints: interpolation by character length across the segment.
   "aa bbb cc" is 9 chars incl. spaces over 3s: aa@0, bbb@1, cc@2.33. */
const iseg = C.coerceSegments([{ start: 0, dur: 3, text: "aa bbb cc" }]);
near("interpolated word 1 start", iseg[0].words[0].start, 0);
near("interpolated word 2 start", iseg[0].words[1].start, 1);
near("interpolated word 3 start", iseg[0].words[2].start, 2.33);
near("interpolated last word end = segment end", iseg[0].words[2].end, 3);

/* Raw json3, manual style: one seg, no offsets (interpolated). */
const jman = C.coerceSegments([
  { tStartMs: 4220, dDurationMs: 1180, segs: [{ utf8: "This is a 3." }] },
]);
eq("json3 manual: start seconds", jman[0].start, 4.22);
eq("json3 manual: text joined", jman[0].text, "This is a 3.");
eq("json3 manual: four words", jman[0].words.length, 4);
near("json3 manual: first word at event start", jman[0].words[0].start, 4.22);
near("json3 manual: last word ends at event end", jman[0].words[3].end, 5.4);

/* Raw json3, ASR style: per-word seg offsets are real timings. */
const jasr = C.coerceSegments([
  { tStartMs: 4280, dDurationMs: 4080, segs: [{ utf8: "This ", tOffsetMs: 0 }, { utf8: "is ", tOffsetMs: 480 }, { utf8: "a ", tOffsetMs: 680 }, { utf8: "three.", tOffsetMs: 720 }] },
  { tStartMs: 6830, dDurationMs: 1530, segs: [{ utf8: "\n" }] },
]);
eq("json3 ASR: empty clear event dropped", jasr.length, 1);
eq("json3 ASR: word starts from seg offsets", jasr[0].words.map((x) => x.start), [4.28, 4.76, 4.96, 5]);
eq("json3 ASR: last word end = event end", jasr[0].words[3].end, 8.36);

/* Ordering + cap. */
const unsorted = C.coerceSegments([
  { start: 5, dur: 1, text: "second" },
  { start: 1, dur: 1, text: "first" },
]);
eq("segments sorted by start", unsorted.map((s) => s.text), ["first", "second"]);
const many = C.coerceSegments(Array.from({ length: 4001 }, (_, i) => ({ start: i, dur: 0.5, text: "w" + i })));
eq("segment cap is 4000", many.length, 4000);

/* ── dedupeRolling ──────────────────────────────────────────────── */
/* Rolling window (overlapping events re-saying a growing line)
   collapses to the longest form, first-appearance times kept. */
const rolled = C.dedupeRolling(C.coerceSegments([
  { start: 0, dur: 2, text: "hello everyone" },
  { start: 0.5, dur: 2.5, text: "hello everyone welcome" },
  { start: 1, dur: 3, text: "hello everyone welcome to the show" },
  { start: 4.5, dur: 2, text: "this is next" },
]));
eq("rolling window collapses", rolled.map((s) => s.text), ["hello everyone welcome to the show", "this is next"]);
near("rolling keeps first word time", rolled[0].words[0].start, 0);
near("rolling extends duration to last window end", rolled[0].start + rolled[0].dur, 4);

/* Manual cues (sequential, non-overlapping) pass through untouched,
   including a legitimately repeated word on its own cue. */
const manualSegs = C.coerceSegments([
  { start: 0, dur: 1, text: "Yes." },
  { start: 1.5, dur: 1, text: "Yes." },
  { start: 3, dur: 2, text: "And I want you to take a moment to appreciate how" },
  { start: 5, dur: 2.4, text: "crazy it is that brains can do this so effortlessly." },
]);
eq("manual cues untouched by dedupe", C.dedupeRolling(manualSegs).map((s) => s.text), manualSegs.map((s) => s.text));

/* ASR json3 fragments (sequential, non-overlapping) also untouched. */
const frags = C.coerceSegments([
  { tStartMs: 4280, dDurationMs: 4080, segs: [{ utf8: "This is a three. " }, { utf8: "It's sloppily written", tOffsetMs: 1520 }] },
  { tStartMs: 6840, dDurationMs: 4400, segs: [{ utf8: "and rendered at an extremely low" }] },
]);
eq("ASR fragments untouched by dedupe", C.dedupeRolling(frags).length, 2);

/* ── chunkSegments ──────────────────────────────────────────────── */
const sentenceChunks = C.chunkSegments(C.coerceSegments([
  { start: 0, dur: 2, text: "Hello there." },
  { start: 2, dur: 2, text: "How are you?" },
]));
eq("sentence end cuts the chunk", sentenceChunks.map((c) => c.text), ["Hello there.", "How are you?"]);

const gapChunks = C.chunkSegments(C.coerceSegments([
  { start: 0, dur: 2, text: "we were talking about" },
  { start: 3.5, dur: 2, text: "the weather today" },
]));
eq("a >=700ms gap cuts mid-sentence", gapChunks.map((c) => c.text), ["we were talking about", "the weather today"]);

const longWords = "one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen";
const capChunks = C.chunkSegments(C.coerceSegments([{ start: 0, dur: 6, text: longWords }]));
eq("word cap cuts at 12", capChunks.map((c) => c.words.length), [12, 3]);
eq("chunk words carry their times", capChunks[1].words[0].start > capChunks[0].words[0].start, true);

const slowSeg = C.coerceSegments([
  { start: 0, dur: 10, text: "alpha bravo charlie delta echo foxtrot golf hotel india juliet", words: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((i) => ({ w: "x", t: i })) },
]);
const durChunks = C.chunkSegments(slowSeg);
eq("duration cap cuts at >=7s", durChunks[0].words.length, 7);
eq("empty input chunks to []", C.chunkSegments([]), []);

/* ── loopRangeAt (tap-a-word) ───────────────────────────────────── */
const LC = [
  { start: 0, end: 4, text: "one two three", words: [] },
  { start: 4.5, end: 9, text: "four five six seven", words: [] },
  { start: 9.5, end: 12, text: "eight nine", words: [] },
];
eq("tap mid-chunk loops to chunk end", C.loopRangeAt(LC, 1), { start: 1, end: 4, index: 0 });
eq("tap near chunk end extends to next chunk", C.loopRangeAt(LC, 3.8), { start: 3.8, end: 9, index: 0 });
eq("tap in last chunk never extends past it", C.loopRangeAt(LC, 11.5), { start: 11.5, end: 12, index: 2 });
eq("tap in a gap lands on the next chunk", C.loopRangeAt(LC, 4.2), { start: 4.5, end: 9, index: 1 });
eq("tap before the first chunk clamps to it", C.loopRangeAt(LC, -5), { start: 0, end: 4, index: 0 });
eq("no chunks loops nowhere", C.loopRangeAt([], 3), null);

/* ── scorePhrase (Say it) ───────────────────────────────────────── */
const exact = C.scorePhrase("What did you do at the weekend?", "what did you do at the weekend");
eq("exact phrase scores 100", exact.score, 100);
eq("exact marks all right", exact.marks.map((m) => m.result), ["right", "right", "right", "right", "right", "right", "right"]);
const missing = C.scorePhrase("what did you do", "what you do");
eq("one missing word marks in place", missing.marks.map((m) => m.result), ["right", "missed", "right", "right"]);
eq("one missing word of four scores 75", missing.score, 75);
eq("extra heard words are ignored", C.scorePhrase("what did you do", "well! what did you and the dog do").score, 100);
eq("wrong order does not match ahead", C.scorePhrase("what did you", "do you what").score, 33);
eq("empty heard scores 0", C.scorePhrase("hello there", "").score, 0);
eq("apostrophes do not punish", C.scorePhrase("I don't know", "i dont know").score, 100);
const musical = C.scorePhrase("♪ Hello world ♪", "hello world");
eq("music symbols are skipped, not missed", musical.marks.map((m) => m.result), ["skip", "right", "right", "skip"]);
eq("music symbols leave the score alone", musical.score, 100);
eq("no target scores 0 without exploding", C.scorePhrase("", "hello").score, 0);

/* ── parseSubtitleFile: SRT + VTT fallback ──────────────────────── */
const srt = C.parseSubtitleFile(
  "1\n00:00:01,000 --> 00:00:03,500\nHello there.\n\n2\n00:00:04,000 --> 00:00:06,000\nHow are you?\n",
  "subs.srt"
);
eq("SRT cue count", srt.length, 2);
eq("SRT first cue start", srt[0].start, 1);
eq("SRT first cue text", srt[0].text, "Hello there.");
eq("SRT words interpolated", srt[0].words.length, 2);

const vtt = C.parseSubtitleFile(
  "WEBVTT\n\nintro-cue\n00:01.500 --> 00:03.000 align:start\n<hi>Welcome back.</hi>\n",
  "subs.vtt"
);
eq("VTT cue count", vtt.length, 1);
eq("VTT start seconds", vtt[0].start, 1.5);
eq("VTT text strips tags", vtt[0].text, "Welcome back.");

eq("garbage file parses to []", C.parseSubtitleFile("not subtitles at all", "x.srt"), []);

/* ── parseCaptionsAnswer + fetchCaptions guards ─────────────────── */
const ansOk = C.parseCaptionsAnswer(200, JSON.stringify({
  videoId: "dQw4w9WgXcQ", title: "Some title", durationSec: 213,
  track: { lang: "en", kind: "manual" },
  segments: [{ start: 1, dur: 2, text: "Hello brave world", words: [{ w: "Hello", t: 1 }] }],
}));
eq("200 answer is ok", ansOk.ok, true);
eq("200 answer carries the title", ansOk.title, "Some title");
eq("200 answer segments are coerced with word times", ansOk.segments[0].words.map((w) => w.start), [1, 1.71, 2.41]);
eq("404 no-captions code", C.parseCaptionsAnswer(404, '{"error":"no-captions"}'), { ok: false, code: "no-captions" });
eq("bare 404 (old worker, no route) is failed, not no-captions", C.parseCaptionsAnswer(404, '{"error":"not found"}'), { ok: false, code: "failed" });
eq("400 too-long code", C.parseCaptionsAnswer(400, '{"error":"too-long"}'), { ok: false, code: "too-long" });
eq("429 is quota", C.parseCaptionsAnswer(429, ""), { ok: false, code: "quota" });
eq("502 is failed", C.parseCaptionsAnswer(502, '{"error":"upstream fetch failed"}'), { ok: false, code: "failed" });
eq("200 with garbage body is failed", C.parseCaptionsAnswer(200, "not json"), { ok: false, code: "failed" });

/* fetchCaptions must refuse before any network: bad id, and (in this
   Node harness) a missing reader. Both resolve {code:"failed"}. */
Promise.all([C.fetchCaptions("not-an-id!"), C.fetchCaptions("dQw4w9WgXcQ")]).then(([bad, noReader]) => {
  eq("fetchCaptions rejects a bad video id without fetching", bad, { ok: false, code: "failed" });
  eq("fetchCaptions fails soft when the reader is unavailable", noReader, { ok: false, code: "failed" });
  console.log("\n" + cases + " cases, " + failed + " failure(s)");
  process.exit(failed ? 1 : 0);
}).catch((e) => {
  console.log("  FAIL  async transport checks threw: " + (e && e.message));
  process.exit(1);
});
