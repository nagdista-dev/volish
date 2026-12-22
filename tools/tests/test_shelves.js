#!/usr/bin/env node
/* tools/tests/test_shelves.js — VS.shelves (core/shelves.js):
   catalogue reads over a fixture VS_SHELVES, live library
   membership, the clean toWord copy, grouped EN/AR search and the
   learner-level-first ordering. The shipped catalogue
   (app/data/shelves.js) is loaded only to prove it parses as an
   array; expected values below are literals from the fixture.
   ------------------------------------------------------------------
        node tools/tests/test_shelves.js        (no dependencies) */
"use strict";
const path = require("path");
const fs = require("fs");

/* Minimal browser globals for core/vs.js at load time (as test_courses.js). */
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

/* The shipped catalogue must at least parse as an array; the fixture
   then replaces it (core/shelves.js reads it live on every call). */
require(path.join(__dirname, "..", "..", "app", "data", "shelves.js"));
const shippedIsArray = Array.isArray(global.window.VS_SHELVES);

const BANK_MONEY = { word: "bank", sense: "money", type: "Noun", level: "A1", ipa: "/bæŋk/", arabic: "بنك", definition: "A place that keeps money safe.", example: "I put my money in the bank.", memory: "A bank keeps money like a safe box.", mistake: { wrong: "I put money on bank.", right: "I put money in the bank.", why: "Use in for a place." }, goes: ["go to the bank"] };
const BANK_RIVER = { word: "bank", sense: "river side", type: "Noun", level: "A1", ipa: "/bæŋk/", arabic: "ضفة النهر", definition: "The land beside a river.", example: "We sat on the bank of the river.", memory: "The river bank is its edge.", mistake: { wrong: "We sat in the bank of the river.", right: "We sat on the bank of the river.", why: "Sit on the edge." }, goes: ["river bank"] };
const APPLE = { word: "apple", sense: "", type: "Noun", level: "A1", ipa: "/ˈæpl/", arabic: "تفاحة", definition: "A round fruit with a core.", example: "She eats an apple every day.", memory: "Apple starts with a — two p's in the middle.", mistake: { wrong: "She eats a apple.", right: "She eats an apple.", why: "Use an before a vowel sound." }, goes: ["apple tree"] };
const ARGUE = { word: "argue", sense: "disagree in words", type: "Verb", level: "B2", ipa: "/ˈɑːrɡjuː/", arabic: "يجادل", definition: "To disagree with someone in words.", example: "They argue about money every week.", memory: "Argue is a loud disagree.", mistake: { wrong: "They argue about to money.", right: "They argue about money.", why: "Argue about a thing, no to." }, goes: ["argue with"] };
global.window.VS_SHELVES = [
  { id: "a1-essentials", title: "A1 essentials", kind: "level", level: "A1", blurb: "Everyday first words.", words: [BANK_MONEY, BANK_RIVER, APPLE] },
  { id: "ielts-core", title: "IELTS Academic core", kind: "exam", level: "", blurb: "Academic words for IELTS.", words: [ARGUE] },
];
require(path.join(__dirname, "..", "..", "app", "js", "core", "shelves.js"));
const S = VS.shelves;
if (!S) {
  console.log("  FAIL  shelves module loaded but VS.shelves is undefined");
  console.log("shelves FAILED: 1/1 (no VS.shelves export)");
  process.exit(1);
}

/* ── Harness (as test_courses.js) ──────────────────────────────────── */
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

runCase("catalogue", () => {
  ok("shelves data file exists", fs.existsSync(path.join(__dirname, "..", "..", "app", "data", "shelves.js")));
  ok("shipped VS_SHELVES is an array (empty between increments is honest)", shippedIsArray);
  eq("all() lists both shelves", S.all().map((s) => s.id), ["a1-essentials", "ielts-core"]);
  eq("byId finds the exam shelf", S.byId("ielts-core").title, "IELTS Academic core");
  eq("byId unknown is null", S.byId("nope"), null);
  eq("byId empty is null", S.byId(""), null);
  eq("entries of unknown shelf is []", S.entries(null), []);
});

runCase("membership", () => {
  eq("empty library: nothing added", S.counts(S.byId("a1-essentials")), { total: 3, added: 0, left: [BANK_MONEY, BANK_RIVER, APPLE] });
  VS.addWords([{ word: "apple", arabic: "تفاحة" }]);
  ok("apple now in library (same word + same meaning)", S.inLibrary(APPLE));
  ok("bank (money) not yet in library", !S.inLibrary(BANK_MONEY));
  const c = S.counts(S.byId("a1-essentials"));
  eq("counts after adding apple", { total: c.total, added: c.added }, { total: 3, added: 1 });
  eq("left keeps both bank senses", c.left.map((e) => e.arabic), ["بنك", "ضفة النهر"]);
  /* Same headword, different meaning is a second library word — the
     river bank must still read as addable after the money bank lands. */
  VS.addWords([S.toWord(BANK_MONEY, S.byId("a1-essentials"))]);
  ok("bank money in library", S.inLibrary(BANK_MONEY));
  ok("bank river still addable (different meaning)", !S.inLibrary(BANK_RIVER));
  eq("totals", S.totals(), { shelves: 2, words: 4, added: 2 });
});

runCase("toWord", () => {
  const w = S.toWord(BANK_MONEY, S.byId("a1-essentials"));
  eq("carries the shelf name as its only tag", w.tags, ["A1 essentials"]);
  eq("fields carried across", [w.word, w.sense, w.type, w.level, w.ipa, w.definition], ["bank", "money", "Noun", "A1", "/bæŋk/", "A place that keeps money safe."]);
  w.goes.push("MUTATED");
  w.mistake.wrong = "MUTATED";
  eq("catalogue entry untouched by mutation", [BANK_MONEY.goes.length, BANK_MONEY.mistake.wrong], [1, "I put money on bank."]);
  eq("no shelf: no tags", S.toWord(APPLE, null).tags, []);
});

runCase("search", () => {
  eq("english headword fragment finds both bank senses", S.search("ban").map((g) => g.entries.map((e) => e.arabic)), [["بنك", "ضفة النهر"]]);
  eq("arabic query finds its gloss only", S.search("بنك").map((g) => g.entries.map((e) => e.word)), [["bank"]]);
  eq("arabic folded query (ال prefix) still matches", S.search("البنك").map((g) => g.entries.map((e) => e.word)), [["bank"]]);
  eq("shelf title returns the whole shelf", S.search("IELTS").map((g) => [g.shelf.id, g.entries.length]), [["ielts-core", 1]]);
  eq("blank query is the full grouped catalogue", S.search("").map((g) => g.entries.length), [3, 1]);
  eq("no match is empty", S.search("zzzz"), []);
});

runCase("ordered", () => {
  eq("no learner level: catalogue order", S.ordered().map((s) => s.id), ["a1-essentials", "ielts-core"]);
  VS.myLevel = () => "B2";
  eq("exam shelf has no level: order kept", S.ordered().map((s) => s.id), ["a1-essentials", "ielts-core"]);
  VS.myLevel = () => "A1";
  eq("learner level shelf first", S.ordered().map((s) => s.id), ["a1-essentials", "ielts-core"]);
});

if (failed) {
  console.log(`shelves FAILED: ${failed}/${cases}`);
  process.exit(1);
}
console.log(`shelves OK (${cases} checks)`);
