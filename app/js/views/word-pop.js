/* views/word-pop.js — the word lookup PAGE (#/lookup?word=…&raw=…&sentence=…
   &source=…&kind=…&via=tap|select), formerly the floating word pop (D-019).
   A tapped .tap-word (views/shared.js) or a selection's Translate tap
   (views/selection-pop.js) navigates here via the VS.openWordPop shim;
   VS.closeWordPop is the defensive no-op shim for old callers. The
   selection BAR stays a bar (selection-pop.js) — only its Translate tap
   navigates. This file also keeps the shared seams the bar uses:
   VS.placeAnchored / VS.insertAfterBlock (bar placement), VS.popCopy,
   VS.keepInWallet, VS.announcePop, VS.popHelpText.

   Opening the lookup IS the explicit lookup request (founder override,
   2026-12-10, amending D-019): the Arabic meaning is the primary line
   through the one helper below, with the English definition secondary
   beneath it. Everywhere else — wallet, library, all learning flows —
   the environment stays English-first, unchanged. */
(function () {
  "use strict";
  const { html, icon } = VS;

  /* The single sanctioned display of a fetched Arabic gloss on the lookup page.
     One line on purpose: tools/check.py R1 allowlists exactly this home. */
  const popHelpers = {
    popArabicLine: (sense) => sense.arabic ? html`<p class="word-pop-arabic" lang="ar" dir="rtl">${sense.arabic}</p>` : "",
    /* POS labels follow the interface language (founder decision
       2026-12-19, during the lookup polish): Arabic terms in Arabic UI —
       a beginner does not know English grammar words — English terms in
       English UI. The gloss itself stays Arabic-primary in both (the
       lookup is a sanctioned D-019 home; only this label switches).
       Keys are the normalized type values that can arrive here —
       autofill title-case types + typeOf derivations (core/autofill.js),
       lowercase pos passthrough, arbitrary dictionary strings (miss -> "").
       (Importer short forms are normalized to these full forms upstream
       in core/importer.js, so no alias keys.) Raw type text never renders. */
    popPosLabel: (type) => {
      const key = String(type || "").trim().toLowerCase().replace(/\s+/g, " ").replace(/\.$/, "");
      return (posArUI() ? POP_POS_AR : POP_POS_EN)[key] || "";
    },
    popHelpLine: (key) => html`<p class="word-pop-help" lang="ar" dir="rtl">${POP_HELP[key] || ""}</p>`,
  };
  const POP_POS_AR = { noun: "اسم", verb: "فعل", adjective: "صفة", adverb: "ظرف", pronoun: "ضمير", preposition: "حرف جر", conjunction: "أداة ربط", interjection: "أداة تعجب", exclamation: "أداة تعجب", article: "أداة تعريف", determiner: "أداة", abbreviation: "اختصار", idiom: "تعبير اصطلاحي", phrase: "عبارة", "phrasal verb": "فعل عباري" };
  const POP_POS_EN = { noun: "Noun", verb: "Verb", adjective: "Adjective", adverb: "Adverb", pronoun: "Pronoun", preposition: "Preposition", conjunction: "Conjunction", interjection: "Interjection", exclamation: "Exclamation", article: "Article", determiner: "Determiner", abbreviation: "Abbreviation", idiom: "Idiom", phrase: "Phrase", "phrasal verb": "Phrasal verb" };
  /* Arabic UI (or no language helper at all, e.g. the tapwords tests'
     stub) keeps the Arabic terms; English UI takes the English ones. */
  const posArUI = () => !VS.isAr || VS.isAr();
  const POP_HELP = Object.freeze({ autofillOff: "لا تظهر المعاني الآن. فعّلها من الإعدادات ثم اضغط الكلمة مرة أخرى.", offline: "لا يوجد اتصال بالإنترنت. سيظهر المعنى عندما يعود الاتصال.", noWord: "لا أعرف هذه الكلمة. راجع الإملاء ثم حاول مرة أخرى.", noPhrase: "لا أعرف هذه العبارة. اضغط كلمة واحدة.", noGloss: "المعنى بالعربية غير موجود بعد.", inBox: "لا يظهر المعنى داخل الخانة. اضغط السماعة لسماعه أو انسخه.", tapOneWord: "اضغط كلمة واحدة لمعرفة معناها." });

  /* Section entrance runs once per fill: the first render (skeleton)
     animates, the data arriving after it must not replay the entrance. */
  let popEntered = false;

  /* Safe-area insets, probed once at load (cached — never per placement):
     the 12px viewport edge grows by the device insets (notch/home bar). */
  const safeArea = { top: 0, right: 0, bottom: 0, left: 0 };
  if (typeof document !== "undefined" && document.body && document.createElement) {
    try {
      const probe = document.createElement("div");
      probe.style.cssText = "position:fixed;top:0;left:0;visibility:hidden;pointer-events:none;" +
        "padding-top:env(safe-area-inset-top);padding-right:env(safe-area-inset-right);" +
        "padding-bottom:env(safe-area-inset-bottom);padding-left:env(safe-area-inset-left)";
      document.body.appendChild(probe);
      const cs = typeof getComputedStyle === "function" ? getComputedStyle(probe) : null;
      if (cs) {
        safeArea.top = parseFloat(cs.paddingTop) || 0;
        safeArea.right = parseFloat(cs.paddingRight) || 0;
        safeArea.bottom = parseFloat(cs.paddingBottom) || 0;
        safeArea.left = parseFloat(cs.paddingLeft) || 0;
      }
      probe.remove();
    } catch (e) { /* env() unsupported: zero insets */ }
  }

  /* Insert after the anchor's closest BLOCK ancestor (never inside a
     <p>: a div there is invalid nesting and inherits the paragraph's
     type). Returns false when no block parent is available. The
     selection bar still presents itself this way. */
  function insertAfterBlock(anchor, nodes, host) {
    try {
      const block = anchor && anchor.closest
        ? anchor.closest("p, li, h1, h2, h3, h4, blockquote, [data-sentence]") : null;
      const refEl = block || anchor;
      const parent = refEl && refEl.parentNode;
      if (!parent || !parent.insertBefore) return false;
      if (host && host !== document.body && !(host.contains && host.contains(refEl))) return false;
      const ref = refEl.nextSibling;
      nodes.forEach((n) => parent.insertBefore(n, ref));
      return true;
    } catch (e) { return false; }
  }
  VS.insertAfterBlock = insertAfterBlock;

  /* One placement math for the selection bar: anchored beside its
     selection (never covering it; coarse pointers need 44px clear air
     for the touch handles first), flipping at the edges, clamped 12px,
     pointing --pop-x at the anchor centre. On a coarse pointer the OS
     draws its own selection toolbar above the selection, over the page
     where this bar would sit, so below wins whenever it fits and the
     above fallback lifts clear of that native bar. (The lookup is a
     page now — no placement follows it; this survives for the bar alone.) */
  function placeAnchored(el, r, mode) {
    if (!el || !r) return false;
    const w = el.offsetWidth || 340, h = el.offsetHeight || 120, gap = 10, edge = 12;
    const viewW = typeof window !== "undefined" ? window.innerWidth : 800;
    const viewH = typeof window !== "undefined" ? window.innerHeight : 600;
    const edgeL = edge + safeArea.left, edgeR = edge + safeArea.right;
    const edgeT = edge + safeArea.top, edgeB = edge + safeArea.bottom;
    const left = Math.max(edgeL, Math.min(r.left + r.width / 2 - w / 2, viewW - w - edgeR));
    const coarse = typeof matchMedia === "function" && matchMedia("(pointer: coarse)").matches;
    let below, belowExtra = 0, aboveExtra = 0;
    if (mode === "select") {
      // Above: 44px clear air for coarse handles. Below: symmetric extra
      // 24px beyond the gap toward the end handle. Coarse pointers also
      // get the native selection toolbar above the selection (drawn over
      // the page, where this bar would sit): below wins whenever it fits,
      // and the above fallback lifts a further 56px — roughly that native
      // bar's height — so ours clears it instead of hiding underneath.
      const clearance = coarse ? 44 : 0;
      belowExtra = coarse ? 24 : 0;
      aboveExtra = coarse ? 56 : 0;
      const aboveFits = r.top - gap - h - aboveExtra >= edgeT + clearance;
      const belowFits = r.bottom + gap + belowExtra + h <= viewH - edgeB;
      below = coarse
        ? belowFits || (!aboveFits && viewH - r.bottom > r.top)
        : !aboveFits && (belowFits || viewH - r.bottom > r.top);
    } else {
      below = r.bottom + gap + h <= viewH - edgeB || r.top - gap - h < edgeT;
    }
    el.style.left = left + "px";
    /* A tall card below its anchor can run past the bottom edge (short
       landscape viewports): clamp into the safe viewport so the footer
       stays reachable and the meaning scrolls internally instead. */
    const wantTop = below ? r.bottom + gap + belowExtra : r.top - gap - h - aboveExtra;
    el.style.top = Math.max(edgeT, Math.min(wantTop, viewH - edgeB - h)) + "px";
    el.classList.toggle("is-above", !below);
    const arrowX = Math.max(18, Math.min(w - 18, r.left + r.width / 2 - left)) + "px";
    if (el.style.setProperty) el.style.setProperty("--pop-x", arrowX); else el.style["--pop-x"] = arrowX;
    return below;
  }

  /* The shown sense and its paint function, kept for the footer doors
     (Add to words pins the shown sense; Make with AI sends it) and for
     picking another meaning without refetching. Reset per entry. */
  let lkMainSense = null, lkPickable = [], lkPaint = null, lkMeta = { base: "", ipa: "" };

  /** The meaning body: waiting, found, not found, or auto-fill switched off.
      Flat labelled sections (founder polish): Translation (Arabic gloss
      primary, on open, via the one helper) above Meaning (English
      definition secondary when a gloss exists, primary when none). No
      gloss means no Translation section at all. States that are not
      meanings — waiting, not found, offline, auto-fill off — render as
      one label-less message block in the same box (same start edge, no
      layout jump when the answer lands). Nothing here is carried
      into the wallet on Keep (R2). `box` is the .word-pop-meaning
      container; `state` is {word, known, sentence}. */
  async function fillMeaningInto(box, state) {
    if (!box) return;
    const word = String(state.word || "");
    const knownWord = state.known || null;
    const say = (body) => {
      box.className = "word-pop-meaning" + (popEntered ? " is-entered" : "");
      popEntered = true;
      box.innerHTML = String(body);
    };
    /* One announcement path per outcome: failures speak from the box
       itself (live on, set before render); success/loading stay silent
       here — the singleton announcer owns success, nobody owns loading. */
    const setLive = (v) => { if (box.setAttribute) box.setAttribute("aria-live", v); };
    const meaningSec = (body) => html`<section class="word-pop-sec word-pop-sec-meaning" dir="ltr"><p class="word-pop-sec-label">Meaning</p>${body}</section>`;
    const msgSec = (body) => html`<section class="word-pop-sec word-pop-sec-msg">${body}</section>`;
    /* The way forward when the dictionary gave nothing (not found, offline,
       meanings off): make the card with AI, or write it yourself — both work
       without the dictionaries, and the met sentence rides along. */
    const failDoors = (withRetry) => html`<div class="word-pop-fail-doors">
        <button class="btn word-pop-ai" type="button" data-action="lookup-ai">${icon("bolt", "icon-sm")} ${VS.t("Make with AI")}</button>
        <button class="btn btn-tonal" type="button" data-action="lookup-add-form">${icon("pen", "icon-sm")} ${VS.t("Add it yourself")}</button>
        ${withRetry ? html`<button class="btn btn-tonal word-pop-retry" type="button" data-action="lookup-retry">${VS.t("Try again")}</button>` : ""}
      </div>`;
    /* The Translation section for one sense (the sanctioned gloss line, POS-aware). */
    const translationSecFor = (src) => {
      if (!src || !src.arabic) return "";
      const pos = popHelpers.popPosLabel(src.type || src.pos);
      return html`<section class="word-pop-sec word-pop-sec-translation" dir="rtl"><p class="word-pop-sec-label" dir="ltr"><span lang="en" dir="ltr">Translation</span>${pos ? (posArUI() ? html` · <span lang="ar" dir="rtl">${pos}</span>` : html` · <span lang="en" dir="ltr">${pos}</span>`) : ""}</p>${popHelpers.popArabicLine(src)}</section>`;
    };
    let popArabicSense = null;
    if (!VS.autofill || !VS.autofill.enabled()) {
      setLive("polite");
      say(msgSec(html`<p class="word-pop-msg" lang="en" dir="ltr">Meanings are off. Turn on Auto-fill in Settings, then tap the word again.</p>${popHelpers.popHelpLine("autofillOff")}${failDoors(false)}`));
      return;
    }
    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      setLive("polite");
      say(msgSec(html`<p class="word-pop-msg" lang="en" dir="ltr">No internet now. The meaning will show when you are online.</p>${popHelpers.popHelpLine("offline")}
        <button class="btn btn-tonal word-pop-retry" type="button" data-action="lookup-retry">Try again</button>${failDoors(false)}`));
      return;
    }
    setLive("off");
    say(msgSec(html`<span class="word-pop-skel" aria-hidden="true"><i></i><i></i></span><span class="sr-only">Looking up…</span>`));
    let senses = [], meta = { base: "", ipa: "" };
    try {
      if (VS.autofill.lookup) {
        const res = await VS.autofill.lookup(word, state.sentence || undefined);
        senses = (res && res.senses) || [];
        meta = { base: (res && res.base) || "", ipa: (res && res.fields && res.fields.ipa) || "" };
      } else {
        senses = await VS.autofill.senses(word, state.sentence || undefined);
      }
    } catch (e) { senses = []; }
    if (!box.isConnected) return;
    lkMeta = meta;
    const baseHtml = meta.base && meta.base.toLowerCase() !== word.toLowerCase()
      ? html`<p class="word-pop-base"><a class="chip" lang="en" href="${VS.raw(lookupHref(meta.base))}">${VS.msg("Base form “{word}”", { word: meta.base })}</a></p>` : "";
    /* Paintable meanings, deduplicated by definition; a sense with an Arabic
       gloss but no definition (a proper noun, a rare phrase) is still a
       meaning — it shows its Translation alone instead of "not found". */
    const seenDefs = new Set();
    lkPickable = senses.filter((s) => s && s.definition && !seenDefs.has(s.definition) && seenDefs.add(s.definition));
    const glossOnly = lkPickable.length ? null : senses.find((s) => s && s.arabic) || (knownWord && knownWord.arabic ? knownWord : null);
    if (!lkPickable.length && !glossOnly) {
      setLive("polite");
      let fix = "";
      try { if (VS.spelling && VS.spelling.suggest) fix = await VS.spelling.suggest(word); } catch (e) { fix = ""; }
      if (!box.isConnected) return;
      const isPhraseLookup = String(word || "").trim().includes(" ");
      const fixHtml = fix && fix.toLowerCase() !== word.toLowerCase()
        ? html`<p class="word-pop-fix"><a class="chip" lang="en" href="${VS.raw(lookupHref(fix))}">${VS.msg("Did you mean “{word}”?", { word: fix })}</a></p>` : "";
      say(msgSec(html`<p class="word-pop-msg" lang="en" dir="ltr">${isPhraseLookup ? "I don't know this phrase. Tap one word to see its meaning." : "I don't know this word. Check the spelling and try again."}</p>${popHelpers.popHelpLine(isPhraseLookup ? "noPhrase" : "noWord")}${fixHtml}${failDoors(true)}`));
      return;
    }
    if (glossOnly) {
      lkMainSense = glossOnly;
      lkPaint = null;
      popArabicSense = (knownWord && knownWord.arabic) ? knownWord : glossOnly;
      setLive("off");
      say(html`${baseHtml}${translationSecFor(popArabicSense)}${meaningSec(html`<p class="word-pop-no-gloss">${VS.t("No English definition yet.")}</p>`)}`);
      const glossText = popArabicSense && popArabicSense.arabic;
      if (glossText) {
        announcePopHtml(
          VS.escape(`“${word}”.`) + ` Translation: <span lang="ar" dir="rtl">${VS.escape(glossText)}</span>.`,
          `“${word}”. Translation: ${glossText}`);
      }
      return;
    }
    const main = lkPickable[0];
    /* Paint one sense as the leading pair. Priority: a word already in the
       library carries its gloss; otherwise this sense's gloss — the SAME
       sense whose definition shows below, so the gloss always matches its
       part of speech (founder R1). The fuller card (2026-12-19): the main
       sense leads (gloss primary, definition secondary), then up to four
       other meanings (each with its own gloss when one was found — still
       this page, still D-019's lookup home), the main sense's example, its
       synonyms as links to their own lookups, and lazy Tatoeba examples.
       Keeping still stores the English word only (R2 unchanged). */
    const paintSenses = (picked) => {
      lkMainSense = picked;
      popArabicSense = (knownWord && knownWord.arabic) ? knownWord : picked;
      const arabicHtml = popArabicSense.arabic ? popHelpers.popArabicLine(popArabicSense) : "";
      const translationSec = translationSecFor(popArabicSense);
      const noGlossHtml = arabicHtml ? "" : html`<p class="word-pop-no-gloss">No Arabic meaning yet.</p>${popHelpers.popHelpLine("noGloss")}`;
      const altSenses = lkPickable.filter((s) => s !== picked).slice(0, 4);
      const altHtml = altSenses.length ? html`
          <div class="word-pop-alt-block">
            <p class="word-pop-alt-label">${VS.t("Other meanings")}</p>
            <ul class="word-pop-alt">
              ${altSenses.map((s) => {
                const pos = popHelpers.popPosLabel(s.type || s.pos);
                const posSpan = pos ? html`<span class="word-pop-alt-pos" lang="${posArUI() ? "ar" : "en"}" dir="${posArUI() ? "rtl" : "ltr"}">${pos}</span>` : "";
                const glossHtml = s.arabic ? popHelpers.popArabicLine(s) : "";
                return html`<li class="word-pop-alt-item">${glossHtml}${posSpan ? html`<p class="word-pop-alt-posline">${posSpan}</p>` : ""}<p class="word-pop-alt-def" lang="en" dir="ltr">${s.definition}</p><p class="word-pop-alt-use"><button class="btn word-pop-sense-pick" type="button" data-action="lookup-sense" data-index="${lkPickable.indexOf(s)}" aria-label="${VS.msg("Use this meaning: {definition}", { definition: s.definition })}">${VS.t("Use this meaning")}</button></p></li>`;
              })}
            </ul>
          </div>` : "";
      const exampleHtml = picked.example ? html`<p class="word-pop-example-row"><span class="word-pop-example" lang="en" dir="ltr">“${picked.example}”</span>${VS.ui && VS.ui.speakButton ? VS.ui.speakButton(picked.example, "Hear this example") : ""}</p>` : "";
      const synonyms = (Array.isArray(picked.synonyms) ? picked.synonyms : []).filter((s) => s && !/\s/.test(s)).slice(0, 6);
      const synHtml = synonyms.length ? html`<p class="word-pop-syn"><span class="word-pop-syn-label">${VS.t("Also")}</span>${synonyms.map((s) => html`<a class="chip" lang="en" href="${VS.raw(lookupHref(s))}">${s}</a>`)}</p>` : "";
      setLive("off");
      say(html`
        ${baseHtml}
        ${translationSec}
        ${meaningSec(html`
          <p class="word-pop-def${arabicHtml ? " is-secondary" : ""}">${picked.definition}</p>
          ${noGlossHtml}
          ${exampleHtml}
          ${altHtml}
          ${synHtml}
          <div class="word-pop-examples">
            <button class="btn word-pop-more-examples" type="button" data-action="lookup-examples">${VS.t("More examples")}</button>
            <div class="more-ex-list word-pop-ex-list"></div>
          </div>`)}`);
      /* A fetched IPA joins the head when a known word has none. */
      try {
        const page = box.closest ? box.closest(".word-pop-page") : null;
        const titleEl = page && page.querySelector ? page.querySelector(".word-pop-title") : null;
        if (titleEl && meta.ipa && VS.ui && VS.ui.ipa && !(titleEl.querySelector && titleEl.querySelector(".ipa"))) {
          if (titleEl.insertAdjacentHTML) titleEl.insertAdjacentHTML("beforeend", String(VS.ui.ipa({ ipa: meta.ipa })));
        }
      } catch (e) { /* the head IPA is a nicety, never the answer */ }
      const glossText = popArabicSense && popArabicSense.arabic;
      const plainParts = [`“${word}”`];
      if (glossText) plainParts.push("Translation: " + glossText);
      plainParts.push(picked.definition);
      announcePopHtml(
        VS.escape(`“${word}”.`) + (glossText ? ` Translation: <span lang="ar" dir="rtl">${VS.escape(glossText)}</span>.` : "") + " " + VS.escape(picked.definition),
        plainParts.join(" "));
    };
    lkPaint = paintSenses;
    paintSenses(main);
  }

  /* Copy saved text — never the live selection, which a press may already
     have collapsed. Shared by the lookup page and the selection bar:
     success swaps the button to a check and speaks "Copied" in the given
     live status; failure falls to the manual sheet. */
  async function popCopy(text, btn, statusEl, labelPhrase, announceLabel) {
    const value = String(text || "").trim();
    if (!value) return;
    const ok = await VS.copyText(value);
    if (ok) {
      if (btn) {
        btn.classList.add("is-done");
        btn.innerHTML = String(icon("check", "icon-sm"));
        clearTimeout(btn._copyT);
        btn._copyT = setTimeout(() => {
          btn.classList.remove("is-done");
          btn.innerHTML = String(icon("copy", "icon-sm"));
        }, 2200);
      }
      if (statusEl) statusEl.textContent = VS.t("Copied");
      announcePop(announceLabel || VS.msg("Copied “{phrase}”.", { phrase: labelPhrase || value }));
    } else {
      if (statusEl) statusEl.textContent = VS.t("Copy failed");
      announcePop(VS.t("Copy failed."));
      VS.copySheet(value, "Copy the text");
    }
  }

  /* The one Keep seam (lookup footer + selection bar): the wallet gets the
     English word (+ where it was met) ONLY — arabic argument always "",
     and no definition is stored from a lookup. Returns a status the
     caller renders in its own shape. */
  function keepInWallet(anchor) {
    const word = String((anchor && anchor.phrase) || "");
    const r = VS.store.walletAdd(word, (anchor && anchor.sentence) || "", (anchor && anchor.source) || "",
      (anchor && anchor.kind) || "", "");
    if (r.inLibrary) return { status: "known", result: r };
    if (!r.ok) return { status: "failed", result: r };
    return { status: r.existed ? "wallet" : "kept", entry: r.entry, result: r };
  }

  /* ── The lookup page (#/lookup?…) ──────────────────────────────────
     start() stores the query state; render() draws the headword, Listen/
     Copy and the footer choice (computed from library/wallet state at
     render, like the old pop); mount() lands focus on the headword and
     runs the one lookup fill per entry. Re-renders (app.js calls mount
     every render) never refetch: the entered flag guards the fill, and
     a re-render that wiped the meaning box refills it once. Keeping a
     word swaps the footer in place (no full re-render), exactly as the
     pop did. */
  let lk = null;
  let lkEntered = false;
  let lkExCache = null;   // Tatoeba examples for the current word, fetched on tap

  function lookupState(params) {
    const q = params && params.query ? new URLSearchParams(params.query) : null;
    const get = (key, field) => q ? (q.get(key) || "") : String((params && params[field]) || "");
    const word = get("word", "word");
    return {
      word,
      rawText: get("raw", "raw") || word,
      sentence: get("sentence", "sentence"),
      source: get("source", "source"),
      kind: get("kind", "kind"),
      via: get("via", "via") || "tap",
      /* The place the word was tapped in, recorded by openWordPop: the
         Back fallback when this load has no in-app history (cold load,
         reload, PWA resume at the lookup address). */
      from: get("from", "from"),
      known: null,
    };
  }

  function lkFillState() {
    return { word: lk.word, known: lk.known, sentence: lk.sentence };
  }

  /* A lookup link that keeps the met sentence with it, so following a
     synonym, a base form or a spelling fix never strands the learner
     without the sentence that brought them here. */
  function lookupHref(target) {
    const p = new URLSearchParams();
    p.set("word", target);
    p.set("raw", target);
    if (lk && lk.sentence) p.set("sentence", lk.sentence);
    if (lk && lk.source) p.set("source", lk.source);
    if (lk && lk.kind) p.set("kind", lk.kind);
    if (lk && lk.via === "select") p.set("via", "select");
    if (lk && lk.from) p.set("from", lk.from);
    return "#/lookup?" + p.toString();
  }

  function footMarkup(known, kept, word) {
    if (known) return html`<p class="word-pop-state">${icon("check", "icon-sm")} Already one of your words <a class="link-btn word-pop-open-known" href="#/word?id=${encodeURIComponent(known.id)}" aria-label="${VS.msg("Open “{phrase}” in your library", { phrase: word })}">Open</a></p>`;
    if (kept) return html`<p class="word-pop-state">${icon("pocket", "icon-sm")} In your pocket · <a href="#/pocket?folder=${encodeURIComponent(kept.folder)}">Open</a></p>`;
    /* The Pocket slip's two doors (views/wallet.js), plus Keep quiet beside
       them: add the shown meaning now, make a full card with AI, or file
       the word for later. */
    return html`<div class="word-pop-doors">
      <button class="btn btn-tonal word-pop-add" type="button" data-action="lookup-add">${icon("plus", "icon-sm")} ${VS.t("Add to words")}</button>
      <button class="btn word-pop-ai" type="button" data-action="lookup-ai">${icon("bolt", "icon-sm")} ${VS.t("Make with AI")}</button>
      <button class="btn word-pop-keep" type="button" data-action="lookup-keep">${icon("pocket", "icon-sm")} ${VS.t("Keep in pocket")}</button>
      <button class="btn word-pop-copy-result" type="button" data-action="lookup-copy-result" aria-label="${VS.msg("Copy the result for “{phrase}”", { phrase: word })}">${icon("copy", "icon-sm")}<span data-copy-label>${VS.t("Copy result")}</span></button>
    </div>`;
  }

  function backFromLookup() {
    /* In-app history wins (VS.backOr goes back exactly one place);
       the recorded origin is only the fallback for a load with no
       in-app history beside this lookup — a cold deep link, a reload,
       a PWA resume — where "#/" would strand the learner at Home
       instead of the page they tapped the word in. */
    const from = lk && lk.from && lk.from.startsWith("#/") && !lk.from.startsWith("#/lookup") &&
      !lk.from.startsWith("#/start") && lk.from !== location.hash ? lk.from : "#/";
    if (VS.backOr) VS.backOr(from);
    else location.hash = from;
  }

  VS.views = VS.views || {};
  VS.views.lookup = {
    /* The looked-up word is learner content: pageTitle must never run
       it through the chrome catalogue (it could equal a UI key). */
    contentTitle(params) {
      const word = lookupState(params).word;
      return word ? `“${word}”` : "";
    },

    title(params) {
      const word = lookupState(params).word;
      return word ? `“${word}”` : "Lookup";
    },

    start(params) {
      lk = lookupState(params);
      lk.known = VS.findWord ? VS.findWord(lk.word) : null;
      lkEntered = false;
      popEntered = false;
      lkMainSense = null;
      lkPickable = [];
      lkPaint = null;
      lkMeta = { base: "", ipa: "" };
    },

    render(params) {
      if (!lk) lk = lookupState(params);
      if (!lk.word.trim()) return html`<div class="page view-enter"><div class="empty system-state">
        <h1 tabindex="-1">No word to look up</h1>
        <p>Tap a word in a text to hear it and see what it means.</p>
        <div class="empty-actions">
          <a class="btn btn-primary" href="#/library">Go to library</a>
        </div>
      </div></div>`;
      const word = lk.word;
      const known = VS.findWord ? VS.findWord(word) : lk.known;
      lk.known = known;
      const id = VS.wordKey ? VS.wordKey(word) : word;
      const kept = VS.store && VS.store.wallet
        ? VS.store.wallet().find((e) => e.id === id) : null;
      const speak = VS.ui && VS.ui.speakButton ? VS.ui.speakButton(word, `Hear “${word}”`) : "";
      const contextTruncated = !!(lk.sentence && lk.sentence.length > 300);
      const contextText = contextTruncated ? lk.sentence.slice(0, 300).trimEnd() + "…" : lk.sentence;
      return html`<div class="page view-enter">
        <div class="lookup-back-row">
          <button class="lookup-back" type="button" data-action="lookup-close">${icon("arrow-left", "icon-sm")} Back</button>
        </div>
        <article class="word-pop word-pop-page">
          <div class="word-pop-head">
            <div class="word-pop-title">
              <h1 class="word-pop-word" lang="en" tabindex="-1">${word}</h1>
              ${known && known.ipa && VS.ui && VS.ui.ipa ? VS.ui.ipa(known) : ""}
            </div>
            <div class="word-pop-head-actions">
              ${speak}
              <button class="icon-btn word-pop-copy" type="button" data-action="lookup-copy" aria-label="${VS.msg("Copy “{phrase}”", { phrase: word })}">${icon("copy", "icon-sm")}</button>
              <span class="word-pop-copy-status"></span>
            </div>
          </div>
          ${contextText ? html`<div class="word-pop-context"><p class="word-pop-context-label">${VS.t("Where you met it")}</p><p class="word-pop-context-text" lang="en" dir="ltr">“${contextText}”</p>${contextTruncated ? html`<button class="btn word-pop-context-toggle" type="button" data-action="lookup-context-toggle" aria-expanded="false">${VS.t("Show more")}</button>` : ""}</div>` : ""}
          <div class="word-pop-meaning"></div>
          <div class="word-pop-foot">${footMarkup(known, kept, word)}</div>
        </article>
      </div>`;
    },

    mount(root, params) {
      if (!lk) lk = lookupState(params);
      if (!root) return;
      if (!lk.word.trim()) {
        // The empty state is a page too: land focus on its h1 like every
        // other entry (the router would otherwise leave it on #view).
        const h = root.querySelector("h1");
        if (h && h.focus) h.focus({ preventScroll: true });
        return;
      }
      lk.known = (VS.findWord && VS.findWord(lk.word)) || lk.known;
      const box = root.querySelector(".word-pop-meaning");
      if (lkEntered) {
        // A re-render rebuilt the box empty: refill once, focus untouched.
        if (box && !box.innerHTML) fillMeaningInto(box, lkFillState());
        return;
      }
      lkEntered = true;
      const h = root.querySelector(".word-pop-word");
      if (h && h.focus) h.focus({ preventScroll: true });
      if (box) fillMeaningInto(box, lkFillState());
    },

    actions: {
      "lookup-close"() { backFromLookup(); },

      async "lookup-copy"(el) {
        if (!lk) return;
        const host = el && el.closest ? el.closest(".word-pop-page") : null;
        const statusEl = host && host.querySelector ? host.querySelector(".word-pop-copy-status") : null;
        await VS.popCopy(lk.rawText, el, statusEl, lk.word, `Copied “${lk.word}”.`);
      },

      "lookup-retry"() {
        if (!lk) return;
        const box = document.querySelector(".word-pop-meaning");
        if (box) fillMeaningInto(box, lkFillState());
      },

      /* Make with AI (the Pocket slip's door, views/wallet.js): the Add →
         With AI handoff already exists — the word, its met sentence and the
         shown sense's Arabic ride into the prompt, ready to ask. No wallet
         slip is created here, so nothing is silently filed. */
      "lookup-ai"() {
        if (!lk) return;
        const sense = lkMainSense || {};
        VS.walletDraft = { ai: true, items: [{ word: lk.word, sentence: lk.sentence || "", source: lk.source || "", arabic: sense.arabic || "", id: "" }] };
        location.hash = "#/add?tab=ai";
      },

      /* Add it yourself: the one-word form, filled with the word and the
         sentence it was met in, so the learner writes the meaning by hand.
         Works with auto-fill off and offline — nothing leaves the device. */
      "lookup-add-form"() {
        if (!lk) return;
        const sense = lkMainSense || {};
        VS.walletDraft = { word: lk.word, context: lk.sentence || "", source: lk.source || "", arabic: sense.arabic || "" };
        location.hash = "#/add?tab=type";
      },

      /* Add to words now (the Pocket slip's main door): the shown sense is
         pinned — its Arabic, definition, type and example ride along — and
         auto-fill completes whatever is still missing. With auto-fill off
         nothing leaves the device, so the filled form opens instead. The
         footer swaps in place to the known-word state, like Keep does. */
      /* Pick another meaning: repaint the same fetched senses with this one
         leading (gloss and definition stay paired, POS and all), and land
         focus on the definition the learner just chose. */
      "lookup-sense"(el) {
        if (!lk || !lkPaint) return;
        const s = lkPickable[Number(el && el.dataset && el.dataset.index)];
        if (!s) return;
        lkPaint(s);
        const def = document.querySelector(".word-pop-def");
        if (def) {
          if (def.tabIndex !== -1) def.tabIndex = -1;
          if (def.focus) def.focus({ preventScroll: true });
        }
      },

      /* Copy the whole result as plain text (word, IPA, Arabic, definition,
         example) — the head Copy stays the word alone. Built from the shown
         sense, like the spoken announcement; the manual sheet is the
         fallback when the clipboard refuses. */
      async "lookup-copy-result"(el) {
        if (!lk) return;
        const sense = lkMainSense || {};
        const glossText = (lk.known && lk.known.arabic) ? lk.known.arabic : (sense.arabic || "");
        const lines = [lk.word];
        const ipa = (lk.known && lk.known.ipa) || (lkMeta && lkMeta.ipa) || "";
        if (ipa) lines.push(ipa);
        if (glossText) lines.push(glossText);
        if (sense.definition) lines.push(sense.definition);
        if (sense.example) lines.push("“" + sense.example + "”");
        const text = lines.join("\n");
        let ok = false;
        try { ok = await VS.copyText(text); } catch (e) { ok = false; }
        if (ok) {
          if (VS.aiCopied) VS.aiCopied(el);
          announcePop(VS.msg("Copied “{phrase}”.", { phrase: lk.word }));
        } else {
          announcePop(VS.t("Copy failed."));
          VS.copySheet(text, "Copy the result");
        }
      },

      /* The met sentence, whole: a long one opens truncated and expands
         in place, so nothing the learner met is silently cut off. */
      "lookup-context-toggle"(el) {
        if (!lk || !el) return;
        const host = el.closest ? el.closest(".word-pop-context") : null;
        const textEl = host && host.querySelector ? host.querySelector(".word-pop-context-text") : null;
        if (!textEl) return;
        const open = el.getAttribute && el.getAttribute("aria-expanded") === "true";
        const full = lk.sentence || "";
        textEl.textContent = "“" + (open ? full.slice(0, 300).trimEnd() + "…" : full) + "”";
        if (el.setAttribute) el.setAttribute("aria-expanded", String(!open));
        el.textContent = VS.t(open ? "Show more" : "Show less");
      },

      "lookup-add"() {
        if (!lk) return;
        const sense = lkMainSense || {};
        const fields = { word: lk.word, context: lk.sentence || "", source: lk.source || "",
          arabic: sense.arabic || "", definition: sense.definition || "", type: sense.type || "", example: sense.example || "" };
        if (!VS.autofill.enabled()) {
          VS.walletDraft = fields;
          location.hash = "#/add?tab=type";
          return;
        }
        const w = VS.addWord(fields);
        if (!w) return;   // VS.addWord has already toasted why
        if (VS.app && VS.app.bar) VS.app.bar();
        const foot = document.querySelector(".word-pop-foot");
        if (foot) foot.innerHTML = String(footMarkup(VS.findWord ? (VS.findWord(lk.word) || w) : w, null, lk.word));
        VS.toast(VS.msg("“{word}” added to your words — its meaning fills in by itself. Edit it any time.", { word: w.word }), {
          label: "Undo",
          run: () => { VS.store.deleteUserWords([w.id]); if (VS.app && VS.app.render) VS.app.render(); },
        });
        announcePop(VS.msg("“{word}” added to your words.", { word: lk.word }));
        const open = foot && foot.querySelector ? foot.querySelector("a") : null;
        if (open && open.focus) open.focus({ preventScroll: true });
      },

      /* More examples (the word page's Tatoeba pattern, views/shared.js):
         only the English word is sent, only when tapped; Arabic
         translations are left out there for the same reason (uneven
         volunteer work). Sentences rotate three at a time. */
      async "lookup-examples"(el) {
        if (!lk) return;
        const host = el && el.closest ? el.closest(".word-pop-page") : null;
        const box = host && host.querySelector ? host.querySelector(".word-pop-ex-list") : null;
        if (!box) return;
        if (typeof navigator !== "undefined" && navigator.onLine === false) {
          box.innerHTML = String(html`<p class="hint">${VS.t("More examples need the internet.")}</p>`);
          return;
        }
        const word = lk.word;
        if (!lkExCache || lkExCache.word !== word) lkExCache = { word, list: null, at: 0 };
        if (!lkExCache.list) {
          el.disabled = true;
          box.innerHTML = String(html`<p class="hint">${VS.msg("Finding sentences with “{word}”…", { word })}</p>`);
          const ctrl = typeof AbortController !== "undefined" ? new AbortController() : null;
          const timer = ctrl ? setTimeout(() => ctrl.abort(), 12000) : null;
          try {
            const res = await fetch("https://api.tatoeba.org/unstable/sentences?lang=eng&sort=relevance&limit=40&q=" + encodeURIComponent(word), ctrl ? { signal: ctrl.signal } : undefined);
            const data = res.ok ? await res.json() : {};
            const plain = { word };
            const list = (data.data || []).map((x) => String(x.text || "").trim())
              .filter((t) => { const n = t.split(/\s+/).length; return n >= 4 && n <= 18 && VS.findIn && VS.findIn(plain, t); });
            lkExCache.list = [...new Set(list)];
          } catch (e) { lkExCache.list = null; }
          if (timer) clearTimeout(timer);
          el.disabled = false;
          if (!lkExCache.list) { box.innerHTML = String(html`<p class="hint">${VS.t("The sentence library didn't answer. Try again in a moment.")}</p>`); return; }
        }
        if (!lkExCache.list.length) { box.innerHTML = String(html`<p class="hint">${VS.msg("No more sentences found for “{word}”.", { word })}</p>`); return; }
        const shown = lkExCache.list.slice(lkExCache.at, lkExCache.at + 3);
        lkExCache.at = lkExCache.at + 3 >= lkExCache.list.length ? 0 : lkExCache.at + 3;
        el.textContent = lkExCache.list.length > 3 ? VS.t("Other examples") : VS.t("More examples");
        const plain = { word };
        box.innerHTML = String(html`
          <ul class="more-ex-items">${shown.map((t) => {
            const hit = VS.findIn ? VS.findIn(plain, t, true) : null;
            const body = hit && VS.ui && VS.ui.tapWords ? html`${VS.ui.tapWords(hit.before)}<mark class="mark">${hit.answer}</mark>${VS.ui.tapWords(hit.after)}` : t;
            return html`<li><span class="more-ex-text" lang="en" dir="ltr">${body}</span>${VS.ui && VS.ui.speakButton ? VS.ui.speakButton(t, "Hear this sentence") : ""}</li>`;
          })}</ul>
          <p class="hint more-ex-credit">Sentences from <a href="https://tatoeba.org" target="_blank" rel="noopener">Tatoeba</a> (CC BY 2.0 FR).</p>`);
      },

      "lookup-keep"(el) {
        if (!lk) return;
        const keptRes = VS.keepInWallet({ phrase: lk.word, sentence: lk.sentence, source: lk.source, kind: lk.kind });
        const r = keptRes.result;
        if (keptRes.status === "known") {
          if (VS.toast) VS.toast(VS.msg("“{word}” is already one of your words.", { word: lk.word }));
          backFromLookup();
          return;
        }
        if (!r.ok) return;
        if (VS.app && VS.app.bar) VS.app.bar();
        const foot = document.querySelector(".word-pop-foot");
        if (foot) foot.innerHTML = String(html`<p class="word-pop-state is-new">${icon("check", "icon-sm")} Kept in your pocket · <a href="#/pocket?folder=${encodeURIComponent(r.entry.folder)}">Open</a></p>`);
        if (!r.existed && VS.sfx && VS.sfx.play) VS.sfx.play("pop");
        announcePop(keptRes.status === "wallet" ? "Already in your pocket." : "Kept in your pocket.");
        const open = foot && foot.querySelector(".word-pop-state a");
        if (open && open.focus) open.focus({ preventScroll: true });
      },
    },

    keys(event) {
      if (event && event.key === "Escape") backFromLookup();
    },
  };

  /* ── Navigation shims (old pop callers keep working) ───────────────
     VS.openWordPop(anchor) used to open the floating card; it now
     navigates to the lookup page, carrying the met sentence with it
     (capped at 1500 chars so the address stays safe). A graded prompt
     face (data-no-lookup) still refuses — enforced here as well as in
     selection-pop.js, so no trigger can leak through. */
  function openWordPop(anchor) {
    anchor = anchor || {};
    const phrase = String(anchor.phrase == null ? (anchor.rawText || "") : anchor.phrase).trim();
    const rawText = String(anchor.rawText == null ? phrase : anchor.rawText).trim() || phrase;
    if (!phrase && !rawText) return false;
    const srcEl = anchor.spotEl || anchor.el || null;
    if (srcEl && srcEl.closest) { try { if (srcEl.closest("[data-no-lookup]")) return false; } catch (e) { /* stub elements */ } }
    let line = null;
    if (srcEl && srcEl.closest) { try { line = srcEl.closest("[data-sentence]"); } catch (e) { /* stub elements */ } }
    const sentence = String(anchor.sentence || (line ? line.dataset.sentence : "") || "").slice(0, 1500);
    const source = String(anchor.source || (line ? line.dataset.source : "") || "");
    const kind = String(anchor.kind || (line ? line.dataset.kind : "") || "");
    const params = new URLSearchParams();
    params.set("word", phrase || rawText);
    params.set("raw", rawText);
    if (sentence) params.set("sentence", sentence);
    if (source) params.set("source", source);
    if (kind) params.set("kind", kind);
    params.set("via", anchor.mode === "select" ? "select" : "tap");
    /* Record the place tapped in, so Back after a reload/cold resume at
       this address returns there instead of Home (backFromLookup). */
    const from = String(location.hash || "");
    if (from.startsWith("#/") && !from.startsWith("#/lookup") && !from.startsWith("#/start")) params.set("from", from);
    location.hash = "#/lookup?" + params.toString();
    return true;
  }

  /* Defensive close for old callers (shared.js word page, selection
     bar): on the lookup page it goes back; anywhere else, a no-op. */
  function closeWordPop() {
    try {
      if (VS.app && VS.app.current && VS.app.current() === "lookup") backFromLookup();
    } catch (e) { /* no router here */ }
  }

  VS.placeAnchored = placeAnchored;
  VS.popCopy = popCopy;
  VS.keepInWallet = keepInWallet;
  VS.popArabicLine = popHelpers.popArabicLine;
  VS.popPosLabel = popHelpers.popPosLabel;
  VS.popHelpLine = popHelpers.popHelpLine;
  VS.openWordPop = openWordPop;
  VS.closeWordPop = closeWordPop;

  /* One polite announcer for the lookup's lifetime (never recreated per
     entry): lookup completion is announced once, here — the loading text
     lives outside any live region so nothing is announced twice. */
  let announcer = null, lastAnnounce = "";
  function announcePop(text) {
    if (!text) return;
    if (!announcer) {
      if (typeof document === "undefined" || !document.body) return;
      announcer = document.createElement("span");
      announcer.className = "sr-only";
      announcer.setAttribute("role", "status");
      announcer.setAttribute("aria-live", "polite");
      announcer.setAttribute("aria-atomic", "true");
      document.body.appendChild(announcer);
    }
    if (text === lastAnnounce) text += "\u00A0";   // repeat announcements must differ to be re-read
    lastAnnounce = text;
    announcer.textContent = text;
  }
  VS.announcePop = announcePop;
  VS.popHelpText = (key) => POP_HELP[key] || "";
  /* Rich variant for the one success announcement, so the Arabic gloss
     carries lang="ar" for screen-reader pronunciation. */
  function announcePopHtml(markup, plainText) {
    if (!announcer && !plainText) return;
    announcePop(plainText || "");
    if (announcer) announcer.innerHTML = markup;
  }
  VS.announcePopHtml = announcePopHtml;
  if (typeof document !== "undefined" && document.body) announcePop("");
})();
