#!/usr/bin/env node
/* tools/tests/test_ui_ar.js — the Arabic UI catalogue (app/data/ui-ar.json)
   and its runtime gate (app/js/core/ui-ar.js + VS.t/msg/uiCount in
   core/vs.js): English is the identity, Arabic appears only in "ar"
   mode, the VS.html quasi-rewrite never touches dynamic values or
   learner content, n=2 uses the dual for every count unit, and the
   catalogue itself carries no bidi controls, presentation forms,
   Arabic-Indic numerals, or the misspelt brand.
       node tools/tests/test_ui_ar.js        (no dependencies)
*/
"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const root = path.resolve(__dirname, "../..");
const messages = require("../../app/data/ui-ar.json");

/* Minimal browser globals for core/vs.js at load time (house style). */
global.window = { VOLISH_AR_MESSAGES: messages, addEventListener() {} };
global.document = {
  documentElement: { dataset: { lang: "en" }, lang: "en", dir: "ltr" },
  addEventListener() {},
  getElementById: () => null,
  querySelector: () => null,
  querySelectorAll: () => [],
  createElement: () => ({ style: {}, classList: { add() {}, remove() {}, toggle() {} }, appendChild() {}, remove() {} }),
  body: { classList: { add() {}, remove() {}, toggle() {} }, appendChild() {} },
  head: { appendChild() {} },
  activeElement: null,
};
require(path.join(root, "app/js/core/vs.js"));
require(path.join(root, "app/js/core/ui-ar.js"));
// The bundle loads ui-ar.js a second time on the built page; it must be a
// no-op then, never wiping the catalogue it already consumed.
require(path.join(root, "app/js/core/ui-ar.js"));
const VS = global.window.VS;
const { t, markup, pageTitle } = global.window.VOLISH_UI;
const chunks = (parts) => Array.from(markup(parts));

/* ── English mode: identity everywhere (existing users stay English). ── */
assert.equal(VS.lang(), "en");
assert.equal(VS.isAr(), false);
assert.equal(t("Backup & move"), "Backup & move");
assert.equal(VS.t("Home"), "Home");
assert.equal(VS.t("constructor"), "constructor");
assert.equal(VS.msg("Learn {words} today.", { words: "2 words" }), "Learn 2 words today.");
assert.equal(VS.msg("Learn {words} today."), "Learn  today.");
assert.equal(VS.uiCount(1, "day"), "1 day");
assert.equal(VS.uiCount(2, "day"), "2 days");
assert.equal(VS.uiCount(5, "word"), "5 words");
assert.equal(VS.uiCount(2, "change"), "2 changes");
assert.equal(pageTitle({ title: () => "Home" }), "Home · VOLISH");
assert.equal(
  String(VS.html`<p aria-label="Close">Close</p>${"Home"}`),
  '<p aria-label="Close">Close</p>Home');
assert.deepEqual(chunks(['<button aria-label="Close">Close</button>']),
  ['<button aria-label="Close">Close</button>']);

/* ── Arabic mode ─────────────────────────────────────────────────────── */
assert.equal(VS.setLang("ar"), "ar");
assert.equal(VS.lang(), "ar");
assert.equal(VS.isAr(), true);
assert.equal(global.window.VOLISH_UI.isAr(), true);
assert.equal(t("Backup & move"), "النسخ الاحتياطي والنقل");
assert.equal(t("a hard word"), "a hard word");
assert.equal(t("constructor"), "constructor");
assert.equal(VS.t("That file is not a VOLISH backup."), "هذا الملف ليس نسخة احتياطية من ڤوليش.");
assert.equal(pageTitle({ title: () => "Home" }), "الرئيسية · VOLISH");
assert.equal(pageTitle({ title: () => "Notes", contentTitle: p => p.title }, { title: "Home" }), "Home · VOLISH");
assert.equal(pageTitle({ title: () => "Notes", contentTitle: () => "" }), t("Notes") + " · VOLISH");
assert.deepEqual(chunks(['<button aria-label="Close" data-title="Close">Close</button>']),
  ['<button aria-label="إغلاق" data-title="Close">إغلاق</button>']);
assert.deepEqual(chunks(['<p lang="en" dir="ltr">', '</p><button>Save</button>']),
  ['<p lang="en" dir="ltr">', '</p><button>حفظ</button>']);
assert.deepEqual(chunks(['<input placeholder="Search your words" value="', '">']),
  ['<input placeholder="ابحث في كلماتك" value="', '">']);
assert.deepEqual(chunks(['<!-- <p>Home</p> --><label>Level &amp; Arabic</label>']),
  ['<!-- <p>Home</p> --><label>المستوى والعربية</label>']);
