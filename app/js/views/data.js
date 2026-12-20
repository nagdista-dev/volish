/* views/data.js — "Backup & move": your data, in your hands.
   ------------------------------------------------------------------
   Everything lives in this browser, so this screen answers four
   questions in order (screen rebuild item 11, 2026-12-13):

     On this device        where the words are, what is there, when they
                           were last copied, and Save backup file (.json)
     Restore a backup      choose a file, see what it holds (core/backup.js
                           describe), then Merge or Replace
     Move to another       send the file, or the QR transfer card
       device              (views/transfer.js, loaded lazily, embedded)
     Words as a            Export (CSV, or copy as a table) and Import
       spreadsheet         (CSV/TSV) words
   and the quiet Start over strip at the end.

   #/backup is the canonical route; app.js rewrites the old #/data and
   #/transfer addresses here, and VS.views.data stays as an alias.
   #/backup?section=keep|restore|move|sheet lands on that section.
   ------------------------------------------------------------------ */
(function () {
  "use strict";
  const { html, icon } = VS;

  // The columns read back by Add words (word … tags), then your progress.
  const COLUMNS = ["word", "sense", "type", "level", "ipa", "definition", "example", "arabic", "tags", "synonyms", "context", "source",
                   "added", "status", "box", "next_recall", "right", "wrong", "note"];
  const exportOpts = { which: "all" };

  const wordsFor = (which) => (which === "studied" ? VS.allWords().filter((w) => VS.store.status(w.id) !== "new") : VS.allWords());

  function rows(words) {
    return words.map((w) => {
      const e = VS.store.word(w.id);
      return [w.word, w.sense, w.type, w.level, w.ipa, w.definition, w.example, w.arabic, w.tags.join(", "),
              w.synonyms.join(", "), w.context, w.source, w.added, VS.store.status(w.id), e.box, e.due, e.right, e.wrong, VS.store.note(w.id)];
    });
  }

  const csvCell = (v) => { const s = String(v == null ? "" : v); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
  const tsvCell = (v) => String(v == null ? "" : v).replace(/[\t\n]/g, " ");

  function download(name, text, type) {
    // A BOM makes Excel open the Arabic text as UTF-8.
    const blob = new Blob([type === "text/csv" ? "﻿" + text : text], { type: type + ";charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  /** Download any list of words as CSV — the library uses it for "Export these". */
  VS.exportCSV = function (words, name) {
    const lines = [COLUMNS.join(",")].concat(rows(words).map((r) => r.map(csvCell).join(",")));
    download("volish-" + (name || "words") + "-" + VS.todayKey() + ".csv", lines.join("\r\n"), "text/csv");
  };

  /* How old the last backup is, in days (null: never on this device). */
  function backupAge() {
    const last = VS.store.lastBackup();
    if (!last) return null;
    return Math.max(0, Math.round((new Date(VS.todayKey()) - new Date(last)) / 864e5));
  }
  const ageText = (days) => (days === 0 ? VS.t("Today") : days === 1 ? VS.t("Yesterday") : VS.agoText(days, "day"));
  // From two weeks the copy no longer holds this fortnight's recalls.
  const STALE_DAYS = 14;

  const longDate = (key) => VS.fmtDate(key, { day: "numeric", month: "long", year: "numeric" });

  /* A backup file picked for Restore, read before anything changes:
     { name, text, info } once read, { name, bad: true } when the file is
     not a VOLISH backup, null when no file is waiting. Cleared on every
     entry, so a file never waits across visits. */
  let picked = null;

  // The embedded QR transfer (views/transfer.js), loaded on first
  // mount: started once per entry, mounted on every render, left on
  // the way out — the same lifecycle the standalone page runs.
  let transferReady = false;
  let transferStarted = false;
  let jumped = false;          // the ?section= jump runs once per entry
  let focusPicked = false;     // move focus to the read file after a pick

  const transferActions = {};
  ["qr-send", "qr-receive", "qr-speed", "qr-stop", "qr-merge", "qr-replace"].forEach((name) => {
    transferActions[name] = (el, e) => {
      if (VS.transfer && VS.transfer.actions[name]) VS.transfer.actions[name](el, e);
    };
  });

  /* ?section= on #/backup lands on a section heading: keep (this
     device and Save), restore, move (#/transfer lands here), sheet. */
  const SECTIONS = { keep: "data-here-title", restore: "data-restore-title", move: "backup-move-title", sheet: "data-sheet-title" };

  /* 1 · On this device: where the words are, what is there, when they
     were last copied, and the one primary action — save a copy. */
  function hereCard() {
    const t = VS.store.totals();
    const notes = Object.keys(VS.store.notesAll()).length;
    const docs = (VS.store.noteDocs ? VS.store.noteDocs() : []).length;
    const age = backupAge();
    const warn = age === null
      ? html`<b>${VS.t("No copy yet.")}</b> ${VS.t("If this browser's data is cleared, your words go with it.")}`
      : age >= STALE_DAYS
        ? html`<b>${VS.msg("Your last copy is {count} old.", { count: VS.uiCount(age, "day") })}</b> ${VS.t("Save a new one so it holds what you've learned since.")}`
        : "";
    return html`
      <section class="card data-here" aria-labelledby="data-here-title">
        <div class="data-here-head">
          <span class="data-here-ico" aria-hidden="true">${icon("folder")}</span>
          <div class="data-here-copy">
            <h2 id="data-here-title" tabindex="-1">On this device</h2>
            <p>Saved in this browser only. Another browser or device starts empty, and clearing this site's data erases it.</p>
          </div>
        </div>
        <dl class="data-facts">
          <div><dt>Words</dt><dd>${VS.allWords().length}</dd></div>
          <div><dt>Studied</dt><dd>${t.started}</dd></div>
          <div><dt>Notes</dt><dd>${notes}</dd></div>
          <div><dt>Paper notes</dt><dd>${docs}</dd></div>
          <div><dt>Last backup</dt><dd>${age === null ? VS.t("Never") : ageText(age)}</dd></div>
        </dl>
        ${warn ? html`<p class="data-warn">${warn}</p>` : ""}
        <div class="data-save">
          <button class="btn btn-primary" type="button" data-action="data-backup">${icon("download")} <span>Save backup file</span></button>
          <p class="data-save-file">${VS.raw(VS.msg("{sentence}: {file}", {
            sentence: VS.t("One file with your words, progress, notes, history and settings"),
            file: '<code class="data-file-name" dir="ltr">' + VS.escape(VS.backup.fileName()) + "</code>",
          }))}</p>
        </div>
      </section>`;
  }

  /* 2 · Restore: one way in (choose the file), then what the file holds
     and the two ways to use it, each explained beside its button. */
  function restoreBody() {
    if (picked && picked.bad) {
      return html`
        <div class="data-picked" role="alert">
          <p class="data-picked-name"><code>${picked.name}</code></p>
          <p class="data-picked-bad">This isn't a VOLISH backup. Choose the <code>.json</code> file you saved with <b>Save backup file</b>.</p>
          <div class="row data-actions">
            <button class="btn" type="button" data-pick="restore">Choose another file</button>
          </div>
        </div>`;
    }
    if (picked) {
      const i = picked.info;
      const facts = [
        i.exported ? VS.msg("Saved {date}", { date: longDate(i.exported) }) : "",
        VS.uiCount(i.words, "word"),
        VS.msg("{n} studied", { n: i.studied }),
        VS.uiCount(i.notes, "note"),
        i.docs ? VS.uiCount(i.docs, "paper note") : "",
        i.todos ? VS.uiCount(i.todos, "task") : "",
      ].filter(Boolean).join(" · ");
      return html`
        <div class="data-picked" role="group" aria-labelledby="data-picked-name">
          <div class="data-picked-head">
            <p class="data-picked-name" id="data-picked-name" tabindex="-1"><code>${picked.name}</code></p>
            <p class="data-picked-facts">${facts}</p>
          </div>
          <div class="data-choices">
            <div class="data-choice">
              <button class="btn" type="button" data-action="data-merge">Merge with this device</button>
              <p>Keeps the words from both. For every word, the stronger memory wins.</p>
            </div>
            <div class="data-choice">
              <button class="btn btn-danger-quiet" type="button" data-action="data-replace">Replace this device</button>
              <p>This device takes the file's words and progress. Anything only here is lost.</p>
            </div>
          </div>
          <button class="btn btn-quiet data-picked-cancel" type="button" data-action="data-unpick">Cancel</button>
        </div>`;
    }
    return html`
      <div class="row data-actions">
        <button class="btn" type="button" data-pick="restore">Choose a backup file</button>
      </div>`;
  }

  /* 4 · Words as a spreadsheet: out (export) and in (import). */
  function sheetRows() {
    return html`
      <div class="data-rows">
        <div class="data-row">
          <div class="data-row-head">
            <p class="data-row-title">Export words</p>
            <p>${VS.msg("Status, place on the ruler, next recall, right and wrong answers, and your notes. {count}.", { count: VS.uiCount(wordsFor(exportOpts.which).length, "word") })}</p>
          </div>
          <div class="row data-actions">
            <div class="seg" role="group" aria-label="Which words">
              ${[["all", "All words"], ["studied", "Studied"]].map(([v, l]) =>
                html`<button type="button" data-action="data-which" data-value="${v}" aria-pressed="${exportOpts.which === v}">${VS.t(l)}</button>`)}
            </div>
            <button class="btn" type="button" data-action="data-csv">Download CSV</button>
            <button class="btn btn-quiet" type="button" data-action="data-copy">Copy as table</button>
          </div>
        </div>
        <div class="data-row">
          <div class="data-row-head">
            <p class="data-row-title">Import words</p>
            <p>${VS.raw(VS.msg("A {csv} or {tsv} from this app, Excel, Google Sheets or Notion. Only the word is needed; the meaning, definition and example fill in.", {
              csv: '<code dir="ltr">.csv</code>', tsv: '<code dir="ltr">.tsv</code>' }))}</p>
          </div>
          <div class="row data-actions">
            <button class="btn" type="button" id="importWordsBtn" data-pick="import">Choose a file</button>
            <input type="file" accept=".csv,.tsv,.txt,text/csv,text/tab-separated-values,text/plain" data-import-words hidden>
            <a class="btn btn-quiet" href="assets/sample-import.tsv" download>Sample table</a>
          </div>
        </div>
      </div>`;
  }

  /* Restore, step two: the same merge/replace the page has always run
     (core/store-library.js), the same reload once the database holds it. */
  async function applyRestore(mode) {
    if (!picked || !picked.text) return;
    if (mode === "replace") {
      const yes = await VS.confirm({
        title: "Replace everything on this device?",
        body: "Words and progress here that the backup doesn't have will be lost. This can't be undone.",
        confirmLabel: "Replace",
        tone: "danger", icon: "swap",
      });
      if (!yes) return;
    }
    const text = picked.text;
    const restored = mode === "merge" ? VS.store.mergeJSON(text) : VS.store.importJSON(text);
    if (!restored) { VS.toast("That file is not a VOLISH backup."); return; }
    picked = null;
    VS.toast(mode === "merge" ? "Backup merged." : "Backup restored.");
    // Reload so added words and settings apply everywhere — but only
    // once the database holds them (writes are async now, core/db.js).
    // A failed flush reloads back to the last saved state instead:
    // that is coherent, and the toast says the restore didn't stick.
    VS.store.flush().then(async (ok) => {
      if (!ok) VS.toast("Couldn't save on this device — that restore didn't stick. Try again.");
      // The merge/replace purge (core/store-library.js) started the
      // deletes; await it again so they land before the reload can
      // cut the page off mid-transaction. Idempotent. Merges purge
      // sessions only (decision 16); only a replace purges all.
      if (mode === "merge") {
        if (VS.sessions && VS.sessions.purgeSessionsOnly) await VS.sessions.purgeSessionsOnly();
      } else if (VS.sessions && VS.sessions.purgeAll) await VS.sessions.purgeAll();
      setTimeout(() => location.reload(), ok ? 0 : 6000);
    });
  }

  VS.views.backup = {
    title: () => "Backup & move",

    start() { transferStarted = false; jumped = false; picked = null; focusPicked = false; },

    render() {
      return html`
        <div class="page view-enter">
          <header class="page-head">
            <div class="page-head-copy">
              <h1>Backup &amp; move</h1>
            </div>
          </header>

          <div class="data-sections">
            ${hereCard()}

            <section class="data-sec" aria-labelledby="data-restore-title">
              <div class="section-title data-sec-title"><h2 id="data-restore-title" tabindex="-1">Restore a backup</h2></div>
              <p class="data-sec-hint">Open a backup file you saved, here or on another device. You'll see what's in it before anything changes.</p>
              ${restoreBody()}
              <input type="file" accept=".json,application/json" data-restore hidden>
            </section>

            <section class="data-sec backup-move" aria-labelledby="backup-move-title">
              <div class="section-title data-sec-title"><h2 id="backup-move-title" tabindex="-1">Move to another device</h2></div>
              <p class="data-sec-hint">Send your backup file to the other device and restore it there, or use the moving QR code: no internet, no account.</p>
              ${typeof VS.transferCard === "function"
                ? VS.transferCard()
                : html`<p class="hint">Loading the QR transfer…</p>`}
            </section>

            <section class="data-sec" aria-labelledby="data-sheet-title">
              <div class="section-title data-sec-title"><h2 id="data-sheet-title" tabindex="-1">Your words as a spreadsheet</h2></div>
              <p class="data-sec-hint">${VS.raw(VS.msg("For Excel, Google Sheets or Notion. A spreadsheet carries your words, not the rest of your progress: to keep everything, save a backup file. Any filtered list in the {library} can be exported too.", {
                library: '<a href="#/library">' + VS.escape(VS.t("Library")) + "</a>" }))}</p>
              ${sheetRows()}
            </section>

            <section class="data-start" aria-labelledby="start-over-title">
              <div>
                <h2 id="start-over-title">Start over</h2>
                <p>Delete every word, note and answer on this device and go back to the first day. You'll save a backup first.</p>
              </div>
              <a class="btn btn-danger-quiet" href="#/reset">Start over…</a>
            </section>

            <p class="hint data-foot">${VS.raw(VS.msg("Word sheets and PDFs to print: {link}.", {
              link: '<a href="#/print/pick">' + VS.escape(VS.t("Print & PDF")) + "</a>" }))}</p>
          </div>
        </div>`;
    },

    mount(root, params) {
      // The QR card: load its script once, start it once per entry, and
      // mount it on every render (its send loop and camera re-arm here).
      if (!transferReady) {
        VS.loadView("assets/js/views/transfer.js").then(() => {
          transferReady = true;
          if (VS.app.current() === "backup") VS.app.render();
        }).catch(() => { /* the placeholder stays; the backup jobs still work */ });
      } else if (VS.transfer) {
        if (!transferStarted) { VS.transfer.start(); transferStarted = true; }
        VS.transfer.mount(root);
      }
      // #/backup?section=… (#/transfer lands on "move"): land on that
      // section's heading, once per entry, the settings-jump way. The
      // router hands mount the raw query, so the section is read from
      // it (a parsed params.section would win the same way).
      const section = params && (params.section || new URLSearchParams(params.query || "").get("section"));
      const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (section && SECTIONS[section] && !jumped) {
        const heading = VS.$("#" + SECTIONS[section], root);
        if (heading) {
          jumped = true;
          heading.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "start" });
          heading.focus({ preventScroll: true });
        }
      }
      // A file was just read for Restore: keep the keyboard with it.
      if (focusPicked) {
        focusPicked = false;
        const at = VS.$("#data-picked-name", root) || VS.$('[data-pick="restore"]', root);
        if (at) {
          at.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "nearest" });
          at.focus({ preventScroll: true });
        }
      }
      // The visible buttons open the hidden pickers: a hidden input inside a
      // label cannot take keyboard focus, so Tab would skip the whole action.
      VS.$$("[data-pick]", root).forEach((btn) => btn.addEventListener("click", () => {
        const input = btn.dataset.pick === "import"
          ? VS.$("[data-import-words]", root)
          : VS.$("[data-restore]", root);
        if (input) input.click();
      }));
      const importWords = VS.$("[data-import-words]", root);
      if (importWords) importWords.addEventListener("change", async () => {
        const file = importWords.files[0];
        importWords.value = "";                    // the same file can be chosen again
        if (!file) return;
        let text = "";
        try { text = await file.text(); } catch (e) { VS.toast("That file could not be read."); return; }
        const parsed = VS.importer.parse(text).rows;
        const bad = parsed.filter((r) => !r.word || r.issues.some((i) => i.kind === "error")).length;
        const rows = parsed
          .filter((r) => r.word && !r.issues.some((i) => i.kind === "error"))
          .map((r) => { const w = Object.assign({}, r); delete w.issues; delete w.line; return w; });
        if (!rows.length) { VS.notify({kind:"warning", title:"No words added", body:"Add a word column first."}); return; }
        // Pre-filter same-meaning rows (exact or probable paraphrase) against
        // the library and earlier kept rows, counted with the other dupes.
        // Tiers follow the fields each row carries: Arabic tiers (A–C)
        // always apply; a paraphrase (D) needs definition or sense evidence.
        const keptRows = [];
        let filteredDupes = 0;
        rows.forEach((r) => {
          // Headword first (wordKey equality, like every other gate):
          // meaningTier would return null on a mismatch anyway, but asking
          // it about every library word for every row tokenises needlessly.
          const sameMeaning = (x) => VS.wordKey(x.word) === VS.wordKey(r.word) &&
            typeof VS.meaningTier === "function" && VS.meaningTier(r, x);
          const hit = (VS.words || []).some(sameMeaning) || keptRows.some(sameMeaning);
          if (hit) filteredDupes++;
          else keptRows.push(r);
        });
        const result = VS.saveWords(keptRows);
        const added = result.added.length;
        const dupes = result.skipped.length + filteredDupes;
        const needAr = result.needsArabic.length;
        if (!added) {
          if (dupes) VS.toast("Those words are already in your library.");
          else if (needAr) VS.toast("Add an Arabic meaning to tell those words apart.");
          else VS.toast("No words could be imported from that file.");
          return;
        }
        const tail = [
          dupes ? VS.msg("{n} already here", { n: dupes }) : "",
          needAr ? VS.msg(needAr === 1 ? "{n} needs Arabic" : "{n} need Arabic", { n: needAr }) : "",
          bad ? VS.msg("{n} skipped", { n: bad }) : "",
        ].filter(Boolean);
        VS.sfx.play("done");
        VS.toast(VS.msg("Added {words}.", { words: VS.uiCount(added, "word") }) + (tail.length ? " — " + tail.join(", ") : ""));
        VS.app.render();
        const pick = VS.$("#importWordsBtn");      // keep the keyboard where the import began
        if (pick) pick.focus({ preventScroll: true });
      });
      // Restore, step one: read the chosen file and show what it holds.
      // Nothing on this device changes until Merge or Replace.
      const restoreInput = VS.$("[data-restore]", root);
      if (restoreInput) restoreInput.addEventListener("change", async () => {
        const file = restoreInput.files[0];
        restoreInput.value = "";                   // the same file can be chosen again
        if (!file) return;
        let text = "";
        try { text = await file.text(); } catch (e) { VS.toast("That file could not be read."); return; }
        const info = VS.backup.describe(text);
        picked = info ? { name: file.name, text, info } : { name: file.name, bad: true };
        focusPicked = true;
        VS.app.render();
      });
    },

    leave() { if (VS.transfer) VS.transfer.leave(); },

    actions: Object.assign({
      "data-backup"(el) {
        const label = el.textContent;
        el.disabled = true;
        el.textContent = VS.t("Saving…");
        VS.backup.save().then((how) => {
          VS.toast(how === "saved" ? "Backup saved." : "Backup saved to your downloads.");
          VS.app.render();
        }).catch((err) => {
          el.disabled = false;
          el.textContent = label;
          if (err && err.name === "AbortError") return;     // the learner closed the save dialog
          VS.toast(VS.backup.errorText(err));
        });
      },
      "data-merge"() { applyRestore("merge"); },
      "data-replace"() { applyRestore("replace"); },
      "data-unpick"() {
        picked = null;
        VS.app.render();
        const again = VS.$('[data-pick="restore"]');
        if (again) again.focus({ preventScroll: true });
      },
      "data-which"(el) { exportOpts.which = el.dataset.value; VS.app.render(); },
      "data-csv"() { VS.exportCSV(wordsFor(exportOpts.which)); },
      "data-copy"() {
        const lines = [COLUMNS.join("\t")].concat(rows(wordsFor(exportOpts.which)).map((r) => r.map(tsvCell).join("\t")));
        navigator.clipboard.writeText(lines.join("\n"))
          .then(() => VS.toast("Copied — paste it into Google Sheets or Excel."))
          .catch(() => VS.toast("Copying isn't allowed here — use Download CSV."));
      },
    }, transferActions),
  };

  // The old door, kept registered: #/data rewrites to #/backup in the
  // router before it can land here, but nothing breaks if it does.
  VS.views.data = VS.views.backup;
})();
