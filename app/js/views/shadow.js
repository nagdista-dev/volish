/* views/shadow.js — the Shadowing room.
   ------------------------------------------------------------------
      #/shadow              saved rooms + paste a YouTube link
      #/shadow/<video id>   one video: facade player, transport

   The room is an Explore satellite like VoTube: no dock stop, no
   counts in the chrome. Nothing plays until the learner taps the
   facade; the player behind it is the official IFrame API player
   (core/shadow-player.js), created only from that tap and swapped
   into the stage in place — a re-render never happens while it
   lives, because the iframe node the API built is not ours to
   move. Transport updates therefore edit their own nodes in place.

   Caption chunks, the three practice modes, tap-a-word and Say-it
   land on this shell next (core/captions.js already computes
   them); saved-room rows already read the stored progress.
   ------------------------------------------------------------------ */
(function () {
  "use strict";
  const { html, icon } = VS;

  const VIDEO_RE = /^[0-9A-Za-z_-]{11}$/;
  const SPEEDS = [0.5, 0.75, 1, 1.25, 1.5];

  const decode = (s) => { try { return decodeURIComponent(String(s || "")); } catch (e) { return String(s || ""); } };
  const storeApi = () => (VS.store && typeof VS.store.shadowVideos === "function" ? VS.store : null);
  const shadowSetting = () => {
    try {
      const s = VS.store && VS.store.settings ? VS.store.settings() : null;
      return s ? s.shadowOnline : undefined;
    } catch (e) { return undefined; }
  };
  /* Thumbnails are a network product: no thumb URL is built unless
     the captions switch is on — the VoTube canThumb rule. */
  const canThumb = () => shadowSetting() === true;
  const thumbUrl = (id) => (canThumb() && VS.votube && typeof VS.votube.thumbUrl === "function"
    ? String(VS.votube.thumbUrl(id) || "") : "");
  const watchUrl = (id) => (VS.votube && typeof VS.votube.watchUrl === "function"
    ? String(VS.votube.watchUrl(id) || "") : "https://www.youtube.com/watch?v=" + encodeURIComponent(id));

  function rooms() {
    const api = storeApi();
    const list = api ? api.shadowVideos() : [];
    return (Array.isArray(list) ? list.slice() : [])
      .sort((a, b) => ((b && b.updatedAt) || 0) - ((a && a.updatedAt) || 0));
  }
  function roomById(id) {
    const api = storeApi();
    return api && typeof api.shadowVideo === "function" ? api.shadowVideo(id) : null;
  }
  function chunkCount(rec) {
    try {
      if (!rec || !VS.captions) return 0;
      return VS.captions.chunkSegments(VS.captions.dedupeRolling(rec.segments || [])).length;
    } catch (e) { return 0; }
  }
  function absDate(ms) {
    return ms ? VS.fmtDate(ms, { day: "numeric", month: "short", year: "numeric" }) : "";
  }

  /* ── Module state ─────────────────────────────────────────────── */
  let currentId = "";
  let handle = null;          // VS.shadowPlayer handle while the iframe lives
  let playerReady = false;
  let playerError = "";       // "" | "unplayable" | "api"
  let playing = false;
  let rate = 1;
  let addError = "";
  let addInput = "";
  let focusInputAfter = false;

  function destroyHandle() {
    if (handle) { try { handle.destroy(); } catch (e) { /* already gone */ } }
    handle = null;
    playerReady = false;
    playing = false;
  }

  function rerender() {
    if (VS.app && typeof VS.app.render === "function") VS.app.render();
  }

  /* The transport button swaps its own label in place: a re-render
     would wipe the stage the player iframe lives in. */
  function syncToggle() {
    const btn = document.querySelector("[data-shadow-toggle]");
    if (!btn) return;
    btn.disabled = !handle;
    btn.innerHTML = String(playing
      ? html`${icon("pause", "icon-sm")}<span>Pause</span>`
      : html`${icon("play", "icon-sm")}<span>Play</span>`);
  }

  function syncSpeeds(root) {
    (root || document).querySelectorAll("[data-shadow-rate]").forEach((b) => {
      b.setAttribute("aria-pressed", String(Number(b.getAttribute("data-rate")) === rate));
    });
  }

  /* ── Shared fragments ─────────────────────────────────────────── */
  function facadeMarkup(rec) {
    const url = thumbUrl(currentId);
    const title = (rec && rec.title) || "";
    return html`
      <button type="button" class="shadow-player" data-action="shadow-play">
        ${url ? html`<img class="shadow-player-img" src="${url}" alt="" width="480" height="360">`
               : html`<span class="shadow-player-placeholder" aria-hidden="true">${icon("screen")}</span>`}
        <span class="shadow-play-tile" aria-hidden="true">${icon("play")}</span>
        <span class="sr-only">${VS.msg("Play: {title}", { title: title || "video" })}</span>
      </button>`;
  }

  function playerOffMarkup() {
    const msg = playerError === "unplayable"
      ? "This video can't play inside the Shadowing room."
      : "The player didn't load. Check your connection, then try again.";
    return html`
      <div class="shadow-player-off">
        <p>${msg}</p>
        <a class="btn btn-primary" href="${watchUrl(currentId)}" target="_blank" rel="noopener">${icon("external", "icon-sm")}<span>Watch on YouTube</span></a>
      </div>`;
  }

  /* The stage holds three shapes: the facade (nothing loaded), the
     host the API fills after a tap, or the way-out panel. While a
     handle lives the host must never be re-rendered empty. */
  function stageMarkup(rec) {
    if (playerError) return playerOffMarkup();
    if (handle) return html`<div class="shadow-player-host" data-shadow-host></div>`;
    return facadeMarkup(rec);
  }

  function transportMarkup() {
    return html`
      <div class="shadow-transport">
        <button class="btn btn-primary" type="button" data-action="shadow-toggle" data-shadow-toggle aria-label="${playing ? VS.t("Pause") : VS.t("Play")}" ${handle ? "" : VS.raw("disabled")}>
          ${playing ? html`${icon("pause", "icon-sm")}<span>Pause</span>` : html`${icon("play", "icon-sm")}<span>Play</span>`}
        </button>
        <div class="shadow-speeds" role="group" aria-label="${VS.t("Speed")}">
          ${SPEEDS.map((s) => html`<button class="chip" type="button" data-action="shadow-rate" data-rate="${s}" aria-pressed="${s === rate}">${s}×</button>`)}
        </div>
      </div>`;
  }

  function startPlayer() {
    const stage = document.querySelector("[data-shadow-stage]");
    if (!stage || handle) return;
    stage.innerHTML = String(html`<div class="shadow-player-host" data-shadow-host></div>`);
    const host = stage.querySelector("[data-shadow-host]");
    handle = VS.shadowPlayer.create(host, currentId, {
      onReady() {
        playerReady = true;
        if (handle) { handle.setRate(rate); handle.play(); }
        const frame = host && host.querySelector("iframe");
        if (frame) frame.focus({ preventScroll: true });
        syncToggle();
      },
      onState(state) {
        playing = state === 1;
        syncToggle();
      },
      onError(code) {
        playerError = (code === 101 || code === 150 || code === 100) ? "unplayable" : "api";
        destroyHandle();
        rerender();
      },
    });
    syncToggle();
  }

  /* ── The shelf: saved rooms + paste a link ────────────────────── */
  function statusLine(list) {
    if (!list.length) return "";
    const text = typeof VS.uiCount === "function"
      ? VS.uiCount(list.length, "saved room")
      : list.length + " saved rooms";
    return html`<p class="shadow-status" role="status">${text}</p>`;
  }

  function roomRow(rec) {
    const total = chunkCount(rec);
    const idx = rec.progress && Number.isFinite(Number(rec.progress.chunk)) ? Math.floor(Number(rec.progress.chunk)) : 0;
    const date = absDate(rec.updatedAt);
    const meta = total > 0
      ? VS.msg("Chunk {n} of {total}", { n: Math.min(idx + 1, total), total }) + (date ? " · " + date : "")
      : date;
    const url = thumbUrl(rec.id);
    const title = rec.title || VS.t("Untitled video");
    return html`
      <article class="shadow-room">
        <a class="shadow-room-link" href="#/shadow/${encodeURIComponent(rec.id)}">
          <span class="shadow-room-thumb" aria-hidden="true">
            ${url ? html`<img src="${url}" alt="" width="480" height="360" loading="lazy">` : html`<span class="shadow-room-ph">${icon("screen")}</span>`}
          </span>
          <span class="shadow-room-body">
            <span class="shadow-room-title" lang="en"><bdi dir="auto">${title}</bdi></span>
            ${meta ? html`<span class="shadow-room-meta">${meta}</span>` : ""}
          </span>
        </a>
        <button class="icon-btn" type="button" data-action="shadow-remove" data-id="${rec.id}"
          aria-label="${VS.msg("Remove “{title}”", { title })}">${icon("x")}</button>
      </article>`;
  }

  VS.views.shadow = {
    title: () => "Shadowing room",

    start() {
      destroyHandle();
      playerError = "";
      addError = "";
      addInput = "";
      focusInputAfter = false;
    },

    render() {
      const list = rooms();
      return html`
        <div class="page shadow-page view-enter">
          <h1>Shadowing room</h1>
          ${statusLine(list)}
          <form data-form="shadow-add" class="shadow-add" novalidate>
            <label class="form-field shadow-add-field"><span>Paste a YouTube link</span>
              <input type="url" dir="ltr" data-shadow-input maxlength="500" value="${addInput}"
                inputmode="url" autocomplete="off" spellcheck="false"
                ${addError ? VS.raw('aria-invalid="true" aria-describedby="shadowAddError"') : ""}></label>
            <button class="btn btn-primary" type="submit">Open room</button>
          </form>
          ${addError ? html`<p class="form-error" id="shadowAddError" role="alert">${addError}</p>` : ""}
          ${list.length ? html`<div class="shadow-rooms">${list.map(roomRow)}</div>`
            : html`<div class="empty"><h2>No saved rooms yet</h2><p>Rooms you practise in stay here on this device.</p></div>`}
        </div>`;
    },

    mount(root) {
      if (!root || root.dataset.shadowBound) return;
      root.dataset.shadowBound = "true";
      root.addEventListener("submit", (e) => {
        if (!e.target.matches("[data-form='shadow-add']")) return;
        e.preventDefault();
        const input = root.querySelector("[data-shadow-input]");
        const value = input ? input.value : "";
        addInput = value;
        const parsed = VS.votube && typeof VS.votube.parseInput === "function"
          ? VS.votube.parseInput(value) : null;
        if (parsed && parsed.kind === "video") {
          addError = "";
          location.hash = "#/shadow/" + encodeURIComponent(parsed.id);
          return;
        }
        addError = "Paste a YouTube video link — a watch, shorts, or youtu.be link.";
        focusInputAfter = true;
        rerender();
      });
      root.addEventListener("input", (e) => {
        if (!e.target.matches("[data-shadow-input]")) return;
        addInput = e.target.value;
        if (!addError) return;
        addError = "";
        const err = root.querySelector("#shadowAddError");
        if (err) err.remove();
        e.target.removeAttribute("aria-invalid");
        e.target.removeAttribute("aria-describedby");
      });
      if (focusInputAfter) {
        focusInputAfter = false;
        const input = root.querySelector("[data-shadow-input]");
        if (input) input.focus();
      }
    },

    leave() {
      destroyHandle();
    },

    actions: {
      async "shadow-remove"(el) {
        const api = storeApi();
        const rec = el && el.dataset.id ? roomById(el.dataset.id) : null;
        if (!api || !rec) return;
        const title = rec.title || VS.t("Untitled video");
        const yes = await VS.confirm({
          title: VS.msg("Remove “{title}”?", { title }),
          body: "Its captions and progress on this device go with it. The video stays on YouTube.",
          confirmLabel: "Remove",
          tone: "remove",
        });
        if (!yes) return;
        api.shadowRemove(rec.id);
        if (VS.toast) VS.toast(VS.msg("Removed “{title}”.", { title }));
        rerender();
      },
    },
  };

  /* ── One room ─────────────────────────────────────────────────── */
  VS.views.shadowRoom = {
    title: () => "Shadowing room",
    contentTitle: (p) => {
      const rec = p && p.id ? roomById(decode(p.id)) : null;
      return (rec && rec.title) || "";
    },

    start(p) {
      destroyHandle();
      currentId = decode((p && p.id) || "");
      playerError = "";
      const rec = roomById(currentId);
      const savedRate = rec && rec.progress ? Number(rec.progress.rate) : NaN;
      rate = SPEEDS.includes(savedRate) ? savedRate : 1;
    },

    render(p) {
      const id = currentId || decode((p && p.id) || "");
      if (!VIDEO_RE.test(id)) {
        return html`
          <div class="page shadow-page view-enter">
            <div class="empty system-state">
              <h1>Video not found</h1>
              <p>This link doesn't name a YouTube video.</p>
              <p>Your words are safe on this device — nothing was lost.</p>
              <div class="empty-actions">
                <a class="btn btn-primary" href="#/shadow">Back to Shadowing room</a>
                <a class="btn btn-quiet" href="#/library">Go to your library</a>
              </div>
            </div>
          </div>`;
      }
      currentId = id;
      const rec = roomById(id);
      const total = rec ? chunkCount(rec) : 0;
      const idx = rec && rec.progress && Number.isFinite(Number(rec.progress.chunk))
        ? Math.floor(Number(rec.progress.chunk)) : 0;
      const status = rec && total > 0
        ? VS.msg("Chunk {n} of {total}", { n: Math.min(idx + 1, total), total })
        : "";
      return html`
        <div class="page shadow-page view-enter">
          <a class="shadow-back" href="#/shadow">${icon("arrow-left", "icon-sm")}<span>Back to Shadowing room</span></a>
          ${rec && rec.title
            ? html`<h1 class="shadow-title" lang="en"><bdi dir="auto">${rec.title}</bdi></h1>`
            : html`<h1 class="shadow-title">Shadowing room</h1>`}
          ${status ? html`<p class="shadow-status" role="status">${status}</p>` : ""}
          <div class="shadow-stage" data-shadow-stage>${stageMarkup(rec)}</div>
          ${transportMarkup()}
        </div>`;
    },

    mount(root) {
      syncSpeeds(root);
      syncToggle();
    },

    leave() {
      destroyHandle();
    },

    actions: {
      "shadow-play"() { startPlayer(); },
      "shadow-toggle"() {
        if (!handle) return;
        if (playing) handle.pause();
        else handle.play();
      },
      "shadow-rate"(el) {
        const next = Number(el && el.dataset.rate);
        if (!SPEEDS.includes(next)) return;
        rate = next;
        if (handle) handle.setRate(rate);
        syncSpeeds(el.closest(".shadow-page") || document);
      },
    },
  };
})();
