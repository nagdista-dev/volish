/* views/recall.js — Active recall: the heart of the app.
   ------------------------------------------------------------------
   Recognising a word ("oh, I've seen that") is easy and fades fast.
   Producing it from its meaning is what builds memory. So recall
   shows the *meaning* and asks for the *word*:

     1. Read the English definition (or a sentence with a gap).
     2. Say or type the English word — from memory. Stuck? A hint gives
        the first letter, then a few more (and similar words).
     3. Reveal, compare, and grade yourself honestly:
          Forgot  → back to box 1, due tomorrow
          Got it  → up one box (waits longer)
          Easy    → up two boxes (not offered after a hint)
   Typing is optional; when you type, the app checks it for you, shows
   the letters you missed, and suggests the honest grade: a one-letter
   slip is "Almost" (you remembered the word), a different word is
   "Forgot". Undo takes back a mis-tapped grade.

   Session persistence (core/sessions.js): the round — queue, cues,
   results and combo, plus the current draft and hints — is
   snapshotted by route signature in the kv store and rebuilt here
   from ids, always unrevealed (a peeked answer comes back as a
   draft, hints stay charged), so a refresh mid-round loses nothing.
   ------------------------------------------------------------------ */
(function () {
  "use strict";
  const { html, icon } = VS;

  // Many due words? Recall them in batches so a session always has an end.
  const RECALL_BATCH = 50;
  const MAX_HINTS = 2;

  const WAIT_DAYS = [0, 1, 3, 7, 14, 30, 60];   // core/store.js: the wait for each box
  let s = null;   // { scope, queue, cues, index, revealed, typed, verdict, hints, results: Map(id → grade), undo }

  /* Session snapshots are ids and scalars only (core/sessions.js owns
     the store); start() rebuilds word objects from VS.byId. Deep
     validation runs before a single restored card renders: any
     missing queue id, or a cues list that no longer matches the
     queue, invalidates the whole record (parallel arrays must never
     be partially filtered); a single unviable cue is re-picked. */
  const plainObj = (v) => !!v && typeof v === "object" && !Array.isArray(v);
  const clampInt = (v, lo, hi, fallback) => {
    const n = typeof v === "number" && isFinite(v) ? Math.floor(v) : fallback;
    return Math.min(hi, Math.max(lo, n));
  };
  const saneCount = (v, fallback) => (typeof v === "number" && isFinite(v) && v >= 0 && v <= 100000)
    ? Math.floor(v) : fallback;
  const stringIds = (v) => (Array.isArray(v) && v.every((x) => typeof x === "string")) ? v.slice() : null;
  const wordExists = (id) => !!(VS.byId && Object.prototype.hasOwnProperty.call(VS.byId, id) && VS.byId[id]);
  const GRADES = ["again", "good", "easy"];
  /* The current card's draft, as it should survive: typed text becomes
     the draft when the answer was peeked at (restored unrevealed,
     hints still charged); otherwise the live input is synced first,
     exactly as hint() does — but only from calls made while this
     card's input is the one on screen (not a fresh deal, whose DOM
     still shows the previous card). */
  function recallRecord(fromDom) {
    let draft = s.draft || "";
    if (s.revealed) draft = s.typed || s.draft || "";
    else if (fromDom) {
      const input = VS.$("#recallInput");
      if (input) { s.draft = input.value; draft = s.draft; }
    }
    return {
      kind: "recall",
      queueIds: s.queue.map((w) => w.id),
      cues: s.queue.map((w, i) => {
        const c = s.cues[i] || pickCue(w);
        return { style: c.style, text: c.text, own: c.own };
      }),
      index: s.index,
      results: Object.fromEntries(s.results),
      combo: s.combo,
      more: s.more,
      base: s.base,
      gaps: s.gaps ? Object.fromEntries(s.gaps) : {},
      item: {
        draft: String(draft).slice(0, 500),
        hints: typeof s.hints === "number" ? s.hints : 0,
      },
    };
  }
  function saveRecall(now, fromDom) {
    if (VS.sessions && s && s._gen !== VS.sessions.generation()) return;   // pre-purge session: never resurrect its snapshot (T11)
    if (!VS.sessions || !s || !s._sig || !s.queue.length) return;   // an empty deal is not a session
    VS.sessions.setActivity(s._sig, recallRecord(fromDom), now ? { now: true } : undefined);
  }
  function restoreRecall(rec, scope, sig) {
    if (!plainObj(rec) || rec.kind !== "recall") return null;
    const queueIds = stringIds(rec.queueIds);
    if (!queueIds || !queueIds.length) return null;   // an empty deal is not a session
    if (queueIds.some((id) => !wordExists(id))) return null;
    if (!Array.isArray(rec.cues) || rec.cues.length !== queueIds.length) return null;
    // Migrate legacy arabic cues to a meaning cue (text = the word's sense).
    // (Pre-2026-12-10 cue style; drop this mapping once those snapshots age out.)
    // A meaning cue is viable iff the word still has a definition, a sense,
    // or cue text; a gap cue iff the word is still in its sentence. An
    // unviable cue is re-picked; a word with no viable English cue at all
    // (none of definition/sense/example/own sentence) drops from the
    // restored queue rather than rendering an empty prompt.
    const queue = [];
    const cues = [];
    const cueViable = (w, c) => !!c && (c.style === "gap" ? !!VS.findIn(w, c.text)
      : c.style === "meaning" ? !!(w.definition || w.sense || c.text) : false);
    queueIds.forEach((id, i) => {
      const w = VS.byId[id];
      const c = rec.cues[i];
      let cue = null;
      if (plainObj(c) && typeof c.text === "string" && typeof c.own === "string") {
        const style = c.style === "arabic" ? "meaning" : c.style;
        const text = c.style === "arabic" ? (w.definition || w.sense || "") : c.text;
        if ((style === "gap" || style === "meaning") && cueViable(w, { style, text })) cue = { style, text, own: c.own };
      }
      if (!cue) {
        const repicked = pickCue(w);
        if (cueViable(w, repicked)) cue = repicked;
      }
      if (!cue) return;   // no English cue left for this word: drop it from the round
      queue.push(w);
      cues.push(cue);
    });
    if (!queue.length) return null;
    const inQueue = new Set(queue.map((w) => w.id));   // results/gaps never outlive the round's own words
    const results = new Map();
    if (plainObj(rec.results)) {
      Object.entries(rec.results).forEach(([id, g]) => {
        if (inQueue.has(id) && GRADES.includes(g)) results.set(id, g);
      });
    }
    const gaps = new Map();
    if (plainObj(rec.gaps)) {
      Object.entries(rec.gaps).forEach(([id, days]) => {
        if (inQueue.has(id) && typeof days === "number" && isFinite(days) && days >= 0) gaps.set(id, days);
      });
    }
    let moreFallback = Math.max(0, queueIds.length - RECALL_BATCH);
    if (scope && scope.kind !== "quick") {
      try { moreFallback = Math.max(0, VS.store.dueWords(scope.words).length - RECALL_BATCH); }
      catch (e) { /* keep the queue-derived fallback */ }
    }
    const item = plainObj(rec.item) ? rec.item : {};
    // Remap the saved index onto the retained queue; if the current word
    // dropped out above, its draft/hints belonged to it — reset both.
    const origIndex = clampInt(rec.index, 0, queueIds.length, 0);
    const retainedIndex = queue.findIndex((w) => w.id === queueIds[origIndex]);
    const currentDropped = retainedIndex < 0;
    const index = currentDropped
      ? Math.min(queueIds.slice(0, origIndex).filter((id) => inQueue.has(id)).length, queue.length)
      : retainedIndex;
    const out = {
      scope, queue, cues,
      more: saneCount(rec.more, moreFallback),
      index,
      revealed: false, typed: "", verdict: "", arabicKeys: false, enterDir: "",
      draft: !currentDropped && typeof item.draft === "string" ? item.draft.slice(0, 500) : "",
      hints: currentDropped ? 0 : clampInt(item.hints, 0, MAX_HINTS, 0),
      results,
      combo: clampInt(rec.combo, 0, 100000, 0),
      base: saneCount(rec.base, queueIds.length),
      undo: null, _sig: sig, _at: rec.at, _gen: VS.sessions ? VS.sessions.generation() : 0,
    };
    if (gaps.size) out.gaps = gaps;
    return out;
  }

  /* Two ways to ask, mixed at random: from the meaning, or from a sentence
     with a gap. Retrieving a word through different cues builds more paths
     back to it — that is what makes it last. The learner's own sentences
     come first: where they met the word, or one they wrote (Use it). */
  function pickCue(w) {
    // Sentences kept against a warning ("Keep it anyway") are never a cue: a mistake repeated is a mistake learned.
    const own = (w.mine || []).filter((t) => !VS.sentenceUnsure(w, t))
      .concat(w.context ? [w.context] : []).filter((t) => VS.findIn(w, t));
    if (own.length && Math.random() < 0.7) {
      const text = own[Math.floor(Math.random() * own.length)];
      return { style: "gap", text, own: w.mine.includes(text) ? "Your sentence" : "Where you met it" };
    }
    if (VS.findInExample(w) && (Math.random() < 0.5 || !w.definition)) return { style: "gap", text: w.example, own: "" };
    // Recall is English only: the definition is the question — the short
    // sense label alone ("bed sleeping surface") is too thin to retrieve
    // from, and Learn's Check asks with definition || sense the same way.
    // The sense is only the fallback when there is no definition. A word
    // with neither still has its sentences — a gap there, never an empty
    // meaning prompt. (Words with none of these are excluded from the
    // queue at deal time; see hasRecallCue.)
    if (w.definition || w.sense) return { style: "meaning", text: w.definition || w.sense || "", own: "" };
    if (own.length) {
      const text = own[Math.floor(Math.random() * own.length)];
      return { style: "gap", text, own: w.mine.includes(text) ? "Your sentence" : "Where you met it" };
    }
    if (VS.findInExample(w)) return { style: "gap", text: w.example, own: "" };
    return { style: "meaning", text: "", own: "" };
  }

  /* Queue eligibility: a word can be recalled only if it has an English
     cue — its own kept sentences or context sentence with the word in it,
     an example with the word in it, a definition, or a sense. Words with
     none of these (auto-fill still pending) are excluded at deal time so
     no card ever renders an empty prompt. Kept-anyway ("unsure") sentences
     do not count: pickCue never uses them. */
  function hasRecallCue(w) {
    if (w.definition || w.sense) return true;
    if (VS.findInExample(w)) return true;
    const mine = (w.mine || []).filter((t) => !VS.sentenceUnsure(w, t));
    if (mine.some((t) => VS.findIn(w, t))) return true;
    return !!(w.context && VS.findIn(w, w.context));
  }


  /** "7 letters" — or "4 + 3 letters" for a phrase — so the blank is never a blind guess. */
  function letterCount(w) {
    const parts = VS.spellingOf(w).split(/\s+/).filter(Boolean).map((p) => p.replace(/[^A-Za-z]/g, "").length);
    return parts.length > 1 ? parts.join(" + ") + " letters" : parts[0] + " letters";
  }

  function gapText(w) {
    const hit = VS.findIn(w, s.cues[s.index].text);
    return s.revealed ? html`${hit.before}<mark class="mark">${hit.answer}</mark>${hit.after}`
                      : html`${hit.before}<span class="gap"><span class="sr-only">blank</span></span>${hit.after}`;
  }

  /* Hint 1: the first letter and the length. Hint 2: a third of the word.
     Similar words come with the first hint: another way in to the meaning. */
  function hintMarkup(w) {
    if (!s.hints || s.revealed) return "";
    const word = VS.spellingOf(w);
    const shown = s.hints === 1 ? 1 : Math.max(2, Math.ceil(word.replace(/\s/g, "").length / 3));
    let n = 0;
    const letters = [...word].map((ch) => {
      if (ch === " ") return html`<span class="hint-space"></span>`;
      n++;
      return n <= shown ? html`<b>${ch}</b>` : html`<span class="hint-blank">_</span>`;
    });
    return html`
      <div class="recall-hint view-enter">
        <p class="recall-hint-letters" aria-label="${VS.msg("Starts with {first}, {count}", { first: word.slice(0, shown), count: VS.uiCount(word.replace(/\s/g, "").length, "letter") })}">${letters}</p>
        ${VS.ui.similar(w)}
      </div>`;
  }

  function verdictMarkup(w) {
    if (!s.verdict) return "";
    if (s.verdict === "right") return html`<p class="verdict is-right">${VS.t("Correct")}${s.arabicKeys ? html` <span class="hint">(Your keyboard was in Arabic — switch it to English next time.)</span>` : ""}</p>`;
    if (s.verdict === "form") return html`<p class="verdict is-right">${VS.raw(VS.msg("Right — “{typed}” is a form of “{word}”.", {
      typed: '<span dir="ltr">' + VS.escape(s.typed) + "</span>", word: '<span dir="ltr">' + VS.escape(w.word) + "</span>" }))}</p>`;
    const del = '<del class="pen-wrong">' + VS.escape(s.typed) + "</del>";
    return html`
      <div class="verdict is-${s.verdict}">
        <p>${s.verdict === "almost"
          ? html`<b>${VS.t("Almost.")}</b> ${VS.raw(VS.msg("You typed {typed} — one slip, marked below.", { typed: del }))}`
          : VS.raw(VS.msg("You typed {typed}. The letters you missed are marked below.", { typed: del }))}</p>
      </div>`;
  }

  function prompt(w) {
    const cue = s.cues[s.index];
    const gap = cue.style === "gap";
    const enterDir = s.enterDir || "";
    const fresh = (!s.revealed && !s.hints) || enterDir ? `recall-fresh${enterDir ? " " + enterDir : ""}` : "";
    const markup = html`
      <article class="recall study-surface ${fresh}" ${s.revealed ? "" : "data-no-lookup"}>
        <div class="row recall-badges">${VS.ui.levelBadge(w)}<span class="recall-meta">${w.type} · ${letterCount(w)}</span>
          ${w.tags.length ? html`<span class="hint recall-from">#${w.tags.join(" #")}</span>` : ""}</div>
        ${gap
          ? html`<p class="q-label">${cue.own ? html`${icon(cue.own === "Your sentence" ? "pen" : "bulb", "icon-sm")} ${cue.own} — which word fits?` : "Which word fits the sentence?"}</p>
                 <p class="recall-gap">${gapText(w)}</p>
                 ${w.definition ? html`<p class="recall-clue"><span>Meaning</span>${w.definition}</p>` : ""}`
          : html`<p class="q-label">Which English word means…</p>
                 <p class="recall-def recall-def-q" dir="ltr" lang="en">${w.definition || cue.text || w.sense}</p>`}
        ${gap && !w.definition && w.sense ? html`<p class="hint">Sense: ${w.sense}</p>` : ""}
        ${hintMarkup(w)}

        ${s.revealed
          ? html`
            <div class="recall-answer view-enter">
              ${verdictMarkup(w)}
              <div class="row">
                <p class="recall-word" lang="en">${s.verdict === "almost" || s.verdict === "wrong"
                  // The word once, with the slip marked inside it — not a diff and then the word again.
                  // Only the missed letters wear the highlighter; a word typed
                  // right is plain ink in its row (Quiz's feedback recipe),
                  // with the sound beside it instead of orphaned under it.
                  ? html`<span class="mark"><span class="spell-diff" aria-label="${VS.msg("Correct spelling: {word}", { word: w.word })}">${VS.ui.letters(s.typed, VS.spellingOf(w))}</span></span>`
                  : VS.cap(w.word)}</p>
                ${VS.ui.speakButton(w.word)}
                ${VS.ui.ipa(w)}
              </div>
              ${!gap && w.example ? html`<p class="recall-example" dir="ltr" lang="en">${VS.ui.quote(w)}</p>` : ""}
              ${VS.ui.similar(w)}
              ${VS.ui.usage(w, 1, "recall-trap recall-trap-stage")}
            </div>`
          : html`
            <form class="recall-form" data-form="reveal" autocomplete="off">
              <label class="field">
                <span class="sr-only">Type the English word (optional)</span>
                <input dir="auto" id="recallInput" type="text" value="${s.draft || ""}" placeholder="Type the word, or just show it" spellcheck="false" autocapitalize="off" autocorrect="off" ${s.index === 0 ? VS.raw('aria-describedby="recallHowTo"') : ""}/>
              </label>
              ${s.index === 0 ? html`<p class="hint recall-how-to" id="recallHowTo">Say the word in your head or type it, then show it. Typing is optional.</p>` : ""}
            </form>`}
      </article>`;
    s.enterDir = "";   // consumed once, after building the markup
    return markup;
  }

  /* The deck's answer cells (desktop split, 2026-12-29): the typed word
     accounted letter by letter — live from the draft (hint letters show
     until typed), and after reveal the missed letters wear the
     highlighter (the Spell recipe). Decorative beside the real input:
     aria-hidden, the input keeps its label. */
  function answerCells(w) {
    const correct = VS.spellingOf(w);
    const letterAt = (word, i) => [...String(word || "")].filter((c) => c !== " ")[i] || "";
    const total = [...correct].filter((c) => c !== " ").length;
    const shown = s.hints === 1 ? 1 : s.hints >= MAX_HINTS ? Math.max(2, Math.ceil(total / 3)) : 0;
    const src = s.revealed ? (s.typed || correct) : (s.draft || "");
    let pos = 0;
    const cell = (ch) => {
      const i = pos++;
      const typedCh = letterAt(src, i);
      let cls = "answer-cell", body = ch;
      if (s.revealed) {
        if (s.typed && typedCh.toLowerCase() !== ch.toLowerCase()) cls += " is-missed";
      } else if (typedCh) body = typedCh;
      else if (i < shown) cls += " is-hint";
      else body = " ";
      return html`<span class="${cls}" data-pos="${i}" data-char="${ch}">${body}</span>`;
    };
    return html`<div class="answer-cells" aria-hidden="true">${correct.split(" ").filter(Boolean).map((word) =>
      html`<span class="answer-cell-word">${[...word].map(cell)}</span>`)}</div>`;
  }

  /* Live-sync the deck cells while typing (no re-render: focus stays put). */
  function syncAnswerCells(value) {
    const letters = [...String(value || "")].filter((c) => c !== " ");
    document.querySelectorAll(".answer-cell[data-pos]").forEach((el) => {
      const i = +el.dataset.pos;
      el.textContent = letters[i] || (el.classList.contains("is-hint") ? el.dataset.char : " ");
      el.classList.toggle("is-typed", !!letters[i]);
    });
  }

  /** The honest grade for what was typed: the button that Enter presses. */
  const suggested = () => (s.verdict === "wrong" ? "again" : "good");

  /* The same two answers on every card: Forgot · Got it ("Easy" stays on the 3 key
     for people who know it — one less choice for everyone else). A word typed right
     needs no second decision: one Continue, and a quiet way to say it was luck.
     Each answer says what it does to the word ("back tomorrow", "back in 7 days"),
     read from the store without grading, so a first-time learner never has to
     guess what Forgot costs. */
  function gradeBar() {
    const w = s.queue[s.index];
    const when = (grade) => {
      const date = VS.store.dueAfter ? VS.store.dueAfter(w.id, grade) : "";
      return date ? html`<span class="grade-when">${VS.msg("back {when}", { when: VS.ui.whenText(date) })}</span>` : "";
    };
    const label = (text, key) => html`<span class="grade-main">${VS.t(text)} <kbd>${key}</kbd></span>`;
    if (s.verdict === "right" || s.verdict === "form") return html`
      <button class="btn btn-lg btn-tonal btn-grade" type="button" data-action="grade" data-grade="again">${label("I forgot", "1")}${when("again")}</button>
      <button class="btn btn-lg btn-primary btn-grade is-suggested" type="button" data-action="grade" data-grade="good" id="suggestedGrade"><span class="grade-main">Continue <kbd>Enter</kbd></span>${when("good")}</button>`;
    const pick = suggested();
    const btn = (grade, tone, text, key) => html`
      <button class="${["btn btn-lg btn-grade", tone, pick === grade ? "is-suggested" : ""].join(" ")}" type="button" data-action="grade" data-grade="${grade}"
        ${pick === grade ? VS.raw('id="suggestedGrade"') : ""}>${label(text, key)}${when(grade)}</button>`;
    return html`
      ${btn("again", "btn-bad", "Forgot", "1")}
      ${btn("good", "btn-good", "Got it", "2")}`;
  }

  /* Nothing to recall: a page, not a dashed box (screen rebuild 4). The
     results anatomy (kicker, highlighter title, lead, ruled tally, actions)
     with the spaced days under it, so a first-time learner sees why the
     page is empty and when words come back. Wording is the contract's own. */
  function restPage({ title, lead, tally, note, actions }) {
    const rows = (tally || []).filter(Boolean);
    return html`
      <div class="activity view-enter recall-activity recall-rest">
        <section class="summary">
          <header class="summary-head">
            <p class="summary-kicker">${VS.t(s.scope && s.scope.kind === "quick" ? "5-minute review" : "Recall")}</p>
            <h1 class="summary-title"><span class="mark">${VS.t(title)}</span></h1>
            <p class="summary-lead">${VS.t(lead)}</p>
          </header>
          ${rows.length ? html`<div class="summary-tally">${rows.map((r) => html`<div class="summary-stat"><b>${r.value}</b><span>${VS.t(r.label)}</span></div>`)}</div>` : ""}
          ${note ? html`<p class="summary-note">${note}</p>` : ""}
          <div class="summary-actions">
            ${actions.filter(Boolean).map((a) => html`<a class="btn btn-lg ${a.primary ? "btn-primary" : a.quiet ? "btn-quiet" : ""}" href="${a.href}">${a.icon ? icon(a.icon, "icon-sm") : ""} ${VS.t(a.label)}</a>`)}
          </div>
          <div class="recall-days">
            <h2 class="summary-sub">How words come back</h2>
            <div aria-hidden="true">${VS.ui.ruler(0)}</div>
            <p class="hint">Each word you learn comes back on day 1, 3, 7, 14, 30 and 60, just before you would forget it. Remember it and it waits longer; forget it and it comes back tomorrow.</p>
          </div>
        </section>
      </div>`;
  }

  function finish() {
    if (VS.store.todoSync) VS.store.todoSync();   // a linked Recall task ticks itself off when nothing is due
    const counts = { again: 0, good: 0, easy: 0 };
    s.results.forEach((g) => counts[g]++);
    const forgot = [...s.results].filter(([, g]) => g === "again").map(([id]) => VS.byId[id]).filter(Boolean);
    if (!counts.again) VS.celebrate?.notePerfect?.({ kind: "recall", count: s.results.size });
    const next = VS.store.nextReview();
    const due = VS.store.totals().due;
    // The end names what moved: each word remembered, and when it comes back (peak-end).
    const moved = [...s.results].filter(([, g]) => g !== "again").map(([id]) => VS.byId[id]).filter(Boolean)
      .map((w) => ({ id: w.id, word: w.word, box: VS.store.word(w.id).box, when: VS.ui.whenText(VS.store.word(w.id).due) }));
    // One teacher's line for the end (V4.3, peak-end): the word that came back
    // after the longest gap. Only said when it is true and worth saying (3+ days).
    const star = moved.filter((m) => s.gaps && s.gaps.has(m.id))
      .sort((a, b) => s.gaps.get(b.id) - s.gaps.get(a.id))[0];
    const gap = star ? s.gaps.get(star.id) : 0;
    const teacher = gap >= 3
      ? html`${VS.raw(VS.msg("{word} came back after {days} — {tail}", {
          word: '<mark class="mark" lang="en">' + VS.escape(VS.cap(star.word)) + "</mark>",
          days: VS.uiCount(gap, "day"),
          tail: VS.t(star.box >= 4 ? "it's yours now." : "it's sticking."),
        }))}`
      : "";
    if (s.scope.kind === "quick") return VS.ui.summary({
      title: "Five minutes, well spent",
      message: due ? VS.msg("{count} still due today — finish them when you have more time.", { count: VS.uiCount(due, "word") }) : "Nothing else is due today.",
      stats: [
        { value: s.results.size, label: "words" },
        { value: counts.good + counts.easy, label: "remembered", tone: "good" },
        { value: counts.again, label: "forgot", tone: "bad" },
      ],
      words: forgot,
      moved,
      teacher,
      score: { right: counts.good + counts.easy, total: s.results.size },
      actions: [due ? { href: "#/recall", label: "Recall the rest", primary: true } : { href: s.scope.back, label: "Done", primary: true },
                { action: "restart", label: "Recall again" },
                due ? { href: s.scope.back, label: "Stop for now" } : null],
    });
    return VS.ui.summary({
      title: counts.again ? "Recall done" : "Every word came back",
      message: next
        ? VS.msg("Next recall: {count} {when}.", { count: VS.uiCount(next.count, "word"), when: VS.ui.whenText(next.date) })
        : "Nothing else is scheduled yet.",
      stats: [
        { value: s.results.size, label: "recalled" },
        { value: counts.good + counts.easy, label: "remembered", tone: "good" },
        { value: counts.again, label: "forgot", tone: "bad" },
      ],
      words: forgot,
      moved,
      teacher,
      score: { right: counts.good + counts.easy, total: s.results.size },
      actions: s.more
        ? [{ action: "restart", label: VS.msg("Next {words}", { words: VS.uiCount(Math.min(s.more, RECALL_BATCH), "word") }), primary: true }, { href: s.scope.back, label: "Stop for now" }]
        : [{ href: s.scope.back, label: "Done", primary: true }, { action: "restart", label: "New round" }],
    });
  }

  function nextCard() {
    s.index++; s.revealed = false; s.typed = ""; s.draft = ""; s.verdict = ""; s.hints = 0;
  }

  VS.views.recall = {
    title: () => "Recall",

    start(p, opts) {
      const scope = VS.scope(p);
      const sig = VS.sessions ? VS.sessions.sigActivity("recall", p) : null;
      const fresh = !!(opts && opts.fresh);
      // (1) The live session, same route signature: resume as-is
      // (undo and all). A finished round resumes to its summary; an
      // empty deal is not a session and deals again from the live scope.
      // Deleting a word does not reload, so a live queue can hold a
      // deleted word — never resume one; and the deal's own stamp
      // (_at, never persisted) must still be from today.
      if (!fresh && sig && s && s._sig === sig && s._gen === (VS.sessions ? VS.sessions.generation() : 0) && s.queue.length &&
          s.queue.every((w) => w && wordExists(w.id)) && VS.sessions.freshEnough({ at: s._at }, "daily")) return;
      // (2) The kv snapshot, deep-validated and from today (recall is
      // always a daily scope: recall and quick alike).
      if (sig && VS.sessions) {
        if (fresh) VS.sessions.delActivity(sig);
        else if (scope) {
          const rec = VS.sessions.getActivity(sig);
          if (rec) {
            const restored = VS.sessions.freshEnough(rec, "daily") ? restoreRecall(rec, scope, sig) : null;
            if (restored) { s = restored; return; }
            VS.sessions.delActivity(sig);   // stale or invalid: discard, deal fresh below
          }
        }
      }
      // (3) A fresh deal, exactly as before sessions existed.
      // Quick 5 keeps its order (most important first) and includes weak words not yet due.
      const quick = scope && scope.kind === "quick";
      const words = !scope ? [] : quick ? scope.words : VS.store.dueWords(scope.words);
      // Exclude words with no English cue at all (no own/context/example
      // gap, no definition, no sense): they would render an empty prompt.
      const eligible = words.filter(hasRecallCue);
      const queue = quick ? eligible.slice() : VS.shuffle(eligible).slice(0, RECALL_BATCH);
      s = { scope, queue, cues: queue.map(pickCue),
            more: quick ? 0 : Math.max(0, eligible.length - RECALL_BATCH),
            index: 0, revealed: false, typed: "", draft: "", verdict: "", hints: 0, enterDir: "", results: new Map(), combo: 0, undo: null, _sig: sig, _at: Date.now(), _gen: VS.sessions ? VS.sessions.generation() : 0 };
      s.base = s.queue.length;           // the round's words; forgotten ones come back as "to try again"
      saveRecall(false, false);   // debounced; never sync the stale DOM of the previous card
    },

    render() {
      if (!s.scope) return VS.ui.emptyActivity("#/", "This list was not found.");
      const learn = (primary) => ({ href: "#/new/cards", icon: "cards", label: "Learn new words", primary });
      if (!s.queue.length && s.scope.kind === "quick") {
        return restPage({
          title: "Nothing for a 5-minute review yet",
          lead: "The 5-minute review brings back words you've started learning. Meet a few new words first — it takes about five minutes too.",
          actions: [learn(true), { href: s.scope.back || "#/", label: "Go back", quiet: true }],
        });
      }
      if (!s.queue.length) {
        const next = VS.store.nextReview();
        // Nothing studied yet: the useful next step is learning, not practising.
        if (!next && VS.store.newWords().length) {
          return restPage({
            title: "Nothing to recall yet",
            lead: "Words come back here after you learn them. Start with today's new words.",
            actions: [learn(true), { href: s.scope.back, label: "Go back", quiet: true }],
          });
        }
        // An empty library: Quiz and Spell would only say "needs two words".
        if (!VS.allWords().length) {
          return restPage({
            title: "Nothing to recall yet",
            lead: "Words you add and learn come back here on the days you're about to forget them.",
            actions: [{ href: "#/add", icon: "plus", label: "Add your first word", primary: true }],
          });
        }
        const meet = VS.newLeftToday() && VS.store.newWords().length;
        const t = VS.store.totals();
        return restPage({
          title: "Nothing to recall right now",
          lead: next
            ? VS.raw(VS.msg("Your next recall is <b>{when}</b>: {count}.", { when: VS.escape(VS.ui.whenText(next.date)), count: VS.uiCount(next.count, "word") }))
            : "Add words to your library — they come back here on their recall days.",
          tally: next ? [
            { value: VS.cap(VS.ui.whenText(next.date)), label: "Next recall" },
            { value: Math.max(0, t.started - t.mastered), label: "learning" },
          ] : null,
          note: VS.msg("Want to keep going? {next} — the words you've studied keep their recall days.", { next: VS.t(meet ? "Meet today's new words, or practise" : "Practise") }),
          actions: [
            meet ? learn(true) : null,
            { href: "#/all/quiz", icon: "quiz", label: "Quiz", primary: !meet },
            { href: "#/all/spell", icon: "spell", label: "Spell" },
            { href: s.scope.back, label: "Go back", quiet: true },
          ],
        });
      }
      if (s.index >= s.queue.length) return html`<div class="activity recall-activity">${finish()}</div>`;
      const w = s.queue[s.index];
      const e = VS.store.word(w.id) || {};
      const cue = s.cues[s.index];
      const rungNow = s.revealed ? 2 : (s.hints ? 1 : 0);
      const rungs = [cue.style === "gap" ? "The sentence" : "The meaning", "The first letters", "The answer"];
      // The due day is pre-answer context only: once revealed it reads as
      // today's date next to a grade button promising a later one.
      const facts = [!s.revealed && e.due ? `Comes back ${VS.ui.whenText(e.due)}` : "",
                     (e.right || e.wrong) ? `${e.right} right · ${e.wrong} wrong` : ""].filter(Boolean).join(" · ");
      return html`
        <div class="activity pd-desk recall-activity">
          ${VS.ui.activityHead({ back: s.scope.back, title: s.scope.kind === "quick" ? "5-minute review" : "Recall", sub: s.scope.kind === "quick" ? VS.msg("Your {words}, in five minutes", { words: VS.isAr() ? VS.uiCount(s.base, "word") : VS.uiCount(s.base, "most important word") }) : s.scope.title, index: s.index, total: s.base, again: Math.max(0, s.queue.length - Math.max(s.index, s.base)), combo: s.combo, undo: !!s.undo })}
          <div class="activity-stage stage-center">
            <p class="sr-only" aria-live="polite" aria-atomic="true" id="recallLive"></p>
            <div class="pd-layout recall-split"><div class="pd-main">${prompt(w)}</div><aside class="pd-side recall-deck"><div class="pd-side-inner recall-deck-inner">
              <div class="pd-side-sec"><p class="pd-side-title">${VS.t("Your answer")}</p>${answerCells(w)}</div>
              <div class="pd-side-sec" aria-hidden="true"><p class="pd-side-title">Clue</p><div class="pd-ladder">${rungs.map((label, i) => html`<div class="pd-ladder-row${i < rungNow ? ' is-done' : i === rungNow ? ' is-now' : ''}"><i></i><span>${i + 1} · ${label}</span></div>`)}</div></div>
              <div class="pd-side-sec"><p class="pd-side-title">Where this word stands</p>${VS.ui.ruler(e.box || 0)}${facts ? html`<p class="pd-side-facts">${facts}</p>` : ""}</div>
              ${s.revealed && VS.usageTraps(w).length ? html`<div class="pd-side-sec">${VS.ui.usage(w, 1, "recall-trap recall-trap-deck")}</div>` : ""}
              <div class="action-bar recall-deck-bar">
                ${s.revealed
                  ? gradeBar()
                  : html`
                    <button class="btn btn-lg btn-tonal" type="button" data-action="hint" ${s.hints >= MAX_HINTS ? VS.raw("disabled") : ""}>
                      ${icon("bulb", "icon-sm")} ${VS.t(s.hints ? "Another letter" : "Hint")} <kbd>H</kbd></button>
                    <button class="btn btn-lg btn-primary" type="button" data-action="reveal">Show the word <kbd>Enter</kbd></button>`}
              </div>
            </div></aside></div>
          </div>
        </div>`;
    },

    mount() {
      const input = VS.$("#recallInput");
      VS.ui.watchKeyboard(input);
      if (input) {
        input.addEventListener("input", () => { s.draft = input.value; syncAnswerCells(input.value); saveRecall(false, true); });
        if (matchMedia("(hover: hover)").matches) { input.focus(); input.setSelectionRange(input.value.length, input.value.length); }
      }
      const form = VS.$("[data-form='reveal']");
      if (form) form.addEventListener("submit", (e) => { e.preventDefault(); VS.views.recall.actions.reveal(); });
      if (s && s.revealed && s.queue[s.index]) {
        VS.speech.auto(s.queue[s.index].word);
        const el = VS.$("#recallLive");
        if (el) {
          const word = s.queue[s.index].word;
          const msg = (s.verdict === "right" || s.verdict === "form") ? `Correct. ${word}.`
            : (s.verdict === "almost" || s.verdict === "wrong") ? `Not quite. The word is ${word}.`
            : `The word is ${word}.`;
          el.textContent = "";
          requestAnimationFrame(() => { el.textContent = msg; });
        }
        const pick = VS.$("#suggestedGrade");
        if (pick && matchMedia("(hover: hover)").matches) pick.focus({ preventScroll: true });
      }
    },

    leave() {
      if (s) saveRecall(true, true);
    },

    actions: {
      hint() {
        if (s.revealed || s.hints >= MAX_HINTS) return;
        const input = VS.$("#recallInput");
        if (input) s.draft = input.value;
        s.hints++;
        saveRecall(true, false);   // charged in the snapshot before the render: a kill in between cannot refund it
        VS.sfx.play("flip");
        VS.app.render();
      },
      reveal() {
        const w = s.queue[s.index];
        const input = VS.$("#recallInput");
        s.typed = input ? input.value.trim() : "";
        // Arabic keyboard left on: read the keys the learner pressed ("شؤفعشممغ" = actually).
        s.arabicKeys = VS.isArabicTyping(s.typed);
        if (s.arabicKeys) s.typed = VS.fromArabicKeys(s.typed);
        const answer = VS.spellingOf(w);
        // Any real form is right: "took off" fills "Yesterday the plane ___" better than "take off".
        s.verdict = !s.typed ? "" : VS.normalise(s.typed) === VS.normalise(answer) ? "right"
          : VS.isWordForm(s.typed, answer) ? "form"
          : VS.wordForms(answer).some((f) => VS.isAlmost(s.typed, f)) ? "almost" : "wrong";
        s.revealed = true;
        saveRecall(true, false);   // typed-as-draft + hints, before the render; never the peek itself
        VS.sfx.play(s.verdict === "wrong" ? "wrong" : "flip");
        VS.app.render();
      },
      restart() { VS.views.recall.start(VS.app.params(), { fresh: true }); VS.app.render(); },
      grade(el) {
        const w = s.queue[s.index];
        const grade = el.dataset.grade;
        // Remember the session as it was, so Undo can bring this word back.
        s.undo = { index: s.index, queue: s.queue.slice(), cues: s.cues.slice(), results: new Map(s.results), combo: s.combo,
                   typed: s.typed, verdict: s.verdict, hints: s.hints, token: null };
        if (!s.results.has(w.id)) {
          // How long the word really waited: from the day it was last seen
          // (its due date minus its box's wait) to today — late recalls count
          // in full. Only a due word remembered now earns a teacher's line.
          const e = VS.store.word(w.id);
          const today = VS.todayKey();
          if (grade !== "again" && e.box > 0 && e.due <= today) {
            const seen = new Date(e.due + "T12:00:00").getTime() - WAIT_DAYS[e.box] * 864e5;
            const gap = Math.round((new Date(today + "T12:00:00").getTime() - seen) / 864e5);
            (s.gaps || (s.gaps = new Map())).set(w.id, gap);
          }
          s.undo.token = VS.store.grade(w.id, grade);
        }
        s.results.set(w.id, s.results.get(w.id) === "again" ? "again" : grade);
        s.combo = grade === "again" ? 0 : s.combo + 1;
        VS.sfx.play(grade === "again" ? "wrong" : "right");
        // A forgotten word comes back once at the end, so the session ends on success.
        if (grade === "again" && s.queue.indexOf(w, s.index + 1) === -1) { s.queue.push(w); s.cues.push(pickCue(w)); }
        // The next card enters from the side answered toward — only when
        // there is a next card (a re-queued forgotten word counts), never on the summary.
        if (s.index + 1 < s.queue.length) s.enterDir = grade !== "again" ? "recall-from-good" : "recall-from-again";
        nextCard();
        saveRecall(true, false);   // snapshot the grade before the render lands (nextCard reset the item; no DOM sync)
        VS.app.render();
      },
      undo() {
        const u = s.undo;
        if (!u) return;
        if (u.token) VS.store.undo(u.token);
        if (s.gaps) s.gaps.delete(s.queue[u.index] && s.queue[u.index].id);
        Object.assign(s, { index: u.index, queue: u.queue, cues: u.cues, results: u.results, combo: u.combo,
                           typed: u.typed, verdict: u.verdict, hints: u.hints, revealed: true, undo: null });
        VS.toast("Answer taken back.");
        saveRecall(true, false);
        VS.app.render();
      },
    },

    keys(e) {
      if (!s || s.index >= s.queue.length) return;
      if (e.key === "u" || e.key === "U") { this.actions.undo(); return; }
      if (!s.revealed) {                    // (Enter inside the input submits its form instead)
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); this.actions.reveal(); }
        else if (e.key === "h" || e.key === "H") { e.preventDefault(); this.actions.hint(); }
        return;
      }
      if (e.key === "Enter") { e.preventDefault(); this.actions.grade({ dataset: { grade: suggested() } }); return; }
      const grade = { 1: "again", 2: "good", 3: "easy" }[e.key];
      if (grade === "easy" && (s.hints || s.verdict === "almost")) return;
      if (grade) this.actions.grade({ dataset: { grade } });
    },
  };
})();
