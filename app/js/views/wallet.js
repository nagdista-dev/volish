/* views/wallet.js — words saved for later, filed in folders.
   ------------------------------------------------------------------
   A learner's pocket of slips, not a second library. Words arrive three
   ways: typed into the capture bar at the top of the page ("save it for
   later" — English or Arabic, Arabic kept exactly as written), kept from
   a word card while reading with the sentence that made them tap, or sent
   by a friend. Nothing here is studied or scheduled until the learner
   chooses one of two doors on a slip: Make with AI (Add → With AI for
   English, Add → From Arabic for an Arabic slip, the sentence and the
   Arabic carried into the prompt) or Add now (the library, or the Add
   form when Auto-fill is off). The word leaves when it is added.

   Folders are a filing cabinet, not a second wallet: General is where quick
   saves land, Shared is where a friend's words land, and the learner can
   make more (a film, a book, work) and move slips between them. A word still
   exists once in the whole wallet. The chosen folder lives in the address
   (#/wallet?folder=film), so it survives a refresh and can be linked.

   The page shape (rebuilt as a filing desk, 2026-12-15; the ruled list
   itself is screen rebuild item 6, kept): the shared page head (title,
   one line, Make all with AI), then the desk (.wallet-desk) — the keep
   panel you write a word on (a labelled field and Save, then where it
   saves to and the sentence door), the folders, and one main column
   (.wallet-main) holding the tools and the words as ruled notebook
   lines, with no sticky tool layer over them. Below 1024px the desk
   stacks in one column; from 1024px the folders become drawer tabs in a
   sticky rail at the left and keep, tools and list stay in the main
   column at notebook measure. Search, Show, Sort and Select sit above
   the list only when there are two words or more; the ticks and the
   bulk bar appear only in select mode. Colour only where it means
   something: the accent on actions, the highlighter on the word inside
   its sentence (the learner's memory).

   The wallet is content, not progress (core/store.js): it and its folders
   survive Reset progress, travel in the backup, and merge by word. Removing
   one is a loss, so it carries an Undo; clearing a folder asks first and
   touches only that folder. */
