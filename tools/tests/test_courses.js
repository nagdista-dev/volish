#!/usr/bin/env node
/* tools/tests/test_courses.js — VS.courses (core/courses.js):
   catalogue reads over app/data/courses.js, duration formatting,
   progress sanitizing, summary math and the pure progress writes.
   ------------------------------------------------------------------
        node tools/tests/test_courses.js        (no dependencies)

   Expected values are literals from the shipped catalogue (9 lessons,
   7924 seconds total), not recomputed by the formulas under test. */
"use strict";
const path = require("path");
const fs = require("fs");

/* Minimal browser globals for core/vs.js at load time (as test_paths.js). */
const stubEl = () => ({ style: {}, dataset: {}, classList: { add() {}, remove() {}, toggle() {} }, appendChild() {}, remove() {} });
global.window = {
  addEventListener() {},
  matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }),
};
global.matchMedia = global.window.matchMedia;
global.document = {
  addEventListener() {},
  getElementById: () => null,
  querySelector: () => null,
  querySelectorAll: () => [],
  createElement: stubEl,
  body: { classList: { add() {}, remove() {}, toggle() {} }, appendChild() {} },
  head: { appendChild() {} },
  activeElement: null,
};
require(path.join(__dirname, "..", "..", "app", "js", "core", "vs.js"));
global.VS = global.window.VS;
const VS = global.window.VS;

/* The catalogue data file, then the module under test. */
require(path.join(__dirname, "..", "..", "app", "data", "courses.js"));
require(path.join(__dirname, "..", "..", "app", "js", "core", "courses.js"));
const C = VS.courses;
if (!C) {
  console.log("  FAIL  courses module loaded but VS.courses is undefined");
  console.log("courses FAILED: 1/1 (no VS.courses export)");
  process.exit(1);
}

/* ── Harness (as test_paths.js) ──────────────────────────────────── */
let failed = 0, cases = 0;
const fail = (m) => { failed++; console.log("  FAIL  " + m); };
const ok = (name, cond) => { cases++; if (!cond) fail(name); };
const eq = (name, got, want) => {
  cases++;
  if (JSON.stringify(got) !== JSON.stringify(want)) fail(name + ": got " + JSON.stringify(got) + ", expected " + JSON.stringify(want));
};
const runCase = (label, fn) => {
  try { fn(); } catch (e) { cases++; fail(label + " threw: " + ((e && e.message) || e)); }
};

const course = C.byId("conversation-level-1");
const FIRST = "82a1udwePtk";
const SECOND = "v7S1q845FMk";

runCase("catalogue", () => {
  ok("catalogue file exists", fs.existsSync(path.join(__dirname, "..", "..", "app", "data", "courses.js")));
  ok("all() is an array", Array.isArray(C.all()));
  ok("first course found", !!course);
  eq("nine lessons", course.lessons.length, 9);
  eq("first lesson id", course.lessons[0].id, FIRST);
  eq("byId unknown is null", C.byId("nope"), null);
  eq("byId empty is null", C.byId(""), null);
  eq("lessonIndex first", C.lessonIndex(course, FIRST), 0);
  eq("lessonIndex last", C.lessonIndex(course, "zTSv5DIKhB8"), 8);
  eq("lessonIndex unknown", C.lessonIndex(course, "nope-nope"), -1);
  eq("lesson unknown is null", C.lesson(course, "nope-nope"), null);
  eq("total seconds", C.totalSeconds(course), 7924);
  eq("playlist url", C.playlistUrl(course), "https://www.youtube.com/playlist?list=PLp22-4PivYmKp2aC7PI7K0POsf812xLBN");
  eq("playlist url of a tampered id", C.playlistUrl({ playlistId: "PL x" }), "");
  eq("playlist url of nothing", C.playlistUrl(null), "");
  eq("language of instruction stored", course.language, "Arabic");
  eq("channel stored", course.channel, "ZAmericanEnglish");
  eq("channel id stored", course.channelId, "UCHrD4qdeQc1BbpG6EPqDBcA");
});

runCase("second course", () => {
  const ph = C.byId("phonetics-level-1");
  ok("phonetics course found", !!ph);
  eq("seven courses in the catalog", C.all().length, 7);
  eq("fourteen lessons", ph.lessons.length, 14);
  eq("phonetics first lesson", ph.lessons[0].id, "804e5iDYzSc");
  eq("phonetics total seconds", C.totalSeconds(ph), 13772);
  eq("phonetics clock total", C.formatClock(C.totalSeconds(ph)), "3:49:32");
  eq("phonetics language", ph.language, "Arabic");
  eq("phonetics playlist url", C.playlistUrl(ph), "https://www.youtube.com/playlist?list=PLp22-4PivYmIiXGqtQMrfE_tzmqE6r7Tc");
  const sum = C.summary(ph, { done: {}, last: "" });
  eq("phonetics next is first", sum.next && sum.next.id, "804e5iDYzSc");
});

