#!/usr/bin/env node
/* tools/tests/test_articles_worker.js — the articles Cloudflare
   Worker (workers/articles/src/index.js): routing, validation, the
   origin gate, CORS, and Atom extraction, with global fetch stubbed
   in Node so validation cases prove ZERO upstream calls happen.
   ------------------------------------------------------------------
        node tools/tests/test_articles_worker.js        (no dependencies)
   ------------------------------------------------------------------ */
"use strict";
const path = require("path");
const { pathToFileURL } = require("url");

let failed = 0, cases = 0;
const fail = (m) => { failed++; console.log("  FAIL  " + m); };
const eq = (name, got, want) => {
  cases++;
  if (JSON.stringify(got) !== JSON.stringify(want)) {
    fail(name + ": got " + JSON.stringify(got) + ", expected " + JSON.stringify(want));
  }
};
const ok = (name, cond) => { cases++; if (!cond) fail(name); };

const WORDS = "The river town builds a new library for its children and teachers this year. ";
const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const entry = (id, rights, bodyHtml) =>
  "<entry><id>tag:theconversation.com,2011:article/" + id + "</id>" +
  "<title>Story " + id + "</title>" +
  '<link rel="alternate" href="https://theconversation.com/story-' + id + '"/>' +
  "<published>2026-12-21T10:00:00Z</published>" +
  "<rights>" + rights + "</rights>" +
  "<author><name>A Writer</name></author>" +
  "<summary>Summary " + id + ".</summary>" +
  '<content type="html">' + esc(bodyHtml) + "</content></entry>";
const ATOM = '<?xml version="1.0" encoding="utf-8"?><feed xmlns="http://www.w3.org/2005/Atom">' +
  entry(111, "Licensed as Creative Commons – attribution, no derivatives.",
    "<p>" + WORDS.repeat(20) + "</p><figure><img src='x'><figcaption>Caption.</figcaption></figure>") +
  entry(222, "All rights reserved.", "<p>" + WORDS.repeat(20) + "</p>") +
  "</feed>";

let calls = [];
let canned = { status: 200, body: ATOM };
globalThis.fetch = async (url, opts) => {
  calls.push(String(url));
  return new Response(canned.body, { status: canned.status, headers: { "content-type": "application/atom+xml" } });
};

(async () => {
  const worker = (await import(pathToFileURL(
    path.join(__dirname, "..", "..", "workers", "articles", "src", "index.js")).href)).default;
  const req = (pathAndQuery, origin) => new Request("https://volish-articles.nagdista.workers.dev" + pathAndQuery, {
    headers: origin ? { origin } : {},
  });
  const PROD = "https://nagdista-dev.github.io";

  let res = await worker.fetch(req("/health", PROD));
  eq("health status", res.status, 200);
  eq("health body", await res.json(), { ok: true });
  eq("cors origin *", res.headers.get("access-control-allow-origin"), "*");

  calls = [];
  res = await worker.fetch(req("/conv?list=us:world:2", "https://evil.example.com"));
  eq("foreign origin refused", res.status, 403);
  eq("refusal made zero upstream calls", calls.length, 0);

  res = await worker.fetch(req("/conv?list=xx:world:2", PROD));
  eq("bad edition refused", res.status, 400);
  eq("bad edition zero upstream", calls.length, 0);

  res = await worker.fetch(req("/conv?list=" + Array(9).fill("us:world:1").join(","), PROD));
  eq("oversize batch refused", res.status, 400);
  eq("oversize batch zero upstream", calls.length, 0);

  res = await worker.fetch(req("/nope", PROD));
  eq("unknown path 404", res.status, 404);

  res = await worker.fetch(req("/conv?list=us:world:2", PROD));
  eq("conv status", res.status, 200);
  const data = await res.json();
  eq("one upstream call", calls.length, 1);
  ok("upstream is the built feed url",
    /theconversation\.com\/us\/world\/articles\.atom/.test(calls[0]));
  eq("reserved-rights entry skipped", data.articles.map((a) => a.id), ["111"]);
  eq("feed reported ok", [data.feeds[0].ok, data.feeds[0].count], [true, 1]);
  const a = data.articles[0] || {};
  eq("article license", a.license, "CC BY-ND 4.0");
  eq("article category passthrough", a.category, "world");
  ok("article body has the paragraph", Array.isArray(a.body) && a.body[0] && a.body[0].t === "p");
  ok("caption never enters", !(a.body || []).some((b) => /Caption/.test(b.text)));
  ok("words counted", a.words >= 250);

  canned = { status: 500, body: "boom" };
  calls = [];
  res = await worker.fetch(req("/conv?list=us:world:2,uk:world:2", PROD));
  eq("all feeds down is 502", res.status, 502);
  const down = await res.json();
  eq("both feeds reported down", down.feeds.map((f) => f.ok), [false, false]);

  /* Global Voices fallback routes: fixed queries, validated ids. */
  canned = { status: 200, body: '[{"id":1}]' };
  calls = [];
  res = await worker.fetch(req("/gv-posts", PROD));
  eq("gv-posts status", res.status, 200);
  eq("gv-posts passthrough", await res.text(), '[{"id":1}]');
  ok("gv-posts upstream is wp-json posts", /globalvoices\.org\/wp-json\/wp\/v2\/posts/.test(calls[0] || ""));

  calls = [];
  res = await worker.fetch(req("/gv-post?id=abc", PROD));
  eq("gv-post bad id refused", res.status, 400);
  eq("gv-post bad id zero upstream", calls.length, 0);

  res = await worker.fetch(req("/gv-post?id=862046", PROD));
  eq("gv-post status", res.status, 200);
  ok("gv-post upstream is single post", /wp-json\/wp\/v2\/posts\/862046/.test(calls[0] || ""));

  if (failed) {
    console.log("test_articles_worker: " + failed + " FAIL(s) of " + cases + " cases");
    process.exit(1);
  }
  console.log("test_articles_worker: ok (" + cases + " cases)");
})().catch((e) => {
  console.log("test_articles_worker crashed: " + (e && e.stack || e));
  process.exit(1);
});
