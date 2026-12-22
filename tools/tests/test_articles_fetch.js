#!/usr/bin/env node
/* tools/tests/test_articles_fetch.js — runtime article fetchers
   (core/articles-fetch.js): pure normalizers and block parsers pinned
   against realistic API shapes (the Nile fixture is the real Simple
   English Wikipedia answer from 2026-12-13, reused from the retired
   build-time collector's suite).
   ------------------------------------------------------------------
        node tools/tests/test_articles_fetch.js        (no dependencies)
   ------------------------------------------------------------------ */
"use strict";
const fs = require("fs");
const path = require("path");

let setting = true;
global.VS = { store: { settings: () => ({ articlesOnline: setting }) } };
require(path.join(__dirname, "..", "..", "app", "js", "core", "articles-fetch.js"));
const F = VS.articlesFetch;

let failed = 0, cases = 0;
const fail = (m) => { failed++; console.log("  FAIL  " + m); };
const ok = (name, cond) => { cases++; if (!cond) fail(name); };
const eq = (name, got, want) => {
  cases++;
  if (JSON.stringify(got) !== JSON.stringify(want)) {
    fail(name + ": got " + JSON.stringify(got) + ", expected " + JSON.stringify(want));
  }
};

/* ── Taxonomy v2: one table, old slugs survive as aliases ─────────── */
const keys = F.TAXONOMY.map((c) => c.key);
ok("taxonomy keys unique", new Set(keys).size === keys.length);
ok("taxonomy within the 18-chip budget", keys.length <= 18);
for (const old of ["world", "politics", "business", "technology", "health",
  "environment", "education", "arts", "ethics", "science", "books",
  "society", "history", "sports"]) {
  ok("old slug survives: " + old, keys.includes(old));
}
eq("climate aliases to environment", F.categoryOf("climate"), "environment");
eq("culture aliases to society", F.categoryOf("culture"), "society");
eq("unknown category falls to world", F.categoryOf("astrology"), "world");

/* ── Wiki API URLs carry origin=* (the CORS switch) and no credentials ─ */
const u = F.wikiApiUrl("simple.wikipedia.org", { action: "query", titles: "Nile" });
ok("wiki url has origin=*", u.includes("origin=%2A") || u.includes("origin=*"));
ok("wiki url is api.php", u.startsWith("https://simple.wikipedia.org/w/api.php?"));

/* ── blocksFromExtract: the retired collector's rules, now in JS ──── */
let blocks = F.blocksFromExtract(
  "First paragraph of the page goes here with enough words to stay.\n" +
  "== Empty ==\n== Kept ==\nA second paragraph sits under this heading here.\n" +
  "== Notes ==\nignored text that must never appear");
eq("extract blocks: heading kept, stop section ends text",
  blocks.map((b) => b.t), ["p", "h2", "p"]);
ok("extract blocks: stop text gone", !blocks.some((b) => b.text.includes("ignored")));

blocks = F.blocksFromExtract(
  "Its name in Arabic is مصر and that is all here now.\n" +
  "This is a plain English sentence for readers to keep.");
eq("extract blocks: unbracketed Arabic line dropped whole",
  blocks.map((b) => b.text), ["This is a plain English sentence for readers to keep."]);

blocks = F.blocksFromExtract("The Nile (النيل an-nīl) is a river in Africa in the north east.");
eq("extract blocks: Arabic bracket left out, sentence kept",
  blocks.map((b) => b.text), ["The Nile is a river in Africa in the north east."]);

/* ── blocksFromHtml: figures/scripts skipped, structure kept ──────── */
blocks = F.blocksFromHtml(
  "<p>Intro &amp; welcome to the <b>story</b> today.</p>" +
  "<figure><img src='x'><figcaption>A caption here.</figcaption></figure>" +
  "<script>var x = 1;</script>" +
  "<h4>A Small Heading</h4><p>Read more: this boilerplate goes.</p>" +
  "<ul><li>First point in a list of things</li></ul><p>Short</p>");
eq("html blocks: kinds", blocks.map((b) => b.t), ["p", "h2", "p"]);
eq("html blocks: inline kept, entity decoded", blocks[0].text, "Intro & welcome to the story today.");
ok("html blocks: caption gone", !blocks.some((b) => b.text.includes("caption")));
ok("html blocks: boilerplate gone", !blocks.some((b) => /Read more/.test(b.text)));
eq("html blocks: list item becomes paragraph", blocks[2].text, "First point in a list of things");