runCase("third course (English-taught)", () => {
  const g = C.byId("learn-english-grammar");
  ok("grammar course found", !!g);
  eq("102 lessons", g.lessons.length, 102);
  eq("grammar first lesson", g.lessons[0].id, "xwlaamKgK0s");
  eq("grammar last lesson", g.lessons[101].id, "jLX9UqIo_kw");
  eq("grammar total seconds", C.totalSeconds(g), 55863);
  eq("grammar clock total", C.formatClock(C.totalSeconds(g)), "15:31:03");
  eq("grammar taught in English", g.language, "English");
  eq("grammar channel", g.channel, "English with Alex · engVid");
  eq("grammar playlist url", C.playlistUrl(g), "https://www.youtube.com/playlist?list=PLrPhmmx5j5b-fI9Ygpc2fPVD8f3aUMwPB");
  eq("grammar preview is capped too", C.displayedLessons(g).length, 20);
  eq("grammar summary counts the preview", C.summary(g, { done: {}, last: "" }).total, 20);
});

runCase("fourth course (BBC series)", () => {
  const b = C.byId("6-minute-english");
  ok("BBC course found", !!b);
  /* 473 playlist entries minus 2 unavailable videos (no title/duration). */
  eq("471 available lessons", b.lessons.length, 471);
  eq("BBC first lesson", b.lessons[0].id, "Xeo5bOP7PFc");
  eq("BBC last lesson", b.lessons[b.lessons.length - 1].id, "CcMhB1DD-Gg");
  eq("BBC total seconds", C.totalSeconds(b), 179855);
  eq("BBC clock total", C.formatClock(C.totalSeconds(b)), "49:57:35");
  eq("BBC taught in English", b.language, "English");
  eq("BBC channel", b.channel, "BBC Learning English");
  eq("BBC playlist url", C.playlistUrl(b), "https://www.youtube.com/playlist?list=PLcetZ6gSk96-FECmH9l7Vlx5VDigvgZpt");
  ok("every lesson has an id, a title and seconds",
    b.lessons.every((l) => C.validVideoId(l.id) && !!l.title && l.seconds > 0));
  /* The in-app preview: only the first 20 lessons are shown here. */
  eq("preview limit", C.PREVIEW_LIMIT, 20);
  eq("displayed slice is 20", C.displayedLessons(b).length, 20);
  eq("displayed slice starts at the first lesson", C.displayedLessons(b)[0].id, "Xeo5bOP7PFc");
  eq("displayed slice ends at lesson 20", C.displayedLessons(b)[19].id, b.lessons[19].id);
  const sum = C.summary(b, { done: {}, last: "" });
  eq("summary counts the preview only", sum.total, 20);
  eq("summary next is the first lesson", sum.next && sum.next.id, "Xeo5bOP7PFc");
  const beyond = C.withDone({}, b.id, b.lessons[20].id, "2026-12-17");
  eq("a mark beyond the preview does not count here",
    C.summary(b, C.progressFor(beyond, b.id)).done, 0);
});

runCase("fifth course (BBC workplace series)", () => {
  const w = C.byId("english-at-work");
  ok("workplace course found", !!w);
  eq("67 lessons", w.lessons.length, 67);
  eq("workplace first lesson", w.lessons[0].id, "Aj-EnsvU5Q0");
  eq("workplace last lesson", w.lessons[66].id, "_48gP7OPnjU");
  eq("workplace total seconds", C.totalSeconds(w), 20195);
  eq("workplace clock total", C.formatClock(C.totalSeconds(w)), "5:36:35");
  eq("workplace taught in English", w.language, "English");
  eq("workplace playlist url", C.playlistUrl(w), "https://www.youtube.com/playlist?list=PLcetZ6gSk969oGvAI0e4_PgVnlGbm64bp");
  eq("workplace preview is capped too", C.displayedLessons(w).length, 20);
});

runCase("sixth course (shadowing series)", () => {
  const s = C.byId("shadowing-repeat-after-me");
  ok("shadowing course found", !!s);
  eq("92 lessons", s.lessons.length, 92);
  eq("shadowing first lesson", s.lessons[0].id, "ymuuj_5QUk8");
  eq("shadowing last lesson", s.lessons[91].id, "IBRNuymHd6M");
  eq("shadowing total seconds", C.totalSeconds(s), 74365);
  eq("shadowing clock total", C.formatClock(C.totalSeconds(s)), "20:39:25");
  eq("shadowing taught in English", s.language, "English");
  eq("shadowing channel", s.channel, "English Coach Chad");
  eq("shadowing playlist url", C.playlistUrl(s), "https://www.youtube.com/playlist?list=PL7D-yPomwvWYugk2-JE8WrGcPh3t72RbP");
  eq("shadowing preview is capped too", C.displayedLessons(s).length, 20);
});

