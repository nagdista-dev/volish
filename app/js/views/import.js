/* views/import.js — "Add words": one quiet page, three ways in.
   ----------------------------------------------------------------
   The page opens on its title and live count, then the app's segmented
   control picks one open chapter: Write · From text · With AI. Each
   chapter is the page's whole working area — its own title and
   description above the work itself, never a grid of tiles or a stack
   of boxes. The page is one wide column on the shared page measure
   (--content-max, the Library's own edges) at every width: a form
   page with one job at a time reads better wide than squeezed beside
   a rail. Words added on this screen return as
   a quiet "Just added" strip right under the chapter, where the
   learner just acted; the library list itself lives on its own page,
   never mirrored here.

   01 Write      one field, the page's one job. Type it and press Enter; the
                 app fills the rest in (core/autofill.js). "Add details
                 yourself" lets you type any field — your typing always wins.
   02 From text  paste a paragraph (an article, subtitles, an email) and tap
                 the words you don't know; each keeps the sentence it came
                 from. Shared text lands here too.
   03 With AI    a guided batch: what the AI starts from → ask ChatGPT /
                 Claude → paste its answer → check the cards → add.

   The library holds each word once: words already in it are marked and
   skipped. Everything is saved on this device. A spreadsheet is imported in
   Backup & move (views/data.js), not here. core/importer.js parses tables;
   core/store.js keeps the words.
   ------------------------------------------------------------------ */
