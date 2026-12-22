/* core/store-articles.js — read/saved articles, pasted articles and
   small meta flags.
   Split from core/store.js in the 2026-12-09 reorganization; behaviour is
   pinned by tools/tests/test_store.js. The shared state and save queue stay in
   core/store.js, reached here through the documented internal surface
   (VS.store._state/_save/...) — screens never call those.
   ------------------------------------------------------------------
   A pasted article (core/articles-fetch.js pastedArticle) is the
   learner's own copy of a page they pasted or opened from a text file.
   It is content, like a paper note: it is not a study card, carries no
   schedule, and survives Reset progress — but it is NOT a noteDoc, whose
   sanitized-HTML editor body cannot hold the reader's block shape, and
   it never travels through the fetch cache (the backup must carry it).
   Hence pastedArticles, with its own IndexedDB store (core/db.js): the
   normalizer below is the storage boundary, so a hand-made backup can
   only ever store validated blocks, https links and capped fields. */
(function () {
  "use strict";

  const MAX_PASTED = 100;
  const PASTE_ID = /^paste-[A-Za-z0-9_-]{1,48}$/;
  const PASTE_KINDS = new Set(["p", "h2", "h3", "blockquote"]);
  const pasteText = (v, max) => String(v == null ? "" : v).replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ").trim().slice(0, max);
  const pasteWords = (text) => (String(text || "").match(/[A-Za-z][A-Za-z'’-]*[A-Za-z]|[A-Za-z]/g) || []).length;

  function newPasteId(list) {
    let id;
    do { id = "paste-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
    while ((list || []).some((a) => a.id === id));
    return id;
  }

  /* One stored paste, or null when it holds no readable article. The
     whitelist also strips anything a hand-edited backup smuggles in
     (extra fields, script blocks, a javascript: link). */
  function cleanPasted(a, taken) {
    if (!a || typeof a !== "object" || Array.isArray(a)) return null;
    const body = [];
    (Array.isArray(a.body) ? a.body : []).forEach((b) => {
      if (!b || !PASTE_KINDS.has(b.t)) return;
      const text = pasteText(b.text, 2000);
      if (!text) return;
      if (body.length && body[body.length - 1].text === text) return;
      body.push({ t: b.t, text });
    });
    if (!body.length) return null;
    const words = pasteWords(body.map((b) => b.text).join("\n\n"));
    if (words < 20) return null;
    const created = (typeof a.created === "number" && isFinite(a.created) && a.created > 0)
      ? a.created
      : (Date.parse(a.published || "") || Date.now());
    let id = typeof a.id === "string" && PASTE_ID.test(a.id) && !taken.has(a.id) ? a.id : null;
    if (!id) id = newPasteId([...taken].map((x) => ({ id: x })));
    taken.add(id);
    const cat = /^[a-z-]{1,24}$/.test(String(a.category || "")) ? a.category : "world";
    const names = VS.articlesFetch && VS.articlesFetch.TAXONOMY;
    const hit = names && names.find((c) => c.key === cat);
    return {
      id,
      title: pasteText(a.title, 120) || body[0].text.slice(0, 80) || "Untitled article",
      summary: pasteText(a.summary, 400),
      category: cat,
      categoryName: hit ? hit.label : pasteText(a.categoryName, 40) || "World",
      author: "",
      origin: pasteText(a.origin, 120),
      published: typeof a.published === "string" && a.published ? a.published : new Date(created).toISOString(),
      created,
      url: /^https?:\/\/[^\s]+$/i.test(String(a.url || "").trim()) ? String(a.url).trim().slice(0, 300) : "",
      source: "Pasted by you",
      sourceKey: "paste",
      license: null,
      licenseUrl: "",
      changes: "Your own copy, kept only on this device. Nothing was sent anywhere.",
      levelBand: null,
      level: null,
      words,
      minutes: Math.max(1, Math.round(words / 200)),
      body,
    };
  }

  function normalizePastedArticles(st) {
    if (!Array.isArray(st.pastedArticles)) st.pastedArticles = [];
    const taken = new Set();
    const clean = [];
    st.pastedArticles.forEach((a) => {
      const one = cleanPasted(a, taken);
      if (one) clean.push(one);
    });
    /* Over the cap the newest survive (the popover never evicts on add;
       this is the restore/backup boundary only), stored oldest first. */
    clean.sort((x, y) => y.created - x.created);
    const kept = clean.slice(0, MAX_PASTED).sort((x, y) => x.created - y.created);
    st.pastedArticles = kept;
    return st;
  }

  const pasteFlush = (undo) => {
    const run = VS.store._flushOrRollback;
    if (typeof run === "function") return run(undo);
    return VS.store._flush ? VS.store._flush() : Promise.resolve(true);
  };

  Object.assign(VS.store, {
    articleIsRead: (id) => !!(VS.store._state().readArticles || {})[id],
    articleMarkRead(id) {
      if (!id) return false;
      const seen = VS.store._state().readArticles || (VS.store._state().readArticles = {});
      if (seen[id]) return false;
      seen[id] = VS.todayKey();
      VS.store._save();
      return true;
    },
    /* Read is the learner's own call (founder, 2026-12-22): marking and
       unmarking are both manual, never a side effect of opening,
       scrolling or a re-render. */
    articleUnmarkRead(id) {
      const seen = VS.store._state().readArticles || {};
      if (!id || !seen[id]) return false;
      delete seen[id];
      VS.store._save();
      return true;
    },
    /* A bookmark is not a lesson: one id, one day kept, nothing scheduled.
       It travels with the rest of the state in a backup, so saved articles
       survive a restore and a device transfer like every other choice. */
    articlesSaved: () => VS.store._state().savedArticles || {},
    articleIsSaved: (id) => !!(VS.store._state().savedArticles || {})[id],
    /** Toggle a bookmark. Returns its new state, or false for a bad id. */
    articleToggleSave(id) {
      if (!id) return false;
      const kept = VS.store._state().savedArticles || (VS.store._state().savedArticles = {});
      if (kept[id]) { delete kept[id]; VS.store._save(); return false; }
      kept[id] = VS.todayKey();
      VS.store._save();
      return true;
    },

    /* ── Pasted articles ────────────────────────────────────────── */
    pastedArticles: () => VS.store._state().pastedArticles || [],
    pastedArticle: (id) => (VS.store._state().pastedArticles || []).find((a) => a.id === id) || null,

    /** Add one validated paste. Async like noteDocCreate: resolves once
        the database holds it and rolls the write back when it does not.
        A full shelf refuses — deleting a paste is the learner's call. */
    async pastedAdd(article) {
      const list = VS.store._state().pastedArticles || (VS.store._state().pastedArticles = []);
      if (list.length >= MAX_PASTED) return { ok: false, error: "full" };
      const one = cleanPasted(article, new Set(list.map((a) => a.id)));
      if (!one) return { ok: false, error: "short" };
      list.push(one);
      VS.store._normalizePastedArticles(VS.store._state());
      const stored = VS.store._state().pastedArticles.find((a) => a.id === one.id) || one;
      VS.store._save();
      const ok = await pasteFlush(() => {
        const at = VS.store._state().pastedArticles.findIndex((a) => a.id === one.id);
        if (at >= 0) VS.store._state().pastedArticles.splice(at, 1);
      });
      return ok ? { ok: true, article: stored } : { ok: false, error: "storage" };
    },

    /** Take one paste out; returns it so a toast can put it back. */
    async pastedRemove(id) {
      const list = VS.store._state().pastedArticles || [];
      const i = list.findIndex((a) => a.id === id);
      if (i < 0) return null;
      const [gone] = list.splice(i, 1);
      if (VS.store._state().lastArticle && VS.store._state().lastArticle.id === id) {
        VS.store._state().lastArticle = null;
      }
      VS.store._save();
      const ok = await pasteFlush(() => { list.splice(i, 0, gone); });
      return ok ? gone : null;
    },

    /** Put a removed paste back, unless its id is taken again. */
    async pastedRestore(article) {
      if (!article || this.pastedArticle(article.id)) return false;
      const list = VS.store._state().pastedArticles || (VS.store._state().pastedArticles = []);
      if (list.length >= MAX_PASTED) return false;
      list.push(Object.assign({}, article));
      VS.store._normalizePastedArticles(VS.store._state());
      VS.store._save();
      const ok = await pasteFlush(() => {
        const at = VS.store._state().pastedArticles.findIndex((a) => a.id === article.id);
        if (at >= 0) VS.store._state().pastedArticles.splice(at, 1);
      });
      return ok;
    },

    /* ── Continue reading: the last article opened, one small fact ── */
    articleLast() {
      const p = VS.store._state().lastArticle;
      return p && typeof p.id === "string" && p.id ? Object.assign({}, p) : null;
    },
    /** Record where reading reached. The reader's tick calls this only
        when the percent actually changed, so scrolling stays one save
        per percent, never one per scroll event. */
    articleTouch(id, pct) {
      if (!id) return false;
      const p = Math.max(0, Math.min(100, Math.round(Number(pct) || 0)));
      const cur = VS.store._state().lastArticle;
      if (cur && cur.id === String(id) && cur.pct === p) return false;
      VS.store._state().lastArticle = { id: String(id), at: Date.now(), pct: p };
      VS.store._save();
      return true;
    },

    lastBackup: () => VS.store._state().lastBackup,
    markBackup() { VS.store._state().lastBackup = VS.todayKey(); VS.store._save(); },
    backupNudgeIgnored: () => VS.store._state().backupNudgeIgnored,
    communityHiddenAt: () => VS.store._state().communityHiddenAt || "",
    hideCommunity() { VS.store._state().communityHiddenAt = VS.todayKey(); VS.store._save(); },
    storageBarHiddenAt: () => VS.store._state().storageBarHiddenAt || "",
    hideStorageBar() { VS.store._state().storageBarHiddenAt = VS.todayKey(); VS.store._save(); },
    reminder: () => VS.store._state().reminder || "",
    setReminder(at) { VS.store._state().reminder = at; VS.store._save(); },
    weekSeen: () => VS.store._state().weekSeen || "",
    setWeekSeen(start) { if (VS.store._state().weekSeen !== start) { VS.store._state().weekSeen = start; VS.store._save(); } },
    milestoneSeen: () => VS.store._state().milestone || 0,
    setMilestoneSeen(n) { VS.store._state().milestone = n; VS.store._save(); },
    ignoreBackupNudge() { VS.store._state().backupNudgeIgnored = VS.todayKey(); VS.store._save(); },
  });
  VS.store._normalizePastedArticles = normalizePastedArticles;
  VS.store._MAX_PASTED = MAX_PASTED;
})();