runCase("seventh course (Arabic templates series)", () => {
  const t = C.byId("templates-series");
  ok("templates course found", !!t);
  eq("17 lessons", t.lessons.length, 17);
  eq("templates first lesson", t.lessons[0].id, "NhxrlFAiDPw");
  eq("templates last lesson", t.lessons[16].id, "f42BTDaWgeU");
  eq("templates total seconds", C.totalSeconds(t), 13653);
  eq("templates clock total", C.formatClock(C.totalSeconds(t)), "3:47:33");
  eq("templates taught in Arabic", t.language, "Arabic");
  eq("templates channel", t.channel, "انجليزي شوارع مع samex");
  eq("templates playlist url", C.playlistUrl(t), "https://www.youtube.com/playlist?list=PLOgkvt09hGcbeyO0hoaU1IwntVc_sZhwG");
  eq("under the preview limit, everything shows", C.displayedLessons(t).length, 17);
});

runCase("clock", () => {
  eq("11:10", C.formatClock(670), "11:10");
  eq("17:44", C.formatClock(1064), "17:44");
  eq("2:12:04", C.formatClock(7924), "2:12:04");
  eq("zero is empty", C.formatClock(0), "");
  eq("junk is empty", C.formatClock("x"), "");
  eq("valid id", C.validVideoId(FIRST), true);
  eq("invalid id", C.validVideoId("short"), false);
});

runCase("day keys", () => {
  eq("real day", C.isValidDayKey("2026-12-17"), true);
  eq("leap day", C.isValidDayKey("2024-02-29"), true);
  eq("fake leap day", C.isValidDayKey("2026-02-29"), false);
  eq("month 13", C.isValidDayKey("2026-13-01"), false);
  eq("not a string", C.isValidDayKey(20261217), false);
});

runCase("summary", () => {
  const fresh = C.summary(course, { done: {}, last: "" });
  eq("fresh done", fresh.done, 0);
  eq("fresh percent", fresh.percent, 0);
  eq("fresh next is first", fresh.next && fresh.next.id, FIRST);
  eq("fresh left seconds", fresh.leftSeconds, 7924);
  eq("fresh started", fresh.started, false);
  eq("fresh finished", fresh.finished, false);

  const one = C.summary(course, { done: { [FIRST]: "2026-12-17" }, last: FIRST });
  eq("one done", one.done, 1);
  eq("one percent is 11", one.percent, 11);
  eq("one next is second", one.next && one.next.id, SECOND);
  eq("one left count", one.leftCount, 8);
  eq("one left seconds", one.leftSeconds, 7254);
  eq("one started", one.started, true);

  const outOfOrder = C.summary(course, { done: { "zTSv5DIKhB8": "2026-12-17" }, last: "" });
  eq("next is first unwatched in order", outOfOrder.next && outOfOrder.next.id, FIRST);
});

runCase("progress writes", () => {
  const p0 = {};
  const p1 = C.withDone(p0, course.id, FIRST, "2026-12-17");
  eq("input untouched", p0, {});
  eq("mark stamps the day", p1[course.id].done[FIRST], "2026-12-17");
  eq("mark sets last", p1[course.id].last, FIRST);
  const sum1 = C.summary(course, C.progressFor(p1, course.id));
  eq("after mark done=1", sum1.done, 1);

  const p2 = C.withDone(p1, course.id, FIRST, "2026-12-18");
  eq("unmark removes the stamp", C.progressFor(p2, course.id).done[FIRST], undefined);
  eq("unmark keeps last", C.progressFor(p2, course.id).last, FIRST);

  const bogus = C.withDone(p0, course.id, "bogus-bogus", "2026-12-17");
  eq("bogus lesson changes nothing", bogus, {});
  const bogusCourse = C.withDone(p0, "no-such-course", FIRST, "2026-12-17");
  eq("bogus course changes nothing", bogusCourse, {});
  const badDay = C.withDone(p0, course.id, FIRST, "17/12/2026");
  eq("bad day key does not stamp", C.progressFor(badDay, course.id).done[FIRST], undefined);

  const p3 = C.withLast(p1, course.id, SECOND);
  eq("withLast moves last", C.progressFor(p3, course.id).last, SECOND);
  eq("withLast keeps marks", C.progressFor(p3, course.id).done[FIRST], "2026-12-17");

  eq("withoutCourse clears", C.withoutCourse(p1, course.id), {});
});

runCase("sanitize", () => {
  eq("null progress", C.sanitizeProgress(null), {});
  eq("array progress", C.sanitizeProgress([]), {});
  const dirty = {
    "conversation-level-1": {
      done: { [FIRST]: "2026-12-17", bogus: "2026-12-17", [SECOND]: "not-a-day" },
      last: "bogus",
    },
    "ghost-course": { done: { [FIRST]: "2026-12-17" }, last: FIRST },
  };
  const clean = C.sanitizeProgress(dirty);
  eq("unknown course dropped", clean["ghost-course"], undefined);
  eq("real mark kept", clean[course.id].done[FIRST], "2026-12-17");
  eq("bogus lesson dropped", clean[course.id].done.bogus, undefined);
  eq("bad day dropped", clean[course.id].done[SECOND], undefined);
  eq("bogus last dropped", clean[course.id].last, "");
  eq("progressFor unknown course", C.progressFor(dirty, "ghost-course"), { done: {}, last: "" });
});

console.log("courses: " + (cases - failed) + "/" + cases + " passed");
if (failed) { console.log("courses FAILED: " + failed + "/" + cases); process.exit(1); }
