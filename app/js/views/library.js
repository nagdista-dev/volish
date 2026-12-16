/* views/library.js — the Library: every word you keep, and what to do with it.
   ------------------------------------------------------------------
   Its own page at #/library (Home is the dashboard, views/home.js).
   Rebuilt for screen-rebuilds item 2: find, filter and open words without
   friction at every width (docs/design/home-and-layout.md → The Library).

   Top to bottom: the title and the numbers, then the finding tools in the
   order a learner reaches for them — search (the rail's search from
   1024px, live here too), Filters, the status tabs — then one results
   line (how many match, Sort) with every active filter as a chip you can
   remove, then the words: a column list on a wide page, one small card
   per word on a narrow one, and a footer that loads more.

   Search English, Arabic, definitions, examples, tags and your notes.
   Filter by status, level, type, memory box, when you added it, how common
   it is, tag, notes, tricky words, sound and usage traps; sort nine ways.
   Then act on exactly that list: practise it, print it, export it, reset
   it, or delete it.

   The filters live in the address (#/library?status=learning&tag=IELTS),
   via core/filters.js — so a list can be bookmarked, and every activity
   started from here works on the same words (#/pick/quiz?…).
   ------------------------------------------------------------------ */
(function () {
  "use strict";
  const { html, icon } = VS;
  const PAGE = 60;
  const F = VS.filters;

  let f = F.parse("");
  let limit = PAGE;
  let lastLimitQuery = null;   // the query `limit` belongs to: re-entering with the same filters keeps a grown list
  let panelOpen = false;

  const words = () => F.apply(VS.allWords(), f);
  const query = () => F.query(f);

  /* A list length worth keeping: a whole number of pages between one page
     and 600. Anything else (a stale save, a hand-edited record) is one page. */
  function validLimit(v) {
    if (typeof v !== "number" || !isFinite(v)) return PAGE;
    const clamped = Math.min(600, Math.max(PAGE, v));
    return Math.max(PAGE, Math.floor(clamped / PAGE) * PAGE);
  }
  /* Same filters as the list on screen: keep its length. A new query after
     a reload: the length saved with that exact signature, if sane. Else one
     page, exactly as a fresh visit today. Pure, so it can be pinned in tests. */
  function limitFor(q, lastQ, lastLimit, recLimit) {
    if (q === lastQ) return validLimit(lastLimit);
    return validLimit(recLimit);
  }
  VS._browse = Object.assign(VS._browse || {}, { limitFor, validLimit });
  const pickHref = (mode) => "#/pick/" + mode + (query() ? "?" + query() : "");

  /* Status has its own tabs; the badge on Filters counts only the advanced
     filters hiding in the sheet. */
  const advanced = () => Object.keys(F.DEFAULTS)
    .filter((k) => !["q", "sort", "status"].includes(k) && f[k] && f[k] !== F.DEFAULTS[k]).length;

  /** Keep the address in step with the filters, without a new history entry. */
  function syncAddress() {
    const q = query();
    VS.replaceAddress("#/library" + (q ? "?" + q : ""));
  }

  /* Browse state (decision 9): the scroll place and list length for this
     exact filter signature, so back, a tab return and a refresh land where
     the learner left off. scrollRestore computes its target as the anchor's
     document top PLUS dy, so dy is minus the anchor's viewport top at save:
     restoring puts the same row back at the same height on screen. The
     signature is read from the live filters, so a place saved after an
     in-session filter change lands under the new signature, not the old. */
  let browseScrollHandler = null, browseRestoreBusy = false, browsePendingRestore = false;
  const browseSig = () => {
    try { return VS.sessions && VS.sessions.sigBrowse ? VS.sessions.sigBrowse("library", { query: query() }) : null; }
    catch (e) { return null; }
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
    if (window.scrollY > 0) {
      for (const el of VS.$$(".lib-row")) {
        const r = el.getBoundingClientRect();
        if (r && r.bottom > 90 && r.top < window.innerHeight && el.dataset.id) {
          anchor = { sel: "data-id", key: el.dataset.id, dy: -Math.round(r.top) };
          break;
        }
      }
    }
    VS.sessions.scrollSave(sig, { y: window.scrollY, anchor, dy: anchor ? anchor.dy : 0, limit });
  }
  /* Trailing-edge capture (core/sessions.js): the last position is never
     dropped when scrolling stops inside the window. */
  const browseCapture = VS.sessions && VS.sessions.trailingCapture ? VS.sessions.trailingCapture(captureBrowse, 200) : null;
  if (browseCapture && VS.sessions.registerScrollCapture) VS.sessions.registerScrollCapture(browseCapture.flush);
  function browseThrottled() { if (browseCapture) browseCapture.call(); else captureBrowse(); }
  function browseFinder(anchor) {
    if (!anchor || anchor.sel !== "data-id" || anchor.key == null) return null;
    return document.querySelector('.lib-row[data-id="' + CSS.escape(String(anchor.key)) + '"]');
  }

  function select(name, label, options) {
    return html`<label class="form-field"><span>${VS.t(label)}</span>
      <select data-filter="${name}">${options.map(([v, l]) => html`<option value="${v}" ${f[name] === v ? VS.raw("selected") : ""}>${VS.t(l)}</option>`)}</select></label>`;
  }
  function toggle(name, label) {
    return html`<label class="check"><input type="checkbox" data-filter="${name}" ${f[name] ? VS.raw("checked") : ""}><span>${VS.t(label)}</span></label>`;
  }

  /* The sort control's display names: the comp's "Recently added" first,
     the rest following the app's own words. */
  const SORT_LABELS = Object.assign({}, F.SORTS, { newest: "Recently added", oldest: "Oldest first" });

  /* Advanced filters: a sheet, because on a phone a 500px form would push
     the words off the screen. Filters apply to the list underneath while
     it is open; the footer shows how many words match. */
  function panel() {
    const all = VS.allWords();
    const types = [...new Set(all.map((w) => w.type))].sort();
    const levels = [...new Set(all.map((w) => w.level).filter(Boolean))].sort();
    const tags = VS.allTags();
    const n = words().length;
    const boxOpts = [["all", "Any time"]].concat(F.BOXES.map((b, i) => [String(i), i ? VS.msg("{box} (step {n} of 6)", { box: VS.t(b), n: i }) : VS.t("Not studied yet")]));
    return html`
      <dialog class="sheet filter-sheet" id="libPanel" aria-labelledby="filtersTitle">
        <div class="sheet-head">
          <h2 id="filtersTitle">Filters</h2>
          <button class="icon-btn" type="button" data-action="lib-panel-close" aria-label="Close filters">${icon("x")}</button>
        </div>
        <div class="sheet-body filter-body">
          <!-- Three steps instead of eleven controls at once: sort, the four everyday
               "show only" choices, then everything else behind one row. -->
          <div class="lib-panel-grid">
            ${select("sort", "Sort", Object.entries(SORT_LABELS))}
            ${tags.length ? select("tag", "Tag", [["all", "All tags"]].concat(tags.map((t) => [t.tag, "#" + t.tag + " (" + t.count + ")"]), [["none", "No tag"]])) : ""}
          </div>
          <p class="filter-group-title">Show only</p>
          <div class="lib-toggles">
            ${toggle("note", "With my notes")}
            ${toggle("tricky", "Tricky words")}
            ${toggle("trap", "Sound traps")}
            ${toggle("usage", "Usage traps")}
          </div>
          <details class="filter-more" ${["level", "type", "box", "added", "freq"].some((k) => f[k] !== "all") ? VS.raw("open") : ""}>
            <summary>${icon("chevron-right", "icon-sm filter-more-chev")} More filters</summary>
            <div class="lib-panel-grid">
              ${select("box", "Comes back in", boxOpts)}
              ${select("added", "Added", Object.entries(F.ADDED))}
              ${select("freq", "How common", [["all", "Any"], ["5", "Top 1,000"], ["4", "Top 3,000"], ["3", "Top 6,000"], ["2", "Top 12,000"], ["1", "Uncommon"], ["0", "Rare"]])}
              ${select("type", "Type", [["all", "All types"]].concat(types.map((t) => [t, t])))}
              ${levels.length ? select("level", "Level", [["all", "All levels"], ["A", "A1–A2"], ["B", "B1–B2"], ["C", "C1–C2"]].concat(levels.map((l) => [l, l]), [["none", "No level"]])) : ""}
            </div>
          </details>
        </div>
        <div class="sheet-foot filter-foot">
          <button class="btn btn-quiet" type="button" data-action="lib-clear" ${F.active(f) || f.q ? "" : VS.raw("disabled")}>Clear all</button>
          <button class="btn btn-primary" type="button" data-action="lib-panel-done">
            Show <span data-filter-count aria-live="polite">${n}</span> <span data-filter-noun>${VS.isAr() && n === 2 ? VS.t("count:word:two:acc") : nounOf(n)}</span>
          </button>
        </div>
      </dialog>`;
  }

  /* What you can do with the list you're looking at. Practise is the one
     obvious door; everything else (share, print, export, reset, delete)
     lives behind the quiet dots beside it. */
  function actions(list) {
    const n = list.length;
    const started = list.filter((w) => VS.store.status(w.id) !== "new").length;
    // Each way to practise says what it asks of you, so the choice is quick.
    const modes = [["cards", "Cards", "Flip and recall", "cards"], ["quiz", "Quiz", "Pick the answer", "quiz"],
      ["spell", "Spell", "Hear it, type it", "spell"], ["match", "Match", "Pair them up", "match"], ["write", "Use it", "In a sentence", "pen"]]
      .concat(VS.listen && VS.listen.supported ? [["speak", "Speak", "Say it aloud", "mic"]] : [])
      .filter(([m]) => !(m === "match" && n < 2));
    if (!n) return "";
    return html`
      <div class="lib-actions">
        <details class="lib-more lib-practise-more">
          <summary class="btn lib-practise" aria-expanded="false">${icon("play", "icon-sm")}Practise ${icon("chevron-right", "icon-sm lib-chev")}</summary>
          <div class="lib-more-menu lib-modes-menu">
            <p class="lib-menu-head">${n === 1 ? VS.t("Practise this word") : VS.msg("Practise these {words}", { words: VS.uiCount(n, "word") })}</p>
            <div class="lib-modes">
              ${modes.map(([m, l, hint, ico]) => html`<a class="lib-mode" href="${pickHref(m)}">
                <span class="lib-mode-ico">${icon(ico, "icon-sm")}</span><b>${VS.t(l)}</b><small>${VS.t(hint)}</small></a>`)}
            </div>
          </div>
        </details>
        <details class="lib-more lib-more-actions">
          <summary class="icon-btn lib-more-btn" aria-expanded="false" aria-label="More actions for this list" title="More actions">${icon("more", "icon-sm")}</summary>
          <div class="lib-more-menu">
            <p class="lib-menu-head">${VS.uiCount(n, "word")}</p>
            <a class="btn btn-quiet" href="#/share${query() ? "?" + query() : ""}">${icon("share", "icon-sm")} Share these words</a>
            <a class="btn btn-quiet" href="#/print/pick${query() ? "?" + query() : ""}">${icon("print", "icon-sm")} Print or PDF</a>
            <button class="btn btn-quiet" type="button" data-action="lib-export">${icon("book", "icon-sm")} Export CSV</button>
            <hr class="lib-menu-sep">
            ${started ? html`<button class="btn btn-quiet" type="button" data-action="lib-reset">${icon("review", "icon-sm")} Reset progress</button>` : ""}
            <button class="btn btn-danger-quiet" type="button" data-action="lib-delete">${icon("x", "icon-sm")} ${VS.msg("Delete {words}", { words: VS.uiCount(n, "word") })}</button>
          </div>
        </details>
      </div>`;
  }

  /* The keys that can become a chip: the search and every advanced filter.
     Status has its own tabs and sort its own select, so neither is one. */
  const CHIP_KEYS = ["q", "tag", "level", "type", "box", "added", "freq", "note", "tricky", "trap", "usage"];
  const chipLabel = (k) => {
    const t = F.describe(Object.assign({}, F.DEFAULTS, { [k]: f[k] }));
    return k === "q" || k === "tag" ? t : t.charAt(0).toUpperCase() + t.slice(1);
  };
  const activeKeys = () => CHIP_KEYS.filter((k) => (k === "q" ? f.q.trim() : f[k] && f[k] !== F.DEFAULTS[k]));

  /* What narrows the list right now, each one a chip that removes itself:
     a filter hidden in the sheet is never invisible on the page. */
  function chips() {
    const keys = activeKeys();
    if (!keys.length) return "";
    return html`
      <div class="lib-chips" role="group" aria-label="Active filters">
        ${keys.map((k) => {
          const label = chipLabel(k);
          return html`<button class="chip lib-chip" type="button" data-action="lib-unfilter" data-key="${k}"
            data-nav-id="lib-chip-${k}" aria-label="${VS.msg("Remove {what}", { what: k === "q" ? VS.msg("the search {label}", { label }) : VS.msg("the filter {label}", { label }) })}">
            <span class="lib-chip-text" dir="auto">${label}</span>${icon("x", "icon-sm")}</button>`;
        })}
        ${keys.length + (f.status !== "all" ? 1 : 0) > 1
          ? html`<button class="link-btn lib-clear-all" type="button" data-action="lib-clear">Clear all</button>` : ""}
      </div>`;
  }

  /* The count noun alone (no numeral): "words" / "word" / كلمات / كلمتان.
     Arabic duals carry their own "two", so they replace the numeral. */
  function nounOf(n) {
    const s = VS.uiCount(n, "word");
    const num = String(n);
    return s.startsWith(num + " ") ? s.slice(num.length + 1) : s;
  }
  function boldCount(n) {
    if (VS.isAr() && !VS.uiCount(n, "word").startsWith(String(n) + " "))
      return "<b>" + VS.escape(VS.uiCount(n, "word")) + "</b>";
    return "<b>" + n + "</b> " + VS.escape(nounOf(n));
  }

  /* One line that answers "how many?" for the list on screen. */
  function countText(list) {
    const total = VS.allWords().length;
    if (list.length === total) return html`${VS.raw(boldCount(total))}`;
    const shown = "<b>" + list.length + "</b>";
    const ofTotal = VS.isAr() && total === 2
      ? VS.msg("{shown} of {total}", { shown, total: "<b>" + VS.escape(VS.uiCount(2, "word")) + "</b>" })
      : VS.msg("{shown} of {total}", { shown, total: "<b>" + total + "</b>" }) + " " + VS.escape(nounOf(total));
    return html`${VS.raw(ofTotal)}`;
  }

  /* The tools are always here (P1): status tabs, search, filters and
     Practise render from the first word. */
  function results() {
    const list = words();
    const shown = list.slice(0, limit);
    if (!list.length) {
      const q = f.q.trim();
      const others = F.active(f) - (f.status !== "all" ? 1 : 0);
      // Only a status tab narrows the list: say what that tab is waiting for.
      if (!q && !others && f.status !== "all") {
        const due = f.status === "due";
        const emptyNoun = f.status === "new" ? VS.t("new words")
          : f.status === "learning" ? VS.t("words being learned")
          : f.status === "mastered" ? VS.t("Mastered words")
          : VS.t(F.STATUS[f.status].toLowerCase() + " words");
        return html`<div class="empty lib-empty" role="status">
          <h2>${due ? "Nothing is due today" : VS.msg("No {noun} yet", { noun: emptyNoun })}</h2>
          <p>${VS.t(due ? "Every word is on schedule. Recall brings them back on their day."
            : f.status === "new" ? "Every word you added has been studied at least once."
            : "Words move here as you practise them.")}</p>
          <div class="row empty-actions">
            <button class="btn" type="button" data-action="lib-status" data-value="all">Show all words</button>
          </div></div>`;
      }
      return html`<div class="empty lib-empty" role="status">
        <h2>${q ? html`No words match “<span dir="auto">${q}</span>”` : "No words match these filters"}</h2>
        <p>${VS.t(q && (others || f.status !== "all") ? "Try another spelling, or remove a filter above."
          : q ? "Try another spelling, or search in Arabic or for a tag."
          : "Remove a filter above to see more words.")}</p>
        <div class="row empty-actions">
          <button class="btn" type="button" data-action="lib-clear">${q && !others && f.status === "all" ? "Clear the search" : "Show all words"}</button>
          <a class="btn btn-quiet" href="#/add">${icon("plus", "icon-sm")} Add words</a>
        </div></div>`;
    }
    return html`
      <div class="lib-table">
        <div class="lib-table-head" aria-hidden="true">
          <span>Word</span><span>Meaning and example</span><span>Level</span><span>Type</span><span>Frequency</span><span>Status</span><span></span>
        </div>
        ${shown.map((w) => VS.ui.libraryWordRow(w))}
        ${list.length > shown.length ? html`
        <div class="lib-table-foot">
          <p>${VS.raw(VS.msg("Showing {shown} of {total}", { shown: "<b>" + shown.length + "</b>", total: "<b>" + list.length + "</b>" }))}</p>
          <button class="btn lib-load-more" type="button" data-action="lib-more">${VS.msg("Show {n} more", { n: Math.min(PAGE, list.length - shown.length) })}<span class="hint"> ${VS.msg("· {n} left", { n: list.length - shown.length })}</span></button>
        </div>` : ""}
      </div>`;
  }

  /* Status is the everyday filter, so it stays on the page as one row of
     tabs — All, New, Learning, Mastered (and Due when anything is due). */
  function statusTabs(s) {
    const counts = { all: s.total, new: s.new, learning: s.learning, mastered: s.mastered, due: s.due };
    const order = ["all", "new", "learning", "mastered", "due"];
    return html`
      <div class="lib-tabs" role="group" aria-label="Filter by status">
        ${order
          .filter((v) => v !== "due" || counts[v] || f.status === "due")
          .map((v) => html`
          <button class="lib-tab" type="button" data-action="lib-status" data-value="${v}" aria-pressed="${f.status === v}">
            <span>${VS.t(F.STATUS[v])}</span><span class="lib-tab-n">${counts[v]}</span>
          </button>`)}
      </div>`;
  }

  function updateFilterButton() {
    const btn = VS.$('[data-action="lib-panel"]');
    if (!btn) return;
    btn.setAttribute("aria-expanded", String(panelOpen));
    const pill = VS.$("[data-filter-pill]", btn);
    const n = advanced();
    if (pill) { pill.textContent = n; pill.hidden = !n; }
    btn.setAttribute("aria-label", n ? VS.msg("Filters, {n} on", { n }) : VS.t("Filters"));
  }

  function updatePanelCount() {
    const num = VS.$("[data-filter-count]");
    const noun = VS.$("[data-filter-noun]");
    if (num) num.textContent = words().length;
    if (noun) noun.textContent = VS.isAr() && words().length === 2 ? VS.t("count:word:two:acc") : nounOf(words().length);
  }

  /* One sentence for the persistent live status (below): the visible
     count is rebuilt per keystroke inside #libResults, so announcements
     ride a node that is never replaced. */
  const countLine = () => {
    const d = F.describe(f);
    return VS.uiCount(words().length, "word") + (d ? " — " + d : "");
  };

  function refreshResults() {
    const list = words();
    const box = VS.$("#libResults");
    if (box) box.innerHTML = String(results());
    const acts = VS.$("[data-lib-actions]");
    if (acts) acts.innerHTML = String(actions(list));
    const count = VS.$("#libCount");
    if (count) count.innerHTML = String(countText(list));
    const chipBox = VS.$("[data-lib-chips]");
    if (chipBox) chipBox.innerHTML = String(chips());
    const status = VS.$("[data-lib-status]");
    if (status) status.textContent = countLine();
  }

  /** Put the search text in both fields: the page's own and the rail's. */
  function syncSearchFields() {
    ["#libSearch", "#navSearch"].forEach((sel) => {
      const el = VS.$(sel);
      if (el && document.activeElement !== el && el.value !== f.q) el.value = f.q;
    });
  }

  VS.views.library = {
    title: () => "Library",

    start(p) {
      f = F.parse(p.query);
      // An emptied library has no list to honour a stale query — drop it
      // from the address instead of letting ?q= ride along forever.
      if (!VS.allWords().length && query()) { f = F.parse(""); syncAddress(); }
      const q = query();
      const rec = browseRecord(browseSig());
      limit = limitFor(q, lastLimitQuery, limit, rec ? rec.limit : null);
      lastLimitQuery = q;
      browsePendingRestore = !!rec;
      panelOpen = false;
    },

    render() {
      const s = VS.store.statsFor(VS.allWords());
      const on = advanced();
      if (!s.total) {
        // A library emptied by hand, or a direct visit that skipped setup:
        // one compact way back in, not a marketing page.
        return html`
          <div class="page lib-page view-enter">
            <header class="page-head">
              <div class="page-head-copy"><h1 id="libTitle">Library</h1></div>
              <div class="page-head-actions lib-page-actions"><a class="btn btn-primary lib-add" href="#/add">${icon("plus", "icon-sm")} Add words</a></div>
            </header>
            <section class="empty empty-home" aria-labelledby="emptyHomeTitle">
              <span class="empty-home-ico" aria-hidden="true">${icon("cards")}</span>
              <h2 id="emptyHomeTitle">Start with five words</h2>
              <p>Add your first word, or let VOLISH fill your library with five complete cards for your level.</p>
              <div class="row empty-actions">
                <a class="btn btn-primary" href="#/add">${icon("plus")} Add a word</a>
                <button class="btn" type="button" data-action="seed-starters">${icon("sparkles")} Get 5 starter words</button>
              </div>
              <p class="hint">Starter cards are real words — edit or delete them like any other.</p>
            </section>
          </div>`;
      }
      return html`
        <div class="page lib-page view-enter">
          <header class="page-head">
            <div class="page-head-copy">
              <h1 id="libTitle">Library</h1>
            </div>
            <div class="page-head-actions lib-page-actions">
              <div data-lib-actions>${actions(words())}</div>
              <a class="btn btn-primary lib-add" href="#/add">${icon("plus", "icon-sm")} Add words</a>
            </div>
          </header>

          <section class="lib-section" aria-labelledby="libTitle">
            <!-- Find first: search, then Filters, then the status tabs, with
                 the active filters as chips under them. Below 1024px search
                 leads the page; from 1024px the rail's search is the field
                 and the bar is Filters + tabs, kept in reach. -->
            <div class="lib-controls">
              <label class="field lib-search-field">
                ${icon("search", "icon-sm")}
                <span class="sr-only">Search the library</span>
                <input dir="auto" type="search" id="libSearch" value="${f.q}" placeholder="Search your words" autocomplete="off"
                       spellcheck="false" enterkeyhint="search"
                       aria-label="Search English, Arabic, definitions, examples, tags and your notes"/>
              </label>
              <button class="btn lib-filter-btn" type="button" data-action="lib-panel" aria-expanded="${panelOpen}" aria-controls="libPanel"
                      aria-label="${on ? VS.msg("Filters, {n} on", { n: on }) : VS.t("Filters")}">
                ${icon("settings", "icon-sm")}<span class="lib-filter-label">Filters</span><span class="pill" data-filter-pill ${on ? "" : VS.raw("hidden")}>${on}</span>
              </button>
              ${statusTabs(s)}
            </div>
            ${panel()}

            <div data-lib-chips>${chips()}</div>
            <div class="lib-summary">
              <p class="lib-count" id="libCount">${countText(words())}</p>
              <label class="pick lib-sort-field"><span>Sort</span>
                <select data-filter="sort" aria-label="Sort the list">
                  ${Object.entries(SORT_LABELS).map(([v, l]) => html`<option value="${v}" ${f.sort === v ? VS.raw("selected") : ""}>${VS.t(l)}</option>`)}
                </select>
              </label>
            </div>

            <p class="sr-only" aria-live="polite" data-lib-status>${countLine()}</p>
            <div id="libResults">${results()}</div>
          </section>
        </div>`;
    },

    mount(root) {
      if (browseScrollHandler) { window.removeEventListener("scroll", browseScrollHandler); browseScrollHandler = null; }
      if (browseCapture) browseCapture.reset();
      browseScrollHandler = browseThrottled;
      window.addEventListener("scroll", browseScrollHandler, { passive: true });
      const restoring = browsePendingRestore;
      browsePendingRestore = false;
      if (restoring && VS.sessions && VS.sessions.scrollRestore) {
        browseRestoreBusy = true;
        const done = () => { browseRestoreBusy = false; };
        try { Promise.resolve(VS.sessions.scrollRestore(browseSig(), browseFinder)).then(done, done); }
        catch (e) { done(); }
      }
      // Coming back from a word page: land the keyboard on the row that
      // opened it (VS.openWordCard left its id; consumed once, here).
      if (VS._wordReturnFocusId) {
        const rid = VS._wordReturnFocusId;
        VS._wordReturnFocusId = null;
        const rowBtn = VS.$('[data-action="word-open"][data-id="' + CSS.escape(String(rid)) + '"]', root);
        if (rowBtn) rowBtn.focus({ preventScroll: true });
      }
      const search = VS.$("#libSearch", root);
      if (search) {
        search.addEventListener("input", () => { f.q = search.value; limit = PAGE; lastLimitQuery = query(); syncAddress(); refreshResults(); });
        // Enter on a phone keyboard closes it, so the matches are in view.
        search.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); search.blur(); } });
      }

      const panel = VS.$("#libPanel", root);
      if (panel) {
        if (panelOpen && !panel.open) panel.showModal();
        else if (!panelOpen && panel.open) panel.close();
        panel.addEventListener("close", () => {
          panelOpen = false;
          const btn = VS.$('[data-action="lib-panel"]', root);
          if (btn) btn.setAttribute("aria-expanded", "false");
          // Opening re-rendered the page and destroyed the invoker node
          // native focus-restore targets: if focus fell to <body>, put it
          // back on the Filters button explicitly.
          if (btn && document.activeElement === document.body) btn.focus({ preventScroll: true });
        });
        // A tap on the dimmed backdrop closes the sheet, like every native one.
        panel.addEventListener("click", (e) => { if (e.target === panel) panel.close(); });
      }
    },

    leave() {
      captureBrowse();
      if (browseCapture) browseCapture.cancel();
      if (browseScrollHandler) { window.removeEventListener("scroll", browseScrollHandler); browseScrollHandler = null; }
    },

    actions: {
      "lib-panel"() { panelOpen = true; VS.app.render(); },
      "lib-panel-close"() {
        const p = VS.$("#libPanel");
        if (p && p.open) p.close(); else { panelOpen = false; VS.app.render(); }
      },
      "lib-panel-done"() {
        const p = VS.$("#libPanel");
        if (p && p.open) p.close(); else { panelOpen = false; VS.app.render(); }
      },
      "lib-status"(el) { f.status = el.dataset.value; limit = PAGE; lastLimitQuery = query(); syncAddress(); VS.app.render(); },
      "lib-clear"() {
        // Keep the learner's sort: clearing narrows nothing, it is not a reset.
        const sort = f.sort;
        f = F.parse(""); f.sort = sort;
        limit = PAGE; lastLimitQuery = query(); panelOpen = false; syncAddress(); syncSearchFields(); VS.app.render();
        const search = VS.$("#libSearch");
        if (search && search.offsetParent !== null) search.focus({ preventScroll: true });
      },
      /* Remove one chip's filter in place; keyboard focus moves to the
         chip that takes its place, or back to the search / Filters. */
      "lib-unfilter"(el) {
        const k = el.dataset.key;
        if (!CHIP_KEYS.includes(k)) return;
        const keys = activeKeys();
        const next = keys[keys.indexOf(k) + 1] || keys[keys.indexOf(k) - 1];
        f[k] = F.DEFAULTS[k];
        limit = PAGE; lastLimitQuery = query(); syncAddress(); syncSearchFields();
        refreshResults(); updateFilterButton();
        const target = (next && next !== k && VS.$('[data-action="lib-unfilter"][data-key="' + next + '"]'))
          || (k === "q" && VS.$("#libSearch") && VS.$("#libSearch").offsetParent !== null ? VS.$("#libSearch") : null)
          || VS.$('[data-action="lib-panel"]');
        if (target) target.focus({ preventScroll: true });
      },
      "lib-more"() {
        // The button node is replaced by the refresh: keep keyboard focus
        // alive — back on the new Load more, or on the first new row's
        // open button when the list just ran out.
        const hadFocus = !!(document.activeElement && document.activeElement.dataset
          && document.activeElement.dataset.action === "lib-more");
        const prevLimit = limit;
        limit += PAGE; refreshResults(); captureBrowse();
        if (!hadFocus) return;
        const row = VS.$$(".lib-row")[prevLimit];
        const target = VS.$('[data-action="lib-more"]') || (row && row.querySelector(".lib-row-open"));
        if (target) target.focus({ preventScroll: true });
      },
      "lib-export"() { VS.exportCSV(words(), query() ? "list" : "library"); },
      "seed-starters"() {
        if (!VS.profileSet()) { location.hash = "#/start"; return; }
        const result = VS.seedStarters(VS.myLevel());
        if (!result || !result.added.length) {
          VS.toast("Your starter words are already in your library.");
          return;
        }
        VS.app.render();
        VS.toast(VS.msg("{count} starter words are ready.", { count: result.added.length }));
      },
      "lib-reset": async () => {
        const ids = words().filter((w) => VS.store.status(w.id) !== "new").map((w) => w.id);
        if (!ids.length) return;
        const yes = await VS.confirm({
          title: VS.msg("Reset progress for {words}?", { words: VS.uiCount(ids.length, "word") }),
          body: "These words will start again as new. Your notes and sentences stay.",
          confirmLabel: "Reset progress",
          tone: "reset",
        });
        if (!yes) return;
        const snap = VS.store.snapshot(ids);
        VS.store.resetWords(ids);
        VS.app.render();
        VS.toast(VS.msg("Progress reset for {words}.", { words: VS.uiCount(ids.length, "word") }), { label: "Undo", run: () => { VS.store.restore(snap); VS.app.render(); } });
      },
      "lib-delete": async () => {
        const ids = words().map((w) => w.id);
        if (!ids.length) return;
        // The whole library, or a big part of it, goes only after a backup file —
        // the same gate as Start over (#/reset). Small deletes keep one confirm + Undo.
        const total = VS.allWords().length;
        const big = ids.length > 20 || (ids.length === total && total >= 10);
        const yes = await VS.confirm({
          title: VS.msg("Delete {words}?", { words: VS.uiCount(ids.length, "word") }),
          body: big
            ? "This deletes their progress, notes and sentences. We save a backup first, so you can bring them back."
            : "This deletes their progress, notes and sentences.",
          confirmLabel: big ? "Save a backup and delete" : "Delete",
          tone: "danger",
        });
        if (!yes) return;
        if (big) {
          try { await VS.backup.save(); }
          catch (err) { if (!(err && err.name === "AbortError")) VS.toast(VS.backup.errorText(err)); return; }
        }
        const snap = VS.store.snapshot(ids);
        VS.store.deleteUserWords(ids);
        VS.app.render();
        VS.toast(VS.msg("{words} deleted.", { words: VS.uiCount(ids.length, "word") }), { label: "Undo", run: () => { VS.store.restore(snap); VS.app.render(); } });
      },
    },

    keys(e) {
      const search = VS.$("#libSearch");
      if (e.key === "/" && search && search.offsetParent !== null) { e.preventDefault(); search.focus(); }
      else if (e.key === "n") { e.preventDefault(); location.hash = "#/add"; }   // n = new word
    },
  };

  // A word just filled in by auto-fill: show its details in the list.
  VS.autofill.onFill(() => { if (VS.app.current() === "library") refreshResults(); });

  /* From 1024px the rail's search is the Library's field. On this page it
     filters as you type, like the page's own field below 1024px; Enter
     still submits through the shell (app.js), which lands on the same list. */
  document.addEventListener("input", (e) => {
    if (!e.target || e.target.id !== "navSearch" || VS.app.current() !== "library") return;
    f.q = e.target.value;
    limit = PAGE; lastLimitQuery = query(); syncAddress(); refreshResults();
  });

  // Selects and checkboxes in the filter sheet (one listener for the app).
  // While the sheet is open, changing a filter updates the list underneath
  // and the live result count — it must not re-render the page and close it.
  // The toolbar's Sort is outside the sheet: refresh the list in place so
  // the select keeps focus.
  document.addEventListener("change", (e) => {
    const name = e.target.dataset && e.target.dataset.filter;
    if (!name || VS.app.current() !== "library") return;
    f[name] = e.target.type === "checkbox" ? (e.target.checked ? "1" : "") : e.target.value;
    limit = PAGE;
    lastLimitQuery = query();
    syncAddress();
    const panel = VS.$("#libPanel");
    if (panel && panel.open) {
      refreshResults();
      updateFilterButton();
      updatePanelCount();
    } else {
      refreshResults();
      updateFilterButton();
    }
  });

  /* The menus in the page ("Practise" / "More") are <details> elements:
     only one may be open, and a tap anywhere else closes it. Without this,
     opening the second leaves the first floating over the list. */
  document.addEventListener("click", (e) => {
    if (VS.app.current() !== "library") return;
    if (e.target.closest(".lib-more-menu")) {
      const menu = e.target.closest(".lib-more");
      if (menu) menu.open = false;
      return;
    }
    const summary = e.target.closest(".lib-more > summary");
    if (summary) {
      const mine = summary.parentElement;
      VS.$$(".lib-more[open]").forEach((d) => { if (d !== mine) d.open = false; });
      return;
    }
    VS.$$(".lib-more[open]").forEach((d) => { d.open = false; });
  });

  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape" || VS.app.current() !== "library") return;
    const open = VS.$$(".lib-more[open]");
    if (!open.length) return;
    const summary = open[0].querySelector(":scope > summary");
    open.forEach((d) => { d.open = false; });
    if (summary) summary.focus();   // Escape returns focus to the trigger it opened from
  });

  /* Open the menu upwards when the button is near the bottom of a short
     screen (landscape phones), so it never runs under the dock. If even
     that side is too short, cap the menu and let it scroll. */
  document.addEventListener("toggle", (e) => {
    const d = e.target;
    if (!d.matches || !d.matches(".lib-more")) return;
    // aria-expanded tracks every close path (summary click, item click,
    // outside click, Escape) through this one event.
    const summary = d.querySelector(":scope > summary");
    if (summary) summary.setAttribute("aria-expanded", String(d.open));
    if (!d.open) return;
    const menu = d.querySelector(".lib-more-menu");
    if (!menu) return;
    menu.style.maxHeight = "";
    const head = d.getBoundingClientRect();
    const height = menu.getBoundingClientRect().height;
    const dock = document.querySelector(".nav-dock");
    const dockBox = dock ? dock.getBoundingClientRect() : null;
    const bottomEdge = dockBox && dockBox.height > 0 && dockBox.top < innerHeight ? dockBox.top : innerHeight;
    const roomBelow = bottomEdge - head.bottom - 12;
    const roomAbove = head.top - 12;
    const up = height > roomBelow && roomAbove > roomBelow;
    d.classList.toggle("is-up", up);
    const room = up ? roomAbove : roomBelow;
    if (height > room) menu.style.maxHeight = Math.max(48, room) + "px";
  }, true);
})();
