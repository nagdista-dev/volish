#!/usr/bin/env node
/* tools/tests/test_articles_paste.js — pasted articles: the plain-text
   parser (core/articles-fetch.js), the on-device store
   (core/store-articles.js + core/db.js records), backup describe, and
   find-in-article matches.
   ------------------------------------------------------------------
        node tools/tests/test_articles_paste.js        (no dependencies)
   ------------------------------------------------------------------ */
"use strict";
const path = require("path");

let failed = 0, cases = 0;
const fail = (m) => { failed++; console.log("  FAIL  " + m); };
const ok = (name, cond) => { cases++; if (!cond) fail(name); };
const eq = (name, got, want) => {
  cases++;
  if (JSON.stringify(got) !== JSON.stringify(want)) {
    fail(name + ": got " + JSON.stringify(got) + ", expected " + JSON.stringify(want));
  }
};

const LONG = ("The river town builds a new library for its children and teachers this year. ").repeat(2);
const BODY = "Opening Morning in the Town\n\n" + LONG + "\n\n## A Wider Road\n\n" +
  "Workers widened the road by the market square last spring and planted trees along both sides.\n\n" +
  "> A quiet morning, the whole street smelled of bread.\n\n" +
  "- First point about the market\n- Second point about the river\n\n" +
  LONG;

const state = { pastedArticles: [], lastArticle: null, savedArticles: {}, readArticles: {} };
global.VS = {
  store: {
    settings: () => ({ articlesOnline: true }),
    _state: () => state,
    _save: () => {},
    _flush: async () => true,
    _flushOrRollback: async (undo) => { void undo; return true; },
  },
  todayKey: () => "2026-12-22",
};
const ROOT = path.join(__dirname, "..", "..", "app", "js");
require(path.join(ROOT, "core", "articles-fetch.js"));
require(path.join(ROOT, "core", "db.js"));
require(path.join(ROOT, "core", "store-articles.js"));
const F = VS.articlesFetch;

/* ── blocksFromText ─────────────────────────────────────────────────── */
let blocks = F.blocksFromText(BODY);
eq("paste blocks: kinds", blocks.map((b) => b.t), ["p", "p", "h2", "p", "blockquote", "p", "p", "p"]);
eq("paste blocks: first line is a paragraph here (title is the caller's job)",
  blocks[0].text, "Opening Morning in the Town");
ok("paste blocks: list markers gone", !blocks.some((b) => /^- /.test(b.text) || /^1\./.test(b.text)));
eq("paste blocks: quote text kept", blocks[4].text, "A quiet morning, the whole street smelled of bread.");

blocks = F.blocksFromText("Line one of a wrapped paragraph keeps going\r\nand continues here with more words in it today.\r\n\r\nSecond paragraph starts fresh after the blank line.");
eq("paste blocks: hard-wrapped lines join one paragraph", blocks.map((b) => b.t), ["p", "p"]);
ok("paste blocks: wrap joined with a space", blocks[0].text.includes("keeps going and continues"));

blocks = F.blocksFromText("# Top Heading\n\n```code fence line with several words in it```\n\nText after the fence has enough words to stay here.");
ok("paste blocks: markdown h1 becomes h2", blocks[0].t === "h2" && blocks[0].text === "Top Heading");

blocks = F.blocksFromHtml("<p>Hello <script>alert(1)</script>wide world of readers today.</p>");
ok("html paste: script content gone", !blocks.some((b) => b.text.includes("alert")));
ok("html paste: words kept", blocks[0] && blocks[0].text.includes("wide world"));

const arab = F.blocksFromText("A line the learner pasted in their own script stays readable here.\n\n\u0645\u0631\u062d\u0628\u0627 \u0628\u0627\u0644\u0639\u0627\u0644\u0645 \u0645\u0631\u0629 \u0623\u062e\u0631\u0649 \u0627\u0644\u064a\u0648\u0645.");
ok("paste blocks: learner Arabic line kept as a paragraph", arab.some((b) => /[\u0600-\u06FF]/.test(b.text)));

/* ── pastedArticle ──────────────────────────────────────────────────── */
eq("paste: blank is empty", F.pastedArticle({ text: "   \n\n " }).error, "empty");
eq("paste: a few words is short", F.pastedArticle({ text: "Only a few words here." }).error, "short");
eq("paste: over the cap is long", F.pastedArticle({ text: "word ".repeat(21000) }).error, "long");

