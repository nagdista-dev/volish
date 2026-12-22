/* views/shelves.js — Shelves: ready-made word shelves to browse and keep.
   ------------------------------------------------------------------
   Two screens share this file, on the Courses pattern:

     #/shelves                 every shelf (a book on the shelf wall:
                               its name, its size, how much of it is
                               already yours), with live search over
                               headwords, shelf titles and Arabic
                               glosses
     #/shelves/<id>            one shelf: every card in full — the
                               same detail a Library card carries —
                               with All / Not yet added / In your
                               library filters, shelf-order or A-Z,
                               and Add per word or Add the whole shelf

   The catalogue is bundled data (app/data/shelves.js, VS_SHELVES)
   read through core/shelves.js (VS.shelves); this file stores
   nothing. Adding copies a card into the learner's own Library
   through VS.store.saveUserWords (the starters pattern) with the
   shelf's name as its tag — from that moment the word is an
   ordinary library word: learned, recalled, tagged and editable
   like any other, and a Pocket twin is cleared so the word never
   waits in two queues. The Arabic gloss on a catalogue card is
   the fourth D-019 home (2026-12-22): bundled catalogue words
   only, through the one shelfArabicLine helper below; a learner's
   word never renders here.
   ------------------------------------------------------------------ */
(function () {
  "use strict";
  const { html, icon } = VS;

  const S = () => VS.shelves;
  let query = "";
  let kindFilter = "all";        // all | level | exam | collection (browse only)
  let shelfFilter = "all";       // all | left | in
  let sortMode = "shelf";        // shelf | az

  /* The fourth D-019 home's one gloss line (tools/check.py pins this
     exact helper; every other .arabic render fails closed). */
  const shelfText = {
    shelfArabicLine: (entry) => entry.arabic ? html`<p class="shelves-arabic" lang="ar" dir="rtl">${entry.arabic}</p>` : "",
  };

  const lvlClass = (level) => {
    const f = String(level || "").charAt(0);
    return f === "A" ? "lvl-a" : f === "B" ? "lvl-b" : f === "C" ? "lvl-c" : "";
  };
  const kindLabel = (shelf) => shelf.kind === "exam"
    ? VS.t("Exam")
    : shelf.kind === "collection" ? VS.t("Collection") : "";
  const shelfHref = (shelf) => "#/shelves/" + encodeURIComponent(shelf.id);
  const progressBar = (added, total, label) => {
    const pct = total ? Math.round((added / total) * 100) : 0;
    return html`
      <div class="progress shelves-progress" role="progressbar" aria-valuemin="0" aria-valuemax="100"
        aria-valuenow="${pct}" aria-label="${label}"><i style="--value:${pct / 100}"></i></div>`;
  };
  const countLine = (added, total) => VS.msg("{added} of {total} in your library", {
    added: added, total: total,
  });

  /* ── Adding ─────────────────────────────────────────────────────── */

  function pocketTwinGone(word) {
    try {
      const list = (VS.store && VS.store.wallet && VS.store.wallet()) || [];
      const hit = list.find((p) => p.id === VS.wordKey(word.word) &&
        (!p.arabic || VS.arKey(p.arabic) === VS.arKey(word.arabic)));
      if (hit && VS.store.walletRemove) VS.store.walletRemove(hit.id);
    } catch (e) { /* the Pocket tidy-up never blocks keeping a word */ }
  }

  function keepEntries(entries, shelf) {
    const res = VS.store.saveUserWords(entries.map((e) => S().toWord(e, shelf)));
    (res.added || []).forEach(pocketTwinGone);
    const added = (res.added || []).length;
    const skipped = (res.skipped || []).length;
    if (added && skipped) {
      VS.toast(VS.msg("{added} added · {skipped} already in your library", {
        added: VS.uiCount(added, "word"), skipped: VS.uiCount(skipped, "word"),
      }));
    } else if (added) {
      VS.toast(VS.msg("{added} added to your library", { added: VS.uiCount(added, "word") }));
    } else {
      VS.toast(VS.t("Already in your library."));
    }
    VS.app.render();
    return res;
  }

  /* Remove a kept word again (the word page's delete pattern: confirm,
     snapshot for Undo, then deleteUserWords). The card turns back
     into an Add card — keeping it again is one tap. */
  async function removeEntry(entry) {
    const found = VS.findSameWord ? VS.findSameWord(entry.word, entry.sense, entry.arabic) : null;
    if (!found || !VS.store.deleteUserWords) return;
    const yes = await VS.confirm({
      title: VS.msg("Remove “{word}” from your library?", { word: entry.word }),
      body: VS.t("Its progress and notes are deleted too. You can undo right after, or add it again from this shelf."),
      confirmLabel: VS.t("Remove"),
      tone: "remove",
    });
    if (!yes) return;
    const snap = VS.store.snapshot ? VS.store.snapshot([found.id]) : null;
    VS.store.deleteUserWords([found.id]);
    VS.toast(VS.msg("“{word}” removed from your library.", { word: entry.word }), snap ? {
      label: VS.t("Undo"),
      run: () => { VS.store.restore(snap); VS.app.render(); },
    } : undefined);
    VS.app.render();
  }

  /* ── Word card (browse search results and the shelf itself) ─────── */

  function wordCard(entry, shelf, index) {
    const found = VS.findSameWord ? VS.findSameWord(entry.word, entry.sense, entry.arabic) : null;
    const gloss = shelfText.shelfArabicLine(entry);
    const lvl = lvlClass(entry.level);
    const footer = found
      ? html`<a class="btn" href="#/word?id=${encodeURIComponent(found.id)}">${icon("check", "icon-sm")}<span>${VS.t("In your library")}</span></a>
        <button class="btn btn-quiet" type="button" data-action="shelf-remove" data-shelf="${shelf.id}" data-index="${index}"
          aria-label="${VS.msg("Remove “{word}” from your library", { word: entry.word })}">${icon("trash", "icon-sm")}<span>${VS.t("Remove")}</span></button>`
      : html`<button class="btn btn-primary" type="button" data-action="shelf-add" data-shelf="${shelf.id}" data-index="${index}">${icon("plus", "icon-sm")}<span>${VS.t("Add to Library")}</span></button>`;
    return html`
      <article class="card shelves-wordcard">
        <div class="shelves-wordcard-head">
          <h3 class="shelves-word">${entry.word}</h3>
          <span class="shelves-word-badges">
            ${entry.level ? html`<span class="badge ${lvl}">${entry.level}</span>` : ""}
            ${entry.type ? html`<span class="badge">${entry.type}</span>` : ""}
          </span>
        </div>
        ${entry.ipa ? html`<p class="shelves-ipa-row"><span class="shelves-ipa">${entry.ipa}</span><button class="speak-btn" type="button" data-action="shelf-hear" data-say="${entry.word}" aria-label="${VS.msg("Hear “{word}”", { word: entry.word })}">${icon("volume", "icon-sm")}</button></p>` : ""}
        ${entry.definition ? html`<p class="shelves-definition">${entry.definition}</p>` : ""}
        ${gloss ? html`<div class="shelves-gloss"><span class="shelves-gloss-label">${VS.t("In Arabic")}</span>${gloss}</div>` : ""}
        ${entry.example ? html`<div class="shelves-example-row"><p class="shelves-example">“${entry.example}”</p><button class="link-btn shelves-hear-sentence" type="button" data-action="shelf-hear" data-say="${entry.example}" aria-label="${VS.t("Hear the sentence")}">${icon("volume", "icon-sm")}<span>${VS.t("Hear the sentence")}</span></button></div>` : ""}
        ${entry.memory ? html`<p class="shelves-memory"><strong>${VS.t("Remember")}</strong><span> — ${entry.memory}</span></p>` : ""}
        ${entry.mistake && entry.mistake.wrong ? html`
          <p class="shelves-mistake"><strong>${VS.t("Avoid")}:</strong> “${entry.mistake.wrong}”<br>
          <strong>${VS.t("Say")}:</strong> “${entry.mistake.right}”${entry.mistake.why ? html` <span class="shelves-mistake-why">${entry.mistake.why}</span>` : ""}</p>` : ""}
        ${Array.isArray(entry.goes) && entry.goes.length ? html`
          <p class="shelves-goes">${entry.goes.map((g) => html`<span class="chip shelves-goes-chip">${g}</span>`)}</p>` : ""}
        <div class="shelves-wordcard-foot">${footer}</div>
      </article>`;
  }

  /* ── Browse (#/shelves) ─────────────────────────────────────────── */

  function shelfCard(shelf) {
    const c = S().counts(shelf);
    const lvl = lvlClass(shelf.level);
    const kind = kindLabel(shelf);
    const complete = c.total > 0 && c.added === c.total;
    return html`
      <a class="card shelves-card ${lvl ? "shelves-card-" + lvl : ""}" href="${shelfHref(shelf)}">
        <span class="shelves-card-spine" aria-hidden="true"></span>
        <span class="shelves-card-body">
          <span class="shelves-card-top">
            <span class="shelves-card-badges">
              ${shelf.level ? html`<span class="badge ${lvl}">${VS.msg("Level {level}", { level: shelf.level })}</span>` : ""}
              ${kind ? html`<span class="badge">${kind}</span>` : ""}
            </span>
            <span class="shelves-card-count">${VS.uiCount(c.total, "word")}</span>
          </span>
          <span class="shelves-card-title">${shelf.title}</span>
          <span class="shelves-card-blurb">${shelf.blurb || ""}</span>
          ${complete
            ? html`<span class="shelves-card-done">${icon("check", "icon-sm")}<span>${VS.t("All in your library")}</span></span>`
            : html`<span class="shelves-card-meta">${c.added
                ? countLine(c.added, c.total)
                : VS.msg("{words} ready to take", { words: VS.uiCount(c.total, "word") })}</span>`}
          ${c.added ? progressBar(c.added, c.total, shelf.title) : ""}
        </span>
      </a>`;
  }

  VS.views.shelves = {
    title: () => "Shelves",

    start() {
      query = "";
      kindFilter = "all";
    },

    render() {
      const totals = S().totals();
      const live = totals.words
        ? VS.msg("{words} on the shelves · {added} in your library", {
            words: VS.uiCount(totals.words, "word"), added: VS.uiCount(totals.added, "word"),
          })
        : "";
      const searching = !!query.trim();
      const groups = searching ? S().search(query) : [];
      const anyHit = groups.some((g) => g.entries.length);
      /* Browse state (ignored while searching, like the Courses
         stage ignores its filters): the kind chips appear only when
         the catalogue spans kinds, and the continue stage is the
         first shelf the learner has partly kept — their own place
         in the catalogue, shown even when a kind filter hides its
         card, and left out of the grid so it never appears twice. */
      const allShelves = S().ordered();
      const kinds = [...new Set(allShelves.map((s) => s.kind))];
      const stage = searching ? null : (allShelves.find((s) => {
        const c = S().counts(s);
        return c.added > 0 && c.left.length > 0;
      }) || null);
      const shown = allShelves.filter((s) => kindFilter === "all" || s.kind === kindFilter);
      const rest = stage ? shown.filter((s) => s.id !== stage.id) : shown;
      const stageCounts = stage ? S().counts(stage) : null;
      const kindChips = [["all", VS.t("All shelves")],
        ["level", VS.t("Levels")], ["exam", VS.t("Exams")], ["collection", VS.t("Collections")]]
        .filter(([k]) => k === "all" || kinds.includes(k));
      return html`
        <div class="page view-enter">
          <header class="page-head">
            <div class="page-head-copy">
              <h1>${VS.t("Shelves")}</h1>
              ${live ? html`<p class="page-desc">${live}</p>` : ""}
            </div>
          </header>
          ${totals.words ? html`
            <div class="shelves-toolbar">
              <label class="form-field shelves-search">
                <input type="search" dir="auto" data-shelves-search value="${query}"
                  placeholder="${VS.t("Search the shelves")}" aria-label="${VS.t("Search the shelves")}"
                  autocomplete="off" spellcheck="false" enterkeyhint="search">
              </label>
            </div>` : ""}
          ${totals.words && kinds.length > 1 && !searching ? html`
            <div class="shelves-kindrow">
              <span class="chip-row shelves-filter-chips" role="group" aria-label="${VS.t("Show")}">
                ${kindChips.map(([k, label]) => html`
                  <button class="chip" type="button" data-action="shelves-kind" data-kind="${k}" aria-pressed="${kindFilter === k}">${label}</button>`)}
              </span>
            </div>` : ""}
          ${stage ? html`
            <section class="shelves-continue" aria-labelledby="shelvesContinueTitle">
              <p class="shelves-continue-kicker">${VS.t("Continue")}</p>
              <h2 class="shelves-continue-title" id="shelvesContinueTitle">${stage.title}</h2>
              <p class="shelves-continue-line">${countLine(stageCounts.added, stageCounts.total)}</p>
              ${progressBar(stageCounts.added, stageCounts.total, stage.title)}
              <p class="shelves-continue-actions"><a class="btn shelves-continue-btn" href="${shelfHref(stage)}">${icon("play", "icon-sm")}<span>${VS.t("Continue shelf")}</span></a></p>
            </section>` : ""}
          ${!totals.words ? html`
            <div class="empty system-state shelves-empty">
              <h2>${VS.t("The shelves are empty for now")}</h2>
              <p>${VS.t("New shelves arrive one at a time — your own words always work.")}</p>
              <div class="empty-actions">
                <a class="btn btn-primary" href="#/add">${VS.t("Add your own word")}</a>
                <a class="btn" href="#/library">${VS.t("Go to Library")}</a>
              </div>
            </div>` : searching ? (anyHit ? html`
            <div class="shelves-results">
              ${groups.filter((g) => g.entries.length).map((g) => html`
                <section class="shelves-group" aria-labelledby="shelfGroup-${g.shelf.id}">
                  <h2 class="shelves-group-title" id="shelfGroup-${g.shelf.id}"><a href="${shelfHref(g.shelf)}">${g.shelf.title}</a></h2>
                  <div class="shelves-wordlist">
                    ${g.entries.map((e) => wordCard(e, g.shelf, S().entries(g.shelf).indexOf(e)))}
                  </div>
                </section>`)}
            </div>` : html`
            <div class="empty system-state shelves-empty">
              <h2>${VS.t("No matches on the shelves")}</h2>
              <p>${VS.msg("No word on the shelves matches “{query}”.", { query: query.trim() })}</p>
              <p>${VS.t("Try another spelling, or search in Arabic.")}</p>
              <div class="empty-actions">
                <button class="btn" type="button" data-action="shelves-clear">${VS.t("Clear the search")}</button>
                <a class="btn btn-primary" href="#/add">${VS.t("Add it yourself")}</a>
              </div>
            </div>`) : html`
            <div class="shelves-grid">
              ${rest.map((s) => shelfCard(s))}
            </div>`}
        </div>`;
    },

    mount(root) {
      const input = root && root.querySelector ? root.querySelector("[data-shelves-search]") : null;
      if (!input) return;
      let timer = null;
      input.addEventListener("input", () => {
        const value = input.value;
        if (timer) clearTimeout(timer);
        timer = setTimeout(() => {
          query = value;
          VS.app.render();
          const again = document.querySelector("[data-shelves-search]");
          if (again) {
            again.focus();
            const end = again.value.length;
            if (again.setSelectionRange) again.setSelectionRange(end, end);
          }
        }, 250);
      });
    },

    actions: {
      "shelves-kind"(el) {
        kindFilter = el.dataset.kind || "all";
        VS.app.render();
      },
      "shelves-clear"() {
        query = "";
        VS.app.render();
        const again = document.querySelector("[data-shelves-search]");
        if (again) again.focus();
      },
      "shelf-hear"(el) {
        if (VS.speech && VS.speech.say) VS.speech.say(el.dataset.say, el);
      },
      "shelf-add"(el) {
        const shelf = S().byId(el.dataset.shelf);
        const entry = shelf ? S().entries(shelf)[Number(el.dataset.index)] : null;
        if (entry && shelf) keepEntries([entry], shelf);
      },
      "shelf-remove"(el) {
        const shelf = S().byId(el.dataset.shelf);
        const entry = shelf ? S().entries(shelf)[Number(el.dataset.index)] : null;
        if (entry) removeEntry(entry);
      },
    },
  };

  /* ── One shelf (#/shelves/<id>) ─────────────────────────────────── */

  VS.views.shelf = {
    title: (params) => {
      const shelf = params && params.id ? S().byId(params.id) : null;
      return shelf ? shelf.title : "Shelves";
    },

    start() {
      shelfFilter = "all";
      sortMode = "shelf";
    },

    render(params) {
      const shelf = params && params.id ? S().byId(params.id) : null;
      if (!shelf) {
        return html`
          <div class="page view-enter">
            <div class="empty system-state shelves-empty">
              <h1>${VS.t("That shelf isn't here")}</h1>
              <p>${VS.t("The link may have a typo, or the shelf moved. Your words are safe on this device — nothing was lost.")}</p>
              <div class="empty-actions">
                <a class="btn btn-primary" href="#/shelves">${VS.t("All shelves")}</a>
                <a class="btn" href="#/library">${VS.t("Go to Library")}</a>
              </div>
            </div>
          </div>`;
      }
      const c = S().counts(shelf);
      const lvl = lvlClass(shelf.level);
      const kind = kindLabel(shelf);
      let rows = S().entries(shelf).map((e, i) => ({ e, i }));
      if (shelfFilter === "left") rows = rows.filter((r) => !S().inLibrary(r.e));
      if (shelfFilter === "in") rows = rows.filter((r) => S().inLibrary(r.e));
      if (sortMode === "az") rows = rows.slice().sort((a, b) => String(a.e.word).localeCompare(String(b.e.word)));
      const allIn = c.total > 0 && c.left.length === 0;
      return html`
        <div class="page view-enter">
          <p class="shelves-back"><a class="link-btn" href="#/shelves">${icon("arrow-left", "icon-sm")}<span>${VS.t("All shelves")}</span></a></p>
          <header class="page-head">
            <div class="page-head-copy">
              <h1>${shelf.title}</h1>
              <p class="page-desc">${countLine(c.added, c.total)}</p>
            </div>
            <div class="page-head-actions">
              ${allIn
                ? html`<a class="btn btn-primary" href="#/new/cards">${VS.t("Learn them")}</a>`
                : html`<button class="btn btn-primary" type="button" data-action="shelf-add-all" data-shelf="${shelf.id}" ${c.left.length ? "" : "disabled"}>${icon("plus", "icon-sm")}<span>${VS.t("Add the whole shelf")}</span></button>`}
            </div>
          </header>
          ${shelf.blurb ? html`<p class="shelves-blurb">${shelf.blurb}</p>` : ""}
          <p class="shelves-badges">
            ${shelf.level ? html`<span class="badge ${lvl}">${VS.msg("Level {level}", { level: shelf.level })}</span>` : ""}
            ${kind ? html`<span class="badge">${kind}</span>` : ""}
          </p>
          ${progressBar(c.added, c.total, shelf.title)}
          <div class="shelves-toolbar shelves-toolbar-detail">
            <span class="chip-row shelves-filter-chips" role="group" aria-label="${VS.t("Show")}">
              ${[["all", VS.t("All")], ["left", VS.t("Not yet added")], ["in", VS.t("In your library")]].map(([k, label]) => html`
                <button class="chip" type="button" data-action="shelf-filter" data-filter="${k}" aria-pressed="${shelfFilter === k}">${label}</button>`)}
            </span>
            <span class="chip-row shelves-filter-chips" role="group" aria-label="${VS.t("Order")}">
              ${[["shelf", VS.t("Shelf order")], ["az", VS.t("A to Z")]].map(([k, label]) => html`
                <button class="chip" type="button" data-action="shelf-sort" data-sort="${k}" aria-pressed="${sortMode === k}">${label}</button>`)}
            </span>
          </div>
          ${rows.length ? html`
            <div class="shelves-wordlist">
              ${rows.map((r) => wordCard(r.e, shelf, r.i))}
            </div>` : html`
            <div class="empty system-state shelves-empty">
              <h2>${shelfFilter === "in" ? VS.t("None of this shelf is in your library yet") : VS.t("Nothing left to add")}</h2>
              <p>${shelfFilter === "in"
                ? VS.t("Use Add to Library on any card above — or add the whole shelf in one go.")
                : VS.t("Every card on this shelf is already in your library.")}</p>
              <div class="empty-actions">
                ${allIn
                  ? html`<a class="btn btn-primary" href="#/new/cards">${VS.t("Learn them")}</a>`
                  : html`<button class="btn" type="button" data-action="shelf-filter" data-filter="all">${VS.t("Show all words")}</button>`}
                <a class="btn" href="#/library">${VS.t("Go to Library")}</a>
              </div>
            </div>`}
        </div>`;
    },

    actions: {
      "shelf-hear"(el) {
        if (VS.speech && VS.speech.say) VS.speech.say(el.dataset.say, el);
      },
      "shelf-add"(el) {
        const shelf = S().byId(el.dataset.shelf);
        const entry = shelf ? S().entries(shelf)[Number(el.dataset.index)] : null;
        if (entry && shelf) keepEntries([entry], shelf);
      },
      "shelf-remove"(el) {
        const shelf = S().byId(el.dataset.shelf);
        const entry = shelf ? S().entries(shelf)[Number(el.dataset.index)] : null;
        if (entry) removeEntry(entry);
      },
      "shelf-filter"(el) {
        shelfFilter = el.dataset.filter || "all";
        VS.app.render();
      },
      "shelf-sort"(el) {
        sortMode = el.dataset.sort || "shelf";
        VS.app.render();
      },
      async "shelf-add-all"(el) {
        const shelf = S().byId(el.dataset.shelf);
        if (!shelf) return;
        const left = S().counts(shelf).left;
        if (!left.length) return;
        const ok = await VS.confirm({
          title: VS.t("Add this shelf to your library?"),
          body: VS.t("Added words join your daily new-words queue at your daily pace. Words already in your library are skipped."),
          confirmLabel: VS.t("Add shelf"),
          tone: "go",
          icon: "plus",
        });
        if (ok) keepEntries(left, shelf);
      },
    },
  };
})();
