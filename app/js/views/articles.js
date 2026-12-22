/* views/articles.js — Articles, and one article at a time.
   ------------------------------------------------------------------
   Real articles, not graded readers. The app does not write them: it
   fetches them live in the browser (core/articles-fetch.js) from free
   sources — Simple English Wikipedia and Wikijunior for learners,
   English Wikinews, Global Voices and The Conversation (through our
   worker) — each with its credit and a link back, and keeps the last
   copy of each on this device for offline reading. Photographs are
   left out, because their licences are separate.

   The reader's own copy, with a margin — plus the learner's pastes:

     #/articles?cat=science   a daftar index: pick by interest and level, no
                              folios, no feature plate, no rail at any width —
                              a sticky level row over a topic-chip row, a live
                              search, then editorial slips on hairlines (two
                              columns from 1200px). Add an article pastes a
                              text/file copy in (?src=paste, "Yours"); the
                              last piece opened hangs on a Continue strip.
     #/articles?level=easy    the Easier shelf: pages written in simple
                              words for learners, plus any piece rated A1-B1
                              (?cat=easy and ?cat=saved from older links fold
                              into the level row, so bookmarks keep working)
     #/articles/<id>          clean page text on the desk; tap any word to
                              hear it first, then look it up and keep it.
                              Kept words stay highlighted in the text and
                              gather in the margin beside it (from 1024px;
                              a sheet from the kept bar below that).
                              Listen, Focus and Find live in the mini-head
                              and head actions.

   Reading progress is one small fact per article (store.articleMarkRead).
   A bookmark is a second, separate fact (store.articleToggleSave): "Saved"
   is a shelf the learner built themselves, not a topic the site chose.
   ------------------------------------------------------------------ */
