#!/usr/bin/env node
/* tools/tests/test_db.js — the IndexedDB record mapping (core/db.js).
   ------------------------------------------------------------------
   Pure-logic test (no browser, no IndexedDB): state → records →
   state must round-trip exactly — library order, progress, notes,
   wallet, folders, pairs, history, settings — and the flush diff
   must name precisely the records that changed, nothing more.
   Real IndexedDB transactions are covered by opening the built app
   in a browser; this pins the mapping the transactions carry.

       node tools/tests/test_db.js        (no dependencies)
   ------------------------------------------------------------------ */
"use strict";
const path = require("path");

/* The two functions of core/vs.js the mapping leans on, as in vs.js. */
global.VS = {
  wordKey: (word, sense) =>
    (String(word || "").trim() + (sense ? " (" + String(sense).trim() + ")" : ""))
      .toLowerCase().replace(/[’‘]/g, "'").replace(/\s+/g, " "),
};
VS.idOf = (w) => VS.wordKey(w && w.word, w && w.sense) + (w && w.variant ? "~" + String(w.variant).trim() : "");

require(path.join(__dirname, "..", "..", "app", "js", "core", "db.js"));
const db = VS.db;

let failed = 0, cases = 0;
const fail = (msg) => { failed++; console.log("  FAIL  " + msg); };
const eq = (name, got, want) => {
  cases++;
  const a = JSON.stringify(got), b = JSON.stringify(want);
  if (a !== b) fail(name + ": got " + a + ", expected " + b);
};
const ok = (name, cond) => { cases++; if (!cond) fail(name); };

/* A state with one of everything, in the shape core/store.js keeps. */
const state = {
  settings: { sound: true, theme: "night", themeChosen: true, dailyGoal: 50, quizTypes: ["meaning"] },
  streak: { last: "2026-12-08", count: 4 },
  today: { date: "2026-12-09", answered: 12, right: 9, seconds: 540, newWords: 2, met: 1, learned: ["borrow"] },
  done: { "today:quiz": "2026-12-09" },
  best: { match: 42000 },
  readArticles: { "art-1": "2026-12-01" },
  savedArticles: { "art-2": "2026-12-02" },
  lastBackup: "2026-12-01", backupNudgeIgnored: "", communityHiddenAt: "",
  reminder: "9 PM", weekSeen: "2026-12-06", milestone: 5, todoSeen: "2026-12-09",
  library: [
    { word: "borrow", arabic: "يستعير", type: "Verb", added: "2026-11-20", mine: ["Can I borrow it?"], filled: ["arabic"], check: { kind: "spelling", fix: "borrow" } },
    { word: "bank", arabic: "بنك", added: "2026-11-21" },
    { word: "bank", arabic: "ضفة النهر", variant: "ضفه", added: "2026-11-22", trusted: true },
  ],
  words: {
    borrow: [3, "2026-12-10", 5, 1],
    bank: { box: 5, due: "2027-01-08", right: 9, wrong: 0 },   // legacy object form
    "bank~ضفه": [1, "2026-12-09", 1, 2],
  },
  notes: { borrow: "Borrow = آخد. Lend = أدّي." },
  wallet: [
    { id: "resilient", word: "resilient", sentence: "She stayed resilient.", source: "BBC", folder: "general", added: "2026-12-08" },
    { id: "bright", word: "bright", sentence: "A bright idea.", source: "", folder: "shared", added: "2026-12-09", kind: "shared", arabic: "لامع" },
  ],
  walletFolders: [{ id: "general", name: "General" }, { id: "shared", name: "Shared" }, { id: "f1", name: "IELTS" }],
  pairs: [{
    id: "p1", a: "affect", b: "effect", difference: "Affect is usually a verb.",
    aWhen: "When someone changes.", aExample: "Rain affected us.", bWhen: "For a result.",
    bExample: "A good effect.", trap: "Effected as a verb.", wrong: "", right: "", memory: "",
    answer: "difference: …", added: "2026-12-05",
  }],
  noteDocs: [
    { id: "nabc123", title: "First note", body: "<p>Hello <strong>bold</strong></p>", created: 1765000000000, updated: 1765100000000 },
    { id: "ndef456", title: "Second note", body: "<p>Fish &amp; chips</p>", created: 1765200000000, updated: 1765300000000 },
  ],
  todoTasks: [
    { id: "tabc123", title: "Recall due words", note: "", minutes: 5, day: "2026-12-09", repeat: "daily", done: "", link: { kind: "recall", href: "#/recall" }, created: 1765200000000, updated: 1765200000000 },
    { id: "tdef456", title: "Read one article", note: "BBC", minutes: 15, day: "2026-12-10", repeat: "", done: "2026-12-09", link: null, created: 1765210000000, updated: 1765280000000 },
  ],
  shadowVideos: [
    { id: "dQw4w9WgXcQ", title: "Some song", durationSec: 213, trackLang: "en", trackKind: "manual", source: "captions",
      segments: [{ start: 18.64, dur: 3.5, text: "We're no strangers to love", words: [{ w: "We're", start: 18.64, end: 19.4 }, { w: "no", start: 19.4, end: 19.9 }] }],
      createdAt: 1765200000000, updatedAt: 1765400000000,
      progress: { chunk: 3, at: 22.1, rate: 0.75, mode: "repeat", loop: 3, gap: 2, hide: false, done: [0, 1], reps: { 0: 3 }, scores: { 0: 100 } } },
    { id: "aircAruvnKk", title: "Neural networks", durationSec: 1120, trackLang: "en", trackKind: "manual", source: "srt",
      segments: [{ start: 4.22, dur: 1.18, text: "This is a 3.", words: [{ w: "This", start: 4.22, end: 4.71 }] }],
      createdAt: 1765210000000, updatedAt: 1765410000000,
      progress: { chunk: 0, at: 0, rate: 1, mode: "listen", loop: 1, gap: 0, hide: true, done: [], reps: {}, scores: {} } },
  ],
  history: { "2026-12-08": [40, 31, 1800, 3, 2], "2026-12-09": [12, 9, 540, 2, 3] },
  votube: {
    channels: [{ id: "UCabcdefghijklmnopqrstuv", title: "BBC Learning", handle: "bbclearning", lists: ["ielts"], added: "2026-12-01" }],
    lists: [{ id: "ielts", name: "IELTS" }],
    videos: { "UCabcdefghijklmnopqrstuv": [{ id: "dQw4w9WgXcQ", title: "One", published: "2026-12-01T00:00:00+00:00", short: false }] },
    fetchedAt: { "UCabcdefghijklmnopqrstuv": 1234567890 },
    watched: { "dQw4w9WgXcQ": "2026-12-02" },
  },
};

