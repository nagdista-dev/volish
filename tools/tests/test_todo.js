#!/usr/bin/env node
/* tools/tests/test_todo.js — the to-do list store (core/store-todo.js).
   ------------------------------------------------------------------
   The normalizer is the storage boundary: empty titles drop, bad days
   and repeats fall back, finished tasks older than two weeks drop,
   links are kept only in the shape the screen can start. Around it:
   add/save/toggle (with repeat spawning), move within a day, snooze,
   overdue rollover, the seen-once note, today's stats, and todoSync —
   the predicates that tick a linked task off when its activity is
   already done (recall/learn/practice/course), never for quick.

        node tools/tests/test_todo.js        (no dependencies)
   ------------------------------------------------------------------ */
"use strict";
const path = require("path");

let TODAY = "2026-12-20";   // a Sunday
const pad = (n) => String(n).padStart(2, "0");
const keyOf = (dt) => dt.getFullYear() + "-" + pad(dt.getMonth() + 1) + "-" + pad(dt.getDate());
const addTo = (key, n) => { const dt = new Date(key + "T12:00:00"); dt.setDate(dt.getDate() + n); return keyOf(dt); };

global.window = { VS: {} };
global.VS = global.window.VS;
VS.dateKey = (dt) => keyOf(dt instanceof Date ? dt : new Date(dt));
VS.todayKey = () => TODAY;

const state = { todoTasks: [], todoSeen: "" };
VS.store = {
  _state: () => state,
  _save: () => {},
  _flush: async () => true,
};
require(path.join(__dirname, "..", "..", "app", "js", "core", "store-todo.js"));
const VSg = global.window.VS;

let failed = 0;
let cases = 0;
const fail = (msg) => { failed++; console.log("  FAIL  " + msg); };
const eq = (name, got, want) => {
  cases++;
  const a = JSON.stringify(got), b = JSON.stringify(want);
  if (a !== b) fail(name + ": got " + a + ", expected " + b);
};
const ok = (name, cond) => { cases++; if (!cond) fail(name); };

const norm = (tasks, seen) => {
  const st = { todoTasks: tasks, todoSeen: seen };
  VSg.store._normalizeTodoTasks(st);
  return st;
};
const base = (over) => Object.assign({
  id: "tabc123", title: "Learn words", note: "", minutes: 10,
  day: TODAY, repeat: "", done: "", link: null, created: 1000, updated: 2000,
}, over || {});

/* ── _normalizeTodoTasks: the storage boundary ───────────────────── */

eq("normalize missing shelf → []", norm(undefined).todoTasks, []);
eq("normalize non-object entries dropped",
  norm([null, "junk", 42, base({})]).todoTasks.length, 1);
eq("normalize empty title dropped", norm([base({ title: "   " })]).todoTasks, []);
eq("normalize title whitespace collapsed",
  norm([base({ title: "  Learn   10\nwords " })]).todoTasks[0].title, "Learn 10 words");
eq("normalize invalid day falls back to today",
  norm([base({ day: "2026-02-31" })]).todoTasks[0].day, TODAY);
eq("normalize invalid repeat falls back to none",
  norm([base({ repeat: "hourly" })]).todoTasks[0].repeat, "");
eq("normalize minutes clamp into range",
  [norm([base({ minutes: -5 })]).todoTasks[0].minutes,
   norm([base({ minutes: 9999 })]).todoTasks[0].minutes], [0, 480]);
eq("normalize bogus link dropped",
  norm([base({ link: { kind: "recall", href: "https://evil.example" } })]).todoTasks[0].link, null);
eq("normalize course link needs a real lesson id",
  norm([base({ link: { kind: "course", courseId: "c1", videoId: "short", href: "#/courses/c1/watch/short" } })]).todoTasks[0].link, null);
eq("normalize open link kept",
  norm([base({ link: { kind: "open", href: "#/wallet" } })]).todoTasks[0].link,
  { kind: "open", href: "#/wallet" });
const dup = norm([base({}), base({ title: "Second" })]).todoTasks;
eq("normalize duplicate ids: both kept", dup.length, 2);
eq("normalize duplicate ids: first copy keeps the id", dup[0].id, "tabc123");
ok("normalize duplicate ids: second copy regenerated", /^t[A-Za-z0-9_-]+$/.test(dup[1].id) && dup[1].id !== "tabc123");
eq("normalize old finished task dropped (over two weeks)",
  norm([base({ done: addTo(TODAY, -20) })]).todoTasks, []);
eq("normalize recently finished task kept",
  norm([base({ done: addTo(TODAY, -3) })]).todoTasks.length, 1);
eq("normalize todoSeen garbage → empty", norm([], "yesterday").todoSeen, "");
eq("normalize todoSeen real day kept", norm([], TODAY).todoSeen, TODAY);

/* ── Repeat day math ─────────────────────────────────────────────── */

const next = VSg.store._todoNextDay;
eq("daily: tomorrow", next("daily", TODAY), addTo(TODAY, 1));
eq("weekly: same weekday next week", next("weekly", TODAY), addTo(TODAY, 7));
eq("weekdays: Friday → Monday", next("weekdays", "2026-12-18"), "2026-12-21");
eq("weekdays: Sunday → Monday", next("weekdays", "2026-12-20"), "2026-12-21");
eq("weekdays: Wednesday → Thursday", next("weekdays", "2026-12-16"), "2026-12-17");
eq("no repeat: no next day", next("", TODAY), "");

