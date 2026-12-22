/* views/pairs.js — two words you keep mixing up, explained once and kept.
   ------------------------------------------------------------------
   The job is small and personal: "I never know which one to use." The page
   holds the two words and the explanation that finally made them different —
   the AI's answer, read into its useful parts, with the whole reply kept.

   The comparison is content, not progress (core/store.js): it survives Reset
   progress, travels in a backup, and survives "Ask again". The same two words
   in either order are one pair, so effect / affect can never make a twin.

     #/pairs        every pair, newest first (a find field from six)
     #/pairs/new    the two words → ask an AI → paste its answer → save
     #/pairs/<id>   one comparison as a page, your other pairs beside it

   Rebuilt as pages in screen rebuild 10 (docs/design/pairs-page.md): the
   shared page head, no card around a whole page. The way in is the rail's
   Your words row, the You page, the word page's More actions
   (#/pairs/new?one=<word>) and the Practice page's Focus row.

   The AI hand-off is the app's own (VS.aiAsk / VS.aiOpen): no key, no account,
   no call from this page. The learner opens a chat, pastes the reply back here,
   and nothing is saved until Save. The prompt asks for fixed labels so the
   answer can be read into the page; an answer without them is still kept whole
   and shown as written. */
(function () {
  "use strict";
  const { html, icon } = VS;

  const st = {
    a: "",
    b: "",
    answer: "",
    originId: "",   // the saved pair this form was opened from, if any
    busy: false,
    q: "",          // the list's find field; kept while the learner moves between pairs
  };

  const clean = (v) => String(v || "").trim().replace(/\s+/g, " ");
  const words = () => [clean(st.a).slice(0, 60), clean(st.b).slice(0, 60)];
  const sameWord = (a, b) => !!a && !!b && VS.wordKey(a) === VS.wordKey(b);

  /** The one thing missing from the two words, in the learner's language. */
  function wordsIssue() {
    const [a, b] = words();
    if (!a && !b) return "Write both words first.";
    if (!a) return "Write the first word.";
    if (!b) return "Write the second word.";
    if (sameWord(a, b)) return "Those are the same word — write the two you mix up.";
    if (VS.isArabicTyping(a) || VS.isArabicTyping(b)) return "Write the two words in English.";
    return "";
  }

  const canSave = () => !wordsIssue() && st.answer.trim().length >= 12;

  /* ── The draft ───────────────────────────────────────────────────
     Leaving the page must not throw away an answer the learner just pasted.
     The draft lives in the database's kv store (core/db.js): it survives
     Back and a reload, expires after a week, and clearing it is a delete
     there too. In memory it is a cache over that store; the first load
     is async, so start() kicks draftFetch() and applies the draft when
     it lands — but only onto a form nobody has typed in yet. */
  const DRAFT_KEY = "pairDraft";
  const DRAFT_TTL = 7 * 24 * 60 * 60 * 1000;
  let draftCache;   // undefined: not fetched yet · null: none · object: the draft
  let draftWriteTimer = 0;
  let draftTouched = false;   // typed or cleared since the fetch started: their draft wins
  function draftSave() {
    draftTouched = true;
    draftCache = (!st.a && !st.b && !st.answer)
      ? null
      : { a: st.a, b: st.b, answer: st.answer, originId: st.originId, at: Date.now() };
    clearTimeout(draftWriteTimer);
    draftWriteTimer = setTimeout(() => {
      if (draftCache) VS.db.kvSet(DRAFT_KEY, draftCache);
      else VS.db.kvDel(DRAFT_KEY);
    }, 300);
  }
  function draftClear() {
    draftTouched = true;
    draftCache = null;
    clearTimeout(draftWriteTimer);
    VS.db.kvDel(DRAFT_KEY);
  }
  function draftLoad() {
    if (draftCache && draftCache.at && Date.now() - draftCache.at > DRAFT_TTL) { draftClear(); return null; }
    return draftCache || null;
  }
  /* Write the draft now, not after the debounce: leaving the page or
     closing the tab must not lose what was just typed. */
  function draftWriteNow() {
    clearTimeout(draftWriteTimer);
    if (draftCache) VS.db.kvSet(DRAFT_KEY, draftCache);
  }
  window.addEventListener("pagehide", draftWriteNow);
  /* This draft bypasses VS.draft, so a purge must reach in here: kill
     the pending write and the cache, and mark touched so a fetch still
     in flight cannot reapply the draft after Start over / a restore. */
  if (VS.sessions && VS.sessions.onPurge) {
    VS.sessions.onPurge(() => {
      clearTimeout(draftWriteTimer);
      draftCache = null;
      draftTouched = true;
    });
  }
  function draftFetch() {
    if (draftCache !== undefined) return;
    draftCache = null;   // until the fetch lands, behave as "no draft"
    VS.db.kvGet(DRAFT_KEY).then((d) => {
      if (draftTouched) return;   // typed or cancelled meanwhile: never overwrite it, never resurrect a cleared draft
      if (!d || typeof d !== "object") return;
      draftCache = {
        a: clean(d.a), b: clean(d.b),
        answer: String(d.answer || ""), originId: String(d.originId || ""),
        at: Number(d.at) || 0,
      };
      if (draftLoad() &&
          VS.app.current() === "pairs" && VS.app.params() && VS.app.params().mode === "new") {
        VS.views.pairs.start(VS.app.params());   // re-fill from the loaded draft (start() re-reads the words from the address)
        VS.app.render();
      }
    });
  }

  function parseNow() {
    const [a, b] = words();
    return VS.parsePairAnswer(st.answer, a, b);
  }

  /** The prompt is built from the two words and the learner's level, and asks
      for every field in simple English. It asks for one fixed label per line so
      the answer can be read back; the code block keeps the copy in one tap. */
  function promptNow() {
    const [a, b] = words();
    const one = a || "<first word>";
    const two = b || "<second word>";
    /* Same learner line as every other prompt (core/ai-prompt.js): the level
       caps ride inside the example lines, and every field — difference, trap
       and memory hook included — is written in simple English. */
    const profile = VS.levelProfile ? VS.levelProfile() : null;
    const exMax = profile ? profile.exMax : 14;
    return [
      (VS.aiLearnerLine ? VS.aiLearnerLine() : "I'm an Arabic speaker learning English.") +
        " I keep mixing up the words “" + one + "” and “" + two + "”. Explain the difference so I stop confusing them.",
      "",
      "The first word is “" + one + "”; the second is “" + two + "”. Write in simple English I can understand, at my level. Write every field — difference, trap and memory hook included — in simple English. Reply with exactly these nine lines, one per line, inside one markdown code block:",
      "",
      "difference: <the difference in one sentence>",
      "first_when: <when to use the first word>",
      "first_example: <one natural example sentence with the first word, " + exMax + " words or fewer>",
      "second_when: <when to use the second word>",
      "second_example: <one natural example sentence with the second word, " + exMax + " words or fewer>",
      "trap: <the mistake learners make with these two>",
      "wrong: <a short wrong sentence that mixes them up>",
      "right: <the same sentence, corrected>",
      "memory: <a short memory hook, 12 words or fewer>",
    ].join("\n");
  }

  /** The word inside its example, marked the way the app marks every word
      being learned. Falls back to the plain sentence. */
  function example(text, word) {
    if (!text) return "";
    const hit = VS.findIn({ word }, text, true);
    return hit
      ? html`${hit.before}<mark class="mark">${hit.answer}</mark>${hit.after}`
      : html`${text}`;
  }

  /** One short line for the list: cut at a word boundary, never mid-word. */
  function shorten(text, max) {
    const s = String(text || "").replace(/\s+/g, " ").trim();
    if (s.length <= max) return s;
    const cut = s.slice(0, max);
    const at = cut.lastIndexOf(" ");
    return (at > max * 0.6 ? cut.slice(0, at) : cut).replace(/[.,;:!?]$/, "") + "…";
  }

  /** The first sensible line of an answer the parser could not structure. */
  function lead(p) {
    if (p.difference) return shorten(p.difference, 180);
    const line = rawAnswer(p).split(/\r?\n/).map((x) => x.trim()).filter(Boolean)[0] || "";
    return shorten(line.replace(/^\s*[-*•]\s*/, "").replace(/^[A-Za-z ]{2,24}:\s*/, ""), 180) ||
      "Open to read the comparison.";
  }

  function rawAnswer(p) {
    return String(p.answer || "")
      .replace(/```[a-z]*\r?\n?/gi, "")
      .replace(/\*\*/g, "")
      .trim();
  }

  /** The saved comparison written back into the labelled shape the parser
      reads. Used by Edit when the pair was saved without its raw answer. */
  function pairAnswer(p) {
    if (p.answer) return p.answer;
    /* The labelled shape lives in one home (core/pair-suggestions.js
       answerFor): bundled suggestions and a saved pair without its raw
       answer are the same fields in the same nine lines. */
    return VS.pairSuggestions ? VS.pairSuggestions.answerFor(p) : "";
  }

  function structured(p) {
    return !!(p.difference || p.aWhen || p.bWhen || p.aExample || p.bExample || p.trap || p.wrong || p.right || p.memory);
  }

  const longPair = (p) => Math.max(String(p.a || "").length, String(p.b || "").length) > 9;

  /** A saved day, shown only when it adds something to the first day. */
  function dateLine(p) {
    return p.updated && p.updated !== p.added
      ? VS.msg("Saved {saved} · updated {updated}", { saved: VS.ui.dateText(p.added), updated: VS.ui.dateText(p.updated) })
      : VS.msg("Saved {date}", { date: VS.ui.dateText(p.added) });
  }

  /** One pair as a slip on the list: two words, the difference, the day.
      `data-words` is what the find field matches; a slip the find hides
      keeps its place in the list. */
  function card(p, q) {
    const keys = (VS.wordKey(p.a) + " " + VS.wordKey(p.b)).toLowerCase();
    return html`
      <li class="pairs-item" data-words="${keys}" ${q && !keys.includes(q) ? VS.raw("hidden") : ""}>
        <a class="pairs-card" href="#/pairs/${encodeURIComponent(p.id)}">
          <span class="pairs-card-words${longPair(p) ? " is-long" : ""}">
            <span class="pairs-card-side is-a"><span class="pairs-tag" aria-hidden="true">A</span><span class="pairs-card-word" lang="en">${VS.cap(p.a)}</span></span>
            <span class="sr-only"> and </span>
            <span class="pairs-vs" aria-hidden="true">vs</span>
            <span class="pairs-card-side is-b"><span class="pairs-tag" aria-hidden="true">B</span><span class="pairs-card-word" lang="en">${VS.cap(p.b)}</span></span>
          </span>
          <span class="pairs-card-diff" dir="auto">${lead(p)}</span>
          <span class="pairs-card-meta">
            <span>${dateLine(p)}</span>
            <span class="pairs-go" aria-hidden="true">${icon("arrow-right", "icon-sm")}</span>
          </span>
        </a>
      </li>`;
  }

  /** The three beats of a comparison, said once on the empty page and
      once beside the form on wide screens. */
  /** Is the form already holding this suggestion, words and ready-made
      answer alike? It is what the classic chip's pressed state means. */
  function suggestionActive(s, a, b) {
    return !!(VS.pairSuggestions && s &&
      VS.pairSuggestions.matches(s, a, b) &&
      String(st.answer || "").trim() === VS.pairSuggestions.answerFor(s));
  }

  /** One ready-made pair as a slip on the list: the same card the saved
      pairs wear, with the difference doing the explaining and a
      "Ready-made comparison" line where the saved day sits. */
  function suggestionCard(s) {
    const href = "#/pairs/new?one=" + encodeURIComponent(s.a) +
      "&two=" + encodeURIComponent(s.b) +
      "&ready=" + encodeURIComponent(VS.pairSuggestions.slugOf(s));
    return html`
      <li class="pairs-item">
        <a class="pairs-card" href="${href}">
          <span class="pairs-card-words${longPair(s) ? " is-long" : ""}">
            <span class="pairs-card-side is-a"><span class="pairs-tag" aria-hidden="true">A</span><span class="pairs-card-word" lang="en">${VS.cap(s.a)}</span></span>
            <span class="sr-only"> and </span>
            <span class="pairs-vs" aria-hidden="true">vs</span>
            <span class="pairs-card-side is-b"><span class="pairs-tag" aria-hidden="true">B</span><span class="pairs-card-word" lang="en">${VS.cap(s.b)}</span></span>
          </span>
          <span class="pairs-card-diff" dir="auto" lang="en">${s.difference}</span>
          <span class="pairs-card-meta">
            <span>${VS.t("Ready-made comparison")}</span>
            <span class="pairs-go" aria-hidden="true">${icon("arrow-right", "icon-sm")}</span>
          </span>
        </a>
      </li>`;
  }

  /** The ready-made classics the learner has not saved yet. Shown under
      the saved pairs (and under the empty state) so the page explains
      itself by example: tap one and the form opens already filled. */
  function suggestionsSection() {
    if (!VS.pairSuggestions) return "";
    const shown = VS.pairSuggestions.visible(VS.store.pairs());
    if (!shown.length) return "";
    return html`
      <section class="pairs-shelf pairs-suggestions" aria-labelledby="pairsSuggestionsTitle">
        <h2 class="pairs-suggestions-title" id="pairsSuggestionsTitle">Try a classic pair</h2>
        <ul class="pairs-list">${shown.map((s) => suggestionCard(s))}</ul>
      </section>`;
  }

  /** Step 1's classics: one native button per pair. Pressing it fills
      the two words and the ready-made answer in place (the action below);
      aria-pressed says the form already holds exactly that pair. */
  function classicChips() {
    if (!VS.pairSuggestions) return "";
    const list = VS.pairSuggestions.all();
    if (!list.length) return "";
    const [a, b] = words();
    return html`
      <div class="pairs-classic">
        <p class="pairs-label pairs-classic-label">Classic pairs</p>
        <div class="pairs-classic-row" role="group" aria-label="${VS.t("Classic pairs")}">
          ${list.map((s) => html`<button class="chip" type="button" data-action="pair-fill-suggestion" data-slug="${VS.pairSuggestions.slugOf(s)}"
            aria-pressed="${suggestionActive(s, a, b) ? "true" : "false"}"
            aria-label="${VS.msg("Fill in {pair} with a ready-made comparison", { pair: VS.cap(s.a) + " vs " + VS.cap(s.b) })}">
            <span lang="en" dir="ltr">${VS.cap(s.a)} vs ${VS.cap(s.b)}</span></button>`)}
        </div>
      </div>`;
  }

  const HOW = [
    ["Write the two words", "The two you keep confusing, like affect and effect or borrow and lend."],
    ["Ask an AI", "VOLISH writes the prompt for your level. Open a chat or copy it."],
    ["Keep the answer", "Paste the reply back. The difference stays on this device."],
  ];

  /* Step 1's body carries English example words: in Arabic they stay
     verbatim inside LTR islands within the one catalogue sentence. */
  function howBody(i) {
    if (i !== 0) return VS.t(HOW[i][1]);
    const isl = (w) => '<span class="pairs-how-word" lang="en" dir="ltr">' + w + "</span>";
    return VS.raw(VS.msg("The two you keep confusing, like {a} and {b} or {c} and {d}.", {
      a: isl("affect"), b: isl("effect"), c: isl("borrow"), d: isl("lend"),
    }));
  }

  function emptyState() {
    return html`
      <section class="pairs-empty" aria-labelledby="pairsEmptyTitle">
        <div class="pairs-empty-art" aria-hidden="true">
          <span class="pairs-empty-slip is-a"><span class="pairs-empty-tag">A</span><span class="mark">affect</span></span>
          <span class="pairs-empty-vs">vs</span>
          <span class="pairs-empty-slip is-b"><span class="pairs-empty-tag">B</span>effect</span>
        </div>
        <div class="pairs-empty-copy">
          <h2 id="pairsEmptyTitle">No pairs yet</h2>
          <ol class="pairs-how">
            ${HOW.map(([t], i) => html`<li><span class="step-n" aria-hidden="true">${i + 1}</span><span><b>${VS.t(t)}</b> <span class="pairs-how-body">${howBody(i)}</span></span></li>`)}
          </ol>
          <a class="btn btn-primary" href="#/pairs/new">${icon("plus", "icon-sm")} Compare two words</a>
        </div>
      </section>`;
  }

  /** The list, newest change first. */
  function sortedPairs() {
    return VS.store.pairs().slice().sort((x, y) => {
      const kx = x.updated || x.added, ky = y.updated || y.added;
      return kx === ky ? 0 : kx < ky ? 1 : -1;
    });
  }

  /* The find field appears once the list is long enough to look through. */
  const FIND_FROM = 6;
  const findQuery = () => VS.wordKey(st.q || "").toLowerCase();

  /** The line that answers a find with no slip: the word is not in any
      pair yet, so the next step is to compare it. */
  function noneMarkup() {
    const q = clean(st.q).slice(0, 60);
    return html`No pair has “${q}”. <a href="#/pairs/new?one=${encodeURIComponent(q)}">Compare “${q}” with another word</a>`;
  }

  function listPage() {
    const list = sortedPairs();
    const n = list.length;
    const q = n >= FIND_FROM ? findQuery() : "";
    const shown = q ? list.filter((p) => (VS.wordKey(p.a) + " " + VS.wordKey(p.b)).toLowerCase().includes(q)).length : n;
    return html`
      <div class="page pairs-page view-enter">
        <header class="page-head">
          <div class="page-head-copy">
            <h1>Words you mix up</h1>
          </div>
          ${n ? html`<div class="page-head-actions">
            <a class="btn btn-primary" href="#/pairs/new">${icon("plus", "icon-sm")} Compare two words</a>
          </div>` : ""}
        </header>
        ${n ? html`
          <section class="pairs-shelf" aria-labelledby="pairsListTitle">
            <h2 class="sr-only" id="pairsListTitle">Your pairs</h2>
            ${n >= FIND_FROM ? html`
              <label class="field pairs-find">${icon("search", "icon-sm")}<span class="sr-only">Find a pair by word</span>
                <input type="search" data-pairs-q maxlength="60" dir="ltr" lang="en" value="${st.q}" placeholder="Find a pair by word"
                  autocomplete="off" autocapitalize="none" spellcheck="false" enterkeyhint="search"/></label>` : ""}
            <ul class="pairs-list">${list.map((p) => card(p, q))}</ul>
            <p class="pairs-none" data-pairs-none role="status" ${q && !shown ? "" : VS.raw("hidden")}>${q && !shown ? noneMarkup() : ""}</p>
          </section>`
          : emptyState()}
        ${suggestionsSection()}
      </div>`;
  }

  function backLink(text) {
    return html`<a class="link-btn pairs-back" href="#/pairs">${icon("arrow-left", "icon-sm")} ${text || "Words you mix up"}</a>`;
  }

  function useSection(p, side) {
    const isA = side === "a";
    const word = isA ? p.a : p.b;
    const when = isA ? p.aWhen : p.bWhen;
    const ex = isA ? p.aExample : p.bExample;
    if (!when && !ex) return "";
    const known = VS.findWord(word);
    return html`
      <section class="pairs-use is-${side}" aria-labelledby="pairsUse${isA ? "A" : "B"}">
        <div class="pairs-use-head">
          <span class="pairs-tag" aria-hidden="true">${isA ? "A" : "B"}</span>
          <h2 id="pairsUse${isA ? "A" : "B"}">When to use <span lang="en">“${VS.cap(word)}”</span></h2>
          ${VS.ui.speakButton(word, "Hear “" + word + "”")}
        </div>
        ${when ? html`<p dir="auto">${when}</p>` : ""}
        ${ex ? html`<blockquote class="pairs-example" dir="auto">“${example(ex, word)}”</blockquote>` : ""}
        ${known ? html`<button class="link-btn pairs-in-words" type="button" data-action="pair-open-word" data-id="${known.id}">
          ${icon("book", "icon-sm")} Open “${VS.cap(word)}” in your words</button>` : ""}
      </section>`;
  }

  function shareText(p) {
    const lines = [VS.cap(p.a) + " vs " + VS.cap(p.b), ""];
    const add = (label, value) => { if (value) lines.push(label + ": " + value); };
    add("The difference", p.difference);
    add("When to use " + p.a, p.aWhen);
    add("Example", p.aExample);
    add("When to use " + p.b, p.bWhen);
    add("Example", p.bExample);
    add("The trap", p.trap);
    add("Wrong", p.wrong);
    add("Right", p.right);
    add("Remember it", p.memory);
    if (lines.length === 2 && p.answer) lines.push(rawAnswer(p));
    return lines.join("\n");
  }

  /** The other saved pairs, newest first: the way on to the next one
      without going back to the list. */
  function othersSection(p) {
    const others = sortedPairs().filter((o) => o.id !== p.id);
    if (!others.length) return "";
    const few = others.slice(0, 5);
    return html`
      <aside class="pairs-others" aria-label="Your other pairs">
        <p class="pairs-label">Your other pairs</p>
        <ul>
          ${few.map((o) => html`<li><a href="#/pairs/${encodeURIComponent(o.id)}">
            <span lang="en">${VS.cap(o.a)}</span> <span class="pairs-vs">vs</span> <span lang="en">${VS.cap(o.b)}</span>
            ${icon("chevron-right", "icon-sm")}</a></li>`)}
        </ul>
        ${others.length > few.length ? html`<a class="link-btn" href="#/pairs">See all ${VS.uiCount(others.length + 1, "pair")}</a>` : ""}
        <a class="btn btn-tonal pairs-others-new" href="#/pairs/new">${icon("plus", "icon-sm")} Compare two words</a>
      </aside>`;
  }

  function pairPage(p) {
    if (!p) {
      return html`
        <div class="page pairs-page view-enter">
          ${backLink()}
          <section class="empty">
            <h1>That pair is no longer here</h1>
            <p>It may have been removed on this device. Your other pairs are still in the list.</p>
            <a class="btn btn-primary" href="#/pairs">See all pairs</a>
          </section>
        </div>`;
    }
    const hasParts = structured(p);
    const hasUses = !!(p.aWhen || p.aExample || p.bWhen || p.bExample);
    const again = "#/pairs/new?one=" + encodeURIComponent(p.a) + "&two=" + encodeURIComponent(p.b) + "&pair=" + encodeURIComponent(p.id);
    return html`
      <div class="page pairs-page view-enter">
        ${backLink()}
        <header class="page-head pairs-one-head">
          <div class="page-head-copy">
            <h1 class="pairs-hero${longPair(p) ? " is-long" : ""}">
              <span class="pairs-hero-side is-a">
                <span class="pairs-tag" aria-hidden="true">A</span>
                <span class="pairs-hero-word" lang="en">${VS.cap(p.a)}</span>
              </span>
              <span class="sr-only"> and </span>
              <span class="pairs-vs" aria-hidden="true">vs</span>
              <span class="pairs-hero-side is-b">
                <span class="pairs-tag" aria-hidden="true">B</span>
                <span class="pairs-hero-word" lang="en">${VS.cap(p.b)}</span>
              </span>
            </h1>
            <p class="page-desc pairs-saved">${dateLine(p)}</p>
          </div>
          <div class="page-head-actions pairs-actions">
            <a class="btn btn-tonal" href="${again}">${icon("bot", "icon-sm")} Ask again with AI</a>
            <button class="btn btn-quiet" type="button" data-action="pair-copy" data-id="${p.id}">
              ${icon("copy", "icon-sm")} Copy</button>
            <a class="btn btn-quiet" href="${again}&edit=1">${icon("pen", "icon-sm")} Edit</a>
          </div>
        </header>

        <div class="pairs-one-grid">
          <article class="pairs-read" aria-label="${VS.cap(p.a) + " and " + VS.cap(p.b)}">
            ${p.difference ? html`
              <section class="pairs-difference" aria-label="The difference">
                <p class="pairs-label">The difference</p>
                <p dir="auto" ${VS.isWhollyArabic(p.difference) ? VS.raw('lang="ar"') : ""}>${p.difference}</p>
              </section>` : ""}

            ${!hasParts && p.answer ? html`
              <section class="pairs-difference" aria-label="The AI's answer">
                <p class="pairs-label">The AI's answer</p>
                <div class="pairs-prose" dir="auto">${rawAnswer(p)}</div>
              </section>` : ""}

            ${p.memory ? html`
              <p class="pairs-memory">${icon("bulb", "icon-sm")}<span dir="auto"><b>Remember it:</b> ${p.memory}</span></p>` : ""}

            ${hasUses ? html`<div class="pairs-uses">${useSection(p, "a")}${useSection(p, "b")}</div>` : ""}

            ${(p.trap || p.wrong || p.right) ? html`
              <section class="pairs-trap" aria-label="The trap">
                <p class="pairs-label">${icon("info", "icon-sm")} The trap</p>
                ${p.trap ? html`<p dir="auto" ${VS.isWhollyArabic(p.trap) ? VS.raw('lang="ar"') : ""}>${p.trap}</p>` : ""}
                ${(p.wrong || p.right) ? html`
                  <div class="pairs-wrong-right">
                    ${p.wrong ? html`<p class="pairs-wrong" dir="auto">${icon("x", "icon-sm")}<span class="pen-wrong"><span class="sr-only">Wrong: </span>${p.wrong}</span></p>` : ""}
                    ${p.right ? html`<p class="pairs-right" dir="auto">${icon("check", "icon-sm")}<span><span class="sr-only">Right: </span>${p.right}</span></p>` : ""}
                  </div>` : ""}
              </section>` : ""}

            ${hasParts && p.answer ? html`
              <details class="pairs-answer">
                <summary>${icon("chat", "icon-sm")} The answer as you pasted it <span class="pairs-chev" aria-hidden="true">${icon("chevron-down", "icon-sm")}</span></summary>
                <div class="pairs-prose" dir="auto">${rawAnswer(p)}</div>
              </details>` : ""}

            <footer class="pairs-foot">
              <p class="hint">On this device. It travels in your backup.</p>
              <button class="btn btn-danger-quiet" type="button" data-action="pair-remove" data-id="${p.id}">
                ${icon("trash", "icon-sm")} Remove pair</button>
            </footer>
          </article>
          ${othersSection(p)}
        </div>
      </div>`;
  }

  function stepHead(n, title, desc, id) {
    return html`
      <span class="step-n" aria-hidden="true">${n}</span>
      <div class="pairs-step-head">
        <h2 id="${id}">${VS.t(title)}</h2>
        <p>${VS.t(desc)}</p>
      </div>`;
  }

  /** The saved pair these two words would update, if there is one. */
  function editingPair() {
    const [a, b] = words();
    if (!a || !b || sameWord(a, b)) return null;
    return VS.store.pairFind(a, b);
  }

  /** The saved pair this form was opened from ("Ask again"), even after one
      word is changed. It is what makes the "this becomes a new pair" note
      possible before the learner presses Save. */
  function originPair() {
    return st.originId ? VS.store.pair(st.originId) : null;
  }

  function saveLabel() {
    if (editingPair()) return "Update pair";
    if (originPair()) return "Save as new pair";
    return "Save pair";
  }

  /** The note under the two words is only shown when it adds something:
      updating a saved pair, or deliberately branching to a new one. */
  function showNote() {
    return !!(editingPair() || (originPair() && !wordsIssue()));
  }

  /** What the note under the two words says right now. It changes as the
      learner types, because "this pair is already saved" is only true for
      the two words in the boxes. */
  function noteText() {
    const editing = editingPair();
    if (editing) return VS.t("This pair is already saved. Saving updates it and keeps its first day.");
    const origin = originPair();
    if (origin) return VS.msg("These are new words. Saving adds a pair; “{pair}” stays as it is.", { pair: VS.cap(origin.a) + " / " + VS.cap(origin.b) });
    return VS.t("The pair stays on this device — nothing is sent from here.");
  }

  /** Beside the form on wide screens: what the saved page will hold, so
      a first-time learner knows what the AI's answer turns into. */
  function keepAside() {
    const parts = ["The difference in one sentence", "When to use each word", "An example for each word",
      "The trap, with a wrong and a right sentence", "A short memory hook"];
    return html`
      <aside class="pairs-keep" aria-label="What you keep">
        <p class="pairs-label">What you keep</p>
        <ul>${parts.map((t) => html`<li>${icon("check", "icon-sm")}<span>${VS.t(t)}</span></li>`)}</ul>
        <p class="hint">${icon("lock", "icon-sm")} Saved on this device and in your backup. Nothing is sent from this page.</p>
      </aside>`;
  }

  function newPage() {
    const issue = wordsIssue();
    return html`
      <div class="page pairs-page view-enter">
        ${backLink()}
        <header class="page-head">
          <div class="page-head-copy">
            <h1>Compare two words</h1>
          </div>
        </header>

        <div class="pairs-new-grid">
        <form class="pairs-form" data-form="pairs-new" novalidate>
          <section class="pairs-step" aria-labelledby="pairsStep1">
            ${stepHead(1, "The two words", "Write both in English.", "pairsStep1")}
            <div class="pairs-step-body">
            <div class="pairs-words">
              <label class="pairs-word-field is-a">
                <span class="pairs-word-label"><span class="pairs-tag" aria-hidden="true">A</span> First word</span>
                <input name="a" data-pair-word="a" value="${st.a}" maxlength="60" dir="ltr" lang="en"
                  autocomplete="off" autocapitalize="none" spellcheck="false" enterkeyhint="next"
                  aria-describedby="pairsWordsError pairsWordsHint" placeholder="e.g. affect">
              </label>
              <button class="icon-btn pairs-swap" type="button" data-action="pair-swap"
                aria-label="Swap the two words" title="Swap">${icon("swap")}</button>
              <label class="pairs-word-field is-b">
                <span class="pairs-word-label"><span class="pairs-tag" aria-hidden="true">B</span> Second word</span>
                <input name="b" data-pair-word="b" value="${st.b}" maxlength="60" dir="ltr" lang="en"
                  autocomplete="off" autocapitalize="none" spellcheck="false" enterkeyhint="next"
                  aria-describedby="pairsWordsError pairsWordsHint" placeholder="e.g. effect">
              </label>
            </div>
            <p class="pairs-error" id="pairsWordsError" data-pair-error="words" role="alert" hidden></p>
            <p class="pairs-note pairs-words-hint" id="pairsWordsHint" data-pair-words-hint ${issue ? "" : "hidden"}>${VS.t(issue || "")}</p>
            <p class="pairs-note" data-pair-note ${showNote() ? "" : "hidden"}>${icon("info", "icon-sm")} <span data-pair-note-text>${noteText()}</span></p>
            ${classicChips()}
            </div>
          </section>

          <section class="pairs-step" aria-labelledby="pairsStep2">
            ${stepHead(2, "Ask an AI", "With your key it answers here — or open a chat with the prompt already written, or copy it for Gemini or any chat.", "pairsStep2")}
            <div class="pairs-step-body pairs-ai">
              ${VS.levelPick()}
              ${VS.aiAsk({ openAction: "pair-open", copyAction: "pair-copy-prompt", disabled: !!issue })}
              <details class="pairs-prompt">
                <summary>${icon("text", "icon-sm")} See the prompt <span class="pairs-chev" aria-hidden="true">${icon("chevron-down", "icon-sm")}</span></summary>
                <pre class="pairs-prompt-text" data-pair-prompt>${VS.profileSet() ? promptNow() : "Choose your level and Arabic first — the prompt is written for them."}</pre>
              </details>
            </div>
          </section>

          <section class="pairs-step" aria-labelledby="pairsStep3">
            ${stepHead(3, "Paste its answer", "Paste the whole reply. The labels are read for you, and nothing is saved yet.", "pairsStep3")}
            <div class="pairs-step-body">
            <textarea class="pairs-paste" name="answer" data-pair-answer rows="8" dir="auto" spellcheck="false"
              maxlength="16000" aria-label="The AI's answer" aria-describedby="pairsAnswerError"
              placeholder="Paste the AI's answer here — labels and all.">${st.answer}</textarea>
            <p class="pairs-error" id="pairsAnswerError" data-pair-error="answer" role="alert" hidden></p>
            <div class="pairs-receipt" data-pair-receipt role="status" aria-live="polite">
              ${st.answer.trim() ? receiptMarkup() : html`<p class="hint">${icon("lock", "icon-sm")} The answer is kept on this device — nothing leaves it.</p>`}
            </div>
            <p class="pairs-error" id="pairsSaveError" data-pair-error="save" role="alert" hidden></p>
            <div class="pairs-save-row">
              <button class="btn btn-primary pairs-save" type="submit" data-pair-save
                aria-describedby="pairsSaveHint" ${canSave() ? "" : VS.raw("disabled")}>
                ${icon("check", "icon-sm")} <span data-pair-save-label>${VS.t(saveLabel())}</span></button>
              <a class="btn btn-quiet" href="#/pairs" data-pair-cancel>Cancel</a>
              <p class="hint pairs-save-hint" id="pairsSaveHint" data-pair-save-hint>${saveHint()}</p>
            </div>
            </div>
          </section>
        </form>
        ${keepAside()}
        </div>
      </div>`;
  }

  function saveHint() {
    const issue = wordsIssue();
    const editing = editingPair();
    if (issue) return "";
    if (st.answer.trim().length < 12) return VS.t(editing ? "Paste the new answer to update this pair." : "Paste the AI's answer first.");
    if (!editing && VS.store.pairs().length >= VS.store.pairLimit) return VS.t("The list is full — remove a pair to make room.");
    if (!editing && originPair()) return VS.t("Saving adds a new pair — the old one stays as it is.");
    if (!editing) return VS.t("Saving the same two words again updates their pair.");
    const parsed = parseNow();
    return VS.t(parsed.found && parsed.found.length
      ? "Saving updates the parts this answer names; the rest stay."
      : "Saving replaces the comparison — the first day stays.");
  }

  function receiptMarkup() {
    const answer = st.answer.trim();
    if (!answer) return html`<p class="hint">${icon("lock", "icon-sm")} The answer is kept on this device — nothing leaves it.</p>`;
    const parsed = parseNow();
    const found = parsed.found || [];
    if (!found.length) {
      return html`<p class="pairs-receipt-line">${icon("info", "icon-sm")}
        <span>No labelled sections found — the full answer is saved as written, and shown on the pair.</span></p>`;
    }
    // This line reports what the parser recognised, not whether the AI's
    // answer is correct: keep it neutral and never use the "right" green.
    const tail = found.length === 9
      ? " This checks the shape, not whether the answer is right."
      : editingPair()
        ? " Saving updates the parts it names; the rest stay as saved."
        : " The full answer is kept as you pasted it.";
    return html`<p class="pairs-receipt-line">${icon("info", "icon-sm")}
      <span><b>${found.length === 9 ? VS.t("All nine sections") : VS.msg("{n} of 9 sections", { n: found.length })} ${VS.t("recognized")}</b>.${VS.t(tail)}</span></p>`;
  }

  /* ── Small live updates ─────────────────────────────────────────
     The form is not re-rendered while typing: the caret, the scroll and the
     keyboard stay where they are. Only the prompt, the ask buttons, the
     receipt, the note and the Save button are painted again. */
  let rootEl = null;

  function updatePrompt() {
    const pre = rootEl && rootEl.querySelector("[data-pair-prompt]");
    /* The preview is a copyable prompt like any other: until the level and
       dialect are chosen it shows the invitation, never a generic prompt. */
    if (pre) pre.textContent = VS.profileSet() ? promptNow() : VS.t("Choose your level and Arabic first — the prompt is written for them.");
  }

  function updateAsk() {
    const issue = wordsIssue();
    rootEl.querySelectorAll(".pairs-ai .ai-provider").forEach((b) => { b.disabled = !!issue; });
  }

  /** Keep the explanation next to the two fields: a quiet hint while one is
      still missing, the red error when both are filled but unusable. */
  function updateWordsHelp() {
    const issue = wordsIssue();
    const [a, b] = words();
    const both = !!a && !!b;
    error("words", issue && both ? issue : "");
    const hint = rootEl && rootEl.querySelector("[data-pair-words-hint]");
    if (hint) {
      const text = issue && !both ? VS.t(issue) : "";
      hint.textContent = text;
      hint.hidden = !text;
    }
  }

  /** The classic chips' pressed state follows the form: typing the two
      words by hand, or editing the filled answer, unpresses the chip. */
  function syncSuggestionChips() {
    if (!rootEl || !VS.pairSuggestions) return;
    const [a, b] = words();
    rootEl.querySelectorAll("[data-action='pair-fill-suggestion']").forEach((btn) => {
      const s = VS.pairSuggestions.bySlug(btn.dataset.slug);
      btn.setAttribute("aria-pressed", String(suggestionActive(s, a, b)));
    });
  }

  function updateReceipt() {
    const box = rootEl && rootEl.querySelector("[data-pair-receipt]");
    if (!box) return;
    const markup = String(st.answer.trim()
      ? receiptMarkup()
      : html`<p class="hint">${icon("lock", "icon-sm")} The answer is kept on this device — nothing leaves it.</p>`);
    // A live region that is rewritten on every keystroke talks over the
    // learner. Paint it only when the summary it announces actually changes.
    if (box.dataset.markup === markup) return;
    box.dataset.markup = markup;
    box.innerHTML = markup;
  }

  function updateSave() {
    const btn = rootEl && rootEl.querySelector("[data-pair-save]");
    if (btn) btn.disabled = !canSave();
    const label = rootEl && rootEl.querySelector("[data-pair-save-label]");
    if (label) label.textContent = VS.t(saveLabel());
    const hint = rootEl && rootEl.querySelector("[data-pair-save-hint]");
    if (hint) {
      const text = saveHint();
      hint.textContent = text;
      hint.hidden = !text;
    }
    const note = rootEl && rootEl.querySelector("[data-pair-note]");
    if (note) note.hidden = !showNote();
    const noteTextEl = rootEl && rootEl.querySelector("[data-pair-note-text]");
    if (noteTextEl) noteTextEl.textContent = noteText();
  }

  function error(where, message) {
    const el = rootEl && rootEl.querySelector('[data-pair-error="' + where + '"]');
    if (!el) return;
    el.textContent = VS.t(message || "");
    el.hidden = !message;
    const fields = !rootEl || (where !== "words" && where !== "answer")
      ? []
      : rootEl.querySelectorAll(where === "words" ? "[data-pair-word]" : "[data-pair-answer]");
    fields.forEach((f) => {
      if (message) f.setAttribute("aria-invalid", "true");
      else f.removeAttribute("aria-invalid");
    });
  }

  function clearErrors() {
    error("words", "");
    error("answer", "");
    error("save", "");
  }

  function focusField(name) {
    const el = rootEl && rootEl.querySelector('[data-pair-word="' + name + '"]');
    if (el) { el.focus(); el.select && el.select(); }
  }

  function requireWords() {
    const issue = wordsIssue();
    if (!issue) return true;
    const hint = rootEl && rootEl.querySelector("[data-pair-words-hint]");
    if (hint) hint.hidden = true;
    error("words", issue);
    const [a] = words();
    focusField(!a ? "a" : "b");
    return false;
  }

  async function savePair() {
    if (st.busy) return;
    clearErrors();
    if (!requireWords()) return;
    if (st.answer.trim().length < 12) {
      error("answer", "Paste the AI's answer first — or at least the part that explains the difference.");
      const box = rootEl && rootEl.querySelector("[data-pair-answer]");
      if (box) box.focus();
      return;
    }
    st.busy = true;
    const [a, b] = words();
    const parsed = parseNow();
    let r;
    try {
      r = await VS.store.pairSave(Object.assign({ a, b, answer: st.answer.trim() }, parsed));
    } finally {
      st.busy = false;
    }
    if (!r.ok) {
      if (r.error === "full") {
        error("save", "You've saved " + VS.store.pairLimit + " pairs — remove one before adding another.");
      } else if (r.error === "storage") {
        error("save", "This browser is out of space. Export a backup, then remove a pair or some words to make room.");
      } else {
        error("save", "Couldn't save that pair. Your other pairs are safe — try again.");
      }
      const alertEl = rootEl && rootEl.querySelector('[data-pair-error="save"]');
      if (alertEl && !alertEl.hidden) alertEl.scrollIntoView({ block: "center", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
      return;
    }
    VS.sfx.play("pop");
    draftClear();
    VS.toast(VS.msg(r.updated ? "Updated “{pair}”." : "Saved “{pair}”.", { pair: VS.cap(a) + " / " + VS.cap(b) }));
    // Still on the form? Opening the saved pair is the reward. If the
    // learner navigated away during the save, don't yank them back.
    if (VS.app.current() === "pairs" && VS.app.params() && VS.app.params().mode === "new") {
      location.hash = "#/pairs/" + encodeURIComponent(r.pair.id);
    }
  }

  /** The list's find field filters the slips in place: no re-render, so
      the caret and the keyboard stay where they are. */
  function mountFind(root) {
    const input = root.querySelector("[data-pairs-q]");
    if (!input) return;
    const items = Array.from(root.querySelectorAll(".pairs-item"));
    const none = root.querySelector("[data-pairs-none]");
    input.addEventListener("input", () => {
      st.q = input.value;
      const q = findQuery();
      let shown = 0;
      items.forEach((li) => {
        const hit = !q || li.dataset.words.includes(q);
        li.hidden = !hit;
        if (hit) shown++;
      });
      if (none) {
        const empty = !!q && !shown;
        none.hidden = !empty;
        none.innerHTML = empty ? String(noneMarkup()) : "";
      }
    });
  }

  /* ── The view ──────────────────────────────────────────────────── */
  VS.views.pairs = {
    /* The learner's two words are content: pageTitle must never run
       them through the chrome catalogue. Chrome fallbacks ("Compare
       two words", "Words you mix up") stay in title() below. */
    contentTitle(p) {
      if (!p || p.mode !== "one") return "";
      const pair = VS.store.pair(p.id);
      return pair ? VS.cap(pair.a) + " / " + VS.cap(pair.b) : "";
    },

    title(p) {
      if (p.mode === "new") return "Compare two words";
      if (p.mode === "one") {
        const pair = VS.store.pair(p.id);
        return pair ? VS.cap(pair.a) + " / " + VS.cap(pair.b) : "Pair";
      }
      return "Words you mix up";
    },

    start(p) {
      st.busy = false;
      if (p.mode !== "new") return;
      draftFetch();
      const q = new URLSearchParams(p.query || "");
      let qa = clean(q.get("one")).slice(0, 60);
      let qb = clean(q.get("two")).slice(0, 60);
      const qPair = q.get("pair") || "";
      /* A ready-made tap from the list: ?ready=<slug> names a bundled
         classic (core/pair-suggestions.js). It carries its two words, so
         a link with only the slug still fills both fields. */
      const ready = VS.pairSuggestions ? VS.pairSuggestions.bySlug(q.get("ready") || "") : null;
      if (ready && !qa && !qb) { qa = ready.a; qb = ready.b; }
      const isEdit = q.get("edit") === "1";
      const draft = draftLoad();
      st.a = qa;
      st.b = qb;
      st.answer = "";
      st.originId = "";
      if (qa || qb) {
        // Coming from "Ask again" (or a deep link): the words win over an old
        // draft. A draft for these same two words is still the learner's work.
        if (ready && VS.pairSuggestions.matches(ready, qa, qb)) {
          // The explicit ready-made tap wins over an older draft for these
          // words: the bundled answer is what the learner just chose.
          const found = VS.store.pairFind(qa, qb);
          st.originId = qPair || (found ? found.id : "");
          if (draftCache !== undefined) draftClear();
          st.answer = VS.pairSuggestions.answerFor(ready);
        } else if (draft && draft.a === qa && draft.b === qb &&
            (!qPair || !draft.originId || draft.originId === qPair)) {
          st.answer = String(draft.answer || "");
          st.originId = draft.originId || qPair;
          const origin = originPair();
          if (isEdit && !st.answer.trim() && origin) st.answer = pairAnswer(origin);
        } else {
          const found = VS.store.pairFind(qa, qb);
          st.originId = qPair || (found ? found.id : "");
          // Before the fetch lands the draft may still turn out to be for
          // these very words: clear it from the database only once loaded.
          if (draftCache !== undefined) draftClear();
          const origin = originPair();
          // Edit opens the saved comparison in the paste box; Ask again starts
          // empty so the new reply can be pasted straight in.
          if (isEdit && origin) st.answer = pairAnswer(origin);
        }
      } else if (draft) {
        st.a = clean(draft.a).slice(0, 60);
        st.b = clean(draft.b).slice(0, 60);
        st.answer = String(draft.answer || "");
        st.originId = draft.originId || "";
      }
      rootEl = null;
    },

    render(p) {
      if (p.mode === "new") return newPage();
      if (p.mode === "one") return pairPage(VS.store.pair(p.id));
      return listPage();
    },

    mount(root, p) {
      // Coming back from a word page: land the keyboard on the word's
      // button (VS.openWordCard left its id; consumed once, here).
      if (VS._wordReturnFocusId) {
        const rid = VS._wordReturnFocusId;
        VS._wordReturnFocusId = null;
        const btn = root.querySelector('[data-action="pair-open-word"][data-id="' + CSS.escape(String(rid)) + '"]');
        if (btn) btn.focus({ preventScroll: true });
      }
      if (p.mode === "list") { mountFind(root); return; }
      if (p.mode !== "new") return;
      rootEl = root;
      const form = root.querySelector("[data-form='pairs-new']");
      const a = root.querySelector('[data-pair-word="a"]');
      const b = root.querySelector('[data-pair-word="b"]');
      const box = root.querySelector("[data-pair-answer]");

      const typed = (input) => {
        st[input.dataset.pairWord] = input.value;
        clearErrors();
        updatePrompt();
        updateAsk();
        updateWordsHelp();
        updateReceipt();
        updateSave();
        syncSuggestionChips();
        draftSave();
      };
      if (a) a.addEventListener("input", () => typed(a));
      if (b) b.addEventListener("input", () => typed(b));
      if (box) {
        box.addEventListener("input", () => {
          st.answer = box.value;
          clearErrors();
          updateWordsHelp();
          updateReceipt();
          updateSave();
          syncSuggestionChips();
          draftSave();
        });
        box.addEventListener("keydown", (e) => {
          if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
            e.preventDefault();
            savePair();
          }
        });
      }
      if (form) form.addEventListener("submit", (e) => { e.preventDefault(); savePair(); });

      const cancel = root.querySelector("[data-pair-cancel]");
      if (cancel) cancel.addEventListener("click", draftClear);

      // Enter walks the form in order: first word → second word → the AI row.
      [a, b].forEach((input) => {
        if (!input) return;
        input.addEventListener("keydown", (e) => {
          if (e.key !== "Enter" || e.ctrlKey || e.metaKey) return;
          e.preventDefault();
          if (input === a) { if (b) b.focus(); return; }
          const next = root.querySelector(".pairs-ai .ai-provider:not(:disabled)") || box;
          if (next) next.focus();
        });
      });

      // A paste is a deliberate act: read it at once, but never move the page.
      if (box) box.addEventListener("paste", () => setTimeout(() => {
        st.answer = box.value;
        updateWordsHelp();
        updateReceipt();
        updateSave();
        syncSuggestionChips();
        draftSave();
      }, 0));

      updatePrompt();
      updateAsk();
      updateWordsHelp();
      updateSave();
      // Opened from a word page ("Compare with a word you mix up"): the
      // first word is written, so the keyboard waits on the second.
      if (st.a && !st.b && b && new URLSearchParams(p.query || "").get("one")) b.focus({ preventScroll: true });
    },

    leave() {
      rootEl = null;
      st.busy = false;
      draftWriteNow();
    },

    actions: {
      "pair-swap"() {
        [st.a, st.b] = [st.b, st.a];
        const a = rootEl && rootEl.querySelector('[data-pair-word="a"]');
        const b = rootEl && rootEl.querySelector('[data-pair-word="b"]');
        if (a) a.value = st.a;
        if (b) b.value = st.b;
        clearErrors();
        updatePrompt();
        updateAsk();
        updateWordsHelp();
        updateReceipt();
        updateSave();
        syncSuggestionChips();
        draftSave();
        const swap = rootEl && rootEl.querySelector(".pairs-swap");
        if (swap) swap.focus();
      },

      /** A classic chip: fill the two words and the ready-made answer
          in place, through the same live updates typing uses, so the
          receipt, the Save button and the draft all speak of the new
          pair at once. The button keeps focus (no re-render), and the
          receipt's polite live region announces the filled sections. */
      "pair-fill-suggestion"(el) {
        if (!VS.pairSuggestions) return;
        const s = VS.pairSuggestions.bySlug(el.dataset.slug);
        if (!s) return;
        st.a = s.a;
        st.b = s.b;
        st.answer = VS.pairSuggestions.answerFor(s);
        const found = VS.store.pairFind(s.a, s.b);
        st.originId = found ? found.id : "";
        const a = rootEl && rootEl.querySelector('[data-pair-word="a"]');
        const b = rootEl && rootEl.querySelector('[data-pair-word="b"]');
        const box = rootEl && rootEl.querySelector("[data-pair-answer]");
        if (a) a.value = st.a;
        if (b) b.value = st.b;
        if (box) box.value = st.answer;
        clearErrors();
        updatePrompt();
        updateAsk();
        updateWordsHelp();
        updateReceipt();
        updateSave();
        syncSuggestionChips();
        draftSave();
      },

      "pair-open"(el) {
        if (!VS.profileSet()) { VS.openProfile(true); return; }
        if (!requireWords()) return;
        if (el.dataset.to === "here") {
          if (VS.aiRunning()) { VS.aiAbortHere(); return; }
          const box = rootEl && rootEl.querySelector("[data-pair-answer]");
          VS.aiRunHere(promptNow(), { el, into: box });
          return;
        }
        VS.aiOpen(el.dataset.to, promptNow());
        const box = rootEl && rootEl.querySelector("[data-pair-answer]");
        // Coming back from the chat tab, the paste box should be the thing
        // under the thumb, not the provider buttons above it.
        if (box) setTimeout(() => {
          box.scrollIntoView({ block: "center", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
          box.focus({ preventScroll: true });
        }, 80);
      },

      async "pair-copy-prompt"(el) {
        if (!VS.profileSet()) { VS.openProfile(true); return; }
        if (!requireWords()) return;
        const ok = await VS.copyWithFeedback(promptNow(), el, "Your prompt");
        if (!ok) return;
        VS.toast("Prompt copied — paste it in any AI chat.");
        const box = rootEl && rootEl.querySelector("[data-pair-answer]");
        if (box) box.focus();
      },

      async "pair-copy"(el) {
        const pair = VS.store.pair(el.dataset.id);
        if (!pair) return;
        await VS.copyWithFeedback(shareText(pair), el, "The comparison");
      },

      "pair-open-word"(el) {
        VS.openWordCard(el.dataset.id, { opener: el });
      },

      async "pair-remove"(el) {
        const pair = VS.store.pair(el.dataset.id);
        if (!pair) return;
        const gone = await VS.store.pairRemove(pair.id);
        if (!gone) {
          VS.toast("Couldn't remove it — this browser is out of space. Export a backup first.");
          return;
        }
        if (VS.app.current() === "pairs") location.hash = "#/pairs";
        VS.toast("Pair removed.", {
          label: "Undo",
          run: () => {
            VS.store.pairRestore(gone).then((back) => {
              VS.app.render();
              if (!back) VS.toast("Couldn't put that pair back — the list is full, or the browser is out of space.");
            });
          },
        });
      },
    },
  };
})();