const made = F.pastedArticle({ text: BODY, category: "science" });
ok("paste: made ok", made.ok === true);
if (made.ok) {
  const a = made.article;
  ok("paste: id shape", /^paste-[A-Za-z0-9_-]+$/.test(a.id));
  eq("paste: leading short line becomes the title", a.title, "Opening Morning in the Town");
  ok("paste: title left the body", !a.body.some((b) => b.text === "Opening Morning in the Town"));
  eq("paste: source shape", [a.source, a.sourceKey], ["Pasted by you", "paste"]);
  eq("paste: category kept", [a.category, a.categoryName], ["science", "Science"]);
  ok("paste: bad url dropped", a.url === "");
  ok("paste: minutes computed", a.minutes >= 1 && a.words >= 20);
  const titled = F.pastedArticle({ title: "Given Title", text: BODY });
  eq("paste: explicit title wins and first line stays", titled.article.title, "Given Title");
  ok("paste: first line stays when titled", titled.article.body[0].text === "Opening Morning in the Town");
  const linked = F.pastedArticle({ text: BODY, url: "https://example.com/story", source: "A Blog" });
  eq("paste: https link + origin kept", [linked.article.url, linked.article.origin],
    ["https://example.com/story", "A Blog"]);
  const evil = F.pastedArticle({ text: BODY, url: "javascript:alert(1)" });
  eq("paste: javascript url dropped", evil.article.url, "");
}

/* ── store normalize + CRUD (stubbed state) ─────────────────────────── */
const goodBlock = { t: "p", text: LONG.trim() };
function rawPaste(i, extra) {
  return Object.assign({
    id: "paste-raw" + i, title: "Piece " + i, created: 1000 + i,
    published: new Date(1000 + i).toISOString(),
    summary: "", category: "world", categoryName: "World", author: "",
    url: "javascript:bad", source: "X", sourceKey: "paste", license: "CC",
    licenseUrl: "", changes: "", origin: "Somewhere", levelBand: null, level: null,
    words: 999, minutes: 9, body: [goodBlock, { t: "script", text: "evil" }, { t: "p", text: "<b>bold</b> text here now." }],
  }, extra || {});
}
state.pastedArticles = [rawPaste(1), rawPaste(2), { nope: true }, rawPaste(3, { id: "bad id!" })];
VS.store._normalizePastedArticles(state);
eq("normalize: junk dropped, count kept", state.pastedArticles.length, 3);
ok("normalize: javascript url dropped", state.pastedArticles.every((a) => a.url === ""));
ok("normalize: script block dropped, tags stripped",
  state.pastedArticles.every((a) => a.body.every((b) => b.t === "p" && !/<[^>]+>/.test(b.text))));
ok("normalize: words recomputed", state.pastedArticles[0].words !== 999);
ok("normalize: ids regenerated to paste shape",
  new Set(state.pastedArticles.map((a) => a.id)).size === 3 &&
  state.pastedArticles.every((a) => /^paste-[A-Za-z0-9_-]+$/.test(a.id)));

state.pastedArticles = Array.from({ length: 105 }, (_, i) => rawPaste(i));
VS.store._normalizePastedArticles(state);
eq("normalize: cap keeps 100 newest", state.pastedArticles.length, 100);
ok("normalize: oldest dropped", state.pastedArticles.every((a) => (a.created || 0) >= 1005));

/* speech chunking (core/speech.js _chunks): ≤180-char sentence packs */
global.window = global;
require(path.join(ROOT, "core", "speech.js"));
const C = VS.speech._chunks;
eq("chunks: empty in, empty out", C("   "), []);
eq("chunks: one short sentence stays whole", C("The river runs north."), ["The river runs north."]);
const packedChunks = C("First sentence here. Second sentence follows it. Third one arrives after that with more words in it for the reader to hear clearly today.");
ok("chunks: packed to ≤180 keeping order", packedChunks.every((c) => c.length <= 180) && packedChunks.join(" ").startsWith("First sentence here."));
const splitLong = C("word ".repeat(90).trim() + ".");
ok("chunks: one long sentence split to ≤180, words kept",
  splitLong.length > 1 && splitLong.every((c) => c.length <= 180) &&
  splitLong.join(" ").split(/\s+/).length >= 90);

