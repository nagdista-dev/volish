/* core/courses.js — free YouTube courses: the catalogue reader plus
   pure progress math.
   ------------------------------------------------------------------
   Why this file exists: courses are static catalogue data (a chosen
   playlist copied once into app/data/courses.js as VS_COURSES, the
   same bargain core/paths.js makes with its embedded ROADMAPS), while
   progress is a small per-course record the learner creates on their
   own device (the persisted state key "courseProgress", shape:

       { [courseId]: { done: { [videoId]: "YYYY-MM-DD" }, last: videoId } }

   owned and persisted by core/store.js / core/db.js). This module
   stores nothing and draws nothing: every function takes plain data
   and returns plain data, or a new progress object, so the surface
   runs in node tests with no browser globals beyond the VS namespace
   resolution below (the same pattern as core/paths.js). Dates are
   local "YYYY-MM-DD" day keys passed in by the caller (the view reads
   VS.paths.todayKey()), never built here from a shifting conversion.

     VS.courses.all / byId / lesson / lessonIndex   → catalogue reads
     VS.courses.PREVIEW_LIMIT / displayedLessons    → the in-app preview slice
     VS.courses.playlistUrl                         → the playlist's YouTube address
     VS.courses.totalSeconds / formatClock          → durations
     VS.courses.isValidDayKey                       → day-key check
     VS.courses.sanitizeProgress / progressFor      → saved-state reads
     VS.courses.summary                             → counts, %, next
     VS.courses.withDone / withLast / withoutCourse → progress writes
   ------------------------------------------------------------------ */