(function () {
  "use strict";
  const { html, icon } = VS;

  let topic = "all";
  /* The level row, independent of the topic and source rows: all /
     a1a2 (A1–A2, Wikijunior's declared band) / easier (A2–B1, Simple
     English Wikipedia's declared band) / saved. Only declared bands
     carry a badge or enter this filter. */
  let level = "all";
  let src = "all";
  let query = "";
  let searchTimer = null;
  let searchFocusBack = false;
  let onScroll = null;
  let mountedTimer = null;
  let onPrint = null, onAfterPrint = null;
  /* The index is a place, not a fresh page every time. Remember where the
     learner was when they opened an article, so Back puts them there. */
  let listScroll = 0, restoreScroll = 0;
  let returningFromArticle = false;
  /* Browse state (decision 9): scroll places per shelf / per article.
     dy is minus the anchor's viewport top at save, because scrollRestore
     adds dy to the anchor's document top. */
  let listBrowseScroll = null, listRestoreBusy = false, listPendingRestore = false;
  let readerId = "", readerPendingRestore = false, readerRestoreBusy = false;
  let endObserver = null;
  let prefScroll = null;
  let listenState = null, listenGen = 0;
  let findState = null, findTimer = null;
  let focusOn = false, refocusId = null, marginScroll = null, keptBarObserver = null, fsBound = false;
  let focusEl = null, focusArmedAt = 0, quickPop = null, quickPopGen = 0;
  let readerRoot = null;
  let prevHash = location.hash;

  window.addEventListener("hashchange", () => {
    const wasArticle = /^#\/articles\//.test(prevHash);
    const isList = /^#\/articles(?:$|\?)/.test(location.hash);
    if (wasArticle && isList) returningFromArticle = true;
    prevHash = location.hash;
  });

  /* Fetched pieces plus the learner's pasted copies (core/store-articles.js),
     newest first either way. Pasted ids (paste-…) can never collide with a
     fetched id, and a paste reads even when every source failed to load. */
  const all = () => {
    const pasted = VS.store.pastedArticles ? VS.store.pastedArticles() : [];
    if (!pasted.length) return artState.articles;
    return artState.articles.concat(pasted).slice()
      .sort((x, y) => String(y.published || "").localeCompare(String(x.published || "")));
  };
  const find = (id) => all().find((a) => String(a.id) === String(id)) || null;
  const isPaste = (a) => !!a && a.sourceKey === "paste";
  /* Kept words name their source per article. A paste keys on its id as
     well as its title, so two pastes sharing a title (or a fetched title)
     never merge each other's margin. */
  const sourceOf = (a) => (isPaste(a) ? a.id + "|" + a.title : a.title);

  /* Declared level bands (decision 8.2): a source either declares its
     band or the piece carries none. The Easier door holds both bands. */
  const EASY_LEVELS = ["A1", "A2", "B1"];
  const isSimple = (a) => a && a.sourceKey === "simplewiki";
  const isEasier = (a) => !!a && (a.levelBand === "easier" || a.levelBand === "a1a2");
  const easierList = () => all().filter(isEasier);

  /* The topic taxonomy's one home is core/articles-fetch.js. */
  function taxonomy() {
    return (VS.articlesFetch && VS.articlesFetch.TAXONOMY) || [];
  }
  const topicOk = (key) => key === "all" || taxonomy().some((c) => c.key === key);
  const srcOk = (key) => key === "all" || key === "paste"
    || (VS.articlesFetch && VS.articlesFetch.SOURCE_KEYS.includes(key));

  /* Does this piece sit on the level row's current choice? "saved" never
     reaches here — savedList() answers it. */
  const levelOk = (a) => level === "a1a2" ? a.levelBand === "a1a2"
    : level === "easier" ? isEasier(a)
    : level === "advanced" ? a.levelBand === "advanced"
    : true;
  const sourceOk = (a) => src === "all" || a.sourceKey === src;

  const searchTerms = () => query.toLowerCase().split(/\s+/).filter(Boolean);
  const haystack = (a) => [a.title, a.summary, a.author, a.source, a.categoryName]
    .filter(Boolean).join(" ").toLowerCase();
  const queryOk = (a) => {
    const terms = searchTerms();
    if (!terms.length) return true;
    const hay = haystack(a);
    return terms.every((t) => hay.includes(t));
  };

  const LEVELS = ["all", "a1a2", "easier", "advanced", "saved"];
  /* One parse for the list and the reader: `?level=` (declared bands),
     `?src=`, `?cat=` and `?q=`. Older links fold in: `?cat=easy` and
     `?level=easy` are the Easier band, `?cat=saved` is Saved, and the
     the retired b2 band (a build-era estimate) falls back to all.
     Unknown pieces fall back to all. */
  function parseShelf(queryString) {
    let p = new URLSearchParams();
    try { p = new URLSearchParams(String(queryString || "").replace(/^\?/, "")); }
    catch (e) { /* an unreadable query is the plain shelf */ }
    let lv = (p.get("level") || "").trim().toLowerCase();
    let tp = (p.get("cat") || "").trim().toLowerCase();
    if (lv === "easy") lv = "easier";
    if (!LEVELS.includes(lv)) {
      lv = tp === "easy" ? "easier" : tp === "saved" ? "saved" : "all";
    }
    if (tp === "easy" || tp === "saved") tp = "all";
    if (!topicOk(tp)) tp = "all";
    let sr = (p.get("src") || "").trim().toLowerCase();
    if (!srcOk(sr)) sr = "all";
    const q = String(p.get("q") || "").trim().slice(0, 120);
    return { topic: tp, level: lv, src: sr, query: q };
  }

  /* The address of the current shelf, shared by the list, the reader's
     Back door and every article link (decision 11). Bare when plain. */
  function shelfQueryString() {
    const parts = [];
    if (level !== "all") parts.push("level=" + encodeURIComponent(level));
    if (topic !== "all") parts.push("cat=" + encodeURIComponent(topic));
    if (src !== "all") parts.push("src=" + encodeURIComponent(src));
    if (query) parts.push("q=" + encodeURIComponent(query));
    return parts.length ? "?" + parts.join("&") : "";
  }
  const shelfHref = () => "#/articles" + shelfQueryString();

  /* Articles state: the shelf in hand and where it came from.
     core/articles-fetch.js owns fetching and the on-device cache;
     this view owns applying states and re-rendering when idle, so a
     refresh landing mid-typing or mid-read never steals the moment. */
  let artState = { articles: [], fetchedAt: 0, stale: false, sources: [], loaded: false, failedAll: false };
  let deferredRender = null;
  const articlesReady = () => artState.loaded;
  function applyState(state) {
    if (!state) return;
    artState = Object.assign({}, state, {
      loaded: true,
      failedAll: !state.articles.length && (state.sources || []).every((s) => !s.ok),
    });
    if (VS.app && VS.app.bar) VS.app.bar();
  }
  function rerenderWhenIdle() {
    const here = VS.app && VS.app.current && VS.app.current();
    const onReading = here === "articles" || here === "article";
    if (!onReading && here !== "library") return;
    const busy = (VS.app && VS.app.current && VS.app.current() === "word")
      || (document.activeElement && /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName));
    if (!busy) { VS.app.render(); return; }
    if (!deferredRender) {
      deferredRender = () => {
        const nowHere = VS.app && VS.app.current && VS.app.current();
        const nowBusy = (VS.app && VS.app.current && VS.app.current() === "word")
          || (document.activeElement && /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName));
        if (!nowBusy && (nowHere === "articles" || nowHere === "article" || nowHere === "library")) {
          document.removeEventListener("focusout", deferredRender);
          deferredRender = null;
          VS.app.render();
        }
      };
      document.addEventListener("focusout", deferredRender);
    }
  }
  function ensureData(opts) {
    let pending;
    try { pending = VS.articlesFetch.load(opts || {}); }
    catch (e) { return Promise.resolve(false); }
    return pending.then((state) => {
      const firstLoad = !artState.loaded;
      applyState(state);
      if (state && state.fresh) {
        state.fresh.then((fresh) => {
          if (fresh && fresh.articles !== state.articles) {
            applyState(fresh);
            rerenderWhenIdle();
          }
        }).catch(() => {});
      }
      /* The first good state must paint even when it is the cached
         shelf (stale): without this the view sits on its loading
         line forever, because the fresh promise resolves to the
         same articles and never looks changed. */
      if (firstLoad || (state && !state.stale)) rerenderWhenIdle();
      return true;
    }).catch(() => false);
  }
  VS.loadArticles = ensureData;
  VS.actions = VS.actions || {};
  VS.actions["article-retry"] = () => {
    artState.loaded = false;
    ensureData({ force: true }).then(() => VS.app.render());
    VS.app.render();
  };
  function dataLoading() {
    ensureData();
    return html`<div class="page articles-page view-enter"><p class="page" role="status">Loading articles…</p></div>`;
  }
  function dataFailedPage() {
    const off = !(VS.articlesFetch && VS.articlesFetch.online());
    return html`<div class="page articles-page view-enter"><div class="empty articles-empty"><h2>${VS.t(off ? "Articles online is off" : "Articles couldn't load")}</h2><p>${VS.t(off
      ? "Turn Articles online on in Settings to fetch fresh articles. Nothing has been downloaded yet on this device."
      : "Articles need one connection to download. Check yours and try again.")}</p><button class="btn btn-primary" type="button" data-action="article-retry">Try again</button><button class="btn btn-tonal" type="button" data-action="paste-open">${icon("plus", "icon-sm")} ${VS.t("Add an article")}</button></div>${pasteSheet()}</div>`;
  }

  /* Reading settings live in the same place as every other preference, so
     they follow the learner from one article to the next. The values are
     small and known: anything unexpected falls back to the default rather
     than letting an old save break the page. */
  const READ_DEFAULTS = { size: "md", face: "serif", lead: "normal", marks: true };
  const READ_SETTING = { size: "readingSize", face: "readingFace", lead: "readingLead", marks: "readingMarks" };

  function readPrefs() {
    const s = VS.store.settings();
    return {
      size: ["sm", "md", "lg", "xl"].includes(s.readingSize) ? s.readingSize : READ_DEFAULTS.size,
      face: s.readingFace === "serif" || s.readingFace === "sans" ? s.readingFace : READ_DEFAULTS.face,
      lead: ["snug", "normal", "airy"].includes(s.readingLead) ? s.readingLead : READ_DEFAULTS.lead,
      marks: s.readingMarks !== false,
    };
  }

  function readAttrs(p) {
    return `data-read-size="${p.size}" data-read-face="${p.face}" data-read-lead="${p.lead}" data-read-marks="${p.marks ? "on" : "off"}"`;
  }

  function syncReadPrefs(p) {
    const dialog = document.getElementById("readingPrefs");
    if (!dialog) return;
    dialog.querySelectorAll("[data-pref]").forEach((b) => {
      const on = b.dataset.pref === "marks" ? (p.marks ? b.dataset.value === "on" : b.dataset.value === "off")
        : p[b.dataset.pref] === b.dataset.value;
      b.setAttribute("aria-pressed", String(on));
    });
  }

  function prefGroup(title, pref, options, p) {
    return html`
      <div class="reading-pref">
        <p class="reading-pref-title" id="readPref-${pref}">${VS.t(title)}</p>
        <div class="seg" role="group" aria-labelledby="readPref-${pref}">
          ${options.map(([value, label]) => {
            const on = pref === "marks" ? (p.marks ? value === "on" : value === "off") : p[pref] === value;
            return html`<button type="button" data-action="reading-pref" data-pref="${pref}"
              data-value="${value}" aria-pressed="${on}">${VS.t(label)}</button>`;
          })}
        </div>
      </div>`;
  }

  function byline(a) {
    if (isPaste(a)) return html`<div class="reading-byline">Pasted by you${a.origin ? `, from ${a.origin}` : ""}</div>`;
    if (isSimple(a)) return html`<div class="reading-byline">From ${a.source || "Simple English Wikipedia"}, written by volunteers</div>`;
    /* Global Voices asks for the attribution at the head of the piece, so
       its name leads the byline instead of waiting for the foot credit. */
    if (a.sourceKey === "globalvoices") {
      const who = author(a);
      return html`<div class="reading-byline">From ${a.source || "Global Voices"}${who ? `, by ${who}` : ""}</div>`;
    }
    if (!String(a.author || "").trim()) return html`<div class="reading-byline">From ${a.source}</div>`;
    const people = String(a.author || "").split(";").map((s) => s.trim()).filter(Boolean);
    const names = people.map((p) => p.split(",")[0].trim()).filter(Boolean);
    /* The top byline is a signpost. A long affiliation belongs in the
       colophon, not in three lines between the deck and the article. */
    if (people.length < 3) {
      const line = names.length > 1
        ? names.slice(0, -1).join(", ") + " and " + names[names.length - 1]
        : (names[0] || a.author);
      return html`<div class="reading-byline">By ${line}</div>`;
    }
    const first = names[0];
    /* A paper with five authors would push the first paragraph below the
       fold. The short line names the first author; the rest are one tap
       away, and the full credit is repeated at the end. */
    return html`
      <div class="reading-byline">
        <details>
          <summary>By ${first} and ${people.length - 1} others</summary>
          <span>By ${a.author}</span>
        </details>
      </div>`;
  }

  function readingPrefs(p) {
    return html`
      <dialog class="sheet reading-prefs" id="readingPrefs" closedby="any" aria-labelledby="readingPrefsTitle">
        <div class="sheet-head">
          <h2 id="readingPrefsTitle">Reading settings</h2>
          <button class="icon-btn" type="button" data-action="reading-prefs-close" aria-label="Close reading settings">${icon("x")}</button>
        </div>
        <div class="sheet-body reading-prefs-body">
          <div class="reading-preview" aria-hidden="true">
            <p class="reading-preview-kicker">Your page</p>
            <p class="reading-preview-text" dir="ltr" lang="en">On a <span class="tap-word">quiet</span> morning, the whole street smelled of bread.</p>
          </div>
          ${prefGroup("Text size", "size", [["sm", "Small"], ["md", "Normal"], ["lg", "Large"], ["xl", "Huge"]], p)}
          ${prefGroup("Typeface", "face", [["sans", "Sans"], ["serif", "Serif"]], p)}
          ${prefGroup("Line spacing", "lead", [["snug", "Snug"], ["normal", "Normal"], ["airy", "Airy"]], p)}
          ${prefGroup("Word marks", "marks", [["on", "Show"], ["off", "Hide"]], p)}
          <p class="reading-pref-note">Word marks are the faint line under a word. Hide them for a cleaner page; every word still opens when tapped, and words you kept stay highlighted.</p>
          <button class="link-btn reading-pref-reset" type="button" data-action="reading-prefs-reset">Reset to default</button>
        </div>
        <div class="sheet-foot">
          <button class="btn btn-primary" type="button" data-action="reading-prefs-close">Done</button>
        </div>
      </dialog>`;
  }

  function day(iso) {
    const d = new Date(iso);
    if (isNaN(d.getTime())) return "";
    return VS.fmtDate(d, { day: "numeric", month: "short" });
  }

  /** The first name only: a card is a signpost, not the article's byline. */
  const author = (a) => String(a.author || "").split(",")[0].trim();

  const normSource = (s) => String(s || "").toLowerCase().replace(/\s+/g, " ");
  const headOf = (a) => normSource(a.title).slice(0, 48);

  /** Words kept from this article, wallet slips and library words alike,
      each with the sentence it was met in. Matching follows keptMap: the
      stored source is the full title, so the opening words are the stable
      key. Deduped by word + sentence so the margin, the chips and the
      count always agree. */
  /* The source prefix this article's kept words carry: the title's
     opening words for fetched pieces, id|title for pastes (sourceOf). */
  function sourceHeads(a) {
    const head = headOf(a);
    if (!head) return [];
    return isPaste(a) ? [normSource(a.id + "|" + a.title).slice(0, 48 + a.id.length + 1)] : [head];
  }
  const sourceMatches = (heads, source) => {
    const s = normSource(source);
    return heads.some((h) => s.startsWith(h));
  };

  function keptEntries(a) {
    const heads = sourceHeads(a);
    if (!heads.length) return [];
    const seen = new Set();
    const out = [];
    const push = (word, sentence) => {
      const key = String(word || "").toLowerCase() + "|" + String(sentence || "");
      if (!word || seen.has(key)) return;
      seen.add(key);
      out.push({ word, sentence: sentence || "" });
    };
    VS.store.wallet().forEach((e) => {
      if (sourceMatches(heads, e.source)) push(e.word, e.sentence);
    });
    VS.allWords().forEach((w) => {
      if (sourceMatches(heads, w.source)) push(w.word, w.context || w.example || "");
    });
    return out;
  }

  /** Every word this learner kept from the article, wallet or library,
      lower-cased — the set that wears the highlighter in the text. */
  function keptWordSet(a) {
    const set = new Set(keptEntries(a).map((e) => String(e.word || "").toLowerCase()));
    const heads = sourceHeads(a);
    if (heads.length) VS.allWords().forEach((w) => {
      if (sourceMatches(heads, w.source)) set.add(String(w.word || "").toLowerCase());
    });
    set.delete("");
    return set;
  }

  /** How many words this learner kept from each article, wallet and library.
      The wallet keeps the headline whole; match on the title's opening
      words so a long byline or a curly quote cannot break the count. */
  function keptMap() {
    const sources = VS.store.wallet().map((e) => String(e.source || ""))
      .concat(VS.allWords().map((w) => String(w.source || "")))
      .filter(Boolean)
      .map((s) => s.toLowerCase().replace(/\s+/g, " "));
    const map = {};
    all().forEach((a) => {
      const heads = sourceHeads(a);
      map[a.id] = heads.length ? sources.filter((s) => sourceMatches(heads, s)).length : 0;
    });
    return map;
  }

  /** The saved shelf is the learner's own list: ids they kept, oldest first.
      An id from an older build that no longer ships is simply skipped, so a
      stale bookmark can never leave an empty card in the grid. */
  function savedList() {
    const saved = VS.store.articlesSaved();
    return all().filter((a) => saved[a.id]);
  }

  function saveButton(a, where) {
    const on = VS.store.articleIsSaved(a.id);
    const label = on ? "Remove from saved" : "Save for later";
    return html`
      <button class="article-save" type="button" data-action="article-save" data-id="${a.id}"
        aria-pressed="${on}" aria-label="${VS.msg("{label}: {title}", { label: VS.t(label), title: a.title })}" title="${VS.t(label)}"
        data-where="${where || "card"}">${icon("bookmark", "icon-sm")}<span class="article-save-text">${VS.t(on ? "Saved" : "Save")}</span></button>`;
  }

  /** Update every control for one article without redrawing the page: the
      reader keeps their scroll place and their keyboard focus. */
  function reflectSave(id, on) {
    const a = find(id);
    const label = on ? "Remove from saved" : "Save for later";
    document.querySelectorAll('[data-action="article-save"]').forEach((b) => {
      if (String(b.dataset.id) !== String(id)) return;
      b.setAttribute("aria-pressed", String(on));
      b.setAttribute("aria-label", VS.msg("{label}: {title}", { label: VS.t(label), title: a ? a.title : "article" }));
      b.title = VS.t(label);
      const text = b.querySelector(".article-save-text");
      if (text) text.textContent = VS.t(on ? "Saved" : "Save");
    });
  }

  function topicCounts() {
    const counts = {};
    all().forEach((a) => { counts[a.category] = (counts[a.category] || 0) + 1; });
    return counts;
  }

  /* The topic chips on screen: every taxonomy key the day's file actually
     holds, in taxonomy order. A topic with nothing today drops off the row
     by itself instead of opening an empty shelf. */
  function topics() {
    const tally = topicCounts();
    return taxonomy().filter((c) => tally[c.key]).map((c) => ({ key: c.key, label: c.label }));
  }

  /* Every door into the reader carries the shelf it was opened from
     (decision 11: topic, level and search alike), so Back — and a refresh
     mid-article — keeps it. A plain shelf stays a bare link. */
  function articleHref(a) {
    return "#/articles/" + a.id + shelfQueryString();
  }
  VS._browse = Object.assign(VS._browse || {}, { articleHref });

  const browseRecord = (sig) => {
    try { return sig && VS.sessions && VS.sessions.getBrowse ? VS.sessions.getBrowse(sig) : null; }
    catch (e) { return null; }
  };

  /* A card's article id, read from its own link (feature link included):
     the href is the one place the id already stands on the card element. */
  function articleIdOf(el) {
    const link = el && el.querySelector('a[href^="#/articles/"]');
    if (!link) return "";
    const m = String(link.getAttribute("href") || "").match(/^#\/articles\/([^?]+)/);
    if (!m) return "";
    try { return decodeURIComponent(m[1]); } catch (e) { return m[1]; }
  }
  const listSig = () => {
    try { return VS.sessions && VS.sessions.sigBrowse ? VS.sessions.sigBrowse("articles", { cat: topic, level, q: query, src }) : null; }
    catch (e) { return null; }
  };
  function captureList() {
    if (!VS.sessions || !VS.sessions.scrollSave || listRestoreBusy) return;
    const sig = listSig();
    if (!sig) return;
    let anchor = null;
    if (window.scrollY > 0) {
      for (const el of VS.$$(".article-slip")) {
        const r = el.getBoundingClientRect();
        if (!r || r.bottom <= 90 || r.top >= window.innerHeight) continue;
        const id = articleIdOf(el);
        if (!id) continue;
        anchor = { sel: "article", key: id, dy: -Math.round(r.top) };
        break;
      }
    }
    VS.sessions.scrollSave(sig, { y: window.scrollY, anchor, dy: anchor ? anchor.dy : 0 });
  }
  const listCapture = VS.sessions && VS.sessions.trailingCapture ? VS.sessions.trailingCapture(captureList, 200) : null;
  if (listCapture && VS.sessions.registerScrollCapture) VS.sessions.registerScrollCapture(listCapture.flush);
  function listThrottled() { if (listCapture) listCapture.call(); else captureList(); }
  function listFinder(anchor) {
    if (!anchor || anchor.sel !== "article" || anchor.key == null) return null;
    const key = String(anchor.key);
    return VS.$$(".article-slip").find((el) => articleIdOf(el) === key) || null;
  }

  /* A quiet line under the head when the learner's own level (the
     profile popup) is A1-B1: the Easier level is the place to start. It
     says nothing on that level itself, or above B1, or with no level. */
  function fitNote(easierCount) {
    const mine = typeof VS.myLevel === "function" ? VS.myLevel() : "";
    if (!easierCount || level === "easier" || level === "a1a2" || !EASY_LEVELS.includes(mine)) return "";
    return html`
      <p class="articles-fit">${icon("info", "icon-sm")}<span>${VS.msg("Your level is {level}. Most articles here are harder;", { level: mine })}
        <button class="articles-fit-link" type="button" data-action="article-level" data-value="easier">${VS.msg("start with {reads}", { reads: VS.uiCount(easierCount, "easier read") })}</button>.</span></p>`;
  }

  /* One freshness line under the head, from the build stamp: the daily
     build is the refresh, so the date says when this copy arrived. */
  function freshLine() {
    const at = artState.fetchedAt;
    const count = all().length;
    if (!at || !count) return "";
    const stamp = new Date(at).toISOString().slice(0, 10);
    const today = new Date().toISOString().slice(0, 10);
    const dateText = day(new Date(at).toISOString());
    const line = stamp === today
      ? (VS.isAr() ? VS.msg("Updated today — {count} new articles", { count: VS.uiCount(count, "article") })
        : `Updated today — ${count} new ${count === 1 ? "article" : "articles"}`)
      : (VS.isAr() ? VS.msg("Updated {date} — {count} articles", { date: dateText, count: VS.uiCount(count, "article") })
        : `Updated ${dateText} — ${count} ${count === 1 ? "article" : "articles"}`);
    return html`<p class="articles-countline articles-fresh">${line}</p>`;
  }

  /* A quiet line when some sources could not refresh (or the learner
     switched fetching off): what they see is the last good copy, and
     Try again is right there. Announced politely, never a dead end. */
  function failNote() {
    if (!all().length) return "";
    if (!VS.articlesFetch.online()) {
      return html`<p class="articles-fresh-note">${icon("info", "icon-sm")}<span>${VS.t("Articles online is off. Showing the last copy fetched on this device.")}</span></p>`;
    }
    const failed = (artState.sources || []).filter((s) => !s.ok);
    if (!failed.length) return "";
    const names = failed.map((s) => VS.articlesFetch.SOURCE_NAMES[s.key] || s.key).join(", ");
    return html`<p class="articles-fresh-note">${icon("info", "icon-sm")}<span>${VS.msg("Couldn't refresh {sources}. Showing the last copy.", { sources: names })}
      <button class="articles-fit-link" type="button" data-action="article-retry">${VS.t("Try again")}</button></span></p>`;
  }

  /** Who wrote it, as a signpost: a person for The Conversation, the
      source itself for Simple English Wikipedia (written by volunteers). */
  const signpost = (a) => isPaste(a) ? "Pasted by you"
    : isSimple(a) ? (a.source || "Simple English Wikipedia")
    : author(a) ? "By " + author(a) : (a.source || "");
  /** A wiki page has no publication day, only its last change. */
  const dated = (a) => isSimple(a) ? "Updated " + day(a.published) : day(a.published);

  function meta(a) {
    return html`
      <p class="article-meta">
        <span class="article-byline">${signpost(a)}</span>
        ${isSimple(a) || isPaste(a) ? "" : html`<span class="article-meta-item">${a.source}</span>`}
        <span class="article-meta-item">${dated(a)}</span>
        ${a.minutes ? html`<span class="article-meta-item">${VS.msg("{count} min read", { count: VS.isAr() ? VS.uiCount(a.minutes, "minute") : a.minutes })}</span>` : ""}
        ${a.level ? VS.ui.levelBadge({ level: a.level }) : ""}
      </p>`;
  }

  /* One contents slip: topic as small coloured text, title, deck, facts,
     and the learner's own traces (Read, words kept). The first slip of a
     filtered list leads (`is-lead`): a larger title, still no box. The
     title link's invisible overlay makes the whole slip open; Save sits
     above the overlay. */
  function slip(a, keptCount, lead, i) {
    const read = VS.store.articleIsRead(a.id);
    return html`
      <article class="article-slip${lead ? " is-lead" : ""}" style="--i:${i || 0}">
        <div class="article-slip-top">
          <span class="article-slip-topic">${VS.t(a.categoryName)}</span>
          ${read ? html`<span class="article-read-state">${icon("check", "icon-sm")} ${VS.t("Read")}</span>` : ""}
          ${saveButton(a)}
          ${isPaste(a) ? html`<button class="icon-btn article-delete" type="button" data-action="article-delete" data-id="${a.id}"
            aria-label="${VS.msg("Delete pasted article: {title}", { title: a.title })}" title="${VS.t("Delete")}">${icon("trash", "icon-sm")}</button>` : ""}
        </div>
        <h2 class="article-slip-title">
          <a class="article-card-link article-slip-link" href="${articleHref(a)}">${a.title}</a>
        </h2>
        <p class="article-slip-deck">${a.summary}</p>
        <div class="article-slip-foot">
          ${meta(a)}
          ${keptCount ? html`<span class="article-kept-chip">${icon("bookmark", "icon-sm")} ${VS.msg("{words} kept", { words: VS.uiCount(keptCount, "word") })}</span>` : ""}
        </div>
      </article>`;
  }

  /* One line per source that is on the shelf: who wrote it, under which
     licence, and what the app changed. An older data file without a
     sources list still gets The Conversation's line. */
  /* Per-source licence lines, built from the shelf actually in hand.
     Keys match core/articles-fetch.js SOURCE_NAMES. */
  const SOURCE_META = {
    simplewiki: { name: "Simple English Wikipedia", url: "https://simple.wikipedia.org/",
      license: "CC BY-SA 4.0", licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0/" },
    wikinews: { name: "English Wikinews", url: "https://en.wikinews.org/",
      license: "CC BY 2.5", licenseUrl: "https://creativecommons.org/licenses/by/2.5/" },
    conversation: { name: "The Conversation", url: "https://theconversation.com/us",
      license: "CC BY-ND 4.0", licenseUrl: "https://creativecommons.org/licenses/by-nd/4.0/" },
    globalvoices: { name: "Global Voices", url: "https://globalvoices.org/",
      license: "CC BY 3.0", licenseUrl: "https://creativecommons.org/licenses/by/3.0/" },
    books: { name: "Wikibooks & Wikisource", url: "https://en.wikibooks.org/",
      license: "CC BY-SA 4.0", licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0/" },
  };
  function sourceLine() {
    const counts = {};
    all().forEach((a) => { counts[a.sourceKey] = (counts[a.sourceKey] || 0) + 1; });
    const sources = VS.articlesFetch.SOURCE_KEYS
      .filter((k) => counts[k] && SOURCE_META[k])
      .map((k) => Object.assign({ key: k, count: counts[k] }, SOURCE_META[k]));
    if (!sources.length) return "";
    const note = (x) => x.key === "simplewiki"
      ? "Written in simple English by volunteers; pictures, tables and reference lists are left out."
      : x.key === "wikinews"
        ? "Written by citizen journalists; pictures are left out."
        : x.key === "globalvoices"
          ? "Pictures, embeds and photo credits are left out; each article credits Global Voices at its head."
          : x.key === "books"
            ? "Books open at their first chapters; pictures are left out."
            : "The words are not changed.";
    return html`
      <div class="articles-source">
        ${icon("read", "icon-sm")}
        <ul class="articles-source-list">
          ${sources.map((x) => html`<li>${VS.raw(VS.msg("Articles from {source}, republished under {license}. {note}", {
            source: '<a href="' + VS.escape(x.url) + '" target="_blank" rel="noopener">' + VS.escape(x.name) + "</a>",
            license: '<a href="' + VS.escape(x.licenseUrl) + '" target="_blank" rel="noopener" dir="ltr">' + VS.escape(x.license) + "</a>",
            note: VS.t(note(x)),
          }))}</li>`)}
        </ul>
      </div>`;
  }

  /* Outward doors to CEFR-tagged practice at other sites. Their texts
     stay theirs (closed licences); VOLISH links, never copies — the
     same curated-outbound shape as Paths. One home for the list. */
  const PRACTICE_DOORS = [
    { label: "British Council · A1 reading", url: "https://learnenglish.britishcouncil.org/free-resources/reading/a1" },
    { label: "British Council · A2 reading", url: "https://learnenglish.britishcouncil.org/free-resources/reading/a2" },
    { label: "British Council · B1 reading", url: "https://learnenglish.britishcouncil.org/free-resources/reading/b1" },
    { label: "British Council · B2 reading", url: "https://learnenglish.britishcouncil.org/free-resources/reading/b2" },
    { label: "British Council · C1 reading", url: "https://learnenglish.britishcouncil.org/free-resources/reading/c1" },
    { label: "Read in Levels — daily news at your level", url: "https://readinlevels.com/" },
    { label: "Graded English — graded articles", url: "https://gradedenglish.com/" },
    { label: "BBC Learning English", url: "https://www.bbc.com/learningenglish" },
  ];
  function practiceShelf() {
    return html`
      <section class="articles-practice" aria-labelledby="articlesPracticeTitle">
        <h2 id="articlesPracticeTitle" class="articles-practice-title">Practice at your level</h2>
        <ul class="articles-practice-list">
          ${PRACTICE_DOORS.map((d) => html`<li><a class="articles-practice-link" href="${d.url}" target="_blank" rel="noopener">${icon("external", "icon-sm")}<span>${VS.t(d.label)}</span></a></li>`)}
        </ul>
      </section>`;
  }

  /* ── Add an article: paste text or open a text file ──────────────
     The learner's own copy, kept only on this device. Text only: the
     parser (core/articles-fetch.js) strips markup to words, so nothing
     pasted can script this page. The draft lives in pasteDraft for the
     session — an accidental Esc asks before it clears a long paste. */
  let pasteDraft = { text: "", title: "", from: "", link: "", category: "world", fileName: "" };
  let pasteConfirming = false;
  function pasteDirty() {
    const t = document.getElementById("pasteText");
    return !!((t && t.value.trim()) || pasteDraft.text.trim());
  }
  function pasteCloseGuarded() {
    const dlg = document.getElementById("pasteSheet");
    if (!dlg || !dlg.open) return;
    if (pasteDirty() && !pasteConfirming) {
      pasteConfirming = true;
      VS.confirm({
        title: "Discard the pasted text?",
        body: "This text has not been added yet. Discarding clears it from this sheet.",
        confirmLabel: "Discard text",
        tone: "danger",
      }).then((yes) => {
        pasteConfirming = false;
        if (!yes) return;
        pasteDraft.text = "";
        const t = document.getElementById("pasteText");
        if (t) t.value = "";
        if (dlg.open) dlg.close();
      });
      return;
    }
    dlg.close();
  }
  function pasteCountSync() {
    const t = document.getElementById("pasteText");
    const el = document.getElementById("pasteCount");
    if (!t || !el) return;
    const n = (t.value.match(/[A-Za-z][A-Za-z'’-]*[A-Za-z]|[A-Za-z]/g) || []).length;
    el.textContent = n ? VS.uiCount(n, "word") : "";
  }
  function pasteSheet() {
    return html`
      <dialog class="sheet articles-paste" id="pasteSheet" closedby="any" aria-labelledby="pasteSheetTitle">
        <div class="sheet-head">
          <h2 id="pasteSheetTitle">Add an article</h2>
          <button class="icon-btn" type="button" data-action="paste-close" aria-label="${VS.t("Close")}">${icon("x")}</button>
        </div>
        <div class="sheet-body articles-paste-body">
          <p class="hint">${VS.t("Paste the article text, or open a text file. You read it here, and every word works the same: tap to hear it, then keep it.")}</p>
          <label class="form-field"><span>${VS.t("Title")} <span class="hint">(${VS.t("optional")})</span></span>
            <input id="pasteTitle" type="text" dir="auto" value="${pasteDraft.title}" placeholder="${VS.t("Leave blank to use the first line")}" autocomplete="off">
          </label>
          <label class="form-field"><span>${VS.t("Where from")} <span class="hint">(${VS.t("optional")})</span></span>
            <input id="pasteFrom" type="text" dir="auto" value="${pasteDraft.from}" placeholder="${VS.t("A website, a book, a friend…")}" autocomplete="off">
          </label>
          <label class="form-field"><span>${VS.t("Link")} <span class="hint">(${VS.t("optional")})</span></span>
            <input id="pasteLink" type="url" dir="ltr" lang="en" value="${pasteDraft.link}" placeholder="https://…" autocomplete="off" autocapitalize="off" spellcheck="false">
          </label>
          <label class="form-field"><span>${VS.t("Topic")}</span>
            <select id="pasteTopic">
              ${taxonomy().map((c) => html`<option value="${c.key}"${c.key === pasteDraft.category ? " selected" : ""}>${VS.t(c.label)}</option>`)}
            </select>
          </label>
          <label class="form-field"><span>${VS.t("Article text")}</span>
            <textarea id="pasteText" rows="7" dir="auto" lang="en" spellcheck="false" autofocus placeholder="${VS.t("Paste the whole article here")}">${pasteDraft.text}</textarea>
          </label>
          <div class="articles-paste-row">
            <label class="btn btn-tonal articles-paste-file">${icon("upload", "icon-sm")} ${VS.t("Open a text file")}
              <input id="pasteFile" class="sr-only" type="file" accept=".txt,.md,text/plain,text/markdown">
            </label>
            <span class="articles-paste-filename" id="pasteFileName">${pasteDraft.fileName}</span>
            <span class="articles-paste-count" id="pasteCount" aria-live="polite"></span>
          </div>
          <p class="articles-paste-error" id="pasteError" role="alert" hidden></p>
          <p class="hint">${VS.t("Kept only on this device. Nothing is sent anywhere.")}</p>
        </div>
        <div class="sheet-foot">
          <button class="link-btn" type="button" data-action="paste-close">${VS.t("Cancel")}</button>
          <button class="btn btn-primary" type="button" data-action="paste-add">${VS.t("Add to Articles")}</button>
        </div>
      </dialog>`;
  }
  function pasteShowError(msg) {
    const el = document.getElementById("pasteError");
    if (!el) return;
    el.hidden = false;
    el.textContent = VS.t(msg);
  }

  /* Continue reading: the last piece opened, unfinished. The place
     itself is restored by the reader's browse record; this strip only
     names it and how far it got. */
  function continueStrip() {
    const last = VS.store.articleLast ? VS.store.articleLast() : null;
    if (!last || last.pct >= 82) return "";
    const a = find(last.id);
    if (!a || VS.store.articleIsRead(a.id)) return "";
    const when = last.at ? day(new Date(last.at).toISOString()) : "";
    return html`
      <a class="articles-continue" href="${articleHref(a)}">
        ${icon("play", "icon-sm")}
        <span class="articles-continue-text">
          <span class="articles-continue-name">${VS.msg("Continue · {title}", { title: a.title })}</span>
          <span class="articles-continue-meta">${VS.msg("{pct}% read", { pct: last.pct })}${when ? " · " + when : ""}</span>
        </span>
        ${icon("arrow-right", "icon-sm")}
      </a>`;
  }

  function empty() {
    return html`
      <div class="empty articles-empty">
        <h2>Articles are empty</h2>
        <p>No articles could be fetched right now. Check your connection and try again — anything you saved stays on this device.</p>
        <a class="btn" href="#/library">${icon("home", "icon-sm")} Back to Library</a>
        <button class="btn btn-tonal" type="button" data-action="paste-open">${icon("plus", "icon-sm")} ${VS.t("Add an article")}</button>
      </div>${pasteSheet()}`;
  }

  function savedEmpty() {
    return html`
      <div class="empty articles-empty articles-saved-empty">
        <span class="articles-saved-mark" aria-hidden="true">${icon("bookmark")}</span>
        <h2>No saved articles yet</h2>
        <p>Use Save on any article you want to come back to. It stays here, on this device — even offline.</p>
        <button class="btn btn-primary" type="button" data-action="article-level" data-value="all">Browse all articles</button>
      </div>`;
  }

  /* One toggle, used by the index and by the reader: the two views have
     separate action maps, but a bookmark must behave identically in both. */
  function saveAction(el) {
    const a = find(el.dataset.id);
    if (!a) return;
    const on = VS.store.articleToggleSave(a.id);
    reflectSave(a.id, on);
    VS.toast(on ? "Saved to your shelf." : "Removed from saved.", {
      label: "Undo",
      run() {
        VS.store.articleToggleSave(a.id);
        reflectSave(a.id, !on);
        VS.app.render();
      },
    });
    // On the shelf an unsave is also a removal from the list on screen.
    if (level === "saved" && !on) {
      VS.app.render();
      // The card that was just unsaved is gone; without a new stop, focus
      // falls to <body> and a keyboard user loses the shelf entirely.
      const chip = VS.$('[data-action="article-level"][data-value="saved"]');
      if (chip) chip.focus({ preventScroll: true });
    }
  }

  VS.views.articles = {
    title: () => "Articles",

    start(params) {
      /* Opening the list rechecks a stale copy online; the fresh load
         re-renders this view when it lands (ensureData's handler). */
      refocusId = null;
      ensureData();
      const shelf = parseShelf(params.query || "");
      topic = shelf.topic;
      level = shelf.level;
      query = shelf.query;
      src = shelf.src;
      listPendingRestore = !!browseRecord(listSig());
      restoreScroll = returningFromArticle ? listScroll : 0;
      returningFromArticle = false;
    },

    render() {
      if (!articlesReady()) return dataLoading();
      if (artState.failedAll && !(VS.store.pastedArticles && VS.store.pastedArticles().length)) return dataFailedPage();
      const list = all();
      if (!list.length) return html`<div class="page articles-page view-enter">${empty()}</div>`;

      const counts = topics();
      const saved = savedList();
      const easier = easierList();
      const hasA1A2 = list.some((a) => a.levelBand === "a1a2");
      const hasEasier = list.some((a) => a.levelBand === "easier");
      const hasAdvanced = list.some((a) => a.levelBand === "advanced");
      let pool = level === "saved" ? saved : list;
      if (level !== "saved") pool = pool.filter(levelOk);
      /* Topic counts scoped to level + source + search; source counts
         scoped the other way (level + topic + search). A chip never
         promises pieces the other rows have filtered out. */
      const scoped = (query ? pool.filter(sourceOk).filter(queryOk) : pool.filter(sourceOk));
      const tally = {};
      scoped.forEach((a) => { tally[a.category] = (tally[a.category] || 0) + 1; });
      const filtered = topic === "all" ? scoped : scoped.filter((a) => a.category === topic);
      let srcPool = level === "saved" ? saved : list;
      if (level !== "saved") srcPool = srcPool.filter(levelOk);
      if (topic !== "all") srcPool = srcPool.filter((a) => a.category === topic);
      if (query) srcPool = srcPool.filter(queryOk);
      const srcTally = {};
      srcPool.forEach((a) => { srcTally[a.sourceKey] = (srcTally[a.sourceKey] || 0) + 1; });
      const srcPresent = VS.articlesFetch.SOURCE_KEYS.filter((k) => srcTally[k] > 0 || k === src)
        .concat(srcTally.paste > 0 || src === "paste" ? ["paste"] : []);
      const topicLabel = topic === "all" ? ""
        : (counts.find((c) => c.key === topic) || taxonomy().find((c) => c.key === topic) || { label: "" }).label;
      const kept = keptMap();
      const count = filtered.length;
      const head = level === "saved" ? "Saved"
        : level === "easier" ? "Easier reads"
        : level === "a1a2" ? "A1–A2 reads"
        : level === "advanced" ? "Advanced"
        : topicLabel;
      const countLine = VS.isAr()
        ? (level === "saved" ? VS.msg("{count} saved", { count: VS.uiCount(count, "article") })
          : level === "easier" ? VS.msg("Easier reads — {count}", { count: VS.uiCount(count, "article") })
          : level === "a1a2" ? VS.msg("A1–A2 reads — {count}", { count: VS.uiCount(count, "article") })
          : head ? VS.msg("{head} — {count}", { head: VS.t(head), count: VS.uiCount(count, "article") })
          : VS.uiCount(count, "article"))
        : (head ? `${head} — ${count} ${count === 1 ? "article" : "articles"}`
          : `${count} ${count === 1 ? "article" : "articles"}`);

      const emptyState = query ? html`
          <div class="empty articles-empty">
            <h2>No articles match your search</h2>
            <p>${VS.msg("Nothing matches “{q}”. Try another word, or clear the search to browse everything.", { q: query })}</p>
            <button class="btn btn-primary" type="button" data-action="article-clear-search">Clear search</button>
          </div>`
        : level === "saved" ? savedEmpty()
        : level !== "all" && topic !== "all" ? html`
          <div class="empty articles-empty">
            <h2>No articles at this level in this topic yet</h2>
            <p>Try another level, or another topic.</p>
            <button class="btn btn-primary" type="button" data-action="article-level" data-value="all">Show all levels</button>
            <button class="btn" type="button" data-action="article-reset">All articles</button>
          </div>`
        : level !== "all" ? html`
          <div class="empty articles-empty">
            <h2>No articles at this level yet</h2>
            <p>Try another level, or browse everything.</p>
            <button class="btn btn-primary" type="button" data-action="article-level" data-value="all">Show all articles</button>
          </div>`
        : html`
          <div class="empty articles-empty">
            <h2>No articles in this topic yet</h2>
            <p>Choose another topic.</p>
            <button class="btn btn-primary" type="button" data-action="article-topic" data-value="all">All articles</button>
          </div>`;

      return html`
        <div class="page articles-page view-enter">
          <header class="page-head">
            <div class="page-head-copy">
              <h1>Articles</h1>
            </div>
            <div class="page-head-actions">
              <button class="btn btn-tonal" type="button" data-action="paste-open">${icon("plus", "icon-sm")} ${VS.t("Add an article")}</button>
            </div>
          </header>

          ${freshLine()}
          ${failNote()}
          ${fitNote(easier.length)}
          ${continueStrip()}

          <label class="field articles-search-field">
            ${icon("search", "icon-sm")}
            <span class="sr-only">Search articles</span>
            <input id="articlesSearch" type="search" value="${query}" placeholder="Search title, author or source" autocomplete="off"
              autocapitalize="off" spellcheck="false" enterkeyhint="search" dir="auto">
          </label>

          <div class="articles-filterbar">
            <div class="seg articles-levels" role="group" aria-label="${VS.t("Level")}">
              <button type="button" data-action="article-level" data-value="all" aria-pressed="${level === "all"}">All</button>
              ${hasA1A2 ? html`<button type="button" data-action="article-level" data-value="a1a2" aria-pressed="${level === "a1a2"}">
                ${icon("book-open", "icon-sm")} ${VS.t("A1–A2")}
              </button>` : ""}
              ${hasEasier ? html`<button type="button" data-action="article-level" data-value="easier" aria-pressed="${level === "easier"}">
                ${icon("book-open", "icon-sm")} ${VS.t("Easier A2–B1")}
              </button>` : ""}
              ${hasAdvanced ? html`<button type="button" data-action="article-level" data-value="advanced" aria-pressed="${level === "advanced"}">${VS.t("Advanced C1–C2")}</button>` : ""}
              <button type="button" data-action="article-level" data-value="saved" aria-pressed="${level === "saved"}">
                ${icon("bookmark", "icon-sm")} ${VS.t("Saved")} (${saved.length})
              </button>
            </div>
            <div class="chip-row articles-topics-row" role="group" aria-label="${VS.t("Topics")}">
              <button class="chip" type="button" data-action="article-topic" data-value="all" aria-pressed="${topic === "all"}">All articles <span class="chip-n">${scoped.length}</span></button>
              ${counts.filter((c) => (tally[c.key] || 0) > 0 || c.key === topic).map((c) => html`<button class="chip" type="button" data-action="article-topic" data-value="${c.key}" aria-pressed="${topic === c.key}">${VS.t(c.label)} <span class="chip-n">${tally[c.key] || 0}</span></button>`)}
            </div>
            <div class="chip-row articles-sources-row" role="group" aria-label="${VS.t("Sources")}">
              <button class="chip" type="button" data-action="article-source" data-value="all" aria-pressed="${src === "all"}">All sources <span class="chip-n">${srcPool.length}</span></button>
              ${srcPresent.map((k) => html`<button class="chip" type="button" data-action="article-source" data-value="${k}" aria-pressed="${src === k}">${k === "paste" ? VS.t("Yours") : VS.articlesFetch.SOURCE_NAMES[k]} <span class="chip-n">${srcTally[k] || 0}</span></button>`)}
            </div>
          </div>

          <p class="articles-countline" aria-live="polite">${countLine}</p>

          <div class="articles-entries">
            ${filtered.length ? filtered.map((a, i) => slip(a, kept[a.id] || 0, i === 0, i)) : emptyState}
          </div>

          ${practiceShelf()}
          ${sourceLine()}
          ${pasteSheet()}
        </div>`;
    },

    mount(root) {
      if (listBrowseScroll) { window.removeEventListener("scroll", listBrowseScroll); listBrowseScroll = null; }
      if (listCapture) listCapture.reset();
      listBrowseScroll = listThrottled;
      window.addEventListener("scroll", listBrowseScroll, { passive: true });
      /* A saved place for this exact shelf wins (anchor first, pixels as
         its fallback, decided at save time); the in-memory pixel place
         below remains the fallback when there is no saved record — most
         importantly back from the reader before any record existed. */
      const restoring = listPendingRestore;
      listPendingRestore = false;
      if (restoring && VS.sessions && VS.sessions.scrollRestore) {
        listRestoreBusy = true;
        const done = () => { listRestoreBusy = false; };
        try { Promise.resolve(VS.sessions.scrollRestore(listSig(), listFinder)).then(done, done); }
        catch (e) { done(); }
        restoreScroll = 0;
      } else if (restoreScroll) {
        const to = restoreScroll;
        restoreScroll = 0;
        // go() scrolls every new screen to the top; come back after it, once
        // the cards and the display face have reached their final height.
        const put = () => {
          const max = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
          window.scrollTo(0, Math.min(to, max));
        };
        requestAnimationFrame(() => {
          put();
          if (document.fonts && document.fonts.ready) {
            document.fonts.ready.then(() => requestAnimationFrame(put));
          }
        });
      }
      /* The filter rows are one line each: bring the chosen control into
         its window (scrolling the row only, never the page), fade an
         overflowing row's far edge, and let a mouse or pen drag it —
         the rows hide their scrollbars, and touch keeps its native
         scroll. Listeners live on the row nodes themselves, so a
         re-render retires them with the nodes. */
      const wireRow = (row) => {
        if (!row || row.dataset.bound) return;
        row.dataset.bound = "true";
        const fade = () => {
          const over = row.scrollWidth > row.clientWidth + 1;
          row.classList.toggle("is-overflow", over);
          row.classList.toggle("is-end", !over
            || Math.abs(row.scrollLeft) + row.clientWidth >= row.scrollWidth - 2);
        };
        fade();
        row.addEventListener("scroll", fade, { passive: true });
        let dragX = 0, dragLeft = 0, dragging = false, dragMoved = false;
        /* No pointer capture on the row: capturing would retarget the
           click to the row and swallow every chip press. The drag
           instead listens on the window until it ends, so a plain click
           still lands on its button untouched. */
        const onDragMove = (e) => {
          if (!dragging) return;
          const dx = e.clientX - dragX;
          if (Math.abs(dx) > 6) {
            dragMoved = true;
            row.classList.add("is-dragging");
            row.scrollLeft = dragLeft - dx;
          }
        };
        const endDrag = () => {
          dragging = false;
          row.classList.remove("is-dragging");
          window.removeEventListener("pointermove", onDragMove);
          window.removeEventListener("pointerup", endDrag);
          window.removeEventListener("pointercancel", endDrag);
        };
        row.addEventListener("pointerdown", (e) => {
          if (e.pointerType === "touch" || e.button !== 0) return;
          dragging = true;
          dragMoved = false;
          dragX = e.clientX;
          dragLeft = row.scrollLeft;
          window.addEventListener("pointermove", onDragMove);
          window.addEventListener("pointerup", endDrag);
          window.addEventListener("pointercancel", endDrag);
        });
        /* A drag that moved is not a tap on the chip it started over. */
        row.addEventListener("click", (e) => {
          if (!dragMoved) return;
          dragMoved = false;
          e.preventDefault();
          e.stopPropagation();
        }, true);
      };
      const topicsRow = root.querySelector(".articles-topics-row");
      wireRow(topicsRow);
      wireRow(root.querySelector(".articles-levels"));
      wireRow(root.querySelector(".articles-sources-row"));
      if (topicsRow) {
        const active = topicsRow.querySelector('[aria-pressed="true"]');
        if (active && topicsRow.scrollWidth > topicsRow.clientWidth + 1) {
          const rowRect = topicsRow.getBoundingClientRect();
          const chipRect = active.getBoundingClientRect();
          const delta = (chipRect.left - rowRect.left) - (topicsRow.clientWidth - chipRect.width) / 2;
          topicsRow.scrollLeft += delta;
        }
      }
      /* Live search: typing only schedules the re-render (debounced, so a
         fast typist is not redrawn per keystroke), and the mount puts the
         keyboard back in the field at the same caret — the full re-render
         would otherwise drop focus to <body> mid-word. */
      const searchEl = root.querySelector("#articlesSearch");
      if (searchEl && !searchEl.dataset.bound) {
        searchEl.dataset.bound = "true";
        searchEl.addEventListener("input", () => {
          if (searchTimer) window.clearTimeout(searchTimer);
          searchTimer = window.setTimeout(() => {
            searchTimer = null;
            query = searchEl.value;
            VS.replaceAddress(shelfHref());
            searchFocusBack = true;
            VS.app.render();
          }, 180);
        });
        searchEl.addEventListener("keydown", (e) => {
          if (e.key !== "Enter") return;
          e.preventDefault();
          searchEl.blur();
        });
      }
      /* Paste sheet wiring (rebound per render, the node is fresh):
         every keystroke mirrors into pasteDraft, so even a backdrop
         light-dismiss keeps the text for the next open; Esc asks first. */
      const pasteDlg = root.querySelector("#pasteSheet");
      if (pasteDlg && !pasteDlg.dataset.bound) {
        pasteDlg.dataset.bound = "true";
        const ta = pasteDlg.querySelector("#pasteText");
        if (ta) ta.addEventListener("input", () => { pasteDraft.text = ta.value; pasteCountSync(); });
        [["pasteTitle", "title"], ["pasteFrom", "from"], ["pasteLink", "link"]].forEach(([id, key]) => {
          const el = pasteDlg.querySelector("#" + id);
          if (el) el.addEventListener("input", () => { pasteDraft[key] = el.value; });
        });
        const topicEl = pasteDlg.querySelector("#pasteTopic");
        if (topicEl) topicEl.addEventListener("change", () => { pasteDraft.category = topicEl.value; });
        const fileEl = pasteDlg.querySelector("#pasteFile");
        if (fileEl) fileEl.addEventListener("change", async () => {
          const f = fileEl.files && fileEl.files[0];
          if (!f) return;
          if (f.size > 512 * 1024) { pasteShowError("That file is too big here. Open a smaller text file."); return; }
          try {
            const text = await f.text();
            if (typeof text !== "string") throw new Error("not text");
            if (ta) { ta.value = text.slice(0, 120000); pasteDraft.text = ta.value; }
            pasteDraft.fileName = f.name;
            const nameEl = pasteDlg.querySelector("#pasteFileName");
            if (nameEl) nameEl.textContent = f.name;
            const errEl = pasteDlg.querySelector("#pasteError");
            if (errEl) errEl.hidden = true;
            pasteCountSync();
          } catch (e) {
            pasteShowError("That file couldn't be read as text. Try a .txt or .md file.");
          }
          fileEl.value = "";
        });
        pasteDlg.addEventListener("cancel", (e) => {
          if (pasteDirty() && !pasteConfirming) { e.preventDefault(); pasteCloseGuarded(); }
        });
        pasteDlg.addEventListener("click", (e) => { if (e.target === pasteDlg) pasteCloseGuarded(); });
        pasteCountSync();
      }
      if (searchFocusBack) {
        searchFocusBack = false;
        const s = root.querySelector("#articlesSearch");
        if (s) {
          s.focus({ preventScroll: true });
          try { s.setSelectionRange(s.value.length, s.value.length); } catch (e) { /* a search field always allows it */ }
        }
      }
    },

    leave() {
      captureList();
      if (listCapture) listCapture.cancel();
      if (searchTimer) { window.clearTimeout(searchTimer); searchTimer = null; }
      listScroll = window.scrollY;
      if (listBrowseScroll) { window.removeEventListener("scroll", listBrowseScroll); listBrowseScroll = null; }
    },

    actions: {
      /* A filter change starts its shelf at the top and puts keyboard
         focus back on the pressed control (the re-render replaced it). */
      "article-level"(el) {
        level = el.dataset.value || "all";
        if (level === "a1a2" && articlesReady() && !all().some((a) => a.levelBand === "a1a2")) level = "all";
        if (level === "easier" && articlesReady() && !easierList().length) level = "all";
        if (level === "advanced" && articlesReady() && !all().some((a) => a.levelBand === "advanced")) level = "all";
        VS.replaceAddress(shelfHref());
        VS.app.render();
        window.scrollTo(0, 0);
        const back = VS.$('[data-action="article-level"][data-value="' + level + '"]');
        if (back) back.focus({ preventScroll: true });
      },
      "article-topic"(el) {
        topic = el.dataset.value || "all";
        VS.replaceAddress(shelfHref());
        VS.app.render();
        window.scrollTo(0, 0);
        const back = VS.$('[data-action="article-topic"][data-value="' + topic + '"]');
        if (back) back.focus({ preventScroll: true });
      },
      /* The empty shelf's full reset: level and topic both back to all
         (the search text stays — clearing it has its own door above). */
      "article-reset"() {
        level = "all";
        topic = "all";
        src = "all";
        VS.replaceAddress(shelfHref());
        VS.app.render();
        window.scrollTo(0, 0);
        const back = VS.$('[data-action="article-topic"][data-value="all"]');
        if (back) back.focus({ preventScroll: true });
      },
      "article-source"(el) {
        src = el.dataset.value || "all";
        VS.replaceAddress(shelfHref());
        VS.app.render();
        window.scrollTo(0, 0);
        const back = VS.$('[data-action="article-source"][data-value="' + src + '"]');
        if (back) back.focus({ preventScroll: true });
      },
      "article-clear-search"() {
        query = "";
        VS.replaceAddress(shelfHref());
        VS.app.render();
        const s = VS.$("#articlesSearch");
        if (s) s.focus({ preventScroll: true });
      },
      "article-save": saveAction,
      "paste-open"() {
        const dlg = document.getElementById("pasteSheet");
        if (dlg && !dlg.open) {
          dlg.showModal();
          const t = dlg.querySelector("#pasteText");
          if (t) t.focus({ preventScroll: true });
        }
      },
      "paste-close"() { pasteCloseGuarded(); },
      async "paste-add"() {
        const val = (id) => { const el = document.getElementById(id); return el ? el.value : ""; };
        pasteDraft.title = val("pasteTitle");
        pasteDraft.from = val("pasteFrom");
        pasteDraft.link = val("pasteLink");
        pasteDraft.category = val("pasteTopic") || "world";
        pasteDraft.text = val("pasteText");
        const made = VS.articlesFetch.pastedArticle({
          title: pasteDraft.title, source: pasteDraft.from, url: pasteDraft.link,
          category: pasteDraft.category, text: pasteDraft.text,
        });
        if (!made.ok) {
          pasteShowError(made.error === "short"
            ? "That text is a bit short to read as an article. Paste a longer passage."
            : made.error === "long"
              ? "That text is too long for one article here. Paste the part you want to read."
              : "Paste some article text first — or open a text file.");
          return;
        }
        const res = await VS.store.pastedAdd(made.article);
        if (!res.ok) {
          pasteShowError(res.error === "full"
            ? "Your pasted articles shelf is full. Delete a pasted article you no longer need, then add this one."
            : "Couldn't save it on this device. Your clipboard text is untouched — try again.");
          return;
        }
        pasteDraft = { text: "", title: "", from: "", link: "", category: "world", fileName: "" };
        const dlg = document.getElementById("pasteSheet");
        if (dlg && dlg.open) dlg.close();
        VS.toast(VS.t("Article added to your articles."));
        location.hash = "#/articles/" + res.article.id;
      },
      async "article-delete"(el) {
        const a = find(el.dataset.id);
        if (!a || !isPaste(a)) return;
        const yes = await VS.confirm({
          title: "Delete this pasted article?",
          body: VS.msg("“{title}” will be removed from this device. Words you kept from it stay in your Pocket.", { title: a.title }),
          confirmLabel: "Delete",
          tone: "danger",
        });
        if (!yes) return;
        const gone = await VS.store.pastedRemove(a.id);
        if (!gone) { VS.toast(VS.t("Couldn't delete it. Try again.")); return; }
        VS.toast(VS.t("Pasted article deleted."), {
          label: "Undo",
          run: async () => { await VS.store.pastedRestore(gone); VS.app.render(); },
        });
        VS.app.render();
        const back = VS.$('[data-action="article-source"]');
        if (back) back.focus({ preventScroll: true });
      },
    },
  };

  /* ── The reader ─────────────────────────────────────────────────
     The page is deliberately plain: one column, generous leading, the
     article's own headings. Every paragraph carries the sentence the word
     was met in, so a kept word arrives in the wallet with its context.
     Word buttons are not in the tab order here: a novel-length article
     should not be a thousand tab stops. They still open on tap and click. */
  function paragraph(b, a, first, seenH2) {
    /* F3: a body that opens at h3 data renders as h2 until an h2 has been seen,
       so the outline under the reading-title h1 never skips a level. */
    if (b.t === "h2") return html`<h2 class="reading-h2"><span class="tap-line" data-sentence="${b.text}" data-source="${sourceOf(a)}" data-kind="article">${VS.ui.tapWords(b.text, { all: true, tab: false, punctuation: true })}</span></h2>`;
    if (b.t === "h3") {
      const level = seenH2 ? 3 : 2;
      return level === 3
        ? html`<h3 class="reading-h3"><span class="tap-line" data-sentence="${b.text}" data-source="${sourceOf(a)}" data-kind="article">${VS.ui.tapWords(b.text, { all: true, tab: false, punctuation: true })}</span></h3>`
        : html`<h2 class="reading-h2"><span class="tap-line" data-sentence="${b.text}" data-source="${sourceOf(a)}" data-kind="article">${VS.ui.tapWords(b.text, { all: true, tab: false, punctuation: true })}</span></h2>`;
    }
    if (b.t === "blockquote") {
      return html`<blockquote class="reading-quote" data-sentence="${b.text}" data-source="${sourceOf(a)}" data-kind="article">${VS.ui.tapWords(b.text, { all: true, tab: false, punctuation: true })}</blockquote>`;
    }
    return html`<p class="reading-p${first ? " reading-open" : ""}" data-sentence="${b.text}" data-source="${sourceOf(a)}" data-kind="article">${VS.ui.tapWords(b.text, { all: true, tab: false, punctuation: true })}</p>`;
  }

  /** Back keeps the shelf the learner came from: level, topic and search. */
  function listHref() {
    return shelfHref();
  }

  /* The reader's place (decisions 9 + 11): the block at the top of the
     screen, by its index among the body's block children, plus its viewport
     offset — so a different text size on return reflows around the same
     paragraph instead of landing at the same pixels. Captured from the
     existing progress tick, throttled, rather than a second listener. */
  const readerSig = () => {
    try { return VS.sessions && VS.sessions.sigBrowse ? VS.sessions.sigBrowse("article", { id: readerId }) : null; }
    catch (e) { return null; }
  };
  function captureReader() {
    if (!VS.sessions || !VS.sessions.scrollSave || readerRestoreBusy || !readerId) return;
    const sig = readerSig();
    if (!sig) return;
    let anchor = null;
    const fsEl = document.fullscreenElement;
    const yNow = fsEl ? fsEl.scrollTop : window.scrollY;
    const body = yNow > 0 ? VS.$(".reading-body") : null;
    if (body) {
      const kids = body.children;
      for (let i = 0; i < kids.length; i++) {
        const r = kids[i].getBoundingClientRect();
        if (r && r.bottom > 90 && r.top < window.innerHeight) {
          anchor = { sel: "index", key: i, dy: -Math.round(r.top) };
          break;
        }
      }
    }
    VS.sessions.scrollSave(sig, { y: window.scrollY, anchor, dy: anchor ? anchor.dy : 0 });
  }
  const readerCapture = VS.sessions && VS.sessions.trailingCapture ? VS.sessions.trailingCapture(captureReader, 200) : null;
  if (readerCapture && VS.sessions.registerScrollCapture) VS.sessions.registerScrollCapture(readerCapture.flush);
  function readerFinder(anchor) {
    if (!anchor || anchor.sel !== "index" || anchor.key == null) return null;
    const idx = Math.floor(Number(anchor.key));
    if (!isFinite(idx)) return null;
    const body = VS.$(".reading-body");
    if (!body) return null;
    return idx >= 0 && idx < body.children.length ? body.children[idx] : null;
  }

  /** The next unread piece, preferring the same topic. If the room is
      finished, offer the newest article instead of a dead end. */
  function nextIn(a) {
    const list = all().filter((x) => x.id !== a.id);
    /* A paste leads to the learner's other pastes before the fetched shelf. */
    const same = list.filter((x) => x.sourceKey === a.sourceKey);
    /* An easier read leads to another easier read before the harder room. */
    const easy = isEasier(a) ? list.filter(isEasier) : [];
    return same.find((x) => x.category === a.category && !VS.store.articleIsRead(x.id))
      || same.find((x) => !VS.store.articleIsRead(x.id))
      || easy.find((x) => x.category === a.category && !VS.store.articleIsRead(x.id))
      || easy.find((x) => !VS.store.articleIsRead(x.id))
      || list.find((x) => x.category === a.category && !VS.store.articleIsRead(x.id))
      || list.find((x) => !VS.store.articleIsRead(x.id))
      || same[0] || list[0] || null;
  }

  function credit(a) {
    if (isPaste(a)) {
      return html`
        <details class="reading-credit">
          <summary>About this copy</summary>
          <p><b>${a.title}</b> is your own copy, kept only on this device. Nothing was sent anywhere.
            ${a.url ? html`Originally at <a href="${a.url}" target="_blank" rel="noopener">${VS.escape(a.origin || a.url)}</a>.` : ""}</p>
        </details>`;
    }
    const licenseUrl = a.licenseUrl || "https://creativecommons.org/licenses/by-nd/4.0/";
    if (isSimple(a)) {
      return html`
        <details class="reading-credit">
          <summary>Source and licence</summary>
          <p><b>${a.title}</b> is from <a href="${a.url}" target="_blank" rel="noopener">${a.source}</a>,
            written by <a href="${a.historyUrl || a.url}" target="_blank" rel="noopener">its volunteer editors</a>,
            and republished under <a href="${licenseUrl}" target="_blank" rel="noopener">${a.license}</a>.</p>
          <p>${a.changes || "Pictures, tables and reference lists are left out."}</p>
        </details>`;
    }
    return html`
      <details class="reading-credit">
        <summary>Source and licence</summary>
        <p><b>${a.title}</b>${a.author ? ` by ${a.author}` : ""} is republished from
          <a href="${a.url}" target="_blank" rel="noopener">${a.source}</a> under
          <a href="${licenseUrl}" target="_blank" rel="noopener">${a.license}</a>.
          Read the <a href="${a.url}" target="_blank" rel="noopener">original article</a> at ${a.source}.</p>
        <p>${a.changes || (/ND/.test(a.license || "") ? "Photographs are not included. The text is unchanged." : "Photographs and embeds are not included.")}</p>
      </details>`;
  }

  /* The margin: everything the learner gathered from this one article,
     kept beside the text instead of only at its end. Kept words wear the
     highlighter in the body (mount adds it) and list here with the
     sentence they were met in; tapping one returns to that sentence.
     The lookup field is the keyboard path into the same tap-word flow. */
  function margin(a) {
    const entries = keptEntries(a);
    const heads = (a.body || []).map((b, i) => ({ b, i })).filter((x) => x.b.t === "h2" || x.b.t === "h3");
    return html`
      <aside class="reading-margin" aria-labelledby="readingMarginTitle">
        <div class="reading-margin-head">
          <h2 id="readingMarginTitle" tabindex="-1">In your margin</h2>
          <p class="reading-margin-note">Words you keep while reading stay highlighted in the text and gather here, with the sentence you met them in.</p>
        </div>
        ${entries.length ? html`
          <ul class="reading-kept-list">
            ${entries.map((e) => html`
              <li><button class="reading-kept-item" type="button" data-action="reading-kept-jump" data-word="${String(e.word || "").toLowerCase()}">
                <span class="reading-kept-word">${e.word}</span>
                <span class="reading-kept-sent">${e.sentence || ""}</span>
              </button></li>`)}
          </ul>`
          : html`<p class="reading-margin-empty">Nothing kept yet. Tap a word to hear it, then keep it from its lookup page.</p>`}
        ${heads.length > 1 ? html`
          <nav class="reading-contents" aria-label="In this article">
            <p class="reading-contents-title">In this article</p>
            <ul class="reading-contents-list">
              ${heads.map((x) => html`<li><button class="reading-contents-item" type="button" data-action="reading-jump" data-block="${x.i}">${x.b.text}</button></li>`)}
            </ul>
          </nav>` : ""}
        <div class="reading-lookup">
          <label class="reading-lookup-label" for="readingLookupInput">Look up a word</label>
          <div class="reading-lookup-row">
            <input class="reading-lookup-input" id="readingLookupInput" type="text" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Type a word" aria-describedby="readingLookupNote">
            <button class="btn btn-tonal" type="button" data-action="reading-lookup">Look up</button>
          </div>
          <p class="reading-lookup-note" id="readingLookupNote">For keyboard readers: type a word from the text to hear it and open its meaning.</p>
        </div>
        <div class="reading-margin-foot">${credit(a)}</div>
      </aside>`;
  }

  /* ── Listen, Focus, Find and the mobile margin ───────────────────
     Listen speaks block by block through VS.speech (sentence chunks,
     the current block underlined in brand-soft — yellow stays memory).
     A generation token is the guard: stop() fires the utterance's done
     hook, so every callback checks it still belongs to this playback. */
  function listenSyncBtn() {
    const btn = document.querySelector(".reading-listen-btn");
    if (!btn) return;
    btn.setAttribute("aria-pressed", String(!!listenState));
    const label = btn.querySelector(".reading-listen-text");
    if (label) label.textContent = VS.t(listenState ? "Stop" : "Listen");
  }
  function clearListeningMarks() {
    document.querySelectorAll(".reading-body .is-listening, .reading-body .is-karaoke")
      .forEach((el) => el.classList.remove("is-listening", "is-karaoke"));
    if (listenState) listenState.karaokeEl = null;
  }
  function clearKaraokeTimer() {
    if (listenState && listenState.karaokeTimer) {
      clearTimeout(listenState.karaokeTimer);
      listenState.karaokeTimer = null;
    }
  }
  /* The karaoke marker: the single tap-word being spoken right now,
     wearing our yellow highlighter with a brand outline, so the word
     being said reads apart from a kept word's still yellow. */
  function highlightKaraokeAt(globalOffset) {
    if (!listenState) return;
    const el = bodyBlockEl(listenState.idx);
    if (!el) return;
    const spans = tapWordSpans(el);
    /* An offset in the gap after a word (space, punctuation) stays on
       that word — jumping to the next would mark ahead of the voice. */
    const span = spans.find((s) => globalOffset >= s.start && globalOffset < s.end)
      || spans.slice().reverse().find((s) => s.start <= globalOffset)
      || spans[0];
    if (!span || span.btn === listenState.karaokeEl) return;
    if (listenState.karaokeEl) listenState.karaokeEl.classList.remove("is-karaoke");
    span.btn.classList.add("is-karaoke");
    listenState.karaokeEl = span.btn;
  }
  /* Spoken-length weights for the estimate path. A flat per-word pace
     races ahead wherever speech is slower than average — dates and
     numbers above all ("1000 BC", "22 Dec" are several spoken words
     hiding in short tokens), and spelled-out capitals (BC, USA). */
  function numWordCount(n) {
    if (n === 0) return 1;
    const under1000 = (x) => {
      let c = 0;
      if (x >= 100) { c += 1; x %= 100; }
      if (x >= 20) { c += 1; if (x % 10) c += 1; }
      else if (x > 0) c += 1;
      return c;
    };
    let c = 0;
    let rest = n;
    [1000000000, 1000000, 1000].forEach((scale) => {
      if (rest >= scale) { c += under1000(Math.floor(rest / scale)) + 1; rest %= scale; }
    });
    return c + under1000(rest);
  }
  function tokenWeight(raw) {
    const clean = String(raw || "").replace(/^[^A-Za-z0-9]+|[^A-Za-z0-9]+$/g, "");
    if (!clean) return 0.3;
    if (/^\d[\d,]*(\.\d+)?$/.test(clean)) {
      const parts = clean.replace(/,/g, "").split(".");
      const n = parseInt(parts[0], 10) || 0;
      let w;
      if (!parts[1] && parts[0].length === 4 && n >= 1000 && n <= 2999) {
        const pair = (p) => {
          const v = parseInt(p, 10);
          if (v === 0) return 1;
          if (v < 20) return 1;
          return v % 10 === 0 ? 1 : 2;
        };
        w = pair(parts[0].slice(0, 2)) + pair(parts[0].slice(2));
      } else {
        w = numWordCount(n);
      }
      if (parts[1]) w += 1 + parts[1].length;
      return Math.max(1, w * 1.15);
    }
    if (/^[A-Z]{2,}$/.test(clean)) return clean.length;
    const groups = (clean.toLowerCase().match(/[aeiouy]+/g) || []).length;
    return Math.max(0.7, Math.min(2.4, groups / 1.2 || 1));
  }
  function startKaraokeEstimate(gen, chunkText, chunkOffset) {
    if (!listenState || listenState.boundaryTaken) return;
    const tokens = [];
    const re = /\S+/g;
    let m;
    while ((m = re.exec(chunkText))) tokens.push({ at: m.index, w: tokenWeight(m[0]) });
    if (!tokens.length) return;
    listenState.chunkWeight = tokens.reduce((sum, t) => sum + t.w, 0);
    if (!listenState.chunkStartedAt) listenState.chunkStartedAt = performance.now();
    const pace = listenState.paceMs || 460;
    let i = 0;
    const step = () => {
      if (!listenState || gen !== listenGen || listenState.boundaryTaken) return;
      highlightKaraokeAt(chunkOffset + tokens[i].at);
      i++;
      if (i < tokens.length) listenState.karaokeTimer = setTimeout(step, tokens[i].w * pace);
    };
    step();
  }
  function stopListen() {
    clearKaraokeTimer();
    listenState = null;
    listenGen++;
    clearListeningMarks();
    if (VS.speech && VS.speech.stop) VS.speech.stop();
    listenSyncBtn();
  }
  function bodyBlockEl(i) {
    const body = document.querySelector(".reading-body");
    return body && body.children[i] ? body.children[i] : null;
  }
  function speakListenBlock(gen) {
    if (!listenState || gen !== listenGen) return;
    const blocks = listenState.a.body || [];
    if (listenState.idx >= blocks.length) { stopListen(); return; }
    clearListeningMarks();
    const el = bodyBlockEl(listenState.idx);
    if (el) {
      el.classList.add("is-listening");
      if (listenState.follow) {
        listenState.expectUntil = Date.now() + 900;
        const reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        el.scrollIntoView({ block: "center", behavior: reduce ? "auto" : "smooth" });
      }
    }
    listenState.chunkCursor = 0;
    speakListenChunk(gen, 0, VS.speech._chunks(blocks[listenState.idx].text));
  }
  function speakListenChunk(gen, ci, chunks) {
    if (!listenState || gen !== listenGen) return;
    if (ci >= chunks.length) { listenState.idx++; speakListenBlock(gen); return; }
    const ls = listenState;
    const blockText = (ls.a.body[ls.idx] || {}).text || "";
    const at = blockText.indexOf(chunks[ci], ls.chunkCursor || 0);
    const chunkOffset = at >= 0 ? at : (ls.chunkCursor || 0);
    ls.chunkCursor = chunkOffset + chunks[ci].length;
    ls.boundaryTaken = false;
    ls.chunkWeight = 0;
    ls.chunkStartedAt = 0;
    let started = false;
    VS.speech.say(chunks[ci], null, null, true, (ok) => {
      if (!listenState || gen !== listenGen) return;
      clearKaraokeTimer();
      /* A failed voice stops the reading with one honest line instead
         of racing silently through every block to the end. */
      if (ok === false) {
        stopListen();
        VS.toast(VS.t("The voice didn't start. Check your volume, then tap again."));
        return;
      }
      /* Calibrate the estimate pace from how long this chunk really
         took, weighted by spoken length — dates stop drifting ahead. */
      if (ls.chunkWeight > 0 && ls.chunkStartedAt) {
        const measured = (performance.now() - ls.chunkStartedAt) / ls.chunkWeight;
        if (measured > 80 && measured < 2000) {
          ls.paceMs = Math.max(220, Math.min(900, ((ls.paceMs || measured) + measured) / 2));
        }
      }
      speakListenChunk(gen, ci + 1, chunks);
    }, (charIndex) => {
      if (!listenState || gen !== listenGen) return;
      ls.boundaryTaken = true;
      clearKaraokeTimer();
      highlightKaraokeAt(chunkOffset + charIndex);
    }, () => {
      if (!listenState || gen !== listenGen || started) return;
      started = true;
      if (!ls.chunkStartedAt) ls.chunkStartedAt = performance.now();
      if (!ls.boundaryTaken && !ls.chunkWeight) startKaraokeEstimate(gen, chunks[ci], chunkOffset);
    });
    /* Backstop for engines that report neither start nor boundaries:
       begin the (weighted) estimate late rather than never. */
    ls.karaokeTimer = setTimeout(() => {
      if (!listenState || gen !== listenGen || started || ls.boundaryTaken) return;
      ls.karaokeTimer = null;
      startKaraokeEstimate(gen, chunks[ci], chunkOffset);
    }, 1500);
  }
  function startListen(a) {
    if (!VS.speech || !VS.speech.supported) {
      VS.toast(VS.t("This browser has no voice. Open the app in Chrome, Edge or Safari to hear words."));
      return;
    }
    if (!VS.store.settings().sound) {
      VS.toast(VS.t("Sound is off, so the word stays quiet. Turn it on in Settings to hear words."));
      return;
    }
    const begin = () => {
      if (!document.contains(document.querySelector(".reading-body"))) return;
      const body = document.querySelector(".reading-body");
      let start = 0;
      if (body) {
        for (let i = 0; i < body.children.length; i++) {
          const r = body.children[i].getBoundingClientRect();
          if (r.bottom > 140) { start = i; break; }
          start = i;
        }
      }
      listenState = {
        a, idx: start, follow: true, expectUntil: 0,
        paceMs: Math.round(1000 / (2.4 * (VS.store.settings().rate || 0.9))),
      };
      const gen = ++listenGen;
      listenSyncBtn();
      speakListenBlock(gen);
    };
    /* Chrome hands out no voices until voiceschanged fires; speaking
       before that is silently lost chunk after chunk. Wait (briefly)
       for the list, then begin — a timeout still begins, and a voice
       failure now stops the queue instead of racing to the end. */
    const synth = window.speechSynthesis;
    if (synth && !synth.getVoices().length && synth.addEventListener) {
      let gone = false;
      const go = () => {
        if (gone) return;
        gone = true;
        synth.removeEventListener("voiceschanged", go);
        if (listenState && listenState.pending) begin();
      };
      synth.addEventListener("voiceschanged", go);
      setTimeout(go, 2000);
      listenState = { a, idx: 0, follow: true, expectUntil: 0, pending: true };
      listenSyncBtn();
      return;
    }
    begin();
  }

  /* Focus mode: a quiet page first (CSS), browser fullscreen only as an
     enhancement where the element API exists — iPhone Safari simply
     never enters it and the quiet page is the whole feature there. */
  function focusSyncBtn() {
    const btn = document.getElementById("readingFocusBtn");
    if (!btn) return;
    btn.setAttribute("aria-pressed", String(focusOn));
    btn.innerHTML = String(html`${icon(focusOn ? "minimize" : "maximize", "icon-sm")}<span class="reading-aa-label">${VS.t(focusOn ? "Exit focus" : "Focus")}</span>`);
  }
  function setFocus(on, withFullscreen = true) {
    focusOn = on;
    const root = document.querySelector(".reading");
    if (root) root.classList.toggle("is-focus", on);
    focusEl = on ? root : null;
    focusSyncBtn();
    if (!on) closeQuickPop();
    if (on) {
      if (withFullscreen && root && document.fullscreenElement !== root &&
          document.fullscreenEnabled && root.requestFullscreen) {
        focusArmedAt = Date.now();
        try {
          const p = root.requestFullscreen({ navigationUI: "hide" });
          if (p && p.catch) p.catch(() => {});
        } catch (e) { /* quiet mode alone still stands */ }
      }
    } else if (root && document.fullscreenElement === root && document.exitFullscreen) {
      try {
        const p = document.exitFullscreen();
        if (p && p.catch) p.catch(() => {});
      } catch (e) { /* the browser already left fullscreen */ }
    }
  }
  /* A fullscreen exit turns Focus off only when it is the learner's own
     Esc in this very reader node. Exits caused by navigating to a word
     lookup (refocusId pending), by the reader node being replaced on a
     re-render, or arriving just after we (re)armed fullscreen on return
     are not the learner leaving Focus, and must not cancel it. */
  function syncFocusFullscreen() {
    if (document.fullscreenElement || !focusOn || refocusId) return;
    if (Date.now() - focusArmedAt < 1500) return;
    const root = document.querySelector(".reading");
    if (focusEl && root && root !== focusEl) return;
    setFocus(false);
  }
  /* Selection Translate (views/selection-pop.js) asks here before it
     navigates to the lookup page, so Focus can be waiting on return —
     and in Focus it never navigates at all: the quick panel answers. */
  VS._readerRefocus = () => { if (focusOn) refocusId = readerId; };
  VS._readerQuickPop = (info) => {
    if (!focusOn || !info || !info.phrase) return false;
    return openQuickPop(info.phrase, info.sentence, info.source, info.kind, null);
  };

  /* Find: ranges over the rendered text (CSS Custom Highlight where
     available, tap-word classes as the fallback). No DOM text changes,
     so tap-words keep working inside a highlight. */
  function tapWordSpans(el) {
    const spans = [];
    if (!el || !document.createTreeWalker) return spans;
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    let pos = 0, node;
    const byBtn = new Map();
    while ((node = walker.nextNode())) {
      const len = node.nodeValue.length;
      const btn = node.parentElement && node.parentElement.closest
        ? node.parentElement.closest(".tap-word") : null;
      if (btn) {
        if (!byBtn.has(btn)) { const s = { btn, start: pos, end: pos + len }; byBtn.set(btn, s); spans.push(s); }
        else byBtn.get(btn).end = pos + len;
      }
      pos += len;
    }
    return spans;
  }
  function rangeOverText(el, start, end) {
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    let pos = 0, node, sNode = null, sOff = 0, eNode = null, eOff = 0;
    while ((node = walker.nextNode())) {
      const len = node.nodeValue.length;
      if (!sNode && pos + len > start) { sNode = node; sOff = start - pos; }
      if (pos + len >= end) { eNode = node; eOff = end - pos; break; }
      pos += len;
    }
    if (!sNode || !eNode) return null;
    const r = document.createRange();
    r.setStart(sNode, sOff);
    r.setEnd(eNode, eOff);
    return r;
  }
  function clearFindMarks() {
    document.querySelectorAll(".reading-body .is-find, .reading-body .is-find-current")
      .forEach((el) => el.classList.remove("is-find", "is-find-current"));
    if (window.CSS && CSS.highlights) {
      CSS.highlights.delete("reading-find");
      CSS.highlights.delete("reading-find-current");
    }
  }
  function paintFind() {
    clearFindMarks();
    if (!findState || !findState.hits.length) return;
    const custom = !!(window.CSS && CSS.highlights && typeof Highlight !== "undefined");
    const allRanges = [], curRanges = [];
    findState.hits.forEach((hit, hi) => {
      const el = bodyBlockEl(hit.block);
      if (!el) return;
      const current = hi === findState.idx;
      let painted = false;
      if (custom) {
        const r = rangeOverText(el, hit.at, hit.at + hit.len);
        if (r) { (current ? curRanges : allRanges).push(r); painted = true; }
      }
      if (!painted) {
        tapWordSpans(el).forEach((s) => {
          if (hit.at < s.end && hit.at + hit.len > s.start) {
            s.btn.classList.add(current ? "is-find-current" : "is-find");
          }
        });
      }
    });
    if (custom) {
      try {
        if (allRanges.length) CSS.highlights.set("reading-find", new Highlight(...allRanges));
        if (curRanges.length) CSS.highlights.set("reading-find-current", new Highlight(...curRanges));
      } catch (e) { /* classes paint on the next apply */ }
    }
  }
  function findCountSync() {
    const el = document.getElementById("readingFindCount");
    if (!el) return;
    if (!findState || !findState.hits.length) {
      el.textContent = findState && findState.q ? VS.t("No matches") : "";
      return;
    }
    el.textContent = VS.msg("{cur} of {total}", { cur: findState.idx + 1, total: findState.hits.length });
  }
  function showFindCurrent(focusWord) {
    if (!findState || !findState.hits.length) return;
    paintFind();
    findCountSync();
    const hit = findState.hits[findState.idx];
    const el = bodyBlockEl(hit.block);
    if (!el) return;
    const reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollIntoView({ block: "center", behavior: reduce ? "auto" : "smooth" });
    if (focusWord) {
      const span = tapWordSpans(el).find((s) => hit.at < s.end && hit.at + hit.len > s.start);
      if (span) span.btn.focus({ preventScroll: true });
    }
  }
  function applyFind(a) {
    const inp = document.getElementById("readingFindInput");
    const q = inp ? inp.value : "";
    const hits = a && Array.isArray(a.body) ? VS.articlesFetch.findInBlocks(a.body, q) : [];
    findState = { hits, idx: 0, q };
    paintFind();
    findCountSync();
    if (hits.length) showFindCurrent(false);
  }
  function gotoFind(dir) {
    if (!findState || !findState.hits.length) return;
    const n = findState.hits.length;
    findState.idx = ((findState.idx + dir) % n + n) % n;
    showFindCurrent(true);
  }
  function closeFindBar() {
    const bar = document.getElementById("readingFindbar");
    if (bar) bar.hidden = true;
    const btn = document.getElementById("readingFindBtn");
    if (btn) btn.setAttribute("aria-pressed", "false");
    findState = null;
    clearFindMarks();
    const count = document.getElementById("readingFindCount");
    if (count) count.textContent = "";
    if (btn) btn.focus({ preventScroll: true });
  }

  /* The margin on small screens lives in a sheet: the one aside node
     moves into the dialog and back on close, scroll restored. */
  function openMarginSheet() {
    const aside = document.querySelector(".reading-margin");
    const slot = document.getElementById("readingMarginSlot");
    const dlg = document.getElementById("readingMarginSheet");
    if (!aside || !slot || !dlg || dlg.open) return;
    marginScroll = window.scrollY;
    if (slot.moveBefore) slot.moveBefore(aside, null);
    else slot.appendChild(aside);
    dlg.showModal();
    const h = aside.querySelector("#readingMarginTitle");
    if (h) h.focus({ preventScroll: true });
  }
  function closeMarginSheet() {
    const dlg = document.getElementById("readingMarginSheet");
    if (dlg && dlg.open) dlg.close();
  }
  function restoreMarginAside() {
    const dlg = document.getElementById("readingMarginSheet");
    const aside = dlg ? dlg.querySelector(".reading-margin") : null;
    const layout = document.querySelector(".reading-layout");
    if (aside && layout) layout.appendChild(aside);
    if (marginScroll != null) { window.scrollTo(0, marginScroll); marginScroll = null; }
    const bar = document.getElementById("readingKeptbar");
    if (bar) bar.focus({ preventScroll: true });
  }

  /* ── Focus quick lookup: the meaning without leaving the page ────
     In Focus a tapped word never navigates: this panel shows the
     Arabic meaning (the lookup home's primary line, D-019) and Add to
     pocket, while the learner stays in Focus on the same line. All
     the ways a word can be asked for land here when Focus is on:
     tap a word (hear-first still runs), selection Translate, the
     margin lookup field, and Enter on a Find match. Outside Focus
     every one of those keeps the full lookup page as before. */
  function paintQuickPop(state, data) {
    if (!quickPop || quickPop.gen !== state.gen) return;
    const body = document.getElementById("readingQuickPopBody");
    const keep = document.getElementById("readingQuickPopKeep");
    state.data = data;
    if (body) {
      /* The sanctioned lookup gloss line (views/word-pop.js), reused
         verbatim — the Arabic meaning's one helper, here as in there. */
      const glossHtml = VS.popArabicLine && data.arabic ? VS.popArabicLine({ arabic: data.arabic }) : "";
      body.innerHTML = glossHtml
        ? String(glossHtml)
        : String(html`<p class="reading-quickpop-none">${VS.t("No Arabic meaning yet.")}</p>`);
    }
    if (keep) {
      if (data.known) { keep.disabled = true; keep.textContent = VS.t("Already one of your words"); }
      else { keep.disabled = false; keep.textContent = VS.t("Add to pocket"); }
    }
  }
  async function loadQuickPop(state) {
    const known = VS.findWord ? VS.findWord(state.phrase) : null;
    if (known && known.arabic) { paintQuickPop(state, { arabic: known.arabic, known: true }); return; }
    if (VS.autofill && VS.autofill.enabled && VS.autofill.enabled() && navigator.onLine) {
      try {
        let senses = [];
        if (VS.autofill.lookup) {
          const res = await VS.autofill.lookup(state.phrase, state.sentence || undefined);
          senses = (res && res.senses) || [];
        } else {
          senses = await VS.autofill.senses(state.phrase, state.sentence || undefined);
        }
        if (!quickPop || quickPop.gen !== state.gen) return;
        const withDef = (senses || []).find((s) => s && s.definition && s.arabic);
        const glossOnly = (senses || []).find((s) => s && s.arabic);
        paintQuickPop(state, {
          arabic: (known && known.arabic) || (withDef && withDef.arabic) || (glossOnly && glossOnly.arabic) || "",
          known: !!known,
        });
        return;
      } catch (e) { /* fall through to the quiet no-gloss panel */ }
    }
    paintQuickPop(state, { arabic: (known && known.arabic) || "", known: !!known });
  }
  function openQuickPop(phrase, sentence, source, kind, invokerEl) {
    const dlg = document.getElementById("readingQuickPop");
    if (!dlg || !phrase) return false;
    const gen = ++quickPopGen;
    quickPop = {
      phrase, sentence: sentence || "", source: source || "", kind: kind || "article",
      gen, wantOpen: true, invokerEl: invokerEl || null, data: null,
    };
    const title = dlg.querySelector("#readingQuickPopTitle");
    if (title) title.textContent = phrase;
    const body = dlg.querySelector("#readingQuickPopBody");
    if (body) body.innerHTML = String(html`<p class="reading-quickpop-loading">${VS.t("Looking up…")}</p>`);
    const keep = dlg.querySelector("#readingQuickPopKeep");
    if (keep) { keep.disabled = false; keep.textContent = VS.t("Add to pocket"); }
    const status = dlg.querySelector("#readingQuickPopStatus");
    if (status) status.textContent = "";
    if (!dlg.open) dlg.showModal();
    loadQuickPop(quickPop);
    return true;
  }
  function closeQuickPop() {
    if (quickPop) quickPop.wantOpen = false;
    const dlg = document.getElementById("readingQuickPop");
    const invoker = quickPop && quickPop.invokerEl;
    quickPop = null;
    if (dlg && dlg.open) dlg.close();
    if (invoker && invoker.isConnected) invoker.focus({ preventScroll: true });
  }

  VS.views.article = {
    title: () => "Article",
    contentTitle: (p) => (find(p.id) || {}).title,

    /* The shelf travels with the link (decision 11): the level/topic/search
       params from the list, the next-article door or a bookmark, parsed
       exactly as the list parses them. No params (an old bare bookmark) is
       All, as a refresh of a bare link has always meant. */
    start(p) {
      ensureData();
      /* Coming back from a word lookup keeps Focus (refocusId names
         this article); every other arrival starts unfocused. */
      if (!(refocusId && refocusId === String(p && p.id != null ? p.id : ""))) {
        focusOn = false;
        refocusId = null;
      } else {
        focusOn = true;
      }
      stopListen();
      findState = null;
      readerId = p && p.id != null ? String(p.id) : "";
      const shelf = parseShelf((p && p.query) || "");
      topic = shelf.topic;
      level = shelf.level;
      query = shelf.query;
      src = shelf.src;
      if (readerCapture) readerCapture.reset();
      readerPendingRestore = !!browseRecord(readerSig());
    },

    render(p) {
      if (!articlesReady()) return dataLoading();
      const a = find(p.id);
      if (!a) {
        return html`
          <div class="page articles-page view-enter">
            <div class="empty">
              <h1>Article not found</h1>
              <p>This link may be from an older build, or the article has left the reading list.</p>
              <a class="btn btn-primary" href="${listHref()}">${icon("arrow-left", "icon-sm")} All articles</a>
            </div>
          </div>`;
      }
      const read = VS.store.articleIsRead(a.id);
      const entries = keptEntries(a);
      const kept = entries.length;
      const next = nextIn(a);
      const prefs = readPrefs();
      const shelfLabel = level === "saved" ? "Saved articles"
        : level === "easier" ? "Easier reads"
        : level === "a1a2" ? "A1–A2 reads"
        : level === "advanced" ? "Advanced reads"
        : topic === "all" ? "Articles"
        : ((taxonomy().find((c) => c.key === topic) || {}).label || "Articles");
      return html`
        <div class="reading view-enter" ${VS.raw(readAttrs(prefs))}>
          <div class="reading-minihead">
            <a class="reading-back" href="${listHref()}">${icon("arrow-left", "icon-sm")} ${VS.t(shelfLabel)}</a>
            <span class="reading-mini-title">${a.title}</span>
            <div class="reading-tools-right">
              <span class="reading-progress-wrap">
                <span class="reading-progress" role="progressbar" aria-label="Reading progress" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><i></i></span>
                <span class="reading-progress-text" aria-hidden="true">0%</span>
              </span>
              <button class="reading-aa reading-listen-btn" type="button" data-action="reading-listen" aria-pressed="false" aria-label="${VS.t("Listen to this article")}" title="${VS.t("Listen")}">${icon("headphones", "icon-sm")}<span class="reading-aa-label reading-listen-text">${VS.t("Listen")}</span></button>
              <button class="reading-aa" id="readingFindBtn" type="button" data-action="reading-find-open" aria-pressed="false" aria-label="${VS.t("Find in this article")}" title="${VS.t("Find")}">${icon("search", "icon-sm")}<span class="reading-aa-label">${VS.t("Find")}</span></button>
              <button class="reading-aa" id="readingFocusBtn" type="button" data-action="reading-focus" aria-pressed="false" aria-label="${VS.t("Focus mode")}" title="${VS.t("Focus")}">${icon("maximize", "icon-sm")}<span class="reading-aa-label">${VS.t("Focus")}</span></button>
              <button class="reading-aa" type="button" data-action="reading-prefs-open" aria-label="Aa Text: reading settings" aria-haspopup="dialog" aria-controls="readingPrefs" title="Reading settings">
                <span class="reading-aa-mark" aria-hidden="true">Aa</span>
                <span class="reading-aa-label">Text</span>
              </button>
            </div>
          </div>

          <div class="reading-findbar" id="readingFindbar" hidden>
            <span class="reading-find-icon" aria-hidden="true">${icon("search", "icon-sm")}</span>
            <label class="sr-only" for="readingFindInput">${VS.t("Find in this article")}</label>
            <input id="readingFindInput" type="search" placeholder="${VS.t("Find in this article")}" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="search">
            <span class="reading-find-count" id="readingFindCount" aria-live="polite"></span>
            <button class="icon-btn" type="button" data-action="reading-find-prev" aria-label="${VS.t("Previous match")}">${icon("chevron-up", "icon-sm")}</button>
            <button class="icon-btn" type="button" data-action="reading-find-next" aria-label="${VS.t("Next match")}">${icon("chevron-down", "icon-sm")}</button>
            <button class="icon-btn" type="button" data-action="reading-find-close" aria-label="${VS.t("Close find")}">${icon("x", "icon-sm")}</button>
          </div>
          <button class="reading-keptbar is-off" id="readingKeptbar" type="button" data-action="reading-kept-open">
            ${icon("pocket", "icon-sm")}<span>${kept ? VS.msg("{words} kept · View margin", { words: VS.uiCount(kept, "word") }) : VS.t("In your margin")}</span>
          </button>

          <article class="reading-article">
            <header class="reading-head">
              <div class="reading-head-top">
                <span class="reading-topic-tab">${a.categoryName}</span>
                ${a.level ? VS.ui.levelBadge({ level: a.level }) : ""}
                ${read ? html`<span class="article-read-state">${icon("check", "icon-sm")} ${VS.t("Read")}</span>` : ""}
              </div>
              <h1 class="reading-title">${a.title}</h1>
              ${isSimple(a) ? "" : html`<p class="reading-deck">${a.summary}</p>`}
              ${byline(a)}
              <p class="reading-hint">${icon("volume", "icon-sm")} Tap any word to hear it first, then see its meaning and keep it.</p>
              <div class="reading-head-actions">
                ${saveButton(a, "reader")}
                ${kept ? html`<span class="reading-kept-chip">${icon("pocket", "icon-sm")} ${VS.uiCount(kept, "word")} kept</span>` : ""}
                <span class="reading-head-meta">${dated(a)}${a.minutes ? " · " + VS.msg("{count} min read", { count: VS.isAr() ? VS.uiCount(a.minutes, "minute") : a.minutes }) : ""}</span>
              </div>
            </header>
            <div class="reading-layout">
              <div class="reading-body" lang="en" dir="ltr">${Array.isArray(a.body) ? a.body.map((b, i) => paragraph(b, a, i === 0, a.body.slice(0, i).some((x) => x.t === "h2"))) : a._bodyGone ? html`<div class="empty"><h2>This article is no longer available here</h2><p>It may have been republished by a partner source we do not carry.</p></div>` : html`<p role="status">Loading article…</p>`}</div>
              ${margin(a)}
            </div>
          </article>

          <footer class="reading-foot">
            <section class="reading-end" aria-labelledby="readingEndTitle">
              <h2 id="readingEndTitle">${VS.t(read ? "Finished. Keep what you want to remember." : "Keep what you want to remember.")}</h2>
              ${entries.length ? html`
                <div class="reading-kept-chips">
                  ${entries.map((e) => html`<button class="reading-kept-chip-btn" type="button" data-action="reading-kept-jump" data-word="${String(e.word || "").toLowerCase()}">${e.word}</button>`)}
                </div>` : ""}
              <p class="hint">${kept
                ? (VS.isAr()
                  ? VS.msg("{count} from this article waiting in your pocket. Add one when you are ready to study it.", { count: VS.uiCount(kept, "word") })
                  : `${VS.uiCount(kept, "word")} from this article ${kept === 1 ? "is" : "are"} waiting in your pocket. Add one when you are ready to study it.`)
                : VS.t("Tap a word while you read, hear it, then keep it — it waits in your pocket with the sentence you met it in.")}</p>
              <div class="reading-actions">
                ${kept
                  ? html`<a class="btn btn-primary" href="#/pocket">${icon("pocket", "icon-sm")} Open your pocket (${kept})</a>`
                  : html`<a class="btn btn-primary" href="${listHref()}">${icon("arrow-left", "icon-sm")} ${VS.msg("Back to {where}", { where: VS.t(shelfLabel) })}</a>`}
                ${saveButton(a, "end")}
                ${read ? "" : html`<button class="link-btn reading-mark" type="button" data-action="reading-mark" data-id="${a.id}">Mark as read</button>`}
              </div>
            </section>

            ${next ? html`
              <a class="reading-next" href="${articleHref(next)}">
                <span class="reading-next-title">${next.title}</span>
                <span class="reading-next-meta">${next.categoryName} · ${next.minutes} min${next.level ? ` · ${next.level}` : ""}</span>
                ${icon("arrow-right", "icon-sm")}
              </a>` : ""}
          </footer>
          <dialog class="sheet reading-quickpop" id="readingQuickPop" closedby="any" aria-labelledby="readingQuickPopTitle">
            <div class="sheet-head">
              <h2 id="readingQuickPopTitle" class="reading-quickpop-word" lang="en" dir="ltr"></h2>
              <button class="icon-btn" type="button" data-action="reading-quickpop-say" aria-label="${VS.t("Hear this word")}">${icon("volume", "icon-sm")}</button>
              <button class="icon-btn" type="button" data-action="reading-quickpop-close" aria-label="${VS.t("Close")}">${icon("x")}</button>
            </div>
            <div class="sheet-body reading-quickpop-body">
              <div id="readingQuickPopBody" class="reading-quickpop-result" aria-live="polite"></div>
            </div>
            <div class="sheet-foot reading-quickpop-foot">
              <span class="reading-quickpop-status" id="readingQuickPopStatus" aria-live="polite"></span>
              <button class="btn btn-primary" id="readingQuickPopKeep" type="button" data-action="reading-quickpop-keep">${VS.t("Add to pocket")}</button>
            </div>
          </dialog>
          <dialog class="sheet reading-margin-sheet" id="readingMarginSheet" closedby="any" aria-labelledby="readingMarginSheetTitle">
            <div class="sheet-head">
              <h2 id="readingMarginSheetTitle">In your margin</h2>
              <button class="icon-btn" type="button" data-action="reading-kept-close" aria-label="${VS.t("Close margin")}">${icon("x")}</button>
            </div>
            <div class="sheet-body"><div id="readingMarginSlot"></div></div>
          </dialog>
          ${readingPrefs(prefs)}
        </div>`;
    },

    mount(root, p) {
      readerRoot = root;
      const a = find(p.id);
      if (!a) return;
      /* Bodies for the list-only sources arrive on open (single fetch,
         then cached on this device); a partner piece the filter
         refuses at body stage gets one honest line, not a blank. */
      if (!Array.isArray(a.body) && !a._bodyGone) {
        VS.articlesFetch.loadBody(a).then((full) => {
          if (readerId !== String(p.id)) return;
          if (full) Object.assign(a, full);
          else a._bodyGone = true;
          VS.app.render();
        }).catch(() => {
          if (readerId === String(p.id)) VS.app.render();
        });
      }
      readerId = String(p.id);
      const bar = root.querySelector(".reading-progress");
      const fill = bar ? bar.querySelector("i") : null;
      const pct = root.querySelector(".reading-progress-text");
      const markReadUi = () => {
        const title = root.querySelector("#readingEndTitle");
        if (title && !title.textContent.startsWith("Finished.")) {
          title.textContent = VS.t("Finished. Keep what you want to remember.");
        }
        const btn = root.querySelector(".reading-mark");
        if (btn) btn.outerHTML = String(html`<span class="badge is-known">${icon("check", "icon-sm")} ${VS.t("Read")}</span>`);
      };
      // On browsers with scroll-driven animation the CSS line does the
      // drawing; this listener still measures progress for "Read" and the
      // accessible value. Others get the same line from the JS fallback.
      const nativeScroll = !!(window.CSS && CSS.supports && CSS.supports("animation-timeline", "scroll()")
        && !window.matchMedia("(prefers-reduced-motion: reduce)").matches);
      let done = VS.store.articleIsRead(a.id);
      let live = true, scrolled = false;
      const opened = performance.now();
      const tick = () => {
        if (!live) return;
        /* In element fullscreen the reader itself is the scroller, so
           the window's scroll stays at 0 while the article moves. */
        const fsEl = document.fullscreenElement;
        const yNow = fsEl ? fsEl.scrollTop : window.scrollY;
        if (yNow > 8) scrolled = true;
        const doc = document.documentElement;
        const max = fsEl ? fsEl.scrollHeight - fsEl.clientHeight : doc.scrollHeight - window.innerHeight;
        // A page shorter than the viewport has no distance to measure. It
        // should not announce 100% (or mark itself read) just for being open.
        const ratio = max > 20 ? Math.min(1, Math.max(0, yNow / max)) : (scrolled ? 1 : 0);
        const percent = Math.round(ratio * 100);
        if (fill && !nativeScroll) fill.style.transform = "scaleX(" + ratio + ")";
        if (bar) {
          bar.setAttribute("aria-valuenow", String(percent));
          bar.setAttribute("aria-valuetext", VS.msg("{pct}% read", { pct: percent }));
        }
        if (pct) pct.textContent = percent + "%";
        if (VS.store.articleTouch) VS.store.articleTouch(a.id, percent);
        // The reading place, saved as the learner moves (throttled here,
        // in the one scroll handler the reader already keeps). Suppressed
        // while a restore is in flight, so it cannot overwrite the place
        // it is restoring to with the top of the page.
        if (readerCapture) readerCapture.call(); else captureReader();
        // "Read" means the end was reached, not that the page opened. A short
        // article is still given a few seconds before it counts.
        if (!done && ratio >= 0.82 && performance.now() - opened > 6000) {
          done = true;
          VS.store.articleMarkRead(a.id);
          markReadUi();
        }
      };
      onScroll = tick;
      window.addEventListener("scroll", tick, { passive: true });
      root.addEventListener("scroll", tick, { passive: true });
      window.addEventListener("resize", tick);
      mountedTimer = window.setTimeout(tick, 6600);
      /* The saved place comes back now, before the first tick below: the
         tick's own capture stays suppressed (readerRestoreBusy) until the
         restore has landed, so it cannot save the top over the place. */
      if (readerPendingRestore) {
        readerPendingRestore = false;
        if (VS.sessions && VS.sessions.scrollRestore) {
          readerRestoreBusy = true;
          const done = () => { readerRestoreBusy = false; };
          try { Promise.resolve(VS.sessions.scrollRestore(readerSig(), readerFinder)).then(done, done); }
          catch (e) { done(); }
        }
      }
      if (focusOn) {
        const returning = !!refocusId;
        setFocus(true, returning);
        refocusId = null;
      }
      tick();

      /* Your highlighter stays: words kept from this article wear the mark
         in the text, the same band Home draws on a kept word. */
      const keptSet = keptWordSet(a);
      root.querySelectorAll(".reading-body .tap-word").forEach((b) => {
        const w = String(b.dataset.word || b.textContent || "").trim().toLowerCase();
        if (keptSet.has(w)) b.classList.add("is-kept");
      });
      /* Hear it first: a tap speaks the word at once, then the normal
         lookup navigation follows (capture phase, before the global
         word-pop dispatch). Guarded: mount re-runs on the same root
         element for re-renders, and the word must be spoken once. */
      if (!root.dataset.hearBound) {
        root.dataset.hearBound = "true";
        root.addEventListener("click", (e) => {
          const btn = e.target && e.target.closest ? e.target.closest(".tap-word") : null;
          if (!btn) return;
          const w = btn.dataset.word || btn.textContent.trim();
          if (listenState) stopListen();
          if (w && VS.speech && VS.speech.say) VS.speech.say(w, btn);
          /* In Focus a tapped word never leaves the page: the quick
             panel answers here (Arabic meaning + Add to pocket), and
             the lookup navigation is stopped before it can dispatch. */
          if (focusOn && w) {
            const line = btn.closest("[data-sentence]");
            if (openQuickPop(w, line ? line.dataset.sentence : "", line ? line.dataset.source : "",
              line ? line.dataset.kind : "article", btn)) {
              e.stopPropagation();
            }
          }
        }, true);
      }
      /* Reaching the end is the visible finish: mark the article read
         when its closing block enters the screen, and say so there. */
      const endEl = root.querySelector(".reading-end");
      if (endEl && !done && "IntersectionObserver" in window) {
        endObserver = new IntersectionObserver((entries) => {
          entries.forEach((en) => {
            if (en.isIntersecting && !done) {
              done = true;
              VS.store.articleMarkRead(a.id);
              markReadUi();
              if (endObserver) endObserver.disconnect();
            }
          });
        }, { threshold: 0.35 });
        endObserver.observe(endEl);
      }

      // A printed copy must carry its attribution: the source line lives
      // inside a closed disclosure on screen, so open it for the printer
      // and put it back the way the reader left it afterwards.
      const credit = root.querySelector(".reading-credit");
      let creditWasOpen = false;
      onPrint = () => {
        if (!credit) return;
        creditWasOpen = credit.open;
        credit.open = true;
      };
      onAfterPrint = () => { if (credit) credit.open = creditWasOpen; };
      window.addEventListener("beforeprint", onPrint);
      window.addEventListener("afterprint", onAfterPrint);

      /* Listen yields the moment the learner scrolls by hand (our own
         auto-scroll sets expectUntil first, so it never yields to itself). */
      if (!root.dataset.listenBound) {
        root.dataset.listenBound = "true";
        const yieldFollow = () => {
          if (listenState && Date.now() > listenState.expectUntil) listenState.follow = false;
        };
        root.addEventListener("wheel", yieldFollow, { passive: true });
        root.addEventListener("touchmove", yieldFollow, { passive: true });
      }
      /* The mobile kept bar: shown under 1024px (CSS), hidden while the
         finish block is on screen so it never covers the next step. */
      const keptBar = root.querySelector("#readingKeptbar");
      if (keptBar) keptBar.classList.remove("is-off");
      if (keptBarObserver) { keptBarObserver.disconnect(); keptBarObserver = null; }
      const endForBar = root.querySelector(".reading-end");
      if (keptBar && endForBar && "IntersectionObserver" in window) {
        keptBarObserver = new IntersectionObserver((entries) => {
          entries.forEach((en) => keptBar.classList.toggle("is-end-visible", en.isIntersecting));
        }, { threshold: 0.2 });
        keptBarObserver.observe(endForBar);
      }
      if (!fsBound) {
        fsBound = true;
        document.addEventListener("fullscreenchange", syncFocusFullscreen);
      }
      const marginDlg = root.querySelector("#readingMarginSheet");
      if (marginDlg && !marginDlg.dataset.bound) {
        marginDlg.dataset.bound = "true";
        marginDlg.addEventListener("close", restoreMarginAside);
        marginDlg.addEventListener("click", (e) => { if (e.target === marginDlg) closeMarginSheet(); });
      }
      const quickDlg = root.querySelector("#readingQuickPop");
      if (quickDlg && !quickDlg.dataset.bound) {
        quickDlg.dataset.bound = "true";
        quickDlg.addEventListener("click", (e) => { if (e.target === quickDlg) closeQuickPop(); });
        /* A trusted close is the learner's (Esc, backdrop, X): the panel
           is done. An untrusted one is this node being replaced by a
           re-render — the state survives and mount below reopens it. */
        quickDlg.addEventListener("close", (e) => {
          if (!e.isTrusted) return;
          const invoker = quickPop && quickPop.invokerEl;
          quickPop = null;
          if (invoker && invoker.isConnected) invoker.focus({ preventScroll: true });
        });
      }
      if (quickPop && quickPop.wantOpen && quickDlg && !quickDlg.open) {
        const t = quickDlg.querySelector("#readingQuickPopTitle");
        if (t) t.textContent = quickPop.phrase;
        quickDlg.showModal();
        if (quickPop.data) paintQuickPop(quickPop, quickPop.data);
        else loadQuickPop(quickPop);
      }
      const findInp = root.querySelector("#readingFindInput");
      if (findInp && !findInp.dataset.bound) {
        findInp.dataset.bound = "true";
        findInp.addEventListener("input", () => {
          if (findTimer) window.clearTimeout(findTimer);
          findTimer = window.setTimeout(() => { findTimer = null; applyFind(find(readerId)); }, 180);
        });
        findInp.addEventListener("keydown", (e) => {
          if (e.key === "Enter") { e.preventDefault(); gotoFind(e.shiftKey ? -1 : 1); }
          else if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); closeFindBar(); }
        });
      }

      const prefs = root.querySelector("#readingPrefs");
      if (prefs && !prefs.dataset.bound) {
        prefs.dataset.bound = "true";
        // closedby="any" is not in Safari yet; measure the press, so a
        // tap on the dim area still closes the sheet.
        const outside = (e) => {
          const r = prefs.getBoundingClientRect();
          return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
        };
        let pressedOutside = false;
        if (!("closedBy" in HTMLDialogElement.prototype)) {
          prefs.addEventListener("pointerdown", (e) => { pressedOutside = outside(e); });
          prefs.addEventListener("pointerup", (e) => {
            if (pressedOutside && outside(e)) prefs.close();
            pressedOutside = false;
          });
        }
        prefs.addEventListener("click", (e) => { if (e.target === prefs) prefs.close(); });
        // Changing a setting reflows the article behind the sheet. Put the
        // learner back on the line they were reading when it closes.
        prefs.addEventListener("close", () => {
          if (prefScroll !== null) {
            const to = prefScroll;
            prefScroll = null;
            window.scrollTo(0, to);
          }
        });
      }

      /* Enter in the margin lookup field is its natural submit: run the
         same hear-first flow as the Look up button. Guarded like the
         other root bindings, because mount re-runs on re-renders. */
      const lookupInput = root.querySelector("#readingLookupInput");
      if (lookupInput && !lookupInput.dataset.enterBound) {
        lookupInput.dataset.enterBound = "true";
        lookupInput.addEventListener("keydown", (e) => {
          if (e.key !== "Enter") return;
          e.preventDefault();
          const btn = lookupInput.parentElement && lookupInput.parentElement.querySelector('[data-action="reading-lookup"]');
          if (btn) btn.click();
        });
      }
    },

    leave() {
      stopListen();
      findState = null;
      clearFindMarks();
      if (findTimer) { window.clearTimeout(findTimer); findTimer = null; }
      if (keptBarObserver) { keptBarObserver.disconnect(); keptBarObserver = null; }
      if (readerRoot) { readerRoot.removeEventListener("scroll", onScroll); readerRoot = null; }
      if (focusOn && !refocusId) {
        focusOn = false;
        if (document.fullscreenElement && document.exitFullscreen) {
          try { const p = document.exitFullscreen(); if (p && p.catch) p.catch(() => {}); } catch (e) { /* already out */ }
        }
      }
      captureReader();
      if (readerCapture) readerCapture.cancel();
      if (onScroll) {
        window.removeEventListener("scroll", onScroll);
        window.removeEventListener("resize", onScroll);
        onScroll = null;
      }
      if (onPrint) {
        window.removeEventListener("beforeprint", onPrint);
        window.removeEventListener("afterprint", onAfterPrint);
        onPrint = null;
        onAfterPrint = null;
      }
      if (endObserver) { endObserver.disconnect(); endObserver = null; }
      if (mountedTimer) {
        window.clearTimeout(mountedTimer);
        mountedTimer = null;
      }
    },

    actions: {
      "article-save": saveAction,
      "reading-listen"() {
        if (listenState) { stopListen(); return; }
        const a = find(readerId);
        if (a && Array.isArray(a.body)) startListen(a);
      },
      "reading-focus"() { setFocus(!focusOn); },
      "reading-find-open"() {
        const bar = document.getElementById("readingFindbar");
        if (bar) bar.hidden = false;
        const btn = document.getElementById("readingFindBtn");
        if (btn) btn.setAttribute("aria-pressed", "true");
        const inp = document.getElementById("readingFindInput");
        if (inp) {
          inp.focus({ preventScroll: true });
          if (inp.select) inp.select();
          if (inp.value) applyFind(find(readerId));
        }
      },
      "reading-find-close"() { closeFindBar(); },
      "reading-find-next"() { gotoFind(1); },
      "reading-find-prev"() { gotoFind(-1); },
      "reading-kept-open"() { openMarginSheet(); },
      "reading-quickpop-close"() { closeQuickPop(); },
      "reading-quickpop-say"(el) {
        if (quickPop && VS.speech && VS.speech.say) VS.speech.say(quickPop.phrase, el);
      },
      "reading-quickpop-keep"(el) {
        if (!quickPop || !VS.keepInWallet) return;
        const res = VS.keepInWallet({
          phrase: quickPop.phrase, rawText: quickPop.phrase,
          sentence: quickPop.sentence, source: quickPop.source, kind: quickPop.kind,
        });
        const status = document.getElementById("readingQuickPopStatus");
        if (res.status === "known") {
          el.disabled = true;
          el.textContent = VS.t("Already one of your words");
          return;
        }
        if (res.status === "failed") {
          if (status) status.textContent = VS.t("Couldn't keep it");
          return;
        }
        const wanted = String(quickPop.phrase || "").toLowerCase();
        document.querySelectorAll(".reading-body .tap-word").forEach((b) => {
          if (String(b.dataset.word || b.textContent || "").trim().toLowerCase() === wanted) {
            b.classList.add("is-kept");
          }
        });
        el.disabled = true;
        el.textContent = VS.t(res.status === "wallet" ? "Already in your pocket" : "Kept in your pocket");
      },
      "reading-kept-close"() { closeMarginSheet(); },
      "reading-kept-jump"(el) {
        const wanted = String(el.dataset.word || "").toLowerCase();
        const firstToken = wanted.split(/\s+/)[0] || wanted;
        const btns = Array.prototype.slice.call(document.querySelectorAll(".reading-body .tap-word"));
        const btn = btns.find((b) => String(b.dataset.word || "").toLowerCase() === wanted)
          || btns.find((b) => String(b.dataset.word || "").toLowerCase() === firstToken);
        if (!btn) return;
        const reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        btn.scrollIntoView({ block: "center", behavior: reduce ? "auto" : "smooth" });
        btn.classList.add("is-jump");
        window.setTimeout(() => btn.classList.remove("is-jump"), 1400);
        btn.focus({ preventScroll: true });
      },
      "reading-jump"(el) {
        const body = document.querySelector(".reading-body");
        const kid = body && body.children[Number(el.dataset.block)];
        if (!kid) return;
        const reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        kid.scrollIntoView({ block: "start", behavior: reduce ? "auto" : "smooth" });
      },
      "reading-lookup"() {
        const inp = document.getElementById("readingLookupInput");
        const phrase = inp ? inp.value.trim() : "";
        if (!phrase) return;
        const a = find(readerId);
        if (VS.speech && VS.speech.say) VS.speech.say(phrase, null);
        if (focusOn && openQuickPop(phrase, "", a ? sourceOf(a) : "", "article", inp)) return;
        if (focusOn) refocusId = readerId;
        if (VS.openWordPop) VS.openWordPop({ phrase, rawText: phrase, sentence: "", source: a ? sourceOf(a) : "", kind: "article", mode: "tap" });
      },
      "reading-mark"(el) {
        if (!VS.store.articleMarkRead(el.dataset.id)) return;
        el.outerHTML = String(html`<span class="badge is-known">${icon("check", "icon-sm")} ${VS.t("Read")}</span>`);
      },
      "reading-prefs-open"() {
        stopListen();
        const d = document.getElementById("readingPrefs");
        if (d && !d.open) {
          prefScroll = window.scrollY;
          d.showModal();
        }
      },
      "reading-prefs-close"() {
        const d = document.getElementById("readingPrefs");
        if (d && d.open) d.close();
      },
      "reading-pref"(el) {
        const pref = el.dataset.pref, value = el.dataset.value;
        const key = READ_SETTING[pref];
        if (!key) return;
        const stored = pref === "marks" ? value === "on" : value;
        VS.store.setSetting(key, stored);
        const p = readPrefs();
        const root = document.querySelector(".reading");
        if (root) {
          if (pref === "size") root.dataset.readSize = p.size;
          if (pref === "face") root.dataset.readFace = p.face;
          if (pref === "lead") root.dataset.readLead = p.lead;
          if (pref === "marks") root.dataset.readMarks = p.marks ? "on" : "off";
        }
        syncReadPrefs(p);
        window.dispatchEvent(new Event("scroll"));
      },
      "reading-prefs-reset"() {
        Object.entries(READ_SETTING).forEach(([pref, key]) => VS.store.setSetting(key, READ_DEFAULTS[pref]));
        const p = readPrefs();
        const root = document.querySelector(".reading");
        if (root) {
          root.dataset.readSize = p.size;
          root.dataset.readFace = p.face;
          root.dataset.readLead = p.lead;
          root.dataset.readMarks = p.marks ? "on" : "off";
        }
        syncReadPrefs(p);
        window.dispatchEvent(new Event("scroll"));
      },
    },
  };
})();
