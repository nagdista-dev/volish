#!/usr/bin/env node
/* tools/tests/test_shadow_store.js — saved Shadowing rooms
   (core/store-shadow.js): the normalizer is the storage boundary
   (bad video ids and segment-less records drop, duplicate ids keep
   the later copy, the shelf caps at the newest 60, progress is
   sanitized to known keys/values), around it save/progress/remove
   with their preservation rules (a refetch keeps practice unless
   the caller brought its own progress).
   ------------------------------------------------------------------
        node tools/tests/test_shadow_store.js        (no dependencies)
   ------------------------------------------------------------------ */
"use strict";
const path = require("path");

global.VS = {};
require(path.join(__dirname, "..", "..", "app", "js", "core", "captions.js"));

let saves = 0;
const state = { shadowVideos: [] };
VS.store = {
  _state: () => state,
  _save: () => { saves++; },
};
require(path.join(__dirname, "..", "..", "app", "js", "core", "store-shadow.js"));
const store = VS.store;

let failed = 0, cases = 0;
const fail = (msg) => { failed++; console.log("  FAIL  " + msg); };
const eq = (name, got, want) => {
  cases++;
  const a = JSON.stringify(got), b = JSON.stringify(want);
  if (a !== b) fail(name + ": got " + a + ", expected " + b);
};
const ok = (name, cond) => { cases++; if (!cond) fail(name); };

const room = (over) => Object.assign({
  id: "dQw4w9WgXcQ",
  title: "Some video",
  durationSec: 213,
  trackLang: "en",
  trackKind: "manual",
  source: "captions",
  segments: [{ start: 1, dur: 2, text: "Hello brave world", words: [{ w: "Hello", t: 1 }] }],
  createdAt: 1000,
  updatedAt: 2000,
  progress: { chunk: 2, at: 5, rate: 0.75, mode: "repeat", loop: 3, gap: 2, hide: false, done: [0], reps: { 0: 2 }, scores: { 0: 80 } },
}, over || {});

const norm = (rooms) => {
  const st = { shadowVideos: rooms };
  store._normalizeShadowVideos(st);
  return st.shadowVideos;
};

/* ── _normalizeShadowVideos: the storage boundary ───────────────── */
eq("normalize missing shelf → []", norm(undefined), []);
eq("normalize non-array → []", norm({}), []);
eq("junk records drop (bad id, no segments, not objects)",
  norm([null, "junk", room({ id: "short" }), room({ id: "aircAruvnKk", segments: [] }), 42]).length, 0);

const kept = norm([room({ title: "  Padded title  ", trackKind: "bogus", source: "mars", durationSec: "213" })]);
eq("one valid room kept", kept.length, 1);
eq("title trims", kept[0].title, "Padded title");
eq("bogus trackKind falls back to manual", kept[0].trackKind, "manual");
eq("bogus source falls back to captions", kept[0].source, "captions");
eq("durationSec coerces to a number", kept[0].durationSec, 213);
eq("segments coerced with word times", kept[0].segments[0].words.map((w) => w.start), [1, 1.71, 2.41]);

const dup = norm([
  room({ title: "Older copy", updatedAt: 1000 }),
  room({ title: "Newer copy", updatedAt: 3000 }),
  room({ title: "Oldest copy", updatedAt: 500 }),
]);
eq("duplicate ids collapse to one room", dup.length, 1);
eq("duplicate keeps the later-edited copy", dup[0].title, "Newer copy");

const shelf = norm(Array.from({ length: 61 }, (_, i) =>
  room({ id: "room" + String(i).padStart(7, "0"), updatedAt: 1000 + i })));
eq("shelf caps at 60 rooms", shelf.length, 60);
ok("cap keeps the newest, drops the oldest", !shelf.some((r) => r.id === "room0000000") && shelf.some((r) => r.id === "room0000060"));

