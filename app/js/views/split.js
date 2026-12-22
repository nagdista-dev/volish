/* views/split.js — Split view (#/split): two pages side by side.
   ------------------------------------------------------------------
   On large screens only (1200px and up: below that the route falls
   back to the first pane as a single page): the Wallet and VoTube,
   in either order, each a full live view in its own scrolling pane.
   The URL carries both panes — #/split?left=<path>&right=<path>,
   each value a sub-route like "wallet?folder=general" or
   "votube/watch/<id>" — so Back, refresh and pane links all keep
   working through the normal hash history.

   This view owns no learning logic: it mounts the two pane views,
   routes clicks and keys to the pane they happen in (the app's
   delegation asks paneViewFor below), preserves each pane's scroll
   across re-renders, and guards the pane views' own replaceAddress
   calls (they check VS.app.current() === "split" and stay silent).
   Isolation is total: a navigation that changes one pane repaints
   that pane only (pendingNavSide, consumed by the app's render), an
   action inside a pane never touches the other pane's DOM, and a
   playing embed survives every repaint (VS._embedKeep).
   The divider drags (pointer and keyboard) and its ratio persists
   in the kv store. Completing the pair is the learner's choice:
   the picker changes either pane to the other allowed page, Swap
   exchanges them, Close returns to one full page. */