(function () {
  "use strict";
  const { html, icon } = VS;

  const DETAILS = ["arabic", "type", "level", "tags", "context", "source", "definition", "example", "ipa", "sense"];

  const st = {
    tab: "type",                  // type | text | ai | ai-topic | ai-ar
    lastAi: "ai",                 // the AI way to reopen
    ai: { mode: "words", words: "", topic: "", count: 10, ar: "", answer: "", rows: [], tags: "", ctx: {}, fromFolder: "", step: 1, via: "" },   // ctx: words from the wallet → { id, context, arabic, source }; fromFolder: a wallet-folder batch, for the Study toast; step: the open wizard step; via: how the prompt left (ChatGPT / Claude / copied)   // With AI
    collect: { text: "", source: "", picked: new Set(), done: "" },   // From text
    form: {},                     // the one-word form
    recent: [],                   // ids added on this screen, newest first
  };

  const clean = (r) => {
    const w = {};
    ["word", "sense", "type", "level", "ipa", "definition", "example", "arabic", "context", "source", "memory"]
      .forEach((k) => { if (r[k]) w[k] = String(r[k]).trim(); });
    w.tags = VS.parseTags(r.tags);
    if (r.synonyms) w.synonyms = VS.parseTags(r.synonyms).slice(0, 6);
    if (r.antonyms) w.antonyms = VS.parseTags(r.antonyms).slice(0, 4);
    if (r.goes) w.goes = VS.parseTags(r.goes).slice(0, 6);
    const mistake = VS.mistakeOf(r);
    if (mistake) w.mistake = mistake;
    return w;
  };

  /** Save words, then let auto-fill complete them in the background. */
  function save(words) {
    const auto = VS.autofill.enabled();
    const result = VS.store.saveUserWords(words.map((w) => {
      const missing = !w.arabic || !w.definition || !w.example || !w.ipa || !w.type;
      return auto && missing ? Object.assign({}, w, { auto: "todo" }) : w;
    }));
    const ids = result.added.map((w) => w.id);
    // A kept word that just became a library word leaves the wallet.
    result.added.forEach((w) => VS.store.walletRemove(VS.wordKey(w.word)));
    st.recent = ids.slice().reverse().concat(st.recent.filter((id) => !ids.includes(id))).slice(0, 12);
    VS.autofill.fill(ids);
    VS.celebrateAdded(result.added);
    return result;
  }

  VS.saveWords = save;          // Share with (views/share.js) adds a received list the same way

  /**
   * Add one word — the library's add box and the form here both use it.
   * Returns the new word, or null (with a toast saying why).
   */
  VS.addWord = function (fields) {
    const w = VS.importer.checkWord(fields);
    if (!VS.addWordReady(w.word, w.sense, w.arabic, w.definition, w.type)) return null;
    if (!VS.autofill.enabled() && !w.arabic) { VS.toast("Add the Arabic meaning (auto-fill is off)."); return null; }
    const r = save([clean(Object.assign({}, w, { tags: fields.tags }))]);
    if (!r.added.length) {
      VS.toast(r.needsArabic.length
        ? VS.msg("“{word}” is already in your library — add the Arabic of this meaning to keep a second word.", { word: w.word })
        : VS.t("That word and meaning are already in your library."));
      return null;
    }
    VS.sfx.play("pop");
    return r.added[0] || null;
  };

  /**
   * The quick checks before a word is added (and before its spelling is
   * checked): something typed, not Arabic, and not already there with the
   * same Arabic meaning. The same English word with another meaning is fine.
   * Returns the trimmed word, or "" with a toast saying why.
   */
  VS.addWordReady = function (word, sense, arabic, definition, type) {
    const t = String(word || "").trim();
    if (!t) { VS.toast("Type a word first."); return ""; }
    if (VS.isArabicTyping(t)) { VS.toast("That's Arabic — switch your keyboard to English."); return ""; }
    const twins = VS.words.filter((w) => VS.wordKey(w.word) === VS.wordKey(t));
    if (twins.length) {
      const ar = VS.arKey(arabic);
      if (!ar) { VS.toast(VS.msg("“{word}” is already in your library. Add the Arabic meaning of this one to keep another meaning.", { word: twins[0].word })); return ""; }
      // Same meaning, fuzzier than exact: a stem/containment Arabic meaning or a
      // paraphrase of a twin's definition+sense is already here. The
      // definition/type ride along when the caller has them (form/VS.addWord).
      const cand = { word: t, sense: sense || "", arabic: arabic || "", definition: definition || "", type: type || "" };
      const hit = twins.find((w) => typeof VS.meaningTier === "function" ? VS.meaningTier(cand, w) : VS.arKey(w.arabic) === ar);
      if (hit) { VS.toast(VS.msg("“{word}” with that meaning is already in your library.", { word: twins[0].word })); return ""; }
    }
    return t;
  };

  /* ── The one-word form ────────────────────────────────────────── */
  function field(name, label, opts) {
    const o = opts || {};
    const value = st.form[name] || "";
    const control = o.options
      ? html`<select data-form-field="${name}"><option value="">${VS.t(o.empty)}</option>${o.options.map((v) => html`<option ${v === value ? VS.raw("selected") : ""}>${VS.t(v)}</option>`)}</select>`
      : o.long
        ? html`<textarea data-form-field="${name}" rows="2" dir="auto" placeholder="${VS.t(o.placeholder || "")}">${value}</textarea>`
        : html`<input data-form-field="${name}" value="${value}" placeholder="${VS.t(o.placeholder || "")}" ${o.ar ? VS.raw('lang="ar" dir="rtl"') : ""} ${name === "ipa" ? VS.raw('data-ai-k="ipa"') : ""} ${o.list ? VS.raw('list="' + o.list + '"') : ""} autocomplete="off"/>`;
    return html`<label class="form-field ${o.wide ? "is-wide" : ""}"><span>${VS.t(label)}</span>${control}</label>`;
  }

  /* ── The three doors and the open chapter ──────────────────────── */
  const CHAPTERS = [
    { tab: "type", name: "Write", ico: "pen", note: "One word" },
    { tab: "text", name: "From text", ico: "text", note: "From any text" },
    { tab: "ai", name: "With AI", ico: "bot", note: "All at once" },
  ];
  const isAiTab = (t) => t in VS.importAi.AI_TAB_MODE;
  const chapterOf = (tab) => (tab in { ai: 1, "ai-topic": 1, "ai-ar": 1 } ? "ai" : tab);

  const chapterCopy = {
    type: () => ({
      title: "Add one word",
      hint: VS.autofill.enabled()
        ? "Type it and press Add word — the Arabic meaning, a definition and an example come with it."
        : "Type it and press Add word. Auto-fill is off, so the details are yours to add.",
    }),
    text: () => ({
      title: "Learn from a text",
      hint: "Paste a passage, then tap the words you don't know. Each one keeps the sentence it came from.",
    }),
    ai: () => ({
      title: "Make cards with AI",
      hint: "Ask ChatGPT or Claude for complete cards, then check every word before adding it.",
    }),
  };

  function chapterNav() {
    const current = chapterOf(st.tab);
    return html`
      <div class="seg add-tabs" role="group" aria-label="Ways to add words">
        ${CHAPTERS.map((c) => html`
          <button type="button" data-action="add-chapter" data-value="${c.tab}"
            aria-pressed="${current === c.tab ? "true" : "false"}"><span class="add-door-top">${icon(c.ico, "icon-sm")}<span>${VS.t(c.name)}</span></span><span class="add-door-note">${VS.t(c.note)}</span></button>`)}
      </div>`;
  }

  function chapterHead() {
    const key = chapterOf(st.tab);
    const copy = chapterCopy[key]();
    /* With AI carries its own task headings inside the flow, so the
       chapter title and hint stand down to screen-reader text there —
       one voice at a time, never the same sentence twice. */
    return html`
      <div class="${isAiTab(st.tab) ? "sr-only" : "add-chapter-head"}">
        <h2 class="add-h2" id="addModeTitle" tabindex="-1">${VS.t(copy.title)}</h2>
        <p class="add-intro">${VS.t(copy.hint)}</p>
      </div>`;
  }

  /* ── 01 Write: one field, one button, the details on request ──── */
  function typeTab() {
    const auto = VS.autofill.enabled();
    const filled = DETAILS.some((k) => st.form[k]);
    return html`
      <div class="add-area">
        <form class="add-write-form" data-form="one-word" autocomplete="off">
          <div class="add-line write-line">
            <label class="form-field write-field">
              <span>Word or phrase</span>
              <input class="write-input" data-form-field="word" id="addWord" dir="ltr" value="${st.form.word || ""}" placeholder="${VS.t("e.g. resilient")}"
                     spellcheck="false" autocapitalize="off" enterkeyhint="done"/>
            </label>
          </div>
          <p class="write-help">${auto
            ? (navigator.onLine
              ? VS.t("Press Enter to add it.")
              : VS.t("Saved on this device. Its meaning fills in when you're back online."))
            : VS.t("Nothing leaves this device.")}</p>
          <button class="btn btn-primary btn-lg write-submit" type="submit">Add word</button>
          <details class="write-more" ${!auto || filled || st.openDetails ? VS.raw("open") : ""}>
            <summary>
              <span class="write-more-title">Add details yourself</span>
              <span class="write-more-hint">Optional</span>
              <span class="write-more-chev" aria-hidden="true">${icon("chevron-down", "icon-sm")}</span>
            </summary>
            <div class="write-more-grid">
              ${field("arabic", "Arabic meaning", { ar: true, placeholder: "Write the meaning in Arabic" })}
              ${field("tags", "Tags", { placeholder: "IELTS, work", list: "tagList" })}
              ${field("context", "The sentence you met it in", { wide: true, long: true, placeholder: "The sentence you saw it in — it's the best reminder there is" })}
              ${field("source", "Where you met it", { wide: true, placeholder: "A series, a book, an email…" })}
              ${field("type", "Type", { options: VS.importer.TYPES, empty: auto ? "Auto" : "—" })}
              ${field("level", "Level (CEFR)", { options: VS.importer.LEVELS, empty: "—" })}
              ${field("definition", "Definition (English)", { wide: true, long: true, placeholder: "What it means, in simple English" })}
              ${field("example", "Example sentence", { wide: true, long: true, placeholder: "A sentence that uses the word" })}
              ${field("ipa", "Pronunciation (IPA)", { placeholder: "/ˈhæbɪt/" })}
              ${field("sense", "Sense", { placeholder: "e.g. tool — two meanings" })}
            </div>
            ${VS.ui.tagList()}
          </details>
        </form>
      </div>`;
  }

  /* Internal surface for the split import files (views/import-ai.js and
     views/import-text.js): the one session object and the field helper.
     The view and its mount wiring stay here and call VS.importAi.* /
     VS.importText.* at render and action time. */
  VS._importState = () => st;
  VS.importAi = {};
  VS.importText = {};

  /* ── Drafts (decision 13, pairs pattern): each flow loads at most
     once per page load, handlers touch + save, and a landed draft is
     applied only onto an untouched form while this view is current.
     The validators are pure shape checks in their owning files
     (import-ai.js / import-text.js); the one-word form's is here. */
  const AI_DRAFT_KEY = "importAiDraft", TEXT_DRAFT_KEY = "importTextDraft", TYPE_DRAFT_KEY = "importTypeDraft";
  const isPlainObj = (v) => !!v && typeof v === "object" && !Array.isArray(v);
  let aiDraftCache, aiDraftAt = 0, aiDraftMode = "", aiDraftStarted = false, aiDraftApplied = false;
  // Until the AI peek lands the cache is unknown: saves record pending
  // per-mode slots (null = delete that mode) instead of writing, then
  // merge over the fetched slots — a fast typist or a wallet handoff
  // must never clobber a mode they have not seen yet.
  let aiPeekDone = false, aiPendingSlots = null, aiPendingMode = "";
  let textDraftCache, textDraftAt = 0, textDraftStarted = false, textDraftApplied = false;
  let typeDraftCache, typeDraftStarted = false, typeDraftApplied = false;
  let tabLocked = false, userChoseTab = false, aiModeAligned = false, importEntered = false, purgeEpoch = 0;
  let aiAskLanding = false;   // a wallet "Make with AI" handoff: focus the Ask step once on landing

  function onImportView() {
    try { return !VS.app || !VS.app.current || VS.app.current() === "import"; }
    catch (e) { return true; }
  }
  function renderImport() { if (onImportView() && VS.app && VS.app.render) VS.app.render(); }
  function anyDraftTouched() {
    return !!VS.draft && (VS.draft.wasTouched(AI_DRAFT_KEY) || VS.draft.wasTouched(TEXT_DRAFT_KEY) || VS.draft.wasTouched(TYPE_DRAFT_KEY));
  }
  function modeTab(mode) {
    let found = "ai";
    Object.entries(VS.importAi.AI_TAB_MODE || {}).forEach(([tab, m]) => { if (m === mode) found = tab; });
    return found;
  }

  /* The one-word form draft: { form: { word, <DETAILS> }, openDetails }. */
  const TYPE_FIELDS = ["word", ...DETAILS];
  function validateTypeDraft(data) {
    if (!isPlainObj(data) || !isPlainObj(data.form)) return false;
    const form = {};
    TYPE_FIELDS.forEach((k) => {
      const raw = data.form[k];
      if (typeof raw !== "string" && typeof raw !== "number") return;
      const s = String(raw).slice(0, k === "word" ? 120 : 1000);
      if (s) form[k] = s;
    });
    return { form, openDetails: data.openDetails === true };
  }
  VS._validateTypeDraft = validateTypeDraft;
  const isEmptyTypeDraft = (d) => !d || (!Object.keys(d.form || {}).length && !d.openDetails);
  function applyTypeDraft(data) {
    const v = validateTypeDraft(data);
    if (!v || isEmptyTypeDraft(v)) return false;
    st.form = Object.assign({}, v.form);
    st.openDetails = v.openDetails;
    typeDraftApplied = true;
    return true;
  }

  function saveAiDraft() {
    if (!VS.draft || !VS.importAi.aiSlotFromState) return;
    VS.draft.touch(AI_DRAFT_KEY);
    const slot = VS.importAi.aiSlotFromState();
    aiDraftMode = st.ai.mode;
    if (!aiPeekDone) {
      if (!aiPendingSlots) aiPendingSlots = {};
      aiPendingSlots[st.ai.mode] = VS.importAi.isBlankAiSlot(slot) ? null : slot;
      aiPendingMode = st.ai.mode;
      return;
    }
    const slots = Object.assign({}, aiDraftCache && aiDraftCache.slots);
    if (VS.importAi.isBlankAiSlot(slot)) delete slots[st.ai.mode];
    else slots[st.ai.mode] = slot;
    if (!Object.keys(slots).length) { aiDraftCache = null; VS.draft.del(AI_DRAFT_KEY); return; }
    aiDraftCache = { mode: st.ai.mode, slots };
    aiDraftAt = Date.now();
    VS.draft.set(AI_DRAFT_KEY, aiDraftCache);
  }
  VS._saveAiDraft = saveAiDraft;
  /** Fold pre-peek pending slots over the fetched ones; write the merge. */
  function mergeAiPending(fetched) {
    const slots = Object.assign({}, fetched && fetched.slots);
    let mode = (fetched && fetched.mode) || aiDraftMode || "words";
    const hadPending = !!aiPendingSlots;
    if (hadPending) {
      Object.keys(aiPendingSlots).forEach((m) => {
        if (aiPendingSlots[m]) slots[m] = aiPendingSlots[m];
        else delete slots[m];
      });
      if (aiPendingMode) mode = aiPendingMode;
      if (!slots[mode]) mode = ["words", "topic", "arabic"].find((m) => slots[m]) || mode;
      aiPendingSlots = null;
    }
    if (!Object.keys(slots).length) {
      aiDraftCache = null;
      if (hadPending) VS.draft.del(AI_DRAFT_KEY);
      return hadPending;
    }
    aiDraftCache = { mode, slots };
    aiDraftMode = mode;
    if (hadPending) { VS.draft.set(AI_DRAFT_KEY, aiDraftCache); VS.draft.flush(AI_DRAFT_KEY); }
    return hadPending;
  }
  /* No pagehide write for pending slots: inside the peek window a
     pending-only envelope would destroy the unseen slots, while losing
     the pending save costs one kvGet latency of typing. */
  /** Remove only one mode's slot (a successful add); the other modes stay. */
  function clearAiSlot(mode) {
    if (!VS.draft) return;
    VS.draft.touch(AI_DRAFT_KEY);
    if (!aiPeekDone) {
      if (!aiPendingSlots) aiPendingSlots = {};
      aiPendingSlots[mode] = null;
      return;
    }
    const slots = Object.assign({}, aiDraftCache && aiDraftCache.slots);
    delete slots[mode];
    if (!Object.keys(slots).length) { aiDraftCache = null; aiDraftAt = 0; VS.draft.del(AI_DRAFT_KEY); return; }
    const rest = ["words", "topic", "arabic"].find((m) => slots[m]) || "words";
    aiDraftCache = { mode: rest, slots };
    aiDraftMode = rest;
    aiDraftAt = Date.now();
    VS.draft.set(AI_DRAFT_KEY, aiDraftCache);
  }
  function saveTextDraft() {
    if (!VS.draft || !VS.importText.collectDraftData) return;
    VS.draft.touch(TEXT_DRAFT_KEY);
    const data = VS.importText.collectDraftData();
    if (!data.text && !data.source && !data.picked.length && !data.join) {
      textDraftCache = null; textDraftAt = 0; VS.draft.del(TEXT_DRAFT_KEY); return;
    }
    textDraftCache = data;
    textDraftAt = Date.now();
    VS.draft.set(TEXT_DRAFT_KEY, data);
  }
  function clearTextDraft() {
    if (!VS.draft) return;
    VS.draft.touch(TEXT_DRAFT_KEY);
    textDraftCache = null; textDraftAt = 0;
    VS.draft.del(TEXT_DRAFT_KEY);
  }
  function saveTypeDraft() {
    if (!VS.draft) return;
    VS.draft.touch(TYPE_DRAFT_KEY);
    const v = validateTypeDraft({ form: st.form, openDetails: st.openDetails });
    if (!v || isEmptyTypeDraft(v)) { typeDraftCache = null; VS.draft.del(TYPE_DRAFT_KEY); return; }
    typeDraftCache = v;
    VS.draft.set(TYPE_DRAFT_KEY, v);
  }
  function flushImportDrafts() {
    if (!VS.draft) return;
    [AI_DRAFT_KEY, TEXT_DRAFT_KEY, TYPE_DRAFT_KEY].forEach((k) => { try { VS.draft.flush(k); } catch (e) { /* best effort */ } });
  }
  /* A purge (Start over / restore) must not leave our caches able to
     resurrect a draft, nor a load still in flight able to reapply one.
     The live state resets to a fresh entry's defaults too: the purge
     removes the drafts, so the forms they filled must go with them. */
  if (VS.sessions && VS.sessions.onPurge) {
    VS.sessions.onPurge(() => {
      purgeEpoch++;
      aiDraftCache = undefined; aiDraftAt = 0; aiDraftMode = ""; aiDraftStarted = false; aiDraftApplied = false;
      aiPeekDone = false; aiPendingSlots = null; aiPendingMode = "";
      textDraftCache = undefined; textDraftAt = 0; textDraftStarted = false; textDraftApplied = false;
      typeDraftCache = undefined; typeDraftStarted = false; typeDraftApplied = false;
      tabLocked = false; userChoseTab = false; aiModeAligned = false; importEntered = false;
      if (VS.importAi.applyAiSlot) VS.importAi.applyAiSlot(null, st.ai.mode);
      st.collect = { text: "", source: "", picked: new Set(), done: "" };
      st.form = {};
      st.openDetails = false;
      st.tab = "type";
      st.lastAi = "ai";
    });
  }

  /** Stash the live mode's slot, then load another mode's (or a blank). */
  function loadAiSlotForMode(mode) {
    if (!mode || mode === st.ai.mode || !VS.importAi.applyAiSlot) return;
    const cur = VS.importAi.aiSlotFromState ? VS.importAi.aiSlotFromState() : null;
    // Before the first load lands, a blank live slot has nothing to stash —
    // saving it would only delete a draft we have not read yet.
    if (aiDraftApplied || (cur && !VS.importAi.isBlankAiSlot(cur))) {
      saveAiDraft();
      if (VS.draft) VS.draft.flush(AI_DRAFT_KEY);
    }
    let slot = aiDraftCache && aiDraftCache.slots ? aiDraftCache.slots[mode] : null;
    if (!slot && aiPendingSlots && aiPendingSlots[mode]) slot = aiPendingSlots[mode];
    VS.importAi.applyAiSlot(slot || null, mode);
    aiDraftMode = mode;
    aiModeAligned = true;
    if (slot) {
      aiDraftApplied = true;
      saveAiDraft();   // the envelope's mode follows the mode now on screen
      if (VS.draft) VS.draft.flush(AI_DRAFT_KEY);
    }
  }
  function applyAiDraftData(data) {
    if (!data || !data.slots) return false;
    let mode = null;
    const tabMode = isAiTab(st.tab) ? VS.importAi.AI_TAB_MODE[st.tab] : null;
    // Mode aligned this entry (deep link / handoff / door) wins; then the
    // envelope's own mode; the stale st.ai.mode of a fresh entry never
    // outranks the envelope. An aligned tab mode with no slot applies blank.
    if (tabMode && (aiModeAligned || data.slots[tabMode])) mode = tabMode;
    else if (data.slots[data.mode]) mode = data.mode;
    else if (data.slots[st.ai.mode]) mode = st.ai.mode;
    aiDraftApplied = true;
    if (!mode) return false;
    aiDraftMode = mode;
    VS.importAi.applyAiSlot(data.slots[mode] || null, mode);
    st.lastAi = modeTab(mode);
    return true;
  }
  /** After an async landing: if an AI tab is showing, its mode's fields
      must be on screen. Loads the tab-mode slot directly — no stash:
      whatever applyAiDraftData just put there may belong to another
      mode, and st.ai fields must always belong to st.ai.mode. */
  function syncAiSlotToTab() {
    if (!isAiTab(st.tab) || !VS.importAi.applyAiSlot) return;
    const m = VS.importAi.AI_TAB_MODE[st.tab];
    if (!m || m === st.ai.mode) return;
    const slot = aiDraftCache && aiDraftCache.slots ? aiDraftCache.slots[m] : null;
    VS.importAi.applyAiSlot(slot || null, m);
    aiDraftMode = m;
    aiModeAligned = true;
    st.lastAi = st.tab;
  }
  /** The opening tab: the newest of the AI / From-text drafts. */
  function chooseDraftTab() {
    if (tabLocked || userChoseTab || anyDraftTouched()) return false;
    const cand = [];
    const aiMode = aiDraftCache && aiDraftMode && aiDraftCache.slots[aiDraftMode] ? aiDraftMode
      : aiDraftCache && aiDraftCache.mode && aiDraftCache.slots[aiDraftCache.mode] ? aiDraftCache.mode : "";
    if (aiMode) cand.push({ at: aiDraftAt, tab: modeTab(aiMode), ai: true, mode: aiMode });
    if (textDraftCache && textDraftCache.text) cand.push({ at: textDraftAt, tab: "text" });
    if (!cand.length) return false;
    cand.sort((a, b) => b.at - a.at);
    const pick = cand[0];
    if (pick.tab === st.tab) return false;
    if (pick.ai) {
      aiDraftMode = pick.mode;
      VS.importAi.applyAiSlot(aiDraftCache.slots[pick.mode], pick.mode);
      aiDraftApplied = true;
      aiModeAligned = true;
      st.lastAi = pick.tab;
    }
    st.tab = pick.tab;
    return true;
  }
  function applyPendingDrafts() {
    if (aiDraftCache && !aiDraftApplied && VS.draft && !VS.draft.wasTouched(AI_DRAFT_KEY)) applyAiDraftData(aiDraftCache);
    if (textDraftCache && !textDraftApplied && VS.draft && !VS.draft.wasTouched(TEXT_DRAFT_KEY)) {
      const applied = VS.importText._collectDraftApply(textDraftCache);
      if (applied) { textDraftCache = applied; textDraftApplied = true; }
    }
    if (typeDraftCache && !typeDraftApplied && VS.draft && !VS.draft.wasTouched(TYPE_DRAFT_KEY)) applyTypeDraft(typeDraftCache);
  }
  function fetchAiDraft() {
    if (aiDraftStarted || !VS.draft) return;
    aiDraftStarted = true;
    const epoch = purgeEpoch;
    // Peek populates the cache whatever the touched gate does to load:
    // pre-landing saves sit in aiPendingSlots and merge over it below.
    // Validators never write state after a purge (epoch changed) — they
    // still return the value, so sessions.js does not invalid-delete a
    // draft newer writes may have replaced.
    if (typeof VS.draft.peek === "function") {
      let peekAt = 0;
      VS.draft.peek(AI_DRAFT_KEY, (data, at) => {
        peekAt = at;
        return VS.importAi.validateAiDraft(data);
      }).then((fetched) => {
        if (epoch !== purgeEpoch) return;
        aiPeekDone = true;
        if (peekAt) aiDraftAt = peekAt;
        mergeAiPending(fetched || null);
      }).catch(() => {
        // A rejected peek must not strand saves in limbo: treat the
        // fetched draft as empty and persist the pending slots as-is.
        if (epoch !== purgeEpoch) return;
        aiPeekDone = true;
        mergeAiPending(null);
      });
    } else { aiPeekDone = true; aiDraftCache = null; }
    VS.draft.load(AI_DRAFT_KEY, (data, at) => {
      const v = VS.importAi.validateAiDraft(data);
      if (v && epoch === purgeEpoch && !aiPeekDone) { aiDraftCache = v; aiDraftAt = at; aiDraftMode = v.mode; }
      return v;
    }).then((data) => {
      if (epoch !== purgeEpoch || !data || VS.draft.wasTouched(AI_DRAFT_KEY) || !onImportView()) return;
      const applied = applyAiDraftData(data);
      const switched = chooseDraftTab();
      syncAiSlotToTab();
      // Render only when something on screen changed (hidden-mode
      // applies while typing elsewhere must not steal the re-render).
      if (switched || (applied && isAiTab(st.tab))) renderImport();
    }).catch(() => { /* a lost draft loses nothing else */ });
  }
  function fetchTextDraft() {
    if (textDraftStarted || !VS.draft) return;
    textDraftStarted = true; textDraftCache = null;
    const epoch = purgeEpoch;
    VS.draft.load(TEXT_DRAFT_KEY, (data, at) => {
      const v = VS.importText.validateCollectData(data);
      if (v && epoch === purgeEpoch) { textDraftCache = v; textDraftAt = at; }
      return v;
    }).then((data) => {
      if (epoch !== purgeEpoch || !data || VS.draft.wasTouched(TEXT_DRAFT_KEY) || !onImportView()) return;
      const applied = VS.importText._collectDraftApply(data);
      if (applied) { textDraftCache = applied; textDraftApplied = true; }
      const switched = chooseDraftTab();
      if (switched || (applied && st.tab === "text")) renderImport();
    }).catch(() => { /* a lost draft loses nothing else */ });
  }
  function fetchTypeDraft() {
    if (typeDraftStarted || !VS.draft) return;
    typeDraftStarted = true; typeDraftCache = null;
    const epoch = purgeEpoch;
    VS.draft.load(TYPE_DRAFT_KEY, (data) => {
      const v = validateTypeDraft(data);
      if (v && epoch === purgeEpoch) typeDraftCache = v;
      return v;
    }).then((data) => {
      if (epoch !== purgeEpoch || !data || VS.draft.wasTouched(TYPE_DRAFT_KEY) || !onImportView()) return;
      if (applyTypeDraft(data) && st.tab === "type") renderImport();
    }).catch(() => { /* a lost draft loses nothing else */ });
  }

  /* ── Just added on this screen: a quiet confirmation strip, shown
     only after this session adds a word, so the page never opens on a
     mirror of the library. Auto-fill redraws it by id (below) as each
     word settles. ─────────────────────────────────────────────────── */
  function recent() {
    const seen = new Set();
    const words = [];
    st.recent.map((id) => VS.byId[id]).filter(Boolean).forEach((w) => {
      if (!seen.has(w.id)) { seen.add(w.id); words.push(w); }
    });
    if (!words.length) return "";
    return html`
      <section class="add-added" id="recentBox" aria-labelledby="added-title">
        <div class="add-added-head">
          <h2 id="added-title">${VS.t("Just added")}</h2>
          <a class="add-sec-link" href="#/library">${VS.t("All words")}</a>
        </div>
        <ul class="add-added-list">
          ${words.slice(0, 6).map((w) => {
            const waiting = VS.autofill.pending(w.id);
            const s = VS.store.status(w.id);
            const state = waiting ? "Adding…" : s === "new" ? "New" : s === "learning" ? "Learning" : "Mastered";
            return html`<li>
              <a class="add-added-chip" href="#/library?q=${encodeURIComponent(w.word)}">
                <b lang="en">${VS.cap(w.word)}</b><small>${VS.t(state)}</small>
              </a>
            </li>`;
          })}
          ${words.length > 6 ? html`<li class="add-added-more" aria-hidden="true">+${words.length - 6}</li>` : ""}
        </ul>
        ${VS.newLeftToday() && VS.store.newWords().length ? html`
          <div class="add-learn-row">
            <a class="btn btn-tonal" href="#/new/cards">${icon("cards", "icon-sm")} ${VS.t("Learn the new ones")}</a>
          </div>` : ""}
      </section>`;
  }

  /** "It depends on you." → [{ text: "It", word: true, at: 0 }, { text: " " }, …] */
  function takeCapture() {
    const cap = VS.capture;
    if (!cap) return false;
    VS.capture = null;
    const words = cap.text.split(/\s+/).filter(Boolean);
    if (cap.text && words.length <= 4 && !/[.!?]\s/.test(cap.text)) {
      st.tab = "type";
      const at = cap.context ? cap.context.toLowerCase().indexOf(cap.text.toLowerCase()) : -1;
      st.form = { word: cap.text.replace(/^[^A-Za-z]+|[^A-Za-z'’]+$/g, ""), context: at >= 0 ? VS.importText.sentenceAt(cap.context, at) : "", source: cap.source };
      st.openDetails = true;
      saveTypeDraft();
      if (VS.draft) VS.draft.flush(TYPE_DRAFT_KEY);
    } else {
      st.tab = "text";
      st.collect = { text: cap.text || cap.context || "", source: cap.source, picked: new Set(), done: "" };
      saveTextDraft();
      if (VS.draft) VS.draft.flush(TEXT_DRAFT_KEY);
    }
    return true;
  }

  /* A word from the wallet arrives with its sentence when auto-fill is
     off: nothing may leave the device, so the learner adds the details. */
  function takeWalletDraft() {
    const d = VS.walletDraft;
    if (!d) return false;
    VS.walletDraft = null;
    if (d.ar) {
      // An Arabic slip: "From Arabic" with the learner's own words already in
      // the box — ready to ask, so it lands on the Ask step (2). The AI
      // answers with the natural English and a full card. Once that card
      // is added, the slip has done its job and leaves.
      st.tab = "ai-ar";
      st.lastAi = "ai-ar";
      st.ai.ctx = {};
      st.ai.fromFolder = "";
      Object.assign(st.ai, { ar: d.ar, answer: "", rows: [], walletIds: (d.items || []).map((e) => e.id), step: 2, via: "" });
      st.ai.mode = VS.importAi.AI_TAB_MODE[st.tab];
      aiModeAligned = true;
      saveAiDraft();
      if (VS.draft) VS.draft.flush(AI_DRAFT_KEY);
      return true;
    }
    if (d.ai) {
      // "Make with AI": With AI, the words typed, each one's sentence
      // and Arabic kept for the prompt — ready to ask, so it lands on
      // the Ask step (2) instead of making the learner press Next first.
      st.tab = "ai";
      st.lastAi = "ai";
      st.ai.ctx = {};
      st.ai.walletIds = [];
      // A batch from a wallet folder suggests the folder's name as its tag,
      // so the words can be studied together. It is visible and editable.
      st.ai.fromFolder = d.tag || "";
      if (d.tag) st.ai.tags = d.tag;
      d.items.forEach((e) => { st.ai.ctx[e.word.toLowerCase()] = {
        id: e.id, context: e.sentence || "", arabic: e.arabic || "",
        source: e.source ? VS.cap(e.source) : "",
      }; });
      Object.assign(st.ai, { words: d.items.map((e) => e.word).join("\n"), answer: "", rows: [], step: 2, via: "" });
      st.ai.mode = VS.importAi.AI_TAB_MODE[st.tab];
      aiModeAligned = true;
      saveAiDraft();
      if (VS.draft) VS.draft.flush(AI_DRAFT_KEY);
      return true;
    }
    st.tab = "type";
    st.ai.walletIds = [];
    st.ai.fromFolder = "";
    st.form = { word: d.word, context: d.context, source: d.source, arabic: d.arabic || "" };
    st.openDetails = true;
    saveTypeDraft();
    if (VS.draft) VS.draft.flush(TYPE_DRAFT_KEY);
    return true;
  }
  /** The wallet entry a row from the AI belongs to: by the word typed, or by its base form. */
  function walletMatch(word) {
    const k = String(word || "").toLowerCase();
    if (st.ai.ctx[k]) return st.ai.ctx[k];
    const key = VS.wordKey(word);
    const all = Object.values(st.ai.ctx);
    return all.find((c) => c.id === key) || all.find((c) => c.context && VS.findIn({ word }, c.context)) || null;
  }

  /* ── The view ─────────────────────────────────────────────────── */
  function chapterBody() {
    if (st.tab === "text") return VS.importText.textTab();
    if (isAiTab(st.tab)) return VS.importAi.aiTab();
    return typeTab();
  }

  VS.views.import = {
    title: () => "Add words",

    start(p) {
      const query = new URLSearchParams(p.query || "");
      const tab = query.get("tab");
      const validTab = ["type", "text", "ai", "ai-topic", "ai-ar"].includes(tab) ? tab : "";
      const firstEntry = !importEntered;
      importEntered = true;
      tabLocked = false;
      aiModeAligned = false;
      aiAskLanding = false;
      // A fresh page load opens on "type" until a draft lands; a later
      // entry in the same page load resumes the live tab (the place the
      // learner left), unless a deep link or a handoff says otherwise.
      if (validTab) st.tab = validTab;
      else if (firstEntry) st.tab = "type";
      if (isAiTab(st.tab)) st.lastAi = st.tab;
      if (validTab) tabLocked = true;
      if (validTab && isAiTab(validTab)) aiModeAligned = true;
      // Kicks before the handoffs: a handoff's touch must land while the
      // loads are in flight, so the older draft can never overwrite it.
      fetchAiDraft();
      fetchTextDraft();
      fetchTypeDraft();
      const hadHandoff = takeWalletDraft() || takeCapture();
      if (hadHandoff) tabLocked = true;
      if (hadHandoff && isAiTab(st.tab)) aiAskLanding = true;
      applyPendingDrafts();
      if (!tabLocked && !userChoseTab && !firstEntry && !anyDraftTouched() && !aiDraftApplied && !textDraftApplied) chooseDraftTab();
      if (isAiTab(st.tab)) loadAiSlotForMode(VS.importAi.AI_TAB_MODE[st.tab]);
      // A deep link opens the mode once; it is not a place the page stays.
      // Leaving the mode must not leave ?tab= behind for the next reload.
      if (tab) {
        query.delete("tab");
        const rest = query.toString();
        VS.replaceAddress("#/add" + (rest ? "?" + rest : ""));
      }
    },

    leave() { flushImportDrafts(); },

    render() {
      if (isAiTab(st.tab)) st.ai.mode = VS.importAi.AI_TAB_MODE[st.tab];
      const total = VS.allWords().length;
      return html`
        <div class="page add-page view-enter">
          <header class="page-head">
            <div class="page-head-copy">
            <h1>Add words</h1>
            ${total ? html`<p class="page-desc">${VS.msg("{count} in your library.", { count: VS.uiCount(total, "word") })}</p>` : ""}
            </div>
          </header>

          <div class="add-main">
            ${chapterNav()}
            ${chapterHead()}
            ${chapterBody()}
            ${recent()}
          </div>
        </div>`;
    },

    mount(root) {
      const collect = VS.$("#collectText", root);
      if (collect) {
        collect.addEventListener("input", () => {
          st.collect.text = collect.value;
          st.collect.picked = new Set();
          st.collect.done = "";
          saveTextDraft();
          const box = VS.$("#collectPick");
          if (box) box.innerHTML = String(VS.importText.collectPick());
        });
        // A pasted passage is the thing to work on now: fold the source box
        // away so the words to tap are not pushed below a copy of themselves.
        collect.addEventListener("paste", () => {
          setTimeout(() => {
            const source = collect.closest(".text-source");
            if (source) source.open = false;
          }, 0);
        });
      }
      // The source field is re-created with the picks box, so listen at the
      // root (delegation survives the box being redrawn under it). mount()
      // runs on every render, so bind once per root.
      if (!root._importSourceBound) {
        root._importSourceBound = true;
        root.addEventListener("input", (e) => {
          if (!e.target || e.target.id !== "collectSource") return;
          st.collect.source = e.target.value;
          saveTextDraft();
        });
      }
      // "Join words next to each other into one phrase": the learner's choice, never a guess.
      root.addEventListener("change", (e) => {
        if (!e.target.matches || !e.target.matches("[data-collect-join]")) return;
        st.collect.join = e.target.checked;
        saveTextDraft();
        const box = VS.$("#collectPick");
        if (box) box.innerHTML = String(VS.importText.collectPick());
        VS.importText.definitionPicked();
      });
      // Esc leaves a secondary chapter and puts the page back on writing.
      // It works wherever focus is, unless a sheet or dialog owns the key.
      root.addEventListener("keydown", (e) => {
        if (e.key !== "Escape" || st.tab === "type") return;
        if (e.target.closest && e.target.closest("dialog[open], .sheet")) return;
        e.preventDefault();
        tabLocked = true; userChoseTab = true;
        st.tab = "type";
        VS.app.render();
        if (!matchMedia("(hover: hover)").matches) {
          const write = VS.$('[data-action="add-chapter"][data-value="type"]');
          if (write) write.focus();
        }
      });
      VS.$$("[data-form-field]", root).forEach((el) => {
        el.addEventListener("input", () => {
          st.form[el.dataset.formField] = el.value;
          saveTypeDraft();
          if (el.dataset.formField === "word") VS.spelling.cancel();
        });
      });
      const addMore = VS.$(".write-more", root);
      if (addMore) addMore.addEventListener("toggle", () => {
        st.openDetails = !!addMore.open;
        saveTypeDraft();
      });
      // With AI: words typed, answer pasted, cards edited — all kept in st.ai.
      // Step 1 → the step-2 buttons wake up together (once, with a pulse).
      const askBtns = VS.$$(".ai-ask .ai-provider", root);
      const wake = () => {
        const ready = VS.importAi.aiReady();
        const why = !VS.profileSet() ? "Choose your level and Arabic first"
          : st.ai.mode === "topic" ? "Type a topic first."
          : st.ai.mode === "arabic" ? "Type the Arabic words first." : "Type your words first.";
        askBtns.forEach((btn) => {
          if (!btn.dataset.tip) btn.dataset.tip = btn.title;
          /* Ask-here also waits for a key: disabled, with the reason on
             its own subline and in the hint below — never a live door
             to a Settings redirect in the middle of the flow. */
          const noKey = btn.dataset.to === "here" && !VS.aiConfigured();
          btn.disabled = !ready || noKey;
          btn.title = !ready ? why : noKey ? VS.t("Add your key in Settings") : btn.dataset.tip;
        });
        /* The reason is also written on the page, where the eye lands:
           a disabled button's title alone never reaches most learners. */
        const hint = VS.$("[data-ai-hint]", root);
        if (hint) {
          hint.hidden = ready;
          const txt = hint.querySelector("[data-ai-hint-text]");
          if (txt && !ready) txt.textContent = VS.t(why);
        }
        /* Step 1's own gate, same voice: Next waits for a usable start,
           with the reason written where the eye lands. */
        const nextBtn = VS.$('[data-action="ai-next"][data-next="2"]', root);
        if (nextBtn) nextBtn.disabled = !ready;
        const nextHint = VS.$("[data-ai-next-hint]", root);
        if (nextHint) {
          nextHint.hidden = ready;
          const ntxt = nextHint.querySelector("[data-ai-next-hint-text]");
          if (ntxt && !ready) ntxt.textContent = VS.t(why);
        }
      };
      const words = VS.$("[data-ai-words]", root);
      if (words) words.addEventListener("input", () => { st.ai.words = words.value; saveAiDraft(); wake(); });
      VS.$$("[data-ai-in]", root).forEach((el) => {
        const keep = () => { const k = el.dataset.aiIn; st.ai[k] = k === "count" ? Number(el.value) : el.value; saveAiDraft(); wake(); };
        el.addEventListener("input", keep);
        el.addEventListener("change", keep);
      });
      const aiBox = VS.$("[data-ai-add]", root);
      const review = VS.$("#aiReview", root);
      const readAnswer = () => {
        st.ai.answer = aiBox.value;
        const typed = VS.importAi.aiWords();
        let rows = VS.parseAiWords(aiBox.value);
        // One typed word and an answer without a "word:" line: it's that word.
        if (st.ai.mode === "words" && rows.length === 1 && !rows[0].word && typed.length === 1) rows[0].word = typed[0];
        rows = rows.filter((r) => r.word && !VS.isArabicTyping(r.word));
        st.ai.rows = rows.map((r) => {
          const row = Object.assign({ keep: true }, r);
          if (!row.sense && row.definition) row.sense = VS.senseFrom(row.definition);
          const m = walletMatch(r.word);
          if (m) {
            row.walletId = m.id;
            if (m.context) row.context = m.context;
            if (m.source) row.source = m.source;
            // The learner already knew this meaning when they kept the word:
            // show it in the card so it is checked, not looked up again.
            if (!row.arabic && m.arabic) row.arabic = m.arabic;
          }
          return row;
        });
        if (review) review.innerHTML = String(VS.importAi.aiReview());
        const infos = st.ai.rows.map((r, i) => VS.importAi.aiRowInfo(r, st.ai.rows, i));
        const fine = st.ai.rows.filter((r, i) => !VS.importAi.aiRowBlocked(infos[i], r));
        const skipped = st.ai.rows.length - fine.length;
        VS.aiFillStatus(aiBox.closest(".ai-fill"), fine.map((r) => r.word), !!aiBox.value.trim());
        const status = aiBox.closest(".ai-fill").querySelector(".ai-fill-status");
        if (status && st.ai.rows.length) {
          status.hidden = false;
          status.classList.toggle("is-ok", fine.length > 0);
          const kinds = infos.map((i) => i.kind);
          const missingAr = kinds.some((k) => k === "needar" || k === "bad");
          const allThere = kinds.every((k) => k === "dup" || k === "repeat");
          status.innerHTML = fine.length
            ? String(html`${icon("check", "icon-sm")}<span>${VS.raw(VS.msg("{ready}{skipped} — check {them} in the next step.", {
                ready: "<b>" + VS.escape(VS.uiCount(fine.length, "word") + " ready") + "</b>",
                skipped: skipped ? VS.msg(" — {n} skipped", { n: skipped }) : "",
                them: VS.t(fine.length === 1 ? "it" : "them"),
              }))}</span>`)
            : allThere
              ? String(html`${icon("book", "icon-sm")}<span>${VS.msg("Nothing new here — {these} already in your library.", { these: VS.t(st.ai.rows.length === 1 ? "this word is" : "these words are") })}</span>`)
              : missingAr
                ? String(html`${icon("info", "icon-sm")}<span>${VS.t("Nothing can be added yet — give each second meaning its own Arabic.")}</span>`)
                : String(html`${icon("info", "icon-sm")}<span>${VS.t("Nothing can be added yet — the reasons are on the next step.")}</span>`);
        }
        saveAiDraft();
      };
      if (aiBox) {
        aiBox.addEventListener("input", readAnswer);
        // A paste is one deliberate act: read it, and when it holds words,
        // open the review without making the learner find the Next button.
        // Typing never moves the page on its own.
        aiBox.addEventListener("paste", () => {
          setTimeout(() => {
            readAnswer();
            if (st.ai.rows.length && st.ai.step === 3) {
              VS.importAi.showStep(4, { note: VS.importAi.aiStepNote(), focus: "review" });
            }
          }, 0);
        });
      }
      if (review) {
        review.addEventListener("input", (e) => {
          const i = e.target.dataset.aiRow;
          if (i != null) {
            st.ai.rows[Number(i)][e.target.dataset.aiK] = e.target.value;
            // An override was given for the Arabic meaning as it stood: any field edit
            // clears it, so it can never silently carry to a different Arabic meaning.
            delete st.ai.rows[Number(i)].probableOk;
            VS.importAi.refreshAiReview();
          }
          if (e.target.matches("[data-ai-tags]")) st.ai.tags = e.target.value;
          saveAiDraft();
        });
        review.addEventListener("change", (e) => {
          const i = e.target.dataset.aiKeep;
          if (i == null) return;
          const row = st.ai.rows[Number(i)];
          row.keep = e.target.checked;
          // A probable row's checkbox is its explicit override, not just
          // "keep": without this flag aiRowBlocked keeps it out of Add.
          const info = VS.importAi.aiRowInfo(row, st.ai.rows, Number(i));
          if (info.kind === "probable" || info.kind === "repeat-probable") row.probableOk = e.target.checked;
          saveAiDraft();
          VS.importAi.refreshAiReview();
        });
      }
      // Landed here by a wallet "Make with AI" handoff: the Ask step is
      // already open, so focus its heading like Next does — once.
      if (aiAskLanding) {
        aiAskLanding = false;
        const askTitle = VS.$("#aiStepTitle2", root);
        if (askTitle && st.ai.step === 2) askTitle.focus();
      }
      VS.ui.watchMark(VS.$("#addWord", root));
      VS.ui.watchKeyboard(VS.$("#addWord", root), { lookup: true });
      VS.ui.watchDuplicate(VS.$("#addWord", root), VS.$("#addWord", root) && VS.$("#addWord", root).closest(".add-line"));
      const form = VS.$("[data-form='one-word']", root);
      if (form) form.addEventListener("submit", (e) => { e.preventDefault(); VS.views.import.actions["form-add"](); });
      const first = VS.$("#addWord", root);
      if (first && matchMedia("(hover: hover)").matches) first.focus({ preventScroll: true });
    },

    actions: {
      async "add-ai-copy"(el) {
        if (!VS.importAi.aiReady()) { VS.importAi.aiWhy(); return; }
        if (st.ai.mode === "words" && VS.importAi.aiWords().some((w) => VS.isArabicTyping(w))) { VS.toast("Type the English words — the AI adds the Arabic."); return; }
        st.ai.via = "Copy prompt";
        saveAiDraft();
        const ok = await VS.copyWithFeedback(VS.importAi.aiPromptNow(), el, "Your prompt");
        if (ok) { st.ai.via = "Prompt copied"; VS.importAi.showStep(3, { note: "Prompt copied", focus: "paste" }); }
      },
      /* A new chat with the prompt already typed (both read ?q=). The prompt is
         copied too, so a long one — or Gemini — still works with one paste. */
      "ai-open"(el) {
        if (!VS.importAi.aiReady()) { VS.importAi.aiWhy(); return; }
        if (st.ai.mode === "words" && VS.importAi.aiWords().some((w) => VS.isArabicTyping(w))) { VS.toast("Arabic? Use “From Arabic”."); return; }
        if (el.dataset.to === "here") {
          if (VS.aiRunning()) { VS.aiAbortHere(); return; }
          st.ai.via = "In VOLISH";
          saveAiDraft();
          /* Step 3 first, so the answer streams into its paste box in
             view; the done callback walks on to the review like a paste.
             While it runs the flow wears the thinking state: the runner's
             "Asking…" lands in step 3's status line (passed in — the
             step-2 button sits in no status panel), the bar above the
             box moves, Check waits, and Stop stays on screen. */
          const configured = VS.aiConfigured();
          if (configured) VS.importAi.showStep(3, { note: "In VOLISH", focus: "paste" });
          const flow = VS.$("#aiFlow");
          const into = VS.$("[data-ai-add]");
          const checkBtn = VS.$('[data-action="ai-next"][data-next="4"]');
          if (configured && flow) flow.classList.add("is-asking");
          if (configured && checkBtn) checkBtn.disabled = true;
          if (configured && into) into.setAttribute("aria-busy", "true");
          VS.aiRunHere(VS.importAi.aiPromptNow(), {
            el, into: VS.$("[data-ai-add]"),
            statusEl: configured ? VS.$(".ai-paste .ai-fill-status") : null,
            onDone: () => { if (st.ai.rows.length) VS.importAi.showStep(4, { note: VS.importAi.aiStepNote(), focus: "review" }); },
          }).then(() => {
            if (flow) flow.classList.remove("is-asking");
            if (checkBtn) checkBtn.disabled = false;
            if (into) into.removeAttribute("aria-busy");
          });
          return;
        }
        st.ai.via = el.dataset.to === "claude" ? "Claude" : "ChatGPT";
        saveAiDraft();
        VS.aiOpen(el.dataset.to, VS.importAi.aiPromptNow());
        VS.importAi.showStep(3, { note: st.ai.via + " opened", focus: "paste" });
      },
      "ai-next"(el) {
        const to = Number(el.dataset.next) || 1;
        if (to === 2 && !VS.importAi.aiReady()) { VS.importAi.aiWhy(); return; }
        if (to === 4 && !st.ai.rows.length) {
          VS.toast("Paste the AI's answer first.");
          const box = VS.$("[data-ai-add]");
          if (box) box.focus();
          return;
        }
        VS.importAi.showStep(to, { note: to === 4 ? VS.importAi.aiStepNote() : "", focus: to === 4 ? "review" : "title" });
      },
      "ai-step"(el) {
        const n = Number(el.dataset.step) || 1;
        // The progress bar is always on screen, so step 4 only opens once
        // there is an answer to check (the same rule as Next on step 3).
        if (n === 4 && !st.ai.rows.length) {
          VS.toast("Paste the AI's answer first.");
          VS.importAi.showStep(3, { focus: "paste" });
          const box = VS.$("[data-ai-add]");
          if (box) box.focus();
          return;
        }
        if (el.dataset.via === "paste") st.ai.via = "Pasted directly";
        VS.importAi.showStep(n, { focus: n === 1 ? "words" : n === 3 ? "paste" : "title" });
      },
      /* Chapter switch: one open chapter at a time. */
      "add-chapter"(el) {
        const v = el.dataset.value;
        tabLocked = true; userChoseTab = true;
        if (v === "ai") {
          st.tab = st.lastAi || "ai";
          if (isAiTab(st.tab)) { aiModeAligned = true; loadAiSlotForMode(VS.importAi.AI_TAB_MODE[st.tab]); }
        } else {
          st.tab = v === "text" ? "text" : "type";
        }
        VS.app.render();
        if (st.tab === "type") {
          const input = VS.$("#addWord");
          if (input) input.focus({ preventScroll: true });
        } else if (isAiTab(st.tab)) {
          /* The chapter head stands down in With AI: land on the mode
             choice the learner is actually here to make. */
          const card = VS.$('[data-action="add-ai-mode"][aria-pressed="true"]');
          if (card) card.focus({ preventScroll: true });
        } else {
          const title = VS.$("#addModeTitle");
          if (title) title.focus({ preventScroll: true });
        }
      },
      /* With AI starts from your words, a topic or Arabic. One mode at a
         time on screen; switching stashes this mode's slot (flushed) and
         loads the other's, so neither mode's work is destroyed. */
      "add-ai-mode"(el) {
        const v = el.dataset.value;
        if (v === st.tab) return;
        const mode = VS.importAi.AI_TAB_MODE[v];
        if (!mode) return;
        tabLocked = true; userChoseTab = true; aiModeAligned = true;
        loadAiSlotForMode(mode);
        st.tab = v;
        st.lastAi = v;
        VS.app.render();
        /* The render replaced the card under the learner's hand:
           put focus back on the choice just made. */
        const card = VS.$(`[data-action="add-ai-mode"][data-value="${v}"]`);
        if (card) card.focus({ preventScroll: true });
      },
      "ai-add"() {
        const globalTags = VS.parseTags(st.ai.tags);
        const fromFolder = st.ai.fromFolder;
        const batchTag = globalTags[0] || "";
        const rows = st.ai.rows;
        const infos = rows.map((r, i) => VS.importAi.aiRowInfo(r, rows, i));
        const words = rows.filter((r, i) => r.keep && !VS.importAi.aiRowBlocked(infos[i], r)).map((r) => {
          const w = { word: r.word, tags: [...new Set(globalTags)] };
          ["arabic", "sense", "definition", "example", "type", "level", "ipa", "context", "source", "memory"]
            .forEach((k) => { if (r[k]) w[k] = String(r[k]).trim(); });
          if (r.synonyms) w.synonyms = VS.parseTags(r.synonyms).slice(0, 6);
          if (r.antonyms) w.antonyms = VS.parseTags(r.antonyms).slice(0, 4);
          if (r.goes) w.goes = VS.parseTags(r.goes).slice(0, 6);
          const mistake = VS.mistakeOf(r);
          if (mistake) w.mistake = mistake;
          return w;
        });
        if (!words.length) return;
        const r = save(words);
        // A wallet word the AI turned into its base form ("postponed" → "postpone") leaves the wallet too.
        const addedKeys = new Set(r.added.map((w) => VS.wordKey(w.word)));
        st.ai.rows.forEach((row) => { if (row.walletId && addedKeys.has(VS.wordKey(row.word))) VS.store.walletRemove(row.walletId); });
        // Arabic slips have no English headword to match yet: they leave by id
        // once their cards are added.
        if (r.added.length && (st.ai.walletIds || []).length) st.ai.walletIds.forEach((id) => VS.store.walletRemove(id));
        if (r.added.length) VS.sfx.play("pop");
        if (r.needsArabic.length) { VS.toast(VS.msg("“{word}” is already in your library — add this meaning's Arabic to keep a second word.", { word: r.needsArabic[0].word })); VS.app.render(); return; }
        else if (!r.added.length) { VS.toast("Those words and meanings are already in your library."); VS.app.render(); return; }
        // Added: every field is empty again, ready for the next words (tags kept on purpose).
        // Only this mode's draft slot goes; the other modes' work stays.
        const addedMode = st.ai.mode;
        Object.assign(st.ai, { words: "", topic: "", ar: "", answer: "", rows: [], ctx: {}, walletIds: [], fromFolder: "", step: 1, via: "" });
        clearAiSlot(addedMode);
        // The new words are the point: show them at once in the whole library.
        location.hash = "#/library?added=today";   // lands on the list, new rows highlighted
        // A batch from a wallet folder can be studied at once. The tag is
        // whatever is in the field (the folder's name, unless edited).
        if (!r.needsArabic.length && r.added.length && fromFolder && batchTag) {
          VS.toast(VS.msg("Added {words} with the tag #{tag}.", { words: VS.uiCount(r.added.length, "word"), tag: batchTag }), {
            label: "Study",
            run: () => { location.hash = "#/pick/cards?tag=" + encodeURIComponent(batchTag); },
          });
        }
      },

      "collect-tok"(el) {
        const i = Number(el.dataset.i);
        const c = st.collect;
        if (c.picked.has(i)) c.picked.delete(i); else c.picked.add(i);
        c.done = "";
        const src = VS.$("#collectSource");
        if (src) c.source = src.value;
        const box = VS.$("#collectPick");
        if (box) box.innerHTML = String(VS.importText.collectPick());
        saveTextDraft();
        VS.importText.definitionPicked();
        const again = VS.$(`[data-action="collect-tok"][data-i="${i}"]`);
        if (again) again.focus({ preventScroll: true });
      },
      "collect-save"() {
        const c = st.collect;
        const src = VS.$("#collectSource");
        if (src) c.source = src.value.trim();
        // The Arabic fetched for the picked word is silent data: it keeps a word
        // already in the library apart from a genuinely different meaning.
        const fresh = VS.importText.pickedPhrases().filter((p) => {
          const twins = VS.words.filter((w) => VS.wordKey(w.word) === VS.wordKey(p.word));
          if (!twins.length) return true;
          const pickedAr = VS.importText.pickedArabic(p.word);
          if (!VS.arKey(pickedAr)) return false;
          // Arabic + context only (no English definition to veto Tier C with):
          // tiers A–B against the twins are the same meaning already kept.
          // Tier C containment is not trusted here — يفتح vs يفتح حساب is a
          // genuinely different sense with a contained Arabic meaning.
          const cand = { word: p.word, arabic: pickedAr };
          return !twins.some((w) => {
            const tier = typeof VS.meaningTier === "function" ? VS.meaningTier(cand, w) : (VS.arKey(w.arabic) === VS.arKey(pickedAr) ? "A" : null);
            return tier === "A" || tier === "B";
          });
        });
        if (!fresh.length) { VS.toast("Those words are already in your library — or their meanings are."); return; }
        const r = save(fresh.map((p) => ({ word: p.word, arabic: VS.importText.pickedArabic(p.word), context: p.context, source: c.source, tags: [] })));
        c.picked = new Set(); c.text = ""; c.source = "";
        clearTextDraft();
        c.done = VS.msg("Added {words}, each with its sentence.", { words: VS.uiCount(r.added.length, "word") });
        VS.sfx.play("done");
        VS.app.render();
      },
      "bookmarklet-tip"(el, e) {
        // A click inside the app does nothing useful: it's meant for the bookmarks bar.
        e.preventDefault();
        VS.toast("Drag this button to your bookmarks bar.");
      },

      async "form-add"() {
        const input = VS.$("#addWord");
        // Arabic typed: find the English word first («تحدي» → challenge).
        const fromArabic = VS.isArabicTyping(st.form.word);
        if (fromArabic) {
          const en = await VS.spelling.chooseEnglish(st.form.word, input && input.closest(".add-line"));
          if (!en) return;
          st.form.word = en;
          saveTypeDraft();
          if (input) input.value = en;
        }
        if (!VS.addWordReady(st.form.word, st.form.sense, st.form.arabic, st.form.definition, st.form.type)) return;
        // A typo would be taught as the right answer: ask first (core/spelling.js).
        const word = fromArabic ? st.form.word : await VS.spelling.confirm(st.form.word, input && input.closest(".add-line"));
        if (!word) return;
        st.form.word = word;
        saveTypeDraft();
        if (!VS.addWord(st.form)) return;
        st.form = st.form.tags ? { tags: st.form.tags } : {};        // keep the tags for the next word
        st.openDetails = false;
        saveTypeDraft();   // the tags-only residue (or nothing) is the draft now
        VS.app.render();
        const first = VS.$("#addWord");
        if (first) first.focus();
      },

      "collect-clear"() { st.collect.picked = new Set(); saveTextDraft(); VS.app.render(); },
    },
  };

  // Each filled word updates "Just added" while you're on this screen.
  // Only the shelf is redrawn, so typing the next word isn't interrupted.
  VS.autofill.onFill((id, oldId) => {
    if (oldId && oldId !== id) st.recent = st.recent.map((r) => (r === oldId ? id : r));
    if (VS.app.current() !== "import") return;
    const box = VS.$("#recentBox");
    if (box) box.outerHTML = String(recent());
  });
})();
