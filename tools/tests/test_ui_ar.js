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
// VS.native prefix enforcement (en): only native-language: keys resolve;
// a catalogue UI key handed to native() comes back unchanged.
assert.equal(VS.native("native-language:en"), "English");
assert.equal(VS.native("native-language:ar"), "العربية");
assert.equal(VS.native("Home"), "Home");
assert.equal(global.window.VOLISH_UI.native("Home"), "Home");
assert.equal(VS.native("no-such-key"), "no-such-key");
assert.equal(
  String(VS.html`<p aria-label="Close">Close</p>${"Home"}`),
  '<p aria-label="Close">Close</p>Home');
assert.deepEqual(chunks(['<button aria-label="Close">Close</button>']),
  ['<button aria-label="Close">Close</button>']);
// Task 3 holes: English identity for every new composition/key below.
assert.equal(VS.t("Now"), "Now");
assert.equal(VS.t("Shared with you"), "Shared with you");
assert.equal(VS.t("DONE"), "DONE");
assert.equal(VS.t("NOTE"), "NOTE");
assert.equal(VS.t("WARNING"), "WARNING");
assert.equal(VS.t("ERROR"), "ERROR");
assert.equal(VS.t("Error:"), "Error:");
assert.equal(VS.t("Warning:"), "Warning:");
assert.equal(VS.t("Close notification"), "Close notification");
assert.equal(VS.msg("{count} in a row", { count: VS.uiCount(2, "day") }), "2 days in a row");
assert.equal(VS.msg("{count} in a row", { count: VS.uiCount(3, "day") }), "3 days in a row");
assert.equal(
  VS.msg("{label}, {count} to try again", { label: VS.msg("{current} of {total}", { current: 3, total: 10 }), count: VS.uiCount(2, "attempt") }),
  "3 of 10, 2 attempts to try again");
assert.equal(
  VS.msg("{count} a day · goal {goal}", { count: VS.uiCount(10, "new word"), goal: VS.t("Off") }),
  "10 new words a day · goal Off");
assert.equal(
  VS.msg("{voice} · effects {state}", { voice: VS.t("British"), state: VS.t("on") }),
  "British · effects on");
assert.equal(VS.msg("Level {level}", { level: "B1" }), "Level B1");
assert.equal(VS.msg("Hear {word}", { word: "borrow" }), "Hear borrow");
assert.equal(pageTitle({ title: () => "Shared with you" }), "Shared with you · VOLISH");
assert.equal(pageTitle({ title: () => "Word", contentTitle: () => "Home" }), "Home · VOLISH");
// Batch 2 (2026-12-16 walk): English identity for the ready-step chrome,
// the home stage sentences and the seed-added toast.
assert.equal(VS.t("Your first five words."), "Your first five words.");
assert.equal(VS.t("Everything is set."), "Everything is set.");
assert.equal(VS.t("Five complete cards, ready offline: meaning, example, pronunciation — and the mistake to avoid."), "Five complete cards, ready offline: meaning, example, pronunciation — and the mistake to avoid.");
assert.equal(VS.t("Save these answers and open Home. Your words stay as they are."), "Save these answers and open Home. Your words stay as they are.");
assert.equal(VS.t("A word at your level"), "A word at your level");
assert.equal(VS.t("Skip to content"), "Skip to content");
assert.equal(VS.msg("{count} is waiting.", { count: VS.uiCount(1, "new word") }), "1 new word is waiting.");
assert.equal(VS.msg("{count} are waiting.", { count: VS.uiCount(5, "new word") }), "5 new words are waiting.");
assert.equal(VS.msg("{count} is due.", { count: VS.uiCount(1, "word") }), "1 word is due.");
assert.equal(VS.msg("{count} are due.", { count: VS.uiCount(5, "word") }), "5 words are due.");
assert.equal(VS.msg("Added {words}", { words: VS.uiCount(5, "word") }), "Added 5 words");
assert.equal(VS.t("Its meaning is filling in — then it's ready in Learn."), "Its meaning is filling in — then it's ready in Learn.");
assert.equal(VS.t("Their meanings are filling in — then they're ready in Learn."), "Their meanings are filling in — then they're ready in Learn.");
assert.equal(VS.t("It's waiting for you in Learn."), "It's waiting for you in Learn.");
assert.equal(VS.t("They're waiting for you in Learn."), "They're waiting for you in Learn.");
// Dynamic aria-labels converted to VS.msg (quasi attributes with ${} cannot
// translate): English identity for every converted key.
for (const [k, p, v] of [
  ["Delete “{word}”", "word", "borrow"], ["Hear “{word}” slowly", "word", "borrow"],
  ["Previous word: {word}", "word", "borrow"], ["Next word: {word}", "word", "borrow"],
  ["Correct spelling: {word}", "word", "borrow"],
  ["Rename “{name}”", "name", "My list"], ["Delete “{name}”", "name", "My list"],
  ["Retry checking {title}", "title", "Some channel"], ["Remove {title}", "title", "Some channel"],
  ["Latest video: {title}", "title", "Some video"],
]) assert.equal(VS.msg(k, { [p]: v }), k.replace("{" + p + "}", v), k);
// Library status tabs: VS.t(F.STATUS[v]) in views/library.js — English
// identity for every tab label (the count stays a bare numeral beside it).
for (const label of ["All", "New", "Learning", "Mastered", "Due today"])
  assert.equal(VS.t(label), label, label);
// Recall rest page + learn fold (2026-12-16 screenshot walk): the dynamic
// titles/leads/labels in views/recall.js restPage, the composed lead/note
// there, the cards.js fold label and the shared ruler label go through
// VS.t/VS.msg — English identity for every key.
for (const k of ["Nothing to recall yet", "Nothing to recall right now",
  "Nothing for a 5-minute review yet",
  "Words come back here after you learn them. Start with today's new words.",
  "Words you add and learn come back here on the days you're about to forget them.",
  "The 5-minute review brings back words you've started learning. Meet a few new words first — it takes about five minutes too.",
  "Add words to your library — they come back here on their recall days.",
  "Each word you learn comes back on day 1, 3, 7, 14, 30 and 60, just before you would forget it. Remember it and it waits longer; forget it and it comes back tomorrow.",
  "Meet today's new words, or practise", "Show the meaning", "Not on the ruler yet", "Saved by you", "Easier"])
  assert.equal(VS.t(k), k, k);
assert.equal(VS.msg("Your next recall is <b>{when}</b>: {count}.", { when: "tomorrow", count: VS.uiCount(5, "word") }), "Your next recall is <b>tomorrow</b>: 5 words.");
assert.equal(VS.msg("Want to keep going? {next} — the words you've studied keep their recall days.", { next: VS.t("Practise") }), "Want to keep going? Practise — the words you've studied keep their recall days.");
assert.equal(VS.msg("On the ruler: day {day} of 1, 3, 7, 14, 30, 60", { day: 7 }), "On the ruler: day 7 of 1, 3, 7, 14, 30, 60");
// Summary session banners (shared.js milestone-hit, 2026-12-16 screenshot
// walk): box6/firstlearn/perfect titles and subs — English identity.
for (const k of ["One word held after 60 days.",
  "It came back after two months — it is yours now.",
  "They came back after two months — they are yours now.",
  "Your first session is done.",
  "Tomorrow one of these words comes back on its own — that is the real moment.",
  "Perfect round.", "Nothing missed. That one goes in today's bank."])
  assert.equal(VS.t(k), k, k);
assert.equal(VS.msg("“{word}” held after 60 days.", { word: "borrow" }), "“borrow” held after 60 days.");
assert.equal(VS.msg("{count} words held after 60 days.", { count: VS.fmtNumber(3) }), "3 words held after 60 days.");
assert.equal(VS.msg("Perfect round — {count} in a row.", { count: VS.fmtNumber(4) }), "Perfect round — 4 in a row.");
assert.equal(VS.msg("Next recall: {count} {when}.", { count: VS.uiCount(48, "word"), when: VS.t("tomorrow") }), "Next recall: 48 words tomorrow.");
// Today page (views/today.js, 2026-12-16 screenshot walk): stats, week
// strip, finish area and task descriptions compose whole through
// VS.t/VS.msg — English identity for every key; count:task plurals.
for (const k of ["Keep it going today", "Finish today",
  "All four tasks done. Finish the day to bank it.",
  "Finish all 4 tasks to complete today.", "Check-in done. See you tomorrow.",
  "Pick a path and VOLISH will lay out one day at a time — today's tasks, your streak, and a weekly check-in every Sunday.",
  "Finish or mark done today's tasks first — a rest day replaces today.",
  "No rest days left this week.", "No rest days left this week"])
  assert.equal(VS.t(k), k, k);
