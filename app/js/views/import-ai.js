/* views/import-ai.js — the With AI chapter for Add words: four steps
   (start · ask · paste · check) on one quiet progress bar, one open panel
   at a time, and a quiet Back link on each later step.
   Split from views/import.js in the 2026-12-09 reorganization; the session
   object (st) stays in import.js and is reached via VS._importState().
   Mount wiring and mode dispatch stay in import.js, which calls
   VS.importAi.* at render/action time. */
(function () {
  "use strict";
  const { html, icon } = VS;
  const st = VS._importState();

  function aiWords() {
    const seen = new Set();
    return st.ai.words.split(/[\n,،;]+/).map((x) => x.trim()).filter((x) => {
      const k = x.toLowerCase();
      if (!x || seen.has(k)) return false;
      seen.add(k); return true;
    }).slice(0, 30);
  }

  /* ── The words from the AI's answer: what can be added, and why not ──
     One English word lives once per Arabic meaning. A second meaning is
     welcome; the same meaning twice, or a second meaning with no Arabic to
     tell it apart, waits for a fix. */
  const aiSameWord = (word) => VS.words.filter((w) => VS.wordKey(w.word) === VS.wordKey(word));
  /* Seam gap: no Node harness loads this file today, so the decision logic
     lives in VS.meaningTier (pinned by tools/tests/test_store.js) and aiRowInfo
     stays a thin mapping from tier → kind. Exact/stem tiers block; probable
     tiers (C/D) flag the row for the learner's explicit override. */
  const aiTierOf = (r, x) => (typeof VS.meaningTier === "function"
    ? VS.meaningTier(r, x)
    : (VS.arKey(r.arabic) && VS.arKey(r.arabic) === VS.arKey(x.arabic) ? "A" : null));
  const aiMatchLabel = (m) => {
    const se = String(m.sense || "").trim();
    const ar = String(m.arabic || "").trim();
    return VS.msg("Looks like {word}{sense}{arabic}", {
      word: m.word, sense: se ? " (" + se + ")" : "", arabic: ar ? " — " + ar : "",
    });
  };
  const aiStatusText = (info) => VS.t(info.text);
  function aiRowInfo(r, rows, i) {
    if (!r.word) return { kind: "bad", text: "No word" };
    const ar = VS.arKey(r.arabic);
    const inLib = aiSameWord(r.word);
    const before = rows.slice(0, i).filter((x) => VS.wordKey(x.word) === VS.wordKey(r.word));
    if (!ar) return inLib.length || before.length
      ? { kind: "needar", text: "Needs Arabic" }
      : { kind: "ok", text: "Ready" };
    const tier = (x) => aiTierOf(r, x);
    const libHit = inLib.find((x) => tier(x) === "A" || tier(x) === "B");
    if (libHit) return { kind: "dup", text: "In your library" };
    if (before.some((x) => tier(x) === "A" || tier(x) === "B")) return { kind: "repeat", text: "Repeated" };
    const libProbable = inLib.find((x) => tier(x) === "C" || tier(x) === "D");
    if (libProbable) return { kind: "probable", text: aiMatchLabel(libProbable) };
    const beforeProbable = before.find((x) => tier(x) === "C" || tier(x) === "D");
    if (beforeProbable) return { kind: "repeat-probable", text: aiMatchLabel(beforeProbable) };
    if (inLib.length || before.length) return { kind: "another", text: "Another meaning" };
    return { kind: "ok", text: "Ready" };
  }
  const aiProbableKind = (info) => !!info && (info.kind === "probable" || info.kind === "repeat-probable");
  /* A probable row is blocked until the learner explicitly overrides it
     (r.probableOk, toggled by its checkbox): unchecked by default, never
     counted toward Add. Every other blocked kind stays blocked. */
  const aiRowBlocked = (info, r) => {
    if (aiProbableKind(info)) return !(r && r.probableOk);
    return info.kind !== "ok" && info.kind !== "another";
  };
  /** How many checked rows can really be added — duplicates and rows without
      the Arabic that tells meanings apart don't count. */
  function aiAddable() {
    const rows = st.ai.rows;
    const infos = rows.map((r, i) => aiRowInfo(r, rows, i));
    return rows.filter((r, i) => r.keep && !aiRowBlocked(infos[i], r)).length;
  }
  /** What to announce on the way into step 4: ready words, or words to fix. */
  function aiStepNote() {
    const n = aiAddable();
    return n ? VS.uiCount(n, "word") + " ready" : VS.uiCount(st.ai.rows.length, "word") + " to check";
  }
  const AI_STATUS_ICON = { ok: "check", another: "plus", needar: "translate", dup: "book", repeat: "copy", bad: "x", probable: "alert", "repeat-probable": "alert" };
  /** Type · level · IPA, with the pronunciation kept as one unit so a long
      transcription moves to its own line instead of splitting mid-symbol. */
  function aiRowMeta(r) {
    const head = [r.type, r.level].filter(Boolean).join(" · ");
    if (!r.ipa) return head;
    return html`${head}${head ? " · " : ""}<span class="ai-row-ipa">${r.ipa}</span>`;
  }

  /* ── Wizard draft (decision 13): one slot per starting mode ───────
     Pure shape checks only: whether a restored row is still addable is
     re-decided live by aiRowInfo at render, so a duplicate word simply
     shows blocked. Slots mirror st.ai's serializable subset; the save
     wiring lives in import.js (VS._saveAiDraft). */
  const AI_DRAFT_MODES = ["words", "topic", "arabic"];
  const isPlainObj = (v) => !!v && typeof v === "object" && !Array.isArray(v);
  const clampInt = (v, min, max, def) => {
    const n = Math.round(Number(v));
    return isFinite(n) ? Math.min(max, Math.max(min, n)) : def;
  };
  const strSlice = (v, max) => {
    if (v == null || typeof v === "boolean" || (typeof v === "object" && !Array.isArray(v))) return "";
    return (Array.isArray(v) ? v.join(", ") : String(v)).slice(0, max);
  };
  const AI_ROW_FIELDS = ["word", "sense", "type", "level", "ipa", "definition", "example", "arabic",
                         "context", "source", "memory", "synonyms", "antonyms", "goes",
                         "mistakeWrong", "mistakeRight", "mistakeWhy", "walletId"];
  function validateAiRow(r) {
    if (!isPlainObj(r)) return null;
    const out = { keep: r.keep === true };
    AI_ROW_FIELDS.forEach((k) => {
      const s = strSlice(r[k], k === "word" ? 120 : k === "walletId" ? 300 : 1000);
      if (s || k === "word") out[k] = s;
    });
    return out;
  }
  function validateAiSlot(raw) {
    if (!isPlainObj(raw)) return null;
    const rows = (Array.isArray(raw.rows) ? raw.rows.slice(0, 60) : [])
      .map(validateAiRow).filter(Boolean);
    const ctx = {};
    if (isPlainObj(raw.ctx)) {
      Object.entries(raw.ctx).slice(0, 60).forEach(([key, val]) => {
        const k = strSlice(key, 120);
        if (!k || !isPlainObj(val)) return;
        ctx[k] = { id: strSlice(val.id, 300), context: strSlice(val.context, 1000),
                   arabic: strSlice(val.arabic, 1000), source: strSlice(val.source, 1000) };
      });
    }
    const walletIds = [];
    (Array.isArray(raw.walletIds) ? raw.walletIds.slice(0, 60) : []).forEach((v) => {
      const s = strSlice(v, 300);
      if (s && !walletIds.includes(s)) walletIds.push(s);
    });
    return {
      words: strSlice(raw.words, 4000), topic: strSlice(raw.topic, 500), ar: strSlice(raw.ar, 4000),
      answer: strSlice(raw.answer, 60000), tags: strSlice(raw.tags, 500),
      count: clampInt(raw.count, 1, 30, 10), rows, ctx, walletIds,
      fromFolder: strSlice(raw.fromFolder, 300), step: clampInt(raw.step, 1, 4, 1), via: strSlice(raw.via, 100),
    };
  }
  const blankAiSlot = () => validateAiSlot({});
  function isBlankAiSlot(slot) {
    const s = validateAiSlot(slot);
    if (!s) return true;
    return !s.words && !s.topic && !s.ar && !s.answer && !s.rows.length && !s.tags &&
      !Object.keys(s.ctx).length && !s.walletIds.length && !s.fromFolder && !s.via;
  }
  /** { mode, slots } — the whole draft, or false when nothing usable is in it. */
  function validateAiDraft(data) {
    if (!isPlainObj(data) || !isPlainObj(data.slots)) return false;
    const slots = {};
    AI_DRAFT_MODES.forEach((m) => {
      const s = validateAiSlot(data.slots[m]);
      if (s && !isBlankAiSlot(s)) slots[m] = s;
    });
    if (!Object.keys(slots).length) return false;
    const mode = AI_DRAFT_MODES.includes(data.mode) && slots[data.mode] ? data.mode
      : AI_DRAFT_MODES.find((m) => slots[m]) || "words";
    return { mode, slots };
  }
  function aiSlotFromState() {
    return validateAiSlot({
      words: st.ai.words, topic: st.ai.topic, count: st.ai.count, ar: st.ai.ar, answer: st.ai.answer,
      rows: st.ai.rows, tags: st.ai.tags, ctx: st.ai.ctx, walletIds: st.ai.walletIds,
      fromFolder: st.ai.fromFolder, step: st.ai.step, via: st.ai.via,
    }) || blankAiSlot();
  }
  function applyAiSlot(slot, mode) {
    const s = validateAiSlot(slot) || blankAiSlot();
    const target = AI_DRAFT_MODES.includes(mode) ? mode : st.ai.mode;
    st.ai.mode = target;
    Object.assign(st.ai, {
      words: s.words, topic: s.topic, count: s.count, ar: s.ar, answer: s.answer, rows: s.rows,
      tags: s.tags, ctx: s.ctx, walletIds: s.walletIds, fromFolder: s.fromFolder, step: s.step, via: s.via,
    });
    return target;
  }

  /** Step 4: one closed row per word from the AI's answer — open, edit,
      untick, then add them all. Tags sit above the rows and are the
      learner's alone; the Add button never leaves the screen. */
  function aiReview() {
    const rows = st.ai.rows;
    if (!rows.length) return html`<p class="hint ai-review-empty">The words appear here, ready to check, once you paste the answer.</p>`;
    const infos = rows.map((r, i) => aiRowInfo(r, rows, i));
    const n = rows.filter((r, i) => r.keep && !aiRowBlocked(infos[i], r)).length;
    return html`
      <div class="ai-review-bar">
        <label class="form-field ai-tags"><span>Tags for this batch <span class="hint">— optional</span></span>
          <input dir="auto" data-ai-tags value="${st.ai.tags}" placeholder="IELTS, work" list="tagList" autocomplete="off"></label>
        ${VS.ui.tagList()}
      </div>
      <ul class="ai-rows">
        ${rows.map((r, i) => {
          const info = infos[i];
          const blocked = aiRowBlocked(info, r);
          const on = r.keep && !blocked;
          const boxDisabled = blocked && !aiProbableKind(info);
          return html`
          <li class="ai-row is-${info.kind} ${on ? "" : "is-off"}" data-ai-item="${i}" style="--i:${i}">
            <div class="ai-row-head">
              <label class="ai-row-check" title="${VS.msg("Keep “{word}”", { word: r.word })}">
                <input type="checkbox" data-ai-keep="${i}" ${on ? VS.raw("checked") : ""} ${boxDisabled ? VS.raw("disabled") : ""}>
                <span class="sr-only">${VS.msg("Keep “{word}”", { word: r.word })}</span>
              </label>
              <details class="ai-row-details">
                <summary class="ai-row-summary">
                  <span class="ai-row-title"><b lang="en">${VS.cap(r.word)}</b>
                    ${r.sense ? html`<i class="ai-row-sense">${r.sense}</i>` : ""}
                    <span class="ai-row-meta">${aiRowMeta(r)}</span></span>
                  <span class="ai-row-status is-${info.kind}" data-ai-status>${icon(AI_STATUS_ICON[info.kind] || "info", "icon-sm")}${aiStatusText(info)}</span>
                  <span class="ai-row-chev" aria-hidden="true">${icon("chevron-right", "icon-sm")}</span>
                </summary>
                <div class="ai-row-body">
                  ${r.context ? html`<p class="ai-row-context">${icon("book", "icon-sm")}<span ${VS.isArabicTyping(r.context) ? VS.raw('lang="ar" dir="rtl"') : VS.raw('dir="auto"')}>${r.context}</span></p>` : ""}
                  <div class="ai-row-fields">
                    <label class="form-field"><span>Arabic</span>
                      <input dir="rtl" lang="ar" data-ai-row="${i}" data-ai-k="arabic" value="${r.arabic || ""}" placeholder="Arabic meaning" aria-label="${VS.msg("Arabic meaning of {word}", { word: r.word })}"></label>
                    <label class="form-field"><span>Sense</span>
                      <input dir="auto" data-ai-row="${i}" data-ai-k="sense" value="${r.sense || ""}" placeholder="music" aria-label="${VS.msg("Sense label for {word}", { word: r.word })}"></label>
                    <label class="form-field is-wide"><span>Definition</span>
                      <textarea rows="2" dir="auto" data-ai-row="${i}" data-ai-k="definition" placeholder="What it means, in simple English" aria-label="${VS.msg("Definition of {word}", { word: r.word })}">${r.definition || ""}</textarea></label>
                    <label class="form-field is-wide"><span>Example</span>
                      <textarea rows="2" dir="auto" data-ai-row="${i}" data-ai-k="example" placeholder="A sentence that uses it" aria-label="${VS.msg("Example for {word}", { word: r.word })}">${r.example || ""}</textarea></label>
                    <label class="form-field"><span>Type</span>
                      <input dir="auto" data-ai-row="${i}" data-ai-k="type" value="${r.type || ""}" placeholder="Verb" aria-label="${VS.msg("Type of {word}", { word: r.word })}"></label>
                    <label class="form-field"><span>Level</span>
                      <input dir="auto" data-ai-row="${i}" data-ai-k="level" value="${r.level || ""}" placeholder="B1" aria-label="${VS.msg("CEFR level of {word}", { word: r.word })}"></label>
                    <label class="form-field"><span>IPA</span>
                      <input dir="auto" data-ai-row="${i}" data-ai-k="ipa" value="${r.ipa || ""}" placeholder="/pleɪ/" aria-label="${VS.msg("Pronunciation of {word}", { word: r.word })}"></label>
                    <p class="ai-row-divide">More of the card</p>
                    <label class="form-field"><span>Similar</span>
                      <input dir="auto" data-ai-row="${i}" data-ai-k="synonyms" value="${r.synonyms || ""}" placeholder="perform, compete" aria-label="${VS.msg("Similar words to {word}", { word: r.word })}"></label>
                    <label class="form-field"><span>Opposite</span>
                      <input dir="auto" data-ai-row="${i}" data-ai-k="antonyms" value="${r.antonyms || ""}" placeholder="stop, finish" aria-label="${VS.msg("Opposites of {word}", { word: r.word })}"></label>
                    <label class="form-field is-wide"><span>Goes with</span>
                      <input dir="auto" data-ai-row="${i}" data-ai-k="goes" value="${r.goes || ""}" placeholder="play the piano, play football" aria-label="${VS.msg("Word partners of {word}", { word: r.word })}"></label>
                    <label class="form-field is-wide"><span>Memory hook</span>
                      <textarea rows="2" dir="auto" data-ai-row="${i}" data-ai-k="memory" placeholder="A short memory hook in English" aria-label="${VS.msg("Memory hook for {word}", { word: r.word })}">${r.memory || ""}</textarea></label>
                    <fieldset class="ai-mistake">
                      <legend>Mistake to avoid <span class="hint">— leave it blank if none</span></legend>
                      <div class="ai-mistake-grid">
                        <label class="form-field"><span>Wrong</span>
                          <textarea rows="2" dir="auto" data-ai-row="${i}" data-ai-k="mistakeWrong" placeholder="What a learner may say" aria-label="${VS.msg("A mistake with {word}", { word: r.word })}">${r.mistakeWrong || ""}</textarea></label>
                        <label class="form-field"><span>Right</span>
                          <textarea rows="2" dir="auto" data-ai-row="${i}" data-ai-k="mistakeRight" placeholder="The correct sentence" aria-label="The fix for that mistake">${r.mistakeRight || ""}</textarea></label>
                        <label class="form-field is-wide"><span>Why</span>
                          <input dir="auto" data-ai-row="${i}" data-ai-k="mistakeWhy" value="${r.mistakeWhy || ""}" placeholder="One short line — the rule" aria-label="${VS.t("Why that is the rule")}"></label>
                      </div>
                    </fieldset>
                  </div>
                </div>
              </details>
            </div>
          </li>`;
        })}
      </ul>
      <div class="ai-add-bar">
        <span class="ai-add-ready"><b data-add-count>${n}</b> ${VS.isAr() ? VS.escape(VS.uiCount(n, "word").replace(/^\d+ /, "")) + " " + VS.t("ready") : (n === 1 ? "word" : "words") + " ready"}</span>
        <button class="btn btn-primary btn-lg ai-add-btn" type="button" data-action="ai-add" aria-label="Add the checked words" ${n ? "" : VS.raw("disabled")}>
          ${icon("plus", "icon-sm")}<span data-add-label>${n ? VS.msg("Add {n}", { n }) : VS.t("Add words")}</span></button>
      </div>`;
  }

  /** Redraw the rows' statuses, checkboxes and every Add button in place,
      so typing keeps focus and an open row stays open. */
  function refreshAiReview() {
    const review = VS.$("#aiReview");
    if (!review || !st.ai.rows.length) return;
    const rows = st.ai.rows;
    const infos = rows.map((r, i) => aiRowInfo(r, rows, i));
    VS.$$("[data-ai-item]", review).forEach((li) => {
      const i = Number(li.dataset.aiItem);
      const info = infos[i];
      /* Re-derived from the tier on every refresh, so editing the arabic or
         definition can clear (or raise) a probable live. The override flag
         lives on the row, not the DOM, so it survives these redraws. */
      const blocked = aiRowBlocked(info, rows[i]);
      const on = rows[i].keep && !blocked;
      li.className = "ai-row is-" + info.kind + (on ? "" : " is-off");
      const box = li.querySelector("[data-ai-keep]");
      if (box) { box.checked = on; box.disabled = blocked && !aiProbableKind(info); }
      const chip = li.querySelector("[data-ai-status]");
      if (chip) chip.innerHTML = String(html`${icon(AI_STATUS_ICON[info.kind] || "info", "icon-sm")}${aiStatusText(info)}`);
    });
    const n = rows.filter((r, i) => r.keep && !aiRowBlocked(infos[i], r)).length;
    const count = review.querySelector("[data-add-count]");
    if (count) count.textContent = String(n);
    VS.$$('[data-action="ai-add"]', review).forEach((btn) => {
      btn.disabled = !n;
      const label = btn.querySelector("[data-add-label]");
      if (label) label.textContent = n ? VS.msg("Add {n}", { n }) : VS.t("Add words");
    });
  }

  /* ── The three AI sources: your words · a topic · Arabic ──────────
     Same four stops on each — what to start from, ask, paste, check — so
     learning one teaches all three. */
  const AI_TAB_MODE = { ai: "words", "ai-topic": "topic", "ai-ar": "arabic" };
  const AI_MODES = [["ai", "Words"], ["ai-topic", "Topic"], ["ai-ar", "Arabic"]];
  const aiArabic = () => st.ai.ar.split(/[\n,،;]+/).map((x) => x.trim()).filter(Boolean).slice(0, 30);
  function aiReady() {
    const m = st.ai.mode;
    if (!VS.profileSet()) return false;        // level and Arabic come first: the AI writes for them
    return m === "topic" ? !!st.ai.topic.trim() : m === "arabic" ? aiArabic().length > 0 : aiWords().length > 0;
  }
  /** The one thing missing from step 1: say it and put the cursor there. */
  function aiWhy() {
    if (!VS.profileSet()) {
      VS.toast("Choose your level and Arabic first.");
      const chip = VS.$(".me-chip");
      if (chip) chip.focus();
      return;
    }
    const m = st.ai.mode;
    VS.toast(m === "topic" ? "Type a topic first." : m === "arabic" ? "Type the Arabic words first." : "Type your words first.");
    const field = m === "topic" ? VS.$('[data-ai-in="topic"]')
      : m === "arabic" ? VS.$('[data-ai-in="ar"]')
      : VS.$("[data-ai-words]");
    if (field) field.focus();
  }
  function aiPromptNow() {
    const m = st.ai.mode;
    if (m === "topic") return VS.aiPromptTopic(st.ai.topic.trim(), st.ai.count);
    if (m === "arabic") return VS.aiPromptArabic(aiArabic());
    const words = aiWords();
    // Words from the wallet bring the sentence they were met in and the
    // Arabic the learner already knows: the AI must use THAT meaning.
    const met = (w) => st.ai.ctx[w.toLowerCase()];
    const at = (w, k) => (met(w) && met(w)[k]) || "";
    if (words.length === 1) return VS.aiPrompt({ word: words[0], context: at(words[0], "context"), arabic: at(words[0], "arabic"), known: VS.knownSenses(words[0]) });
    return VS.aiPromptMany(words, words.map((w) => at(w, "context")), words.map((w) => at(w, "arabic")), words.map((w) => VS.knownSenses(w)));
  }
  const aiSelect = (name, values, current) => html`<select data-ai-in="${name}">${values.map((v) => html`<option value="${v}" ${String(v) === String(current) ? VS.raw("selected") : ""}>${v}</option>`)}</select>`;
  function aiStepOne() {
    const m = st.ai.mode;
    if (m === "topic") return html`
      <div class="ai-in-row">
        <label class="form-field"><span>Topic</span>
          <input dir="auto" data-ai-in="topic" value="${st.ai.topic}" placeholder="a job interview, football, travel…" autocomplete="off"></label>
        <label class="form-field ai-count"><span>How many</span>${aiSelect("count", [5, 10, 15, 20], st.ai.count)}</label>
      </div>`;
    if (m === "arabic") return html`
      <label class="form-field">
        <span>Arabic words <span class="hint">one per line</span></span>
        <textarea rows="3" dir="rtl" lang="ar" data-ai-in="ar">${st.ai.ar}</textarea></label>`;
    return html`
      <label class="form-field">
        <span>English words <span class="hint">one per line, or separated by commas</span></span>
        <textarea id="aiWords" rows="3" dir="${VS.isAr() ? "rtl" : "ltr"}" data-ai-words spellcheck="false" autocapitalize="off"
          placeholder="resilient, deadline, take off">${st.ai.words}</textarea></label>`;
  }
  const AI_ONE = {
    words: ["Which words?", "One word or several. Every common meaning comes back as its own card."],
    topic: ["Which topic?", "The AI picks the most useful words about it, at your level."],
    arabic: ["Which Arabic words?", "The AI finds the natural English for each one."],
  };
  const AI_STEP_TITLES = ["", "", "Ask the AI", "Paste its answer", "Check, then add"];
  /* The stepper's own short names — the same words the steps carry, so the
     learner can always see where they are and tap back to a finished step. */
  const AI_STEP_LABELS = ["Choose a starting point", "How to ask", "Paste its answer", "Check, then add"];
  const AI_MODE_ICONS = { ai: "text", "ai-topic": "book", "ai-ar": "translate" };
  const AI_STEP_DESCS = {
    2: "With your key it answers here without leaving VOLISH — one complete card per meaning.",
    3: "Copy the AI's reply and paste it here — no tags needed.",
    4: "Change anything, or untick a word to skip it. Then add the rest.",
  };
  const aiStepTitle = (n) => (n === 1 ? AI_ONE[st.ai.mode][0] : AI_STEP_TITLES[n]);
  const aiStepDesc = (n) => (n === 1 ? AI_ONE[st.ai.mode][1] : AI_STEP_DESCS[n]);
  function aiStepHead(n) {
    /* Step 1's description lives on its mode cards now — the head is
       just the task name, so nothing is said twice on the way in. */
    return html`
      <div class="ai-panel-head">
        <h3 class="ai-panel-title" id="aiStepTitle${n}" tabindex="-1">${VS.t(aiStepTitle(n))}</h3>
        ${n === 1 ? "" : html`<p class="ai-panel-desc">${VS.t(aiStepDesc(n))}</p>`}
      </div>`;
  }
  /** The one way back: a framed tonal button beside the primary. */
  const aiBack = (n, label) => html`
    <button class="btn btn-tonal ai-back" type="button" data-action="ai-step" data-step="${n}">${VS.t(label)}</button>`;
  function aiStepBody(n, ready) {
    if (n === 1) {
      const why = !VS.profileSet() ? "Choose your level and Arabic first"
        : st.ai.mode === "topic" ? "Type a topic first."
        : st.ai.mode === "arabic" ? "Type the Arabic words first." : "Type your words first.";
      return html`
      <div class="ai-modes" role="group" aria-label="${VS.t("What the AI starts from")}">
        ${AI_MODES.map(([v, label]) => html`
          <button type="button" class="ai-mode-card" data-action="add-ai-mode" data-value="${v}" aria-pressed="${st.tab === v}">
            ${icon(AI_MODE_ICONS[v])}
            <span class="ai-mode-card-copy"><b>${VS.t(label)}</b><small>${VS.t(AI_ONE[AI_TAB_MODE[v]][1])}</small></span>
          </button>`)}
      </div>
      ${aiStepOne()}
      <p class="ai-ask-hint" data-ai-next-hint role="status" ${ready ? VS.raw("hidden") : ""}>${icon("info", "icon-sm")}<span data-ai-next-hint-text>${VS.t(why)}</span></p>
      <div class="ai-next-row">
        <button class="btn btn-primary" type="button" data-action="ai-next" data-next="2" ${ready ? "" : VS.raw(" disabled")}>
          <span>Next: how to ask</span>${icon("arrow-right", "icon-sm")}
        </button>
      </div>`;
    }
    if (n === 2) {
      const why = !VS.profileSet() ? "Choose your level and Arabic first"
        : st.ai.mode === "topic" ? "Type a topic first."
        : st.ai.mode === "arabic" ? "Type the Arabic words first." : "Type your words first.";
      const title = ready ? "" : why;
      return html`
        ${VS.aiAsk({ openAction: "ai-open", copyAction: "add-ai-copy", disabled: !ready, title })}
        <p class="ai-ask-hint" data-ai-hint role="status" ${ready ? VS.raw("hidden") : ""}>${icon("info", "icon-sm")}<span data-ai-hint-text>${VS.t(why)}</span></p>
        <p class="ai-alt">Already have the answer?
          <button class="link-btn" type="button" data-action="ai-step" data-step="3" data-via="paste">Paste it</button></p>
        <div class="ai-next-row">${aiBack(1, "Change the words")}</div>`;
    }
    if (n === 3) return html`
      <div class="ai-paste">
        <div class="ai-thinking" aria-hidden="true"><i></i></div>
        <textarea class="ai-fill-input" rows="4" dir="${VS.isAr() ? "rtl" : "ltr"}" data-ai-add aria-label="The AI's answer"
          placeholder="word: …&#10;arabic: …&#10;definition: …">${st.ai.answer}</textarea>
        <div class="ai-paste-status">
          <p class="ai-fill-status" aria-live="polite" hidden></p>
          <button class="btn btn-tonal ai-stop" type="button" data-action="ai-open" data-to="here">${VS.t("Stop")}</button>
        </div>
      </div>
      <div class="ai-next-row">
        ${aiBack(2, "Back to the prompt")}
        <button class="btn btn-primary" type="button" data-action="ai-next" data-next="4">
          <span>Check the words</span>${icon("arrow-right", "icon-sm")}
        </button>
      </div>`;
    return html`
      <div class="ai-review" id="aiReview">${aiReview()}</div>
      <div class="ai-next-row">${aiBack(3, "Back to the answer")}</div>`;
  }
  /** Move the wizard to step n in place: no re-render, so every typed value
      survives, the open panel is the only one in the tab order, and focus
      lands on the new stop's heading (or the paste box). */
  function showStep(n, opts) {
    opts = opts || {};
    const root = VS.$("#aiFlow");
    n = Math.min(4, Math.max(1, Number(n) || 1));
    const prev = st.ai.step;
    st.ai.step = n;
    if (n !== prev && VS._saveAiDraft) VS._saveAiDraft();   // a step change is draft-worthy work
    // The install invitation must not sit over a step the learner is working
    // through; it can wait for a browse screen.
    if (n > 1) {
      const nudge = document.getElementById("installNudge");
      if (nudge) { if (nudge.open) nudge.close(); nudge.remove(); }
    }
    if (!root) return;
    root.dataset.aiStep = String(n);
    VS.$$(".ai-step-item", root).forEach((item, i) => {
      const done = i + 1 < n, current = i + 1 === n;
      item.classList.toggle("is-done", done);
      item.classList.toggle("is-current", current);
      const btn = item.querySelector("[data-action='ai-step']");
      if (btn) {
        if (current) btn.setAttribute("aria-current", "step");
        else btn.removeAttribute("aria-current");
      }
      const dot = item.querySelector(".ai-step-dot");
      if (dot) dot.innerHTML = done ? String(icon("check", "icon-sm")) : String(i + 1);
    });
    VS.$$(".ai-panel", root).forEach((panel) => {
      panel.hidden = Number(panel.id.replace("aiStepPanel", "")) !== n;
    });
    const live = VS.$("[data-ai-live]", root);
    if (live && n !== prev) {
      live.textContent = (opts.note ? VS.t(opts.note) + ". " : "") +
        VS.msg("Step {n} of {total}", { n, total: 4 }) + " — " + VS.t(aiStepTitle(n));
    }
    if (n !== prev) {
      const target = opts.focus === "paste" ? VS.$("[data-ai-add]", root)
        : opts.focus === "words" ? (VS.$("[data-ai-words]", root) || VS.$('[data-ai-in="topic"]', root) || VS.$('[data-ai-in="ar"]', root))
        : opts.focus === "review" ? (VS.$("[data-ai-tags]", root) || VS.$("#aiStepTitle" + n, root))
        : VS.$("#aiStepTitle" + n, root);
      if (target) {
        if (opts.focus === "review") {
          // The tags field is visible in the viewport but under the fixed Add
          // bar; bring the whole review bar to the top, not just the input.
          target.focus({ preventScroll: true });
          const bar = VS.$(".ai-review-bar", root);
          if (bar) bar.scrollIntoView({ block: "start" });
        } else if (opts.focus === "paste") {
          // The box is the task now: center it rather than leaving its bottom
          // under the dock (and the phone keyboard about to open).
          target.focus({ preventScroll: true });
          target.scrollIntoView({ block: "center" });
        } else target.focus();
      }
    }
  }
  function aiTab() {
    st.ai.step = Math.min(4, Math.max(1, Number(st.ai.step) || 1));
    const step = st.ai.step;
    const ready = aiReady();
    const itemState = (n) => (n < step ? "is-done" : n === step ? "is-current" : "");
    return html`
      <div class="ai-work">
        <div class="ai-profile">${VS.levelPick()}</div>

        <div class="ai-add" id="aiFlow" data-ai-step="${step}">
          <p class="sr-only" data-ai-live aria-live="polite"></p>
          <ol class="ai-steps">
            ${[1, 2, 3, 4].map((n) => html`
              <li class="ai-step-item ${itemState(n)}">
                <button class="ai-step-btn" type="button" data-action="ai-step" data-step="${n}"${n === step ? VS.raw(' aria-current="step"') : ""}>
                  <span class="ai-step-dot" aria-hidden="true">${n < step ? icon("check", "icon-sm") : n}</span>
                  <span class="ai-step-label">${VS.t(AI_STEP_LABELS[n - 1])}</span>
                </button>
              </li>`)}
          </ol>
          <div class="ai-panels">
            ${[1, 2, 3, 4].map((n) => html`
              <div class="ai-panel" id="aiStepPanel${n}" role="group" aria-labelledby="aiStepTitle${n}" ${n === step ? "" : VS.raw("hidden")}>
                ${aiStepHead(n)}
                ${aiStepBody(n, ready)}
              </div>`)}
          </div>
        </div>
      </div>`;
  }

  VS.importAi = { aiTab, aiPromptNow, aiReady, aiWhy, aiReview, refreshAiReview,
                  aiRowInfo, showStep, aiWords, aiRowBlocked, aiStepNote, AI_MODES, AI_TAB_MODE,
                  validateAiDraft, validateAiSlot, aiSlotFromState, applyAiSlot, blankAiSlot, isBlankAiSlot };
})();
