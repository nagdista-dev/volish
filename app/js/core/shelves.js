/* core/shelves.js — Shelves catalogue reads (VS.shelves).
   ----------------------------------------------------------
   Pure reads over the bundled catalogue in app/data/shelves.js
   (window.VS_SHELVES), the Courses pattern (core/courses.js):
   this file stores nothing and writes nothing. Membership "already
   in your Library" is derived live from VS.words through the one
   duplicate test (VS.findSameWord: same headword, same Arabic
   meaning), so the shelves need no progress store of their own and
   a catalogue edit can never orphan learner progress.

   Adding is the view's job through VS.store.saveUserWords with
   VS.shelves.toWord(entry, shelf) copies — never catalogue objects
   themselves, so the store can never mutate the shipped data. */
(function () {
  "use strict";

  const all = () =>
    (window.VS_SHELVES || []).filter((s) => s && s.id && Array.isArray(s.words));

  const byId = (id) => all().find((s) => s.id === String(id || "")) || null;

  const entries = (shelf) => (shelf && Array.isArray(shelf.words) ? shelf.words : []);

  /* The one duplicate test, guarded: before the store loads there is
     no library to be a duplicate of, and every card simply reads as
     not-yet-added. */
  const inLibrary = (entry) =>
    !!(entry && typeof VS.findSameWord === "function" && VS.words &&
      VS.findSameWord(entry.word, entry.sense, entry.arabic));

  /* { total, added, left[] } for one shelf, computed at read time. */
  const counts = (shelf) => {
    const list = entries(shelf);
    const left = list.filter((e) => !inLibrary(e));
    return { total: list.length, added: list.length - left.length, left };
  };

  /* A clean library-word copy of one catalogue entry: the shelf's
     name rides as its tag (so the Library tag filter and pick scopes
     can find the shelf again), nested fields are copied so a later
     save can never write back into the catalogue. */
  const toWord = (entry, shelf) => ({
    word: entry.word,
    sense: entry.sense || "",
    type: entry.type || "",
    level: entry.level || "",
    ipa: entry.ipa || "",
    arabic: entry.arabic || "",
    definition: entry.definition || "",
    example: entry.example || "",
    memory: entry.memory || "",
    mistake: entry.mistake
      ? { wrong: entry.mistake.wrong || "", right: entry.mistake.right || "", why: entry.mistake.why || "" }
      : null,
    goes: Array.isArray(entry.goes) ? entry.goes.slice() : [],
    tags: shelf && shelf.title ? [shelf.title] : [],
  });

  /* Learner-level shelf first, catalogue order kept otherwise (the
     featured-first pattern of Paths/Courses browse). */
  const ordered = () => {
    const list = all();
    let lvl = "";
    try { lvl = typeof VS.myLevel === "function" ? String(VS.myLevel() || "") : ""; } catch (e) { lvl = ""; }
    if (!lvl) return list;
    return list
      .map((s, i) => ({ s, i, mine: s.level === lvl ? 0 : 1 }))
      .sort((a, b) => (a.mine - b.mine) || (a.i - b.i))
      .map((x) => x.s);
  };

  /* Grouped search: [{ shelf, entries }] for shelves with a match.
     English matches the headword (and, via the shelf title, the whole
     shelf); an Arabic query matches glosses through VS.arKey folding
     (the same normalization the duplicate test uses), so a query in
     either script finds the card. A blank query is the full
     catalogue grouped — the browse page's own shape. */
  const search = (q) => {
    const query = String(q || "");
    const en = query.trim().toLowerCase();
    const arKey = typeof VS.arKey === "function" ? VS.arKey(query) : "";
    const arQuery = !!(arKey && !/^[a-z0-9\s]+$/.test(arKey));
    const out = [];
    all().forEach((shelf) => {
      if (!en && !arQuery) { out.push({ shelf, entries: entries(shelf).slice() }); return; }
      const titleHit = en && String(shelf.title || "").toLowerCase().includes(en);
      const hits = entries(shelf).filter((e) =>
        titleHit ||
        (en && String(e.word || "").toLowerCase().includes(en)) ||
        (arQuery && typeof VS.arKey === "function" && VS.arKey(e.arabic).includes(arKey)));
      if (hits.length) out.push({ shelf, entries: hits });
    });
    return out;
  };

  const totals = () => {
    let words = 0, added = 0;
    all().forEach((s) => { const c = counts(s); words += c.total; added += c.added; });
    return { shelves: all().length, words, added };
  };

  VS.shelves = { all, byId, entries, inLibrary, counts, toWord, ordered, search, totals };
})();
