/* views/practice.js — Practice (#/practice): today's plan as one page.
   ------------------------------------------------------------------
   The rail/tab Practice door is a page of its own: the chooser's
   cards opened out into a route, so Back leaves it like every other
   page and the door carries aria-current while the learner is here
   (and during the activities it served, per core/nav.js VS.navOn).
   The Library's list-scoped "Practise" menu and Home's shortcuts keep
   their direct links unchanged.

   Content, top to bottom (built from practiceData() below on every
   render):
     header (title + due/new-left line) · Today: the plan's three
     stages (Recall → Learn → Practise) and the one next step · the
     ways to practise (today's words when any were studied today,
     otherwise the whole library), one tile per mode with an honest
     status · Focus on (Quick 5, Learn new words, Tricky words, Words
     you mix up, Your whole library). An empty library folds to one
     compact starter card.
   No done-marking happens here: finishing an activity marks its own
   step (VS.finishStep); this page only reads it back.
   ------------------------------------------------------------------ */
(function () {
  "use strict";
  const { html, icon } = VS;

  // The five ways to practise a set of words, in today's-plan order.
  // Hints are the Library Practise menu's own lines (library.js),
  // except Use it and Speak, whose lines the chooser copy fixes.
  const PRACTICE_MODES = [
    { id: "quiz", label: "Quiz", icon: "quiz", hint: "Pick the answer" },
    { id: "spell", label: "Spell", icon: "spell", hint: "Hear it, type it" },
    { id: "match", label: "Match", icon: "match", hint: "Pair them up" },
    { id: "write", label: "Use it", icon: "pen", hint: "Write a sentence" },
    { id: "speak", label: "Speak", icon: "mic", hint: "Say it aloud" },
  ];

  /* The modes a scope can actually run: Match needs two words to pair,
     Speak needs a listening browser with Speak practice on — the same
     rules the Library's Practise menu applies (library.js's modes), so
     a tile never promises a dead end. */
  function practiceModes(scope, count) {
    const canSpeak = VS.todaySteps().includes("speak");
    return PRACTICE_MODES
      .filter((m) => (m.id !== "match" || count > 1) && (m.id !== "speak" || canSpeak))
      .map((m) => ({ ...m, href: `#/${scope}/${m.id}` }));
  }

  function practiceData() {
    const t = VS.store.totals();
    // Words that can actually be learned today: the smaller of today's
    // allowance left and the unlearned queue (home's learnCount).
    const learnToday = Math.min(VS.newLeftToday(), VS.store.newWords().length);
    const todayCount = t.learnedToday.length;

    /* Today's tiles, with one honest status each. "Up next" is the
       first unfinished step in Quiz → Spell → Match order (never two,
       whatever a mockup shows); "Done today" only counts once words
       were studied today (home.js's guard, so a stale mark from a
       since-deleted word never claims a step). Match hides below two
       words; Speak hides where Speak is off or cannot be heard. */
    const COMMAND = ["quiz", "spell", "match"];
    // No words studied today yet means no step is up next — the tiles
    // would only open empty activities, so they carry hints alone.
    const upNext = todayCount > 0 ? COMMAND.find((id) =>
      (id !== "match" || todayCount > 1) && !VS.store.doneToday(id)) : null;
    const todayModes = practiceModes("today", todayCount).map((m) => {
      const done = todayCount > 0 && VS.store.doneToday(m.id);
      const now = !done && m.id === upNext;
      const status = now ? "Up next" : done ? "Done today" : m.hint;
      // The booleans travel with the tile: never compare the display
      // string.
      return { ...m, status, done, now };
    });
    // With no words studied today the grid opens the whole library
    // instead, so the five modes are always one tap away and never
    // hidden behind a drawer (the old page only showed them as today's
    // tiles, which vanished on a fresh day).
    const libraryModes = practiceModes("all", t.words)
      .map((m) => ({ ...m, status: m.hint, done: false, now: false }));

    /* The one primary action — exactly one, and the chain falls
       through honestly: recall what's due, then learn today's new
       words, then practise today's words, then done. The quiet line
       names whatever follows the primary, in the same breath. */
    let next;
    if (t.due > 0) {
      const after = [];
      if (learnToday > 0) after.push(VS.msg("learn {words}", { words: VS.uiCount(learnToday, "new word") }));
      if (todayCount > 0) after.push(VS.msg("practise today's {words}", { words: VS.uiCount(todayCount, "word") }));
      next = {
        kind: "recall", count: t.due, href: "#/recall", label: "Start recall",
        ariaLabel: VS.msg("Start recall, {words} due", { words: VS.uiCount(t.due, "word") }),
        quiet: after.length ? VS.msg("Then {steps}.", { steps: after.join(" " + VS.t("and") + " ") }) : "",
      };
    } else if (learnToday > 0) {
      next = {
        kind: "learn", count: learnToday, href: "#/new/cards", label: "Learn new words",
        ariaLabel: VS.msg("Learn new words, {words} to learn", { words: VS.uiCount(learnToday, "new word") }),
        quiet: todayCount ? VS.msg("Then practise today's {words}.", { words: VS.uiCount(todayCount, "word") }) : "",
      };
    } else if (todayCount > 0 && todayModes.some((m) => !m.done)) {
      // A step still stands open today; the primary opens the first
      // unfinished one (Spell when Quiz is already done today) and says
      // which, so a first-time learner knows what the button starts.
      const open = todayModes.find((m) => m.now) || todayModes.find((m) => !m.done) || todayModes[0];
      next = {
        kind: "today", count: todayCount, href: open.href, label: VS.msg("Practise with {mode}", { mode: VS.t(open.label) }),
        ariaLabel: VS.msg("Practise today's words with {mode}, {words} studied today", { mode: VS.t(open.label), words: VS.uiCount(todayCount, "word") }),
        quiet: "",
      };
    } else {
      const soon = VS.store.nextReview();
      next = {
        kind: "done", count: 0, href: null, label: null, ariaLabel: null,
        quiet: soon && VS.ui && VS.ui.whenText
          ? VS.msg("Next recall: {words} {when}.", { words: VS.uiCount(soon.count, "word"), when: VS.ui.whenText(soon.date) })
          : "",
      };
    }

    /* Today's plan as three stages, the chain the next step walks.
       Each stage says where it stands in words (never colour alone):
       the stage the primary opens is "now"; a stage with nothing left
       reads as clear with a tick; the rest wait their turn. */
    const allPractised = todayCount > 0 && todayModes.every((m) => m.done);
    const stages = [
      {
        key: "recall", label: "Recall",
        state: next.kind === "recall" ? "now" : "done",
        meta: next.kind === "recall" ? VS.msg("{words} due", { words: VS.uiCount(t.due, "word") }) : "Nothing due",
      },
      {
        key: "learn", label: "Learn",
        state: next.kind === "learn" ? "now" : learnToday > 0 ? "later" : "done",
        meta: learnToday > 0 ? VS.uiCount(learnToday, "new word")
          : t.newToday > 0 ? VS.msg("{words} learned", { words: VS.uiCount(t.newToday, "word") }) : "Nothing new",
      },
      {
        key: "practise", label: "Practise",
        state: next.kind === "today" ? "now"
          : next.kind === "done" ? "done" : "later",
        meta: allPractised ? "All done"
          : todayCount > 0 ? VS.uiCount(todayCount, "word")
          : learnToday > 0 ? "After learning" : "Nothing yet",
      },
    ];

    const trickyCount = VS.store.trickyWords().length;
    return {
      words: t.words,
      due: t.due,
      learnToday,
      todayCount,
      trickyCount,
      pairsCount: VS.store.pairs().length,
      modes: todayCount ? todayModes : libraryModes,
      modeScope: todayCount ? "today" : "all",
      stages,
      next,
      allModes: practiceModes("all", t.words),
      trickyModes: practiceModes("tricky", trickyCount),
    };
  }

  const sentence = (next) => {
    if (next.kind === "recall") return html`You have <mark class="mark">${VS.uiCount(next.count, "word")}</mark> to recall.`;
    if (next.kind === "learn") return html`You have ${VS.uiCount(next.count, "new word")} to learn.`;
    if (next.kind === "today") return html`Now practise today's ${VS.uiCount(next.count, "word")}.`;
    return html`You're done for today.`;
  };

  const STAGE_STATE = { now: "now", done: "clear", later: "later" };

  /* Today's plan: the chain the next step walks, drawn as three
     numbered stages on one line (a tick for a clear stage). */
  const plan = (stages) => html`
    <ol class="practice-plan" aria-label="Today's plan">
      ${stages.map((s, i) => html`
        <li class="practice-stage is-${s.state}" style="--i:${i}" ${s.state === "now" ? VS.raw('aria-current="step"') : ""}>
          <span class="practice-stage-node" aria-hidden="true">${s.state === "done" ? icon("check", "icon-sm") : i + 1}</span>
          <span class="practice-stage-copy">
            <span class="practice-stage-label">${VS.t(s.label)}<span class="sr-only">, ${VS.t(STAGE_STATE[s.state])}</span></span>
            <span class="practice-stage-meta">${VS.t(s.meta)}</span>
          </span>
        </li>`)}
    </ol>`;

  const modeTile = (m, i) => html`
    <a class="practice-tile${m.now ? " is-next" : ""}" style="--i:${i || 0}" href="${m.href}" aria-label="${VS.t(m.label)}, ${VS.t(m.status)}">
      <span class="practice-ico" aria-hidden="true">${icon(m.icon)}</span>
      <span class="practice-copy">
        <span class="practice-title">${VS.t(m.label)}</span>
        <span class="practice-detail">${m.done ? html`${icon("check", "icon-sm")}<span>${VS.t(m.status)}</span>` : VS.t(m.status)}</span>
      </span>
    </a>`;

  // Mode links recur by name across scopes (today's grid, the Tricky
  // pane, the Library pane), so each one names its scope aloud.
  const modeLink = (m, scopeLabel) => html`
    <a class="practice-mode" href="${m.href}" aria-label="${VS.t(m.label)}, ${VS.t(scopeLabel)}">${icon(m.icon, "icon-sm")}<span>${VS.t(m.label)}</span></a>`;

  const rowInner = (ico, title, detail, count, go) => html`
    <span class="practice-ico" aria-hidden="true">${icon(ico)}</span>
    <span class="practice-copy"><span class="practice-title">${VS.t(title)}</span><span class="practice-detail">${VS.t(detail)}</span></span>
    ${count === null ? "" : html`<span class="practice-count" aria-hidden="true">${count}</span>`}
    ${go ? html`<span class="practice-go" aria-hidden="true">${icon("chevron-right")}</span>` : ""}`;

  /* A Focus row that names a scope (Tricky words, Your whole library)
     opens the mode choice in place — the same five modes, filtered
     for that scope — and each mode links onward. A scope with no
     words is a plain line that says why, never a drawer of activities
     that would open empty. Counts stay neutral ink: yellow is memory
     only, and the only yellow here is the due count in the next step. */
  function scopeRow(title, detail, emptyDetail, count, scope, modes) {
    const scopeLabel = scope === "tricky" ? "tricky words" : "your whole library";
    const ico = scope === "tricky" ? "alert" : "book";
    if (!count) {
      return html`<div class="practice-row is-empty">${rowInner(ico, title, emptyDetail, null, false)}</div>`;
    }
    const id = `practice-modes-${scope}`;
    return html`
      <button class="practice-row" type="button" data-action="practice-toggle"
        aria-expanded="false" aria-controls="${id}"
        aria-label="${VS.msg("{title}, {detail}, {words}", { title: VS.t(title), detail: VS.t(detail), words: VS.uiCount(count, "word") })}">
        ${rowInner(ico, title, detail, count, true)}
      </button>
      <div class="practice-modes" id="${id}" hidden>${modes.map((m) => modeLink(m, scopeLabel))}</div>`;
  }

  const head = (d) => html`
    <header class="page-head practice-head">
      <div class="page-head-copy">
        <h1 id="practiceTitle" tabindex="-1">Practice</h1>
        ${d.words ? html`<p class="page-desc">${VS.raw(VS.msg("{due} due · {new} left today", { due: "<b>" + VS.escape(VS.uiCount(d.due, "word")) + "</b>", new: "<b>" + VS.escape(VS.uiCount(d.learnToday, "new word")) + "</b>" }))}</p>` : ""}
      </div>
    </header>`;

  const emptyCard = () => html`
    <section class="practice-empty" aria-labelledby="practiceEmptyTitle">
      <span class="practice-ico" aria-hidden="true">${icon("cards")}</span>
      <h2 id="practiceEmptyTitle">Start with five words</h2>
      <p>Add your first word, or let VOLISH fill your library with five complete cards for your level.</p>
      <div class="practice-empty-actions">
        <a class="btn btn-primary" href="#/add">${icon("plus")} Add a word</a>
        <button class="btn" type="button" data-action="practice-starters">${icon("sparkles")} ${VS.t("Get 5 starter words")}</button>
      </div>
    </section>`;

  /* The page, top to bottom: today's card (plan + the one next step),
     the five ways to practise, then Focus on. From 1200px Focus on is
     the sticky rail beside the first two. */
  const today = (d) => {
    const next = d.next;
    return html`
      <section class="practice-next" aria-label="Today">
        <p class="practice-kicker">Today</p>
        ${plan(d.stages)}
        <div class="practice-next-body">
          <div class="practice-next-copy">
            <p class="practice-sentence">${sentence(next)}</p>
            ${next.quiet ? html`<p class="practice-quiet">${VS.t(next.quiet)}</p>` : ""}
          </div>
          ${next.href ? html`<a class="btn btn-primary practice-next-btn" href="${next.href}" aria-label="${VS.t(next.ariaLabel || next.label)}"><span>${VS.t(next.label)}</span>${icon("chevron-right", "icon-sm")}</a>` : ""}
        </div>
      </section>`;
  };

  const ways = (d) => {
    const isToday = d.modeScope === "today";
    return html`
      <section class="practice-ways" aria-labelledby="practiceWaysLabel">
        <div class="section-title practice-sec-title">
          <h2 id="practiceWaysLabel">${VS.t(isToday ? "Practise today's words" : "Practise your library")}</h2>
          <span class="practice-sec-count">${VS.uiCount(isToday ? d.todayCount : d.words, "word")}</span>
        </div>
        <p class="hint practice-sec-hint">${VS.t(isToday
          ? "The words you recalled or learned today. Pick any activity."
          : "Every word you have. Pick any activity.")}</p>
        <div class="practice-grid">${d.modes.map((m, i) => modeTile(m, i))}</div>
      </section>`;
  };

  const focus = (d) => html`
    <section class="practice-focus-section" aria-labelledby="practiceFocusLabel">
      <div class="section-title practice-sec-title">
        <h2 id="practiceFocusLabel">Focus on</h2>
      </div>
      <div class="practice-focus">
        <a class="practice-row" href="#/quick" aria-label="Quick 5, the words that matter most">
          ${rowInner("bolt", "Quick 5", "The words that matter most", null, true)}
        </a>
        ${/* Learn new words shows only while there is something to
             learn and the next step is not already that same door. */
          d.next.kind === "learn" || !d.learnToday ? "" : html`
        <a class="practice-row" href="#/new/cards" aria-label="${VS.msg("Learn new words, {n} left today", { n: d.learnToday })}">
          ${rowInner("cards-new", "Learn new words", VS.msg("{n} left today", { n: d.learnToday }), null, true)}
        </a>`}
        ${scopeRow("Tricky words", "Words you keep missing", "None yet. Words you miss land here.", d.trickyCount, "tricky", d.trickyModes)}
        <a class="practice-row" href="#/pairs" aria-label="${VS.msg("Words you mix up, Pairs, {words}", { words: VS.uiCount(d.pairsCount, "pair") })}">
          ${rowInner("swap", "Words you mix up", "Pairs", d.pairsCount, true)}
        </a>
        ${d.modeScope === "today"
          ? scopeRow("Your whole library", "Any activity", "", d.words, "all", d.allModes)
          : ""}
      </div>
    </section>`;

  VS.views.practice = {
    title: () => "Practice",

    render() {
      const d = practiceData();
      if (!d.words) {
        return html`
          <div class="page view-enter">
            ${head(d)}
            ${emptyCard()}
          </div>`;
      }
      return html`
        <div class="page view-enter">
          ${head(d)}
          <div class="practice-sections">
            ${today(d)}
            ${ways(d)}
            ${focus(d)}
          </div>
        </div>`;
    },

    actions: {
      "practice-toggle"(el) {
        const pane = el.getAttribute("aria-controls") && document.getElementById(el.getAttribute("aria-controls"));
        const open = el.getAttribute("aria-expanded") === "true";
        el.setAttribute("aria-expanded", String(!open));
        if (pane) pane.hidden = open;
      },
      // The empty page's starter door, mirroring the Library card's
      // seed-starters: no profile yet goes to first run; otherwise
      // seed this level's five starters and stay on the page, re-
      // rendered with words to practise.
      "practice-starters"() {
        if (!VS.profileSet()) { location.hash = "#/start"; return; }
        const result = VS.seedStarters(VS.myLevel());
        if (!result || !result.added.length) {
          VS.toast("Your starter words are already in your library.");
          return;
        }
        VS.app.render();
        VS.toast(VS.msg("{count} starter words are ready.", { count: result.added.length }));
        // The render replaced the button that had focus; land it on
        // the new page's primary action instead of dropping to <body>.
        const first = document.querySelector(".practice-next-btn") || document.querySelector("#practiceTitle");
        if (first) first.focus({ preventScroll: true });
      },
    },
  };
})();