(async () => {
  state.pastedArticles = [];
  const add1 = await VS.store.pastedAdd(made.article);
  ok("store: add persists", add1.ok === true && VS.store.pastedArticles().length === 1);
  eq("store: add returns the stored piece", VS.store.pastedArticle(made.article.id).title, made.article.title);
  const gone = await VS.store.pastedRemove(made.article.id);
  ok("store: remove returns the piece", !!gone && gone.id === made.article.id);
  eq("store: removed from shelf", VS.store.pastedArticles().length, 0);
  ok("store: restore puts it back", await VS.store.pastedRestore(gone) && VS.store.pastedArticles().length === 1);
  state.pastedArticles = Array.from({ length: 100 }, (_, i) => rawPaste(i));
  VS.store._normalizePastedArticles(state);
  const full = await VS.store.pastedAdd(made.article);
  eq("store: full shelf refuses without evicting", [full.ok, full.error, VS.store.pastedArticles().length], [false, "full", 100]);

  /* Last-article pointer */
  state.lastArticle = null;
  VS.store.articleTouch("paste-x", 30);
  eq("last: touch stores pointer", [VS.store.articleLast().id, VS.store.articleLast().pct], ["paste-x", 30]);
  VS.store.articleTouch("paste-x", 30);
  ok("last: same pct is a no-op (returns false)", VS.store.articleTouch("paste-x", 30) === false);
  VS.store.articleTouch("paste-x", 140);
  eq("last: pct clamped", VS.store.articleLast().pct, 100);
  eq("last: bogus id safe", (VS.store.articleTouch("", 10), VS.store.articleLast().id), "paste-x");

  /* Manual read marking only: mark sets, unmark clears, both idempotent-safe */
  state.readArticles = {};
  ok("read: manual mark sets it", VS.store.articleMarkRead("paste-x") && VS.store.articleIsRead("paste-x"));
  ok("read: second mark is a no-op", VS.store.articleMarkRead("paste-x") === false);
  ok("read: unmark clears it", VS.store.articleUnmarkRead("paste-x") && !VS.store.articleIsRead("paste-x"));
  ok("read: unmark when unmarked is false", VS.store.articleUnmarkRead("paste-x") === false);

  /* db records round-trip */
  const st2 = { pastedArticles: [rawPaste(1), rawPaste(2)], lastArticle: { id: "paste-raw2", at: 5, pct: 40 } };
  const recs = VS.db.toRecords(st2);
  eq("db: pasted seq order", recs.pastedArticles.map((r) => r.seq), [0, 1]);
  ok("db: pastedArticles is a diff store", VS.db.DIFF_STORES.includes("pastedArticles"));
  ok("db: lastArticle is a meta key", VS.db.META_KEYS.includes("lastArticle"));
  const back = VS.db.toState({ pastedArticles: recs.pastedArticles, meta: recs.meta });
  eq("db: pasted round-trips (no seq leaks)",
    back.pastedArticles.map((a) => ({ id: a.id, title: a.title })),
    st2.pastedArticles.map((a) => ({ id: a.id, title: a.title })));
  eq("db: lastArticle round-trips", back.lastArticle, st2.lastArticle);

  /* backup describe counts pastes */
  require(path.join(ROOT, "core", "backup.js"));
  const desc = VS.backup.describe(JSON.stringify({
    app: "volish", words: {}, library: [], pastedArticles: [rawPaste(1), rawPaste(2)],
  }));
  eq("backup: describe counts pastes", desc && desc.pastes, 2);

  /* findInBlocks */
  const fb = F.findInBlocks([
    { t: "p", text: "The river and the River town grew." },
    { t: "h2", text: "River Roads" },
  ], "river");
  eq("find: hits across blocks", fb.map((h) => h.block), [0, 0, 1]);
  eq("find: empty query", F.findInBlocks([{ t: "p", text: "abc" }], "  "), []);
  eq("find: no hits", F.findInBlocks([{ t: "p", text: "abc" }], "zzz"), []);

  if (failed) {
    console.log("test_articles_paste: " + failed + " FAIL(s) of " + cases + " cases");
    process.exit(1);
  }
  console.log("test_articles_paste: ok (" + cases + " cases)");
})().catch((e) => { console.log("test_articles_paste: crashed: " + (e && e.stack || e)); process.exit(1); });