assert.equal(VS.msg("Week {n} · your path", { n: 1 }), "Week 1 · your path");
assert.equal(VS.msg("Week {n}", { n: 2 }), "Week 2");
assert.equal(VS.msg("{done} of 6 days done", { done: 0 }), "0 of 6 days done");
assert.equal(VS.msg("You finished {done} of 6 study days this week.", { done: 3 }), "You finished 3 of 6 study days this week.");
assert.equal(VS.msg("Finish {n} more task to keep your streak", { n: VS.fmtNumber(1) }), "Finish 1 more task to keep your streak");
assert.equal(VS.msg("Finish {n} more tasks to keep your streak", { n: VS.fmtNumber(4) }), "Finish 4 more tasks to keep your streak");
assert.equal(VS.msg("Today · Day {day}", { day: 1 }), "Today · Day 1");
assert.equal(VS.msg("{done} of {total} min", { done: "<b>0</b>", total: VS.fmtNumber(45) }), "<b>0</b> of 45 min");
assert.equal(VS.msg("{done} of 4 tasks done", { done: 0 }), "0 of 4 tasks done");
assert.equal(VS.msg("Tasks done today: {done} of 4.", { done: 2 }), "Tasks done today: 2 of 4.");
assert.equal(VS.msg("Day {day} done — {streak}.", { day: 1, streak: VS.uiCount(3, "day") }), "Day 1 done — 3 days.");
assert.equal(VS.msg("{name} — {note}", { name: "ESL Fast", note: "Short stories to copy and write" }), "ESL Fast — Short stories to copy and write");
assert.equal(VS.uiCount(1, "task"), "1 task");
assert.equal(VS.uiCount(4, "task"), "4 tasks");
// Home roadmap card (2026-12-16 screenshot): {totalDays} leaked literally —
// VS.msg only matched lowercase placeholder names. The key is renamed to
// {total}; the engine now accepts camelCase names too (regression below).
assert.equal(VS.msg("Day {current} of {total} · {count} streak · finish around {finish}", { current: 1, total: 134, count: VS.uiCount(0, "day"), finish: "14 September 2027" }), "Day 1 of 134 · 0 days streak · finish around 14 September 2027");
assert.equal(VS.msg("Day {current} of {total} · {count} streak", { current: 1, total: 134, count: VS.uiCount(0, "day") }), "Day 1 of 134 · 0 days streak");
assert.equal(VS.msg("Total {totalDays}", { totalDays: 134 }), "Total 134");
// Word edit form (shared.js EDIT_FIELDS/MISTAKE_FIELDS rendered through
// VS.t, 2026-12-16 screenshot): English identity for the new label keys.
for (const k of ["Sense (to tell two meanings apart)", "IPA", "Similar words",
  "Opposite words", "Goes with (word partners)", "Where you met it (the sentence)",
  "Source (a series, a book, work…)", "What a learner may say or write",
  "What a native speaker says", "One short line — the rule, in English",
  "Nothing changes until you press Save.", "— optional; the AI often writes one"])
  assert.equal(VS.t(k), k, k);
assert.equal(VS.msg("Reset “{word}” to new?", { word: "copacetic" }), "Reset “copacetic” to new?");
// Roadmap names on Home/Today (2026-12-16 screenshot): core/paths.js data
// values keyed by their exact English source — English identity.
for (const k of ["Elementary", "Intermediate", "Upper-intermediate", "Advanced",
  "Proficient", "IELTS Boost", "Work English", "Sounds & First Sentences",
  "Confident A2", "Independent Mastery", "Publishable Writing", "Timed Simulation"])
  assert.equal(VS.t(k), k, k);
// Use it screen (views/write.js, 2026-12-16 screenshot): prompt line,
// live checks, traps summary, feedback hints and action buttons.
for (const k of ["Try it with", "See results",
  "Sure it's right? A checker can be wrong too.",
  "— it stays with the word, but Recall won't use it as a reminder.",
  "Kept as you wrote it. It may have a mistake, so Recall won't use it — write another one later.",
  "It comes back in Recall as a gap — your own life is the strongest reminder.",
  "You're offline, so the grammar check didn't run. Read it once more before you trust it.",
  "The online grammar check is off in Settings. Read it once more before you trust it."])
  assert.equal(VS.t(k), k, k);
assert.equal(VS.msg("Uses “{word}”", { word: "peek" }), "Uses “peek”");
assert.equal(VS.msg("{count} of 4 words", { count: 0 }), "0 of 4 words");
assert.equal(VS.msg("Use “{word}” in any form. Four words or more.", { word: "peek" }), "Use “peek” in any form. Four words or more.");
assert.equal(VS.msg("Add “{phrase}” to my sentence", { phrase: "take a peek" }), "Add “take a peek” to my sentence");
assert.equal(VS.msg("Mistakes Arab learners make with “{word}” · {count}", { word: "peek", count: 1 }), "Mistakes Arab learners make with “peek” · 1");
assert.equal(VS.msg("{tips} (Fixed in the saved copy.)", { tips: "It depends of → depends on." }), "It depends of → depends on. (Fixed in the saved copy.)");
// Status labels outside the tabs (library table row, wordRow, word-page
// meta in views/shared.js; the Library empty-state noun; print source seg):
// the same tab keys through VS.t, English identity.
assert.equal(VS.t("Started"), "Started");
assert.equal(VS.t("started words"), "started words");
assert.equal(VS.t("due today words"), "due today words");
assert.equal(VS.t("Nothing is due today"), "Nothing is due today");
assert.equal(VS.t("Today's"), "Today's");
// Residuals (2026-12-16 lead walk): the Add page footer, the notes search
// status line, backup error texts and the card-studio chrome — English
// identity for every key; backup.js errorText composes through VS.t.
assert.equal(VS.t("Learn the new ones"), "Learn the new ones");
assert.equal(VS.t("No notes match"), "No notes match");
assert.equal(VS.msg("{count} matches", { count: VS.uiCount(1, "note") }), "1 note matches");
assert.equal(VS.msg("{count} match", { count: VS.uiCount(2, "note") }), "2 notes match");
assert.equal(VS.msg("{count} match", { count: VS.uiCount(5, "note") }), "5 notes match");
global.VS = VS;
require(path.join(root, "app/js/core/backup.js"));
assert.equal(VS.backup.errorText({ name: "NotAllowedError" }), "Couldn't save the backup. Saving was blocked. Try again, or choose a different folder.");
assert.equal(VS.backup.errorText({ name: "QuotaExceededError" }), "Couldn't save the backup. There isn't enough space to save the backup.");
assert.equal(VS.backup.errorText(null), "Couldn't save the backup. Try again.");
assert.equal(VS.backup.errorText(new Error("boom")), "Couldn't save the backup. Try again.");
for (const k of ["Square", "Story", "Highlighter", "Ink", "Ivory paper", "Dark paper", "1:1 · feed", "9:16 · story",
  "Scaled for the screen. The file leaves at 2×.", "Writing the note…", "Setting the type and the stamp",
  "Download PNG", "Preparing…", "Preview ready.", "Painting the 2× sheet…", "Packing the PNG…", "Ready.",
  "Keep this page open for a moment.", "The card couldn't be drawn.", "Reload the app and try again.",
  "The card couldn't be drawn. Reload the app and try again.", "That word isn't in your library",
  "Open one of your words and choose", "to start a card.",
  "to open this word with its meaning, IPA, level and Arabic."])
  assert.equal(VS.t(k), k, k);
assert.equal(
  VS.msg("{format} · {theme} · {accent}", { format: VS.t("Square"), theme: VS.t("Daylight"), accent: VS.t("Highlighter") }),
  "Square · Daylight · Highlighter");
assert.equal(
  VS.msg("Card for “{word}”, {format}, {theme} paper, {accent} mark", {
    word: "borrow", format: VS.t("Square").toLowerCase(), theme: VS.t("Daylight").toLowerCase(), accent: VS.t("Highlighter").toLowerCase(),
  }),
  "Card for “borrow”, square, daylight paper, highlighter mark");