const records = db.toRecords(state);
const back = db.toState(records);

/* Round-trip: the mapping loses nothing the store keeps. */
eq("library order+fields", back.library, state.library);
eq("progress packed (incl. legacy object)", back.words, {
  borrow: [3, "2026-12-10", 5, 1],
  bank: [5, "2027-01-08", 9, 0],
  "bank~ضفه": [1, "2026-12-09", 1, 2],
});
eq("notes", back.notes, state.notes);
eq("wallet order+fields", back.wallet, state.wallet);
eq("folders order", back.walletFolders, state.walletFolders);
eq("pairs (no seq/pairKey leaks)", back.pairs, state.pairs);
eq("noteDocs (no seq leaks)", back.noteDocs, state.noteDocs);
eq("todoTasks (no seq leaks)", back.todoTasks, state.todoTasks);
eq("shadowVideos (no seq leaks)", back.shadowVideos, state.shadowVideos);
eq("history", back.history, state.history);
db.META_KEYS.forEach((k) => eq("meta " + k, back[k], state[k]));
eq("votube meta round-trip", back.votube, state.votube);

/* The record shapes the stores were promised. */
eq("library _id of variant", records.library[2]._id, "bank~ضفه");
eq("library seq", records.library.map((r) => r.seq), [0, 1, 2]);
eq("progress record", records.progress.find((r) => r.id === "bank"),
  { id: "bank", box: 5, due: "2027-01-08", right: 9, wrong: 0 });
