/* core/pair-suggestions.js — ready-made classic comparisons (VS.pairSuggestions).
   --------------------------------------------------------------------------------
   Pure reads and rewrites over the bundled catalogue in
   app/data/pair-suggestions.js (window.VS_PAIR_SUGGESTIONS), the
   core/shelves.js pattern: this file stores nothing and saves nothing.
   views/pairs.js owns the one-time planting: the first time the pairs
   page opens, the classics the learner has not saved yet become
   ordinary saved pairs through VS.store.pairSave, and a kv flag there
   makes sure a removed classic stays removed.

   answerFor() rebuilds the parser's nine labelled lines (the exact
   shape the AI prompt asks for), so a classic's comparison can be
   parsed back into fields through core/pair-parse.js — the same path
   a pasted answer takes — and Edit on a seeded pair reconstructs its
   paste box from the saved fields.

   For tests: tools/tests/test_pairs.js loads this file with a hand-made
   VS.wordKey/VS.pairKey and checks the round-trip and the filter. */
(function () {
  "use strict";

  /* The one pair identity (core/db.js VS.pairKey, next to the pairs
     store it keys), with a plain fallback for the bare-node tests. */
  const pairKey = (a, b) => (typeof VS.pairKey === "function"
    ? VS.pairKey(a, b)
    : [String(a || "").trim().toLowerCase(), String(b || "").trim().toLowerCase()].sort().join(" | "));

  const all = () =>
    (typeof window !== "undefined" && Array.isArray(window.VS_PAIR_SUGGESTIONS)
      ? window.VS_PAIR_SUGGESTIONS
      : []).filter((s) => s && s.a && s.b);

  /* The classics the learner has not saved yet, catalogue order kept.
   * `saved` is the learner's saved pairs ({a, b}); the same two words in
   * either order are one pair, so a saved effect/affect is never
   * planted twice. This is also the seed's missing list. */
  const visible = (saved) => {
    const taken = new Set((saved || []).map((p) => pairKey(p && p.a, p && p.b)));
    return all().filter((s) => !taken.has(pairKey(s.a, s.b)));
  };

  /* The labelled answer text for one classic — the nine lines the
   * prompt (views/pairs.js promptNow) asks an AI for, filled in. Empty
   * fields are skipped, as a saved pair without its raw answer is
   * rebuilt for Edit. */
  const LABELS = [
    ["difference", "difference"], ["first_when", "aWhen"], ["first_example", "aExample"],
    ["second_when", "bWhen"], ["second_example", "bExample"], ["trap", "trap"],
    ["wrong", "wrong"], ["right", "right"], ["memory", "memory"],
  ];

  const answerFor = (s) => {
    if (!s) return "";
    const lines = [];
    LABELS.forEach(([label, field]) => {
      if (s[field]) lines.push(label + ": " + String(s[field]).trim());
    });
    return lines.join("\n");
  };

  VS.pairSuggestions = { all, visible, answerFor, pairKey };
})();