assert.equal(VS.msg("Card preview for “{word}”", { word: "borrow" }), "Card preview for “borrow”");
// Central locale formatters (core/vs.js): English is byte-identical to the
// en-GB calls they replaced.
assert.equal(VS.uiLocale(), "en-GB");
assert.equal(VS.fmtDate("2026-12-13", { day: "numeric", month: "short", year: "numeric" }), "13 Dec 2026");
assert.equal(VS.fmtDate("2026-12-13", { day: "numeric", month: "long", year: "numeric" }), "13 December 2026");
assert.equal(VS.fmtDate("not-a-date", { day: "numeric" }), "");
assert.equal(VS.fmtWeekday("2026-12-13", "long"), "Sunday");
assert.equal(VS.fmtTime(new Date(2026, 11, 13, 14, 32)), "14:32");
assert.equal(VS.fmtNumber(2345), "2,345");
assert.equal(VS.formatDuration(5 * 60), "5 min");
assert.equal(VS.formatDuration(80 * 60), "1 h 20 min");
assert.equal(VS.formatDuration(60 * 60), "1 h 0 min");
assert.equal(VS.agoText(3, "day"), "3 days ago");
assert.equal(VS.agoText(1, "day"), "1 day ago");
assert.equal(VS.fmtRelative(-3, "day"), "3 days ago");
assert.equal(VS.uiCount(2, "week"), "2 weeks");
assert.equal(VS.uiCount(2, "video"), "2 videos");
assert.equal(VS.uiCount(2, "hour"), "2 hours");
assert.equal(VS.uiCount(1, "video"), "1 video");
assert.equal(VS.uiCount(2, "video"), "2 videos");
assert.equal(VS.uiCount(15, "video"), "15 videos");
assert.equal(VS.uiCount(3, "channel"), "3 channels");
assert.equal(VS.fmtRelative(-5, "minute"), "5 minutes ago");
assert.equal(VS.fmtDateTime(new Date(2026, 11, 13, 14, 32), { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }), "13 Dec, 14:32");
assert.equal(VS.t("Meaning trap"), "Meaning trap");
assert.equal(VS.t("Sounds"), "Sounds");
// Recall/activity chrome: English identity.
assert.equal(VS.t("Forgot"), "Forgot");
assert.equal(VS.msg("back {when}", { when: "tomorrow" }), "back tomorrow");
assert.equal(VS.msg("back {when}", { when: "in 14 days" }), "back in 14 days");
assert.equal(VS.msg("{current} of {total}", { current: 1, total: 20 }), "1 of 20");
assert.equal(VS.msg("Starts with {first}, {count}", { first: "b", count: "7 letters" }), "Starts with b, 7 letters");
assert.equal(VS.uiCount(8, "letter"), "8 letters");
assert.equal(VS.msg("Your {words}, in five minutes", { words: "10 most important words" }), "Your 10 most important words, in five minutes");
assert.equal(VS.t("Not quite"), "Not quite");
// Speak + central speakButton: English identity.
assert.equal(VS.msg("Hear “{word}”", { word: "borrow" }), "Hear “borrow”");
assert.equal(VS.msg("Hear {word}", { word: "borrow" }), "Hear borrow");
assert.equal(VS.t("Slower"), "Slower");
assert.equal(VS.msg("Clear — I heard “{heard}”.", { heard: "borrow" }), "Clear — I heard “borrow”." );
// Articles + library sort/filter labels: English identity.
assert.equal(VS.t("World"), "World");
assert.equal(VS.t("Science & Tech"), "Science & Tech");
assert.equal(VS.msg("{count} min read", { count: 6 }), "6 min read");
assert.equal(VS.t("Oldest first"), "Oldest first");
assert.equal(VS.msg("Mark {skill} done", { skill: "reading" }), "Mark reading done");
assert.equal(VS.t("VOLISH — home"), "VOLISH — home");
assert.equal(VS.t("With my notes"), "With my notes");
assert.equal(VS.t("Round complete"), "Round complete");
assert.equal(VS.t("Keep going"), "Keep going");
assert.equal(VS.msg("Next {words}", { words: "10 words" }), "Next 10 words");
// Add-words page: English identity.
assert.equal(VS.msg("{count} in your library.", { count: "22 words" }), "22 words in your library.");
assert.equal(VS.t("Make cards with AI"), "Make cards with AI");
assert.equal(VS.t("e.g. resilient"), "e.g. resilient");
assert.equal(VS.msg("Written for {level} · {dialect}", { level: "Intermediate", dialect: "Egyptian Arabic" }), "Written for Intermediate · Egyptian Arabic");
assert.equal(VS.msg("Delete “{word}”?", { word: "advice" }), "Delete “advice”?");
assert.equal(VS.msg("Translate “{phrase}”", { phrase: "take off" }), "Translate “take off”");
assert.equal(VS.t("Write both words first."), "Write both words first.");
assert.equal(VS.msg("“{word}” added to your words.", { word: "Beethovenian" }), "“Beethovenian” added to your words.");
assert.equal(VS.msg("This copy keeps its own separate library. Open {url} for your main library.", { url: "https://nagdista-dev.github.io/volish" }), "This copy keeps its own separate library. Open https://nagdista-dev.github.io/volish for your main library.");
assert.equal(VS.t("Egyptian Arabic"), "Egyptian Arabic");
assert.equal(VS.t("Your level & Arabic"), "Your level & Arabic");
// Wallet/pairs sweep: English identity for the flagged literals, the folder
// defaults and the pairs example-words sentence.
for (const k of ["English or Arabic", "Add the sentence where you met it", "Saves to", "General", "Shared",
  "Arabic is kept exactly as you write it.", "Three ways a word lands here", "Write the two words", "Keep the answer"])
  assert.equal(VS.t(k), k, k);
assert.equal(
  VS.msg("The two you keep confusing, like {a} and {b} or {c} and {d}.", { a: "affect", b: "effect", c: "borrow", d: "lend" }),
  "The two you keep confusing, like affect and effect or borrow and lend.");
// Wallet headcount pronoun in English: the plain word, never the keyed
// "it:one"/"them:many" forms (VS.t is identity in English; the view
// branches on VS.isAr() for those). A leaked key fails here.
assert.equal(VS.msg("{words} waiting · not studied until you add {them}.", { words: "7 words", them: (7 === 1 ? "it" : "them") }),
  "7 words waiting · not studied until you add them.");
assert.equal(VS.msg("{words} waiting · not studied until you add {them}.", { words: "1 word", them: (1 === 1 ? "it" : "them") }),
  "1 word waiting · not studied until you add it.");
// Paths chrome: English identity for the data-value compositions.
assert.equal(VS.msg("Recommended · your level is {level}", { level: "B1" }), "Recommended · your level is B1");
assert.equal(VS.msg("{title} path", { title: "Upper-intermediate" }), "Upper-intermediate path");
assert.equal(VS.msg("About {weeks} at 45 min a day · all six skills · free", { weeks: "39 weeks" }), "About 39 weeks at 45 min a day · all six skills · free");
assert.equal(VS.msg("Weeks {a}–{b} · more {skill}", { a: 1, b: 10, skill: "listening" }), "Weeks 1–10 · more listening");
// Progress/week: English identity for the composed fragments.
assert.equal(VS.msg("Since {date}", { date: "Sat 14 Nov" }), "Since Sat 14 Nov");
assert.equal(VS.msg("{count} in 7 days", { count: "3 words" }), "3 words in 7 days");
assert.equal(VS.msg("{count}, {pct}% right", { count: "5 answers", pct: 80 }), "5 answers, 80% right");
assert.equal(VS.msg("{count} words mastered", { count: "1,000" }), "1,000 words mastered");
assert.equal(VS.msg("You made {words} stick.", { words: "2 words" }), "You made 2 words stick.");
assert.equal(VS.msg("{arrow} {count} vs {when}", { arrow: "▲", count: "3", when: "last week" }), "▲ 3 vs last week");
assert.equal(VS.t("Words you keep missing"), "Words you keep missing");
// Speech/reset/share/install sweep: English identity.
assert.equal(VS.t("The voice engine stopped. Tap again — if it stays quiet, restart the browser."), "The voice engine stopped. Tap again — if it stays quiet, restart the browser.");
assert.equal(VS.msg("{n} chosen of {total}", { n: "3", total: "10" }), "3 chosen of 10");
assert.equal(VS.msg("Made by {credit} — free and open source.", { credit: "Mahmoud Elnagdy (@nagdista)" }), "Made by Mahmoud Elnagdy (@nagdista) — free and open source.");
assert.equal(VS.msg("{words} a day · goal {answers} · rounds of {rounds} · a break every {break}",
  { words: "<b>10</b> new words", answers: "<b>50</b> answers", rounds: "<b>20</b>", break: "<b>50 min</b>" }),
  "<b>10</b> new words a day · goal <b>50</b> answers · rounds of <b>20</b> · a break every <b>50 min</b>");
assert.equal(VS.t("Opens like an app from your home screen and works offline."), "Opens like an app from your home screen and works offline.");
// Share steps 3-5: English identity.
assert.equal(VS.t("What goes"), "What goes");
assert.equal(VS.msg("{words} · a link of {count} characters", { words: "22 words", count: "2,345" }), "22 words · a link of 2,345 characters");
assert.equal(VS.msg("{base} · fits a QR code", { base: "22 words · a link of 2,345 characters" }), "22 words · a link of 2,345 characters · fits a QR code");
assert.equal(VS.msg("{words} — the shortest link; their app fills in the rest.", { words: "<b>Words only</b>" }), "<b>Words only</b> — the shortest link; their app fills in the rest.");
// Backup/transfer: English identity.
assert.equal(VS.t("Never"), "Never");
assert.equal(VS.msg("{sentence}: {file}", { sentence: "One file", file: "volish-backup-2026-12-16.json" }), "One file: volish-backup-2026-12-16.json");
assert.equal(VS.msg("Shows a moving QR code with your {words} and all your progress.", { words: "22 words" }), "Shows a moving QR code with your 22 words and all your progress.");
assert.equal(VS.msg("On the one with the words: {send}. On the other: {receive}.", { send: "Send", receive: "Receive" }), "On the one with the words: Send. On the other: Receive.");
// Library residuals + actions menu: English identity.
assert.equal(VS.msg("No {noun} yet", { noun: "new words" }), "No new words yet");
assert.equal(VS.msg("Filters, {n} on", { n: 2 }), "Filters, 2 on");
assert.equal(VS.msg("Showing {shown} of {total}", { shown: "60", total: "100" }), "Showing 60 of 100");
assert.equal(VS.msg("comes back in {box}", { box: "3 days" }), "comes back in 3 days");
for (const k of ["Share these words", "Print or PDF", "Export CSV"]) assert.equal(VS.t(k), k, k);
assert.equal(VS.msg("Status, place on the ruler, next recall, right and wrong answers, and your notes. {count}.", { count: "22 words" }), "Status, place on the ruler, next recall, right and wrong answers, and your notes. 22 words.");
// Votube gate/lists: English identity + brand spelling (never فوتيوب).
assert.equal(VS.t("Allow and check"), "Allow and check");
assert.equal(VS.t("It asks a public reader for each channel's newest videos. Only the channels you add are sent."), "It asks a public reader for each channel's newest videos. Only the channels you add are sent.");
for (const v of Object.values(messages)) assert.ok(!v.includes("فوتيوب"), "فوتيوب must not appear in catalogue values");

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
// Prefix enforcement also in Arabic mode: non-native keys never resolve.
assert.equal(VS.native("Home"), "Home");
assert.equal(global.window.VOLISH_UI.native("Home"), "Home");
assert.equal(global.window.VOLISH_UI.native("Backup & move"), "Backup & move");
assert.equal(
  VS.msg("Learn {words} today.", { words: VS.uiCount(2, "new word") }),
  messages["Learn {words} today."].replace("{words}", messages["count:new word:two"]));