/* ── Simple Wikipedia normalizer (real Nile fixture) ──────────────── */
const nileData = JSON.parse(fs.readFileSync(
  path.join(__dirname, "fixtures", "simplewiki-nile.json"), "utf-8"));
const nilePage = nileData.query.pages[0];
const nile = F.normalizeSimpleWiki([nilePage], { Nile: "world" })[0];
ok("nile becomes an article", !!nile);
if (nile) {
  eq("nile id", nile.id, "sw-18589");
  eq("nile source", [nile.source, nile.sourceKey], ["Simple English Wikipedia", "simplewiki"]);
  eq("nile licence", [nile.license, nile.licenseUrl],
    ["CC BY-SA 4.0", "https://creativecommons.org/licenses/by-sa/4.0/"]);
  eq("nile declared band (source-designed simple)", [nile.levelBand, nile.level], ["easier", "A2–B1"]);
  eq("nile topic", [nile.category, nile.categoryName], ["world", "World"]);
  ok("nile summary is the opening sentence", nile.summary === "The Nile is a river in Africa.");
  ok("nile carries no Arabic script", !/[\u0600-\u06FF]/.test(JSON.stringify(nile)));
  ok("nile text ends before References", !nile.body.some((b) => b.text === "References"));
  eq("nile body is lazy (null body when intro-only)", F.normalizeSimpleWiki([nilePage], { Nile: "world" }, { introOnly: true })[0].body, null);
}
eq("missing page skipped", F.normalizeSimpleWiki([{ missing: true, title: "X" }], {}), []);
eq("foreign host skipped",
  F.normalizeSimpleWiki([Object.assign({}, nilePage, { fullurl: "https://example.com/wiki/Nile", canonicalurl: "" })], {}), []);

/* ── Wikinews normalizer: namespace gate + category mapping ───────── */
const wn = F.normalizeWikinews([
  { pageid: 11, ns: 0, title: "Team wins final", touched: "2026-12-21T10:00:00Z",
    fullurl: "https://en.wikinews.org/wiki/Team_wins_final",
    categories: [{ title: "Category:Sports" }] },
  { pageid: 12, ns: 2, title: "User:Someone", touched: "2026-12-21T10:00:00Z", categories: [] },
  { pageid: 13, ns: 0, title: "Markets move", touched: "2026-12-21T11:00:00Z",
    fullurl: "https://en.wikinews.org/wiki/Markets_move",
    categories: [{ title: "Category:Economy and business" }] },
]);
eq("wikinews keeps ns0 only", wn.map((a) => a.id), ["nw-11", "nw-13"]);
eq("wikinews sports mapping", wn[0].category, "sports");
eq("wikinews business mapping", wn[1].category, "business");
eq("wikinews undeclared level stays empty", [wn[0].levelBand, wn[0].level], [null, null]);

/* ── Global Voices: list meta + single body with partner filter ───── */
const gvList = F.normalizeGvPosts([
  { id: 862046, date: "2026-12-21T08:45:32", slug: "a-library-by-the-river",
    title: { rendered: "A Library by the River" },
    link: "https://globalvoices.org/2026/12/21/a-library-by-the-river/",
    excerpt: { rendered: "<p>Standfirst <b>text</b> here.</p>\n" },
    categories: [279, 999], author: 3377 },
], { 279: "technology" }, { 3377: "Amina Hassan" });
eq("gv list maps category by id", gvList[0].category, "technology");
eq("gv list id", gvList[0].id, "gv-862046");
eq("gv list summary stripped", gvList[0].summary, "Standfirst text here.");
eq("gv list body lazy", gvList[0].body, null);
eq("gv list licence", gvList[0].license, "CC BY 3.0");
eq("gv author name resolved", gvList[0].author, "Amina Hassan");
const gvNoAuthorMap = F.normalizeGvPosts([
  { id: 44, date: "2026-12-21T00:00:00", slug: "no-map",
    title: { rendered: "No Author Map" },
    link: "https://globalvoices.org/2026/12/21/no-map/",
    excerpt: { rendered: "<p>Standfirst.</p>" },
    categories: [279], author: 3360 },
], { 279: "technology" });
eq("gv posts tolerate a missing author map", [gvNoAuthorMap[0].author, gvNoAuthorMap[0].category], ["", "technology"]);