eq("noteDoc seq", records.noteDocs.map((r) => r.seq), [0, 1]);
eq("noteDoc record", records.noteDocs[0], Object.assign({}, state.noteDocs[0], { seq: 0 }));
ok("noteDocs is a diff store", db.DIFF_STORES.includes("noteDocs"));
eq("todoTask seq", records.todoTasks.map((r) => r.seq), [0, 1]);
eq("todoTask record", records.todoTasks[1], Object.assign({}, state.todoTasks[1], { seq: 1 }));
ok("todoTasks is a diff store", db.DIFF_STORES.includes("todoTasks"));
eq("shadowVideo seq", records.shadowVideos.map((r) => r.seq), [0, 1]);
eq("shadowVideo record", records.shadowVideos[0], Object.assign({}, state.shadowVideos[0], { seq: 0 }));
ok("shadowVideos is a diff store", db.DIFF_STORES.includes("shadowVideos"));
eq("pairKey on record", records.pairs[0].pairKey, VS.pairKey("affect", "effect"));
ok("pairKey is order-insensitive", VS.pairKey("effect", "affect") === VS.pairKey("affect", "effect"));
ok("meta has settings sentinel", records.meta.some((r) => r.key === "settings"));

/* The diff: nothing changed → nothing to write. */
const acked = db.fingerprintMap(records);
ok("unchanged state → empty diff", db.diffRecords(records, acked).empty);
ok("null acked → everything is a put", !db.diffRecords(records, null).empty);

/* One answer graded → one progress row (+ its today/history rows) moves. */
const graded = JSON.parse(JSON.stringify(state));
graded.words.borrow = [4, "2026-12-23", 6, 1];
graded.today.answered = 13;
graded.history["2026-12-09"] = [13, 10, 560, 2, 3];
const d1 = db.diffRecords(db.toRecords(graded), acked);
eq("grade writes only its progress row", d1.puts.progress.map((r) => r.id), ["borrow"]);
ok("grade writes no library rows", !d1.puts.library);
ok("grade writes changed meta (today)", (d1.puts.meta || []).some((r) => r.key === "today"));
ok("grade writes changed history row", (d1.puts.history || []).some((r) => r.date === "2026-12-09"));
ok("grade deletes nothing", !Object.keys(d1.deletes).length);

/* Editing one paper note → its noteDocs row is put; deleting one → deleted. */
const editedNote = JSON.parse(JSON.stringify(state));
editedNote.noteDocs[0].title = "First note (edited)";
editedNote.noteDocs[0].updated = 1765400000000;
const dNote1 = db.diffRecords(db.toRecords(editedNote), acked);
eq("edit a noteDoc puts only that record", (dNote1.puts.noteDocs || []).map((r) => r.id), ["nabc123"]);
eq("edit a noteDoc record carries the new title",
  dNote1.puts.noteDocs && dNote1.puts.noteDocs[0].title, "First note (edited)");
ok("edit a noteDoc deletes nothing", !Object.keys(dNote1.deletes).length);

const deletedNote = JSON.parse(JSON.stringify(state));
deletedNote.noteDocs = deletedNote.noteDocs.filter((d) => d.id !== "ndef456");
const dNote2 = db.diffRecords(db.toRecords(deletedNote), acked);
eq("delete a noteDoc deletes its row", dNote2.deletes.noteDocs, ["ndef456"]);
ok("delete a noteDoc puts nothing", !dNote2.puts.noteDocs);

/* Ticking one to-do task done → only its row is put; removing → deleted. */
const tickedTodo = JSON.parse(JSON.stringify(state));
tickedTodo.todoTasks[0].done = "2026-12-09";
tickedTodo.todoTasks[0].updated = 1765400000000;
const dTodo1 = db.diffRecords(db.toRecords(tickedTodo), acked);
eq("tick a todoTask puts only that record", (dTodo1.puts.todoTasks || []).map((r) => r.id), ["tabc123"]);
ok("tick a todoTask deletes nothing", !Object.keys(dTodo1.deletes).length);

const deletedTodo = JSON.parse(JSON.stringify(state));
deletedTodo.todoTasks = deletedTodo.todoTasks.filter((t) => t.id !== "tdef456");
const dTodo2 = db.diffRecords(db.toRecords(deletedTodo), acked);
eq("delete a todoTask deletes its row", dTodo2.deletes.todoTasks, ["tdef456"]);
ok("delete a todoTask puts nothing", !dTodo2.puts.todoTasks);