assert.equal(VS.t("Choose your language"), "اختر لغتك");
assert.equal(VS.msg("Step {n} of {total}", { n: 2, total: 4 }), "الخطوة 2 من 4");
assert.equal(VS.t("Interface language"), "لغة الواجهة");
// Native names stay own-script even while the UI is Arabic.
assert.equal(VS.native("native-language:en"), "English");
assert.equal(VS.native("native-language:ar"), "العربية");
// Task 3 holes in Arabic: fully-Arabic compositions, stamps/prefixes, guards.
assert.equal(VS.t("Now"), "الآن");
assert.equal(VS.t("Shared with you"), "ما تمت مشاركته معك");
assert.equal(VS.t("DONE"), "تم");
assert.equal(VS.t("NOTE"), "ملاحظة");
assert.equal(VS.t("WARNING"), "تحذير");
assert.equal(VS.t("ERROR"), "خطأ");
assert.equal(VS.t("Error:"), "خطأ:");
assert.equal(VS.t("Warning:"), "تحذير:");
assert.equal(VS.t("Close notification"), "إغلاق الإشعار");
assert.equal(VS.msg("{count} in a row", { count: VS.uiCount(2, "day") }), "يومان على التوالي");
assert.equal(VS.msg("{count} in a row", { count: VS.uiCount(3, "day") }), "3 أيام على التوالي");
assert.equal(VS.msg("{count} in a row", { count: VS.uiCount(1, "day") }), "1 يوم على التوالي");
assert.equal(
  VS.msg("{label}, {count} to try again", { label: VS.msg("{current} of {total}", { current: 3, total: 10 }), count: VS.uiCount(2, "attempt") }),
  "3 من 10، محاولتان للمحاولة مجددًا");
assert.equal(
  VS.msg("{count} a day · goal {goal}", { count: VS.uiCount(10, "new word"), goal: VS.t("Off") }),
  "10 كلمات جديدة يوميًا · الهدف: متوقف");
assert.equal(
  VS.msg("{voice} · effects {state}", { voice: VS.t("British"), state: VS.t("on") }),
  "بريطاني · المؤثرات الصوتية مفعّلة");
assert.equal(VS.msg("Level {level}", { level: "B1" }), "المستوى B1");
assert.equal(VS.msg("Hear {word}", { word: "borrow" }), "استمع إلى borrow");
assert.equal(pageTitle({ title: () => "Shared with you" }), "ما تمت مشاركته معك · VOLISH");
assert.equal(pageTitle({ title: () => "Shared with you", contentTitle: () => "Home" }), "Home · VOLISH");
assert.equal(pageTitle({ title: () => "Word", contentTitle: () => "Home" }), "Home · VOLISH");
// The same converted aria-labels resolve through the catalogue in Arabic.
for (const [k, p, v] of [
  ["Delete “{word}”", "word", "borrow"], ["Hear “{word}” slowly", "word", "borrow"],
  ["Previous word: {word}", "word", "borrow"], ["Next word: {word}", "word", "borrow"],
  ["Correct spelling: {word}", "word", "borrow"],
  ["Rename “{name}”", "name", "My list"], ["Delete “{name}”", "name", "My list"],
  ["Retry checking {title}", "title", "Some channel"], ["Remove {title}", "title", "Some channel"],
  ["Latest video: {title}", "title", "Some video"],
]) assert.equal(VS.msg(k, { [p]: v }), messages[k].replace("{" + p + "}", v), k);
// Batch 2 (2026-12-16 walk): ready-step chrome, home stage sentences
// (singular / dual / few — the Arabic predicates agree with every form)
// and the seed-added toast in Arabic.
assert.equal(VS.t("Your first five words."), "كلماتك الخمس الأولى.");
assert.equal(VS.t("Everything is set."), "كل شيء جاهز.");
assert.equal(VS.t("Five complete cards, ready offline: meaning, example, pronunciation — and the mistake to avoid."), "خمس بطاقات كاملة جاهزة دون إنترنت: المعنى والمثال والنطق — والخطأ الذي ينبغي تجنّبه.");
assert.equal(VS.t("Save these answers and open Home. Your words stay as they are."), "احفظ هذه الإجابات وافتح الرئيسية. ستبقى كلماتك كما هي.");
assert.equal(VS.t("A word at your level"), "كلمة تناسب مستواك");
assert.equal(VS.t("Skip to content"), "انتقل إلى المحتوى");
assert.equal(VS.msg("{count} is waiting.", { count: VS.uiCount(1, "new word") }), "1 كلمة جديدة بانتظارك.");
assert.equal(VS.msg("{count} are waiting.", { count: VS.uiCount(2, "new word") }), "كلمتان جديدتان بانتظارك.");
assert.equal(VS.msg("{count} are waiting.", { count: VS.uiCount(5, "new word") }), "5 كلمات جديدة بانتظارك.");
assert.equal(VS.msg("{count} is due.", { count: VS.uiCount(1, "word") }), "1 كلمة للمراجعة.");
assert.equal(VS.msg("{count} are due.", { count: VS.uiCount(5, "word") }), "5 كلمات للمراجعة.");
assert.equal(VS.msg("Added {words}", { words: VS.uiCount(2, "word") }), "أُضيفت كلمتان");
assert.equal(VS.msg("Added {words}", { words: VS.uiCount(5, "word") }), "أُضيفت 5 كلمات");
assert.equal(VS.t("Its meaning is filling in — then it's ready in Learn."), "معناها قيد الاستكمال الآن — ثم تصبح جاهزة في قسم «تعلّم».");
assert.equal(VS.t("Their meanings are filling in — then they're ready in Learn."), "معانيها قيد الاستكمال الآن — ثم تصبح جاهزة في قسم «تعلّم».");
assert.equal(VS.t("It's waiting for you in Learn."), "تنتظرك في قسم «تعلّم».");
assert.equal(VS.t("They're waiting for you in Learn."), "تنتظرك في قسم «تعلّم».");
// Library status tabs in Arabic: invariant status predicates (no noun is
// counted beside the bare numeral, so no uiCount agreement applies);
// "Due today" reuses the nav precedent for "due today".
for (const [label, ar] of [
  ["All", "الكل"], ["New", "جديد"], ["Learning", "التعلّم"],
  ["Mastered", "متقَن"], ["Due today", "للمراجعة اليوم"],
]) assert.equal(VS.t(label), ar, label);
// The same status words in the table row / word meta / empty noun / print seg.
assert.equal(VS.t("Started"), "بدأ تعلّمها");
assert.equal(VS.t("started words"), "كلمات بدأت تعلّمها");
assert.equal(VS.t("due today words"), "كلمات للمراجعة اليوم");
assert.equal(VS.t("Nothing is due today"), "لا شيء للمراجعة اليوم.");
assert.equal(VS.t("Today's"), "كلمات اليوم");
// Residuals in Arabic: Add footer, notes status (n=1/2/5 through uiCount),
// backup errors and card-studio chrome labels.
assert.equal(VS.t("Learn the new ones"), "تعلّم الكلمات الجديدة");
assert.equal(VS.t("No notes match"), "لا توجد ملاحظات مطابقة");
assert.equal(VS.msg("{count} matches", { count: VS.uiCount(1, "note") }), "1 ملاحظة مطابقة");
assert.equal(VS.msg("{count} match", { count: VS.uiCount(2, "note") }), "ملاحظتان مطابقة");
assert.equal(VS.msg("{count} match", { count: VS.uiCount(5, "note") }), "5 ملاحظات مطابقة");
assert.equal(VS.backup.errorText({ name: "NotAllowedError" }), "تعذّر حفظ النسخة الاحتياطية. حُظر الحفظ. أعد المحاولة أو اختر مجلدًا آخر.");
assert.equal(VS.backup.errorText({ name: "QuotaExceededError" }), "تعذّر حفظ النسخة الاحتياطية. لا توجد مساحة كافية لحفظها.");
assert.equal(VS.backup.errorText(null), "تعذّر حفظ النسخة الاحتياطية. أعد المحاولة.");
assert.equal(VS.t("Square"), "مربع");
assert.equal(VS.t("Story"), "ستوري");
assert.equal(VS.t("Highlighter"), "قلم التظليل");
assert.equal(VS.t("Ink"), "حبر");
assert.equal(VS.t("Download PNG"), "نزّل PNG");
assert.equal(VS.t("Writing the note…"), "جارٍ تجهيز البطاقة…");
assert.equal(VS.t("Preparing…"), "جارٍ التجهيز…");
assert.equal(VS.t("Preview ready."), "المعاينة جاهزة.");
assert.equal(VS.t("Painting the 2× sheet…"), "جارٍ رسم الورقة 2×…");
assert.equal(VS.t("Packing the PNG…"), "جارٍ إنشاء ملف PNG…");
assert.equal(VS.t("That word isn't in your library"), "هذه الكلمة ليست في مكتبتك");
assert.equal(
  VS.msg("{format} · {theme} · {accent}", { format: VS.t("Square"), theme: VS.t("Daylight"), accent: VS.t("Highlighter") }),
  "مربع · ضوء النهار · قلم التظليل");