(function () {
  "use strict";

  /* vs.js puts the namespace on window.VS; node tests stub a global
     VS. Resolve either, and never reach for stored state at load time. */
  const VS = (typeof globalThis !== "undefined" && globalThis.VS) ||
    (typeof window !== "undefined" && window.VS) || {};
  try { if (typeof globalThis !== "undefined" && !globalThis.VS) globalThis.VS = VS; } catch (e) { /* frozen global */ }
  try { if (typeof window !== "undefined" && !window.VS) window.VS = VS; } catch (e) { /* frozen window */ }

  const VIDEO_RE = /^[0-9A-Za-z_-]{11}$/;

  /* The catalogue arrives as window.VS_COURSES (app/data/courses.js);
     read it at call time, never at load, so a missing data file simply
     means "no courses" instead of a broken screen. */
  function catalogue() {
    const raw = (typeof window !== "undefined" && window.VS_COURSES) ||
      (typeof globalThis !== "undefined" && globalThis.VS_COURSES) || [];
    return Array.isArray(raw) ? raw.filter((c) => c && typeof c.id === "string" && Array.isArray(c.lessons)) : [];
  }

  const all = () => catalogue();

  function byId(id) {
    if (typeof id !== "string" || !id) return null;
    return catalogue().find((c) => c.id === id) || null;
  }

  function lesson(course, videoId) {
    if (!course || !Array.isArray(course.lessons)) return null;
    return course.lessons.find((l) => l && l.id === videoId) || null;
  }

  /* The in-app preview: VOLISH shows only the first PREVIEW_LIMIT
     lessons of a long course (the full playlist stays one tap away on
     YouTube), so a series of hundreds never weighs the page down.
     Progress counts inside this slice; the catalogue totals (lessons,
     seconds) always describe the whole course. */
  const PREVIEW_LIMIT = 20;

  function displayedLessons(course) {
    if (!course || !Array.isArray(course.lessons)) return [];
    return course.lessons.slice(0, PREVIEW_LIMIT);
  }

  function lessonIndex(course, videoId) {
    if (!course || !Array.isArray(course.lessons)) return -1;
    return course.lessons.findIndex((l) => l && l.id === videoId);
  }

  /* The playlist's own YouTube address, only for a real playlist id:
     a malformed catalogue entry builds nothing, never a guessed link. */
  function playlistUrl(course) {
    const id = course && typeof course.playlistId === "string" ? course.playlistId : "";
    return /^PL[0-9A-Za-z_-]+$/.test(id) ? "https://www.youtube.com/playlist?list=" + id : "";
  }

  function totalSeconds(course) {
    if (!course || !Array.isArray(course.lessons)) return 0;
    return course.lessons.reduce((sum, l) => {
      const s = Number(l && l.seconds);
      return sum + (Number.isFinite(s) && s > 0 ? Math.floor(s) : 0);
    }, 0);
  }

  /* "11:10" under an hour, "1:02:03" above; unusable input is "". */
  function formatClock(seconds) {
    const n = Number(seconds);
    if (!Number.isFinite(n) || n <= 0) return "";
    const total = Math.floor(n);
    const s = total % 60;
    const m = Math.floor(total / 60) % 60;
    const h = Math.floor(total / 3600);
    const ss = String(s).padStart(2, "0");
    if (h > 0) return h + ":" + String(m).padStart(2, "0") + ":" + ss;
    return m + ":" + ss;
  }

  /* ── Day keys ──────────────────────────────────────────────────── */

  const isLeapYear = (y) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
  const DAYS_IN_MONTH = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

  function isValidDayKey(key) {
    if (typeof key !== "string") return false;
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(key);
    if (!m) return false;
    const y = Number(m[1]), mo = Number(m[2]), d = Number(m[3]);
    if (mo < 1 || mo > 12 || d < 1) return false;
    const dim = mo === 2 && isLeapYear(y) ? 29 : DAYS_IN_MONTH[mo - 1];
    return d <= dim;
  }

  /* ── Progress sanitizing ─────────────────────────────────────────
     Saved state is learner data (and backups can carry anything):
     only known courses, only their real lesson ids, only real day
     keys survive. Unknown entries drop silently — a course VOLISH no
     longer ships must not wedge the screens that read progress. */

  function sanitizeEntry(course, raw) {
    const entry = { done: {}, last: "" };
    if (!course || !raw || typeof raw !== "object" || Array.isArray(raw)) return entry;
    const done = raw.done && typeof raw.done === "object" && !Array.isArray(raw.done) ? raw.done : {};
    course.lessons.forEach((l) => {
      if (l && isValidDayKey(done[l.id])) entry.done[l.id] = done[l.id];
    });
    if (typeof raw.last === "string" && lesson(course, raw.last)) entry.last = raw.last;
    return entry;
  }

  function sanitizeProgress(raw) {
    const out = {};
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return out;
    catalogue().forEach((course) => {
      if (Object.prototype.hasOwnProperty.call(raw, course.id)) {
        const entry = sanitizeEntry(course, raw[course.id]);
        if (Object.keys(entry.done).length || entry.last) out[course.id] = entry;
      }
    });
    return out;
  }

  function progressFor(raw, courseId) {
    const course = byId(courseId);
    if (!course) return { done: {}, last: "" };
    const clean = sanitizeProgress(raw);
    return clean[courseId] || { done: {}, last: "" };
  }

  /* ── Summary ───────────────────────────────────────────────────── */

  /* Counts inside the displayed slice by default: a long course is
     "finished" here when its preview is watched, and the rest of it
     continues on YouTube (the views say so where it matters). */
  function summary(course, entry) {
    const lessons = displayedLessons(course);
    const doneMap = entry && entry.done && typeof entry.done === "object" ? entry.done : {};
    const total = lessons.length;
    let done = 0, leftSeconds = 0, next = null;
    lessons.forEach((l) => {
      if (l && doneMap[l.id]) done++;
      else {
        if (!next && l) next = l;
        const s = Number(l && l.seconds);
        if (Number.isFinite(s) && s > 0) leftSeconds += Math.floor(s);
      }
    });
    return {
      total,
      done,
      leftCount: total - done,
      leftSeconds,
      percent: total ? Math.round((done / total) * 100) : 0,
      next,
      started: done > 0 || !!(entry && entry.last),
      finished: total > 0 && done >= total,
    };
  }

  /* ── Progress transforms (always new objects, never mutate in) ── */

  function cloneProgress(raw) {
    const clean = sanitizeProgress(raw);
    try { return JSON.parse(JSON.stringify(clean)); } catch (e) { return {}; }
  }

  /* Toggle one lesson watched. `dayKey` is stamped on a fresh mark;
     unmarking removes the stamp. Only real lessons may be recorded:
     a bogus id must never be able to complete a course. */
  function withDone(raw, courseId, videoId, dayKey) {
    const next = cloneProgress(raw);
    const course = byId(courseId);
    if (!course || !lesson(course, videoId)) return next;
    const entry = next[courseId] || { done: {}, last: "" };
    if (entry.done[videoId]) delete entry.done[videoId];
    else if (isValidDayKey(dayKey)) entry.done[videoId] = dayKey;
    entry.last = videoId;
    next[courseId] = entry;
    return next;
  }

  /* Remember where the learner stopped, without marking anything. */
  function withLast(raw, courseId, videoId) {
    const next = cloneProgress(raw);
    const course = byId(courseId);
    if (!course || !lesson(course, videoId)) return next;
    const entry = next[courseId] || { done: {}, last: "" };
    entry.last = videoId;
    next[courseId] = entry;
    return next;
  }

  function withoutCourse(raw, courseId) {
    const next = cloneProgress(raw);
    delete next[courseId];
    return next;
  }

  const validVideoId = (id) => VIDEO_RE.test(typeof id === "string" ? id : "");

  VS.courses = {
    PREVIEW_LIMIT,
    displayedLessons,
    all,
    byId,
    lesson,
    lessonIndex,
    playlistUrl,
    totalSeconds,
    formatClock,
    isValidDayKey,
    sanitizeProgress,
    progressFor,
    summary,
    withDone,
    withLast,
    withoutCourse,
    validVideoId,
  };
})();