/* A progress tick in one room → only its row moves; removing the
   room deletes its row. (The flush writes the whole record even
   for a progress-only change — one row per room is the unit.) */
const practised = JSON.parse(JSON.stringify(state));
practised.shadowVideos[0].progress.chunk = 7;
practised.shadowVideos[0].progress.scores = { 0: 100, 7: 80 };
practised.shadowVideos[0].updatedAt = 1765500000000;
const dRoom1 = db.diffRecords(db.toRecords(practised), acked);
eq("room progress writes only that room's row", (dRoom1.puts.shadowVideos || []).map((r) => r.id), ["dQw4w9WgXcQ"]);
ok("room progress deletes nothing", !Object.keys(dRoom1.deletes).length);

const leftRoom = JSON.parse(JSON.stringify(state));
leftRoom.shadowVideos = leftRoom.shadowVideos.filter((r) => r.id !== "aircAruvnKk");
const dRoom2 = db.diffRecords(db.toRecords(leftRoom), acked);
eq("delete a room deletes its row", dRoom2.deletes.shadowVideos, ["aircAruvnKk"]);
ok("delete a room puts nothing", !dRoom2.puts.shadowVideos);

/* A field reordered by hand is still the same record. */
const shuffled = JSON.parse(JSON.stringify(records.progress[0]));
const reordered = {};
Object.keys(shuffled).reverse().forEach((k) => { reordered[k] = shuffled[k]; });
records.progress[0] = reordered;
ok("key order does not fake a change", db.diffRecords(records, acked).empty);
records.progress[0] = shuffled;

/* Deleting a word → its library, progress and note rows go. */
const shrunk = JSON.parse(JSON.stringify(state));
shrunk.library = shrunk.library.filter((w) => w.word !== "borrow");
delete shrunk.words.borrow;
delete shrunk.notes.borrow;
const d2 = db.diffRecords(db.toRecords(shrunk), acked);
eq("delete removes library rows", d2.deletes.library, ["borrow"]);
eq("delete removes progress rows", d2.deletes.progress, ["borrow"]);
eq("delete removes note rows", d2.deletes.notes, ["borrow"]);

/* Reset progress → progress/history cleared, library untouched. */
const reset = JSON.parse(JSON.stringify(state));
reset.words = {}; reset.history = {}; reset.notes = {};
const d3 = db.diffRecords(db.toRecords(reset), acked);
ok("reset deletes every progress row", (d3.deletes.progress || []).length === 3);
ok("reset deletes every history row", (d3.deletes.history || []).length === 2);
ok("reset leaves library alone", !d3.puts.library && !d3.deletes.library);

/* kv rows are screen-owned, never derived from state: fingerprints seeded
   from a database load (which includes kv) must never diff as deletions —
   the first flush after boot used to delete the pairs draft this way. */
ok("kv is not a diff store", !db.DIFF_STORES.includes("kv"));
const withKv = Object.assign({}, records, { kv: [{ key: "pairDraft", value: { a: "x" } }] });
ok("kv rows never diff as deletions", db.diffRecords(records, db.fingerprintMap(withKv)).empty);

/* A corrupt progress value (hand-made backup) must not crash the mapping. */
const corrupt = JSON.parse(JSON.stringify(state));
corrupt.words = { x: null };
eq("null progress unpacks to a fresh entry", db.toRecords(corrupt).progress,
  [{ id: "x", box: 0, due: "", right: 0, wrong: 0 }]);

/* The database wears the current name; the legacy name is copy-migrated on open. */
eq("db name is volish, legacy is vocabstudy", [db.DB_NAME, db.LEGACY_DB_NAME], ["volish", "vocabstudy"]);

/* An acked meta row the state no longer carries is deleted on flush. */
const ackedExtra = db.fingerprintMap(records);
ackedExtra.meta.set("futureKey", '"v2"');
eq("unknown acked meta row is deleted", db.diffRecords(records, ackedExtra).deletes.meta, ["futureKey"]);

console.log(failed ? `test_db: ${failed}/${cases} FAILED` : `test_db: all ${cases} checks passed`);
process.exit(failed ? 1 : 0);
