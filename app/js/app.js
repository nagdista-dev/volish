/* app.js — boots the app: routing, the navigation margin, settings and input.
   ------------------------------------------------------------------
   ROUTES (the part after # in the address bar)
     #/start                 first run: choose a country and level, begin with five words
     #/                      home: today's plan, a word to save, and your recent words
     #/library               the library: every word, with search, filters and actions
     #/practice              today's plan: next step, today's modes, scopes to focus on
     #/split                 two panes side by side (large screens): ?left=…&right=… sub-routes
     #/todo                  your to-do list for today: plan the session, then study
     #/paths                 guided roadmaps: pick one, follow it a day at a time
     #/paths/<id>            one roadmap: plan, phases, skills and free resources
     #/today                 today's roadmap session (Sunday: the weekly check-in); #/today/quiz stays the activity scope
     #/recall                daily recall: the words due today
     #/quick                 the 5-minute review: the 10 words that matter most, for five minutes
     #/new/cards             learn the next new words from your library
     #/today/quiz            practise the words you first studied today
     #/all/quiz              an activity over the whole library
     #/tricky/quiz           an activity over the words you keep missing
     #/pick/quiz?level=B2    an activity over a filtered list (core/filters.js)
     #/word/write?id=borrow  an activity over one word
                             modes: cards | quiz | spell | match | speak | write
     #/library?tag=IELTS     the library, with filters in the address (#/words and old #/? links land here)
     #/add                   add words: one word, from text, or with AI
     #/backup                Backup & move: backup, restore, export words, QR move (#/data and #/transfer redirect here)
     #/reset                 start over: backup first, then type RESET
     #/more                  You: profile, today's numbers and every other place
     #/pocket                words kept from examples, waiting to be learned
     #/votube                VoTube: latest videos from the channels you added
     #/votube/channels       every channel you added: search, states, retry or remove
     #/votube/channel/<id>   one channel's videos in VoTube
     #/votube/watch/<id>     one video in VoTube: nothing plays until you press play
     #/courses               Courses: free YouTube playlists to watch in a course
     #/courses/<id>          one course: details, your progress and its lessons
     #/courses/<id>/watch/<video id>  one lesson: façade player, mark watched, next lesson
     #/shadow               Shadowing room: saved rooms + paste a YouTube link
     #/shadow/<video id>    one video's room: player, captions, chunks, practice modes
    #/shelves               Shelves: ready-made word shelves to browse, search and keep
    #/shelves/<id>          one shelf: its cards in full, add one or the whole shelf
     #/settings              settings: level, sound, look and your data, as a page (not a sheet)
     #/word?id=…             one word's page (#/word/cards?id=… stays the word-scoped activity)
     #/lookup                the word/selection lookup page
     #/progress[?start=…]    your week (Saturday to Friday, ready Thursday) and your charts (#/stats and #/week land here)
     #/print/pick?level=B2   print or save as PDF (also /print/recall, /tricky, /all, /today, /new)
     (anything else)         the in-app 404: Page not found, with a way back

   A VIEW is an object in VS.views with:
     render(params) → markup (required)
     start(params)  → reset its session when the route is entered
     mount(root)    → after the markup is in the page (focus, listeners)
     leave()        → when the route changes (stop timers)
     actions        → handlers for [data-action="name"] clicks
     keys(event)    → keyboard shortcuts while the view is open

   Clicks are handled ONCE here (event delegation): any element with
   data-action="x" calls the current view's actions.x, or a global one.
   ------------------------------------------------------------------ */
