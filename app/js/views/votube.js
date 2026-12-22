/* views/votube.js — VoTube: a local, distraction-free YouTube surface.
   ------------------------------------------------------------------
   Three screens share this file:

     #/votube                  the feed: your channels as a strip, then
                               every new video newest first, then watched
     #/votube/channels         every channel: search, state, lists, remove
     #/votube/channel/<UC id>  one channel: its head, then every saved
                               video in a grid (All / New / Watched / Shorts)
     #/votube/watch/<video id> one video behind a play facade, the channel
                               row and description under it, Up next beside

   VoTube is an Explore satellite: no tab, no counts in the chrome, no
   highlight yellow, no hero stage. It renders from the on-device cache
   first; the network (VS.votube) is touched only when the learner has
   turned it on (VS.votube.enabled()), and an undecided learner is asked
   in place — in the feed, on the channel, on the watch page, or inside
   the sheet that needs the network. Nothing plays until a tap on the
   watch facade presses play. Watched is quiet ink text plus a muted
   thumbnail, never a badge.

   Videos and channel titles are remote strings: every one sits in a
   <bdi dir="auto"> so an RTL title cannot scramble the line around it.
   ------------------------------------------------------------------ */
(function () {
  "use strict";
  const { html, icon } = VS;

  const plural = (n, one, many) =>
    typeof VS.plural === "function" ? VS.plural(n, one, many) : n + " " + (n === 1 ? one : many || one + "s");
  const escSel = (s) => (window.CSS && CSS.escape ? CSS.escape(String(s)) : String(s).replace(/"/g, ""));
  const decode = (s) => { try { return decodeURIComponent(String(s || "")); } catch (e) { return String(s || ""); } };

  /* ── Feature-detected APIs ──────────────────────────────────────
     Core and store land beside this file; until every function is
     there, each call fails soft to the cache and the empty states.

     Invariant: channels are the learner's content in IndexedDB. Only
     removeChannelWithUndo (explicit confirm + Undo) ever deletes one;
     fetch failures, pending states, list edits and search never
     remove or rewrite the stored list beyond resolve-migration. */
  const vtApi = () => (VS.votube && typeof VS.votube === "object" ? VS.votube : null);
  function vtCall(name, ...args) {
    const api = vtApi();
    if (!api || typeof api[name] !== "function") return undefined;
    try { return api[name](...args); } catch (e) { return undefined; }
  }
  function storeCall(name, ...args) {
    if (!VS.store || typeof VS.store[name] !== "function") return undefined;
    try { return VS.store[name](...args); } catch (e) { return undefined; }
  }
  function votubeSetting() {
    try {
      const s = VS.store && VS.store.settings ? VS.store.settings() : null;
      return s ? s.votubeOnline : undefined;
    } catch (e) { return undefined; }
  }
  function enabled() {
    const api = vtApi();
    if (api && typeof api.enabled === "function") {
      try { return !!api.enabled(); } catch (e) { /* fall through to the setting */ }
    }
    return votubeSetting() === true;
  }
  function undecided() {
    const api = vtApi();
    if (api && typeof api.undecided === "function") {
      try { return !!api.undecided(); } catch (e) { /* fall through */ }
    }
    return votubeSetting() === "ask";
  }
  /* Thumbnails are a network product too: no thumb URL is even built
     unless VoTube is on, so Off and undecided render placeholders. */
  const canThumb = () => enabled();

  /* ── Module state ─────────────────────────────────────────────── */
  let navToken = 0;              // bumped on leave/start: late fetches stop touching the DOM
  // (checking/failed channel sets live with the checker, below.)
  let fetching = false;
  let feedList = "all";
  let lastView = "";
  let feedScroll = 0, restoreFeed = false, feedAutoTried = false;
  let channelScroll = 0, channelScrollId = "", restoreChannel = false, channelAutoTried = false;
  let currentChannelId = "", currentVideoId = "";
  let playerState = "idle";      // idle | unplayable | playing
  let focusPlayerAfter = false;  // the press that swaps the facade for the embed
  let playableCheckedFor = "";
  let chipScrollHandlers = [];    // [element, handler] pairs for the scroll fades
  const FEED_STEP = 12;           // videos per "Show more" on the feed
  let feedNewLimit = FEED_STEP, feedSeenLimit = FEED_STEP / 2;
  let focusVideoAfter = "";       // the first card a "Show more" revealed
  let channelFilter = "all";      // all | new | watched | shorts on one channel
  let askPending = null;         // the network action waiting on an Allow
  const askDismissed = {};       // context → panel put away for this visit ("Not now")
  const dialogInvokers = {};     // dialog id → the control that opened it
  const dialogInvokerDesc = {};  // dialog id → {action, id} of that control, for finding its twin after a re-render
  const suppressReturn = new Set();

  /* ── Dates ────────────────────────────────────────────────────── */
  function parseMs(v) {
    if (v == null || v === "") return 0;
    if (typeof v === "number" && isFinite(v)) return v;
    const t = v instanceof Date ? v.getTime() : Date.parse(String(v));
    return isNaN(t) ? 0 : t;
  }
  function absDate(v) {
    const ms = parseMs(v);
    if (!ms) return "";
    return VS.fmtDate(ms, { day: "numeric", month: "short", year: "numeric" });
  }
  /* Relative past: English keeps its exact short forms ("5 min ago");
     Arabic goes through the shared VS.fmtRelative (Intl, latn digits). */
  function relDate(v) {
    const ms = parseMs(v);
    if (!ms) return "";
    const diff = Date.now() - ms;
    if (VS.isAr()) {
      if (diff < 60000) return VS.t("just now");
      const mins = Math.floor(diff / 60000);
      if (mins < 60) return VS.fmtRelative(-mins, "minute");
      const hours = Math.floor(mins / 60);
      if (hours < 24) return VS.fmtRelative(-hours, "hour");
      const days = Math.floor(hours / 24);
      if (days < 7) return VS.fmtRelative(-days, "day");
      if (days < 30) return VS.fmtRelative(-Math.floor(days / 7), "week");
      const months = Math.floor(days / 30);
      if (months < 12) return VS.fmtRelative(-months, "month");
      return absDate(ms);
    }
    if (diff < 60000) return "just now";
    const mins = Math.floor(diff / 60000);
    if (mins < 60) return mins + " min ago";
    const hours = Math.floor(mins / 60);
    if (hours < 24) return plural(hours, "hour") + " ago";
    const days = Math.floor(hours / 24);
    if (days < 7) return plural(days, "day") + " ago";
    if (days < 30) return plural(Math.floor(days / 7), "week") + " ago";
    const months = Math.floor(days / 30);
    if (months < 12) return plural(months, "month") + " ago";
    return absDate(ms);
  }
  function formatChecked(ms) {
    if (!ms) return "";
    return VS.fmtDateTime(ms, {
      day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
    });
  }
  /* The same time at a glance: today is just the clock, an older day
     is the date. The full stamp stays in the title/description. */
  function formatCheckedShort(ms) {
    if (!ms) return "";
    const d = new Date(ms);
    if (d.toDateString() === new Date().toDateString()) {
      return VS.fmtTime(d);
    }
    return VS.fmtDate(d, { day: "numeric", month: "short" });
  }
  /* Dense rows (channels, status) take a short form: "19h ago". */
  function relDateShort(v) {
    const ms = parseMs(v);
    if (!ms) return "";
    const diff = Date.now() - ms;
    if (VS.isAr()) return relDate(v) === VS.t("just now") ? VS.t("now") : relDate(v);
    if (diff < 60000) return "now";
    const mins = Math.floor(diff / 60000);
    if (mins < 60) return mins + "m ago";
    const hours = Math.floor(mins / 60);
    if (hours < 24) return hours + "h ago";
    const days = Math.floor(hours / 24);
    if (days < 7) return days + "d ago";
    if (days < 30) return Math.floor(days / 7) + "w ago";
    const months = Math.floor(days / 30);
    if (months < 12) return months + "mo ago";
    return Math.floor(days / 365) + "y ago";
  }
  function fetchedAtOf(ch) {
    const fromStore = parseMs(storeCall("votubeFetchedAt", ch.id));
    if (fromStore) return fromStore;
    const raw = ch.raw || {};
    return parseMs(raw.fetchedAt != null ? raw.fetchedAt : raw.lastChecked != null ? raw.lastChecked : raw.lastFetchedAt);
  }

  /* ── Cached data, normalised defensively ──────────────────────── */
  function normListIds(raw) {
    const src = raw && (raw.listIds || raw.lists || raw.list_ids);
    if (!Array.isArray(src)) return [];
    return src.map((x) => String(typeof x === "string" ? x : (x && (x.id || x._id)) || x))
      .filter((x) => x && x !== "[object Object]");
  }
  function rawLists() {
    const v = storeCall("votubeLists");
    return Array.isArray(v) ? v : [];
  }
  /* Every VoTube entry point runs the one-time default migration, so a
     state saved before Podcasts or the starter channels existed gains
     them once. A learner who then deletes one keeps it deleted. */
  function seedDefaults() {
    try {
      if (VS.store && typeof VS.store.votubeSeedLists === "function") VS.store.votubeSeedLists();
      if (VS.store && typeof VS.store.votubeSeedChannels === "function") VS.store.votubeSeedChannels();
    } catch (e) { /* a store hint must never block the screen */ }
  }
  function lists() {
    return rawLists()
      .map((l) => ({
        id: String((l && (l.id || l._id || l.listId)) || ""),
        name: String((l && (l.name || l.title)) || "List"),
        raw: l || {},
      }))
      .filter((l) => l.id);
  }
  /* Built-in starter shelves (core/store-votube.js SEED_LISTS): their
     default names translate for display only — a renamed shelf (name no
     longer the default) or any learner list shows verbatim, and stored
     data is never renamed. Heuristic: seed id + exact default name both
     required (the store keeps no default flag). */
  const SEED_LIST_NAMES = { podcasts: "Podcasts", arab: "Arab", english: "English" };
  function listDisplayName(l) {
    const def = l && SEED_LIST_NAMES[l.id];
    return def && l.name === def ? VS.t(def) : (l ? l.name : "");
  }
  function listName(id) {
    const l = lists().find((x) => x.id === String(id));
    return l ? listDisplayName(l) : "";
  }
  function channels() {
    const raw = storeCall("votubeChannels");
    const list = Array.isArray(raw) ? raw : [];
    // A list may carry its channels instead of the channel carrying lists.
    const inverse = {};
    rawLists().forEach((l) => {
      const lid = String((l && (l.id || l._id)) || "");
      const members = l && (l.channelIds || l.channels);
      if (!lid || !Array.isArray(members)) return;
      members.forEach((m) => {
        const cid = String(typeof m === "string" ? m : (m && (m.id || m._id)) || "");
        if (cid) (inverse[cid] = inverse[cid] || []).push(lid);
      });
    });
    return list.map((c) => {
      const id = String((c && (c.id || c.channelId || c._id)) || "");
      const listIds = Array.from(new Set(normListIds(c).concat(inverse[id] || [])));
      return {
        id,
        title: String((c && (c.title || c.name)) || ""),
        handle: String((c && c.handle) || ""),
        avatar: String((c && c.avatar) || ""),
        listIds,
        raw: c || {},
      };
    }).filter((c) => c.id);
  }
  function channelById(id) {
    const sid = String(id || "");
    const found = channels().find((c) => c.id === sid);
    if (found) return found;
    const one = storeCall("votubeChannel", sid);
    if (!one) return null;
    const cid = String(one.id || one.channelId || one._id || sid);
    return {
      id: cid,
      title: String(one.title || one.name || ""),
      handle: String(one.handle || ""),
      avatar: String(one.avatar || ""),
      listIds: normListIds(one),
      raw: one,
    };
  }
  function normVideo(raw) {
    return {
      id: String((raw && (raw.id || raw.videoId)) || ""),
      title: String((raw && (raw.title || raw.name)) || "Untitled video"),
      description: String((raw && raw.description) || "").slice(0, 2000),
      published: raw ? (raw.published != null ? raw.published : raw.publishedAt != null ? raw.publishedAt : raw.date) : null,
      short: !!(raw && (raw.short || raw.isShort || raw.kind === "short")),
      // Only when a provider actually supplied one (RSS never does):
      // anything else is absent, and the card shows no badge at all.
      duration: (() => { const d = raw ? Number(raw.duration) : NaN; return Number.isFinite(d) && d > 0 ? Math.floor(d) : undefined; })(),
      watched: !!(raw && raw.watched),
    };
  }
  const byPublishedDesc = (a, b) => parseMs(b.published) - parseMs(a.published);
  function videosOf(channelId) {
    const v = storeCall("votubeVideos", channelId);
    const arr = Array.isArray(v) ? v : (v && Array.isArray(v.videos) ? v.videos : []);
    return arr.map(normVideo).filter((x) => x.id).sort(byPublishedDesc);
  }
  function watchedOf(video) {
    if (VS.store && typeof VS.store.votubeIsWatched === "function") {
      try { return !!VS.store.votubeIsWatched(video.id); } catch (e) { return !!video.watched; }
    }
    return !!video.watched;
  }
  function visibleChannels() {
    const all = channels();
    if (feedList !== "all" && !lists().some((l) => l.id === feedList)) feedList = "all";
    return feedList === "all" ? all : all.filter((c) => c.listIds.includes(feedList));
  }
  function channelsInList(listId) {
    return channels().filter((c) => c.listIds.includes(listId)).length;
  }
  function latestFetched(list) {
    return list.reduce((max, ch) => Math.max(max, fetchedAtOf(ch)), 0);
  }
  function neverChecked(list) {
    return list.filter((ch) => !fetchedAtOf(ch)).length;
  }
  function findVideo(videoId) {
    const vid = String(videoId || "");
    for (const ch of channels()) {
      const hit = videosOf(ch.id).find((v) => v.id === vid);
      if (hit) return { channel: ch, video: hit };
    }
    return null;
  }
  const leadOf = (vids) => vids.find((v) => !watchedOf(v)) || vids[0] || null;
  /* How long a successful check stays "current" for the automatic
     pass. A screen checks the channels older than this, so a channel
     with saved videos still gets its newest uploads without the
     learner pressing refresh on every visit; manual Check always
     refreshes everything in view. One hour is well inside the
     worker's 15-minute feed cache and the free daily quota. */
  const STALE_CHECK_MS = 60 * 60 * 1000;
  function needsCheck(ch) {
    if (onRetryHold(ch.id)) return false;
    const at = fetchedAtOf(ch);
    return !at || Date.now() - at > STALE_CHECK_MS;
  }

  const feedHref = () => "#/votube" + (feedList !== "all" ? "?list=" + encodeURIComponent(feedList) : "");
  const channelHref = (id) => "#/votube/channel/" + encodeURIComponent(id);
  const watchAddress = (id) => "#/votube/watch/" + encodeURIComponent(id);
  /* A pending handle URL (p@handle) stops naming a record the moment
     the background check migrates it to its UC id. Old links, history
     entries and a page opened during that check still arrive as p@…:
     find the resolved channel by the handle it kept and use its real
     id, so the channel never turns into "not found" after resolving. */
  function channelIdForView(id) {
    const raw = String(id || "");
    if (!raw || channelById(raw)) return raw;
    const pending = /^p@(.+)$/.exec(raw);
    if (!pending) return raw;
    const handle = pending[1].toLowerCase();
    const hit = channels().find((c) => c.handle && c.handle.toLowerCase() === handle);
    return hit ? hit.id : raw;
  }
  function externalWatchUrl(videoId) {
    const u = vtCall("watchUrl", videoId);
    return u ? String(u) : "https://www.youtube.com/watch?v=" + encodeURIComponent(videoId);
  }
  function initialsOf(title, handle) {
    const s = String(title || handle || "?").trim();
    return (s.charAt(0) || "?").toUpperCase();
  }
  /* A pending record saved from a paste has no title yet: its display
     name is the handle or name inside its id. Resolved records carry
     the title the feed gave them. */
  function displayTitle(ch) {
    if (!ch) return "Channel";
    if (ch.title) return ch.title;
    const id = String(ch.id || "");
    if (id.startsWith("p@")) return "@" + id.slice(2);
    if (id.startsWith("p~")) return id.slice(2);
    return "Channel";
  }
  function channelInitial(ch) {
    const fromHandle = ch && String(ch.id || "").startsWith("p@") ? (ch.handle || String(ch.id).slice(2)) : "";
    return initialsOf(fromHandle || displayTitle(ch), ch && ch.handle);
  }
  /* The channel picture when the store has one, over the initial
     beneath it: the avatar layer is absolutely positioned, so a
     broken image is simply removed by wireAvatars and the initial
     that was always there shows through. */
  function channelTile(channel, sizeClass) {
    const initial = channelInitial(channel);
    // The avatar layer follows the thumbnail gate: rendering a stored
    // URL is still a network fetch, so Off/undecided show the initial.
    const avatar = canThumb() && channel && typeof channel.avatar === "string" && channel.avatar ? channel.avatar : "";
    return html`<span class="votube-tile ${sizeClass || ""}" aria-hidden="true"><span class="votube-tile-initial">${initial}</span>${avatar ? html`<img class="votube-avatar" src="${avatar}" alt="" loading="lazy" data-initial="${initial}" data-avatar-id="${channel.id || ""}">` : ""}</span>`;
  }
  /* A stored picture URL can go stale (the channel replaced its
     picture, or the host rotated the URL) without the record
     knowing: the image simply fails, and without this the dead URL
     would be tried on every render forever. An error drops the URL
     and asks for the current one once, so the next render shows the
     new picture; when even that fails the initial stands, not an
     endless retry. Offline is not a broken URL: keep the picture
     and let the next render try it again. */
  function wireAvatars(root) {
    if (!root || typeof root.querySelectorAll !== "function") return;
    const failed = (img) => {
      const id = img.getAttribute("data-avatar-id") || "";
      const src = img.getAttribute("src") || "";
      img.remove();
      if (!navigator.onLine) return;
      if (id && src) repairAvatar(id, src);
    };
    root.querySelectorAll("img.votube-avatar").forEach((img) => {
      if (img.complete && img.naturalWidth === 0) failed(img);
      else img.addEventListener("error", () => failed(img), { once: true });
    });
  }
  function handleText(handle) {
    const h = String(handle || "").replace(/^@+/, "");
    return h ? "@" + h : "";
  }
  /* The @handle sub-line under a channel's name (channel head, channels
     rows) — omitted when the title shown already IS that handle (a
     pending record's fallback title), so the handle never prints twice. */
  function handleLine(ch, shownTitle) {
    const h = handleText(ch && ch.handle);
    if (!h || shownTitle === h) return "";
    return html`<span class="votube-handle">${h}</span>`;
  }

  /* ── Shared fragments ─────────────────────────────────────────── */
  function askPanel(context, opts) {
    const variant = opts && opts.variant === "check";
    const card = !!(opts && opts.card);
    const text = card
      ? "It asks a public reader for each channel's newest videos. Only the channels you add are sent."
      : variant
        ? "VoTube asks a public reader for this channel's newest videos. Only this channel is sent."
        : "VoTube asks a public reader for your channels' newest videos. Only the channels you add are sent.";
    return html`
      <div class="votube-ask${context === "feed" && !card ? " votube-ask-feed" : ""}${card ? " votube-ask-card" : ""}">
        ${card
          ? html`<div class="votube-ask-copy">
              <h2 class="votube-ask-title">Let VoTube check your channels.</h2>
              <p class="votube-ask-text">${VS.t(text)}</p>
            </div>`
          : html`<p class="votube-ask-text">${VS.t(text)}</p>`}
        <div class="votube-ask-actions">
          <button class="btn btn-primary" type="button" data-action="votube-ask-allow" data-context="${context}">${VS.t(variant || card ? "Allow and check" : "Allow")}</button>
          <button class="btn btn-quiet" type="button" data-action="votube-ask-no" data-context="${context}">Not now</button>
        </div>
      </div>`;
  }
  const showAsk = (context) => undecided() && !askDismissed[context];

  function thumbImg(video, inSpan) {
    if (canThumb()) {
      const url = vtCall("thumbUrl", video.id);
      if (url) {
        return html`<img class="votube-thumb-img" src="${String(url)}" alt="" width="480" height="360" loading="lazy">`;
      }
    }
    return inSpan
      ? html`<span class="votube-thumb-placeholder" aria-hidden="true">${icon("screen")}</span>`
      : html`<div class="votube-thumb-placeholder" aria-hidden="true">${icon("screen")}</div>`;
  }
  function metaLine(video) {
    const abs = absDate(video.published);
    const watched = watchedOf(video);
    return html`
      <p class="votube-meta">
        ${watched ? "" : html`<span class="votube-new-dot" aria-hidden="true"></span>`}
        <span class="votube-meta-item" ${abs ? VS.raw('title="' + VS.escape(abs) + '"') : ""}>${relDate(video.published)}</span>
        ${video.short ? html`<span class="votube-short-chip">Short</span>` : ""}
        ${watched ? html`<span class="votube-watched">${icon("check", "icon-sm")}Watched</span>` : ""}
      </p>`;
  }
  /* m:ss under an hour, h:mm:ss above; anything unusable is "". */
  function formatDuration(seconds) {
    const n = Number(seconds);
    if (!Number.isFinite(n) || n <= 0) return "";
    const total = Math.floor(n);
    const s = total % 60;
    const m = Math.floor(total / 60) % 60;
    const h = Math.floor(total / 3600);
    const ss = String(s).padStart(2, "0");
    if (h > 0) return h + ":" + String(m).padStart(2, "0") + ":" + ss;
    return m + ":" + ss;
  }
  /* One video as a page item, not a box: the thumbnail carries the
     frame, the words sit on the paper under it. On the feed the card
     names its channel (tile + name), as a video site does; on the
     channel's own page it does not need to. The title link stretches
     over the whole card, so the card is one tap target. */
  function videoCard(video, opts) {
    const ch = (opts && opts.channel) || null;
    const watched = watchedOf(video);
    const dur = formatDuration(video.duration);
    return html`
      <article class="votube-card${watched ? " is-watched" : ""}" data-video="${video.id}">
        <div class="votube-thumb">${thumbImg(video, false)}<span class="votube-play-hint" aria-hidden="true">${icon("play", "icon-sm")}</span>${dur ? html`<span class="votube-duration" aria-hidden="true">${dur}</span>` : ""}</div>
        <div class="votube-card-body">
          ${ch ? channelTile(ch, "votube-tile-sm") : ""}
          <div class="votube-card-text">
            <h3 class="votube-card-title"><a class="votube-card-link" href="${watchAddress(video.id)}"><bdi dir="auto">${video.title}</bdi></a></h3>
            ${ch ? html`<p class="votube-card-channel"><bdi dir="auto">${displayTitle(ch)}</bdi></p>` : ""}
            ${metaLine(video)}
          </div>
        </div>
      </article>`;
  }
  function miniCard(video, channel) {
    const watched = watchedOf(video);
    const dur = formatDuration(video.duration);
    return html`
      <a class="votube-mini${watched ? " is-watched" : ""}" href="${watchAddress(video.id)}">
        <span class="votube-mini-thumb">${thumbImg(video, true)}${dur ? html`<span class="votube-duration" aria-hidden="true">${dur}</span>` : ""}</span>
        <span class="votube-mini-body">
          <span class="votube-mini-title"><bdi dir="auto">${video.title}</bdi></span>
          ${channel ? html`<span class="votube-mini-channel"><bdi dir="auto">${displayTitle(channel)}</bdi></span>` : ""}
          <span class="votube-mini-meta">${watched ? "" : html`<span class="votube-new-dot" aria-hidden="true"></span>`}<span>${relDate(video.published)}</span>${video.short ? html`<span class="votube-short-chip">Short</span>` : ""}${watched ? html`<span class="votube-watched">${icon("check", "icon-sm")}Watched</span>` : ""}</span>
        </span>
      </a>`;
  }
  function statusLine(list, extraLists, isFeed) {
    if (fetching) return html`<p class="votube-status" role="status">Checking…</p>`;
    const bits = [];
    const latest = latestFetched(list);
    const never = neverChecked(list);
    const offline = isFeed && typeof navigator !== "undefined" && navigator.onLine === false;
    // "Latest check", not "last checked": one channel's fresh check must
    // not make the others look fresh too. The channels page names each
    // channel's own check time.
    if (latest) bits.push(html`<span title="${formatChecked(latest)}">Latest check ${formatCheckedShort(latest)}</span>`);
    if (never && latest) bits.push(html`<span>${VS.msg("{channels} not checked yet", { channels: VS.uiCount(never, "channel") })}</span>`);
    if (offline && latest) bits.push(html`<span>Offline. Showing saved videos.</span>`);
    const failedN = isFeed ? list.filter((c) => failedChannels.has(c.id)).length : 0;
    if (failedN) bits.push(html`<span class="votube-status-lists">${VS.msg("Couldn't check {channels}", { channels: VS.uiCount(failedN, "channel") })}</span>`);
    if (extraLists && extraLists.length) {
      bits.push(html`<span class="votube-status-lists">In: ${extraLists.map((n, i) => html`${i ? ", " : ""}<bdi dir="auto">${n}</bdi>`)}</span>`);
    }
    if (!bits.length) {
      if (!enabled() && undecided()) bits.push(html`<span>Not checked yet.</span>`);
      else if (!enabled()) bits.push(html`<span>VoTube is off. Showing saved videos.</span>`);
      else if (offline) bits.push(html`<span>Offline. Showing saved videos.</span>`);
      else bits.push(html`<span>Not checked yet.</span>`);
    }
    return html`<p class="votube-status" role="status">${bits.map((b, i) => html`${i ? " · " : ""}${b}`)}</p>`;
  }
  /* The edge fade of a scrolling row (.chip-row.is-overflow / .is-end),
     for every row marked data-scroll-fade on the page. */
  function wireScrollFades(root) {
    unwireScrollFades();
    root.querySelectorAll("[data-scroll-fade]").forEach((row) => {
      const update = () => {
        const over = row.scrollWidth > row.clientWidth + 1;
        row.classList.toggle("is-overflow", over);
        row.classList.toggle("is-end", !over || row.scrollLeft + row.clientWidth >= row.scrollWidth - 2);
      };
      update();
      row.addEventListener("scroll", update, { passive: true });
      window.addEventListener("resize", update);
      chipScrollHandlers.push([row, update]);
    });
  }
  function unwireScrollFades() {
    chipScrollHandlers.forEach(([row, fn]) => {
      row.removeEventListener("scroll", fn);
      window.removeEventListener("resize", fn);
    });
    chipScrollHandlers = [];
  }
  function rerender() {
    /* In split view only the votube pane re-renders (a fetch landing
       must never restart the wallet pane under the learner). */
    if (inSplit() && VS.views.split && VS.views.split.renderPaneByBase) VS.views.split.renderPaneByBase("votube");
    else if (VS.app && typeof VS.app.render === "function") VS.app.render();
  }
  /* In split view the pane owns its address (views/split.js): the
     feed's own replaceAddress calls must not rewrite the split URL. */
  const inSplit = () => VS.app && VS.app.current && VS.app.current() === "split";
  function restoreScrollTo(y) {
    if (!y) return;
    requestAnimationFrame(() => {
      const max = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
      window.scrollTo(0, Math.min(y, max));
    });
  }

  /* ── Fetching ─────────────────────────────────────────────────── */
  /* One background checker for every surface: refresh, mount checks,
     a fresh add, a retry. It dedupes in-flight ids, migrates a pending
     record to its UC id (or UC-direct title fill) through
     votubeResolveChannel, then caches the videos under the final id.
     The store writes land even if the learner has since navigated
     away; only the re-render is token-guarded (and never under an
     open sheet, whose state the background must not repaint). */
  const checkingChannels = new Set();
  const failedChannels = new Set();
  const failedCodes = new Map(); // channel id → last failure code ("quota" speaks differently)
  const failedUntil = new Map(); // channel id → no automatic retry before this moment
  const RETRY_FAILED_MS = 10 * 60 * 1000;
  const RETRY_NOTFOUND_MS = 24 * 60 * 60 * 1000;
  /* A failed check should not be repeated on every visit. Ordinary
     failures wait ten minutes; a wrong channel is not going to
     appear in the next hour, so it waits a day; a daily quota
     waits for the next UTC day. Manual retry bypasses this. */
  function retryDelay(code) {
    if (code === "quota") {
      const now = new Date();
      const next = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1);
      return Math.max(60 * 1000, next - now.getTime());
    }
    if (code === "notfound") return RETRY_NOTFOUND_MS;
    return RETRY_FAILED_MS;
  }
  function markFailed(id, code) {
    const c = code || "failed";
    failedChannels.add(id);
    failedCodes.set(id, c);
    failedUntil.set(id, Date.now() + retryDelay(c));
  }
  function clearFailed(id) {
    failedChannels.delete(id);
    failedCodes.delete(id);
    failedUntil.delete(id);
  }
  function onRetryHold(id) {
    const until = failedUntil.get(id);
    return !!(until && Date.now() < until);
  }
  function failedCopy(code) {
    if (code === "quota") return "The reader is busy right now (daily limit). Try again later.";
    if (code === "notfound") return "We couldn't find this channel. The link or @handle may be wrong.";
    return "Couldn't check this channel yet.";
  }
  const isVotubeView = () => !!(
    VS.app && VS.app.current &&
    ["votube", "votubeChannels", "votubeChannel", "votubeWatch"].includes(VS.app.current())
  );
  function anyVotubeDialogOpen() {
    return ["votubeAdd", "votubeLists", "votubeChannelLists"].some((id) => {
      const d = document.getElementById(id);
      return !!(d && d.open);
    });
  }
  function rerenderIfHere() {
    if (!isVotubeView() || anyVotubeDialogOpen()) return;
    const cur = VS.app.current();
    // Repainting the watch page would restart a playing embed — a
    // newly fetched avatar simply appears there on the next visit.
    if (cur === "votubeWatch") return;
    if (cur === "votubeChannels") repaintChannelsList();
    else rerender();
  }
  /* Best-effort channel picture, fetched after the check itself has
     succeeded and never awaited by it: the feed must not wait on a
     page scrape. RSS carries no channel image, so this page fetch is
     the only source besides a page-path fetchFeed result (which
     resolveChannel above already stored — then rec.avatar is set and
     the plain path does nothing). A miss cools down for ten minutes,
     so an hourly check retries but a burst of renders does not. A
     manual refresh (a fresh feed check) and a broken-picture repair
     pass force a fresh read even when a picture is stored — the
     stored copy may be exactly the dead one on screen — and ask the
     worker for a fresh page, not its cached copy. */
  const avatarTried = new Map(); // channel id → last attempt (ms)
  const AVATAR_RETRY_MS = 10 * 60 * 1000;
  const avatarRepair = new Set(); // channel ids repaired once this session
  const avatarInFlight = new Set(); // channel ids with a read running
  function fetchAvatarInBackground(finalId, opts) {
    try {
      const api = vtApi();
      if (!api || typeof api.channelAvatar !== "function") return;
      const rec = channelById(finalId);
      if (!rec) return;
      const force = !!(opts && opts.force);
      if (rec.avatar && !force) return; // a picture is already stored
      const triedAt = avatarTried.get(finalId) || 0;
      if (!force && Date.now() - triedAt < AVATAR_RETRY_MS) return;
      if (avatarInFlight.has(finalId)) return;
      if (typeof api.refForChannel !== "function") return;
      const ref = api.refForChannel({ id: finalId, title: rec.title || "", handle: rec.handle || "" });
      if (!ref) return;
      avatarTried.set(finalId, Date.now());
      avatarInFlight.add(finalId);
      const settled = (avatar) => {
        avatarInFlight.delete(finalId);
        if (!avatar || typeof avatar !== "string") return;
        storeCall("votubeResolveChannel", finalId, { id: finalId, title: "", handle: "", avatar });
        rerenderIfHere();
      };
      Promise.resolve()
        .then(() => api.channelAvatar(ref, { fresh: force }))
        .then(settled)
        .catch(() => { avatarInFlight.delete(finalId); /* best-effort: the initial tile stands */ });
    } catch (e) { /* best-effort: the initial tile stands */ }
  }
  /* A picture that failed to load: drop exactly the stored URL
     (votubeClearAvatar refuses if it already changed), then refresh
     it once this session. Clearing first is what makes the normal
     background path run — it only fetches for a record with no
     picture. */
  function repairAvatar(id, src) {
    if (!id || !src || avatarRepair.has(id)) return;
    if (!storeCall("votubeClearAvatar", id, src)) return;
    avatarRepair.add(id);
    fetchAvatarInBackground(id, { force: true });
  }
  /* Store one successful answer, whether it came from /feed or the
     batched /feeds: migrate a pending id, save the videos under the
     final id, follow an open channel page across the move, and ask
     for the picture behind the render. Returns the final id. */
  function applyFetched(startId, res, opts) {
    if (!res || !res.channel || !res.channel.id || !Array.isArray(res.videos)) {
      throw codedErrorLike("failed");
    }
    let finalId = String(res.channel.id);
    const resolved = storeCall("votubeResolveChannel", startId, res.channel);
    if (resolved && resolved.channel && resolved.channel.id) finalId = String(resolved.channel.id);
    else if (typeof resolved === "string" && resolved) finalId = resolved;
    // votubeSetVideos stamps fetchedAt from its third argument.
    storeCall("votubeSetVideos", finalId, res.videos, Date.now());
    clearFailed(startId);
    clearFailed(finalId);
    /* The open page followed a pending id (p@handle). The store
       just moved that record to its UC id, so the page must move
       with it — otherwise its own re-render would say "Channel
       not found" for a channel that loaded fine. */
    if (finalId !== startId && VS.app && VS.app.current &&
        VS.app.current() === "votubeChannel" && currentChannelId === startId) {
      currentChannelId = finalId;
      if (VS.replaceAddress && !inSplit()) VS.replaceAddress(channelHref(finalId));
    }
    // Fire-and-forget: its promise settles after this check's own
    // re-render, so the picture lands behind the videos. A fresh
    // (manual) check forces a fresh picture read too.
    fetchAvatarInBackground(finalId, { force: !!(opts && opts.fresh) });
    return finalId;
  }
  async function checkChannel(channel, opts) {
    const quiet = !!(opts && opts.fromRefresh);
    if (!enabled() || !channel || !channel.id) return false;
    const startId = String(channel.id);
    if (checkingChannels.has(startId)) return false;
    const api = vtApi();
    if (!api || typeof api.fetchFeed !== "function" || typeof api.refForChannel !== "function") {
      markFailed(startId, "failed");
      return false;
    }
    checkingChannels.add(startId);
    clearFailed(startId); // a fresh attempt supersedes the last failure's code
    const tk = navToken;
    let finalId = "";
    try {
      const ref = api.refForChannel({ id: startId, title: channel.title || "", handle: channel.handle || "" });
      if (!ref) throw codedErrorLike("failed");
      const res = await api.fetchFeed(ref);
      finalId = applyFetched(startId, res, opts);
      return finalId;
    } catch (e) {
      markFailed(startId, e && e.code ? String(e.code) : "failed");
      return false;
    } finally {
      checkingChannels.delete(startId);
      if (finalId) checkingChannels.delete(finalId);
      if (!quiet && tk === navToken && isVotubeView() && !anyVotubeDialogOpen()) {
        if (VS.app.current() === "votubeChannels") repaintChannelsList();
        else rerender();
      }
    }
  }
  function codedErrorLike(code) { const e = new Error(code); e.code = code; return e; }
  const FETCH_BATCH = 8;   // one /feeds request checks this many channels
  /* A batch of UC channels through one worker request. Every answer
     is applied through applyFetched, so the batch and single paths
     store exactly the same way. Pending handles stay on the single
     path: they need a resolve before they have a UC id. */
  async function checkBatch(batch, opts) {
    const api = vtApi();
    if (!api || typeof api.fetchFeeds !== "function") return 0;
    const ids = batch.map((ch) => String(ch.id));
    ids.forEach((id) => { checkingChannels.add(id); clearFailed(id); });
    let successes = 0;
    try {
      const results = await api.fetchFeeds(ids, { fresh: !!(opts && opts.fresh) });
      for (const ch of batch) {
        const entry = results.get(ch.id);
        if (entry && entry.result) {
          try { applyFetched(ch.id, entry.result, opts); successes++; }
          catch (e) { markFailed(ch.id, "failed"); }
        } else {
          markFailed(ch.id, entry && entry.error ? entry.error : "failed");
        }
      }
    } catch (e) {
      ids.forEach((id) => markFailed(id, "failed"));
    } finally {
      ids.forEach((id) => checkingChannels.delete(id));
    }
    return successes;
  }
  /* One pass over a list of channels: UC ids batch through /feeds,
     pending handles resolve one at a time because they have no UC
     id yet. paint runs between requests so videos appear as they
     land; stillHere returns false once the learner has navigated
     away, and the walk stops there. Both the feed and the channels
     page use this, so they check the same way. */
  async function checkList(list, opts, paint, stillHere) {
    const api = vtApi();
    const direct = [];
    const pending = [];
    list.forEach((ch) => {
      const ref = api && typeof api.refForChannel === "function" ? api.refForChannel(ch) : null;
      if (ref && ref.kind === "channelId" && typeof api.fetchFeeds === "function") direct.push(ch);
      else pending.push(ch);
    });
    let successes = 0;
    for (let i = 0; i < direct.length; i += FETCH_BATCH) {
      if (stillHere && !stillHere()) return { successes, stopped: true };
      successes += await checkBatch(direct.slice(i, i + FETCH_BATCH), opts);
      if (paint) paint();
    }
    for (let i = 0; i < pending.length; i += FETCH_BATCH) {
      if (stillHere && !stillHere()) return { successes, stopped: true };
      const batch = pending.slice(i, i + FETCH_BATCH);
      const done = await Promise.all(batch.map((ch) => checkChannel(ch, { fromRefresh: true, fresh: !!(opts && opts.fresh) })));
      successes += done.filter(Boolean).length;
      if (paint) paint();
    }
    return { successes, stopped: false };
  }
  async function runFetch(list, tk, toastMsg, opts) {
    if (fetching || !list.length) return;
    fetching = true;
    let result = { successes: 0, stopped: false };
    try {
      rerender(); // the flat "Checking…" status; there is no spinner to wait on
      // Show the videos that just landed while the rest keep checking:
      // one blank "Checking…" screen would hide the shelf.
      result = await checkList(
        list, opts, () => { if (tk === navToken) rerender(); }, () => tk === navToken);
    } finally {
      fetching = false;
    }
    if (result.stopped || tk !== navToken) return;
    rerender();
    if (toastMsg && result.successes > 0 && VS.toast) VS.toast(toastMsg);
  }
  function retryChannel(id) {
    const ch = channelById(id);
    if (!ch) return;
    const view = VS.app && VS.app.current ? VS.app.current() : "votube";
    const context = view === "votubeChannel" ? "channel" : view === "votubeChannels" ? "channels" : "feed";
    gateNetwork(context, () => {
      const p = checkChannel(ch, { fresh: true });
      rerender();
      return p;
    });
  }
  function gateNetwork(context, pending) {
    if (enabled()) { if (pending) pending(); return true; }
    if (undecided()) {
      askPending = pending || null;
      askDismissed[context] = false;
      if (context === "add") drawAdd();
      else rerender();
      return false;
    }
    if (VS.toast) VS.toast("VoTube is off. Turn it on in Settings to check your channels.");
    return false;
  }
  function handleAskAllow(context) {
    try { if (VS.store && VS.store.setSetting) VS.store.setSetting("votubeOnline", true); } catch (e) { /* stay undecided */ }
    askDismissed[context] = false;
    const run = askPending;
    askPending = null;
    if (context === "add") drawAdd();
    else rerender();
    if (run) { run(); return; }
    /* The passive panel (not a gate around one action) promised to
       look for videos after Allow. Run the check that belongs to the
       screen the learner is on — otherwise Allow only changes a
       setting and the page still says "Not checked yet". */
    if (context === "feed") {
      const targets = visibleChannels().filter(needsCheck);
      if (targets.length) runFetch(targets, navToken, null);
    } else if (context === "channel") {
      const ch = channelById(currentChannelId);
      if (ch) runFetch([ch], navToken, null);
    } else if (context === "channels") {
      autoCheckChannels();
    }
  }
  function handleAskNo(context) {
    askPending = null;
    askDismissed[context] = true;
    if (context === "add") drawAdd();
    else rerender();
  }
  const askActions = {
    "votube-ask-allow"(el) { handleAskAllow(el.dataset.context || "feed"); },
    "votube-ask-no"(el) { handleAskNo(el.dataset.context || "feed"); },
  };

  /* ── Body-level sheets ────────────────────────────────────────── */
  /* A sheet mutation re-renders the page behind the dialog, which
     detaches the invoker element. Remember its data-action/data-id
     alongside it so the close handler can focus the twin the
     re-render built, instead of dropping focus on the view. */
  function rememberInvoker(id, el) {
    const target = el && document.contains(el) ? el : document.activeElement;
    dialogInvokers[id] = target;
    const d = target && target.dataset;
    dialogInvokerDesc[id] = {
      action: d && d.action ? String(d.action) : "",
      id: d && d.id ? String(d.id) : "",
    };
  }
  function ensureDialog(id, labelledBy) {
    let dlg = document.getElementById(id);
    if (dlg) return dlg;
    dlg = document.createElement("dialog");
    dlg.id = id;
    dlg.className = "sheet votube-sheet";
    dlg.setAttribute("aria-labelledby", labelledBy);
    dlg.addEventListener("click", (e) => { if (e.target === dlg) dlg.close(); });
    dlg.addEventListener("close", () => {
      if (suppressReturn.has(id)) { suppressReturn.delete(id); return; }
      const invoker = dialogInvokers[id];
      if (invoker && document.contains(invoker)) { invoker.focus({ preventScroll: true }); return; }
      const desc = dialogInvokerDesc[id];
      if (desc && desc.action) {
        const sel = '[data-action="' + escSel(desc.action) + '"]' +
          (desc.id ? '[data-id="' + escSel(desc.id) + '"]' : "");
        const twin = document.querySelector(sel);
        if (twin) { twin.focus({ preventScroll: true }); return; }
      }
      const h1 = document.querySelector("#view h1");
      if (h1) {
        if (!h1.hasAttribute("tabindex")) h1.setAttribute("tabindex", "-1");
        h1.focus({ preventScroll: true });
      }
    });
    document.body.appendChild(dlg);
    return dlg;
  }
  function closeDialog(id, suppress) {
    const dlg = document.getElementById(id);
    if (!dlg || !dlg.open) return;
    if (suppress) suppressReturn.add(id);
    dlg.close();
  }
  function closeDialogs(suppress) {
    closeDialog("votubeAdd", suppress);
    closeDialog("votubeLists", suppress);
    closeDialog("votubeChannelLists", suppress);
  }
  function drawDialog(id, markup, focusSel) {
    const dlg = document.getElementById(id);
    if (!dlg) return;
    const top = dlg.scrollTop;
    dlg.innerHTML = String(markup);
    dlg.scrollTop = top;
    if (focusSel) {
      const el = dlg.querySelector(focusSel);
      if (el) { el.focus(); if (el.select && /INPUT|TEXTAREA/.test(el.tagName)) el.select(); }
    }
  }
  function sheetHead(titleId, titleHtml) {
    return html`
      <div class="sheet-head">
        <h2 id="${titleId}">${titleHtml}</h2>
        <button class="icon-btn" type="button" data-action="${titleId === "votubeAddTitle" ? "votube-add-close" : titleId === "votubeListsTitle" ? "votube-lists-close" : "votube-channel-lists-close"}" aria-label="Close">${icon("x")}</button>
      </div>`;
  }

  /* ── Add a channel sheet ──────────────────────────────────────── */
  const addSt = {
    step: "input", input: "", error: "",
    selected: [], showNewList: false, newListName: "",
    duplicateId: "", addedId: "",
  };
  let addToken = 0;
  const ADD_ERRORS = {
    badformat: "Paste a YouTube channel link, an @handle, or a channel ID.",
    video: "We couldn't find that video's channel. Check the link, or paste the channel's link or UC ID instead.",
  };

  function addMarkup() {
    if (addSt.step === "ask-video") {
      return html`
        ${sheetHead("votubeAddTitle", html`Add a channel`)}
        <div class="sheet-body">
          <div class="votube-ask">
            <p class="votube-ask-text">VoTube looks this video up on YouTube to find its channel. Only the video link is sent.</p>
            <div class="votube-ask-actions">
              <button class="btn btn-primary" type="button" data-action="votube-add-video-allow">Allow and look up</button>
              <button class="btn btn-quiet" type="button" data-action="votube-add-video-later">Not now</button>
            </div>
          </div>
        </div>
        <div class="sheet-foot"><button class="btn" type="button" data-action="votube-add-close">Cancel</button></div>`;
    }
    if (addSt.step === "added") {
      return html`
        ${sheetHead("votubeAddTitle", html`Add a channel`)}
        <div class="sheet-body">
          <div class="votube-ask">
            <p class="votube-ask-text">Channel added. Check it now for its latest videos?</p>
            <div class="votube-ask-actions">
              <button class="btn btn-primary" type="button" data-action="votube-add-check-now">Check now</button>
              <button class="btn btn-quiet" type="button" data-action="votube-add-later">Later</button>
            </div>
          </div>
        </div>
        <div class="sheet-foot"><button class="btn" type="button" data-action="votube-add-close">Close</button></div>`;
    }
    const finding = addSt.step === "finding";
    const allLists = lists();
    const body = html`
      ${addSt.duplicateId ? html`
        <div class="votube-duplicate-block">
          <p class="votube-duplicate">Already in your channels.</p>
          <a class="link-btn" data-add-open-channel href="${channelHref(addSt.duplicateId)}">Open channel</a>
        </div>` : ""}
      <label class="form-field"><span>Channel link, @handle, or UC ID</span>
        <input data-add-input maxlength="300" dir="auto" value="${addSt.input}" inputmode="url"
          autocomplete="off" spellcheck="false"
          ${addSt.error ? VS.raw('aria-invalid="true" aria-describedby="votubeAddError"') : ""}></label>
      ${addSt.error ? html`<p class="form-error" id="votubeAddError" role="alert">${addSt.error}</p>` : ""}
      ${finding ? html`<p class="votube-find-status" role="status">Looking up that video's channel…</p>` : ""}
      ${allLists.length ? html`
        <fieldset class="votube-list-picks">
          <legend>Add to lists</legend>
          ${allLists.map((l) => html`
            <label class="votube-check-row">
              <input type="checkbox" data-add-list value="${l.id}" ${addSt.selected.includes(l.id) ? VS.raw("checked") : ""}>
              <span class="votube-check-name"><bdi dir="auto">${listDisplayName(l)}</bdi></span>
            </label>`)}
        </fieldset>` : ""}
      ${addSt.showNewList ? html`
        <div class="votube-new-list">
          <label class="form-field"><span>New list name</span>
            <input data-add-newlist-name maxlength="40" dir="auto" value="${addSt.newListName}" autocomplete="off"></label>
        </div>` : html`<button class="link-btn" type="button" data-action="votube-add-newlist">Add a new list</button>`}
    `;
    return html`
      ${sheetHead("votubeAddTitle", html`Add a channel`)}
      <form data-form="votube-add">
        <div class="sheet-body">${body}</div>
        <div class="sheet-foot">
          <button class="btn" type="button" data-action="votube-add-close">Cancel</button>
          <button class="btn btn-primary" type="submit" ${finding ? VS.raw("disabled") : ""}>Add channel</button>
        </div>
      </form>`;
  }
  function drawAdd(focusSel) { drawDialog("votubeAdd", addMarkup(), focusSel); }
  function ensureAddDialog() {
    const dlg = ensureDialog("votubeAdd", "votubeAddTitle");
    if (dlg.dataset.bound) return dlg;
    dlg.dataset.bound = "true";
    dlg.addEventListener("input", (e) => {
      if (e.target.matches("[data-add-input]")) addSt.input = e.target.value;
      if (e.target.matches("[data-add-newlist-name]")) addSt.newListName = e.target.value;
      const err = dlg.querySelector(".form-error");
      if (err && (e.target.matches("[data-add-input]") || e.target.matches("[data-add-newlist-name]"))) err.remove();
    });
    dlg.addEventListener("change", (e) => {
      if (!e.target.matches("[data-add-list]")) return;
      addSt.selected = VS.$$("input[data-add-list]:checked", dlg).map((i) => i.value);
    });
    dlg.addEventListener("submit", (e) => {
      e.preventDefault();
      if (e.target.matches("[data-form='votube-add']")) confirmAdd();
    });
    return dlg;
  }
  function openAdd(invoker) {
    addToken += 1;
    addSt.step = "input";
    addSt.input = "";
    addSt.error = "";
    addSt.showNewList = false;
    addSt.newListName = "";
    addSt.duplicateId = "";
    addSt.addedId = "";
    addSt.selected = feedList !== "all" && lists().some((l) => l.id === feedList) ? [feedList] : [];
    const dlg = ensureAddDialog();
    rememberInvoker("votubeAdd", invoker);
    drawAdd();
    if (!dlg.open) dlg.showModal();
    const input = dlg.querySelector("[data-add-input]");
    if (input) input.focus();
  }
  function findDuplicateChannel(record) {
    const byId = channelById(record.id);
    if (byId) return byId;
    if (record.id.startsWith("p@") && record.handle) {
      const h = String(record.handle).toLowerCase();
      const byHandle = channels().find((c) => c.handle && c.handle.toLowerCase() === h);
      if (byHandle) return byHandle;
    }
    return null;
  }
  function localParseRef(text) {
    // Only used when core parseInput is somehow absent; mirrors its kinds.
    if (/^UC[\w-]{10,}$/.test(text)) return { kind: "channelId", id: text };
    if (text.startsWith("@")) return { kind: "handle", handle: text.slice(1) };
    const watch = /[?&]v=([0-9A-Za-z_-]{11})/.exec(text);
    if (/youtube\.com/i.test(text) && watch) return { kind: "video", id: watch[1] };
    const at = /youtube\.com\/@([^/?#\s]+)/i.exec(text);
    if (at) return { kind: "handle", handle: at[1] };
    if (!/[\s/?#:@]/.test(text) && text.length >= 3) return { kind: "user", name: text };
    return null;
  }
  function finishAddedEnabled(addedId) {
    const ch = channelById(addedId);
    const onFeed = VS.app && VS.app.current && VS.app.current() === "votube";
    if (onFeed) suppressReturn.add("votubeAdd");
    closeDialog("votubeAdd");
    addSt.step = "input";
    addSt.addedId = "";
    let undoId = addedId;
    if (ch) {
      // Undo follows the record if the check migrates pending → UC.
      checkChannel(ch).then((fid) => { if (fid) undoId = String(fid); });
    }
    rerender();
    if (VS.toast) {
      VS.toast("Channel added — checking for its latest videos.", {
        label: "Undo",
        run() { storeCall("votubeRemoveChannel", undoId); rerender(); },
      });
    }
    if (onFeed) {
      const door = VS.$('.votube-strip-item[data-channel="' + escSel(addedId) + '"]');
      if (door) door.focus();
    }
  }
  async function confirmAdd() {
    if (addSt.step === "finding" || addSt.step === "added") return;
    const dlg = document.getElementById("votubeAdd");
    const input = dlg && dlg.querySelector("[data-add-input]");
    const text = (input ? input.value : addSt.input || "").trim();
    addSt.input = input ? input.value : addSt.input;
    const badFormat = () => {
      addSt.error = ADD_ERRORS.badformat;
      drawAdd("[data-add-input]");
    };
    if (!text) { badFormat(); return; }
    const api = vtApi();
    let ref = null;
    if (api && typeof api.parseInput === "function") {
      try { ref = api.parseInput(text); } catch (e) { ref = null; }
    } else {
      ref = localParseRef(text);
    }
    if (!ref) { badFormat(); return; }

    const kind = String(ref.kind || ref.type || "");
    let record = null;
    if (kind === "video" || kind === "watch") {
      const vid = String(ref.videoId || ref.videoID || ref.id || "");
      if (!vid || !api || typeof api.channelFromVideo !== "function") { badFormat(); return; }
      /* A video link can only name its channel through YouTube's
         oEmbed answer — a network call. Off means Off: never make it
         behind the switch. Undecided asks first, in the sheet. */
      if (!enabled()) {
        if (undecided()) {
          addSt.step = "ask-video";
          addSt.error = "";
          drawAdd("[data-action='votube-add-video-allow']");
        } else {
          addSt.error = "Video links need VoTube on. Turn it on in Settings, or paste the channel link instead.";
          drawAdd("[data-add-input]");
        }
        return;
      }
      addSt.step = "finding";
      addSt.error = "";
      drawAdd("[data-add-input]");
      const myToken = ++addToken;
      let meta = null;
      try { meta = await api.channelFromVideo(vid); } catch (e) { meta = null; }
      if (myToken !== addToken || addSt.step !== "finding") return;
      addSt.step = "input";
      const fromVideo = meta && meta.ref ? meta.ref
        : (meta && meta.handle ? { kind: "handle", handle: meta.handle } : null);
      if (!fromVideo) {
        addSt.error = ADD_ERRORS.video;
        drawAdd("[data-add-input]");
        return;
      }
      const videoTitle = String(meta.title || "");
      if (fromVideo.kind === "channelId") {
        record = { id: String(fromVideo.id), title: videoTitle, handle: "" };
      } else if (fromVideo.kind === "handle") {
        record = {
          id: "p@" + String(fromVideo.handle).toLowerCase(),
          title: videoTitle,
          handle: String(fromVideo.handle),
        };
      } else {
        record = { id: "p~" + String(fromVideo.name || ""), title: videoTitle, handle: "" };
      }
    } else if (kind === "channelId") {
      record = { id: String(ref.id || ""), title: "", handle: "" };
    } else if (kind === "handle") {
      const h = String(ref.handle || "");
      record = { id: "p@" + h.toLowerCase(), title: "", handle: h };
    } else if (kind === "user") {
      record = { id: "p~" + String(ref.name || ""), title: "", handle: "" };
    } else {
      badFormat();
      return;
    }
    if (!record.id) { badFormat(); return; }

    // Duplicate first: no list is created for a channel already here.
    const existing = findDuplicateChannel(record);
    if (existing) {
      addSt.duplicateId = existing.id;
      addSt.error = "";
      drawAdd("[data-add-open-channel]");
      return;
    }
    addSt.duplicateId = "";

    const listIds = addSt.selected.slice();
    const newName = String(addSt.newListName || "").trim();
    if (newName) {
      let r;
      try { r = await storeCall("votubeListCreate", newName); } catch (e) { r = null; }
      if (r && (r.ok === false || r.error)) {
        addSt.error = listErrorText(r.error);
        drawAdd("[data-add-newlist-name]");
        return;
      }
      const created = r && (r.list || r);
      let nid = created ? String(created.id || created._id || "") : "";
      if (!nid) {
        const found = lists().find((l) => l.name.toLowerCase() === newName.toLowerCase());
        nid = found ? found.id : "";
      }
      if (nid && !listIds.includes(nid)) listIds.push(nid);
    }

    let res;
    try { res = await storeCall("votubeAddChannel", record, listIds); } catch (e) { res = null; }
    if (res && res.error) {
      const ec = String(res.error);
      if (/duplicate|already|exists/i.test(ec)) {
        const ex = findDuplicateChannel(record);
        addSt.duplicateId = ex ? ex.id : record.id;
        drawAdd("[data-add-open-channel]");
        return;
      }
      addSt.error = ec === "full"
        ? "You have reached the channel limit — remove one first."
        : "That channel couldn't be added. Try again.";
      drawAdd("[data-add-input]");
      return;
    }
    if (res && res.added === false) {
      const ex = findDuplicateChannel(record);
      addSt.duplicateId = ex ? ex.id : record.id;
      drawAdd("[data-add-open-channel]");
      return;
    }
    const addedRaw = (res && res.channel) || record;
    const addedId = String(addedRaw.id || addedRaw.channelId || record.id);
    addSt.addedId = addedId;

    if (enabled()) {
      finishAddedEnabled(addedId);
    } else if (undecided()) {
      // Saved locally; the sheet itself now asks about checking it.
      addSt.step = "added";
      addSt.error = "";
      drawAdd("[data-action='votube-add-check-now']");
    } else {
      closeDialog("votubeAdd");
      addSt.step = "input";
      addSt.addedId = "";
      rerender();
      if (VS.toast) VS.toast("Channel added. Turn VoTube on in Settings to check for new videos.");
    }
  }

  /* ── Lists sheet ──────────────────────────────────────────────── */
  const listsSt = { createName: "", createError: "", renameId: "", renameName: "", renameError: "" };
  function listErrorText(code) {
    const c = String(code || "");
    if (c === "empty" || c === "name") return "Give the list a name.";
    if (c === "duplicate") return "A list with that name already exists.";
    if (c === "limit" || c === "full") return "You have reached the list limit — delete one first.";
    if (c === "reserved") return "“All” shows every channel — choose another name.";
    if (c === "missing") return "That list is no longer here.";
    return "That list couldn't be saved.";
  }
  function listRow(l) {
    const n = channelsInList(l.id);
    if (listsSt.renameId === l.id) {
      return html`<li class="votube-list-row is-renaming">
        <form class="votube-rename-form" data-form="votube-list-rename">
          <label class="form-field"><span>${VS.raw(VS.msg("Rename “{name}”", { name: '<bdi dir="auto">' + VS.escape(l.name) + "</bdi>" }))}</span>
            <input data-rename-input maxlength="40" dir="auto" value="${listsSt.renameName}" autocomplete="off"></label>
          ${listsSt.renameError ? html`<p class="form-error" role="alert">${listsSt.renameError}</p>` : ""}
          <div class="votube-rename-actions">
            <button class="btn btn-primary" type="submit">Save</button>
            <button class="btn btn-quiet" type="button" data-action="votube-list-rename-cancel" data-id="${l.id}">Cancel</button>
          </div>
        </form>
      </li>`;
    }
    return html`<li class="votube-list-row">
      <span class="votube-list-name"><bdi dir="auto">${listDisplayName(l)}</bdi></span>
      <span class="votube-list-count">${VS.uiCount(n, "channel")}</span>
      <span class="votube-list-actions">
        <button class="icon-btn" type="button" data-action="votube-list-rename" data-id="${l.id}"
          aria-label="${VS.msg("Rename “{name}”", { name: l.name })}" title="Rename">${icon("pen", "icon-sm")}</button>
        <button class="icon-btn" type="button" data-action="votube-list-delete" data-id="${l.id}"
          aria-label="${VS.msg("Delete “{name}”", { name: l.name })}" title="Delete">${icon("trash", "icon-sm")}</button>
      </span>
    </li>`;
  }
  function listsMarkup() {
    const all = lists();
    return html`
      ${sheetHead("votubeListsTitle", html`Lists`)}
      <div class="sheet-body">
        <form class="votube-list-compose" data-form="votube-lists-create">
          <label class="field votube-list-field">
            <span class="sr-only">New list name</span>
            <input data-lists-new maxlength="40" dir="auto" value="${listsSt.createName}"
              autocomplete="off" placeholder="New list name">
          </label>
          <button class="btn btn-tonal" type="submit">Add</button>
        </form>
        ${listsSt.createError ? html`<p class="form-error" role="alert">${listsSt.createError}</p>` : ""}
        ${all.length
          ? html`<ul class="votube-lists-list">${all.map(listRow)}</ul>`
          : html`<p class="votube-no-lists">No lists yet.</p>`}
      </div>
      <div class="sheet-foot"><button class="btn" type="button" data-action="votube-lists-close">Done</button></div>`;
  }
  function drawLists(focusSel) { drawDialog("votubeLists", listsMarkup(), focusSel); }
  function ensureListsDialog() {
    const dlg = ensureDialog("votubeLists", "votubeListsTitle");
    if (dlg.dataset.bound) return dlg;
    dlg.dataset.bound = "true";
    dlg.addEventListener("input", (e) => {
      if (e.target.matches("[data-lists-new]")) { listsSt.createName = e.target.value; listsSt.createError = ""; }
      if (e.target.matches("[data-rename-input]")) { listsSt.renameName = e.target.value; listsSt.renameError = ""; }
      const err = dlg.querySelector(".form-error");
      if (err) err.remove();
    });
    dlg.addEventListener("submit", (e) => {
      e.preventDefault();
      if (e.target.matches("[data-form='votube-lists-create']")) createList();
      else if (e.target.matches("[data-form='votube-list-rename']")) renameList();
    });
    return dlg;
  }
  function openLists(invoker) {
    listsSt.createName = "";
    listsSt.createError = "";
    listsSt.renameId = "";
    listsSt.renameName = "";
    listsSt.renameError = "";
    const dlg = ensureListsDialog();
    rememberInvoker("votubeLists", invoker);
    drawLists();
    if (!dlg.open) dlg.showModal();
    const input = dlg.querySelector("[data-lists-new]");
    if (input) input.focus();
  }
  async function createList() {
    const dlg = document.getElementById("votubeLists");
    const input = dlg && dlg.querySelector("[data-lists-new]");
    const name = input ? input.value : listsSt.createName;
    let r;
    try { r = await storeCall("votubeListCreate", name); } catch (e) { r = null; }
    if (r && (r.ok === false || r.error)) {
      listsSt.createName = name;
      listsSt.createError = listErrorText(r.error);
      drawLists("[data-lists-new]");
      return;
    }
    listsSt.createName = "";
    listsSt.createError = "";
    rerender();
    drawLists("[data-lists-new]");
  }
  async function renameList() {
    if (!listsSt.renameId) return;
    const dlg = document.getElementById("votubeLists");
    const input = dlg && dlg.querySelector("[data-rename-input]");
    const name = input ? input.value : listsSt.renameName;
    const id = listsSt.renameId;
    let r;
    try { r = await storeCall("votubeListRename", id, name); } catch (e) { r = null; }
    if (r && (r.ok === false || r.error)) {
      listsSt.renameName = name;
      listsSt.renameError = listErrorText(r.error);
      drawLists("[data-rename-input]");
      return;
    }
    listsSt.renameId = "";
    listsSt.renameName = "";
    listsSt.renameError = "";
    rerender();
    drawLists('[data-action="votube-list-rename"][data-id="' + escSel(id) + '"]');
    const renamed = (r && r.list && r.list.name) || name;
    if (VS.toast) VS.toast(VS.msg("Renamed to “{name}”", { name: renamed }));
  }

  /* ── One channel's lists sheet ────────────────────────────────── */
  const chanListsSt = { channelId: "", title: "" };
  function channelListsMarkup() {
    const ch = channelById(chanListsSt.channelId);
    const mine = ch ? ch.listIds : [];
    const all = lists();
    return html`
      ${sheetHead("votubeChannelListsTitle", html`Lists`)}
      <div class="sheet-body">
        ${all.length ? html`
          <fieldset class="votube-list-picks">
            <legend class="sr-only">Lists for this channel</legend>
            ${all.map((l) => html`
              <label class="votube-check-row">
                <input type="checkbox" data-channel-list value="${l.id}" ${mine.includes(l.id) ? VS.raw("checked") : ""}>
                <span class="votube-check-name"><bdi dir="auto">${listDisplayName(l)}</bdi></span>
              </label>`)}
          </fieldset>`
          : html`<p class="votube-no-lists">No lists yet.</p>
            <button class="btn btn-tonal votube-make-list" type="button" data-action="votube-channel-lists-new">${icon("plus", "icon-sm")}<span>Make a list</span></button>`}
      </div>
      <div class="sheet-foot"><button class="btn btn-primary" type="button" data-action="votube-channel-lists-close">Done</button></div>`;
  }
  function drawChannelLists(focusSel) { drawDialog("votubeChannelLists", channelListsMarkup(), focusSel); }
  function ensureChannelListsDialog() {
    const dlg = ensureDialog("votubeChannelLists", "votubeChannelListsTitle");
    if (dlg.dataset.bound) return dlg;
    dlg.dataset.bound = "true";
    dlg.addEventListener("change", (e) => {
      if (!e.target.matches("[data-channel-list]")) return;
      // Saving on change: ticking is the decision, Done only closes.
      const ids = VS.$$("input[data-channel-list]:checked", dlg).map((i) => i.value);
      storeCall("votubeSetChannelLists", chanListsSt.channelId, ids);
      rerender();
    });
    return dlg;
  }
  function openChannelLists(invoker, channelId) {
    const ch = channelById(channelId);
    if (!ch) return;
    chanListsSt.channelId = ch.id;
    chanListsSt.title = displayTitle(ch);
    const dlg = ensureChannelListsDialog();
    rememberInvoker("votubeChannelLists", invoker);
    drawChannelLists();
    if (!dlg.open) dlg.showModal();
    const first = dlg.querySelector("input[data-channel-list]") || dlg.querySelector("button[type='button']");
    if (first) first.focus();
  }

  const sheetActions = {
    ...askActions,
    "votube-add-open"(el) { openAdd(el); },
    "votube-add-close"() {
      // Closing from the added state is Later by another name.
      const wasAdded = addSt.step === "added";
      closeDialog("votubeAdd");
      addSt.step = "input";
      addSt.addedId = "";
      if (wasAdded) {
        rerender();
        if (VS.toast) VS.toast("Channel added");
      }
    },
    "votube-add-later"() {
      closeDialog("votubeAdd");
      addSt.step = "input";
      addSt.addedId = "";
      rerender();
      if (VS.toast) VS.toast("Channel added");
    },
    "votube-add-check-now"() {
      const id = addSt.addedId;
      try { if (VS.store && VS.store.setSetting) VS.store.setSetting("votubeOnline", true); } catch (e) { /* stay undecided */ }
      if (id) finishAddedEnabled(id);
      else { closeDialog("votubeAdd"); rerender(); }
    },
    "votube-add-video-allow"() {
      try { if (VS.store && VS.store.setSetting) VS.store.setSetting("votubeOnline", true); } catch (e) { /* stay undecided */ }
      addSt.step = "input";
      confirmAdd();
    },
    "votube-add-video-later"() {
      addSt.step = "input";
      drawAdd("[data-add-input]");
    },
    "votube-add-newlist"() { addSt.showNewList = true; drawAdd("[data-add-newlist-name]"); },
    "votube-lists-open"(el) { openLists(el); },
    "votube-lists-close"() { closeDialog("votubeLists"); },
    "votube-list-rename"(el) {
      const l = lists().find((x) => x.id === el.dataset.id);
      if (!l) return;
      listsSt.renameId = l.id;
      listsSt.renameName = l.name;
      listsSt.renameError = "";
      drawLists("[data-rename-input]");
    },
    "votube-list-rename-cancel"(el) {
      const id = el.dataset.id;
      listsSt.renameId = "";
      listsSt.renameName = "";
      listsSt.renameError = "";
      drawLists('[data-action="votube-list-rename"][data-id="' + escSel(id) + '"]');
    },
    async "votube-list-delete"(el) {
      const l = lists().find((x) => x.id === el.dataset.id);
      if (!l || typeof VS.confirm !== "function") return;
      const yes = await VS.confirm({
        title: VS.msg("Delete the list “{name}”?", { name: l.name }),
        body: "Its channels stay in VoTube.",
        confirmLabel: "Delete list",
        tone: "danger",
      });
      if (!yes) return;
      let r;
      try { r = await storeCall("votubeListDelete", l.id); } catch (e) { r = null; }
      if (r === false || (r && (r.ok === false || r.error))) {
        listsSt.createError = listErrorText(r.error);
        drawLists("[data-lists-new]");
        return;
      }
      if (feedList === l.id) {
        feedList = "all";
        if (VS.replaceAddress && !inSplit()) VS.replaceAddress("#/votube");
      }
      rerender();
      drawLists("[data-lists-new]");
      if (VS.toast) VS.toast("List deleted");
    },
    "votube-channel-lists-open"(el) { openChannelLists(el, el.dataset.id || currentChannelId); },
    "votube-channel-lists-close"() { closeDialog("votubeChannelLists"); rerender(); },
    "votube-channel-lists-new"() {
      const invoker = VS.$('[data-action="votube-channel-lists-open"]');
      closeDialog("votubeChannelLists", true);
      openLists(invoker);
    },
  };

  /* ── The feed ─────────────────────────────────────────────────── */
  /* A channel's state for the strip: unwatched videos, or why nothing
     arrived. The strip shows pictures only, so the words live in the
     door's title and aria-label — never colour alone. */
  function channelStateOf(ch, vids) {
    if (checkingChannels.has(ch.id)) return { text: "Checking…", kind: "busy" };
    if (failedChannels.has(ch.id)) {
      return { text: failedCodes.get(ch.id) === "notfound" ? "Not found" : "Couldn't check", kind: "failed" };
    }
    const fresh = vids.filter((v) => !watchedOf(v)).length;
    if (fresh) return { text: VS.uiCount(fresh, "unwatched video"), kind: "unwatched", count: fresh };
    if (vids.length) return { text: "Up to date", kind: "quiet" };
    return { text: fetchedAtOf(ch) ? "No videos yet" : "Not checked yet", kind: "quiet" };
  }
  /* The feed's channel strip: picture doors only, so a glance finds a
     channel and the row stays short. All channels is the first door
     (the way in stays put); channels with unwatched videos follow, then
     the newest. The name and state are in title + aria-label, and the
     blue dot marks unwatched. One scrolling row at every width. */
  function channelStrip(shown) {
    const items = shown.map((ch, idx) => {
      const vids = videosOf(ch.id);
      return { ch, idx, st: channelStateOf(ch, vids), newest: vids.length ? parseMs(vids[0].published) : 0 };
    });
    items.sort((a, b) => {
      const an = a.st.kind === "unwatched" ? 0 : 1, bn = b.st.kind === "unwatched" ? 0 : 1;
      return an - bn || b.newest - a.newest || a.idx - b.idx;
    });
    const labelOf = (st) => st.text ? ", " + st.text : "";
    return html`
      <nav class="votube-strip" aria-label="Channels in this feed">
        <ul class="chip-row votube-strip-list" data-scroll-fade>
          <li><a class="votube-strip-item is-door" href="#/votube/channels" title="All channels" aria-label="All channels">
            <span class="votube-tile votube-tile-md votube-tile-door" aria-hidden="true">${icon("grid")}</span>
          </a></li>
          ${items.map(({ ch, st }) => html`
            <li><a class="votube-strip-item" href="${channelHref(ch.id)}" data-channel="${ch.id}" title="${displayTitle(ch)}${labelOf(st)}" aria-label="${displayTitle(ch)}${labelOf(st)}">
              ${channelTile(ch, "votube-tile-md")}
              ${st.kind === "unwatched" ? html`<span class="votube-strip-dot" aria-hidden="true"></span>` : ""}
              ${st.kind === "failed" ? html`<span class="votube-strip-flag" aria-hidden="true">!</span>` : ""}
            </a></li>`)}
        </ul>
      </nav>`;
  }
  /* The list bar keeps lists one tap away on the feed: All, each list
     with its channel count, then the manager. With no lists it is a
     single Make a list chip instead of a paragraph about lists. */
  function listBar(allLists) {
    const total = channels().length;
    return html`
      <div class="votube-lists">
        <div class="chip-row votube-chips" role="group" aria-label="Filter by list" data-scroll-fade>
          ${allLists.length ? html`
            <button class="chip" type="button" data-action="votube-list-filter" data-value="all" aria-pressed="${feedList === "all"}">All<span class="chip-n">${total}</span></button>
            ${allLists.map((l) => html`
              <button class="chip" type="button" data-action="votube-list-filter" data-value="${l.id}" aria-pressed="${feedList === l.id}"><bdi dir="auto">${listDisplayName(l)}</bdi><span class="chip-n">${channelsInList(l.id)}</span></button>`)}` : ""}
          <button class="chip votube-list-manage" type="button" data-action="votube-lists-open">${icon(allLists.length ? "folder" : "plus", "icon-sm")}<span>${VS.t(allLists.length ? "Lists" : "Make a list")}</span></button>
        </div>
      </div>`;
  }
  /* Every saved video of the channels in view, newest first, once each. */
  function feedEntries(shown) {
    const out = [];
    const seen = new Set();
    shown.forEach((ch) => videosOf(ch.id).forEach((v) => {
      if (seen.has(v.id)) return;
      seen.add(v.id);
      out.push({ ch, v });
    }));
    return out.sort((a, b) => byPublishedDesc(a.v, b.v));
  }
  function feedShelf(id, title, entries, limit, which, emptyLine) {
    const showN = Math.min(entries.length, limit);
    return html`
      <section class="votube-shelf" aria-labelledby="${id}">
        <div class="section-title votube-shelf-title">
          <h2 id="${id}">${VS.t(title)}</h2>
          ${entries.length ? html`<span class="votube-shelf-count">${VS.uiCount(entries.length, "video")}</span>` : ""}
        </div>
        ${entries.length
          ? html`<div class="votube-grid">${entries.slice(0, showN).map((e) => videoCard(e.v, { channel: e.ch }))}</div>`
          : html`<p class="votube-section-note">${emptyLine}</p>`}
        ${entries.length > showN ? html`
          <div class="votube-shelf-more">
            <button class="btn btn-tonal" type="button" data-action="votube-feed-more" data-value="${which}">Show more videos</button>
            <span class="votube-shelf-left">${VS.msg("{n} more", { n: entries.length - showN })}</span>
          </div>` : ""}
      </section>`;
  }
  function feedBody(shown) {
    const all = feedEntries(shown);
    const fresh = all.filter((e) => !watchedOf(e.v));
    const seen = all.filter((e) => watchedOf(e.v));
    const caughtUp = all.length
      ? "You've watched every saved video. New ones will wait here."
      : "No videos yet. They land here after a channel is checked.";
    return html`
      ${feedShelf("votubeNewTitle", "Unwatched videos", fresh, feedNewLimit, "new", caughtUp)}
      ${seen.length ? feedShelf("votubeSeenTitle", "Watched", seen, feedSeenLimit, "seen", "") : ""}`;
  }
  function doFeedRefresh() {
    runFetch(visibleChannels(), navToken, "Feed refreshed", { fresh: true });
  }

  VS.views.votube = {
    title: () => "VoTube",

    start(params) {
      navToken += 1;
      seedDefaults();
      const q = new URLSearchParams((params && params.query) || "").get("list");
      feedList = q || "all";
      fetching = false;
      feedAutoTried = false;
      restoreFeed = (lastView === "votubeChannel" || lastView === "votubeWatch") && feedScroll > 0;
      // Coming back from a video keeps the shelves as long as they were,
      // so the scroll lands on the same card; a fresh visit starts short.
      if (!restoreFeed) { feedNewLimit = FEED_STEP; feedSeenLimit = FEED_STEP / 2; }
      closeDialogs(true);
    },

    render() {
      const allCh = channels();
      const allLists = lists();
      if (feedList !== "all" && !allLists.some((l) => l.id === feedList)) feedList = "all";
      const shown = feedList === "all" ? allCh : allCh.filter((c) => c.listIds.includes(feedList));
      const currentName = feedList === "all" ? "" : listName(feedList);
      // First run: channels exist but nothing has been read yet, so the
      // online ask belongs in the feed body — never twice on one screen.
      const noVideosYet = allCh.length > 0 && shown.length > 0 &&
        shown.every((c) => !videosOf(c.id).length) && !fetching;
      let content = "";
      // When an empty state already carries the explanation (ask/off/
      // offline/off-list), the global status line would only repeat it.
      let hideStatus = false;

      if (!allCh.length) {
        content = html`
          <div class="empty votube-empty">
            <h2>No channels yet.</h2>
            <p>Add a channel and its newest videos will wait here.</p>
            <button class="btn btn-primary" type="button" data-action="votube-add-open">Add a channel</button>
          </div>`;
      } else if (feedList !== "all" && !shown.length) {
        hideStatus = true;
        content = html`
          <div class="empty votube-empty">
            <h2>Nothing in <bdi dir="auto">${currentName}</bdi> yet.</h2>
            <p>Add a channel and it joins this list.</p>
            <button class="btn btn-primary" type="button" data-action="votube-add-open">Add a channel</button>
          </div>`;
      } else if (noVideosYet) {
        hideStatus = true;
        if (undecided()) {
          content = showAsk("feed")
            ? askPanel("feed", { card: true })
            : html`
              <div class="votube-permission-note">
                <h2>VoTube is not reading your channels.</h2>
                <p>Their newest videos will appear here when it can. Nothing has been sent.</p>
                <button class="btn btn-primary" type="button" data-action="votube-ask-allow" data-context="feed">Allow and check</button>
              </div>`;
        } else if (!enabled()) {
          content = html`
            <div class="empty system-state votube-empty">
              <h2>VoTube is off.</h2>
              <p>Turn it on in Settings to check your channels.</p>
              <a class="btn btn-primary" href="#/settings">Open Settings</a>
            </div>`;
        } else if (typeof navigator !== "undefined" && navigator.onLine === false) {
          content = html`
            <div class="empty system-state votube-empty">
              <h2>No connection yet.</h2>
              <p>Your channels are saved on this device.</p>
              <button class="btn btn-primary" type="button" data-action="votube-refresh">Try again</button>
            </div>`;
        } else {
          content = feedBody(shown);
        }
      } else {
        content = feedBody(shown);
      }

      return html`
        <div class="page votube-page view-enter">
          <header class="page-head votube-masthead">
            <div class="page-head-copy"><h1>VoTube</h1></div>
            ${allCh.length ? html`
              <div class="page-head-actions votube-masthead-actions">
                <button class="icon-btn" type="button" data-action="votube-refresh" aria-label="Check for new videos" title="Check for new videos" ${!shown.length || fetching ? VS.raw("disabled") : ""}>${icon("refresh")}</button>
                <button class="btn btn-tonal" type="button" data-action="votube-add-open">${icon("plus", "icon-sm")}<span>Add channel</span></button>
              </div>` : ""}
          </header>
          ${showAsk("feed") && !noVideosYet ? askPanel("feed") : ""}

          ${allCh.length ? channelStrip(shown) : ""}
          ${allCh.length ? listBar(allLists) : ""}
          ${allCh.length && !hideStatus ? statusLine(shown, [], true) : ""}

          ${content}
        </div>`;
    },

    mount(root) {
      wireAvatars(root);
      wireScrollFades(root);
      if (focusVideoAfter) {
        const link = root.querySelector('.votube-card[data-video="' + escSel(focusVideoAfter) + '"] .votube-card-link');
        focusVideoAfter = "";
        if (link) link.focus({ preventScroll: true });
      }
      if (restoreFeed) {
        restoreFeed = false;
        restoreScrollTo(feedScroll);
      }
      if (!feedAutoTried) {
        feedAutoTried = true;
        // Channels (pending or UC) with nothing saved yet: check just
        // those, one by one, only when VoTube is already on.
        if (enabled() && !fetching) {
          const targets = visibleChannels().filter(needsCheck);
          if (targets.length) runFetch(targets, navToken, null);
        }
      }
    },

    leave() {
      feedScroll = window.scrollY;
      navToken += 1;
      lastView = "votube";
      fetching = false;
      closeDialogs(true);
      unwireScrollFades();
    },

    actions: {
      ...sheetActions,
      "votube-list-filter"(el) {
        feedList = el.dataset.value || "all";
        if (VS.replaceAddress && !inSplit()) VS.replaceAddress(feedHref());
        restoreFeed = false;
        feedNewLimit = FEED_STEP;
        feedSeenLimit = FEED_STEP / 2;
        rerender();
        window.scrollTo(0, 0);
      },
      "votube-retry"(el) { retryChannel(el.dataset.id); },
      "votube-refresh"() {
        if (fetching) return;
        gateNetwork("feed", () => doFeedRefresh());
      },
      /* Show the next videos of a shelf and move focus to the first
         one revealed, so a keyboard learner carries on where they were. */
      "votube-feed-more"(el) {
        const which = el.dataset.value === "seen" ? "seen" : "new";
        const all = feedEntries(visibleChannels()).filter((e) => watchedOf(e.v) === (which === "seen"));
        const before = which === "seen" ? feedSeenLimit : feedNewLimit;
        const next = all[before];
        if (which === "seen") feedSeenLimit += FEED_STEP;
        else feedNewLimit += FEED_STEP;
        focusVideoAfter = next ? next.v.id : "";
        rerender();
      },
    },
  };

  /* ── Every channel ────────────────────────────────────────────── */
  let channelsQ = "";
  let channelsAutoTried = false;
  function channelMatches(ch, q) {
    const hay = [displayTitle(ch), ch.handle || "", ch.id]
      .concat(ch.listIds.map(listName))
      .join(" ")
      .toLowerCase();
    return hay.includes(q);
  }
  function channelRow(ch) {
    const title = displayTitle(ch);
    const vids = videosOf(ch.id);
    const latest = vids[0] || null;
    const stateWord = checkingChannels.has(ch.id)
      ? VS.t("Checking…")
      : failedChannels.has(ch.id)
        ? VS.t(failedCodes.get(ch.id) === "notfound" ? "Not found" : "Couldn't check")
        : latest
          ? VS.msg("Latest {when}", { when: relDateShort(latest.published) })
          : fetchedAtOf(ch)
            ? VS.t("No videos yet")
            : VS.t("Not checked yet");
    const listNames = ch.listIds.map(listName).filter(Boolean);
    const metaParts = [];
    if (listNames.length) metaParts.push(listNames.join(", "));
    metaParts.push(stateWord);
    // A day-old check is worth saying: the row must not look current
    // just because the rest of the page was checked today.
    const checkedAt = fetchedAtOf(ch);
    if (checkedAt && Date.now() - checkedAt > 24 * 60 * 60 * 1000) {
      metaParts.push(VS.msg("Checked {when}", { when: relDateShort(checkedAt) }));
    }
    return html`<li class="votube-chan-row${latest ? " has-latest" : ""}">
      ${channelTile(ch, "votube-initials")}
      <div class="votube-chan-main">
        <a class="votube-chan-link" href="${channelHref(ch.id)}"><bdi dir="auto">${title}</bdi></a>
        ${handleLine(ch, title)}
        <p class="votube-chan-meta"><bdi dir="auto">${metaParts.join(" · ")}</bdi></p>
      </div>
      ${latest ? html`
        <a class="votube-chan-thumb" href="${watchAddress(latest.id)}" aria-label="${VS.msg("Latest video: {title}", { title: latest.title })}">
          ${thumbImg(latest, true)}
          ${watchedOf(latest) ? "" : html`<span class="votube-new-dot" aria-hidden="true"></span>`}
        </a>` : ""}
      <div class="votube-chan-actions">
        ${failedChannels.has(ch.id) && enabled() ? html`<button class="icon-btn" type="button" data-action="votube-retry" data-id="${ch.id}" aria-label="${VS.msg("Retry checking {title}", { title })}" title="Retry">${icon("refresh", "icon-sm")}</button>` : ""}
        <button class="icon-btn" type="button" data-action="votube-remove-channel-row" data-id="${ch.id}" aria-label="${VS.msg("Remove {title}", { title })}" title="Remove">${icon("trash", "icon-sm")}</button>
      </div>
    </li>`;
  }
  function channelsRowsHtml() {
    const q = channelsQ.trim().toLowerCase();
    const all = channels();
    const shown = q ? all.filter((ch) => channelMatches(ch, q)) : all;
    if (q && !shown.length) {
      return html`<p class="votube-section-state">No channels match “${channelsQ.trim()}”.</p>`;
    }
    return html`<ul class="votube-channels-list">${shown.map(channelRow)}</ul>`;
  }
  /* Typing repaints only the list wrap, never the page: the search
     field (and its focus) lives outside it. With no query a full
     render is safe and keeps the tools row honest (Clear button). */
  function repaintChannelsList() {
    if (!VS.app || VS.app.current() !== "votubeChannels") return;
    if (channelsQ.trim()) {
      const wrap = VS.$("[data-channels-list]");
      if (wrap) { wrap.innerHTML = String(channelsRowsHtml()); return; }
    }
    rerender();
  }
  async function autoCheckChannels() {
    if (fetching || !enabled()) return;
    const tk = navToken;
    const targets = channels().filter(needsCheck);
    if (!targets.length) return;
    fetching = true;
    try {
      await checkList(targets, {}, repaintChannelsList, () => tk === navToken);
    } finally {
      fetching = false;
    }
    if (tk === navToken) repaintChannelsList();
  }

  VS.views.votubeChannels = {
    title: () => "Your channels",

    start() {
      navToken += 1;
      seedDefaults();
      fetching = false;
      channelsAutoTried = false;
      closeDialogs(true);
    },

    render() {
      const all = channels();
      const allLists = lists();
      const content = !all.length
        ? html`
          <div class="empty votube-empty">
            <h2>No channels yet.</h2>
            <p>Add a channel and its newest videos will wait here.</p>
            <button class="btn btn-primary" type="button" data-action="votube-add-open">Add a channel</button>
          </div>`
        : html`
          <div class="votube-channels-tools">
            <div class="field votube-channels-search">
              <span class="sr-only">Search your channels</span>
              <input data-channels-search type="search" inputmode="search" autocomplete="off" spellcheck="false"
                value="${channelsQ}" placeholder="Search channels" aria-label="Search your channels">
              ${channelsQ ? html`<button class="icon-btn" type="button" data-action="votube-channels-clear" aria-label="Clear search" title="Clear search">${icon("x", "icon-sm")}</button>` : ""}
            </div>
            <button class="chip" type="button" data-action="votube-lists-open">${icon("folder", "icon-sm")}<span>${VS.t(allLists.length ? "Lists" : "New list")}</span></button>
          </div>
          <div class="votube-channels-list-wrap" data-channels-list>${channelsRowsHtml()}</div>`;
      const ask = showAsk("channels");
      return html`
        <div class="page votube-page view-enter">
          <a class="votube-back" href="${feedHref()}">${icon("arrow-left", "icon-sm")}<span>VoTube</span></a>
          <header class="page-head votube-masthead">
            <div class="page-head-copy"><h1>Your channels</h1></div>
            ${all.length ? html`
              <div class="page-head-actions votube-masthead-actions">
                <button class="btn btn-tonal" type="button" data-action="votube-add-open">${icon("plus", "icon-sm")}<span>Add channel</span></button>
              </div>` : ""}
          </header>
          ${ask ? askPanel("channels") : ""}
          ${all.length && !ask ? statusLine(all, [], true) : ""}
          ${content}
        </div>`;
    },

    mount(root) {
      wireAvatars(root);
      const input = root.querySelector("[data-channels-search]");
      if (input) {
        input.addEventListener("input", () => {
          channelsQ = input.value;
          repaintChannelsList();
          if (!channelsQ.trim()) {
            const again = VS.$("[data-channels-search]");
            if (again && document.activeElement !== again) again.focus();
          }
        });
      }
      if (!channelsAutoTried) {
        channelsAutoTried = true;
        autoCheckChannels();
      }
    },

    leave() {
      navToken += 1;
      lastView = "votubeChannels";
      fetching = false;
      closeDialogs(true);
    },

    actions: {
      ...sheetActions,
      "votube-retry"(el) { retryChannel(el.dataset.id); },
      "votube-remove-channel-row"(el) {
        removeChannelWithUndo(channelById(el.dataset.id), () => rerender());
      },
      "votube-channels-clear"() {
        channelsQ = "";
        repaintChannelsList();
        const input = VS.$("[data-channels-search]");
        if (input) input.focus();
      },
    },
  };

  /* ── One channel ──────────────────────────────────────────────── */
  function doChannelRefresh() {
    const ch = channelById(currentChannelId);
    if (ch) runFetch([ch], navToken, null, { fresh: true });
  }
  async function removeChannelWithUndo(ch, after) {
    if (!ch || typeof VS.confirm !== "function") return;
    const title = displayTitle(ch);
    const yes = await VS.confirm({
      title: "Remove “" + title + "” from VoTube?",
      body: "Its videos and watched marks go with it. Nothing on YouTube changes.",
      confirmLabel: "Remove channel",
      tone: "remove", icon: "screen",
    });
    if (!yes) return;
    const snap = storeCall("votubeRemoveChannel", ch.id);
    if (snap && VS.toast) {
      VS.toast("Channel removed", {
        label: "Undo",
        run() { storeCall("votubeRestoreChannel", snap); rerender(); },
      });
    }
    if (after) after();
  }

  VS.views.votubeChannel = {
    title: () => "Channel",
    contentTitle: (p) => {
      const ch = channelById(channelIdForView((p && p.id) || currentChannelId));
      return ch && displayTitle(ch);
    },

    start(p) {
      navToken += 1;
      seedDefaults();
      const rawId = decode((p && p.id) || "");
      const nextId = channelIdForView(rawId);
      if (nextId !== rawId && VS.replaceAddress && !inSplit()) VS.replaceAddress(channelHref(nextId));
      // The filter belongs to one channel; coming back from one of its
      // videos keeps it, opening another channel starts at All.
      if (nextId !== currentChannelId || lastView !== "votubeWatch") channelFilter = "all";
      currentChannelId = nextId;
      fetching = false;
      channelAutoTried = false;
      restoreChannel = lastView === "votubeWatch" && channelScroll > 0 && channelScrollId === currentChannelId;
      closeDialogs(true);
    },

    render(p) {
      const ch = channelById(currentChannelId || (p && p.id));
      if (!ch) {
        return html`
          <div class="page votube-page view-enter">
            <div class="empty system-state votube-empty">
              <h1>Channel not found</h1>
              <p>This channel is not in VoTube on this device. It may have been removed, or the link is wrong.</p>
              <a class="btn btn-primary" href="${feedHref()}">Back to VoTube</a>
            </div>
          </div>`;
      }
      currentChannelId = ch.id;
      const vids = videosOf(ch.id);
      const title = displayTitle(ch);
      const fresh = vids.filter((v) => !watchedOf(v));
      const seen = vids.length - fresh.length;
      const shorts = vids.filter((v) => v.short).length;
      // Shorts is a filter only when the channel has both kinds.
      const filters = [
        { id: "all", label: "All", n: vids.length },
        { id: "new", label: "Unwatched", n: fresh.length },
        { id: "watched", label: "Watched", n: seen },
      ];
      if (shorts && shorts < vids.length) filters.push({ id: "shorts", label: "Shorts", n: shorts });
      if (!filters.some((f) => f.id === channelFilter)) channelFilter = "all";
      const pick = {
        all: () => vids,
        new: () => fresh,
        watched: () => vids.filter((v) => watchedOf(v)),
        shorts: () => vids.filter((v) => v.short),
      }[channelFilter];
      const picked = pick();
      const ytUrl = String(vtCall("channelUrl", ch) || "");
      const handle = handleText(ch.handle);
      const facts = [];
      if (handle && handle !== title) facts.push(handle);
      if (vids.length) facts.push(VS.uiCount(vids.length, "video"));
      const showOffline = typeof navigator !== "undefined" && navigator.onLine === false;
      const passiveLine = showOffline
        ? "Offline. Showing saved videos."
        : !enabled() && !undecided()
          ? "VoTube is off. Showing saved videos."
          : "";

      const stateLine = checkingChannels.has(ch.id)
        ? html`<p class="votube-section-state" role="status">Checking this channel…</p>`
        : failedChannels.has(ch.id)
          ? html`<p class="votube-section-state">${failedCopy(failedCodes.get(ch.id))}${/^p[@~]/.test(ch.id) ? " Tip: add its UC ID instead." : ""}${enabled() ? html` <button class="btn btn-quiet" type="button" data-action="votube-retry" data-id="${ch.id}">Retry</button>` : ""}</p>`
          : "";
      const filterEmpty = {
        new: "You've watched everything from this channel.",
        watched: "Nothing watched yet.",
        shorts: "No Shorts saved.",
      }[channelFilter] || "";
      const videos = vids.length
        ? html`
          <section class="votube-shelf votube-chan-videos" aria-labelledby="votubeChanVideosTitle">
            <h2 class="sr-only" id="votubeChanVideosTitle">Videos</h2>
            <div class="chip-row votube-chips" role="group" aria-label="Show videos" data-scroll-fade>
              ${filters.map((f) => html`<button class="chip" type="button" data-action="votube-channel-filter" data-value="${f.id}" aria-pressed="${channelFilter === f.id}">${VS.t(f.label)}<span class="chip-n">${f.n}</span></button>`)}
            </div>
            ${picked.length
              ? html`<div class="votube-grid">${picked.map((v) => videoCard(v))}</div>`
              : html`<p class="votube-section-note">${filterEmpty} <button class="btn btn-quiet" type="button" data-action="votube-channel-filter" data-value="all">Show all videos</button></p>`}
          </section>`
        : fetchedAtOf(ch)
          ? html`
            <div class="empty votube-empty">
              <h2>No videos yet.</h2>
              <p>When this channel posts a video, it will wait here.</p>
              <button class="btn btn-quiet" type="button" data-action="votube-channel-refresh">${icon("refresh", "icon-sm")}<span>Check again</span></button>
            </div>`
          : "";

      return html`
        <div class="page votube-page view-enter">
          <a class="votube-back" href="${feedHref()}">${icon("arrow-left", "icon-sm")}<span>VoTube</span></a>
          <header class="votube-chan-head">
            ${channelTile(ch, "votube-tile-xl")}
            <div class="votube-chan-head-copy">
              <h1 class="votube-channel-title"><bdi dir="auto">${title}</bdi></h1>
              ${facts.length ? html`<p class="votube-chan-facts">${facts.map((f, i) => html`${i ? html`<span aria-hidden="true"> · </span>` : ""}<span><bdi dir="auto">${f}</bdi></span>`)}</p>` : ""}
            </div>
            <div class="votube-channel-actions">
              <button class="btn btn-tonal" type="button" data-action="votube-channel-lists-open" data-id="${ch.id}">${icon("folder", "icon-sm")}<span>Lists</span></button>
              <button class="icon-btn" type="button" data-action="votube-channel-refresh" aria-label="Check this channel for new videos" title="Check for new videos" ${fetching ? VS.raw("disabled") : ""}>${icon("refresh")}</button>
              ${ytUrl ? html`<a class="icon-btn" href="${ytUrl}" target="_blank" rel="noopener" aria-label="On YouTube" title="On YouTube">${icon("external")}</a>` : ""}
              <button class="icon-btn votube-remove" type="button" data-action="votube-remove-channel" aria-label="Remove channel" title="Remove channel">${icon("trash")}</button>
            </div>
          </header>
          ${showAsk("channel") ? askPanel("channel", { variant: "check" }) : ""}
          ${passiveLine ? html`<p class="votube-status" role="status">${passiveLine}</p>` : ""}
          ${stateLine}
          ${videos}
        </div>`;
    },

    mount(root) {
      wireAvatars(root);
      wireScrollFades(root);
      if (restoreChannel) {
        restoreChannel = false;
        restoreScrollTo(channelScroll);
      }
      if (!channelAutoTried) {
        channelAutoTried = true;
        const ch = channelById(currentChannelId);
        if (ch && enabled() && !fetching && needsCheck(ch)) {
          runFetch([ch], navToken, null);
        }
      }
    },

    leave() {
      channelScroll = window.scrollY;
      channelScrollId = currentChannelId;
      navToken += 1;
      lastView = "votubeChannel";
      fetching = false;
      closeDialogs(true);
      unwireScrollFades();
    },

    actions: {
      ...sheetActions,
      "votube-channel-refresh"() {
        if (fetching) return;
        gateNetwork("channel", () => doChannelRefresh());
      },
      "votube-retry"(el) { retryChannel(el.dataset.id); },
      "votube-channel-filter"(el) {
        const v = el.dataset.value;
        channelFilter = ["all", "new", "watched", "shorts"].includes(v) ? v : "all";
        rerender();
      },
      "votube-remove-channel"() {
        const ch = channelById(currentChannelId);
        removeChannelWithUndo(ch, () => {
          /* In split view the feed is this pane's own page: go there
             without leaving the pair (the other pane stays put). */
          const kept = inSplit() && VS.views.split && VS.views.split.goBasePath &&
            VS.views.split.goBasePath("votube", feedHref().replace(/^#\//, ""));
          if (!kept) location.hash = feedHref();
        });
      },
    },
  };

  /* ── One video ────────────────────────────────────────────────── */
  /* The toggle, plus the way out to YouTube itself while the facade or
     the player stands. The unplayable and off branches already carry
     their own primary link, so the quiet one joins only these two. */
  /* Descriptions are someone else's text: the only markup they ever
     get is the links linkify picks out of them. Everything else goes
     through html`` as escaped plain strings — never raw. A URL match
     sheds trailing sentence punctuation and unbalanced closing
     parens back into the text that follows it, and only http(s)
     protocols become links, so "javascript:…" stays inert text. */
  /* Timestamps in plain text only (URLs are tokenized first, so a
     "1:23" inside a link never becomes a button): m:ss or h:mm:ss,
     parts validated (seconds — and minutes in the three-part form —
     under 60), so 12:99 and 3:5 stay plain text and partials like
     12:345 never match at all through the word boundaries. */
  function timestampPieces(seg, canSeek) {
    const parts = [];
    const tsRe = /\b(\d{1,2}):(\d{2})(?::(\d{2}))?\b/g;
    let last = 0;
    let m;
    while ((m = tsRe.exec(seg)) !== null) {
      let secs;
      if (m[3] !== undefined) {
        const h = +m[1], mins = +m[2], s = +m[3];
        if (mins >= 60 || s >= 60) continue;
        secs = h * 3600 + mins * 60 + s;
      } else {
        const mins = +m[1], s = +m[2];
        if (s >= 60) continue;
        secs = mins * 60 + s;
      }
      if (!Number.isInteger(secs) || secs < 0 || secs > 86400) continue;
      if (m.index > last) parts.push(seg.slice(last, m.index));
      if (canSeek) {
        parts.push(html`<button type="button" class="votube-timestamp" data-action="votube-seek" data-seconds="${secs}" aria-label="Play from ${m[0]}">${m[0]}</button>`);
      } else {
        /* The player cannot seek here (Off, undecided, unplayable):
           a timestamp that looks pressable but does nothing is a
           dead control, so it stays plain text. */
        parts.push(m[0]);
      }
      last = m.index + m[0].length;
    }
    if (last < seg.length) parts.push(seg.slice(last));
    return parts;
  }
  function linkifyDescription(text, canSeek) {
    const parts = [];
    const urlRe = /https?:\/\/[^\s<>"']+/g;
    let last = 0;
    let m;
    const countChar = (s, c) => s.split(c).length - 1;
    while ((m = urlRe.exec(text)) !== null) {
      if (m.index > last) parts.push(...timestampPieces(text.slice(last, m.index), canSeek));
      let url = m[0];
      let tail = "";
      for (;;) {
        const ch = url.slice(-1);
        if (/[.,;:!?]/.test(ch)) { tail = ch + tail; url = url.slice(0, -1); continue; }
        if (ch === ")" && countChar(url, ")") > countChar(url, "(")) { tail = ")" + tail; url = url.slice(0, -1); continue; }
        break;
      }
      let valid = false;
      try {
        const u = new URL(url);
        valid = u.protocol === "http:" || u.protocol === "https:";
      } catch (e) { valid = false; }
      if (valid && url) parts.push(html`<a href="${url}" target="_blank" rel="noopener">${url}</a>`);
      else if (url) parts.push(url);
      if (tail) parts.push(...timestampPieces(tail, canSeek));
      last = m.index + m[0].length;
    }
    if (last < text.length) parts.push(...timestampPieces(text.slice(last), canSeek));
    return parts;
  }
  /* The description box, as on a video page: when it was posted on top,
     then the text. A long text opens folded to a few lines with Show
     more (in place, no re-render, so a playing video keeps playing). */
  const DESC_FOLD_CHARS = 320;
  function descriptionSection(video) {
    const text = String(video.description || "");
    const abs = absDate(video.published);
    // Blank lines make paragraphs; each carries its own direction so
    // an Arabic-first paragraph reads RTL even in a Latin-led text.
    // Single newlines stay line breaks via pre-wrap on the paragraph.
    const paras = text.split(/\n\s*\n/).map((s) => s.trim()).filter(Boolean);
    const lines = text.split("\n").filter((l) => l.trim()).length;
    const folded = text.length > DESC_FOLD_CHARS || lines > 5;
    /* A timestamp is a player control; it only becomes one when the
       player here can actually seek. */
    const canSeek = enabled() && playerState !== "unplayable";
    return html`
      <section class="votube-desc-section" aria-labelledby="votubeDescTitle">
        <h2 class="sr-only" id="votubeDescTitle">About this video</h2>
        <p class="votube-desc-meta">
          <span ${abs ? VS.raw('title="' + VS.escape(abs) + '"') : ""}>${relDate(video.published)}</span>
          ${video.short ? html`<span class="votube-short-chip">Short</span>` : ""}
        </p>
        ${paras.length ? html`
          <div class="votube-desc-body${folded ? " is-folded" : ""}" id="votubeDescBody">
            ${paras.map((p) => html`<p class="votube-desc" dir="auto">${linkifyDescription(p, canSeek)}</p>`)}
          </div>
          ${folded ? html`<button class="btn btn-quiet votube-desc-toggle" type="button" data-action="votube-desc-toggle" aria-expanded="false" aria-controls="votubeDescBody">Show more</button>` : ""}`
        : html`<p class="votube-desc votube-desc-none">No description.</p>`}
      </section>`;
  }
  function watchActionsRow(video, watched) {
    const showOutside = playerState === "playing" || (playerState === "idle" && enabled());
    return html`
      <div class="votube-watch-actions">
        <button class="btn btn-quiet votube-watch-toggle" type="button" data-action="votube-toggle-watched" data-id="${video.id}" aria-pressed="${watched}">${watched ? html`${icon("check", "icon-sm")}<span>Watched</span>` : html`<span>Mark watched</span>`}</button>
        <a class="btn btn-quiet" href="#/shadow/${video.id}">${icon("repeat", "icon-sm")}<span>Shadow this video</span></a>
        ${showOutside ? html`<a class="btn btn-quiet" href="${externalWatchUrl(video.id)}" target="_blank" rel="noopener">${icon("external", "icon-sm")}<span>Watch on YouTube</span></a>` : ""}
      </div>`;
  }
  /* The facade and the iframe share one builder so a timestamp seek
     can swap just the player container (no re-render, focus stays on
     the pressed timestamp). The tap that starts playback is the
     learner pressing play, so autoplay joins the embed URL only
     then — never on load; a seek adds start=<seconds> the same way. */
  function iframeMarkup(video, secs) {
    const base = String(vtCall("embedUrl", video.id) || "");
    if (!base) {
      return html`
        <div class="votube-player-off">
          <p>This video can't play inside VoTube.</p>
          <a class="btn btn-primary" href="${externalWatchUrl(video.id)}" target="_blank" rel="noopener">${icon("external", "icon-sm")}<span>Watch on YouTube</span></a>
        </div>`;
    }
    const sep = base.includes("?") ? "&" : "?";
    const src = base + sep + (secs > 0 ? "start=" + secs + "&" : "") + "autoplay=1";
    return html`
      <div class="votube-player-box">
        <iframe class="votube-embed" src="${src}" title="Video player: ${video.title}"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
          allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe>
      </div>`;
  }
  /* Keep a playing embed alive across re-renders: the shell (app.js)
     and the split panes take the iframe node before repainting and put
     it back where the new markup placed an identical one (same video,
     same start), so the video never restarts for an action that only
     happened next to it — Enter in the wallet, a toast's Undo, a pane
     swap. A different src (another video, a seek) still loads fresh. */
  VS._embedKeep = {
    take(root) {
      return root && root.querySelector ? root.querySelector("iframe.votube-embed") : null;
    },
    put(root, node) {
      if (!root || !node || !root.querySelector) return;
      const fresh = root.querySelector("iframe.votube-embed");
      if (fresh && fresh !== node && fresh.getAttribute("src") === node.getAttribute("src")) fresh.replaceWith(node);
    },
  };
  function facadeMarkup(video) {
    let facadeImg = "";
    if (canThumb()) {
      const url = vtCall("thumbUrl", video.id);
      if (url) facadeImg = html`<img class="votube-player-img" src="${String(url)}" alt="" width="480" height="360">`;
    }
    return html`
      <button type="button" class="votube-player" data-action="votube-play">
        ${facadeImg || html`<span class="votube-player-placeholder" aria-hidden="true">${icon("screen")}</span>`}
        <span class="votube-play-tile" aria-hidden="true">${icon("play")}</span>
        <span class="sr-only">Play: ${video.title}</span>
      </button>`;
  }
  /* secs == null renders the facade; any number renders the iframe. */
  function playerMarkup(video, secs) {
    return secs == null ? facadeMarkup(video) : iframeMarkup(video, secs);
  }
  function playerBlock(video) {
    if (playerState === "playing") {
      return iframeMarkup(video, 0);
    }
    if (playerState === "unplayable") {
      return html`
        <div class="votube-player-off">
          <p>This video can't play inside VoTube.</p>
          <a class="btn btn-primary" href="${externalWatchUrl(video.id)}" target="_blank" rel="noopener">${icon("external", "icon-sm")}<span>Watch on YouTube</span></a>
        </div>`;
    }
    if (enabled()) {
      return facadeMarkup(video);
    }
    if (undecided()) {
      return html`
        <div class="votube-player-off">
          <p>VoTube is off for now. Turn it on to play here.</p>
          ${showAsk("watch") ? askPanel("watch") : ""}
          <a class="btn btn-tonal" href="${externalWatchUrl(video.id)}" target="_blank" rel="noopener">${icon("external", "icon-sm")}<span>Watch on YouTube</span></a>
        </div>`;
    }
    return html`
      <div class="votube-player-off">
        <p>VoTube is off. Turn it on in Settings to watch here.</p>
        <a class="btn btn-primary" href="#/settings">Open Settings</a>
        <a class="btn btn-tonal" href="${externalWatchUrl(video.id)}" target="_blank" rel="noopener">${icon("external", "icon-sm")}<span>Watch on YouTube</span></a>
      </div>`;
  }
  /* Up next: this channel's next unwatched videos (or, once all are
     watched, its other recent ones), then the newest unwatched video of
     each other channel, named. Beside the video from 1024px, under it
     below. Nothing here plays on its own. */
  function upNextGroups(found) {
    const { channel, video } = found;
    const rest = videosOf(channel.id).filter((v) => v.id !== video.id);
    const restFresh = rest.filter((v) => !watchedOf(v));
    const same = (restFresh.length ? restFresh : rest).slice(0, 4);
    const others = channels()
      .filter((c) => c.id !== channel.id)
      .map((c) => ({ c, v: leadOf(videosOf(c.id)) }))
      .filter((e) => e.v && e.v.id !== video.id)
      .sort((a, b) => byPublishedDesc(a.v, b.v))
      .slice(0, 4);
    if (!same.length && !others.length) return "";
    const chTitle = displayTitle(channel);
    return html`
      <aside class="votube-upnext" aria-label="Up next">
        ${same.length ? html`
          <section class="votube-upnext-group" aria-labelledby="votubeUpTitle">
            <h2 class="votube-upnext-title" id="votubeUpTitle">${VS.raw(VS.msg(restFresh.length ? "Up next from {channel}" : "More from {channel}", {
              channel: '<bdi dir="auto">' + VS.escape(chTitle) + "</bdi>",
            }))}</h2>
            ${same.map((v) => miniCard(v))}
            ${rest.length > same.length ? html`<a class="votube-more" href="${channelHref(channel.id)}"><span>All saved videos</span>${icon("arrow-right", "icon-sm")}</a>` : ""}
          </section>` : ""}
        ${others.length ? html`
          <section class="votube-upnext-group" aria-labelledby="votubeUpAllTitle">
            <h2 class="votube-upnext-title" id="votubeUpAllTitle">From your other channels</h2>
            ${others.map((e) => miniCard(e.v, e.c))}
          </section>` : ""}
      </aside>`;
  }


  VS.views.votubeWatch = {
    title: () => "Watch",
    contentTitle: (p) => {
      const found = findVideo((p && p.id) || currentVideoId);
      return found && found.video.title;
    },

    start(p) {
      navToken += 1;
      seedDefaults();
      currentVideoId = decode((p && p.id) || "");
      playerState = "idle";
      focusPlayerAfter = false;
      playableCheckedFor = "";
      closeDialogs(true);
    },

    render(p) {
      const found = findVideo(currentVideoId || (p && p.id));
      if (!found) {
        const wanted = String(currentVideoId || (p && p.id) || "");
        const validId = /^[0-9A-Za-z_-]{11}$/.test(wanted);
        return html`
          <div class="page votube-page view-enter">
            <div class="empty system-state votube-empty">
              <h1>Video not found</h1>
              <p>This video isn't in your saved channel videos on this device.</p>
              <div class="empty-actions">
                <a class="btn btn-primary" href="${feedHref()}">Back to VoTube</a>
                ${validId ? html`<a class="btn btn-tonal" href="${externalWatchUrl(wanted)}" target="_blank" rel="noopener">${icon("external", "icon-sm")}<span>Watch on YouTube</span></a>` : ""}
                <a class="btn btn-quiet" href="#/library">Go to your library</a>
              </div>
            </div>
          </div>`;
      }
      const { channel, video } = found;
      currentVideoId = video.id;
      const watched = watchedOf(video);
      const chTitle = displayTitle(channel);
      const chHandle = handleText(channel.handle);
      return html`
        <div class="page votube-page votube-watch-page view-enter">
          <a class="votube-back" href="${channelHref(channel.id)}">${icon("arrow-left", "icon-sm")}<span>${VS.raw(VS.msg("Back to {channel}", { channel: '<bdi dir="auto">' + VS.escape(chTitle) + "</bdi>" }))}</span></a>
          <div class="votube-watch">
            <div class="votube-watch-main">
              <div class="votube-stage" data-votube-player>${playerBlock(video)}</div>
              <p class="sr-only" role="status" data-votube-seek-status></p>
              <h1 class="votube-watch-title"><bdi dir="auto">${video.title}</bdi></h1>
              <div class="votube-watch-bar">
                <a class="votube-watch-channel" href="${channelHref(channel.id)}">
                  ${channelTile(channel, "votube-tile-md")}
                  <span class="votube-watch-channel-copy">
                    <span class="votube-watch-channel-name"><bdi dir="auto">${chTitle}</bdi></span>
                    ${chHandle && chHandle !== chTitle ? html`<span class="votube-watch-channel-sub"><bdi dir="auto">${chHandle}</bdi></span>` : ""}
                  </span>
                </a>
                ${watchActionsRow(video, watched)}
              </div>
              ${descriptionSection(video)}
            </div>
            ${upNextGroups(found)}
          </div>
        </div>`;
    },

    mount(root) {
      if (focusPlayerAfter) {
        focusPlayerAfter = false;
        const embed = root && root.querySelector("iframe.votube-embed");
        if (embed) embed.focus();
      }
      // A folded description opens when keyboard focus reaches inside it
      // (a link or a timestamp), so nothing focused is ever hidden.
      const descBody = root && root.querySelector("#votubeDescBody");
      if (descBody) {
        descBody.addEventListener("focusin", () => {
          const btn = root.querySelector(".votube-desc-toggle");
          if (btn && btn.getAttribute("aria-expanded") !== "true") btn.click();
        });
      }
      // One embeddability check on arrival, only when VoTube is on and
      // the device is online. A false answer swaps the facade for the
      // way out; null keeps the facade standing.
      if (!enabled() || playerState !== "idle" || playableCheckedFor === currentVideoId) return;
      const api = vtApi();
      if (!api || typeof api.playable !== "function") return;
      if (typeof navigator !== "undefined" && navigator.onLine === false) return;
      const found = findVideo(currentVideoId);
      if (!found) return;
      playableCheckedFor = currentVideoId;
      const tk = navToken;
      const vid = currentVideoId;
      let pending;
      try { pending = api.playable(vid); } catch (e) { return; }
      Promise.resolve(pending).then((res) => {
        if (tk !== navToken || currentVideoId !== vid) return;
        if (res === false) {
          playerState = "unplayable";
          rerender();
        }
      }).catch(() => { /* an unanswered check keeps the facade */ });
    },

    leave() {
      navToken += 1;
      lastView = "votubeWatch";
      playerState = "idle";
      playableCheckedFor = "";
      closeDialogs(true);
    },

    actions: {
      ...sheetActions,
      "votube-play"() {
        playerState = "playing";
        // The button that was pressed disappears with the facade; the
        // player takes the keyboard place it held.
        focusPlayerAfter = true;
        rerender();
      },
      "votube-seek"(el) {
        const secs = parseInt(el.dataset.seconds, 10);
        if (!Number.isInteger(secs) || secs < 0 || secs > 86400) return;
        if (playerState === "unplayable" || !enabled()) return;
        const found = findVideo(currentVideoId);
        if (!found) return;
        const wrap = VS.$("[data-votube-player]");
        if (!wrap) return;
        // Swap only the player container — no re-render, so the
        // pressed timestamp keeps its focus. No YouTube API:
        // pointing the iframe at ?start= reloads it at the moment,
        // with no extra script for the app to load or trust.
        wrap.innerHTML = String(playerMarkup(found.video, secs));
        playerState = "playing";
        const reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        wrap.scrollIntoView({ block: "nearest", behavior: reduced ? "auto" : "smooth" });
        const status = VS.$("[data-votube-seek-status]");
        if (status) status.textContent = "Playing from " + String(el.textContent || "").trim();
      },
      "votube-desc-toggle"(el) {
        const body = VS.$("#votubeDescBody");
        if (!body) return;
        const open = el.getAttribute("aria-expanded") !== "true";
        body.classList.toggle("is-folded", !open);
        el.setAttribute("aria-expanded", String(open));
        el.textContent = open ? "Show less" : "Show more";
      },
      "votube-toggle-watched"(el) {
        const found = findVideo(el.dataset.id || currentVideoId);
        if (!found) return;
        const next = !watchedOf(found.video);
        storeCall("votubeMarkWatched", found.video.id, next);
        // Update in place: a re-render would drop the keyboard focus
        // from the toggle the learner just used.
        el.setAttribute("aria-pressed", String(next));
        el.innerHTML = String(next
          ? html`${icon("check", "icon-sm")}<span>Watched</span>`
          : html`<span>Mark watched</span>`);
      },
    },
  };
})();