assert.equal(
  VS.msg("Card for “{word}”, {format}, {theme} paper, {accent} mark", {
    word: "borrow", format: VS.t("Square").toLowerCase(), theme: VS.t("Daylight").toLowerCase(), accent: VS.t("Highlighter").toLowerCase(),
  }),
  "بطاقة «borrow» بتنسيق مربع وورق ضوء النهار وعلامة قلم التظليل");
assert.equal(VS.msg("Card preview for “{word}”", { word: "borrow" }), "معاينة بطاقة «borrow»");
// Central locale formatters in Arabic: ar-u-nu-latn (Arabic month/weekday
// names, Latin digits, grouping per Intl).
assert.equal(VS.uiLocale(), "ar-u-nu-latn");
assert.equal(VS.fmtDate("2026-12-13", { day: "numeric", month: "short", year: "numeric" }), "13 ديسمبر 2026");
assert.equal(VS.fmtDate("2026-12-13", { day: "numeric", month: "long", year: "numeric" }), "13 ديسمبر 2026");
assert.equal(VS.fmtWeekday("2026-12-13", "long"), "الأحد");
assert.equal(VS.fmtTime(new Date(2026, 11, 13, 14, 32)), "14:32");
assert.equal(VS.fmtNumber(2345), "2,345");
assert.equal(VS.formatDuration(5 * 60), "5 دقائق");
assert.equal(VS.formatDuration(2 * 60), "دقيقتان");
assert.equal(VS.formatDuration(80 * 60), "1 ساعة و20 دقيقة");
assert.equal(VS.formatDuration(60 * 60), "1 ساعة");
assert.equal(VS.formatDuration(120 * 60), "ساعتان");
assert.equal(VS.agoText(3, "day"), "قبل 3 أيام");
assert.equal(VS.agoText(2, "day"), "قبل يومين");
assert.equal(VS.agoText(1, "day"), "قبل يوم واحد");
assert.equal(VS.uiCount(2, "week"), "أسبوعان");
assert.equal(VS.uiCount(5, "week"), "5 أسابيع");
assert.equal(VS.uiCount(2, "video"), "فيديوهان");
assert.equal(VS.uiCount(2, "hour"), "ساعتان");
assert.equal(VS.t("today"), "اليوم"); // VS.ui.dateText (views/shared.js) resolves through this
// Wallet/pairs sweep in Arabic.
assert.equal(VS.t("English or Arabic"), "الإنجليزية أو العربية");
assert.equal(VS.t("Saves to"), "يُحفظ في");
assert.equal(VS.t("General"), "عام");
assert.equal(VS.t("Shared"), "المشتركة");
assert.equal(VS.t("Arabic is kept exactly as you write it."), "تُحفظ العربية تمامًا كما تكتبها.");
assert.equal(VS.msg("Search {where}", { where: VS.t("your pocket") }), "ابحث في جيبك");
assert.equal(VS.msg("{shown} of {total}", { shown: 3, total: 10 }), "3 من 10");
assert.equal(
  VS.msg("The two you keep confusing, like {a} and {b} or {c} and {d}.", {
    a: '<span lang="en" dir="ltr">affect</span>', b: '<span lang="en" dir="ltr">effect</span>',
    c: '<span lang="en" dir="ltr">borrow</span>', d: '<span lang="en" dir="ltr">lend</span>',
  }),
  'الكلمتان اللتان تخلط بينهما، مثل <span lang="en" dir="ltr">affect</span> و<span lang="en" dir="ltr">effect</span> أو <span lang="en" dir="ltr">borrow</span> و<span lang="en" dir="ltr">lend</span>.');
assert.equal(VS.msg("Remove “{word}” from your pocket", { word: "borrow" }), "أزل «borrow» من جيبك");
// Wallet headcount pronoun: Arabic takes the keyed forms (the Wallet view
// branches on VS.isAr() exactly like this, as Home's streak units do).
assert.equal(VS.msg("{words} waiting · not studied until you add {them}.", { words: "7 words", them: VS.t("them:many") }),
  "7 words في الانتظار · لا تُدرَس حتى تضيف بقية الكلمات.");
assert.equal(VS.msg("{words} waiting · not studied until you add {them}.", { words: "1 word", them: VS.t("it:one") }),
  "1 word في الانتظار · لا تُدرَس حتى تضيف الواحدة.");
// Paths chrome in Arabic: whole-sentence order, uiCount agreement, LTR codes.
assert.equal(VS.msg("Recommended · your level is {level}", { level: "B1" }), "موصى به · مستواك B1");
assert.equal(VS.msg("{title} path", { title: VS.t("Upper-intermediate") }), "مسار فوق المتوسط");
assert.equal(VS.msg("About {weeks} at 45 min a day · all six skills · free", { weeks: VS.uiCount(39, "week") }), "حوالي 39 أسبوع عند 45 دقيقة يوميًا · كل المهارات الست · مجاني");
assert.equal(VS.msg("About {weeks} at 45 min a day · all six skills · free", { weeks: VS.uiCount(5, "week") }), "حوالي 5 أسابيع عند 45 دقيقة يوميًا · كل المهارات الست · مجاني");
assert.equal(VS.t("30, 45 or 60 minutes a day. The plan shows your weeks and finish date."), "30 أو 45 أو 60 دقيقة يوميًا. وستعرض الخطة عدد الأسابيع وتاريخ الانتهاء.");
assert.equal(VS.msg("{n} min", { n: 45 }), "45 دقيقة");
assert.equal(VS.uiCount(266, "session"), "266 جلسة");
assert.equal(VS.msg("Since {date}", { date: "السبت، 14 نوفمبر" }), "منذ السبت، 14 نوفمبر");
assert.equal(VS.msg("{count} in 7 days", { count: VS.uiCount(3, "word") }), "3 كلمات في 7 أيام");
assert.equal(VS.msg("{count}, {pct}% right", { count: VS.uiCount(5, "answer"), pct: 80 }), "5 إجابات، منها 80% صحيحة");
assert.equal(VS.msg("{count} words mastered", { count: VS.uiCount(1000, "word") }), "1000 كلمة متقنة");
assert.equal(VS.msg("You made {words} stick.", { words: VS.uiCount(2, "word") }), "جعلت كلمتان تثبت في ذاكرتك.");
assert.equal(VS.msg("{arrow} {count} vs {when}", { arrow: "▼", count: VS.fmtNumber(3), when: VS.t("last week so far") }), "▼ 3 مقابل الأسبوع الماضي حتى الآن");
assert.equal(VS.t("Words you keep missing"), "كلمات تخطئ فيها مرارًا");
assert.equal(VS.fmtWeekday("2026-12-13", "short"), "الأحد");
assert.equal(VS.t("The voice engine stopped. Tap again — if it stays quiet, restart the browser."), "توقف محرك الصوت. حاول مجددًا — وإن بقي صامتًا، أعد تشغيل المتصفح.");
assert.equal(VS.msg("{n} chosen of {total}", { n: VS.fmtNumber(3), total: VS.fmtNumber(10) }), "3 محدّدة من 10");
assert.equal(VS.t("Mahmoud Elnagdy"), "محمود النجدي");
assert.equal(VS.msg("Made by {credit} — free and open source.", { credit: VS.t("Mahmoud Elnagdy") + " (@nagdista)" }), "صنعه محمود النجدي (@nagdista) — مجاني ومفتوح المصدر.");
assert.equal(VS.msg("{words} a day · goal {answers} · rounds of {rounds} · a break every {break}",
  { words: "<b>10</b> كلمات جديدة", answers: "<b>50</b> إجابة", rounds: "<b>20</b>", break: "<b>50 دقيقة</b>" }),
  "<b>10</b> كلمات جديدة في اليوم · الهدف <b>50</b> إجابة · جولات من <b>20</b> · استراحة كل <b>50 دقيقة</b>");