(function () {
  "use strict";
  const { html, icon } = VS;

  const ALLOWED = ["wallet", "votube", "votubeChannels", "votubeChannel", "votubeWatch"];
  const BASES = ["wallet", "votube"];
  const DEFAULT_PATH = { wallet: "pocket", votube: "votube" };
  const MIN_RATIO = 25, MAX_RATIO = 75, DEFAULT_RATIO = 50;

  const baseOf = (view) => (view === "wallet" ? "wallet" :
    ["votube", "votubeChannels", "votubeChannel", "votubeWatch"].includes(view) ? "votube" : "");

  const clampRatio = (v) => {
    const n = Number(v);
    return Number.isFinite(n) ? Math.max(MIN_RATIO, Math.min(MAX_RATIO, n)) : DEFAULT_RATIO;
  };

  /* A pane spec: { view, params, path } — path is the sub-route the
     URL carries for this pane ("wallet?folder=x"). */
  function specFromPath(path) {
    const clean = String(path || "").replace(/^#?\//, "").split("?")[0].replace(/\/+$/, "");
    let params = null;
    try { params = (typeof VS.parseRoute === "function") ? VS.parseRoute("#/" + (path || "")) : null; } catch (e) { params = null; }
    const view = params && params.view;
    if (!view || !ALLOWED.includes(view) || typeof VS.views[view] !== "object") return null;
    return { view, params, path: clean + ((String(path || "").split("?")[1]) ? "?" + String(path).split("?")[1] : "") };
  }

  function pathOf(params) {
    if (!params || !params.view) return "";
    const q = params.query ? "?" + params.query : "";
    switch (params.view) {
      case "wallet": return "pocket" + q;
      case "votube": return "votube" + q;
      case "votubeChannels": return "votube/channels" + q;
      case "votubeChannel": return "votube/channel/" + (params.id || "") + q;
      case "votubeWatch": return "votube/watch/" + (params.video || params.id || "") + q;
      default: return "";
    }
  }

  function buildHash(leftPath, rightPath) {
    return "#/split?left=" + encodeURIComponent(leftPath) + "&right=" + encodeURIComponent(rightPath);
  }

  /* Both panes from the route query: defaults wallet|votube, and
     never the same base twice (the other side takes the other page). */
  function parseSpecs(query) {
    const q = new URLSearchParams(String(query || ""));
    let left = specFromPath(q.get("left") || "") || specFromPath(DEFAULT_PATH.wallet);
    let right = specFromPath(q.get("right") || "") || specFromPath(DEFAULT_PATH.votube);
    if (baseOf(left.view) === baseOf(right.view)) right = specFromPath(DEFAULT_PATH[baseOf(left.view) === "wallet" ? "votube" : "wallet"]);
    return { left, right };
  }

  const sigOf = (spec) => spec.view + "|" + (spec.path || "");

  let panes = null;        // [{ side, spec }] in first/second order
  /* The last specs start() saw, kept across leave(): go() leaves the
     split view before starting it again on every internal pane
     navigation, so `panes` alone cannot say what changed. */
  let lastPanes = null;
  let liveRoots = {};      // side → pane scroll element (for scroll saving)
  let focusedSide = "left";
  let ratio = DEFAULT_RATIO;
  let savedScrolls = {};   // "side|sig" → scrollTop
  let dragState = null;
  let pendingNavSide = ""; // a one-pane navigation awaits its pane-only repaint (app.js render)
  let wasSmall = false;    // the last render found the window under 1200px
  let smallMq = null, smallMqHandler = null;

  const isSmall = () => typeof window !== "undefined" && window.matchMedia &&
    window.matchMedia("(max-width: 1199px)").matches;

  /* The 1200px watcher: armed in start() as well as mount(), because
     go() leaves (disarming it) before every internal pane navigation,
     and a pane-only repaint never re-runs mount(). */
  function wireWidthWatcher() {
    if (smallMqHandler || typeof window === "undefined" || !window.matchMedia) return;
    smallMq = window.matchMedia("(min-width: 1200px)");
    smallMqHandler = () => { if (VS.app.current() === "split") VS.app.render(); };
    smallMq.addEventListener("change", smallMqHandler);
  }

  const paneEl = (side) => document.querySelector('[data-pane="' + side + '"] .split-pane-scroll');
  /* A remembered scroller only counts while it is still in the
     document: after the small-screen stand-down replaced the view,
     the old pane nodes are detached and must never be repainted. */
  const scrollerOf = (side) => {
    const el = liveRoots[side];
    return el && el.isConnected ? el : paneEl(side);
  };

  function saveScrolls() {
    (panes || []).forEach((p) => {
      const el = scrollerOf(p.side);
      if (el) savedScrolls[p.side + "|" + sigOf(p.spec)] = el.scrollTop;
    });
  }

  function applyRatio(root) {
    const layout = root && root.querySelector(".split-layout");
    if (layout) layout.style.setProperty("--split-first", clampRatio(ratio) + "%");
    const sep = root && root.querySelector(".split-divider");
    if (sep) sep.setAttribute("aria-valuenow", String(Math.round(clampRatio(ratio))));
  }

  function persistRatio() {
    try { if (VS.db && VS.db.kvSet) VS.db.kvSet("splitRatio", clampRatio(ratio)); } catch (e) { /* a lost ratio is a shrug, never a blocker */ }
  }

  function gotoHash(hash) {
    if (location.hash === hash) { VS.app.render(); return; }
    location.hash = hash;
  }

  function setPaneBase(side, base) {
    if (!panes || !BASES.includes(base)) return;
    const other = side === "left" ? panes[1] : panes[0];
    const mine = side === "left" ? panes[0] : panes[1];
    if (baseOf(mine.spec.view) === base) return;
    const otherPath = baseOf(other.spec.view) === base ? mine.spec.path : other.spec.path;
    const minePath = DEFAULT_PATH[base];
    gotoHash(buildHash(side === "left" ? minePath : otherPath, side === "left" ? otherPath : minePath));
  }

  VS.views.split = {
    title: () => "Split view",

    start(params) {
      /* Large screens only: below 1200px the pair cannot breathe.
         The route stays, the panes stand down, and render shows the
         large-screen message in their place (2026-12-20): widening
         the window brings the pair back exactly as it was. */
      wireWidthWatcher();
      wasSmall = isSmall();
      const specs = parseSpecs(params && params.query);
      if (wasSmall) { pendingNavSide = ""; panes = [
        { side: "left", spec: specs.left },
        { side: "right", spec: specs.right },
      ]; lastPanes = panes; return; }
      const next = [
        { side: "left", spec: specs.left },
        { side: "right", spec: specs.right },
      ];
      /* A pane that changed page leaves the old view properly; an
         unchanged pane keeps its session (its start is not re-run). */
      (panes || []).forEach((old) => {
        const now = next.find((p) => p.side === old.side);
        if (now && sigOf(now.spec) !== sigOf(old.spec)) {
          const v = VS.views[old.spec.view];
          if (v && v.leave) { try { v.leave(); } catch (e) { /* leaving must never break entering */ } }
        }
      });
      next.forEach((p) => {
        const old = (panes || []).find((x) => x.side === p.side);
        const v = VS.views[p.spec.view];
        if (v && v.start && (!old || sigOf(old.spec) !== sigOf(p.spec))) v.start(p.spec.params);
      });
      /* Exactly one pane changed page (a wallet folder, a video
         opening): only that pane repaints, the other pane's DOM —
         a playing embed included — is never touched. Both changing
         (swap, picker) repaints the pair; the embed still survives
         via VS._embedKeep in the app's full render. Compared against
         lastPanes: go() has already left this view (panes is null)
         by the time start() runs on an internal navigation. */
      const prev = panes || lastPanes;
      const changed = prev ? next.filter((p) => {
        const old = prev.find((x) => x.side === p.side);
        return !old || sigOf(old.spec) !== sigOf(p.spec);
      }).map((p) => p.side) : [];
      pendingNavSide = prev && changed.length === 1 ? changed[0] : (prev && changed.length === 2 ? "both" : "");
      panes = next;
      lastPanes = next;
      if (!liveRoots.left && !liveRoots.right) focusedSide = "left";
    },

    render() {
      if (!panes) panes = [
        { side: "left", spec: specFromPath("pocket") },
        { side: "right", spec: specFromPath("votube") },
      ];
      /* Under 1200px the pair stands down for the large-screen
         message; widening the window re-renders the pair as it was
         (mount's media listener calls render again). */
      if (isSmall()) {
        wasSmall = true;
        pendingNavSide = "";
        const first = panes[0].spec;
        const fv = VS.views[first.view];
        const firstTitle = fv && fv.title ? fv.title(first.params) : first.view;
        return html`
          <div class="page split-page view-enter">
            <div class="empty system-state split-small">
              <span class="split-small-ico" aria-hidden="true">${icon("columns")}</span>
              <h1>${VS.t("Split view needs a large screen")}</h1>
              <p>${VS.t("Open VOLISH on a wider screen to use two pages side by side. Here, one page at a time works best.")}</p>
              <div class="empty-actions">
                <a class="btn btn-primary" href="#/${first.path}">${VS.msg("Open {page}", { page: VS.t(firstTitle) })}</a>
                <a class="btn btn-tonal" href="#/">${VS.t("Home")}</a>
              </div>
            </div>
          </div>`;
      }
      if (wasSmall) {
        wasSmall = false;
        panes.forEach((p) => {
          const v = VS.views[p.spec.view];
          if (v && v.start) v.start(p.spec.params);
        });
      }
      saveScrolls();
      const paneMarkup = (p, label) => {
        const v = VS.views[p.spec.view];
        const title = v && v.title ? v.title(p.spec.params) : p.spec.view;
        return html`
          <section class="split-pane" data-pane="${p.side}" aria-label="${VS.t(label)}: ${VS.t(title)}" tabindex="-1">
            <div class="split-pane-scroll">${v.render(p.spec.params)}</div>
          </section>`;
      };
      const opts = (sel) => BASES.map((b) => html`
        <option value="${b}" ${b === sel ? "selected" : ""}>${VS.t(b === "wallet" ? "Pocket" : "VoTube")}</option>`).join("");
      const layoutStyle = "--split-first:" + clampRatio(ratio) + "%";
      return html`
        <div class="page split-page view-enter">
          <header class="split-bar">
            <h1 class="sr-only">Split view</h1>
            <label class="pick split-pick"><span>${VS.t("First page")}</span>
              <select data-action="split-set-left" aria-label="${VS.t("First page")}">
                ${VS.raw(opts(baseOf(panes[0].spec.view)))}
              </select></label>
            <button class="btn btn-tonal split-swap" type="button" data-action="split-swap" aria-label="${VS.t("Swap pages")}" title="${VS.t("Swap pages")}">${icon("swap", "icon-sm")}<span>${VS.t("Swap")}</span></button>
            <label class="pick split-pick"><span>${VS.t("Second page")}</span>
              <select data-action="split-set-right" aria-label="${VS.t("Second page")}">
                ${VS.raw(opts(baseOf(panes[1].spec.view)))}
              </select></label>
            <button class="icon-btn split-close" type="button" data-action="split-close" aria-label="${VS.t("Close split view")}" title="${VS.t("Close split view")}">${icon("x")}</button>
          </header>
          <div class="split-layout" style="${layoutStyle}">
            ${paneMarkup(panes[0], "First pane")}
            <div class="split-divider" role="separator" aria-orientation="vertical" tabindex="0"
                 aria-label="${VS.t("Resize panes")}" aria-valuemin="${MIN_RATIO}" aria-valuemax="${MAX_RATIO}" aria-valuenow="${Math.round(clampRatio(ratio))}"></div>
            ${paneMarkup(panes[1], "Second pane")}
          </div>
        </div>`;
    },

    mount(root, params) {
      wireWidthWatcher();
      if (isSmall()) return;
      const layout = root.querySelector(".split-layout");
      (panes || []).forEach((p) => {
        const scroller = root.querySelector('[data-pane="' + p.side + '"] .split-pane-scroll');
        liveRoots[p.side] = scroller || null;
        const v = VS.views[p.spec.view];
        if (v && v.mount && scroller) v.mount(scroller, p.spec.params);
        if (scroller) {
          const kept = savedScrolls[p.side + "|" + sigOf(p.spec)];
          if (typeof kept === "number" && kept > 0) scroller.scrollTop = kept;
          else if (baseOf(p.spec.view) === "wallet" && VS._browse && VS._browse.walletState) {
            try {
              const ws = VS._browse.walletState();
              const rec = ws && ws.sig && VS.sessions && VS.sessions.getBrowse ? VS.sessions.getBrowse(ws.sig) : null;
              if (rec && typeof rec.y === "number" && rec.y > 0) scroller.scrollTop = rec.y;
            } catch (e) { /* the pane simply starts at its top */ }
          }
          scroller.addEventListener("scroll", () => {
            savedScrolls[p.side + "|" + sigOf(p.spec)] = scroller.scrollTop;
          }, { passive: true });
        }
      });
      /* Pane-local navigation: a link to an allowed page stays in its
         pane (the split URL gains a history entry, so Back works);
         anything else exits to a full page as usual. */
      root.querySelectorAll("[data-pane]").forEach((pane) => {
        pane.addEventListener("click", (e) => {
          const a = e.target.closest && e.target.closest('a[href^="#/"]');
          if (!a) return;
          const href = a.getAttribute("href") || "";
          const spec = specFromPath(href.replace(/^#\//, ""));
          if (!spec) return;
          e.preventDefault();
          setFocused(pane.dataset.pane);
          const paths = panes.map((p) => p.spec.path);
          if (pane.dataset.pane === "left") paths[0] = spec.path; else paths[1] = spec.path;
          /* The two bases must stay distinct: a same-base jump swaps sides. */
          const bases = panes.map((p) => baseOf(p.spec.view));
          const mine = pane.dataset.pane === "left" ? 0 : 1;
          if (bases[1 - mine] === baseOf(spec.view)) paths[1 - mine] = panes[mine].spec.path;
          gotoHash(buildHash(paths[0], paths[1]));
        });
        pane.addEventListener("focusin", () => setFocused(pane.dataset.pane));
        pane.addEventListener("pointerdown", () => setFocused(pane.dataset.pane));
      });
      const divider = layout && layout.querySelector(".split-divider");
      if (divider && layout) wireDivider(root, layout, divider);
      if (VS.db && VS.db.kvGet) {
        VS.db.kvGet("splitRatio").then((v) => {
          if (typeof v === "number" && document.querySelector(".split-layout") === layout) {
            ratio = clampRatio(v);
            applyRatio(root);
          }
        }).catch(() => {});
      }
      applyRatio(root);
    },

    leave() {
      if (smallMq && smallMqHandler) smallMq.removeEventListener("change", smallMqHandler);
      smallMq = null; smallMqHandler = null;
      saveScrolls();
      (panes || []).forEach((p) => {
        const v = VS.views[p.spec.view];
        if (v && v.leave) { try { v.leave(); } catch (e) { /* leaving must never break leaving */ } }
      });
      panes = null;
      liveRoots = {};
      dragState = null;
    },

    actions: {
      "split-set-left"(el) { setPaneBase("left", el.value); },
      "split-set-right"(el) { setPaneBase("right", el.value); },
      "split-swap"() {
        if (!panes) return;
        gotoHash(buildHash(panes[1].spec.path, panes[0].spec.path));
      },
      "split-close"() {
        const p = panes && panes.find((x) => x.side === focusedSide);
        location.hash = "#/" + (p ? p.spec.path : "pocket");
      },
    },

    /* App delegation hooks (called from app.js): which pane view owns
       an element, and which pane is focused for keys and nav. */
    paneSideFor(el) {
      if (!el || !el.closest || !panes) return "";
      const pane = el.closest("[data-pane]");
      return pane ? (pane.dataset.pane || "") : "";
    },
    /* Re-render one pane only (the other pane's DOM is never
       touched; this pane's own playing embed is carried over when
       the new markup asks for the same video). The app calls this
       for actions and one-pane navigations inside that pane. */
    renderPane(side) {
      const p = panes && panes.find((x) => x.side === side);
      const v = p && VS.views[p.spec.view];
      const scroller = scrollerOf(side);
      if (!p || !v || !v.render || !scroller) return false;
      const top = scroller.scrollTop;
      const keptEmbed = VS._embedKeep ? VS._embedKeep.take(scroller) : null;
      scroller.innerHTML = String(v.render(p.spec.params));
      if (VS._embedKeep) VS._embedKeep.put(scroller, keptEmbed);
      if (v.mount) v.mount(scroller, p.spec.params);
      liveRoots[side] = scroller;
      scroller.scrollTop = top;
      const section = scroller.closest("[data-pane]");
      if (section && v.title) {
        section.setAttribute("aria-label",
          VS.t(side === "left" ? "First pane" : "Second pane") + ": " + VS.t(v.title(p.spec.params)));
      }
      return true;
    },
    /* The one-pane navigation start() just recorded, consumed once
       by the app's render so the stale side never reroutes a later,
       unrelated render. */
    navSideOnce() {
      const side = pendingNavSide;
      pendingNavSide = "";
      return side;
    },
    /* True while the pair stands down for the large-screen message:
       the app must take its full-render path then, never a pane. */
    standingDown() { return isSmall(); },
    /* Pane-local navigation for a pane view that must move its own
       pane without leaving split view (e.g. VoTube returning to its
       feed after a channel is removed): `path` is a sub-route like
       "votube?list=all". The hash change re-renders that pane only. */
    goBasePath(base, path) {
      if (!panes) return false;
      const idx = panes.findIndex((p) => baseOf(p.spec.view) === base);
      if (idx < 0) return false;
      const paths = panes.map((p) => p.spec.path);
      paths[idx] = path;
      gotoHash(buildHash(paths[0], paths[1]));
      return true;
    },
    renderPaneByBase(base) {
      const p = panes && panes.find((x) => baseOf(x.spec.view) === base);
      return p ? VS.views.split.renderPane(p.side) : false;
    },
    paneViewFor(el) {
      if (!el || !el.closest || !panes) return null;
      const pane = el.closest("[data-pane]");
      if (!pane) return null;
      const p = panes.find((x) => x.side === pane.dataset.pane);
      return p ? (VS.views[p.spec.view] || null) : null;
    },
    focusedPane() {
      return panes ? (panes.find((p) => p.side === focusedSide) || panes[0]) : null;
    },
    focusedView() {
      const p = this.focusedPane();
      return p ? p.spec.view : "";
    },
    keys(e) {
      const p = this.focusedPane();
      const v = p && VS.views[p.spec.view];
      if (v && v.keys) v.keys(e);
    },
  };

  function setFocused(side) {
    if (!side || side === focusedSide) return;
    focusedSide = side;
    if (VS.navOn && VS.app && VS.app.nav) VS.app.nav();
  }

  function wireDivider(root, layout, divider) {
    const move = (clientX) => {
      const rect = layout.getBoundingClientRect();
      if (!rect.width) return;
      const rtl = getComputedStyle(layout).direction === "rtl";
      const frac = (clientX - rect.left) / rect.width;
      ratio = clampRatio(Math.round((rtl ? 1 - frac : frac) * 100));
      applyRatio(root);
    };
    divider.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      divider.setPointerCapture && divider.setPointerCapture(e.pointerId);
      dragState = { root, layout, divider };
      move(e.clientX);
    });
    divider.addEventListener("pointermove", (e) => {
      if (dragState && dragState.divider === divider) move(e.clientX);
    });
    const endDrag = () => {
      if (!dragState) return;
      dragState = null;
      persistRatio();
      /* Pane widths changed: listeners keyed to the window resize
         (the wallet's sentence toggles) re-measure against the pane. */
      window.dispatchEvent(new Event("resize"));
    };
    divider.addEventListener("pointerup", endDrag);
    divider.addEventListener("pointercancel", endDrag);
    divider.addEventListener("keydown", (e) => {
      const rtl = getComputedStyle(layout).direction === "rtl";
      const step = (e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0) * (rtl ? -2 : 2);
      if (e.key === "Home") ratio = MIN_RATIO;
      else if (e.key === "End") ratio = MAX_RATIO;
      else if (step) ratio = clampRatio(ratio + step);
      else return;
      e.preventDefault();
      applyRatio(root);
      persistRatio();
      window.dispatchEvent(new Event("resize"));
    });
  }

  /* Pure helpers for the tests (tools/tests/test_split.js). */
  VS.splitSpec = { parseSpecs, buildHash, pathOf, baseOf, clampRatio, sigOf, ALLOWED, BASES };
})();
