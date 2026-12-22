/* core/pair-suggestions.js — ready-made classic comparisons (VS.pairSuggestions).
   --------------------------------------------------------------------------------
   Pure reads and rewrites over the bundled catalogue in
   app/data/pair-suggestions.js (window.VS_PAIR_SUGGESTIONS), the
   core/shelves.js pattern: this file stores nothing and saves nothing.
   views/pairs.js owns the tap: the pairs list links to the compare form
   with ?ready=<slug>, and the form's classic chips call fill() in place.
   answerFor() rebuilds the parser's nine labelled lines (the exact shape
   the AI prompt asks for), so a ready-made comparison parses like a
   pasted answer and flows through the same Save path as any other.

   For tests: tools/tests/test_pairs.js loads this file with a hand-made
   VS.wordKey and checks the round-trip through core/pair-parse.js. */
(function () {
  "use strict";

  const keyOf = (w) => (typeof VS.wordKey === "function"
    ? VS.wordKey(w)
    : String(w || "").trim().toLowerCase());

  /* One pair, either order, as one identity: [low, high].join("|"). */
  const pairKey = (a, b) => [keyOf(a), keyOf(b)].sort().join("|");

  const all = () =>
    (typeof window !== "undefined" && Array.isArray(window.VS_PAIR_SUGGESTIONS)
      ? window.VS_PAIR_SUGGESTIONS
      : []).filter((s) => s && s.a && s.b);

  const slugOf = (s) => (s ? keyOf(s.a) + "-" + keyOf(s.b) : "");

  const bySlug = (slug) => {
    const wanted = String(slug || "").trim().toLowerCase();
    if (!wanted) return null;
    return all().find((s) => slugOf(s) === wanted) || null;
  };

  /* True when (a, b) is this suggestion's two words, in either order. */
  const matches = (s, a, b) => !!s && !!a && !!b &&
    ((keyOf(a) === keyOf(s.a) && keyOf(b) === keyOf(s.b)) ||
     (keyOf(a) === keyOf(s.b) && keyOf(b) === keyOf(s.a)));

  /* The suggestions the learner has not saved yet, catalogue order kept.
   * `saved` is the learner's saved pairs ({a, b}); the same two words in
   * either order are one pair, so a saved effect/affect hides the row. */
  const visible = (saved) => {
    const taken = new Set((saved || []).map((p) => pairKey(p && p.a, p && p.b)));
    return all().filter((s) => !taken.has(pairKey(s.a, s.b)));
  };

  /* The labelled answer text for one suggestion — the nine lines the
   * prompt (views/pairs.js promptNow) asks an AI for, filled in. Empty
   * fields are skipped, as pairAnswer() in the view does for a saved
   * pair saved without its raw answer. */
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

  VS.pairSuggestions = { all, slugOf, bySlug, matches, visible, answerFor, pairKey };
})();