(function () {
  "use strict";
  const { html, icon } = VS;

  const st = {
    q: "",                 // the search box
    sentence: false,       // whether "where you met it" is open
    folder: "all",         // "all" or a folder id
    draft: "",             // the pocket's typed word, kept across folder switches
    draftSentence: "",     // …and its optional sentence
    createName: "",        // the New folder field in the sheet
    createError: "",
    rename: "",            // the folder id being renamed in the sheet
    renameName: "",
    renameError: "",
    moveIds: [],           // every slip the move sheet holds (one or many)
    sort: "new",           // in-memory slip order: newest | oldest | A–Z
    qf: "all",             // in-memory quick filter: all | en | ar | sentence | meaning
    destOverride: "",      // the pocket's chosen "Saving to" folder ("" = current folder)
    selIds: new Set(),     // slips ticked for a bulk action
    selecting: false,      // select mode: ticks show, the per-word doors step back
  };

  const folders = () => VS.store.walletFolders();
  const folderName = (id) => (typeof VS.store.walletFolderDisplayName === "function"
    ? VS.store.walletFolderDisplayName(id) : VS.store.walletFolderName(id));
  const folderHref = (id) => "#/wallet" + (id && id !== "all" ? "?folder=" + encodeURIComponent(id) : "");

  /* The search in the address (decision 12): #/wallet?folder=…&q=…, capped
     at 120 characters. "All" stays implicit, exactly as folderHref writes
     it, and an empty search is left out — so a folder chip link (which
     carries no q) clears the search by arriving, as it always cleared it
     in the module. Pure, so the URL shape can be pinned in tests. */
  function walletQUrl(folder, q) {
    const parts = [];
    if (folder && folder !== "all") parts.push("folder=" + encodeURIComponent(folder));
    const term = String(q || "").slice(0, 120);
    if (term) parts.push("q=" + encodeURIComponent(term));
    return "#/wallet" + (parts.length ? "?" + parts.join("&") : "");
  }
  function parseWalletQ(query) {
    let folder = "all", q = "";
    try {
      const sp = new URLSearchParams(String(query || "").replace(/^\?/, ""));
      folder = sp.get("folder") || "all";
      q = (sp.get("q") || "").slice(0, 120);
    } catch (e) { /* an unreadable query is no folder and no search */ }
    return { folder, q };
  }
  VS._browse = Object.assign(VS._browse || {}, { walletQUrl, parseWalletQ });
  let walletQTimer = null;
  /* The search last WRITTEN to the address (typed searches land there only
     when the 300ms debounce fires). The browse signature keys on this, not
     on the live st.q: a place captured inside the debounce window must land
     under the signature return navigation (URL / tab lastUrl, which never
     saw the unlanded search) will compute — keyed on st.q it would orphan
     the record. Kept in sync at every wallet URL write below. */
  let qInUrl = "";
  let browseScrollHandler = null, browseRestoreBusy = false, browsePendingRestore = false, browsePendingSig = null;
  let browseScroller = null, browseScrollTarget = null;   // split view: the pane scroller, or null for the window
  const inSplit = () => VS.app && VS.app.current && VS.app.current() === "split";
  const validFolder = (id) => id === "all" || !!VS.store.walletFolder(id);
  const destId = () => (st.folder === "all" ? "general" : st.folder);
  /* The pocket's destination: the learner's explicit pick wins over the
     folder on screen, across folder switches; a pick whose folder has gone
     falls back silently to destId(). */
  const effectiveDest = () =>
    st.destOverride && st.destOverride !== "all" && VS.store.walletFolder(st.destOverride)
      ? st.destOverride : destId();
  const arNameAttrs = (t) => (VS.isArabicTyping(t) ? VS.raw('lang="ar" dir="rtl"') : "");
  let folderRO = null;            // watches the chip row for the edge fade
  let walletKeyHandler = null;    // "/" and Esc-in-search, removed on leave
  let walletResizeHandler = null; // sentence-toggle tidy on resize, removed on leave
  let walletRootEl = null;        // the mount root holding walletChange, removed on leave

  /* Clear the search now, not after the debounce: the timer dies, the module
     and URL searches empty together, and the address is rewritten at once. */
  function syncClearSearch() {
    if (walletQTimer) { clearTimeout(walletQTimer); walletQTimer = null; }
    st.q = "";
    qInUrl = "";
    VS.replaceAddress(VS.cleanPath() + walletQUrl(st.folder, ""));
  }

  /* Delegated change for the native controls (sort, pocket destination,
     slip checkboxes): update state, re-render, put focus back where it was. */
  function walletChange(e) {
    const t = e.target;
    if (!t || !t.closest) return;
    const cb = t.closest(".wallet-select");
    if (cb) {
      const id = cb.dataset.id;
      if (cb.checked) st.selIds.add(id); else st.selIds.delete(id);
      VS.app.render();
      const again = document.querySelector(`.wallet-select[data-id="${CSS.escape(id)}"]`);
      if (again) again.focus({ preventScroll: true });
      return;
    }
    if (t.closest("[data-wallet-sort]")) {
      st.sort = t.value;
      VS.app.render();
      const again = document.querySelector("[data-wallet-sort]");
      if (again) again.focus({ preventScroll: true });
      return;
    }
    if (t.closest("[data-wallet-qf]")) {
      st.qf = QF_DEFS.some(([k]) => k === t.value) ? t.value : "all";
      VS.app.render();
      const again = document.querySelector("[data-wallet-qf]");
      if (again) again.focus({ preventScroll: true });
      return;
    }
    if (t.closest("[data-wallet-dest]")) {
      st.destOverride = t.value;
      VS.app.render();
      const again = document.querySelector("[data-wallet-dest]");
      if (again) again.focus({ preventScroll: true });
    }
  }

  /* Quick filters, classified over the folder list on screen. */
  const QF_DEFS = [
    ["all", "All"], ["en", "English"], ["ar", "Arabic"],
    ["sentence", "Sentence"], ["meaning", "Meaning"],
  ];
  function qfMatch(e, key) {
    const arabic = VS.isArabicTyping(e.word);
    if (key === "en") return !arabic;
    if (key === "ar") return arabic;
    if (key === "sentence") return !!String(e.sentence || "").trim();
    if (key === "meaning") return !arabic && !!e.definition;
    return true;
  }
  function qfCounts(list) {
    const counts = {};
    QF_DEFS.forEach(([key]) => {
      counts[key] = list.filter((e) => qfMatch(e, key)).length;
    });
    return counts;
  }
  /* The slips on screen: folder list, then quick filter, then sort. The
     folder list is newest first; oldest reverses it, A–Z orders by the word
     itself (Arabic words by their own text). */
  function computeViewList(list) {
    const view = list.filter((e) => qfMatch(e, st.qf));
    if (st.sort === "old") return view.slice().reverse();
    if (st.sort === "az") {
      return view.slice().sort((a, b) =>
        String(a.word || "").localeCompare(String(b.word || ""), undefined, { sensitivity: "base" }));
    }
    return view;
  }
  function selectedEntries() {
    return snapshot().all.filter((e) => st.selIds.has(e.id));
  }

  /** The kept sentence with the kept word highlighted, the way a teacher
      would underline it. Falls back to the plain sentence when the form
      in the sentence is too different to find. */
  function sentence(e) {
    const hit = VS.findIn({ word: e.word }, e.sentence, true);
    if (!hit) return html`${e.sentence}`;
    return html`${hit.before}<mark class="mark">${hit.answer}</mark>${hit.after}`;
  }

  /** Put a looked-up English meaning on a slip that is already on screen. */
  function paintDefinition(id, definition) {
    if (!definition) return;
    const slip = document.querySelector(`.wallet-slip[data-id="${CSS.escape(id)}"]`);
    if (!slip) return;
    const had = slip.querySelector(".wallet-def");
    if (had) { had.textContent = definition; return; }
    const head = slip.querySelector(".wallet-slip-head");
    if (head) head.insertAdjacentHTML("afterend", String(html`<p class="wallet-def">${definition}</p>`));
  }

  /**
   * Keep a word — the one door used by the wallet's pocket and Today's
   * compact add box. Arabic is not a lookup: it is a slip in its own right,
   * saved exactly as the learner wrote it. The English comes later, through
   * Make with AI or Add now, both of which open Add → From Arabic. English
   * gets its English definition looked up quietly afterwards (Auto-fill on,
   * online only); the sense's Arabic is stored silently for the word card.
   * `folder` is optional: a shared word defaults to Shared, everything else
   * to General. Returns { ok, entry, word, reason }; every message is shown
   * here so both boxes speak the same way.
   */
  VS.walletCapture = async function (fields) {
    const f = fields || {};
    const input = f.input || null;
    let word = String(f.word || "").trim().replace(/\s+/g, " ");
    if (!word) { if (input) input.focus(); return { ok: false, reason: "empty" }; }
    const typedArabic = VS.isArabicTyping(word) ? word : "";
    const r = VS.store.walletAdd(word, f.sentence || "", f.source || "", typedArabic ? "ar" : (f.kind || ""), typedArabic, f.folder || "");
    if (r.inLibrary) {
      VS.toast(VS.msg("“{word}” is already in your words.", { word: VS.cap(word) }));
      return { ok: false, reason: "library", word };
    }
    if (r.existed) {
      // The same English word kept earlier: the Arabic typed now still belongs to it.
      if (typedArabic) {
        VS.store.walletSetArabic(r.entry.id, typedArabic);     // the store keeps the first Arabic it was given
      }
      VS.toast(VS.msg("“{word}” is already saved in “{folder}”.", { word: VS.cap(r.entry.word), folder: folderName(r.entry.folder) }));
      return { ok: false, reason: "wallet", entry: r.entry, word };
    }
    if (!r.ok) {
      VS.toast(VS.t("That word could not be saved. Try again."));
      return { ok: false, reason: "bad", word };
    }
    VS.sfx.play("pop");
    VS.toast(VS.msg("“{word}” saved to “{folder}”.", { word: VS.cap(r.entry.word), folder: folderName(r.entry.folder) }), {
      label: "Undo",
      run: () => { VS.store.walletRemove(r.entry.id); VS.app.render(); },
    });
    // The meaning fills in by itself, unless Auto-fill is off (nothing leaves the device).
    if (!typedArabic && VS.autofill.enabled() && navigator.onLine) {
      VS.autofill.senses(r.entry.word, f.sentence || "").then((senses) => {
        const m = (senses || [])[0];
        if (!m) return;
        if (m.definition) VS.store.walletSetDefinition(r.entry.id, m.definition);
        if (m.arabic) VS.store.walletSetArabic(r.entry.id, m.arabic);
        if (m.definition) paintDefinition(r.entry.id, m.definition);
      }).catch(() => {});
    }
    return { ok: true, entry: r.entry, word: r.entry.word };
  };

  /** How a kept word came in, said in the slip's voice. */
  function sourceLead(kind) {
    if (kind === "shared") return "Shared by";
    if (kind === "meaning") return "From the meaning of";
    if (kind === "memory") return "From the memory hook for";
    if (kind === "mistake") return "From a mistake to avoid for";
    if (kind === "article") return "From the article";
    return "From the example for";
  }

  /** One word on the page, read top to bottom the way a learner meets it:
      the word and its sound, its English meaning when one is known, the
      sentence where it was met (the word marked), then one quiet line —
      the folder (a button that moves it), where it came from, the day it
      was saved. Under that, the doors. An English word has two doors: Add
      to words (the main one) and Make with AI. An Arabic word has one,
      because both would open the same From Arabic step. In select mode
      the tick leads the row and the doors step back, so a tap on the row
      is never a surprise. No index number and no copy button: neither
      helped anyone decide what to do with the word. */
  function slip(e, i) {
    const lead = VS.t(sourceLead(e.kind));   // displayed chrome; the stored phrase stays English
    const from = e.source ? html`${lead} <b ${arNameAttrs(e.source)}>${e.kind === "shared" ? e.source : VS.cap(e.source)}</b>` : "";
    const isArabic = VS.isArabicTyping(e.word);
    const inName = folderName(e.folder);
    const picked = st.selIds.has(e.id);
    return html`
      <li class="wallet-slip ${isArabic ? "is-arabic" : ""} ${picked ? "is-picked" : ""}" data-id="${e.id}" style="--i:${i || 0}">
        ${st.selecting ? html`<label class="wallet-select-label"><input type="checkbox" class="wallet-select" data-id="${e.id}"
          aria-label="${VS.msg("Select “{word}”", { word: e.word })}" ${picked ? VS.raw("checked") : ""}></label>` : ""}
        <div class="wallet-slip-body wallet-cell-word">
          <div class="wallet-slip-head">
            <h3 class="wallet-word ${isArabic ? "is-arabic" : ""}" ${isArabic ? VS.raw('lang="ar" dir="rtl"') : VS.raw('lang="en"')}>${VS.cap(e.word)}</h3>
          </div>
          ${isArabic
            ? html`<p class="wallet-next">${VS.t("Its English comes next: ask the AI for it.")}</p>`
            : e.definition ? html`<p class="wallet-def">${e.definition}</p>` : ""}
        </div>
        <div class="wallet-cell wallet-cell-listen">
          ${isArabic ? "" : VS.ui.speakButton(e.word, `Hear “${e.word}”`)}
        </div>
        <div class="wallet-cell wallet-cell-sentence">
          ${e.sentence ? html`<div class="wallet-sentence-wrap"><blockquote class="wallet-sentence" ${VS.isArabicTyping(e.sentence) ? VS.raw('lang="ar" dir="rtl"') : VS.raw('dir="auto"')}>“${sentence(e)}”</blockquote></div>${html`<button class="link-btn wallet-sentence-toggle" type="button" data-action="wallet-sentence-toggle" data-id="${e.id}" aria-expanded="false">${VS.t("Show full sentence")}</button>`}` : html`<span class="wallet-cell-empty" aria-hidden="true">—</span>`}
        </div>
        <div class="wallet-cell wallet-cell-meta">
          <p class="wallet-meta">
            <button class="wallet-folder-tag" type="button" data-action="wallet-move" data-id="${e.id}"
              aria-label="${VS.msg("In {folder}. Move “{word}” to another folder", { folder: inName, word: VS.cap(e.word) })}" title="Move to another folder">
              ${icon("folder", "icon-sm")}<span ${arNameAttrs(inName)}>${inName}</span></button>
            ${from ? html`<span class="wallet-from">${from}</span>` : ""}
            <span class="wallet-saved">${VS.msg("Saved {date}", { date: VS.ui.dateText(e.added) })}</span>
          </p>
        </div>
        ${st.selecting ? "" : html`
        <div class="wallet-actions">
          ${isArabic
            ? html`<button class="btn btn-tonal" type="button" data-action="wallet-ai" data-id="${e.id}"
                title="Ask ChatGPT or Claude for the English word, then check it and add it">
                ${icon("bolt", "icon-sm")}<span>Find the English</span></button>`
            : html`
              <button class="btn btn-tonal" type="button" data-action="wallet-add" data-id="${e.id}"
                title="${VS.autofill.enabled()
                  ? "Add it to your words now. Its meaning, Arabic and example fill in by themselves, and you can edit it any time."
                  : "Open the Add form with this word filled in (Auto-fill is off)"}">
                ${icon("plus", "icon-sm")}<span>Add to words</span></button>
              <button class="btn btn-quiet" type="button" data-action="wallet-ai" data-id="${e.id}"
                title="Ask ChatGPT or Claude for its Arabic, definition and example, then check it and add it">
                ${icon("bolt", "icon-sm")}<span>Make with AI</span></button>`}
          <button class="icon-btn wallet-remove" type="button" data-action="wallet-remove" data-id="${e.id}"
            aria-label="${VS.msg("Remove “{word}” from your wallet", { word: e.word })}" title="Remove from your wallet">${icon("trash", "icon-sm")}</button>
        </div>`}
      </li>`;
  }

  /** Wallet words that are not library words yet (a word added elsewhere leaves quietly). */
  function waiting() {
    VS.store.wallet().filter((e) => VS.findWord(e.word)).forEach((e) => VS.store.walletRemove(e.id));
    return VS.store.wallet().slice().reverse();      // newest first: what you just kept is at the top
  }

  /** The whole wallet, the selected folder's words, and the counts for the
      chips and the folder sheet — all from one read. */
  function snapshot() {
    const all = waiting();
    const counts = { all: all.length, by: {} };
    all.forEach((e) => { counts.by[e.folder] = (counts.by[e.folder] || 0) + 1; });
    const alive = new Set(all.map((e) => e.id));
    st.selIds.forEach((id) => { if (!alive.has(id)) st.selIds.delete(id); });
    const list = st.folder === "all" ? all : all.filter((e) => e.folder === st.folder);
    return { all, list, counts };
  }

  /* The sentence toggle exists on every kept sentence; hide it when the
     clamp is not actually cutting anything at this width/text size, so a
     short sentence never promises a reveal that changes nothing — and a
     sentence clamped at any width always has its way back. Slips hidden
     by search are skipped outright, before any measuring (filter()
     re-runs this after showing them again). */
  function tidySentenceToggles(rootEl) {
    (rootEl || document).querySelectorAll(".wallet-slip").forEach((li) => {
      if (li.hidden) return;
      const quote = li.querySelector(".wallet-sentence");
      const toggle = li.querySelector(".wallet-sentence-toggle");
      if (!quote || !toggle || li.classList.contains("is-open")) return;
      if (!quote.clientHeight) return;
      toggle.hidden = quote.scrollHeight <= quote.clientHeight + 1;
    });
  }

  /** The search box: hide the slips that match neither the word, its Arabic nor its sentence.
      The quick filter has already chosen which slips are rendered; search is
      an overlay on top of it. */
  function filter(root) {
    const norm = (t) => String(t || "").toLowerCase().replace(/\s+/g, " ").trim();
    const q = norm(st.q);
    const byId = {};
    VS.store.wallet().forEach((e) => { byId[e.id] = e; });
    let shown = 0;
    const visibleIds = [];
    root.querySelectorAll(".wallet-slip").forEach((li) => {
      const e = byId[li.dataset.id];
      const hit = !q || (e && norm([e.word, e.arabic, e.sentence, e.source].join(" ")).includes(q));
      li.hidden = !hit;
      if (hit) {
        shown++;
        visibleIds.push(li.dataset.id);
      }
    });
    const none = root.querySelector(".wallet-none");
    if (none) {
      none.hidden = shown > 0;
      const term = none.querySelector("[data-wallet-q-term]");
      if (term) term.textContent = st.q;
      const termWrap = none.querySelector(".wallet-none-termwrap");
      if (termWrap) termWrap.hidden = !q;
      const filterWrap = none.querySelector(".wallet-none-filterwrap");
      if (filterWrap) filterWrap.hidden = !!q;
    }
    root.querySelectorAll("[data-action='wallet-search-clear']").forEach((b) => { b.hidden = !st.q; });
    const count = root.querySelector(".wallet-count");
    if (count) {
      /* Lengths only, from the map already built above: snapshot() would
         re-read and purge the store on every keystroke, and render() has
         already purged (its next snapshot prunes the tick set as usual). */
      const folderList = Object.values(byId).filter((e) => st.folder === "all" || e.folder === st.folder);
      const denom = st.qf !== "all" ? computeViewList(folderList).length : folderList.length;
      count.textContent = (q || st.qf !== "all") ? VS.msg("{shown} of {total}", { shown, total: denom }) : "";
    }
    const selBtn = root.querySelector("[data-action='wallet-select-shown']");
    if (selBtn) {
      selBtn.hidden = visibleIds.length === 0;
      const allSel = visibleIds.length > 0 && visibleIds.every((id) => st.selIds.has(id));
      selBtn.textContent = VS.t(allSel ? "Clear selection" : "Select all shown");
      selBtn.setAttribute("aria-pressed", allSel ? "true" : "false");
    }
    tidySentenceToggles(root);
  }

  /** The bulk bar: on screen for the whole of select mode, so the learner
      sees what a tick will let them do before ticking. Each action carries
      one Undo. Done leaves select mode and clears the ticks. */
  function bulkBarMarkup() {
    const nSel = st.selIds.size;
    const off = nSel ? "" : VS.raw("disabled");
    return html`
      <div class="card wallet-bulkbar" role="region" aria-label="Selected words">
        <p class="wallet-bulk-count" aria-live="polite">${nSel ? html`<b>${nSel}</b> selected` : "Tick the words you want"}</p>
        <div class="wallet-bulk-actions">
          ${VS.autofill.enabled() ? html`<button class="btn btn-tonal" type="button" data-action="wallet-bulk-add" ${off}>${icon("plus", "icon-sm")}<span>Add to words</span></button>` : ""}
          <button class="btn" type="button" data-action="wallet-bulk-ai" ${off}>${icon("bolt", "icon-sm")}<span>Make with AI</span></button>
          <button class="btn" type="button" data-action="wallet-bulk-move" ${off}>${icon("folder", "icon-sm")}<span>Move</span></button>
          <button class="btn btn-danger-quiet" type="button" data-action="wallet-bulk-remove" ${off}>${icon("trash", "icon-sm")}<span>Remove</span></button>
          <button class="btn btn-quiet" type="button" data-action="wallet-select-mode"><span>Done</span></button>
        </div>
      </div>`;
  }

  /** Keep the chosen folder honest: a deleted id falls back to All and the
      address is cleaned, so a stale link never shows an empty lie. */
  function ensureFolder() {
    if (validFolder(st.folder)) return;
    st.folder = "all";
    st.selIds.clear();
    st.q = "";
    if (/[?&]folder=/.test(location.hash)) { qInUrl = ""; if (!inSplit()) VS.replaceAddress(VS.cleanPath() + "#/wallet"); }
  }

  /* ── The folder sheet: create, rename, delete ──────────────────── */
  const folderError = (code) => code === "empty" ? VS.t("Give the folder a name.")
    : code === "reserved" ? VS.t("“All” is the view that shows every folder — choose another name.")
    : code === "duplicate" ? VS.t("A folder with that name already exists.")
    : code === "limit" ? VS.t("You have reached the folder limit — delete one first.")
    : code === "builtin" ? VS.t("General and Shared can be renamed, not deleted.")
    : code === "missing" ? VS.t("That folder is no longer here.")
    : VS.t("That folder could not be saved.");

  function folderRow(f, n) {
    const builtin = f.id === "general" || f.id === "shared";
    if (st.rename === f.id) {
      return html`<li class="wallet-folder-row is-renaming" data-folder="${f.id}">
        <form class="wallet-folder-rename" data-form="wallet-folder-rename">
          <label class="form-field"><span>${VS.raw(VS.msg("Rename “{name}”", { name: "<span" + (VS.isArabicTyping(f.name) ? ' lang="ar" dir="rtl"' : "") + ">" + VS.escape(f.name) + "</span>" }))}</span>
            <input name="name" data-rename-input maxlength="40" dir="auto" value="${st.renameName}" autocomplete="off"></label>
          ${st.renameError ? html`<p class="form-error" role="alert">${st.renameError}</p>` : ""}
          <div class="row wallet-folder-row-actions">
            <button class="btn btn-primary" type="submit">Save</button>
            <button class="btn btn-quiet" type="button" data-action="wallet-folder-rename-cancel">Cancel</button>
          </div>
        </form>
      </li>`;
    }
    return html`<li class="wallet-folder-row" data-folder="${f.id}">
      <span class="wallet-folder-ico" aria-hidden="true">${icon("folder", "icon-sm")}</span>
      <span class="wallet-folder-name" ${arNameAttrs(folderName(f.id))}>${folderName(f.id)}</span>
      ${builtin ? html`<span class="wallet-folder-badge">Default</span>` : ""}
      <span class="wallet-folder-n">${n}</span>
      <button class="icon-btn" type="button" data-action="wallet-folder-rename" data-id="${f.id}"
        aria-label="${VS.msg("Rename “{name}”", { name: folderName(f.id) })}" title="Rename">${icon("pen", "icon-sm")}</button>
      ${builtin ? "" : html`<button class="icon-btn wallet-folder-del" type="button" data-action="wallet-folder-delete" data-id="${f.id}"
        aria-label="${VS.msg("Delete “{name}”", { name: folderName(f.id) })}" title="Delete">${icon("trash", "icon-sm")}</button>`}
    </li>`;
  }

  function folderSheetMarkup() {
    const { counts } = snapshot();
    return html`
      <div class="sheet-head"><h2 id="walletFoldersTitle">Folders</h2>
        <button class="icon-btn" type="button" data-action="wallet-folders-close" aria-label="Close">${icon("x")}</button></div>
      <div class="sheet-body wallet-folder-sheet">
        <form class="wallet-folder-create" data-form="wallet-folder-create">
          <label class="form-field"><span>New folder</span>
            <input name="name" data-new-folder maxlength="40" dir="auto" value="${st.createName}"
              placeholder="Film, Work, IELTS…" autocomplete="off"></label>
          ${st.createError ? html`<p class="form-error" role="alert">${st.createError}</p>` : ""}
          <button class="btn btn-primary" type="submit">${icon("plus", "icon-sm")}<span>Create folder</span></button>
        </form>
        <div class="wallet-folder-list-wrap">
          <p class="sheet-group">Your folders</p>
          <ul class="wallet-folder-list">${folders().map((f) => folderRow(f, counts.by[f.id] || 0))}</ul>
        </div>
        <p class="hint">General is where quick saves land. Shared is for words a friend sends. Both can be renamed.</p>
      </div>
      <div class="sheet-foot"><button class="btn" type="button" data-action="wallet-folders-close">Done</button></div>`;
  }

  function ensureFolderDialog() {
    let dlg = document.getElementById("walletFolders");
    if (dlg) return dlg;
    dlg = document.createElement("dialog");
    dlg.id = "walletFolders";
    dlg.className = "sheet wallet-sheet";
    dlg.setAttribute("aria-labelledby", "walletFoldersTitle");
    dlg.addEventListener("click", (e) => { if (e.target === dlg) dlg.close(); });
    dlg.addEventListener("close", () => { st.rename = ""; st.renameError = ""; });
    dlg.addEventListener("input", (e) => {
      if (e.target.matches("[data-new-folder]")) { st.createName = e.target.value; st.createError = ""; }
      if (e.target.matches("[data-rename-input]")) { st.renameName = e.target.value; st.renameError = ""; }
      const form = e.target.closest("form");
      const err = form && form.querySelector(".form-error");
      if (err) err.remove();
    });
    dlg.addEventListener("submit", (e) => {
      e.preventDefault();
      if (e.target.matches("[data-form='wallet-folder-create']")) createFolder();
      else if (e.target.matches("[data-form='wallet-folder-rename']")) renameFolder();
    });
    document.body.appendChild(dlg);
    return dlg;
  }

  function drawFolders(focusSel) {
    const dlg = document.getElementById("walletFolders");
    if (!dlg) return;
    const top = dlg.scrollTop;
    dlg.innerHTML = String(folderSheetMarkup());
    dlg.scrollTop = top;
    if (focusSel) {
      const el = dlg.querySelector(focusSel);
      if (el) { el.focus(); if (el.select) el.select(); }
    }
  }

  function openFolderSheet() {
    st.createName = "";
    st.createError = "";
    st.rename = "";
    st.renameName = "";
    st.renameError = "";
    const dlg = ensureFolderDialog();
    drawFolders();
    dlg.showModal();
    const input = dlg.querySelector("[data-new-folder]");
    if (input) input.focus();
  }

  function closeFolderSheet() {
    const dlg = document.getElementById("walletFolders");
    if (dlg && dlg.open) dlg.close();
    st.rename = "";
    st.renameError = "";
  }

  function createFolder() {
    const dlg = document.getElementById("walletFolders");
    const input = dlg && dlg.querySelector("[data-new-folder]");
    const name = input ? input.value : st.createName;
    const r = VS.store.walletFolderCreate(name);
    if (!r.ok) {
      st.createName = name;
      st.createError = folderError(r.error);
      drawFolders("[data-new-folder]");
      return;
    }
    st.createName = "";
    st.createError = "";
    closeFolderSheet();
    st.destOverride = r.folder.id;   // the toast below promises new words save there
    st.folder = r.folder.id;
    st.selIds.clear();
    st.q = "";
    qInUrl = "";
    const href = folderHref(r.folder.id);
    /* In split view the folder is this pane's own page (st.folder
       already moved): repaint the pane, never leave for #/wallet. */
    if (inSplit()) VS.app.render();
    else if (location.hash === href) VS.app.render(); else location.hash = href;
    VS.toast(VS.msg("Folder “{name}” created — new words save there.", { name: r.folder.name }));
  }

  function renameFolder() {
    if (!st.rename) return;
    const dlg = document.getElementById("walletFolders");
    const input = dlg && dlg.querySelector("[data-rename-input]");
    const name = input ? input.value : st.renameName;
    const id = st.rename;
    const r = VS.store.walletFolderRename(id, name);
    if (!r.ok) {
      st.renameName = name;
      st.renameError = folderError(r.error);
      drawFolders("[data-rename-input]");
      return;
    }
    st.rename = "";
    st.renameName = "";
    st.renameError = "";
    VS.app.render();
    drawFolders(`[data-action="wallet-folder-rename"][data-id="${id}"]`);
    VS.toast(VS.msg("Renamed to “{name}”.", { name: r.folder.name }));
  }

  /* ── The move sheet: one radio per folder ──────────────────────── */
  function ensureMoveDialog() {
    let dlg = document.getElementById("walletMove");
    if (dlg) return dlg;
    dlg = document.createElement("dialog");
    dlg.id = "walletMove";
    dlg.className = "sheet wallet-sheet";
    dlg.setAttribute("aria-labelledby", "walletMoveTitle");
    dlg.addEventListener("click", (e) => { if (e.target === dlg) dlg.close(); });
    dlg.addEventListener("close", () => { st.moveIds = []; });
    dlg.addEventListener("submit", (e) => { e.preventDefault(); moveEntry(); });
    document.body.appendChild(dlg);
    return dlg;
  }

  function moveMarkup(items, counts) {
    const list = Array.isArray(items) ? items : [items];
    const title = list.length === 1
      ? VS.msg("Move “{word}”", { word: VS.cap(list[0].word) })
      : VS.msg("Move {words}", { words: VS.uiCount(list.length, "word") });
    const checkedId = list.length && list.every((e) => e.folder === list[0].folder) ? list[0].folder : "";
    return html`
      <div class="sheet-head"><h2 id="walletMoveTitle">${title}</h2>
        <button class="icon-btn" type="button" data-action="wallet-move-close" aria-label="Close">${icon("x")}</button></div>
      <form data-form="wallet-move">
        <div class="sheet-body wallet-move-body">
          <fieldset class="wallet-move-list">
            <legend class="sr-only">Choose a folder</legend>
            ${folders().map((f) => html`
              <label class="wallet-move-row">
                <input type="radio" name="folder" value="${f.id}" ${f.id === checkedId ? VS.raw("checked") : ""}>
                <span class="wallet-move-name" ${arNameAttrs(folderName(f.id))}>${folderName(f.id)}</span>
                <span class="wallet-move-n">${counts.by[f.id] || 0}</span>
              </label>`)}
          </fieldset>
        </div>
        <div class="sheet-foot">
          <button class="btn" type="button" data-action="wallet-move-close">Cancel</button>
          <button class="btn btn-primary" type="submit">Move</button>
        </div>
      </form>`;
  }

  function openMoveMany(items) {
    const list = (items || []).filter(Boolean);
    if (!list.length) return;
    st.moveIds = list.map((e) => e.id);
    const dlg = ensureMoveDialog();
    dlg.innerHTML = String(moveMarkup(list, snapshot().counts));
    dlg.showModal();
    const checked = dlg.querySelector("input[name='folder']:checked") || dlg.querySelector("input[name='folder']");
    if (checked) checked.focus();
  }

  function openMove(id) {
    const e = VS.store.wallet().find((x) => x.id === id);
    if (!e) return;
    openMoveMany([e]);
  }

  function focusMoveTag(id) {
    const tag = document.querySelector(`.wallet-slip[data-id="${CSS.escape(id)}"] [data-action="wallet-move"]`);
    if (tag) { tag.focus({ preventScroll: true }); return; }
    const view = VS.$("#view");
    if (view) view.focus({ preventScroll: true });
  }

  /* After a slip leaves by add/remove, the focused button is gone with it:
     put focus on the slip that took its place (its first door — never the
     remove icon), or back on the keep field when the list is empty. */
  function slipIndex(id) {
    /* Visible slips only: focusSlipNear indexes the same visible list, so
       a search-hidden slip must not shift the landing spot. */
    return Array.from(document.querySelectorAll(".wallet-slip:not([hidden])")).findIndex((li) => li.dataset.id === id);
  }
  function focusSlipNear(idx) {
    const slips = Array.from(document.querySelectorAll(".wallet-slip:not([hidden])"));
    if (!slips.length) {
      const input = document.querySelector("[data-form='wallet-keep'] [name='word']");
      if (input) input.focus({ preventScroll: true });
      return;
    }
    const li = slips[Math.min(Math.max(idx, 0), slips.length - 1)];
    const btn = li.querySelector(".wallet-actions .btn") || li.querySelector(".wallet-slip-body button");
    if (btn) btn.focus({ preventScroll: true });
  }
  function focusSelectToggle() {
    const btn = document.querySelector("[data-action='wallet-select-mode']");
    if (btn) { btn.focus({ preventScroll: true }); return; }
    focusSlipNear(0);   // tools unmounted (under two words now): keep field
  }

  function moveEntry() {
    const dlg = document.getElementById("walletMove");
    if (!dlg || !st.moveIds.length) return;
    const picked = dlg.querySelector("input[name='folder']:checked");
    if (!picked) {
      const first = dlg.querySelector("input[name='folder']");
      if (first) first.focus();
      return;
    }
    const ids = st.moveIds.slice();
    const froms = [];
    ids.forEach((id) => {
      const r = VS.store.walletSetFolder(id, picked.value);
      if (r.ok && r.from) froms.push({ id, from: r.from });
    });
    const single = ids.length === 1 ? ids[0] : "";
    const multi = ids.length > 1;
    dlg.close();
    st.moveIds = [];
    if (!froms.length) {
      const dest = folderName(picked.value);
      if (multi) {
        VS.toast(VS.msg("{words} are already in “{folder}”.", { words: VS.uiCount(ids.length, "word"), folder: dest }));
        VS.app.render();
        focusSelectToggle();
      } else if (single) {
        const first = VS.store.wallet().find((x) => x.id === single);
        VS.toast(VS.msg("“{word}” is already in “{folder}”.", { word: first ? VS.cap(first.word) : "", folder: dest }));
        focusMoveTag(single);
      }
      return;
    }
    if (multi) { st.selIds.clear(); st.selecting = false; }
    VS.app.render();
    VS.toast(multi
      ? VS.msg("{words} moved to “{folder}”.", { words: VS.uiCount(froms.length, "word"), folder: folderName(picked.value) })
      : VS.msg("Moved to “{folder}”.", { folder: folderName(picked.value) }), {
        label: "Undo",
        run: () => { froms.forEach((f) => VS.store.walletSetFolder(f.id, f.from)); VS.app.render(); if (single) focusMoveTag(single); },
      });
    if (single) focusMoveTag(single);
  }

  /* Browse state (decision 9): scroll place per exact folder+search
     signature. dy is minus the anchor slip's viewport top at save, because
     scrollRestore adds dy to the slip's document top. The search half of
     the signature is qInUrl — the search last written to the address — so
     a place saved while a typed search is still debounce-pending lands
     under the reachable (unsearched) signature, and only a search that
     has landed in the URL earns its own signature. */
  const browseSig = () => {
    try {
      const base = VS.sessions && VS.sessions.sigBrowse ? VS.sessions.sigBrowse("wallet", { folder: st.folder, q: qInUrl }) : null;
      return base ? base + "|" + st.sort + "|" + st.qf : null;
    } catch (e) { return null; }
  };
  const browseRecord = (sig) => {
    try { return sig && VS.sessions && VS.sessions.getBrowse ? VS.sessions.getBrowse(sig) : null; }
    catch (e) { return null; }
  };
  function captureBrowse() {
    if (!VS.sessions || !VS.sessions.scrollSave || browseRestoreBusy) return;
    const sig = browseSig();
    if (!sig) return;
    let anchor = null;
    const topNow = browseScroller ? browseScroller.scrollTop : window.scrollY;
    if (topNow > 0 && !browseScroller) {
      for (const el of VS.$$(".wallet-slip")) {
        if (el.hidden) continue;
        const r = el.getBoundingClientRect();
        if (r && r.bottom > 90 && r.top < window.innerHeight && el.dataset.id) {
          anchor = { sel: "data-id", key: el.dataset.id, dy: -Math.round(r.top) };
          break;
        }
      }
    }
    VS.sessions.scrollSave(sig, { y: topNow, anchor, dy: anchor ? anchor.dy : 0 });
  }
  const browseCapture = VS.sessions && VS.sessions.trailingCapture ? VS.sessions.trailingCapture(captureBrowse, 200) : null;
  if (browseCapture && VS.sessions.registerScrollCapture) VS.sessions.registerScrollCapture(browseCapture.flush);
  function browseThrottled() { if (browseCapture) browseCapture.call(); else captureBrowse(); }
  function browseFinder(anchor) {
    if (!anchor || anchor.sel !== "data-id" || anchor.key == null) return null;
    const el = document.querySelector('.wallet-slip[data-id="' + CSS.escape(String(anchor.key)) + '"]');
    return el && !el.hidden ? el : null;
  }
  VS._browse = Object.assign(VS._browse || {}, {
    walletState: () => ({ folder: st.folder, q: st.q, qInUrl, sig: browseSig() }),
  });

  VS.views.wallet = {
    title: () => "Wallet",
    contentTitle: () => st.folder === "all" ? "" : folderName(st.folder) + " · " + VS.t("Wallet"),

    start(p) {
      const parsed = parseWalletQ(p.query);
      const next = validFolder(parsed.folder) ? parsed.folder : "all";
      /* The address now owns the search: a deep link's q stands (even into
         another folder), a chip link's missing q clears it. An invalid
         folder falls back to All and drops the search with the cleanup
         below, exactly as it dropped the folder. */
      st.q = next === parsed.folder ? parsed.q : "";
      if (next !== st.folder) { st.selIds.clear(); st.selecting = false; }
      st.folder = next;
      qInUrl = st.q;
      browsePendingSig = browseSig();
      browsePendingRestore = !!browseRecord(browsePendingSig);
      if (next !== parsed.folder && !inSplit()) VS.replaceAddress(VS.cleanPath() + "#/wallet");
    },

    leave() {
      captureBrowse();
      if (browseCapture) browseCapture.cancel();
      if (walletQTimer) { clearTimeout(walletQTimer); walletQTimer = null; }
      if (walletKeyHandler) { window.removeEventListener("keydown", walletKeyHandler); walletKeyHandler = null; }
      if (walletResizeHandler) { window.removeEventListener("resize", walletResizeHandler); walletResizeHandler = null; }
      if (walletRootEl) { walletRootEl.removeEventListener("change", walletChange); walletRootEl = null; }
      if (browseScrollHandler) { (browseScrollTarget || window).removeEventListener("scroll", browseScrollHandler); browseScrollHandler = null; }
      browseScroller = null; browseScrollTarget = null;
      if (folderRO) { folderRO.disconnect(); folderRO = null; }
      ["walletFolders", "walletMove"].forEach((id) => {
        const dlg = document.getElementById(id);
        if (dlg && dlg.open) dlg.close();
      });
      st.moveIds = [];
      st.selIds.clear();
      st.selecting = false;
      st.rename = "";
      st.renameError = "";
    },

    render() {
      ensureFolder();
      const { list, counts } = snapshot();
      const n = list.length;
      if (n < 2) { st.qf = "all"; st.selecting = false; st.selIds.clear(); }
      const view = computeViewList(list);
      const qCounts = qfCounts(list);
      const total = counts.all;
      const inAll = st.folder === "all";
      const name = inAll ? "" : folderName(st.folder);
      const effDest = effectiveDest();
      const showFolders = total > 0 || folders().length > 2 || !inAll;
      const allViewSel = view.length > 0 && view.every((e) => st.selIds.has(e.id));
      /* The headcount pronoun: English takes the plain word (VS.t is the
         identity there, so a "them:many" catalogue key would leak verbatim);
         Arabic takes its keyed forms, as on Home's streak units. */
      const themWord = (count) => VS.isAr()
        ? VS.t(count === 1 ? "it:one" : "them:many")
        : (count === 1 ? "it" : "them");
      return html`
        <div class="page wallet-page view-enter ${st.selecting ? "is-selecting" : ""}">
          <header class="page-head wallet-head">
            <div class="page-head-copy">
              <h1>Wallet</h1>
              ${inAll
                ? total
                  ? html`<p class="page-desc">${VS.raw(VS.msg("{words} waiting · not studied until you add {them}.", { words: "<b>" + VS.escape(VS.uiCount(total, "word")) + "</b>", them: themWord(total) }))}</p>`
                  : ""
                : n
                  ? html`<p class="page-desc">${VS.raw(VS.msg("{words} in {folder} · not studied until you add {them}.", { words: "<b>" + VS.escape(VS.uiCount(n, "word")) + "</b>", folder: "<b" + (VS.isArabicTyping(name) ? ' lang="ar" dir="rtl"' : "") + ">" + VS.escape(name) + "</b>", them: themWord(n) }))}</p>`
                  : ""}
            </div>
            <div class="page-head-actions">
              ${n > 1 ? html`
                <button class="btn btn-quiet" type="button" data-action="wallet-ai-all"
                  title="One prompt for ${n > 30 ? "the 30 newest words" : "every word"} ${inAll ? "here" : "in " + name}, each with its sentence">
                  ${icon("bolt", "icon-sm")}<span>${VS.msg("Make {count} with AI", { count: n > 30 ? "30" : VS.t("all") })}</span></button>` : ""}
            </div>
          </header>

          <form class="card wallet-keep" data-form="wallet-keep" autocomplete="off" novalidate>
            <label class="wallet-keep-label" for="walletKeepWord">Keep a word for later</label>
            <div class="wallet-keep-row">
              <span class="field wallet-keep-field">
                <input id="walletKeepWord" name="word" dir="auto" value="${st.draft}" placeholder="English or Arabic"
                  aria-describedby="walletKeepNote" spellcheck="false" autocapitalize="off" maxlength="80" enterkeyhint="done" required/>
              </span>
              <button class="btn btn-primary wallet-keep-btn" type="submit">${icon("plus", "icon-sm")}<span>Save</span></button>
            </div>
            ${st.sentence ? html`
              <label class="field wallet-keep-sentence"><span class="sr-only">Where you met it (optional)</span>
                <textarea name="sentence" rows="2" dir="auto" maxlength="300" placeholder="The sentence where you met it (optional)">${st.draftSentence}</textarea></label>` : ""}
            <div class="wallet-keep-foot">
              <label class="pick wallet-dest"><span>Saves to</span>
                <select data-wallet-dest>
                  ${folders().map((f) => html`<option value="${f.id}" dir="auto" ${VS.isArabicTyping(folderName(f.id)) ? VS.raw('lang="ar"') : ""} ${f.id === effDest ? VS.raw("selected") : ""}>${folderName(f.id)}</option>`)}
                </select></label>
              ${st.sentence ? html`<button class="link-btn wallet-keep-more" type="button" data-action="wallet-keep-less">Hide the sentence box</button>` : html`<button class="link-btn wallet-keep-more" type="button" data-action="wallet-keep-more">Add the sentence where you met it</button>`}
            </div>
            <p class="wallet-keep-note" id="walletKeepNote">Arabic is kept exactly as you write it.</p>
          </form>

          ${showFolders ? html`
            <nav class="chip-row wallet-folders" aria-label="Wallet folders">
              <a class="chip wallet-folder-chip" href="#/wallet" ${inAll ? VS.raw('aria-current="true"') : ""}>
                <span class="wallet-folder-name">All</span><span class="chip-n">${counts.all}</span></a>
              ${folders().map((f) => html`
                <a class="chip wallet-folder-chip" href="${folderHref(f.id)}" ${st.folder === f.id ? VS.raw('aria-current="true"') : ""}>
                  <span class="wallet-folder-name" ${arNameAttrs(folderName(f.id))}>${folderName(f.id)}</span><span class="chip-n">${counts.by[f.id] || 0}</span></a>`)}
              <button class="chip wallet-folder-new" type="button" data-action="wallet-folders">
                ${icon("plus", "icon-sm")}<span>New folder</span></button>
            </nav>` : ""}

          <div class="wallet-main">
          ${n ? html`
            <section class="wallet-slips" aria-labelledby="walletListTitle">
              <h2 class="sr-only" id="walletListTitle">${inAll ? VS.t("Words saved for later") : VS.msg("Words in {folder}", { folder: name })}</h2>
              ${n > 1 ? html`
                <div class="wallet-tools">
                  <label class="field wallet-search">${icon("search", "icon-sm")}<span class="sr-only">${VS.msg("Search {where}", { where: inAll ? VS.t("your wallet") : name })}</span>
                    <input type="search" data-wallet-q dir="auto" maxlength="120" value="${st.q}" placeholder="${VS.msg("Search {where}", { where: inAll ? VS.t("your wallet") : name })}" autocomplete="off" spellcheck="false"/>
                    <button class="icon-btn wallet-search-clear" type="button" data-action="wallet-search-clear" aria-label="Clear search" title="Clear search" ${st.q ? "" : VS.raw("hidden")}>${icon("x", "icon-sm")}</button></label>
                  <div class="wallet-tools-row">
                    <label class="pick wallet-pick"><span class="wallet-pick-label">Show:</span>
                      <select data-wallet-qf>
                        ${QF_DEFS.map(([key, label]) => html`<option value="${key}" ${st.qf === key ? VS.raw("selected") : ""}>${VS.t(label)} (${qCounts[key]})</option>`)}
                      </select></label>
                    <label class="pick wallet-pick"><span class="wallet-pick-label">Sort:</span>
                      <select data-wallet-sort>
                        <option value="new" ${st.sort === "new" ? VS.raw("selected") : ""}>Newest</option>
                        <option value="old" ${st.sort === "old" ? VS.raw("selected") : ""}>Oldest</option>
                        <option value="az" ${st.sort === "az" ? VS.raw("selected") : ""}>A to Z</option>
                      </select></label>
                    <button class="btn wallet-select-btn" type="button" data-action="wallet-select-mode" aria-pressed="${st.selecting ? "true" : "false"}">
                      ${icon("check", "icon-sm")}<span>${st.selecting ? VS.t("Done") : VS.t("Select")}</span></button>
                  </div>
                  <div class="wallet-tools-line">
                    <p class="wallet-count" aria-live="polite"></p>
                    ${st.selecting && view.length ? html`<button class="link-btn wallet-select-shown" type="button" data-action="wallet-select-shown" aria-pressed="${allViewSel ? "true" : "false"}">${allViewSel ? "Clear selection" : "Select all shown"}</button>` : ""}
                  </div>
                </div>` : ""}
              <div class="card wallet-table">
                <div class="wallet-cols" aria-hidden="true">
                  <span>${VS.t("Word")}</span><span>${VS.t("Listen")}</span><span>${VS.t("Where you met it")}</span><span>${VS.t("Folder")}</span><span>${VS.t("Actions")}</span>
                </div>
                <ol class="wallet-slip-list">${view.map((e, i) => slip(e, i))}</ol>
              </div>
              <div class="wallet-none" ${view.length ? VS.raw("hidden") : ""}>
                <p class="wallet-none-msg"><span class="wallet-none-termwrap" ${st.q ? "" : VS.raw("hidden")}>${inAll ? VS.raw(VS.msg("Nothing in your wallet matches “{q}”.", { q: "<b data-wallet-q-term></b>" })) : VS.raw(VS.msg("Nothing in {folder} matches “{q}”.", { folder: "<b" + (VS.isArabicTyping(name) ? ' lang="ar" dir="rtl"' : "") + ">" + VS.escape(name) + "</b>", q: "<b data-wallet-q-term></b>" }))}</span><span class="wallet-none-filterwrap" ${st.q ? VS.raw("hidden") : ""}>${VS.t("No word here matches what you chose to show.")}</span></p>
                <div class="wallet-none-actions"><button class="btn btn-quiet wallet-none-btn" type="button" data-action="wallet-search-clear" ${st.q ? "" : VS.raw("hidden")}>Clear search</button><button class="btn wallet-none-btn" type="button" data-action="wallet-show-all">Show all words</button></div>
              </div>
              ${st.selecting ? bulkBarMarkup() : ""}
              <footer class="wallet-end">
                <p class="wallet-end-note">Saved on this device, and inside your backup.</p>
                <button class="btn btn-danger-quiet wallet-clear" type="button" data-action="wallet-clear">
                  ${icon("trash", "icon-sm")}<span>${VS.t(inAll ? "Clear wallet" : "Clear this folder")}</span></button>
              </footer>
            </section>`
          : total === 0 ? html`
            <section class="wallet-start" aria-labelledby="walletStartTitle">
              <h2 id="walletStartTitle">${VS.t("Three ways a word lands here")}</h2>
              <ol class="wallet-ways">
                <li><span class="step-n" aria-hidden="true">1</span><span><b>${VS.t("Type it above.")}</b> ${VS.t("A word you heard, read or need, in English or Arabic.")}</span></li>
                <li><span class="step-n" aria-hidden="true">2</span><span><b>${VS.t("Keep it while you read.")}</b> ${VS.t("Tap a word in an article, then choose Keep in wallet. Its sentence comes with it.")}</span></li>
                <li><span class="step-n" aria-hidden="true">3</span><span><b>${VS.t("Open a friend's link.")}</b> ${VS.t("Words a friend shares with you land in Shared.")}</span></li>
              </ol>
              <a class="btn" href="#/articles">${icon("book", "icon-sm")}<span>${VS.t("Read an article")}</span></a>
            </section>`
          : html`
            <div class="empty wallet-empty">
              <h2>${VS.raw(VS.msg("Nothing in “{folder}” yet", { folder: "<span" + (VS.isArabicTyping(name) ? ' lang="ar" dir="rtl"' : "") + ">" + VS.escape(name) + "</span>" }))}</h2>
              <p>${VS.t("Save a word above and it lands here. To bring one in from another folder, tap the folder name under that word.")}</p>
              <div class="row empty-actions"><a class="btn" href="#/wallet">Show all words</a></div>
            </div>`}
          </div>
        </div>`;
    },

    mount(root) {
      if (browseScrollHandler) { (browseScrollTarget || window).removeEventListener("scroll", browseScrollHandler); browseScrollHandler = null; }
      if (browseCapture) browseCapture.reset();
      /* In a split pane the pane scroller is the scroll source; the
         split layer restores its place, so the window restore below
         stands down there. */
      const paneEl = root.closest ? root.closest("[data-pane]") : null;
      browseScroller = paneEl ? paneEl.querySelector(".split-pane-scroll") : null;
      browseScrollTarget = browseScroller || window;
      browseScrollHandler = browseThrottled;
      browseScrollTarget.addEventListener("scroll", browseScrollHandler, { passive: true });
      const form = root.querySelector("[data-form='wallet-keep']");
      if (form) {
        const input = form.querySelector("[name='word']");
        const sentenceBox = form.querySelector("[name='sentence']");
        if (input) input.addEventListener("input", () => { st.draft = input.value; });
        if (sentenceBox) sentenceBox.addEventListener("input", () => { st.draftSentence = sentenceBox.value; });
        form.addEventListener("submit", async (e) => {
          e.preventDefault();
          if (!input.value.trim()) { VS.toast(VS.t("Please fill out this field.")); input.focus(); return; }
          const r = await VS.walletCapture({
            word: input.value,
            sentence: sentenceBox ? sentenceBox.value : "",
            folder: effectiveDest(),
            input,
            anchor: form.querySelector(".wallet-keep-field"),
          });
          if (!r.ok) { if (input) input.focus(); return; }
          /* Saved to a folder other than the one on screen: follow it there,
             so the new slip is seen (and flashes) instead of landing hidden. */
          if (r.entry && r.entry.folder && st.folder !== "all" && r.entry.folder !== st.folder
            && VS.store.walletFolder(r.entry.folder)) {
            st.folder = r.entry.folder;
            st.selIds.clear();
            st.selecting = false;
          }
          st.q = ""; st.qf = "all"; st.sort = "new"; st.sentence = false; st.draft = ""; st.draftSentence = "";
          if (walletQTimer) { clearTimeout(walletQTimer); walletQTimer = null; }
          qInUrl = "";
          if (!inSplit()) VS.replaceAddress(VS.cleanPath() + walletQUrl(st.folder, ""));
          VS.app.render();
          const fresh = document.querySelector(`.wallet-slip[data-id="${CSS.escape(r.entry.id)}"]`);
          if (fresh) fresh.classList.add("is-new");
          const again = document.querySelector("[data-form='wallet-keep'] [name='word']");
          if (again) again.focus();
        });
      }
      const tidyToggles = () => tidySentenceToggles(root);
      tidyToggles();
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(tidyToggles).catch(() => {});
      if (walletResizeHandler) { window.removeEventListener("resize", walletResizeHandler); walletResizeHandler = null; }
      walletResizeHandler = tidyToggles;
      window.addEventListener("resize", tidyToggles);
      const q = root.querySelector("[data-wallet-q]");
      if (q) {
        q.addEventListener("input", () => {
          st.q = q.value;
          filter(root);
          if (walletQTimer) clearTimeout(walletQTimer);
          walletQTimer = setTimeout(() => {
            walletQTimer = null;
            qInUrl = String(st.q || "").slice(0, 120);
            if (!inSplit()) VS.replaceAddress(VS.cleanPath() + walletQUrl(st.folder, st.q));
            captureBrowse();
          }, 300);
        });
        /* The box is always there now (any non-empty folder), so a restored
           or deep-linked search simply filters in front of it. */
        filter(root);
      }
      /* "/" finds the search from anywhere on the page; Escape inside the
         search clears it at once. Typing in any other field is left alone. */
      if (walletKeyHandler) { window.removeEventListener("keydown", walletKeyHandler); walletKeyHandler = null; }
      walletKeyHandler = (e) => {
        if (e.ctrlKey || e.metaKey || e.altKey) return;
        const searchEl = document.querySelector("[data-wallet-q]");
        if (!searchEl) return;
        const t = e.target;
        if (e.key === "Escape" && t === searchEl) {
          e.preventDefault();
          syncClearSearch();
          searchEl.value = "";
          filter(document);
          searchEl.focus();
          return;
        }
        const tag = t && t.tagName ? String(t.tagName).toLowerCase() : "";
        if (t && (tag === "input" || tag === "textarea" || tag === "select" || t.isContentEditable)) return;
        if (e.key === "/") {
          e.preventDefault();
          searchEl.focus();
          if (searchEl.select) searchEl.select();
        }
      };
      window.addEventListener("keydown", walletKeyHandler);
      /* Sort, the pocket destination and the slip checkboxes are native
         controls: one delegated change listener, re-render, focus restored.
         mount() runs on every render against the same root, so the named
         handler is removed before it is added again. */
      if (walletRootEl && walletRootEl !== root) walletRootEl.removeEventListener("change", walletChange);
      walletRootEl = root;
      root.removeEventListener("change", walletChange);
      root.addEventListener("change", walletChange);

      /* The chip row is one line on a phone. Fade its edge while a folder is
         off-screen, clear the fade at the end, and bring the chosen folder
         into view when a link opens the wallet deep in the row. */
      const nav = root.querySelector(".wallet-folders");
      if (nav) {
        if (folderRO) { folderRO.disconnect(); folderRO = null; }
        const update = () => {
          const over = nav.scrollWidth > nav.clientWidth + 1;
          nav.classList.toggle("is-overflow", over);
          /* abs(): RTL scrollLeft runs negative in current browsers, so the
             distance scrolled is its magnitude in either direction. */
          nav.classList.toggle("is-end", !over || Math.abs(nav.scrollLeft) + nav.clientWidth >= nav.scrollWidth - 2);
        };
        const reveal = () => {
          const current = nav.querySelector('[aria-current="true"]');
          if (!current || nav.scrollWidth <= nav.clientWidth + 1) return;
          if (document.documentElement.dir === "rtl") {
            current.scrollIntoView({ inline: "nearest", block: "nearest" });
            return;
          }
          const box = nav.getBoundingClientRect();
          const chip = current.getBoundingClientRect();
          if (chip.left < box.left) nav.scrollLeft -= box.left - chip.left + 16;
          else if (chip.right > box.right) nav.scrollLeft += chip.right - box.right + 16;
        };
        requestAnimationFrame(() => { reveal(); update(); });
        nav.addEventListener("scroll", update, { passive: true });
        if (document.fonts && document.fonts.ready) document.fonts.ready.then(update).catch(() => {});
        if (window.ResizeObserver) {
          folderRO = new ResizeObserver(update);
          folderRO.observe(nav);
        }
      }
      /* Back here after a refresh, a tab return or Back: the slip that was
         at the top of the screen is there again, under this folder+search.
         The signature is the one frozen in start(), before mount() may
         clear a search the folder is too small to show. */
      if (browsePendingRestore) {
        browsePendingRestore = false;
        if (!browseScroller) {
        const sig = browsePendingSig;
        browsePendingSig = null;
        if (VS.sessions && VS.sessions.scrollRestore) {
          browseRestoreBusy = true;
          const done = () => { browseRestoreBusy = false; };
          try { Promise.resolve(VS.sessions.scrollRestore(sig, browseFinder)).then(done, done); }
          catch (e) { done(); }
        }
        }
      }
    },

    actions: {
      "wallet-keep-more"() {
        const input = document.querySelector("[data-form='wallet-keep'] [name='word']");
        if (input) st.draft = input.value;
        st.sentence = true;
        VS.app.render();
        const t = document.querySelector("[data-form='wallet-keep'] [name='sentence']");
        if (t) t.focus();
      },

      "wallet-keep-less"() {
        const box = document.querySelector("[data-form='wallet-keep'] [name='sentence']");
        if (box) st.draftSentence = box.value;   // keep what was typed if they reopen it
        st.sentence = false;
        VS.app.render();
        const input = document.querySelector("[data-form='wallet-keep'] [name='word']");
        if (input) input.focus();
      },

      "wallet-folders"() { openFolderSheet(); },
      "wallet-folders-close"() { closeFolderSheet(); },
      "wallet-folder-rename"(el) {
        const f = VS.store.walletFolder(el.dataset.id);
        if (!f) return;
        st.rename = f.id;
        st.renameName = f.name;
        st.renameError = "";
        drawFolders("[data-rename-input]");
      },
      "wallet-folder-rename-cancel"() {
        const id = st.rename;
        st.rename = "";
        st.renameError = "";
        drawFolders(`[data-action="wallet-folder-rename"][data-id="${id}"]`);
      },
      async "wallet-folder-delete"(el) {
        const f = VS.store.walletFolder(el.dataset.id);
        if (!f) return;
        const n = snapshot().counts.by[f.id] || 0;
        const general = folderName("general");
        const yes = await VS.confirm({
          title: VS.msg("Delete “{word}”?", { word: f.name }),
          body: n
            ? `${VS.uiCount(n, "word")} in it move to ${general}. Nothing is lost, and your other folders are not touched.`
            : "The folder is empty. Nothing is lost, and your other folders are not touched.",
          confirmLabel: "Delete folder",
          tone: "remove", icon: "folder",
        });
        if (!yes) return;
        const r = VS.store.walletFolderDelete(f.id);
        if (!r.ok) { VS.toast(folderError(r.error)); return; }
        if (st.folder === f.id) {
          st.folder = "all";
          st.selIds.clear();
          st.q = "";
          qInUrl = "";
          VS.replaceAddress(VS.cleanPath() + "#/wallet");
        }
        VS.app.render();
        drawFolders("[data-new-folder]");
        VS.toast(r.moved
          ? VS.msg("“{name}” deleted. {words} moved to {folder}.", { name: f.name, words: VS.uiCount(r.moved, "word"), folder: general })
          : VS.msg("“{name}” deleted.", { name: f.name }));
      },

      "wallet-move"(el) { openMove(el.dataset.id); },
      "wallet-move-close"() {
        const dlg = document.getElementById("walletMove");
        if (dlg && dlg.open) dlg.close();
        st.moveIds = [];
      },

      "wallet-search-clear"() {
        syncClearSearch();
        const input = document.querySelector("[data-wallet-q]");
        if (input) input.value = "";
        filter(document);
        if (input) input.focus();
      },

      "wallet-show-all"() {
        syncClearSearch();
        st.qf = "all";
        VS.app.render();
        const input = document.querySelector("[data-wallet-q]");
        if (input) input.focus({ preventScroll: true });
      },

      "wallet-select-mode"() {
        st.selecting = !st.selecting;
        if (!st.selecting) st.selIds.clear();
        VS.app.render();
        const target = st.selecting
          ? document.querySelector(".wallet-select:not([hidden])") || document.querySelector("[data-action='wallet-select-mode']")
          : document.querySelector(".wallet-select-btn");
        if (target) target.focus({ preventScroll: true });
      },

      "wallet-sentence-toggle"(el) {
        const slipEl = el.closest(".wallet-slip");
        if (!slipEl) return;
        const open = slipEl.classList.toggle("is-open");
        el.setAttribute("aria-expanded", open ? "true" : "false");
        el.textContent = VS.t(open ? "Show less" : "Show full sentence");
      },

      "wallet-select-shown"() {
        const visible = Array.from(document.querySelectorAll(".wallet-slip:not([hidden])"))
          .map((li) => li.dataset.id).filter(Boolean);
        if (!visible.length) return;
        const allSel = visible.every((id) => st.selIds.has(id));
        visible.forEach((id) => { if (allSel) st.selIds.delete(id); else st.selIds.add(id); });
        VS.app.render();
        const btn = document.querySelector("[data-action='wallet-select-shown']");
        if (btn) btn.focus({ preventScroll: true });
      },

      "wallet-bulk-ai"() {
        const all = selectedEntries();
        if (!all.length) return;
        /* The AI prompt and the Add step hold 30 words at most, and adding
           removes every slip it was given — so the batch is capped at 30
           before the Arabic/English split, never after it. */
        const entries = all.slice(0, 30);
        const capped = all.length > 30;
        const arabic = entries.filter((e) => VS.isArabicTyping(e.word));
        const english = entries.filter((e) => !VS.isArabicTyping(e.word));
        const tag = st.folder === "all" ? "" : folderName(st.folder);
        st.selIds.clear(); st.selecting = false;
        const notes = [];
        if (capped) notes.push(VS.t("Only the first 30 selected words go — the rest stay in your wallet."));
        if (!english.length) {
          if (notes.length) VS.toast(notes.join(" "));
          VS.walletDraft = { ar: arabic.map((e) => e.word).join("\n"), items: arabic };
          location.hash = "#/add?tab=ai-ar";
          return;
        }
        if (arabic.length) notes.push(VS.t("English slips go to With AI. The Arabic ones wait here for From Arabic."));
        if (notes.length) VS.toast(notes.join(" "));
        VS.walletDraft = { ai: true, items: english, tag };
        location.hash = "#/add?tab=ai";
      },

      "wallet-bulk-add"() {
        const entries = selectedEntries();
        if (!entries.length) return;
        const arabic = entries.filter((e) => VS.isArabicTyping(e.word));
        const english = entries.filter((e) => !VS.isArabicTyping(e.word));
        /* One batch save, not a loop of single adds: VS.saveWords marks the
           missing fields for auto-fill and fills them in one pass, and its
           celebration is one plural pop-card for the whole batch. Fields go
           through checkWord for the same cleaning a single add gets; the
           added slips then leave the wallet as usual on render. */
        const prepared = [];
        const byKey = {};
        english.forEach((e) => {
          const source = e.source ? sourceLead(e.kind) + " " + VS.cap(e.source) : "";
          const fields = { word: e.word, context: e.sentence, source, arabic: e.arabic || "" };
          const w = VS.importer.checkWord(fields);
          if (!w.word || VS.isArabicTyping(w.word)) return;
          const cleanFields = { word: w.word, arabic: w.arabic, context: w.context, source: w.source };
          ["sense", "definition", "example", "type", "ipa", "level", "memory"].forEach((k) => {
            if (w[k]) cleanFields[k] = w[k];
          });
          prepared.push(cleanFields);
          byKey[VS.wordKey(e.word)] = e;
          byKey[VS.wordKey(w.word)] = e;
        });
        let added = [];
        if (prepared.length) {
          const r = VS.saveWords(prepared);
          added = (r && r.added) || [];
          if (added.length) VS.sfx.play("pop");
        }
        const addedIds = added.map((w) => w.id);
        const seen = new Set();
        const restored = [];
        added.forEach((w) => {
          const e = byKey[VS.wordKey(w.word)];
          if (e && !seen.has(e.id)) { seen.add(e.id); restored.push(e); }
        });
        const hadArabic = arabic.length > 0;
        st.selIds.clear(); st.selecting = false;
        VS.app.render();
        if (!addedIds.length) {
          VS.toast(hadArabic ? VS.t("The Arabic ones wait here for From Arabic.") : VS.t("None of those words could be added. Try again."));
          focusSelectToggle();
          return;
        }
        VS.toast(VS.msg("{words} added to your words.", { words: VS.uiCount(addedIds.length, "word") }) + (hadArabic ? " " + VS.t("The Arabic ones wait here for From Arabic.") : ""), {
          label: "Undo",
          run: () => { VS.store.deleteUserWords(addedIds); VS.store.walletRestore(restored); VS.app.render(); },
        });
        focusSelectToggle();
      },

      "wallet-bulk-move"() {
        const entries = selectedEntries();
        if (!entries.length) return;
        openMoveMany(entries);
      },

      async "wallet-bulk-remove"() {
        const entries = selectedEntries();
        if (!entries.length) return;
        const nSel = entries.length;
        const yes = await VS.confirm({
          title: VS.msg("Remove {words} from your wallet?", { words: VS.uiCount(nSel, "word") }),
          body: entries.some((e) => e.sentence)
            ? "The sentences you kept with them go too. You can undo it right after."
            : "You can undo it right after.",
          confirmLabel: "Remove",
          tone: "remove", icon: "wallet",
        });
        if (!yes) return;
        const gone = [];
        entries.forEach((e) => {
          const g = VS.store.walletRemove(e.id);
          if (g) gone.push(g);
        });
        st.selIds.clear(); st.selecting = false;
        VS.app.render();
        if (!gone.length) { focusSelectToggle(); return; }
        VS.toast(VS.msg("{words} removed from your wallet.", { words: VS.uiCount(gone.length, "word") }), {
          label: "Undo",
          run: () => { VS.store.walletRestore(gone); VS.app.render(); },
        });
        focusSelectToggle();
      },

      /* Nothing is added from here in one tap: both doors open the Add
         screen with the word, its Arabic and its sentence filled in, and the
         learner checks it there. "Make with AI" opens With AI (the
         prompt carries the sentence and Arabic, so the AI explains THAT
         meaning); "Add now" opens the form when Auto-fill is off. The word
         leaves the wallet once it is added. */
      "wallet-ai"(el) {
        const e = VS.store.wallet().find((x) => x.id === el.dataset.id);
        if (!e) return;
        // An Arabic slip goes straight to "From Arabic": that prompt asks the
        // AI for the natural English, which is exactly what the slip needs.
        if (VS.isArabicTyping(e.word)) {
          VS.walletDraft = { ar: e.word, items: [e] };
          location.hash = "#/add?tab=ai-ar";
          return;
        }
        VS.walletDraft = { ai: true, items: [e] };
        location.hash = "#/add?tab=ai";
      },
      "wallet-ai-all"() {
        const items = snapshot().list.slice(0, 30);
        if (!items.length) return;
        // A folder batch suggests the folder's name as the batch tag, so the
        // words can be studied together after they are added. It is visible
        // and editable on the Add screen, never a hidden write.
        const tag = st.folder === "all" ? "" : folderName(st.folder);
        const arabic = items.filter((e) => VS.isArabicTyping(e.word));
        const english = items.filter((e) => !VS.isArabicTyping(e.word));
        if (!english.length) {
          VS.walletDraft = { ar: arabic.map((e) => e.word).join("\n"), items: arabic };
          location.hash = "#/add?tab=ai-ar";
          return;
        }
        if (arabic.length) VS.toast(VS.t("English slips go to With AI. The Arabic ones wait here for From Arabic."));
        VS.walletDraft = { ai: true, items: english, tag };
        location.hash = "#/add?tab=ai";
      },
      /* Add now: the word joins the library immediately, its sentence as
         "where you met it", its Arabic kept, and Auto-fill completes the rest
         in the background; the learner can edit anything later. With
         Auto-fill off nothing may leave the device, so the filled-in Add form
         opens instead. */
      "wallet-add"(el) {
        const e = VS.store.wallet().find((x) => x.id === el.dataset.id);
        if (!e) return;
        // The library needs an English headword. An Arabic slip opens the
        // same "From Arabic" route as Make with AI, ready to ask.
        if (VS.isArabicTyping(e.word)) {
          VS.walletDraft = { ar: e.word, items: [e] };
          location.hash = "#/add?tab=ai-ar";
          return;
        }
        const source = e.source ? sourceLead(e.kind) + " " + VS.cap(e.source) : "";
        const fields = { word: e.word, context: e.sentence, source, arabic: e.arabic || "" };
        if (!VS.autofill.enabled()) {
          VS.walletDraft = fields;
          location.hash = "#/add?tab=type";
          return;
        }
        const idx = slipIndex(el.dataset.id);
        const w = VS.addWord(fields);
        if (!w) return;   // VS.addWord has already toasted why
        VS.app.render();
        VS.toast(VS.msg("“{word}” added to your words — its meaning fills in by itself. Edit it any time.", { word: w.word }), {
          label: "Undo",
          run: () => { VS.store.deleteUserWords([w.id]); VS.store.walletRestore([e]); VS.app.render(); },
        });
        focusSlipNear(idx);
      },

      async "wallet-remove"(el) {
        const e = VS.store.wallet().find((x) => x.id === el.dataset.id);
        if (!e) return;
        const yes = await VS.confirm({
          title: VS.msg("Remove “{word}” from your wallet?", { word: VS.cap(e.word) }),
          body: e.sentence ? "The sentence you kept with it goes too. You can undo it right after." : "You can undo it right after.",
          confirmLabel: "Remove",
          tone: "remove", icon: "wallet",
        });
        if (!yes) return;
        const idx = slipIndex(el.dataset.id);
        const gone = VS.store.walletRemove(el.dataset.id);
        if (!gone) return;
        VS.app.render();
        VS.toast(VS.msg("“{word}” removed from your wallet.", { word: VS.cap(gone.word) }), {
          label: "Undo",
          run: () => { VS.store.walletRestore([gone]); VS.app.render(); },
        });
        focusSlipNear(idx);
      },

      async "wallet-clear"() {
        const inAll = st.folder === "all";
        const name = folderName(st.folder);
        const n = snapshot().list.length;
        if (!n) return;
        const yes = await VS.confirm({
          title: inAll ? VS.msg("Clear {words} from your wallet?", { words: VS.uiCount(n, "word") }) : VS.msg("Clear {words} from “{folder}”?", { words: VS.uiCount(n, "word"), folder: name }),
          body: inAll
            ? "The words and the sentences you kept go too. Your library and your progress are not touched."
            : VS.msg("Only the words in “{folder}” go. Words in your other folders, your library and your progress are not touched.", { folder: name }),
          confirmLabel: inAll ? "Clear wallet" : "Clear folder",
          tone: "remove", icon: inAll ? "wallet" : "folder",
        });
        if (!yes) return;
        const gone = VS.store.walletClear(inAll ? undefined : st.folder);
        VS.app.render();
        VS.toast(inAll ? VS.t("Wallet cleared.") : VS.msg("“{name}” cleared.", { name }), {
          label: "Undo",
          run: () => { VS.store.walletRestore(gone); VS.app.render(); },
        });
        focusSlipNear(0);   // the list is empty now: focus lands on the keep field
      },
    },
  };
})();