// Dynamic values pass through the quasi-rewrite untouched, even a
// learner's own "Home" interpolated between quasis.
assert.equal(
  String(VS.html`<p aria-label="Close">Close</p>${"Home"}`),
  '<p aria-label="إغلاق">إغلاق</p>Home');
// Plural rules via Intl.PluralRules("ar"): dual for n=2 on EVERY unit.
for (const unit of ["word", "new word", "minute", "article", "paper note", "answer", "day", "change"]) {
  assert.equal(VS.uiCount(2, unit), messages["count:" + unit + ":two"], unit);
}
assert.equal(VS.uiCount(1, "day"), "1 يوم");
assert.equal(VS.uiCount(5, "day"), "5 أيام");
assert.equal(VS.uiCount(3, "word"), "3 كلمات");
assert.equal(VS.uiCount(11, "day"), "11 يوم");
assert.equal(VS.uiCount(2, "widget"), "2 widgets"); // unknown unit: English plural
// Native language names (the pickers): own-script in BOTH UI languages.
assert.equal(VS.native("native-language:en"), "English");
assert.equal(VS.native("native-language:ar"), "العربية");
assert.equal(VS.native("native-language:ar-note"), "المتابعة بالعربية الفصحى");
assert.equal(VS.native("no-such-key"), "no-such-key");
assert.equal(
  VS.msg("Learn {words} today.", { words: VS.uiCount(2, "new word") }),
  messages["Learn {words} today."].replace("{words}", messages["count:new word:two"]));
assert.equal(VS.t("Choose your language"), "اختر لغتك");
assert.equal(VS.msg("Step {n} of {total}", { n: 2, total: 4 }), "الخطوة 2 من 4");
assert.equal(VS.t("Interface language"), "لغة الواجهة");
// Native names stay own-script even while the UI is Arabic.
assert.equal(VS.native("native-language:en"), "English");
assert.equal(VS.native("native-language:ar"), "العربية");

/* ── Switching back to English restores the identity (cache safe). ───── */
assert.equal(VS.setLang("en"), "en");
assert.equal(VS.t("Home"), "Home");
assert.equal(
  String(VS.html`<p>Home</p>`), "<p>Home</p>"); // no stale Arabic quasi cache
assert.equal(VS.setLang("bogus"), "en"); // only "en" | "ar" survive

/* ── Catalogue hygiene ───────────────────────────────────────────────── */
const BIDI = /[\u200e\u200f\u200c\u200d\u202a-\u202e\u2066-\u2069\u061c]/;
const PRESENTATION = /[\ufb50-\ufbef\ufe70-\ufeff]/;
const ARABIC_INDIC = /[\u0660-\u0669\u06f0-\u06f9]/;
for (const [source, localized] of Object.entries(messages)) {
  assert.ok(localized.length, source);
  assert.deepEqual(localized.match(/\{[a-z]+\}/g)?.sort() || [], source.match(/\{[a-z]+\}/g)?.sort() || [], source);
  assert.ok(!BIDI.test(localized) && !BIDI.test(source), source);
  assert.ok(!PRESENTATION.test(localized), source);
  assert.ok(!ARABIC_INDIC.test(localized), source);
  assert.ok(!localized.includes("ڤولش"), source); // brand is ڤوليش
}
assert.ok(messages["That file is not a VOLISH backup."].includes("ڤوليش"));
// Restored clauses the salvage had dropped (English sources in
// app/404.html, app/offline.html and the page.html static summary).
assert.ok(messages["isn't a page in VOLISH. It may have moved, or the link has a typo. Your words are safe on this device — nothing was lost."].includes("ولم يُفقد شيء"));
assert.ok(messages["You also appear to be offline. Reconnect, then try again — VOLISH is already installed on this device once you've opened it before."].includes("مثبّت بالفعل"));
assert.ok(messages["This page isn't saved on this device yet, so VOLISH can't fetch it right now. Your words and progress are safe — the app works fully offline once it has opened once."].includes("بالكامل"));
assert.ok(messages["VOLISH is a free, open-source English learning workspace for Arabic speakers. Add the words you actually meet, get an English definition, a real example and pronunciation, write a sentence from your life, and recall each word after 1, 3, 7, 14, 30 and 60 days. No account, no ads, and it works offline after the first visit."].includes("1 و3 و7 و14 و30 و60"));

console.log("Arabic UI: en identity, ar labels/attributes/data boundary, dual plurals, msg/uiCount, catalogue hygiene (bidi, numerals, brand) passed.");