assert.equal(VS.t("Opens like an app from your home screen and works offline."), "يُفتح كتطبيق من شاشتك الرئيسية ويعمل دون اتصال.");
assert.equal(VS.t("What goes"), "ما سيُرسل");
assert.equal(VS.msg("{words} · a link of {count} characters", { words: VS.uiCount(22, "word"), count: VS.fmtNumber(2345) + " حرف" }), "22 كلمة · رابط من 2,345 حرف");
assert.equal(VS.msg("{words} · a link of {count} characters", { words: VS.uiCount(2, "word"), count: VS.uiCount(5, "character") }), "كلمتان · رابط من 5 أحرف");
assert.equal(VS.msg("{words} — the shortest link; their app fills in the rest.", { words: "<b>الكلمات فقط</b>" }), "<b>الكلمات فقط</b> — أقصر رابط؛ وسيكمل تطبيقهم الباقي.");
assert.equal(VS.t("Never"), "أبدًا");
assert.equal(VS.msg("{sentence}: {file}", { sentence: "ملف واحد", file: "volish-backup-2026-12-16.json" }), "ملف واحد: volish-backup-2026-12-16.json");
assert.equal(VS.msg("Shows a moving QR code with your {words} and all your progress.", { words: VS.uiCount(22, "word") }), "يعرض رمز QR متحركًا به 22 كلمة وكل تقدّمك.");
assert.equal(VS.msg("On the one with the words: {send}. On the other: {receive}.", { send: VS.t("Send"), receive: VS.t("Receive") }), "على الجهاز الذي به الكلمات: إرسال. وعلى الآخر: استقبال.");
assert.equal(VS.agoText(2, "day"), "قبل يومين");
assert.equal(VS.msg("No {noun} yet", { noun: VS.t("new words") }), "لا توجد كلمات جديدة بعد");
assert.equal(VS.msg("No {noun} yet", { noun: VS.t("words being learned") }), "لا توجد كلمات قيد التعلّم بعد");
assert.equal(VS.msg("Filters, {n} on", { n: 2 }), "عوامل تصفية، 2 مفعلة");
assert.equal(VS.msg("Showing {shown} of {total}", { shown: "60", total: "100" }), "عرض 60 من 100");
assert.equal(VS.msg("Remove {what}", { what: VS.msg("the filter {label}", { label: VS.t("With notes") }) }), "أزل الفلتر بملاحظاتي");
assert.equal(VS.msg("comes back in {box}", { box: VS.t("3 days") }), "يعود بعد 3 أيام");
assert.equal(VS.t("Share these words"), "شارك هذه الكلمات");
assert.equal(VS.t("count:word:two:acc"), "كلمتين");
assert.equal(VS.t("VoTube"), "ڤوتيوب");
assert.equal(VS.t("Allow and check"), "اسمح وتحقّق");
assert.equal(VS.t("Arab"), "العرب");
assert.equal(VS.t("Podcasts"), "البودكاست");
assert.equal(VS.t("English"), "الإنجليزية");
assert.equal(VS.uiCount(1, "video"), "1 فيديو");
assert.equal(VS.uiCount(2, "video"), "فيديوهان");
assert.equal(VS.uiCount(5, "video"), "5 فيديوهات");
assert.equal(VS.uiCount(15, "video"), "15 فيديو");
assert.equal(VS.uiCount(2, "channel"), "قناتان");
assert.equal(VS.uiCount(3, "unwatched video"), "3 فيديوهات غير مشاهدة");
assert.ok(VS.fmtRelative(-3, "day").includes("قبل") && VS.fmtRelative(-3, "day").includes("أيام"));
assert.equal(VS.fmtRelative(-1, "week"), "قبل أسبوع واحد");
assert.equal(VS.msg("Up next from {channel}", { channel: "Some Channel" }), "التالي من Some Channel");
assert.equal(VS.t("Meaning trap"), "فخ المعنى");
assert.equal(VS.t("Sounds"), "الأصوات");
assert.equal(VS.t("Write another sentence"), "اكتب جملة أخرى");
assert.equal(VS.t("Forgot"), "نسيت");
assert.equal(VS.t("Got it"), "فهمت");
assert.equal(VS.msg("back {when}", { when: VS.t("tomorrow") }), "يعود غدًا");
assert.equal(VS.msg("back {when}", { when: VS.msg("in {count}", { count: VS.uiCount(14, "day") }) }), "يعود بعد 14 يوم");
assert.equal(VS.msg("back {when}", { when: VS.t("in 2 days") }), "يعود بعد يومين");
assert.equal(VS.msg("{current} of {total}", { current: 1, total: 20 }), "1 من 20");
assert.equal(VS.msg("Starts with {first}, {count}", { first: "b", count: VS.uiCount(7, "letter") }), "يبدأ بـ b، 7 أحرف");
assert.equal(VS.uiCount(1, "letter"), "1 حرف");
assert.equal(VS.uiCount(2, "letter"), "حرفان");
assert.equal(VS.uiCount(8, "letter"), "8 أحرف");
assert.equal(VS.msg("Your {words}, in five minutes", { words: VS.uiCount(10, "word") }), "أهم 10 كلمات لديك، في خمس دقائق");
assert.equal(VS.t("Not quite"), "ليس تمامًا");
assert.equal(VS.t("5-minute review"), "مراجعة 5 دقائق");
assert.equal(VS.msg("Hear “{word}”", { word: "borrow" }), "استمع إلى «borrow»");
assert.equal(VS.msg("Hear {word}", { word: "borrow" }), "استمع إلى borrow");
assert.equal(VS.t("Slower"), "أبطأ");
assert.equal(VS.msg("Clear — I heard “{heard}”.", { heard: "borrow" }), "واضح — سمعت «borrow».");
assert.equal(VS.t("World"), "العالم");
assert.equal(VS.t("Science & Tech"), "العلوم والتقنية");
assert.equal(VS.msg("{count} min read", { count: VS.uiCount(6, "minute") }), "قراءة 6 دقائق");
assert.equal(VS.msg("{count} min read", { count: VS.uiCount(1, "minute") }), "قراءة 1 دقيقة");
assert.equal(VS.msg("{count} min read", { count: VS.uiCount(2, "minute") }), "قراءة دقيقتان");
assert.equal(VS.t("Oldest first"), "الأقدم أولًا");
assert.equal(VS.t("With my notes"), "بملاحظاتي");
assert.equal(VS.t("Read"), "مقروء");
assert.equal(VS.t("VOLISH — home"), "ڤوليش، الرئيسية");
assert.equal(VS.t("Write short messages and notes about your daily life."), "اكتب رسائل وملاحظات قصيرة عن حياتك اليومية.");
assert.equal(VS.t("Round complete"), "اكتملت الجولة");
assert.equal(VS.t("Keep going"), "واصل التعلّم");
assert.equal(VS.msg("Next {words}", { words: VS.uiCount(10, "word") }), "التالي: 10 كلمات");
assert.equal(VS.t("Meet · first look"), "تعرّف · نظرة أولى");
assert.equal(VS.msg("{count} in your library.", { count: VS.uiCount(22, "word") }), "22 كلمة في مكتبتك.");
assert.equal(VS.t("Make cards with AI"), "أنشئ بطاقات بالذكاء الاصطناعي");
assert.equal(VS.t("e.g. resilient"), "مثال: resilient");
assert.equal(VS.t("Verb"), "فعل");
assert.equal(VS.msg("Written for {level} · {dialect}", { level: VS.t("Intermediate"), dialect: "Egyptian Arabic" }), "مكتوب لـ متوسط · Egyptian Arabic");
assert.equal(VS.msg("Delete “{word}”?", { word: "advice" }), "حذف «advice»؟");
assert.equal(VS.msg("Translate “{phrase}”", { phrase: "take off" }), "ترجم «take off»");
assert.equal(VS.t("Write both words first."), "اكتب الكلمتين أولًا.");
assert.equal(VS.msg("“{word}” added to your words.", { word: "Beethovenian" }), "أُضيفت «Beethovenian» إلى كلماتك.");
assert.equal(VS.msg("This copy keeps its own separate library. Open {url} for your main library.", { url: "https://nagdista-dev.github.io/volish" }), "هذه النسخة لها مكتبتها المنفصلة. افتح https://nagdista-dev.github.io/volish لمكتبتك الرئيسية.");
assert.equal(VS.t("Egyptian Arabic"), "العربية المصرية");
assert.equal(VS.t("Saudi Arabic"), "السعودية");
assert.equal(VS.msg("Mark {skill} done", { skill: VS.t("Reading") }), "حدّد قراءة كمكتمل");
assert.equal(VS.t("Mix-ups"), "كلمات تحتاج إلى مراجعة");
assert.equal(VS.t("Modern Standard Arabic"), "العربية الفصحى");
assert.equal(VS.uiCount(23, "dialect"), "23 لهجة");
assert.equal(VS.msg("Status, place on the ruler, next recall, right and wrong answers, and your notes. {count}.", { count: VS.uiCount(22, "word") }), "الحالة وموقعها على المسطرة والاسترجاع التالي والإجابات الصحيحة والخاطئة وملاحظاتك. 22 كلمة.");
assert.equal(VS.msg("Word sheets and PDFs to print: {link}.", { link: VS.t("Print & PDF") }), "أوراق كلمات وملفات PDF للطباعة: الطباعة وPDF.");
// Calques flagged by the PR audit are gone from the touched entries.
assert.equal(messages["All done"], "تم كل شيء");
assert.ok(!messages["Nothing due"].includes("مستحقة"));
assert.ok(!messages["due today"].includes("مستحقة"));
assert.ok(!messages["Nothing is waiting. Add a word, or get ahead below."].includes("مستحقة"));
// Recall rest page, learn fold, ruler and summary session banners
// (2026-12-16 screenshot walk): the keys above in Arabic.
for (const [k, v] of [
  ["Nothing to recall yet", "لا شيء للاسترجاع بعد"],
  ["Nothing to recall right now", "لا شيء للاسترجاع الآن"],
  ["Nothing for a 5-minute review yet", "لا شيء لمراجعة 5 دقائق بعد"],
  ["Words come back here after you learn them. Start with today's new words.", "تعود الكلمات إلى هنا بعد أن تتعلمها. ابدأ بكلمات اليوم الجديدة."],
  ["Words you add and learn come back here on the days you're about to forget them.", "الكلمات التي تضيفها وتتعلمها تعود إلى هنا عندما تكون على وشك نسيانها."],
  ["The 5-minute review brings back words you've started learning. Meet a few new words first — it takes about five minutes too.", "مراجعة 5 دقائق تُعيد الكلمات التي بدأت تعلمها. تعرّف أولًا على كلمات جديدة قليلة — ذلك يستغرق نحو خمس دقائق أيضًا."],
  ["Add words to your library — they come back here on their recall days.", "أضف كلمات إلى مكتبتك — ستعود إلى هنا في أيام استرجاعها."],
  ["Each word you learn comes back on day 1, 3, 7, 14, 30 and 60, just before you would forget it. Remember it and it waits longer; forget it and it comes back tomorrow.", "ستعود كل كلمة تتعلمها بعد 1 و3 و7 و14 و30 و60 يومًا، قبل أن تنساها بقليل. إذا تذكرتها طال انتظارها، وإذا نسيتها عادت في اليوم التالي."],
  ["Meet today's new words, or practise", "تعرّف على كلمات اليوم الجديدة، أو تدرّب"],
  ["Show the meaning", "اعرض المعنى"],
  ["Saved by you", "ما حفظته أنت"],
  ["Easier", "قراءات أسهل"],
  ["Not on the ruler yet", "ليس على المسطرة بعد"],
  ["One word held after 60 days.", "صمدت كلمة واحدة بعد 60 يومًا."],
  ["It came back after two months — it is yours now.", "عادت بعد شهرين — أصبحت لك الآن."],
  ["They came back after two months — they are yours now.", "عادت الكلمات بعد شهرين — أصبحت لك الآن."],
  ["Your first session is done.", "أنهيت جلستك الأولى."],
  ["Tomorrow one of these words comes back on its own — that is the real moment.", "غدًا تعود إحدى هذه الكلمات وحدها — تلك هي اللحظة الحقيقية."],
  ["Perfect round.", "جولة مثالية."],
  ["Nothing missed. That one goes in today's bank.", "لم يفُت شيء. تُضاف هذه الكلمة إلى كلمات اليوم."],
]) assert.equal(VS.t(k), v, k);
assert.equal(VS.msg("Your next recall is <b>{when}</b>: {count}.", { when: VS.t("tomorrow"), count: VS.uiCount(5, "word") }), "استرجاعك التالي: <b>غدًا</b> — 5 كلمات.");
assert.equal(VS.msg("Want to keep going? {next} — the words you've studied keep their recall days.", { next: VS.t("Meet today's new words, or practise") }), "هل تريد المتابعة؟ تعرّف على كلمات اليوم الجديدة، أو تدرّب — والكلمات التي درستها تحافظ على أيام استرجاعها.");
assert.equal(VS.msg("Want to keep going? {next} — the words you've studied keep their recall days.", { next: VS.t("Practise") }), "هل تريد المتابعة؟ تدرّب — والكلمات التي درستها تحافظ على أيام استرجاعها.");
assert.equal(VS.msg("On the ruler: day {day} of 1, 3, 7, 14, 30, 60", { day: 7 }), "على المسطرة: اليوم 7 من 1 و3 و7 و14 و30 و60");
assert.equal(VS.msg("“{word}” held after 60 days.", { word: "borrow" }), "«borrow» صمدت بعد 60 يومًا.");
assert.equal(VS.msg("{count} words held after 60 days.", { count: VS.uiCount(3, "word") }), "صمدت 3 كلمات بعد 60 يومًا.");
assert.equal(VS.msg("Perfect round — {count} in a row.", { count: VS.fmtNumber(4) }), "جولة مثالية — 4 على التوالي.");
assert.equal(VS.msg("Next recall: {count} {when}.", { count: VS.uiCount(48, "word"), when: VS.t("tomorrow") }), "الاسترجاع التالي: 48 كلمة غدًا.");
for (const [k, v] of [
  ["Keep it going today", "واصل اليوم"],
  ["Finish today", "أنهِ اليوم"],
  ["All four tasks done. Finish the day to bank it.", "اكتملت المهام الأربع. انهِ اليومَ لتثبيته في سجلّك."],
  ["Finish all 4 tasks to complete today.", "أنهِ المهام الأربع كلها لإكمال اليوم."],
  ["Check-in done. See you tomorrow.", "اكتملت المتابعة. نراك غدًا."],
  ["Pick a path and VOLISH will lay out one day at a time — today's tasks, your streak, and a weekly check-in every Sunday.", "اختر مسارًا وسيُجهّز لك ڤوليش يومًا واحدًا في كل مرة: مهام اليوم، وسلسلتك، ومتابعة أسبوعية كل يوم أحد."],
  ["Finish or mark done today's tasks first — a rest day replaces today.", "أنهِ مهام اليوم أو حدّدها كمكتملة أولاً — يوم الراحة يستبدل اليوم."],
  ["No rest days left this week.", "لا أيام راحة متبقية هذا الأسبوع."],
  ["No rest days left this week", "لا أيام راحة متبقية هذا الأسبوع"],
]) assert.equal(VS.t(k), v, k);
assert.equal(VS.msg("Week {n} · your path", { n: 1 }), "الأسبوع 1 · مسارك");
assert.equal(VS.msg("Week {n}", { n: 2 }), "الأسبوع 2");
assert.equal(VS.msg("{done} of 6 days done", { done: 0 }), "0 من 6 أيام مكتملة");
assert.equal(VS.msg("You finished {done} of 6 study days this week.", { done: 3 }), "أنهيت 3 من 6 أيام دراسة هذا الأسبوع.");
assert.equal(VS.msg("Finish {n} more task to keep your streak", { n: VS.uiCount(1, "task") }), "أنهِ 1 مهمة أخرى للحفاظ على سلسلتك");
assert.equal(VS.msg("Finish {n} more tasks to keep your streak", { n: VS.uiCount(2, "task") }), "أنهِ مهمتان أخرى للحفاظ على سلسلتك");
assert.equal(VS.msg("Finish {n} more tasks to keep your streak", { n: VS.uiCount(4, "task") }), "أنهِ 4 مهام أخرى للحفاظ على سلسلتك");
assert.equal(VS.msg("Today · Day {day}", { day: 1 }), "مهام اليوم · اليوم 1");
assert.equal(VS.msg("{done} of {total} min", { done: "<b>0</b>", total: VS.fmtNumber(45) }), "<b>0</b> من 45 دقيقة");
assert.equal(VS.msg("{done} of 4 tasks done", { done: 0 }), "0 من 4 مهام مكتملة");
assert.equal(VS.msg("Tasks done today: {done} of 4.", { done: 2 }), "المهام المكتملة اليوم: 2 من 4.");
assert.equal(VS.msg("Day {day} done — {streak}.", { day: 1, streak: VS.uiCount(3, "day") }), "اكتمل اليوم 1 — 3 أيام.");
assert.equal(VS.msg("{name} — {note}", { name: "ESL Fast", note: "قصص قصيرة لتنسخها وتكتبها" }), "قصص قصيرة لتنسخها وتكتبها — ESL Fast");
assert.equal(VS.uiCount(2, "task"), "مهمتان");
assert.equal(VS.msg("Day {current} of {total} · {count} streak · finish around {finish}", { current: 1, total: 134, count: VS.uiCount(0, "day"), finish: "14 سبتمبر 2027" }), "اليوم 1 من 134 · 0 يوم على التوالي · الانتهاء حول 14 سبتمبر 2027");
assert.equal(VS.msg("Day {current} of {total} · {count} streak", { current: 1, total: 134, count: VS.uiCount(0, "day") }), "اليوم 1 من 134 · 0 يوم على التوالي");
for (const [k, v] of [
  ["Sense (to tell two meanings apart)", "المعنى (للتمييز بين معنيين)"],
  ["IPA", "النطق الصوتي (IPA)"],
  ["Similar words", "كلمات قريبة"],
  ["Opposite words", "كلمات مضادة"],
  ["Goes with (word partners)", "كلمات تُستخدم معها (شركاء الكلمة)"],
  ["Where you met it (the sentence)", "أين صادفت الكلمة؟ (الجملة)"],
  ["Source (a series, a book, work…)", "المصدر (مسلسل، كتاب، عمل…)"],
  ["What a learner may say or write", "ما قد يقوله متعلّم أو يكتبه"],
  ["What a native speaker says", "ما يقوله ناطق أصلي"],
  ["One short line — the rule, in English", "سطر قصير واحد — القاعدة بالإنجليزية"],
  ["Nothing changes until you press Save.", "لا يتغيّر شيء حتى تضغط حفظ."],
  ["— optional; the AI often writes one", "— اختياري؛ الذكاء الاصطناعي يكتبه غالبًا"],
]) assert.equal(VS.t(k), v, k);
assert.equal(VS.msg("Reset “{word}” to new?", { word: "copacetic" }), "إعادة ضبط «copacetic» إلى جديد؟");
for (const [k, v] of [
  ["Elementary", "أساسي"],
  ["Intermediate", "متوسط"],
  ["Upper-intermediate", "فوق المتوسط"],
  ["Advanced", "متقدّم"],
  ["Proficient", "متمكّن"],
  ["IELTS Boost", "تعزيز IELTS"],
  ["Work English", "إنجليزية العمل"],
  ["Sounds & First Sentences", "الأصوات والجمل الأولى"],
  ["Confident A2", "ثقة في مستوى A2"],
  ["Independent Mastery", "إتقان مستقل"],
  ["Publishable Writing", "كتابة جاهزة للنشر"],
  ["Timed Simulation", "محاكاة بالتوقيت"],
]) assert.equal(VS.t(k), v, k);
for (const [k, v] of [
  ["Try it with", "جرّبه مع"],
  ["See results", "اعرض النتائج"],
  ["Sure it's right? A checker can be wrong too.", "متأكد أنها صحيحة؟ المُدقّق قد يخطئ أيضًا."],
  ["— it stays with the word, but Recall won't use it as a reminder.", "— ستبقى مع الكلمة، لكن الاسترجاع لن يستخدمها كتذكير."],
  ["Kept as you wrote it. It may have a mistake, so Recall won't use it — write another one later.", "حُفظت كما كتبتها. قد يكون فيها خطأ، لذا لن يستخدمها الاسترجاع — اكتب جملة أخرى لاحقًا."],
  ["It comes back in Recall as a gap — your own life is the strongest reminder.", "ستعود داخل الاسترجاع كفراغ — حياتك أنت أقوى تذكير."],
  ["You're offline, so the grammar check didn't run. Read it once more before you trust it.", "أنت غير متصل، فلم يعمل فحص القواعد. اقرأها مرة أخرى قبل أن تثق بها."],
  ["The online grammar check is off in Settings. Read it once more before you trust it.", "فحص القواعد عبر الإنترنت متوقف في الإعدادات. اقرأها مرة أخرى قبل أن تثق بها."],
]) assert.equal(VS.t(k), v, k);
assert.equal(VS.msg("Uses “{word}”", { word: "peek" }), "يستخدم «peek»");
assert.equal(VS.msg("{count} of 4 words", { count: 0 }), "0 من 4 كلمات");
assert.equal(VS.msg("Use “{word}” in any form. Four words or more.", { word: "peek" }), "استخدم «peek» بأي صيغة. أربع كلمات أو أكثر.");
assert.equal(VS.msg("Add “{phrase}” to my sentence", { phrase: "take a peek" }), "أضف «take a peek» إلى جملتي");
assert.equal(VS.msg("Mistakes Arab learners make with “{word}” · {count}", { word: "peek", count: 1 }), "أخطاء يقع فيها المتعلمون العرب مع «peek» · 1");
assert.equal(VS.msg("{tips} (Fixed in the saved copy.)", { tips: "It depends of → depends on." }), "It depends of → depends on. (تُصحَّح في النسخة المحفوظة.)");
// The rest page's spaced-days paragraph is a static quasi: markup rewrites it.
assert.deepEqual(
  chunks(['<p class="hint">Each word you learn comes back on day 1, 3, 7, 14, 30 and 60, just before you would forget it. Remember it and it waits longer; forget it and it comes back tomorrow.</p>']),
  ['<p class="hint">ستعود كل كلمة تتعلمها بعد 1 و3 و7 و14 و30 و60 يومًا، قبل أن تنساها بقليل. إذا تذكرتها طال انتظارها، وإذا نسيتها عادت في اليوم التالي.</p>']);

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
  assert.deepEqual(localized.match(/\{[a-zA-Z]+\}/g)?.sort() || [], source.match(/\{[a-zA-Z]+\}/g)?.sort() || [], source);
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