/* ── The day-to-day verbs ────────────────────────────────────────── */

(async () => {
  state.todoTasks = [];
  const a = await VSg.store.todoAdd({ title: "Recall due words", minutes: 5 });
  ok("add returns the task", !!a && a.title === "Recall due words" && a.day === TODAY && a.done === "");
  eq("add with no title is refused", await VSg.store.todoAdd({ title: "  " }), null);
  const b = await VSg.store.todoAdd({ title: "Read a text", day: addTo(TODAY, 1), repeat: "daily" });
  const c = await VSg.store.todoAdd({ title: "Old task", day: addTo(TODAY, -2) });

  eq("save rejects an empty title", (await VSg.store.todoSave(a.id, { title: "" })).ok, false);
  const saved = await VSg.store.todoSave(a.id, { note: "before the bus", minutes: 15 });
  ok("save applies note and minutes", saved.ok && a.note === "before the bus" && a.minutes === 15);

  const d = await VSg.store.todoAdd({ title: "Same day second" });
  ok("move up swaps with the same-day neighbour, skipping other days",
    VSg.store.todoMove(d.id, -1) && state.todoTasks[0] === d && state.todoTasks[state.todoTasks.length - 1] === a);
  eq("move down at the group's end does nothing", VSg.store.todoMove(a.id, 1), false);
  ok("snooze moves an open task", VSg.store.todoSnooze(c.id, addTo(TODAY, 3)) && c.day === addTo(TODAY, 3));

  /* Repeating: finishing lays out tomorrow's copy exactly once. */
  ok("toggle finishes a repeating task", VSg.store.todoToggle(b.id, true) && b.done === TODAY);
  const spawned = state.todoTasks.filter((t) => !t.done && t.title === "Read a text");
  eq("repeat spawns one open copy tomorrow", spawned.map((t) => t.day), [addTo(TODAY, 1)]);
  ok("reopen clears the stamp", VSg.store.todoToggle(b.id, false) && b.done === "");

  /* Stats and rollover read the same day keys the screen groups by. */
  const stats = VSg.store.todoTodayStats(TODAY);
  ok("stats count open today", stats.open >= 1);
  eq("stats overdue excludes the snoozed task", stats.overdue, 0);
  VSg.store.todoSnooze(a.id, addTo(TODAY, -1));
  eq("stats overdue counts yesterday's open task", VSg.store.todoTodayStats(TODAY).overdue, 1);
  eq("rollover moves only overdue tasks to today",
    [VSg.store.todoMoveOverdue(TODAY), a.day], [1, TODAY]);
  VSg.store.todoSeenSet(TODAY);
  eq("seen stamp sticks", VSg.store.todoSeen(), TODAY);

  const gone = await VSg.store.todoRemove(c.id);
  ok("remove returns the task", !!gone && !VSg.store.todoTask(c.id));
  ok("restore puts it back", await VSg.store.todoRestore(gone) && !!VSg.store.todoTask(c.id));

  /* ── todoSync: linked tasks tick themselves off ────────────────── */

  state.todoTasks = [];
  VSg.store.totals = () => ({ due: 3, started: 5, newToday: 0, learnedToday: [] });
  VSg.store.doneToday = () => false;
  VSg.newLeftToday = () => 10;
  VSg.courses = {
    progressFor: () => ({ done: { "dQw4w9WgXcQ": TODAY }, last: "" }),
  };
  const r = await VSg.store.todoAdd({ title: "Recall", link: { kind: "recall", href: "#/recall" } });
  const l = await VSg.store.todoAdd({ title: "Learn", link: { kind: "learn", href: "#/new/cards" } });
  const p = await VSg.store.todoAdd({ title: "Quiz", link: { kind: "practice", mode: "quiz", href: "#/today/quiz" } });
  const course = await VSg.store.todoAdd({ title: "Lesson", link: { kind: "course", courseId: "c1", videoId: "dQw4w9WgXcQ", href: "#/courses/c1/watch/dQw4w9WgXcQ" } });
  const q = await VSg.store.todoAdd({ title: "Quick", link: { kind: "quick", href: "#/quick" } });

  eq("sync leaves everything open while work remains (except the watched lesson)",
    [VSg.store.todoSync(), r.done, l.done, p.done, q.done], [1, "", "", "", ""]);
  ok("sync ticks the watched course lesson", course.done === TODAY);

  VSg.store.totals = () => ({ due: 0, started: 5, newToday: 10, learnedToday: ["borrow"] });
  VSg.newLeftToday = () => 0;
  VSg.store.doneToday = (mode) => mode === "quiz";
  eq("sync ticks recall, learn and the practiced mode", VSg.store.todoSync(), 3);
  ok("quick stays a manual tick", q.done === "" && VSg.store.todoToggle(q.id, true));

  if (failed) {
    console.log("test_todo FAILED (" + failed + " problem(s), " + cases + " cases)");
    process.exit(1);
  }
  console.log("test_todo OK (" + cases + " cases)");
})().catch((e) => {
  console.log("test_todo CRASHED " + ((e && e.stack) || e));
  process.exit(1);
});