(function () {
  "use strict";
  const { html, icon } = VS;

  const MODES = ["cards", "quiz", "spell", "match", "speak", "write"];
  const SCOPES = ["new", "today", "all", "tricky", "pick", "word"];
  const PRINT_SCOPES = ["recall", "tricky", "all", "today", "new", "pick"];

  /* Clean addresses: the app lives at its folder ("/" or "/volish/"), never
     at ".../index.html". Arriving on index.html quietly rewrites the address,
     keeping the screen (#/…) and any shared text (?share-…). */
  VS.cleanPath = () => location.pathname.replace(/index\.html$/, "");
  if (/index\.html$/.test(location.pathname)) VS.replaceAddress(VS.cleanPath() + location.search + location.hash);
  VS.homeHref = "#/";

  /* ── Routing ──────────────────────────────────────────────────── */
  function parse(hash) {
    const [path, query = ""] = hash.replace(/^#\/?/, "").split("?");
    const parts = path.split("/").filter(Boolean);
    if (parts[0] === "start") return { view: "start" };
    // Two places with one door each: Home is the dashboard (#/), Library is
    // the whole list (#/library). The old single-page library keeps working:
    // #/words and a bare #/?filters are the Library, rewritten in go().
    if (!parts.length) return query ? { view: "library", query } : { view: "home", query };
    if (parts[0] === "library" || parts[0] === "words") return { view: "library", query };
    if (parts[0] === "add") return { view: "import", query };
    if (parts[0] === "backup") return { view: "backup", query };
    if (parts[0] === "more") return { view: "more", query };
    if (parts[0] === "data") return { view: "data" };
    if (parts[0] === "reset") return { view: "reset" };
    if (parts[0] === "transfer") return { view: "transfer" };
    if (parts[0] === "settings") return { view: "settings", query };
    if (parts[0] === "progress" || parts[0] === "stats" || parts[0] === "week") return { view: "progress", query };
    if (parts[0] === "wallet" || parts[0] === "pocket") return { view: "wallet", query };
    // Paths (#/paths, one roadmap at #/paths/<id>) and Today (#/today, the
    // active roadmap's day). The bare-today guard keeps #/today/quiz on
    // the SCOPES/MODES rule below.
    if (parts[0] === "paths") {
      return parts[1] ? { view: "path", id: parts[1], query } : { view: "paths", query };
    }
    if (parts[0] === "today" && !parts[1]) return { view: "today", query };
    // Confusing pairs: the list, a new comparison, or one saved pair.
    if (parts[0] === "pairs") {
      if (parts[1] === "new") return { view: "pairs", mode: "new", query };
      return parts[1]
        ? { view: "pairs", mode: "one", id: parts[1], query }
        : { view: "pairs", mode: "list", query };
    }
    // Paper notes: the shelf (#/notes) and one sheet (#/notes/<id>,
    // #/notes/new for a fresh sheet).
    if (parts[0] === "notes") {
      if (parts[1] === "new") return { view: "note", mode: "new", query };
      return parts[1]
        ? { view: "note", id: parts[1], query }
        : { view: "notes", query };
    }
    // Articles, and one article inside it (#/articles/<id>).
    if (parts[0] === "articles") {
      return parts[1]
        ? { view: "article", id: parts[1], query }
        : { view: "articles", query };
    }
    // VoTube: the feed, every channel (#/votube/channels), one channel
    // (#/votube/channel/<UC id>) or one video (#/votube/watch/<video id>).
    if (parts[0] === "votube") {
      if (parts[1] === "channels") return { view: "votubeChannels", query };
      if (parts[1] === "channel" && parts[2]) return { view: "votubeChannel", id: parts[2], query };
      if (parts[1] === "watch" && parts[2]) return { view: "votubeWatch", id: parts[2], query };
      return { view: "votube", query };
    }
    // Courses: the shelf (#/courses), one course (#/courses/<id>), or one
    // lesson watched (#/courses/<id>/watch/<video id>).
    if (parts[0] === "courses") {
      if (parts[1] && parts[2] === "watch" && parts[3]) return { view: "courseWatch", id: parts[1], video: parts[3], query };
      return parts[1] ? { view: "course", id: parts[1], query } : { view: "courses", query };
    }
    // Shadowing room: the shelf (#/shadow) and one video's room
    // (#/shadow/<video id>) — captions, chunks and practice modes.
    if (parts[0] === "shadow") {
      return parts[1] ? { view: "shadowRoom", id: parts[1], query } : { view: "shadow", query };
    }
    // Shelves: the ready-made word shelves (#/shelves) and one shelf
    // (#/shelves/<id>) whose cards the learner keeps into the Library.
    if (parts[0] === "shelves") {
      return parts[1] ? { view: "shelf", id: parts[1], query } : { view: "shelves", query };
    }
    if (parts[0] === "share") return { view: "share", query };          // Share with: send words (docs/SHARE.md)
    if (parts[0] === "shared") return { view: "shared", query };        // …and open words a friend sent
    if (parts[0] === "image") return { view: "image", query };          // the card studio for one word
    if (parts[0] === "quote") return { view: "quote", query };          // the quote image studio (#/quote)
    // An optional last part picks the layout: #/print/pick/test?level=B2
    if (parts[0] === "print" && PRINT_SCOPES.includes(parts[1])) return { view: "print", scope: parts[1], layout: parts[2], query };
    if (parts[0] === "practice") return { view: "practice" };
    if (parts[0] === "todo") return { view: "todo", query };
    if (parts[0] === "split") return { view: "split", query };
    if (parts[0] === "recall") return { view: "recall", scope: "recall" };
    if (parts[0] === "quick") return { view: "recall", scope: "quick" };
    // One word's page (#/word) and the lookup page. #/word/cards?id=… is
    // still the word-scoped activity below, so the word page takes only
    // the bare form — this check must stay before the SCOPES/MODES rule.
    if (parts[0] === "word" && !parts[1]) return { view: "word", query };
    if (parts[0] === "lookup") return { view: "lookup", query };
    if (parts[0] === "word-of-the-day") return { view: "word-of-the-day", query };
    if (SCOPES.includes(parts[0]) && MODES.includes(parts[1])) return { view: parts[1], scope: parts[0], query };
    // An unknown address is a page of its own, not a silent trip home: the
    // learner who followed a broken link should see that, with a way back.
    return { view: "notfound", path: parts.join("/"), query };
  }

  /* The route parser, shared with the split view (views/split.js)
     so a pane's sub-route parses exactly like a top-level one. */
  VS.parseRoute = parse;

  /* The in-app 404 (unknown #/… addresses never reach the server, so
     404.html cannot answer them). Registered here, with the router that
     calls it: one quiet state, the address shown as typed (escaped by
     html``), and the next step follows the learner — a first run starts,
     everyone else returns to their library. */
  VS.views = VS.views || {};
  VS.views.notfound = {
    title: () => "Page not found",
    render(params) {
      const raw = String((params && params.path) || "");
      const path = raw.length > 80 ? raw.slice(0, 80) + "…" : raw;
      const first = firstRun();
      return html`<div class="page view-enter"><div class="empty system-state">
        <p class="system-code" aria-hidden="true"><span class="mark">404</span></p>
        <h1>Page not found</h1>
        <p><span class="system-path">#/${path}</span> isn't a place in VOLISH. The link may have a typo, or the page moved.</p>
        <p>Your words are safe on this device — nothing was lost.</p>
        <div class="empty-actions">
          ${first
            ? html`<a class="btn btn-primary" href="#/start">Start with five words</a>`
            : html`<a class="btn btn-primary" href="#/">Go home</a>`}
          <a class="btn btn-tonal" href="#/add">Add a word</a>
          <a class="btn btn-quiet" href="#/articles">Articles</a>
        </div>
      </div></div>`;
    },
  };

  /* Lazy screens: heavy views that most visits never open. Their script
     (and stylesheet) loads on first entry — from the offline precache, so
     it is instant there — and the old screen stays up meanwhile. */
  const LAZY = {
    image: [["assets/js/views/word-image-measure.js", "assets/js/views/word-image-draw.js", "assets/js/views/word-image.js"], "assets/css/views/word-image.css"],
    quote: [["assets/js/views/word-image-measure.js", "assets/js/views/word-image-draw.js", "assets/js/views/quote-image.js"], "assets/css/views/word-image.css"],
    print: ["assets/js/views/print.js", "assets/css/views/print.css"],
    pairs: ["assets/js/views/pairs.js", "assets/css/views/pairs.css"],
    share: ["assets/js/views/share.js", "assets/css/views/share.css"],
    shared: ["assets/js/views/share.js", "assets/css/views/share.css"],   // received lists register with the share screen
    transfer: ["assets/js/views/transfer.js", null],
  };
  let navToken = 0;
  /* Primary places (tab/rail switches): between two of these the router
     skips the View Transition — capturing the old page first leaves the
     tap unanswered for ~50–150ms on a phone (measured click→visible
     168ms with VT vs 41ms without, 830 words, 4× CPU throttle), which
     reads as "the page takes time to open". The plain fade carries a
     tab switch; drill-downs (to a word, back to a list) keep the
     crossfade, where continuity is what the learner tracks. */
  const TAB_VIEWS = ["home", "library", "practice", "paths", "today", "wallet", "progress", "more", "split"];
  let firstNavigation = true;   // cold load only: focus starts at the document top (DECIDE-01)
  /* Hash history for View Transition direction: returning to the previous
     entry is "backward", anything else is "forward". Only pushed to in
     go(), after the address rewrites, so the entry is the final hash. */
  const navStack = [];
  const vtTypes = !!(window.CSS && CSS.supports && CSS.supports("selector(:active-view-transition-type(forward))"));
  /* In-place address rewrites (library/wallet/article filters call
     VS.replaceAddress without go()) must move the stack top with them, or
     the next Back is misread as forward. Hooked from core/vs.js. */
  VS.onAddressReplace = (url) => {
    const s = String(url || ""), i = s.indexOf("#");
    if (navStack.length && i >= 0) navStack[navStack.length - 1] = s.slice(i);
    if (i >= 0 && VS.sessions) {
      try {
        const h = s.slice(i), p = parse(h);
        VS.sessions.noteRoute(h, p && p.view);
      } catch (e) { /* recording the place must never break the rewrite */ }
    }
  };
  function navDir() {
    const h = location.hash;
    if (navStack.length > 1 && navStack[navStack.length - 2] === h && navStack[navStack.length - 1] !== h) {
      navStack.pop();
      return "backward";
    }
    if (navStack[navStack.length - 1] !== h) {
      navStack.push(h);
      if (navStack.length > 50) navStack.shift();
    }
    return "forward";
  }
  function loadLazyView(name) {
    const [src, css] = LAZY[name];
    const chain = (Array.isArray(src) ? src : [src]).reduce((p, s) => p.then(() => VS.loadView(s)), Promise.resolve());
    return (css ? VS.loadStyle(css) : Promise.resolve()).then(() => chain);
  }

  let current = null;     // { name, view, params }
  let splitActionSide = "";   // while a pane action runs in split view: its side, so render stays in that pane
  let entering = false;   // true for the first render of a screen: only then does it fade in
  let pendingSearchFocus = false;   // "/" on a dock screen: focus Library's field after it renders
  const viewRoot = VS.$("#view");

  /* A visitor with no level, no words and no wallet has not started yet.
     Send them to the setup screen instead of an empty Today. Someone who
     already has words keeps their library even if they never chose a
     level; the choice is offered in Settings, not forced in their face. */
  function firstRun() {
    return !VS.profileSet() && !VS.allWords().length && !VS.store.wallet().length &&
      !(VS.store.noteDocs && VS.store.noteDocs().length);
  }

  function go() {
    const token = ++navToken;
    let params = parse(location.hash);
    if (["home", "library", "practice", "settings", "word", "word-of-the-day", "lookup", "more", "paths", "path", "today", "notes", "note", "todo", "split"].includes(params.view) && firstRun()) {
      // replace, not push: the empty Home is not a place to go back to.
      VS.replaceAddress("#/start");
      params = parse("#/start");
    }
    // The word page's opener-focus token survives only the trip back to a
    // list that can consume it (library/pairs, or on to the word page itself
    // via lookup); anywhere else it would fire stale on a later mount.
    if (!["home", "library", "pairs", "word", "lookup"].includes(params.view)) VS._wordReturnFocusId = null;
    // The old single-page library keeps its bookmarks: #/words and #/?filters
    // land on #/library with the same filters in the address.
    if (params.view === "library" && /^(?:#\/words(?:[/?]|$)|#\/\?)/.test(location.hash)) {
      VS.replaceAddress("#/library" + (params.query ? "?" + params.query : ""));
      params = parse(location.hash);
    }
    // The Pocket keeps its old Wallet bookmarks: #/wallet lands on #/pocket
    // with the same folder/search in the address, rewritten in place.
    if (params.view === "wallet" && /^#\/wallet(?:[/?]|$)/.test(location.hash)) {
      VS.replaceAddress("#/pocket" + (params.query ? "?" + params.query : ""));
      params = parse(location.hash);
    }
    // The merged Backup & move page keeps its old doors: #/data lands on
    // #/backup and #/transfer on its QR section, rewritten in place like
    // the library alias above.
    if (params.view === "data") {
      VS.replaceAddress("#/backup");
      params = parse(location.hash);
    } else if (params.view === "transfer") {
      VS.replaceAddress("#/backup?section=move");
      params = parse(location.hash);
    }
    if (LAZY[params.view] && !VS.views[params.view]) {
      loadLazyView(params.view).then(() => {
        if (token !== navToken || parse(location.hash).view !== params.view) return;
        if (!VS.views[params.view]) throw new Error("view did not register: " + params.view);
        go();
      }).catch(() => {
        if (token !== navToken) return;
        viewRoot.innerHTML = String(html`<div class="page view-enter"><div class="empty system-state"><h1>Couldn't load this screen</h1><p>Check your connection and try again. Your words are safe on this device.</p><div class="empty-actions"><button class="btn btn-primary" type="button" data-action="reload">Reload</button><a class="btn btn-tonal" href="#/">Go home</a></div></div></div>`);
      });
      return;
    }
    const view = VS.views[params.view] || VS.views.notfound;
    const prevName = current && current.name;
    if (current && current.view.leave) current.view.leave();
    VS.speech.stop();
    current = { name: params.view, view, params };
    if (VS.sessions) VS.sessions.noteRoute(location.hash, params.view);
    if (view.start) view.start(params);
    /* The pressed tab lights now, in the hashchange task, before any
       View Transition captures its snapshots: the old snapshot then
       already carries the new current tab, so during the crossfade the
       margin is correct and still instead of fading between places.
       render() calls renderNav() again after the swap (signatures make
       the rebuild a no-op then; mode is recomputed against the new
       DOM). Nav only — the view itself still swaps in enterRender. */
    renderNav();
    /* View Transition for the entering render only (never VS.app.render()):
       scroll-to-top and focus run inside the update callback, so the old
       snapshot is taken at the old scroll place (no jump-to-top flash) and
       render() still removes .splashing and runs mount/focus restore. The
       callback runs about a frame later: until then the old DOM is shown
       while current already names the new view, and a render that throws
       rejects updateCallbackDone — handled below with one fallback render.
       Skipped under reduced motion, during the splash (body.splashing is
       still on at the first go() after the exit — that exit already
       animates), on the start/article/print/not-found screens, and while
       a dialog or pop is up, and on a switch between primary places
       (TAB_VIEWS above — the tap must answer in the same frame; the
       plain .view-enter fade carries those). A filtered library takes
       the transition too: its filters re-render in place
       (replaceAddress + VS.app.render()), never through go(), so
       entering one is an ordinary navigation. */
    const dir = navDir();
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const tabSwitch = TAB_VIEWS.includes(params.view) && prevName !== null && TAB_VIEWS.includes(prevName);
    const useVT = !!document.startViewTransition && !reducedMotion && !tabSwitch &&
      !document.body.classList.contains("splashing") &&
      params.view !== "start" && params.view !== "article" && params.view !== "print" && params.view !== "notfound" && params.view !== "split" &&
      !document.querySelector("dialog[open], .confetti, .added-pop.is-on") &&
      token === navToken;
    /* Browse lists restore a saved scroll place in mount()
       (sessions.scrollRestore applies on rAF, then again once fonts
       settle). That rAF cannot land before the new snapshot is
       captured — measured in headed Chrome: rAF callbacks registered
       inside a VT update callback do not fire while the update is
       pending, so awaiting frames there deadlocks into the VT
       timeout. Instead the saved place is applied synchronously
       below, right after the render and still inside the update, so
       the snapshot is taken at the restored place; mount's own
       anchor-based restore then refines it underneath the crossfade
       (a few pixels at most when fonts or rows above changed). */
    const settleRestore = !!(useVT && VS.sessions && VS.sessions.sigBrowse && VS.sessions.getBrowse);
    const enterRender = () => {
      window.scrollTo({ top: 0 });
      // Cold load starts at the document top (first Tab = the skip link);
      // later in-app navigations land on #view so screen readers start
      // at the new screen — unless the view focuses something in mount().
      if (firstNavigation) firstNavigation = false;
      else viewRoot.focus({ preventScroll: true });
      render();
    };
    if (useVT) {
      entering = false;   // .view-enter is stripped; the VT pseudos animate instead
      try {
        let rendered = false;
        const update = () => {
          enterRender();
          rendered = true;
          if (settleRestore) {
            try {
              const sig = VS.sessions.sigBrowse(params.view, params);
              const rec = sig ? VS.sessions.getBrowse(sig) : null;
              if (rec && typeof rec.y === "number" && isFinite(rec.y) && rec.y > 0) {
                const maxTop = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
                window.scrollTo({ top: Math.min(rec.y, maxTop) });
              }
            } catch (e) { /* settling the snapshot must never break the render */ }
          }
        };
        const vt = vtTypes ? document.startViewTransition({ update, types: [dir] }) : document.startViewTransition(update);
        /* A skipped transition (rapid navigation starts a new one) rejects
           ready/updateCallbackDone/finished alike — swallow all three, but
           a callback that never rendered (it threw) gets one fallback. */
        if (vt) {
          if (vt.ready) vt.ready.catch(() => {});
          if (vt.finished) vt.finished.catch(() => {});
          if (vt.updateCallbackDone) vt.updateCallbackDone.catch(() => {
            if (!rendered && token === navToken) { entering = true; enterRender(); }
          });
        }
      } catch (e) {
        entering = true;
        enterRender();
      }
    } else {
      entering = true;
      enterRender();
    }
  }

  /* ── Keep keyboard focus across re-renders ─────────────────────
     Re-rendering replaces the markup, so the focused button vanishes and
     focus would fall back to <body>: a keyboard user loses their place
     after every answer. Remember what was focused, then focus its twin. */
  const FOCUS_KEYS = ["action", "id", "grade", "side", "name", "value", "mode", "filter"];
  function focusKey(root) {
    const el = document.activeElement;
    if (!el || el === root || !root.contains(el)) return null;
    if (el.id) return "#" + CSS.escape(el.id);
    // Nav links carry a stable data-nav-id (bar and tabs alike): the twin
    // after a rebuild is found by that id, whatever its counts changed to.
    if (el.dataset && el.dataset.navId) return '[data-nav-id="' + CSS.escape(el.dataset.navId) + '"]';
    const parts = FOCUS_KEYS.filter((k) => el.dataset[k] !== undefined)
      .map((k) => `[data-${k}="${CSS.escape(el.dataset[k])}"]`);
    return parts.length ? el.tagName.toLowerCase() + parts.join("") : null;
  }
  function restoreFocus(key, root) {
    const now = document.activeElement;
    if (!key || (now && now !== document.body && now !== root && root.contains(now))) return;  // mount() chose focus itself
    const el = root.querySelector(key);
    if (el && !el.disabled) el.focus({ preventScroll: true });
  }

  /* The shell carries one sr-only h1 for no-JS/SEO first paint. The first
     successful render only: if that view brings its own h1, the shell one
     goes (one exposed h1 per view); a view without one keeps it. Rechecked
     on every render while it survives — a cold load can land on a no-h1
     view first, and later h1-bearing pages must not end up with two. */
  function render() {
    const { view, params } = current;
    const focused = focusKey(viewRoot);
    document.body.classList.remove("splashing");
    /* Split view isolation: a render inside split view repaints one
       pane only — the other pane's DOM (a playing video's iframe
       included) is never touched. The owning pane is, in order: the
       pane a delegated action just ran in, the pane a one-pane
       navigation changed, the pane holding focus (form submits such
       as Enter in the wallet keep-field), and finally the pane the
       learner last interacted with (a toast's Undo, an async landing).
       A navigation that changed both panes (swap, picker) falls
       through to the full render below. */
    if (current.name === "split" && VS.views.split && VS.views.split.renderPane) {
      const navSide = VS.views.split.navSideOnce ? VS.views.split.navSideOnce() : "";
      const standingDown = VS.views.split.standingDown ? VS.views.split.standingDown() : false;
      if (navSide !== "both" && !standingDown) {
        let side = splitActionSide || navSide;
        if (!side && VS.views.split.paneSideFor) side = VS.views.split.paneSideFor(document.activeElement);
        if (!side && VS.views.split.focusedPane) {
          const fp = VS.views.split.focusedPane();
          side = fp ? fp.side : "";
        }
        if (side && VS.views.split.renderPane(side)) {
          entering = false;
          renderNav();
          const dueNow = VS.store.totals().due;
          document.title = (dueNow ? "(" + dueNow + ") " : "") + VS.t("Split view") + " · VOLISH";
          restoreFocus(focused, viewRoot);
          VS.installNudgeSync();
          return;
        }
      }
    }
    /* A full repaint must still not restart a playing embed: carry
       the iframe node over when the new markup asks for the same
       video at the same start (views/votube.js VS._embedKeep). */
    const keptEmbed = VS._embedKeep ? VS._embedKeep.take(viewRoot) : null;
    viewRoot.innerHTML = String(view.render(params));
    if (VS._embedKeep) VS._embedKeep.put(viewRoot, keptEmbed);
    const shellTitle = document.getElementById("shellTitle");
    if (shellTitle && viewRoot.querySelector("h1")) shellTitle.remove();
    // A filter, an answer or a setting re-renders the same screen: it must
    // not fade in again (that reads as a flicker), so the entrance runs once.
    const page = viewRoot.firstElementChild;
    if (!entering && page) page.classList.remove("view-enter");
    entering = false;
    renderNav();
    // "(12) …" in the tab title: due words stay visible even in a background tab.
    // VOLISH_UI.pageTitle translates chrome titles only: a learner word or
    // list title (view.contentTitle) is content and is never translated.
    const due = VS.store.totals().due;
    const title = view.title ? view.title(params) : "";
    document.title = (due ? "(" + due + ") " : "") +
      (window.VOLISH_UI ? window.VOLISH_UI.pageTitle(view, params)
        : (title && title !== "VOLISH" ? title + " · VOLISH" : "VOLISH — vocabulary with spaced recall"));
    if (view.mount) view.mount(viewRoot, params);
    restoreFocus(focused, viewRoot);
    if (pendingSearchFocus && current.name === "library") {
      pendingSearchFocus = false;
      const search = VS.$("#libSearch");
      if (search) search.focus();
    }
    VS.installNudgeSync();
  }

  /* Redraw the settings page in place: same scroll position (clamped to
     the new height), same focus. Settings is a page now, so a redraw is
     a plain re-render of the current view — the page scrolls with the
     window, not inside a sheet. */
  function redrawSettings() {
    const top = window.scrollY;
    const focused = focusKey(viewRoot);
    render();
    const maxTop = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
    window.scrollTo({ top: Math.min(top, maxTop) });
    restoreFocus(focused, viewRoot);
  }

  /* The card studio's door, eager so the word card can offer it before
     the studio script has ever loaded; the studio file replaces this
     with its own identical handler once loaded. */
  VS.openWordImage = (id) => {
    const from = location.hash;
    loadLazyView("image").then(() => {
      if (location.hash === from) location.hash = "#/image?id=" + encodeURIComponent(id);
    }).catch(() => {});
  };

  /* Back, the way a page with no sheet to close goes back: when the
     learner arrived in-app (navStack holds an earlier place beside the
     current one), the browser's Back returns there; a cold deep link
     has only its own entry, so Back falls back instead of leaving. */
  VS.backOr = (fallback) => {
    if (navStack.length > 1) history.back();
    else location.hash = fallback || "#/";
  };

  VS.app = {
    render,
    applySettings,
    params: () => current.params,
    current: () => current && current.name,
    nav: () => renderNav(),                  // the margin alone (the wallet count after a word is kept)
    bar: () => renderNav(),                  // old callers keep working
    redrawSettings,                           // the settings page, redrawn in place by shell-settings.js status changes
  };

  /* ── The community: one door, on every screen ─────────────────────
     Updates, ideas and app talk happen in one WhatsApp group. The URL is
     the single source for the app; the static About page repeats it in its
     own HTML because it has no app JavaScript. */
  VS.COMMUNITY_URL = "https://chat.whatsapp.com/EHuPYovOMIvCGPRdAZ28kT";

  /* ── Feedback: always one tap away, for as long as the app lives ──
     WhatsApp or Gmail — the learner picks. The links only open their own
     app with a greeting typed; nothing is sent until they send it. */
  VS.feedback = {
    whatsapp: "https://wa.me/201143044699?text=" + encodeURIComponent("Hi! About VOLISH: "),
    email: "mailto:nagdista@gmail.com?subject=" + encodeURIComponent("VOLISH feedback") + "&body=" + encodeURIComponent("Hi!\n\n"),
    buttons: (cls) => html`
      <a class="btn ${cls || ""}" href="${VS.feedback.whatsapp}" target="_blank" rel="noopener">${icon("chat", "icon-sm")}<span>WhatsApp</span></a>
      <a class="btn ${cls || ""}" href="${VS.feedback.email}">${icon("mail", "icon-sm")}<span>Email</span></a>`,
  };

  /* ── Navigation ──────────────────────────────────────────────────
     One list (core/nav.js VS.NAV) draws the margin at two projections:
     the paper rail from 1024px and the five-stop dock below it. The
     current place is the one index card pulled out of the stack — the
     only filled object in the margin. Add is an outline action in the
     rail, never a sixth stop. You is a real page (#/more) at every
     width. Activities hide the dock; the rail stays. */
  const lastHref = (view, fallback) => {
    try { return (VS.sessions && VS.sessions.lastUrl(view)) || fallback; } catch (e) { return fallback; }
  };
  const ACTIVITIES = ["cards", "quiz", "spell", "match", "recall", "speak", "write", "quick"];

  /* A count badge: the exact number, capped only where the list is a
     directory (Library, Wallet). Yellow keeps one meaning — due-and-
     recall — so a due count (and the dock's Practice badge) wears --mark. */
  function navCount(item, count, forceDue) {
    if (!count) return "";
    const shown = (item.count === "library" || item.count === "wallet") && count > 99 ? "99+" : count;
    const due = item.count === "due" || forceDue;
    return html`<span class="count${due ? " is-due" : ""}" aria-hidden="true">${shown}</span>`;
  }

  function navLinkMarkup(item, ownCurrent) {
    const on = ownCurrent && VS.navOn(item);
    const inner = html`<span class="nav-ico" aria-hidden="true">${icon(item.icon)}</span><span class="nav-label">${VS.t(item.label)}</span>${navCount(item, VS.navCount(item))}`;
    return html`<a class="nav-link" data-nav-id="${item.id}" href="${VS.navHref(item)}" ${on ? VS.raw('aria-current="page"') : ""} aria-label="${VS.navAriaLabel(item)}">${inner}</a>`;
  }

  function navGroupMarkup(title, items, ownCurrent) {
    const gid = "nav-g-" + title.toLowerCase().replace(/\s+/g, "-");
    return html`<div class="nav-group nav-group--${title.toLowerCase().replace(/\s+/g, "-")}" role="group" aria-labelledby="${gid}"><p class="nav-group-title" id="${gid}">${VS.t(title)}</p>${items.map((i) => navLinkMarkup(i, ownCurrent))}</div>`;
  }

  /* The You place in the rail: its profile card stands down where a rail
     row already owns the screen (Settings, Words you mix up, Add, Notes,
     To-do, Split view). */
  const railYouOn = (ownCurrent) => ownCurrent && VS.navOn("you") && !["settings", "pairs", "import", "notes", "note", "todo", "split"].includes(current.name);

  function profileMarkup(ownCurrent) {
    const level = (VS.myLevel && VS.myLevel()) || "";
    const d = VS.myDialect ? VS.myDialect() : null;
    const info = d && VS.countryInfo ? VS.countryInfo(d[0]) : null;
    const country = info ? VS.t(info.name) : (d ? d[0].toUpperCase() : "");
    const streak = VS.store.totals().streak || 0;
    const streakText = streak ? VS.msg("{count} in a row", { count: VS.uiCount(streak, "day") }) : "";
    // Two short lines that fit the card: the place, then the day's one
    // fact. The level rides in the avatar, so it is never said twice.
    const title = country || (level ? VS.t("Level") + " " + level : "Set up profile");
    const meta = streak ? streakText
      : (country && level ? VS.t("Level") + " " + level : (level ? "Your profile" : "Level and Arabic"));
    const label = VS.t("You") + (level ? " — " + VS.t("level") + " " + level : "") + (country ? ", " + country : "") +
      (streak ? ", " + streakText : "") + (level || country ? "" : " — " + VS.t("set up your profile"));
    return html`<a class="nav-profile" id="navProfile" data-nav-id="you" href="${VS.navHref("you")}" ${railYouOn(ownCurrent) ? VS.raw('aria-current="page"') : ""} aria-label="${label}">
      <span class="nav-profile-avatar" aria-hidden="true">${VS.t(level || "You")}</span>
      <span class="nav-profile-copy" aria-hidden="true"><span class="nav-profile-level">${VS.t(title)}</span><span class="nav-profile-meta">${VS.t(meta)}</span></span>
      ${icon("chevron-right", "icon-sm")}
    </a>`;
  }

  function railMarkup(ownCurrent) {
    const byGroup = (g) => VS.NAV.filter((n) => n.group === g);
    /* Add words and word search live on the Library page itself
       (founder ruling 2026-12-20): the rail carries places only. */
    return html`
      <div class="nav-rail-scroll">
        <div class="nav-group">${navLinkMarkup(VS.navItem("home"), ownCurrent)}</div>
        ${navGroupMarkup("Study", byGroup("Study"), ownCurrent)}
        ${navGroupMarkup("Your words", byGroup("Your words"), ownCurrent)}
        ${navGroupMarkup("Explore", byGroup("Explore"), ownCurrent)}
      </div>
      <div class="nav-rail-foot">
        ${byGroup("pinned").map((i) => navLinkMarkup(i, ownCurrent))}
        ${profileMarkup(ownCurrent)}
      </div>`;
  }

  /* Five stops, thumb-first: Home, Library, Practice, Wallet, You. The
     dock's badge for Practice is the due count (the rail's Recall keeps
     its own badge); Learn has no dock stop, so its screen keeps Practice
     current here. */
  function dockMarkup(ownCurrent) {
    const due = VS.navCount("recall");
    const items = ["home", "library", "practice", "wallet"].map((id) => {
      const item = VS.navItem(id);
      const on = ownCurrent && (id === "practice"
        ? (VS.navOn("practice") || VS.navOn("learn"))
        : VS.navOn(item));
      // The dock carries one badge only: the due count on Practice, in
      // yellow. Word totals would turn the shelf into a dashboard.
      const count = id === "practice" ? due : 0;
      const label = id === "practice" && due ? VS.t(item.label) + " — " + due + " " + VS.t("due today") : VS.navAriaLabel(item);
      const inner = html`<span class="dock-ico" aria-hidden="true">${icon(id === "home" ? "volish-home" : item.icon)}${navCount(item, count, true)}</span>`;
      return html`<a class="dock-link" data-nav-id="${item.id}" href="${VS.navHref(item)}" ${on ? VS.raw('aria-current="page"') : ""} aria-label="${label}">${inner}</a>`;
    });
    const you = VS.navItem("you");
    /* The dock has no Articles or VoTube stop: like Settings and Progress,
       those pages live inside You, so You is their parent tab. */
    const youOn = ownCurrent && (VS.navOn(you) || VS.navOn("articles") || VS.navOn("votube") || VS.navOn("courses") || VS.navOn("shelves") || VS.navOn("shadow"));
    items.push(html`<a class="dock-link" data-nav-id="${you.id}" href="${VS.navHref(you)}" ${youOn ? VS.raw('aria-current="page"') : ""} aria-label="${VS.navAriaLabel(you)}"><span class="dock-ico" aria-hidden="true">${icon(you.icon)}</span></a>`);
    return html`${items}`;
  }

  /* Words due today on the installed app's icon (Badging API, where the
     system supports it): a reminder with no server and no notifications. */
  let badged = -1;
  function appBadge(due) {
    if (due === badged || !("setAppBadge" in navigator)) return;
    badged = due;
    (due ? navigator.setAppBadge(due) : navigator.clearAppBadge()).catch(() => {});
  }

  /* ── The margin ───────────────────────────────────────────────── */
  let lastDockSig = null, lastRailSig = null, lastDockId = null, lastRailId = null;
  /* Band state: below 1024 the dock is the primary nav (phones and
     tablets alike); from 1024 the labelled paper rail takes over.
     Ownership follows the width live. */
  const mqWide = window.matchMedia("(min-width: 1024px)");

  // Keep the dock mounted and its focusable links intact while it slides.
  // Accumulate short scroll deltas so reversing direction does not flicker.
  function wireDockScroll() {
    const dock = VS.$("#dockNav");
    if (!dock) return;
    const position = () => Math.max(0, window.scrollY);
    let prev = position(), direction = 0, distance = 0, pending = false;
    function show() { dock.removeAttribute("data-scroll-hidden"); }
    function reset() { prev = position(); direction = 0; distance = 0; show(); }
    function check() {
      pending = false;
      const y = position(), dy = y - prev;
      prev = y;
      if (mqWide.matches || y <= 8 || dock.querySelector(":focus-visible")) {
        direction = 0; distance = 0; show(); return;
      }
      if (!dy) return;
      const move = Math.sign(dy);
      if (move !== direction) { direction = move; distance = 0; }
      distance += Math.abs(dy);
      if (move > 0 && distance >= 20) dock.dataset.scrollHidden = "true";
      if (move < 0 && distance >= 10) show();
    }
    window.addEventListener("scroll", () => {
      if (!pending) { pending = true; window.requestAnimationFrame(check); }
    }, { passive: true });
    window.addEventListener("hashchange", reset);
    window.addEventListener("pageshow", reset);
    mqWide.addEventListener("change", reset);
    dock.addEventListener("focusin", show);
  }

  function renderNav() {
    const totals = VS.store.totals();
    const due = totals.due;
    appBadge(due);
    // An activity hides the dock so nothing distracts — but only while
    // there is something to do. Its empty state and its results show the
    // dock again, so no screen is a dead end.
    const resting = viewRoot.querySelector(".activity > .empty, .activity > .summary");
    document.body.dataset.mode = current.name === "start" ? "start"
      : current.name === "article" || current.name === "votubeWatch" || current.name === "courseWatch" ? "read"
      : ACTIVITIES.includes(current.name) && !resting ? "activity" : "browse";
    const dockNav = VS.$("#dockNav"), railNav = VS.$("#railNav");
    const modeNow = document.body.dataset.mode;
    const railBand = mqWide.matches;
    const dockOwn = !railBand && (modeNow === "browse" || modeNow === "read");
    const railOwn = railBand && modeNow !== "start";
    // Focus survival: a rebuild replaces the focused link itself, so focus
    // would fall to <body> and a keyboard user loses their place in the nav.
    const dockFocusKey = dockNav ? focusKey(dockNav) : null;
    const railFocusKey = railNav ? focusKey(railNav) : null;
    const searchValue = current.name === "library" ? (new URLSearchParams(current.params.query || "").get("q") || "") : "";
    const lastDoors = [lastHref("library", ""), lastHref("wallet", ""), lastHref("progress", ""),
      lastHref("articles", ""), lastHref("votube", ""), lastHref("courses", "")].join("|");
    const baseSig = [current.name, current.params.scope || "", due, totals.words, totals.streak || 0, modeNow,
      ((VS.articlesFetch && VS.articlesFetch._count) || 0), VS.navCount("learn"), searchValue, lastDoors].join("|");
    const level = (VS.myLevel && VS.myLevel()) || "";
    const dialect = (VS.myDialect && VS.myDialect()) || null;
    const country = dialect ? dialect[0] : "";
    const streak = totals.streak || 0;
    if (dockNav) {
      const dockSig = baseSig + "|dock";
      if (dockSig !== lastDockSig) {
        dockNav.innerHTML = String(dockMarkup(dockOwn));
        const active = dockNav.querySelector('[aria-current="page"]');
        const activeId = active ? active.dataset.navId : null;
        if (activeId && activeId !== lastDockId) active.classList.add("is-arriving");
        lastDockId = activeId;
        lastDockSig = dockSig;
      }
      restoreFocus(dockFocusKey, dockNav);
    }
    if (railNav) {
      const railSig = baseSig + "|rail|" + [level, country, streak, railBand].join("|");
      if (railSig !== lastRailSig) {
        railNav.innerHTML = String(railMarkup(railOwn));
        const active = railNav.querySelector('[aria-current="page"]');
        const activeId = active ? active.dataset.navId : null;
        if (activeId && activeId !== lastRailId) active.classList.add("is-arriving");
        lastRailId = activeId;
        lastRailSig = railSig;
      }
      restoreFocus(railFocusKey, railNav);
    }
  }

  /* ── Band crossings ──────────────────────────────────────────────
     Resizing across 1024 swaps the dock for the rail (and back). The nav
     that hides is re-rendered without aria-current, and focus moves to
     the matching destination in the newly visible nav — widening from
     Library lands on Library, not on <body>. */
  /* Where focus last sat in a nav (focusin tracker): Chromium drops focus
     to <body> the moment a resize hides the focused subtree — potentially
     before this handler runs — so the live activeElement alone cannot be
     trusted to say whether focus was in the nav that is about to hide. */
  let lastNavFocus = null;
  document.addEventListener("focusin", (e) => {
    const box = e.target && e.target.closest && e.target.closest("#railNav, #dockNav");
    const link = box && e.target.closest("[data-nav-id]");
    lastNavFocus = box ? { box: box.id, id: link ? link.dataset.navId : null } : null;
  });
  function onBandChange() {
    if (!current) return;
    const ae = document.activeElement;
    const liveBox = ae && ae.closest && ae.closest("#railNav, #dockNav");
    const liveLink = liveBox && ae.closest("[data-nav-id]");
    const targetBox = mqWide.matches ? "railNav" : "dockNav";
    const focusHides = (lastNavFocus && lastNavFocus.box === "railNav" && !mqWide.matches) ||
      (lastNavFocus && lastNavFocus.box === "dockNav" && mqWide.matches) ||
      (liveBox && liveBox.id !== targetBox);
    /* The browser may already have dropped focus to <body> by the time the
       media query changes, so the destination id comes from the last
       focusin when the live one is gone. */
    const navId = liveLink ? liveLink.dataset.navId : (focusHides && lastNavFocus ? lastNavFocus.id : null);
    lastDockSig = lastRailSig = null;
    renderNav();
    if (focusHides) {
      const next = navId && document.querySelector("#" + targetBox + ' [data-nav-id="' + CSS.escape(navId) + '"]');
      if (next) next.focus({ preventScroll: true });
      else viewRoot.focus({ preventScroll: true });
    }
  }
  if (mqWide.addEventListener) mqWide.addEventListener("change", onBandChange);

  /* ── Settings ─────────────────────────────────────────────────── */
  /* Night (V6): Light, Night, or Auto — Auto follows the device and
     changes with it (sunset on a phone set to automatic). The splash covers
     first paint while the state loads (see management/decisions.md D-009). */
  const darkQuery = window.matchMedia ? matchMedia("(prefers-color-scheme: dark)") : null;
  const nightNow = (theme) => theme === "night" || (theme === "auto" && !!(darkQuery && darkQuery.matches));
  function applyTheme() {
    const night = nightNow(VS.store.settings().theme || "light");
    document.documentElement.dataset.theme = night ? "night" : "light";
    const chrome = night ? "#171512" : "#f5f4ef";
    document.querySelectorAll('meta[name="theme-color"]').forEach((m) => { m.content = chrome; });
  }
  if (darkQuery && darkQuery.addEventListener) darkQuery.addEventListener("change", applyTheme);

  /* UI language (Arabic chrome; stored default "en" — first run
     pre-selects Arabic in views/start.js): <html> lang/dir
     plus the VS current language, and its first-paint mirror. Runs from
     applySettings() at boot, so it lands before the first go() — still
     under the splash. */
  function applyLang() {
    const lang = VS.store.settings().lang === "ar" ? "ar" : "en";
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";
    document.documentElement.dataset.lang = lang;
    if (VS.setLang) VS.setLang(lang);
    if (VS.db && VS.db.mirrorLang) VS.db.mirrorLang(lang);
    /* Static shell skip link: keep its text in the UI language too. */
    const skip = document.querySelector(".skip-link");
    if (skip && VS.t) skip.textContent = VS.t("Skip to content");
  }

  function applySettings() {
    const st = VS.store.settings();
    /* Mirror for the pre-paint script in <head> (and the static pages):
       the setting lives in IndexedDB, too late for the first paint. */
    if (VS.db && VS.db.mirrorTheme) VS.db.mirrorTheme(st.theme || "light", st.accent || "blue");
    applyLang();
    document.documentElement.style.setProperty("--text-scale", st.textScale);
    document.documentElement.dataset.accent = st.accent || "blue";
    applyTheme();
  }


  /* ── Global actions (available on every screen) ─────────────────
     VS.actions is one registry: components loaded earlier (the word
     browser, the print view) add their actions to it too. */
  const GLOBAL = (VS.actions = VS.actions || {});
  Object.assign(GLOBAL, {
    speak(el) { VS.speech.say(el.dataset.say, el); },
    "word-image"(el) { VS.openWordImage(el.dataset.id); },
    "share-app"() { VS.openAppShare(); },
    async reload() { await VS.store.flush(); location.reload(); },
    // Shim kept under its old name: every caller that opened the sheet
    // now navigates to the settings page. Its cold fallback is More on
    // a phone (settings lives there) and Home on a wide screen.
    "open-settings"() {
      if (location.hash !== "#/settings") location.hash = "#/settings";
    },
    setting(el) {
      const raw = el.dataset.value;
      const value = raw === "true" ? true : raw === "false" ? false : isNaN(raw) ? raw : Number(raw);
      /* UI language: save, flip <html> lang/dir + mirror (applySettings →
         applyLang), close anything open over the page, then re-render the
         whole current view in the new language — nav included, which is
         why its signatures reset (they do not key on language).
         redrawSettings() keeps scroll and restores focus to the pressed
         segmented twin (data-name/value key). */
      if (el.dataset.name === "lang") {
        VS.store.setSetting("lang", value === "ar" ? "ar" : "en");
        applySettings();
        document.querySelectorAll("dialog[open]").forEach((d) => { try { d.close(); } catch (e) { /* already closed */ } });
        lastDockSig = lastRailSig = null;
        if (current && current.name === "settings") redrawSettings();
        else render();
        return;
      }
      VS.store.setSetting(el.dataset.name, value);
      if (el.dataset.name === "theme") VS.store.setSetting("themeChosen", true);    // their choice: never reset to light
      if (el.dataset.name === "recorded") VS.store.setSetting("recordedChosen", true);   // keep an explicit On or Off
      applySettings();
      // No speaking-speed preview line any more: on the settings page it
      // fired on every tap (the sheet's one-shot demo became a loop).
      redrawSettings();
    },
    "reset-progress": async () => {
      const yes = await VS.confirm({
        title: "Reset progress?",
        body: "Your words and settings stay. The recall schedule, streak and scores will be cleared. This cannot be undone.",
        confirmLabel: "Reset progress",
        tone: "danger", icon: "refresh",
      });
      if (!yes) return;
      VS.store.resetProgress();
      VS.toast("Progress reset. Your words are safe.");
      redrawSettings();   // in place: keeps scroll + the Reset button's focus twin
    },
  });

  document.addEventListener("click", (e) => {
    const el = e.target.closest("[data-action]");
    if (!el) return;
    const name = el.dataset.action;
    let viewActions = current && current.view.actions;   // null until the first screen (still loading)
    /* Split view: a click inside a pane belongs to that pane's view,
       not to the split meta-view (its own bar keeps its actions). */
    if (current && current.name === "split" && VS.views.split && VS.views.split.paneViewFor) {
      const paneView = VS.views.split.paneViewFor(el);
      if (paneView) viewActions = paneView.actions;
    }
    const handler = (viewActions && viewActions[name]) || GLOBAL[name];
    if (!handler) return;
    // A speak button inside a link or a row button must not also follow/open it.
    if (name === "speak") e.preventDefault();
    const paneSide = (current && current.name === "split" && VS.views.split && VS.views.split.paneSideFor)
      ? VS.views.split.paneSideFor(el) : "";
    splitActionSide = paneSide;
    let result;
    try {
      result = handler.call(viewActions && viewActions[name] ? viewActions : GLOBAL, el, e);
    } catch (err) {
      splitActionSide = "";
      throw err;
    }
    if (result && typeof result.then === "function") {
      const clear = () => { if (splitActionSide === paneSide) splitActionSide = ""; };
      result.then(clear, clear);
    } else if (paneSide) splitActionSide = "";
  });

  // Quiz question types (Settings): keep at least one switched on.
  document.addEventListener("change", (e) => {
    if (!e.target.matches("[data-quiz-type]")) return;
    const on = VS.$$("[data-quiz-type]").filter((c) => c.checked).map((c) => c.value);
    if (!on.length) { e.target.checked = true; VS.toast("Keep at least one question type."); return; }
    VS.store.setSetting("quizTypes", on);
  });

  // Notes (VS.ui.noteBox) save when the box loses focus — no save button to forget.
  document.addEventListener("change", (e) => {
    const id = e.target.dataset && e.target.dataset.note;
    if (!id) return;
    VS.store.setNote(id, e.target.value);
    VS.toast(e.target.value.trim() ? "Note saved." : "Note removed.");
  });

  // …and silently while typing (debounced): a refresh or a closed tab
  // right after writing must not lose the note. The change handler above
  // still commits on blur and says so; pagehide flushes what the debounce
  // has not reached yet. Either way the word must still exist.
  // Residual window, honestly: a note typed <500ms before an immediate
  // tab close/reload can still be lost, because IndexedDB writes cannot
  // complete during unload (the same accepted caveat as core/store.js's
  // pagehide flush) — the visibilitychange flush below covers the common
  // background/app-switch case while the page is still alive, landing the
  // write well before any close that follows it.
  const notePending = {};
  function flushNote(id) {
    const pending = notePending[id];
    if (!pending) return;
    clearTimeout(pending.timer);
    delete notePending[id];
    if (VS.byId && VS.byId[id]) VS.store.setNote(id, pending.value);
  }
  document.addEventListener("input", (e) => {
    const t = e.target;
    const id = t && t.dataset && t.dataset.note;
    if (!id) return;
    const pending = notePending[id] || (notePending[id] = { value: "", timer: null });
    pending.value = t.value;
    clearTimeout(pending.timer);
    pending.timer = setTimeout(() => flushNote(id), 500);
  });
  window.addEventListener("pagehide", () => {
    Object.keys(notePending).forEach(flushNote);
  });
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") Object.keys(notePending).forEach(flushNote);
  });

  /* Input modality: rings are for keyboards. A pointer press marks
     the document data-modality="pointer" and system.css silences
     every :focus-visible outline while it stands; any keydown hands
     it back. Founder request (2026-12-15): no outline on hover,
     click or tap — keyboard travellers keep their soft ring, mouse
     users never see one. No attribute (first load) shows rings. */
  document.addEventListener("pointerdown", () => {
    document.documentElement.dataset.modality = "pointer";
  }, { passive: true });
  document.addEventListener("keydown", () => {
    if (document.documentElement.dataset.modality) document.documentElement.dataset.modality = "keyboard";
  }, true);

  document.addEventListener("keydown", (e) => {
    // An open dialog owns the keyboard while it is up.
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const tag = document.activeElement && document.activeElement.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
    if (tag === "BUTTON" && (e.key === "Enter" || e.key === " ")) return;   // let the focused button act
    if (current && current.view.keys) current.view.keys(e);
  });

  /* ── Shared to the app ──────────────────────────────────────────
     Share → VOLISH on a phone (manifest share_target), or the
     bookmarks-bar button on a computer, opens the app with ?share-text=…
     A word or a short phrase is already the learner's choice: it goes
     straight into the Wallet, with a toast and no second question. A
     sentence or a longer passage keeps the Add words route, where the
     learner picks the words they mean (views/import.js). */
  function readShare() {
    const q = new URLSearchParams(location.search);
    if (!["share-text", "share-title", "share-url"].some((k) => q.has(k))) return;
    const strip = (s) => String(s || "").replace(/https?:\/\/\S+/g, "").replace(/\s+/g, " ").trim();
    const url = q.get("share-url") || (String(q.get("share-text") || "").match(/https?:\/\/\S+/) || [])[0] || "";
    let source = strip(q.get("share-title"));
    if (!source && url) { try { source = new URL(url).hostname.replace(/^www\./, ""); } catch (e) { /* not a URL */ } }
    const text = strip(q.get("share-text")).slice(0, 2000);
    const context = strip(q.get("share-context")).slice(0, 800);
    const short = text && text.split(/\s+/).filter(Boolean).length <= 4 && !/[.!?;:,]/.test(text);
    if (short) {
      const kept = VS.store.walletAdd(text, context, source, "shared");
      if (kept.ok) {
        const folder = (kept.entry && kept.entry.folder) || "shared";
        VS.toast(VS.msg(kept.existed ? "“{word}” is already saved in your pocket." : "“{word}” saved to your pocket.", { word: text }));
        VS.replaceAddress(VS.cleanPath() + "#/pocket?folder=" + encodeURIComponent(folder));
        return;
      }
      if (kept.inLibrary) {
        VS.toast(VS.msg("“{word}” is already in your words.", { word: text }));
        VS.replaceAddress(VS.cleanPath() + "#/");
        return;
      }
    }
    VS.capture = { text, context, source: source.slice(0, 80) };
    VS.replaceAddress(VS.cleanPath() + "#/add?from=share");
  }

  /* ── Boot ─────────────────────────────────────────────────────────
     Every lookup is optional: a page built from an older template (or a
     stale browser cache) must still start, just without the new button. */
  const brandMarkup = html`${VS.brandMark}<span class="brand-text"><span class="brand-name">VOLISH</span></span>`;
  const railBrand = VS.$("#railBrand");
  if (railBrand) railBrand.innerHTML = String(html`<a class="brand" href="${VS.homeHref}" aria-label="VOLISH — home">${brandMarkup}</a>`);
  // The slash key is the door into the Library's search from anywhere:
  // it focuses the Library's own field (here or after landing there),
  // never a screen of its own.
  document.addEventListener("keydown", (e) => {
    if (e.key !== "/" || e.ctrlKey || e.metaKey || e.altKey) return;
    const t = e.target;
    if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT" || t.isContentEditable)) return;
    /* In split view "/" stays in the split: it finds the focused
       pane's own search (the wallet's), never exits to the Library. */
    if (current && current.name === "split" && VS.views.split && VS.views.split.focusedPane) {
      e.preventDefault();
      const fp = VS.views.split.focusedPane();
      const paneEl = fp && document.querySelector('[data-pane="' + fp.side + '"]');
      const q = paneEl && paneEl.querySelector("[data-wallet-q]");
      if (q) { q.focus(); q.select(); }
      return;
    }
    const libSearch = VS.$("#libSearch");
    if (libSearch) {
      e.preventDefault();
      libSearch.focus();
      libSearch.select();
      return;
    }
    e.preventDefault();
    pendingSearchFocus = true;
    if (location.hash === "#/library") VS.app.render();
    else location.hash = "#/library";
  });
  // A database that refuses a write says so once, not on every answer:
  // the words still live in this session, and a backup keeps them for good.
  // State machine: persist error -> sticky "persist" card. A successful
  // flush (VS.store.onPersisted) dismisses it as "recovered" and clears any
  // cooldown. A manual Dismiss ("dismissed") sets a 10-minute memory-only
  // cooldown during which errors stay silent. Following the Backup & move
  // link dismisses as "action": navigation is not recovery, sets no cooldown.
  // The 60s throttle is the floor in every case.
  let persistToastAt = 0;
  let persistCooldownUntil = 0;
  let persistDismiss = null;
  VS.store.onPersisted(() => {
    persistCooldownUntil = 0;
    if (persistDismiss) { const dismiss = persistDismiss; persistDismiss = null; dismiss("recovered"); }
  });
  VS.store.onPersistError(() => {
    const now = Date.now();
    if (now < persistCooldownUntil) return;
    if (now - persistToastAt < 60000) return;
    if (persistDismiss) return;
    persistToastAt = now;
    const dismiss = VS.notify({
      kind: "error", sticky: true, id: "persist",
      title: "Words not saved",
      body: "Your words are here now. Close the app and they are gone.",
      action: { label: "Open Backup & move", href: "#/backup" },
      onDismiss: (reason) => {
        if (persistDismiss === dismiss) persistDismiss = null;
        if (reason === "dismissed") persistCooldownUntil = Date.now() + 10 * 60 * 1000;
        if (reason === "recovered") persistCooldownUntil = 0;
      },
    });
    persistDismiss = dismiss;
  });
  /* The learner's state loads from IndexedDB (core/store.js): the first
     screen, the settings look, offline fills and a shared-to-the-app
     word all wait for VS.store.ready. A hash change during the load is
     not lost — go() re-reads the address when it runs. */
  /* Boot (page.html): the inline VS_BOOT controller owns the splash film,
     the honest stage line and its release; app.js reports only real stages
     and renders the first screen. The overlay is opaque and the app under
     it is inert until release, so the reveal always uncovers a laid-out
     screen — never a blank frame. The splash never fakes progress: it
     holds while the store loads, and its hard deadline hands over to the
     app's own loading state (#appLoading in page.html) instead of trapping
     the learner on the splash. */
  const boot = window.VS_BOOT;
  const bootStage = (name) => { if (boot) boot.stage(name); };
  const bootRelease = () => (boot ? boot.release() : Promise.resolve("released"));

  VS.store.ready.then(async () => {
    bootStage("words");
    applySettings();
    if (VS.sessions) await VS.sessions.load();   // awaited before the first go(), splash or not (decision 2)
    bootStage("plan");
    if (VS.celebrate) VS.celebrate.boot();   // celebration flags: seed silently for existing learners
    VS.store.onChange(() => current && renderNav());
    VS.autofill.resume();                          // words added offline get filled now
    VS.autofill.review();                          // words saved before the spelling check: typos get flagged
    VS.autofill.migrateChecked();                  // words filled before their meaning was checked by hand get it now
    // Ask the browser to keep this site's data for good (Safari otherwise may clear
    // a site that hasn't been opened for a week). Installed apps are usually granted it.
    if (navigator.storage && navigator.storage.persist) navigator.storage.persisted().then((on) => on || navigator.storage.persist()).catch(() => {});
    /* A share-target landing ("#/…?share-text=…" leaves the hash bare)
       is explicit, not a cold launch: snapshot it before readShare()
       consumes the query, and never let the cold restore override it. */
    const hadShare = ["share-text", "share-title", "share-url"].some((k) => new URLSearchParams(location.search).has(k));
    readShare();
    /* Cold launch on a bare address: reopen where the learner left off —
       a browsable place, or an activity that still has its snapshot.
       Explicit hashes and share targets (readShare above) always win. */
    try {
      const bare = location.hash === "" || location.hash === "#";
      if (bare && !hadShare && !firstRun() && VS.sessions) {
        const cand = VS.sessions.lastRouteHash();
        if (cand) {
          const p = parse(cand);
          let take = ["library", "wallet", "articles", "article", "votube", "progress"].includes(p.view) ||
            (p.view === "pairs" && p.mode === "list");
          if (!take) {
            const sig = VS.sessions.sigActivity(p.view, p);
            take = !!(sig && VS.sessions.hasActivity(sig));
          }
          if (take) VS.replaceAddress(cand);
        }
      }
    } catch (e) { /* a failed restore just lands on the library, as before */ }
    /* Storage notices persist until dismissed (a 2-second toast is too
       easy to miss when the warning is "words won't be saved"). Memory
       mode wins over the separate-copy notice; at most one bar shows. */
    const memoryMode = VS.store.storageMode() === "memory";
    const host = location.hostname || "";
    const nonCanonical = !memoryMode && host !== "nagdista-dev.github.io" &&
      (location.protocol === "file:" || host === "localhost" || host === "127.0.0.1" || host.endsWith(".github.io"));
    const barHiddenAt = VS.store.storageBarHiddenAt ? VS.store.storageBarHiddenAt() : "";
    const barHiddenMs = barHiddenAt ? new Date(barHiddenAt + "T00:00:00").getTime() : 0;
    const barSnoozed = !!barHiddenMs && !isNaN(barHiddenMs) && (Date.now() - barHiddenMs) < 7 * 864e5;
    if ((memoryMode || nonCanonical) && !barSnoozed) {
      const bar = document.createElement("div");
      bar.className = "update-bar storage-bar";
      bar.setAttribute("role", "status");
      bar.innerHTML = String(memoryMode
        ? html`<span>${VS.t("This browser couldn't open its database, so words won't be saved after you close this tab. Use Backup & move to keep a copy.")}</span>`
        : html`<span>${VS.raw(VS.msg("This copy keeps its own separate library. Open {url} for your main library.", { url: '<a href="https://nagdista-dev.github.io/volish" dir="ltr">https://nagdista-dev.github.io/volish</a>' }))}</span>`);
      const dismiss = document.createElement("button");
      dismiss.type = "button";
      dismiss.className = "btn btn-primary";
      dismiss.textContent = VS.t("Dismiss");
      dismiss.addEventListener("click", () => { if (VS.store.hideStorageBar) VS.store.hideStorageBar(); bar.remove(); });
      bar.appendChild(dismiss);
      document.body.appendChild(bar);
    }
    /* The first screen renders while the splash is still up: the reveal
       uncovers a laid-out screen, never a blank frame. The listener goes on
       before go() so a hash change during boot still wins — go() re-reads
       the address when it runs. body.splashing is still on here, so this
       first go() skips View Transitions and takes the plain render path. */
    wireDockScroll();
    window.addEventListener("hashchange", go);
    go();
    /* Only after the reveal, with the first screen in place, load the
       optional heavy data: the 113 KB frequency list, then the 403 KB
       Articles list. Neither blocks the screen the learner is on, and
       neither competes with the exit film on a low-end phone. */
    bootRelease().then(() => {
      setTimeout(() => VS.frequency.load().then(() => {
        const busy = document.activeElement && /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName);
        if (current && current.name === "library" && VS.frequency.ready && !busy) render();
      }), 0);
      setTimeout(() => { if (VS.loadArticles) VS.loadArticles(); }, 0);
    });
  }).catch((bootErr) => {
    if (window.console) console.error("VOLISH boot failed:", bootErr);
    /* A boot that throws must not strand the learner on the splash: the
       same system state as everywhere else, with a plain reload (no store
       flush — the store is exactly what just failed). The error renders
       under the overlay, then the overlay fades out. */
    document.body.classList.remove("splashing");
    viewRoot.innerHTML = String(html`<div class="page view-enter"><div class="empty system-state">
      <h1>Couldn't load your words</h1>
      <p>Something went wrong opening your library on this device. Your saved words were not changed.</p>
      <div class="empty-actions"><button class="btn btn-primary" type="button" id="bootRetry">Reload VOLISH</button></div>
    </div></div>`);
    if (boot) boot.fail();
    else {
      const overlay = document.getElementById("bootSplash");
      if (overlay) overlay.hidden = true;
    }
    const retry = VS.$("#bootRetry");
    if (retry) retry.addEventListener("click", () => location.reload());
  });
  // The first run is a screen, not a modal: go() sends a visitor with no
  // profile, words or wallet to #/start, where the first five are prepared.
})();
