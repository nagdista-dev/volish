#!/usr/bin/env node
/* tools/tests/test_split.js — split view pane specs (views/split.js).
   ------------------------------------------------------------------
   The URL is the pair's memory: parseSpecs reads ?left/?right
   sub-routes into pane specs, never puts the same base on both
   sides, and falls back to wallet|votube for anything unknown.
   buildHash/pathOf round-trip the sub-routes a pane link carries.

        node tools/tests/test_split.js        (no dependencies)
   ------------------------------------------------------------------ */
"use strict";
const path = require("path");

global.window = {};
global.VS = {
  views: { wallet: {}, votube: {}, votubeChannels: {}, votubeChannel: {}, votubeWatch: {} },
  /* A stand-in for app.js's real parser, for the allowed routes only. */
  parseRoute(hash) {
    const [p, query = ""] = String(hash).replace(/^#\/?/, "").split("?");
    const parts = p.split("/").filter(Boolean);
    if (parts[0] === "wallet" || parts[0] === "pocket") return { view: "wallet", query };
    if (parts[0] === "votube") {
      if (parts[1] === "channels") return { view: "votubeChannels", query };
      if (parts[1] === "channel" && parts[2]) return { view: "votubeChannel", id: parts[2], query };
      if (parts[1] === "watch" && parts[2]) return { view: "votubeWatch", id: parts[2], query };
      return { view: "votube", query };
    }
    return { view: "notfound" };
  },
};
require(path.join(__dirname, "..", "..", "app", "js", "views", "split.js"));
const S = global.VS.splitSpec;

let failed = 0, cases = 0;
const fail = (m) => { failed++; console.log("  FAIL  " + m); };
const eq = (name, got, want) => {
  cases++;
  if (JSON.stringify(got) !== JSON.stringify(want)) fail(name + ": got " + JSON.stringify(got) + ", expected " + JSON.stringify(want));
};
const ok = (name, cond) => { cases++; if (!cond) fail(name); };

const views = (specs) => [specs.left.view, specs.right.view];
const paths = (specs) => [specs.left.path, specs.right.path];

eq("defaults are wallet|votube", views(S.parseSpecs("")), ["wallet", "votube"]);
eq("unknown pages fall back", views(S.parseSpecs("left=settings&right=home")), ["wallet", "votube"]);
eq("order is the learner's choice", views(S.parseSpecs("left=votube&right=wallet")), ["votube", "wallet"]);
eq("same base twice: the other side takes the other page",
  views(S.parseSpecs("left=votube/watch/abc123XYZ09&right=votube")), ["votubeWatch", "wallet"]);
eq("same base twice mirrored",
  views(S.parseSpecs("left=wallet&right=wallet%3Ffolder%3Dgeneral")), ["wallet", "votube"]);
eq("sub-route paths survive the round trip",
  paths(S.parseSpecs("left=" + encodeURIComponent("wallet?folder=general") + "&right=" + encodeURIComponent("votube/watch/abc123XYZ09"))),
  ["wallet?folder=general", "votube/watch/abc123XYZ09"]);
eq("buildHash encodes both panes",
  S.buildHash("wallet?folder=general", "votube"),
  "#/split?left=wallet%3Ffolder%3Dgeneral&right=votube");
/* The Pocket route (2026-12-22): pocket specs parse to the wallet view and
   keep their canonical path; legacy wallet specs still parse. */
eq("pocket spec parses to the wallet view",
  views(S.parseSpecs("left=" + encodeURIComponent("pocket?folder=general") + "&right=votube")), ["wallet", "votube"]);
eq("pocket sub-route paths survive the round trip",
  paths(S.parseSpecs("left=" + encodeURIComponent("pocket?folder=general") + "&right=votube")),
  ["pocket?folder=general", "votube"]);
eq("pathOf rebuilds a watch sub-route",
  S.pathOf({ view: "votubeWatch", id: "abc123XYZ09", query: "list=all" }),
  "votube/watch/abc123XYZ09?list=all");
eq("pathOf rebuilds a channel sub-route",
  S.pathOf({ view: "votubeChannel", id: "UCabc", query: "" }), "votube/channel/UCabc");
eq("clampRatio bounds the divider",
  [S.clampRatio(3), S.clampRatio(97), S.clampRatio("x"), S.clampRatio(62.4)],
  [25, 75, 50, 62.4]);
ok("bases classify sub-views", S.baseOf("votubeWatch") === "votube" && S.baseOf("wallet") === "wallet" && S.baseOf("home") === "");

if (failed) {
  console.log("test_split FAILED (" + failed + " problem(s), " + cases + " cases)");
  process.exit(1);
}
console.log("test_split OK (" + cases + " cases)");