/* ── First-run language default (views/start.js) ────────────────────
   A brand-new learner pre-selects Arabic (the runtime flips with it,
   so the first render is Arabic RTL with the Arabic card checked);
   this session's draft and a saved setting for a learner who already
   has a profile or words always win — existing learners are never
   moved. Stubs only for what start()/render() touch. */
global.VS = VS;
global.sessionStorage = {
  _m: new Map(),
  getItem(k) { return this._m.has(k) ? this._m.get(k) : null; },
  setItem(k, v) { this._m.set(k, String(v)); },
  removeItem(k) { this._m.delete(k); },
};
let _savedLang = "en", _hasProfile = false, _words = [];
VS.icon = () => "";
VS.brandMark = "";
VS.credit = { link: () => "stub" };
VS.myLevel = () => "A2";
VS.allWords = () => _words;
VS.profileSet = () => _hasProfile;
VS.countries = () => [{ value: "eg", dialect: "Egyptian Arabic" }];
VS.countryInfo = (v) => VS.countries().find((c) => c.value === v) || null;
VS.dialectSummaryLine = () => "summary";
VS.flagChip = () => "";
VS.dialectSelect = () => "";
VS.levelPicker = () => "";
VS.levelGroup = () => "lvl-a";
VS.LEVELS = [{ code: "A2" }];
VS.DEFAULT_LEVEL = "A2";
VS.DEFAULT_DIALECT = "eg";
VS.store = { settings: () => ({ dialect: "eg", lang: _savedLang }), setSetting() {} };
VS.views = VS.views || {};
require(path.join(root, "app/js/views/start.js"));
function startCase(setup) {
  sessionStorage._m.clear();
  const rootEl = document.documentElement;
  rootEl.lang = "en"; rootEl.dir = "ltr"; rootEl.dataset.lang = "en";
  VS.setLang("en");
  setup();
  VS.views.start.start();
  return String(VS.views.start.render());
}
const checked = (markup, v) => new RegExp('id="start-lang-' + v + '"[^>]*\\bchecked\\b').test(markup);
// Brand-new learner (stored default "en", no draft): Arabic is the
// pre-selected default and the whole first render is Arabic RTL.
let m = startCase(() => { _savedLang = "en"; _hasProfile = false; _words = []; });
assert.equal(VS.lang(), "ar");
assert.equal(document.documentElement.dir, "rtl");
assert.ok(checked(m, "ar"), "new learner: Arabic card checked");
assert.ok(!checked(m, "en"), "new learner: English card not checked");
// This session's unfinished draft wins: the learner already tapped
// English, so a restored tab keeps English.
m = startCase(() => {
  _savedLang = "en"; _hasProfile = false; _words = [];
  sessionStorage.setItem("volish-start-draft", JSON.stringify({ country: "eg", level: "A2", lang: "en" }));
});
assert.equal(VS.lang(), "en");
assert.equal(document.documentElement.dir, "ltr");
assert.ok(checked(m, "en"), "draft learner: English card stays checked");
// Existing learner (profile set, saved English): never moved.
m = startCase(() => { _savedLang = "en"; _hasProfile = true; _words = []; });
assert.equal(VS.lang(), "en");
assert.ok(checked(m, "en"), "existing learner: saved English stands");
// Returning learner with words but no profile: saved language stands.
m = startCase(() => { _savedLang = "en"; _hasProfile = false; _words = [{ id: "w1" }]; });
assert.equal(VS.lang(), "en");
assert.ok(checked(m, "en"), "learner with words: saved English stands");
// Existing learner who saved Arabic: Arabic stands (simulating boot
// applyLang, which puts the saved language live before start()).
m = startCase(() => {
  _savedLang = "ar"; _hasProfile = true; _words = [];
  VS.setLang("ar");
  document.documentElement.lang = "ar";
  document.documentElement.dir = "rtl";
  document.documentElement.dataset.lang = "ar";
});
assert.equal(VS.lang(), "ar");
assert.ok(checked(m, "ar"), "existing learner: saved Arabic stands");

/* Every nav label reaches Arabic through a dynamic VS.t(label) at
   render time, so no literal-key scan can see a missing one — pin
   the whole NAV list against the catalogue (Split view shipped
   English in the Arabic sidebar until this, 2026-12-20). */
require(path.join(root, "app/js/core/nav.js"));
VS.NAV.forEach((item) => {
  assert.ok(Object.prototype.hasOwnProperty.call(messages, item.label),
    "nav label in Arabic catalogue: " + item.label);
});

console.log("Arabic UI: en identity, ar labels/attributes/data boundary, dual plurals, msg/uiCount, catalogue hygiene (bidi, numerals, brand), first-run Arabic default passed.");
