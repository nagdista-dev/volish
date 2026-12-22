/* core/store-notes.js — the learner's own paper notes (VS.store.noteDoc*).
   Split from core/store.js in the 2026-12-09 pattern (store-pairs.js is
   the sibling); behaviour is pinned by tools/tests/test_notes.js. The
   shared state and save queue stay in core/store.js, reached here
   through the documented internal surface (VS.store._state/_save/...) —
   screens never call those.
   ------------------------------------------------------------------
   A note document is content, like a confusing pair or a wallet slip:
   it is not a study card, carries no schedule, and survives Reset
   progress — but it is NOT the per-word "note" (state.notes, a memory
   trick on a word card). The two never share a field: the per-word
   purge at boot deletes notes whose word is gone (core/store.js),
   which would erase a document. Hence noteDocs, with its own
   IndexedDB store (core/db.js).

   The body is the small HTML subset core/note-format.js sanitizes;
   save and normalize both run it, so neither the editor nor a
   hand-edited backup can store markup outside the subset. */
(function () {
  "use strict";

  const MAX_DOCS = 300;
  const MAX_TITLE = 120;
  const docText = (v, max) => String(v || "").replace(/\s+/g, " ").trim().slice(0, max);
  const docTime = (v) => (typeof v === "number" && isFinite(v) && v > 0 ? Math.round(v) : 0);

  function newDocId(docs) {
    let id;
    do { id = "n" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
    while ((docs || []).some((d) => d.id === id));
    return id;
  }

  /* A stored document: { id, title, body, created, updated } with ms
     timestamps. An empty shell (no title, no words) is not content —
     it is dropped here, which also cleans up a new note abandoned
     mid-write. Over the cap, the most recently edited survive. */
  function normalizeNoteDocs(st) {
    if (!Array.isArray(st.noteDocs)) st.noteDocs = [];
    const seen = new Set();
    const clean = st.noteDocs.reduce((out, d) => {
      if (!d || typeof d !== "object") return out;
      const title = docText(d.title, MAX_TITLE);
      const body = VS.noteSanitize(String(d.body || ""));
      if (!title && !VS.notePlainText(body)) return out;
      const id = typeof d.id === "string" && /^n[A-Za-z0-9_-]{1,48}$/.test(d.id) && !seen.has(d.id)
        ? d.id : newDocId(out);
      const created = docTime(d.created) || docTime(d.updated) || Date.now();
      out.push({
        id, title, body, created,
        updated: docTime(d.updated) || created,
      });
      seen.add(id);
      return out;
    }, []);
    clean.sort((a, b) => b.updated - a.updated);
    const kept = clean.slice(0, MAX_DOCS).sort((a, b) => a.created - b.created);
    st.noteDocs = kept;
    return st;
  }

  /* Roll a mutation back when the flush fails, unless the learner has
     already written past it (a debounced autosave may land while they
     type) — the newer text wins and the next save retries the diff. */
  async function flushOrRollback(undo) {
    if (await VS.store._flush()) return true;
    undo();
    VS.store._save();
    return false;
  }

  Object.assign(VS.store, {
    noteDocs: () => VS.store._state().noteDocs || [],
    noteDocLimit: MAX_DOCS,

    noteDoc(id) {
      return (VS.store._state().noteDocs || []).find((d) => d.id === id) || null;
    },

    /** A fresh empty document, already in the state (the editor
        fills it). Null when the shelf is full — never an eviction. */
    async noteDocCreate() {
      const list = VS.store._state().noteDocs || (VS.store._state().noteDocs = []);
      if (list.length >= MAX_DOCS) return null;
      const now = Date.now();
      const doc = { id: newDocId(list), title: "", body: "", created: now, updated: now };
      list.push(doc);
      VS.store._save();
      const ok = await flushOrRollback(() => {
        const at = list.findIndex((x) => x.id === doc.id);
        if (at >= 0) list.splice(at, 1);
      });
      return ok ? doc : null;
    },

    /** Save one document's title/body (sanitized here, always).
        Async like pairSave: resolves once the database holds it, and
        rolls this write back when it does not. The editor debounces
        its keystrokes into this call; an empty-all-over save simply
        updates the timestamps until the editor prunes the shell. */
    async noteDocSave(id, fields) {
      const doc = this.noteDoc(id);
      if (!doc) return { ok: false, error: "gone" };
      const f = fields || {};
      const before = { title: doc.title, body: doc.body, updated: doc.updated };
      const title = docText(f.title !== undefined ? f.title : doc.title, MAX_TITLE);
      const body = VS.noteSanitize(String(f.body !== undefined ? f.body : doc.body));
      /* Opening, printing or re-saving unchanged words is not an
         edit: the edited day only moves when the words do. */
      if (title === doc.title && body === doc.body) return { ok: true, doc };
      doc.title = title;
      doc.body = body;
      doc.updated = Date.now();
      const mine = { title, body };
      VS.store._save();
      const ok = await flushOrRollback(() => {
        if (doc.title === mine.title && doc.body === mine.body) Object.assign(doc, before);
      });
      return ok ? { ok: true, doc } : { ok: false, error: "storage" };
    },

    /** Take one document out; returns it so a toast can put it back.
        Async, like pairRemove. */
    async noteDocRemove(id) {
      const list = VS.store._state().noteDocs || [];
      const i = list.findIndex((d) => d.id === id);
      if (i < 0) return null;
      const [gone] = list.splice(i, 1);
      /* Its AI-paste draft dies with it (kv row keyed by the same id). */
      if (VS.db && VS.db.kvDel) VS.db.kvDel("noteAiPaste:" + id);
      VS.store._save();
      const ok = await flushOrRollback(() => { list.splice(i, 0, gone); });
      return ok ? gone : null;
    },

    /** Put a removed document back, unless its id is taken again. */
    async noteDocRestore(doc) {
      if (!doc || typeof doc !== "object") return false;
      const list = VS.store._state().noteDocs || (VS.store._state().noteDocs = []);
      if (this.noteDoc(doc.id) || list.length >= MAX_DOCS) return false;
      const back = Object.assign({}, doc, {
        title: docText(doc.title, MAX_TITLE),
        body: VS.noteSanitize(String(doc.body || "")),
      });
      list.push(back);
      VS.store._normalizeNoteDocs(VS.store._state());
      VS.store._save();
      const ok = await flushOrRollback(() => {
        const at = (VS.store._state().noteDocs || []).findIndex((x) => x.id === back.id);
        if (at >= 0) VS.store._state().noteDocs.splice(at, 1);
      });
      return ok;
    },
  });
  VS.store._normalizeNoteDocs = normalizeNoteDocs;
  VS.store._flushOrRollback = flushOrRollback;
  VS.store._MAX_NOTEDOCS = MAX_DOCS;
})();