const WORDS = "The river town builds a new library for its children and teachers this year. ";
const gvFull = F.normalizeGvSingle(
  { id: 7, title: { rendered: "T" }, content: { rendered:
      "<p>" + WORDS.repeat(20) + "</p><p>Written by Amina Hassan</p>" } },
  { title: "T", source: "Global Voices" });
ok("gv single clean body kept", !!gvFull && gvFull.body.length === 1);
eq("gv author read from the credit line", gvFull && gvFull.author, "Amina Hassan");
const kidBook = F.normalizeRestBook({
  id: "wb-x", title: "Wikijunior:Shapes", category: "science",
  url: "https://en.wikibooks.org/wiki/Wikijunior:Shapes",
  source: "Wikibooks (Wikijunior)", license: "CC BY-SA 4.0",
  licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0/",
}, "<p>" + WORDS.repeat(20) + "</p>");
eq("kid book display title strips namespace", kidBook && kidBook.title, "Shapes");
const classicBook = F.normalizeRestBook({
  id: "ws-x", title: "Pride and Prejudice/Chapter 1", category: "books",
  url: "https://en.wikisource.org/wiki/Pride_and_Prejudice/Chapter_1",
  source: "Wikisource", license: "CC BY-SA 4.0",
  licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0/",
}, "<p>" + WORDS.repeat(20) + "</p>");
eq("classic display title flattens chapter path", classicBook && classicBook.title, "Pride and Prejudice \u2013 Chapter 1");
const advancedBook = F.normalizeRestBook({
  id: "ws-dracula", title: "Dracula/Chapter 1", displayTitle: "Dracula \u2013 Chapter 1",
  category: "books", url: "https://en.wikisource.org/wiki/Dracula/Chapter_1",
  source: "Wikisource", license: "CC BY-SA 4.0",
  licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0/",
  levelBand: "advanced", level: "C1\u2013C2",
}, "<p>" + WORDS.repeat(20) + "</p>");
eq("classic carries the advanced band", [advancedBook && advancedBook.levelBand, advancedBook && advancedBook.level], ["advanced", "C1\u2013C2"]);
const gvPartner = F.normalizeGvSingle(
  { id: 8, title: { rendered: "P" }, content: { rendered:
      "<p>" + WORDS.repeat(20) + "</p><p>It is republished by Global Voices as part of a content partnership agreement.</p>" } },
  { title: "P" });
eq("gv partner republication rejected", gvPartner, null);

/* ── Conversation (worker-normalized) items: rights gate ──────────── */
eq("conv reserved rights skipped",
  F.normalizeConvItem({ id: "123", title: "X", license: "All rights reserved" }), null);
const conv = F.normalizeConvItem({ id: "123", title: "X", license: "CC BY-ND 4.0",
  licenseUrl: "https://creativecommons.org/licenses/by-nd/4.0/", category: "world",
  body: [{ t: "p", text: "Body text here." }] });
eq("conv bare numeric id kept", conv && conv.id, "123");
eq("conv source key", conv && conv.sourceKey, "conversation");

/* ── Dedupe: id, canonical URL, normalized title ──────────────────── */
const deduped = F.dedupe([
  { id: "1", url: "https://example.com/a", title: "Same Piece" },
  { id: "1", url: "https://example.com/other", title: "Different" },
  { id: "2", url: "https://example.com/a?utm_source=x#top", title: "Else" },
  { id: "3", url: "https://example.com/b", title: "same  piece!" },
  { id: "4", url: "https://example.com/c", title: "A Fresh Piece" },
]);
eq("dedupe three layers", deduped.map((a) => a.id), ["1", "4"]);

/* ── Online gate ──────────────────────────────────────────────────── */
eq("online when setting true", F.online(), true);
setting = false;
eq("offline when setting false", F.online(), false);

if (failed) {
  console.log("test_articles_fetch: " + failed + " FAIL(s) of " + cases + " cases");
  process.exit(1);
}
console.log("test_articles_fetch: ok (" + cases + " cases)");
