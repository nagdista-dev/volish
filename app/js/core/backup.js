/* core/backup.js — the full backup, saved the same way from every screen.
   ------------------------------------------------------------------
   A backup is the only copy of a learner's words that leaves this
   browser. "Backup & move" and "Start over" both go through here so
   the file name, the contents and the moment we call it saved can
   never drift apart.

   describe() reads a chosen file before a restore, so Backup & move
   can show what it holds (words, studied, notes, the day it was saved)
   before the learner picks Merge or Replace. It changes nothing.

   Chrome and Edge open the system save dialog. Browsers without it get
   a normal download. Cancelling the dialog rejects with AbortError and
   is deliberately not treated as a save. */
(function () {
  "use strict";

  function download(name, text, type) {
    const blob = new Blob([type === "text/csv" ? "\ufeff" + text : text], { type: type + ";charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  /** The full backup, indented so it stays readable if opened by hand. */
  function text() {
    return JSON.stringify(JSON.parse(VS.store.exportJSON()), null, 2);
  }

  function fileName() {
    return "volish-backup-" + VS.todayKey() + ".json";
  }

  /**
   * Save the backup where the learner chooses.
   * Resolves "saved" (file picker) or "downloaded" (fallback).
   * Rejects with AbortError when the learner closes the dialog.
   */
  async function save() {
    const name = fileName();
    if (typeof window.showSaveFilePicker !== "function") {
      download(name, text(), "application/json");
      VS.store.markBackup();
      return "downloaded";
    }
    let handle;
    try {
      // Open the dialog before any other async work: showSaveFilePicker
      // needs the click's activation, and a learner who cancels pays nothing.
      handle = await window.showSaveFilePicker({
        suggestedName: name,
        types: [{ description: "VOLISH backup", accept: { "application/json": [".json"] } }],
      });
    } catch (err) {
      // A page that cannot show the picker (a framed or restricted context)
      // still gets its backup through a normal download.
      if (err && err.name === "SecurityError") {
        download(name, text(), "application/json");
        VS.store.markBackup();
        return "downloaded";
      }
      throw err;
    }
    const body = text();
    const writable = await handle.createWritable();
    try {
      await writable.write(body);
      await writable.close();
    } catch (err) {
      try { await writable.abort(); } catch (ignore) { /* already closed */ }
      throw err;
    }
    VS.store.markBackup();
    return "saved";
  }

  /**
   * What a backup file holds, read before anything is restored, so the
   * learner can see it is the right file. Same test as the restore
   * itself (core/store-library.js mergeJSON/importJSON): the "volish"
   * marker, or the former "vocabstudy" one, and a words object. Returns
   * null when the text is not a VOLISH backup; changes nothing.
   *   { words, studied, notes, exported }   exported is "" on old files
   */
  function describe(text) {
    let data;
    try { data = JSON.parse(text); } catch (e) { return null; }
    if (!data || (data.app !== "volish" && data.app !== "vocabstudy") || !data.words || typeof data.words !== "object") return null;
    const box = (p) => (Array.isArray(p) ? p[0] : (p && p.box)) || 0;
    const library = Array.isArray(data.library) ? data.library.filter((w) => w && w.word) : [];
    const notes = data.notes && typeof data.notes === "object" ? Object.values(data.notes).filter(Boolean).length : 0;
    const docs = Array.isArray(data.noteDocs) ? data.noteDocs.length : 0;
    const todos = Array.isArray(data.todoTasks) ? data.todoTasks.length : 0;
    const pastes = Array.isArray(data.pastedArticles) ? data.pastedArticles.length : 0;
    return {
      words: library.length,
      studied: Object.values(data.words).filter((p) => box(p) > 0).length,
      notes,
      docs,
      todos,
      pastes,
      exported: /^\d{4}-\d{2}-\d{2}$/.test(data.exported || "") ? data.exported : "",
    };
  }

  function errorText(err) {
    if (err && err.name === "NotAllowedError") return VS.t("Couldn't save the backup. Saving was blocked. Try again, or choose a different folder.");
    if (err && err.name === "QuotaExceededError") return VS.t("Couldn't save the backup. There isn't enough space to save the backup.");
    return VS.t("Couldn't save the backup. Try again.");
  }

  VS.backup = { save, errorText, fileName, describe };
})();