/* Progress sanitation at the boundary. */
const messy = norm([room({
  progress: {
    chunk: -3, at: "later", rate: 9, mode: "warp", loop: 4, gap: 9, hide: "yes",
    done: [3, 1, 3, -1, 2.5, "x", 2], reps: { 0: 3, 1: -2, nope: 5, 2: 5000 }, scores: { 0: 150, 1: -5, nope: 50 },
    evil: true,
  },
})])[0];
eq("progress defaults fill behind junk", messy.progress.chunk, 0);
eq("progress at falls back to 0", messy.progress.at, 0);
eq("progress rate clamps to 2", messy.progress.rate, 2);
eq("progress mode falls back to listen", messy.progress.mode, "listen");
eq("progress loop falls back to 3", messy.progress.loop, 3);
eq("progress gap falls back to 2", messy.progress.gap, 2);
eq("progress hide needs a real true", messy.progress.hide, false);
eq("done dedupes, sorts, keeps whole non-negative ints", messy.progress.done, [1, 2, 3]);
eq("reps clamp and drop junk keys", messy.progress.reps, { 0: 3, 1: 0, 2: 999 });
eq("scores clamp to 0..100", messy.progress.scores, { 0: 100, 1: 0 });
eq("unknown progress keys drop", "evil" in messy.progress, false);

/* ── shadowSaveVideo / shadowProgress / shadowRemove ────────────── */
state.shadowVideos = [];
saves = 0;
eq("save rejects a bad video id", store.shadowSaveVideo(room({ id: "nope" })), null);
eq("save rejects a room with no segments", store.shadowSaveVideo(room({ segments: [] })), null);
const saved = store.shadowSaveVideo(room({}));
ok("save returns the stored record", !!saved && saved.id === "dQw4w9WgXcQ");
eq("save queued a flush", saves, 1);
eq("saved room is readable back", store.shadowVideo("dQw4w9WgXcQ"), saved);
eq("unknown video reads null", store.shadowVideo("aircAruvnKk"), null);

/* A refetch of the same video refreshes captions but keeps the
   learner's practice progress (and createdAt). */
const refreshed = store.shadowSaveVideo(room({ title: "New title", segments: [{ start: 0, dur: 1, text: "Fresh words here" }] }));
eq("refetch updates the title", refreshed.title, "New title");
eq("refetch keeps stored progress", refreshed.progress, room({}).progress);
eq("refetch keeps createdAt", refreshed.createdAt, 1000);

/* …unless the caller brought its own progress. */
const ownProgress = { chunk: 9, at: 1, rate: 1, mode: "along", loop: 1, gap: 0, hide: true, done: [], reps: {}, scores: {} };
const replaced = store.shadowSaveVideo(room({ progress: ownProgress }));
eq("caller progress replaces stored progress", replaced.progress.mode, "along");

/* Progress patches merge over the sanitized base, known keys only. */
const patched = store.shadowProgress("dQw4w9WgXcQ", { mode: "repeat", loop: 5, evil: 1, scores: { 4: 42 } });
eq("patch applies", patched.progress.mode, "repeat");
eq("patch keeps untouched fields", patched.progress.hide, true);
eq("patch drops unknown keys", "evil" in patched.progress, false);
eq("patch scores sanitize", patched.progress.scores, { 4: 42 });
eq("progress on an unknown room is null", store.shadowProgress("aircAruvnKk", { chunk: 1 }), null);

/* The shelf cap blocks NEW rooms, never updates to existing ones. */
state.shadowVideos = [];
for (let i = 0; i < 60; i++) store.shadowSaveVideo(room({ id: "room" + String(i).padStart(7, "0") }));
eq("shelf holds 60 saved rooms", store.shadowVideos().length, 60);
eq("a new room is refused at the cap", store.shadowSaveVideo(room({ id: "dQw4w9WgXcQ" })), null);
ok("an existing room still saves at the cap", !!store.shadowSaveVideo(room({ id: "room0000000", title: "Refresh" })));

eq("remove existing room", store.shadowRemove("room0000000"), true);
eq("remove again is false", store.shadowRemove("room0000000"), false);
eq("list shrinks after remove", store.shadowVideos().length, 59);

console.log("\n" + cases + " cases, " + failed + " failure(s)");
process.exit(failed ? 1 : 0);
