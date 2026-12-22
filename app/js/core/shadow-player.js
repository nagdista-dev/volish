/* core/shadow-player.js — the Shadowing room's video player.
   ------------------------------------------------------------------
   A thin wrapper over YouTube's official IFrame Player API (no
   key): lazy-loads iframe_api the first time a room creates a
   player, then offers play/pause/seek/rate/time/state behind
   guards that are safe to call before the player is ready
   (intent is queued and applied on ready — a cue resets the
   playback rate to 1, so a chosen rate is re-applied there).
   Native captions stay off (cc_load_policy 0): the room renders
   its own chunk sheet, and two subtitle layers would fight.

   The views own the facade and the DOM around the player; this
   file owns only the player itself and its lifecycle. destroy()
   is deliberate and total: leaving the room frees the iframe. */
(function () {
  "use strict";

  const API_SRC = "https://www.youtube.com/iframe_api";
  const LOAD_TIMEOUT_MS = 8000;
  const RATES = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 2];

  let apiPromise = null;

  function load() {
    if (window.YT && window.YT.Player) return Promise.resolve(window.YT);
    if (apiPromise) return apiPromise;
    apiPromise = new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        apiPromise = null;
        reject(new Error("yt-api-timeout"));
      }, LOAD_TIMEOUT_MS);
      const prev = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = () => {
        clearTimeout(timer);
        if (typeof prev === "function") { try { prev(); } catch (e) { /* chaining must not break us */ } }
        resolve(window.YT);
      };
      const script = document.createElement("script");
      script.src = API_SRC;
      script.async = true;
      script.onerror = () => {
        clearTimeout(timer);
        apiPromise = null;
        reject(new Error("yt-api-load"));
      };
      (document.head || document.documentElement).appendChild(script);
    });
    return apiPromise;
  }

  function create(host, videoId, handlers) {
    const on = handlers || {};
    let player = null;
    let ready = false;
    let destroyed = false;
    let wantPlay = false;
    let pendingSeek = null;
    let pendingRate = null;

    const applyRate = (rate) => {
      if (!player) return;
      try {
        const rates = typeof player.getAvailablePlaybackRates === "function"
          ? player.getAvailablePlaybackRates() : null;
        if (!rates || !rates.length || rates.includes(rate)) player.setPlaybackRate(rate);
      } catch (e) { /* a rate the player refuses changes nothing */ }
    };

    load().then((YT) => {
      if (destroyed || !host || !document.contains(host)) return;
      const mount = document.createElement("div");
      host.appendChild(mount);
      try {
        player = new YT.Player(mount, {
          videoId: String(videoId || ""),
          playerVars: {
            enablejsapi: 1,
            /* Creation only ever follows a tap on the facade, so
               autoplay is the tap's own intent, never a surprise. */
            autoplay: 1,
            playsinline: 1,
            rel: 0,
            modestbranding: 1,
            cc_load_policy: 0,
          },
          events: {
            onReady: () => {
              ready = true;
              if (pendingSeek != null) { player.seekTo(pendingSeek, true); pendingSeek = null; }
              if (pendingRate != null) applyRate(pendingRate);
              if (wantPlay) { wantPlay = false; player.playVideo(); }
              if (typeof on.onReady === "function") on.onReady(api);
            },
            onStateChange: (e) => {
              if (typeof on.onState === "function") on.onState(e && e.data, api);
            },
            onError: (e) => {
              if (typeof on.onError === "function") on.onError(e && e.data, api);
            },
          },
        });
      } catch (e) {
        if (typeof on.onError === "function") on.onError("create", api);
      }
    }).catch((e) => {
      if (!destroyed && typeof on.onError === "function") on.onError("load", api);
    });

    const api = {
      play() {
        wantPlay = true;
        if (player && ready) player.playVideo();
      },
      pause() {
        wantPlay = false;
        if (player) { try { player.pauseVideo(); } catch (e) { /* not ready yet */ } }
      },
      seekTo(seconds) {
        const sec = Number(seconds);
        if (!Number.isFinite(sec) || sec < 0) return;
        if (player && ready) player.seekTo(sec, true);
        else pendingSeek = sec;
      },
      setRate(rate) {
        const r = Number(rate);
        if (!RATES.includes(r)) return;
        pendingRate = r;
        if (player && ready) applyRate(r);
      },
      getRate() {
        if (player && ready) {
          try { return player.getPlaybackRate(); } catch (e) { /* fall through */ }
        }
        return pendingRate != null ? pendingRate : 1;
      },
      getCurrentTime() {
        if (player && ready) {
          try { return player.getCurrentTime() || 0; } catch (e) { /* fall through */ }
        }
        return pendingSeek != null ? pendingSeek : 0;
      },
      /* YouTube states: -1 unstarted, 0 ended, 1 playing, 2 paused,
         3 buffering, 5 cued. */
      getState() {
        if (!player) return -1;
        try { return player.getPlayerState(); } catch (e) { return -1; }
      },
      destroy() {
        destroyed = true;
        wantPlay = false;
        if (player) { try { player.destroy(); } catch (e) { /* already gone */ } }
        player = null;
        ready = false;
        if (host) host.innerHTML = "";
      },
    };
    return api;
  }

  VS.shadowPlayer = { load, create, RATES };
})();
