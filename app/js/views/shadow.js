/* views/shadow.js — the Shadowing room.
   ------------------------------------------------------------------
      #/shadow              saved rooms + paste a YouTube link
      #/shadow/<video id>   one video: player, chunk sheet, modes

   The room is an Explore satellite like VoTube: no dock stop, no
   counts in the chrome. Nothing plays until the learner taps the
   facade; the player behind it is the official IFrame API player
   (core/shadow-player.js), created only from that tap. While it
   lives the page is never re-rendered — ticks and actions update
   their own nodes in place, because the iframe node the API
   built is not ours to move.

   Captions come from the reader worker (core/captions.js) or the
   learner's own subtitle file, are cut into chunks with a time
   per word, and are practised three ways: listen-and-read,
   repeat-the-chunk (tap any word to restart the video at that
   word and re-cut the loop from there), and shadow-along.
   Say it listens (core/listen.js hearPhrase) and marks the chunk
   word by word; a miss is evidence, never a grade.
   ------------------------------------------------------------------ */
(function () {
  "use strict";
  const { html, icon } = VS;

  const VIDEO_RE = /^[0-9A-Za-z_-]{11}$/;
  const SPEEDS = [0.5, 0.75, 1, 1.25, 1.5];
  const LOOPS = [1, 2, 3, 5];
  const GAPS = [0, 2, 4];
  const MODES = ["listen", "repeat", "along"];
  const WIN = 15;                 // transcript chunks kept on each side
  const TICK_MS = 250;
  const WORD_PREROLL = 0.2;       // tap-a-word starts just before the word

  const decode = (s) => { try { return decodeURIComponent(String(s || "")); } catch (e) { return String(s || ""); } };
  const storeApi = () => (VS.store && typeof VS.store.shadowVideos === "function" ? VS.store : null);
  const shadowSetting = () => {
    try {
      const s = VS.store && VS.store.settings ? VS.store.settings() : null;
      return s ? s.shadowOnline : undefined;
    } catch (e) { return undefined; }
  };
  const settingState = () => {
    const v = shadowSetting();
    return v === true ? "on" : v === "ask" ? "ask" : "off";
  };
  /* Thumbnails are a network product: no thumb URL is built unless
     the captions switch is on — the VoTube canThumb rule. */
  const canThumb = () => settingState() === "on";
  const thumbUrl = (id) => (canThumb() && VS.votube && typeof VS.votube.thumbUrl === "function"
    ? String(VS.votube.thumbUrl(id) || "") : "");
  const watchUrl = (id) => (VS.votube && typeof VS.votube.watchUrl(id) === "function"
    ? String(VS.votube.watchUrl(id) || "") : "https://www.youtube.com/watch?v=" + encodeURIComponent(id));
  const reducedMotion = () => !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const fmtTime = (sec) => {
    const total = Math.max(0, Math.floor(Number(sec) || 0));
    const s = total % 60;
    const m = Math.floor(total / 60) % 60;
    const h = Math.floor(total / 3600);
    const ss = String(s).padStart(2, "0");
    return h > 0 ? h + ":" + String(m).padStart(2, "0") + ":" + ss : m + ":" + ss;
  };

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
  function chunksOf(rec) {
    try {
      if (!rec || !VS.captions) return [];
      return VS.captions.chunkSegments(VS.captions.dedupeRolling(rec.segments || []));
    } catch (e) { return []; }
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
  let navTok = 0;

  let R = null;               // room runtime (below)
  let mode = "listen";
  let loopCount = 3;
  let gapSec = 2;
  let hideSubs = false;
  let rate = 1;
  let chunkIdx = 0;
  let locked = null;          // repeat loop range {start, end, index}
  let repsDone = 0;
  let doneSet = new Set();
  let repsMap = {};
  let scoresMap = {};
  let selected = null;        // tapped word {w, start}
  let say = null;             // Say-it result for the current chunk
  let listening = false;
  let recording = null;       // MediaRecorder fallback state
  let srtError = "";
  let follow = true;
  let txLo = 0, txHi = 0;
  let progScroll = false;
  let suppressTap = false;

  let tickT = null, cdT = null, saveT = null, pressT = null;

  const hasChunks = () => !!(R && R.chunks && R.chunks.length);
  const chunkAt = (i) => (hasChunks() ? R.chunks[Math.max(0, Math.min(R.chunks.length - 1, i || 0))] : null);
  const rangeOf = (i) => {
    const c = chunkAt(i);
    return c ? { start: c.start, end: c.end, index: i } : null;
  };

  function destroyHandle() {
    if (handle) { try { handle.destroy(); } catch (e) { /* already gone */ } }
    handle = null;
    playerReady = false;
    playing = false;
  }
  function stopTick() { if (tickT) { clearInterval(tickT); tickT = null; } }
  function stopCountdown() { if (cdT) { clearInterval(cdT); cdT = null; } }
  function stopTimers() { stopTick(); stopCountdown(); if (saveT) { clearTimeout(saveT); saveT = null; } if (pressT) { clearTimeout(pressT); pressT = null; } }
  function rerender() {
    if (VS.app && typeof VS.app.render === "function") VS.app.render();
  }

  /* ── Progress persistence ─────────────────────────────────────── */
  function saveProgressNow() {
    if (!R || !R.saved) return;
    const api = storeApi();
    if (!api || typeof api.shadowProgress !== "function") return;
    try {
      api.shadowProgress(R.id, {
        chunk: chunkIdx,
        at: handle ? handle.getCurrentTime() : 0,
        rate, mode, loop: loopCount, gap: gapSec, hide: hideSubs,
        done: Array.from(doneSet),
        reps: repsMap,
        scores: scoresMap,
      });
    } catch (e) { /* progress is best-effort; the room must not die for it */ }
  }
  function saveProgressSoon() {
    if (saveT) clearTimeout(saveT);
    saveT = setTimeout(() => { saveT = null; saveProgressNow(); }, 800);
  }

  /* ── Loading captions ─────────────────────────────────────────── */
  function prepare(recLike, saved) {
    const prog = (recLike && recLike.progress) || {};
    R.rec = recLike || null;
    R.saved = !!saved;
    R.title = (recLike && recLike.title) || "";
    R.segments = VS.captions.dedupeRolling(recLike && recLike.segments ? recLike.segments : []);
    R.chunks = VS.captions.chunkSegments(R.segments);
    mode = MODES.includes(prog.mode) ? prog.mode : "listen";
    rate = SPEEDS.includes(Number(prog.rate)) ? Number(prog.rate) : 1;
    loopCount = LOOPS.includes(Number(prog.loop)) ? Number(prog.loop) : 3;
    gapSec = GAPS.includes(Number(prog.gap)) ? Number(prog.gap) : 2;
    hideSubs = prog.hide === true;
    doneSet = new Set((Array.isArray(prog.done) ? prog.done : []).filter((n) => Number.isFinite(Number(n))));
    repsMap = Object.assign({}, prog.reps || {});
    scoresMap = Object.assign({}, prog.scores || {});
    chunkIdx = R.chunks.length
      ? Math.max(0, Math.min(R.chunks.length - 1, Math.floor(Number(prog.chunk)) || 0))
      : 0;
    locked = mode === "repeat" ? rangeOf(chunkIdx) : null;
    repsDone = 0;
    selected = null;
    say = null;
    follow = true;
    txLo = 0; txHi = 0;
    ensureWindow();
  }

  async function loadRoom(id) {
    const tok = ++navTok;
    R = { id, status: "loading", chunks: [], segments: [], rec: null, saved: false, title: "", note: "", loadCode: "" };
    const rec = roomById(id);
    const setting = settingState();
    if (setting === "on" && VS.captions && typeof VS.captions.fetchCaptions === "function") {
      const ans = await VS.captions.fetchCaptions(id);
      if (tok !== navTok) return;
      if (ans.ok) {
        const api = storeApi();
        const saved = api ? api.shadowSaveVideo({
          id, title: ans.title, durationSec: ans.durationSec,
          trackLang: ans.track.lang, trackKind: ans.track.kind,
          source: "captions", segments: ans.segments,
        }) : null;
        if (saved) prepare(saved, true);
        else prepare({ id, title: ans.title, segments: ans.segments, progress: rec && rec.progress }, false);
        R.status = "ready";
      } else if (rec) {
        prepare(rec, true);
        R.status = "ready";
        R.note = ans.code || "failed";
      } else {
        R.status = "error";
        R.loadCode = ans.code || "failed";
      }
    } else if (rec) {
      prepare(rec, true);
      R.status = "ready";
    } else {
      R.status = setting === "ask" ? "ask" : "off";
    }
    if (tok === navTok) rerender();
  }

  /* ── Player plumbing ──────────────────────────────────────────── */
  function pauseStream() {
    stopCountdown();
    if (VS.listen) VS.listen.stop();
    listening = false;
    if (handle) handle.pause();
  }

  function startPlayer() {
    const stage = document.querySelector("[data-shadow-stage]");
    if (!stage || handle) return;
    stage.innerHTML = String(html`<div class="shadow-player-host" data-shadow-host></div>`);
    const host = stage.querySelector("[data-shadow-host]");
    handle = VS.shadowPlayer.create(host, currentId, {
      onReady() {
        playerReady = true;
        if (handle) handle.setRate(rate);
        if (mode === "repeat" && hasChunks()) {
          if (!locked) locked = rangeOf(chunkIdx);
          repsDone = 0;
          playRangeOnce();
        } else if (handle) {
          handle.play();
        }
        const frame = host && host.querySelector("iframe");
        if (frame) frame.focus({ preventScroll: true });
        syncTransport();
      },
      onState(state) {
        playing = state === 1;
        if (playing && !tickT) startTick();
        if (state === 0 || state === 2) { /* tick keeps watching for repeat ends */ }
        syncTransport();
      },
      onError(code) {
        playerError = (code === 101 || code === 150 || code === 100) ? "unplayable" : "api";
        stopTimers();
        destroyHandle();
        rerender();
      },
    });
    syncTransport();
  }

  function startTick() {
    stopTick();
    tickT = setInterval(onTick, TICK_MS);
  }

  function chunkIndexAt(t) {
    if (!hasChunks()) return -1;
    let idx = -1;
    for (let i = 0; i < R.chunks.length; i++) {
      if (R.chunks[i].start <= t) idx = i;
      else break;
    }
    return idx;
  }

  function progressValue(t) {
    const range = (mode === "repeat" && locked) ? locked : chunkAt(chunkIdx);
    if (!range) return 0;
    const span = range.end - range.start;
    if (!(span > 0)) return 0;
    return Math.min(1, Math.max(0, (t - range.start) / span));
  }

  function onTick() {
    if (!handle || !playerReady) return;
    const t = handle.getCurrentTime();
    if (mode === "repeat" && locked) {
      updateProgressBar(t);
      if (playing && t >= locked.end - 0.12) {
        handle.pause();
        rangeEnded();
      }
      return;
    }
    const idx = chunkIndexAt(t);
    if (idx >= 0 && idx !== chunkIdx) setChunk(idx, { fromTick: true });
    updateProgressBar(t);
  }

  function updateProgressBar(t) {
    const bar = document.querySelector("[data-shadow-progress]");
    if (bar) bar.style.transform = "scaleX(" + progressValue(t).toFixed(3) + ")";
  }

  function setRepText(text) {
    const el = document.querySelector("[data-shadow-rep]");
    if (el) el.textContent = text;
  }

  function repText() {
    if (mode !== "repeat") return "";
    if (locked && repsDone > 0 && repsDone < loopCount) {
      return VS.msg("Repeat {done} of {total}", { done: repsDone, total: loopCount });
    }
    if (locked && repsDone >= loopCount) return "Your turn — say it";
    return "";
  }

  function playRangeOnce() {
    if (!handle || !locked) return;
    stopCountdown();
    handle.seekTo(Math.max(0, locked.start - WORD_PREROLL));
    handle.play();
    repsDone = Math.min(loopCount, repsDone + 1);
    setRepText(repText());
    syncTransport();
  }

  function rangeEnded() {
    saveProgressSoon();
    if (repsDone < loopCount) {
      if (gapSec > 0) {
        let left = gapSec;
        setRepText(String(Math.ceil(left)));
        cdT = setInterval(() => {
          left -= 0.25;
          if (left <= 0) {
            stopCountdown();
            if (mode === "repeat" && locked && handle) playRangeOnce();
            return;
          }
          setRepText(String(Math.ceil(left)));
        }, 250);
      } else {
        playRangeOnce();
      }
    } else {
      setRepText("Your turn — say it");
      saveProgressNow();
    }
  }

  /* ── Chunk sheet ──────────────────────────────────────────────── */
  function chunkWordsHtml(chunk) {
    if (!chunk) return "";
    return chunk.words.map((w) => {
      const isSel = selected && selected.w === w.w && Math.abs(selected.start - w.start) < 0.001;
      const isDim = locked && w.start < locked.start - 0.001;
      const cls = "shadow-word" + (isSel ? " is-selected" : "") + (isDim ? " is-dim" : "");
      return `<button type="button" class="${cls}" data-action="shadow-word" data-start="${w.start}" data-word="${VS.escape(w.w)}" lang="en">${VS.escape(w.w)}</button>`;
    }).join(" ");
  }

  function renderSheetWords() {
    const el = document.querySelector("[data-shadow-chunk]");
    if (!el || !hasChunks()) return;
    el.innerHTML = chunkWordsHtml(chunkAt(chunkIdx));
    updateProgressBar(handle ? handle.getCurrentTime() : (chunkAt(chunkIdx) || {}).start || 0);
  }

  function renderSelected() {
    const el = document.querySelector("[data-shadow-sel]");
    if (!el) return;
    el.innerHTML = selected
      ? String(html`<span class="shadow-sel-word" lang="en">${selected.w}</span><button class="btn btn-tonal" type="button" data-action="shadow-lookup">${icon("search", "icon-sm")}<span>Look up</span></button><button class="icon-btn" type="button" data-action="shadow-clearword" aria-label="${VS.t("Clear the selected word")}">${icon("x")}</button>`)
      : "";
  }

  function setChunk(idx, opts) {
    const o = opts || {};
    if (!hasChunks()) return;
    chunkIdx = Math.max(0, Math.min(R.chunks.length - 1, idx || 0));
    if (mode !== "repeat") locked = null;
    if (!o.keepSay) say = null;
    if (!o.keepSelected) selected = null;
    renderSheetWords();
    renderSelected();
    renderSay();
    setRepText(repText());
    const pos = document.querySelector("[data-shadow-pos]");
    if (pos) pos.textContent = posText();
    ensureWindow();
    renderTranscriptRows();
    updateTxCurrent(false);
    syncTransport();
    saveProgressSoon();
  }

  function posText() {
    if (!hasChunks()) return "";
    let text = VS.msg("Chunk {n} of {total}", { n: chunkIdx + 1, total: R.chunks.length });
    if (doneSet.size) text += " · " + VS.msg("{count} done", { count: doneSet.size });
    return text;
  }

  /* ── Say it (and its recording fallback) ──────────────────────── */
  const REC_OK = typeof window !== "undefined" && "MediaRecorder" in window &&
    !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
  const srSupported = () => !!(VS.listen && VS.listen.supported);
  const showRecord = () => REC_OK && (!srSupported() || (say && say.error === "not-allowed"));

  const SAY_ERRORS = {
    "not-allowed": "Allow the microphone for this page to listen.",
    "service-not-allowed": "Allow the microphone for this page to listen.",
    "no-speech": "I didn't hear anything. Tap the mic and say the chunk.",
    "audio-capture": "No microphone found.",
    "network": "Speech recognition needs a connection in this browser.",
    "unsupported": "This browser can't listen. Say it works in Chrome, Edge and Safari.",
  };

  function renderSay() {
    const el = document.querySelector("[data-shadow-say]");
    if (!el) return;
    el.innerHTML = String(sayMarkup());
  }

  function sayMarkup() {
    if (!hasChunks()) return "";
    if (listening) {
      return html`<p class="shadow-say-status" role="status">Listening… say the chunk.</p>`;
    }
    if (say && say.error) {
      return html`
        <p class="shadow-say-status" role="status">${VS.t(SAY_ERRORS[say.error] || "Couldn't hear that. Try again.")}</p>
        ${showRecord() ? html`<button class="btn btn-tonal" type="button" data-action="shadow-record">${icon("mic", "icon-sm")}<span>Record yourself</span></button>` : ""}`;
    }
    if (say && say.recordingInProgress) {
      return html`<p class="shadow-say-status" role="status">Recording… say the chunk, then tap Stop recording.</p>`;
    }
    if (say && say.recording) {
      return html`
        <p class="shadow-say-status">Your recording stays on this device.</p>
        <audio class="shadow-rec-audio" controls src="${say.recording}" aria-label="${VS.t("Your recording")}"></audio>`;
    }
    if (say && say.marks) {
      const marks = say.marks.map((m) => {
        if (m.result === "right") return html`<span class="shadow-mark is-right">${icon("check", "icon-sm")}<span lang="en">${m.w}</span></span>`;
        if (m.result === "missed") return html`<span class="shadow-mark is-missed"><span lang="en">${m.w}</span></span>`;
        return html`<span class="shadow-mark is-skip" lang="en">${m.w}</span>`;
      }).join(" ");
      return html`
        <div class="shadow-say-result">
          <p class="shadow-say-heard" lang="en" dir="ltr">${VS.msg("I heard “{heard}”.", { heard: say.heard || "—" })}</p>
          <p class="shadow-say-marks" lang="en" dir="ltr">${VS.raw(marks)}</p>
          <p class="shadow-say-score" role="status">${say.score}%</p>
        </div>`;
    }
    const best = scoresMap[chunkIdx];
    if (best != null) {
      return html`<p class="shadow-say-best" role="status">${VS.msg("Best: {score}%", { score: best })}</p>`;
    }
    return "";
  }

  async function sayIt() {
    if (listening || !hasChunks()) return;
    stopCountdown();
    pauseStream();
    const chunk = chunkAt(chunkIdx);
    const target = chunk.text.replace(/^[A-Z][A-Z0-9 ]{1,30}:\s*/, "");
    listening = true;
    say = null;
    renderSay();
    syncTransport();
    let r;
    try { r = await VS.listen.hearPhrase(); }
    catch (e) { r = { heard: "", guesses: [], error: "error" }; }
    listening = false;
    if (!R || R.id !== currentId) return;
    if (r.error && !r.heard) {
      say = { error: r.error };
    } else {
      let best = null;
      const guesses = (r.guesses && r.guesses.length ? r.guesses : [r.heard || ""]);
      for (const gText of guesses) {
        const scored = VS.captions.scorePhrase(target, gText);
        if (!best || scored.score > best.score) best = Object.assign({ heard: gText }, scored);
      }
      say = { heard: best.heard, marks: best.marks, score: best.score };
      if (scoresMap[chunkIdx] == null || best.score > scoresMap[chunkIdx]) scoresMap[chunkIdx] = best.score;
      saveProgressNow();
      renderTranscriptRows();
    }
    renderSay();
    syncTransport();
  }

  async function toggleRecord() {
    if (recording && recording.active) { recording.recorder.stop(); return; }
    if (!REC_OK || !hasChunks()) return;
    let stream;
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); }
    catch (e) { say = { error: "not-allowed" }; renderSay(); return; }
    stopCountdown();
    pauseStream();
    const chunks = [];
    let recorder;
    try { recorder = new MediaRecorder(stream); } catch (e) { stream.getTracks().forEach((t) => t.stop()); return; }
    recording = { active: true, recorder, chunks, stream };
    recorder.ondataavailable = (e) => { if (e.data && e.data.size) chunks.push(e.data); };
    recorder.onstop = () => {
      stream.getTracks().forEach((t) => t.stop());
      const blob = new Blob(chunks, { type: recorder.mimeType || "audio/webm" });
      const url = URL.createObjectURL(blob);
      if (recording && recording.url) URL.revokeObjectURL(recording.url);
      recording = { active: false, recorder: null, chunks: [], stream: null, url };
      if (R && R.id === currentId) { say = { recording: url }; renderSay(); syncTransport(); }
    };
    say = { recordingInProgress: true };
    renderSay();
    syncTransport();
    recorder.start();
  }

  function discardRecording() {
    if (!recording) return;
    try { if (recording.active && recording.recorder) recording.recorder.stop(); } catch (e) { /* leaving anyway */ }
    if (recording.stream) recording.stream.getTracks().forEach((t) => { try { t.stop(); } catch (e) { /* stopped */ } });
    if (recording.url) { try { URL.revokeObjectURL(recording.url); } catch (e) { /* gone */ } }
    recording = null;
  }

  /* ── Transport sync (in place; never a page re-render) ────────── */
  function mainButtonState() {
    if (!hasChunks()) return { action: "shadow-toggle", label: "Play", iconName: "play", disabled: true };
    if (mode === "repeat") return { action: "shadow-playchunk", label: "Play chunk", iconName: "play", disabled: false };
    return {
      action: "shadow-toggle",
      label: playing ? "Pause" : "Play",
      iconName: playing ? "pause" : "play",
      disabled: !handle,
    };
  }

  function syncTransport(root) {
    const scope = root || document;
    const main = scope.querySelector("[data-shadow-main]");
    if (main) {
      const st = mainButtonState();
      main.dataset.action = st.action;
      main.disabled = st.disabled;
      main.innerHTML = String(html`${icon(st.iconName, "icon-sm")}<span>${st.label}</span>`);
      main.setAttribute("aria-label", VS.t(st.label));
    }
    scope.querySelectorAll("[data-shadow-mode]").forEach((b) => {
      b.setAttribute("aria-pressed", String(b.dataset.mode === mode));
    });
    scope.querySelectorAll("[data-shadow-rate]").forEach((b) => {
      b.setAttribute("aria-pressed", String(Number(b.dataset.rate) === rate));
    });
    scope.querySelectorAll("[data-shadow-loop]").forEach((b) => {
      b.setAttribute("aria-pressed", String(Number(b.dataset.loop) === loopCount));
    });
    scope.querySelectorAll("[data-shadow-gap]").forEach((b) => {
      b.setAttribute("aria-pressed", String(Number(b.dataset.gap) === gapSec));
    });
    const hide = scope.querySelector("[data-shadow-hide]");
    if (hide) hide.setAttribute("aria-pressed", String(hideSubs));
    const done = scope.querySelector("[data-shadow-done]");
    if (done) done.setAttribute("aria-pressed", String(doneSet.has(chunkIdx)));
    const sayBtn = scope.querySelector("[data-shadow-saybtn]");
    if (sayBtn) {
      sayBtn.disabled = !hasChunks() || listening;
      sayBtn.innerHTML = String(recording && recording.active
        ? html`${icon("pause", "icon-sm")}<span>Stop recording</span>`
        : html`${icon("mic", "icon-sm")}<span>${showRecord() && !srSupported() ? "Record yourself" : "Say it"}</span>`);
      sayBtn.dataset.action = (showRecord() && !srSupported()) || (recording && recording.active) ? "shadow-record" : "shadow-say";
    }
    const prev = scope.querySelector("[data-shadow-prev]");
    if (prev) prev.disabled = !hasChunks() || chunkIdx <= 0;
    const next = scope.querySelector("[data-shadow-next]");
    if (next) next.disabled = !hasChunks() || chunkIdx >= R.chunks.length - 1;
  }

  function syncFollowBtn() {
    const btn = document.querySelector("[data-shadow-follow]");
    if (btn) btn.hidden = follow;
  }

  /* ── Transcript (windowed) ────────────────────────────────────── */
  function ensureWindow() {
    if (!hasChunks()) { txLo = 0; txHi = 0; return; }
    if (chunkIdx < txLo || chunkIdx >= txHi) {
      txLo = Math.max(0, chunkIdx - WIN);
      txHi = Math.min(R.chunks.length, txLo + WIN * 2 + 1);
      txLo = Math.max(0, txHi - (WIN * 2 + 1));
    }
  }

  function renderTranscriptRows() {
    const list = document.querySelector("[data-shadow-txlist]");
    if (!list || !hasChunks()) return;
    const rows = [];
    for (let i = txLo; i < txHi; i++) {
      const c = R.chunks[i];
      const sc = scoresMap[i];
      rows.push(html`
        <li><button type="button" class="shadow-tx-row${i === chunkIdx ? ' is-current' : ''}${doneSet.has(i) ? ' is-done' : ''}" data-action="shadow-jump" data-idx="${i}">
          <span class="shadow-tx-time">${fmtTime(c.start)}</span>
          <span class="shadow-tx-text" lang="en">${c.text}</span>
          ${sc != null ? html`<span class="shadow-tx-score">${sc}%</span>` : ""}
          ${doneSet.has(i) ? html`<span class="shadow-tx-check">${icon("check", "icon-sm")}</span>` : ""}
        </button></li>`);
    }
    list.innerHTML = rows.join("");
    const earlier = document.querySelector("[data-shadow-tx-earlier]");
    if (earlier) earlier.hidden = txLo <= 0;
    const later = document.querySelector("[data-shadow-tx-later]");
    if (later) later.hidden = txHi >= R.chunks.length;
  }

  function updateTxCurrent(scroll) {
    document.querySelectorAll(".shadow-tx-row").forEach((row) => {
      const on = Number(row.dataset.idx) === chunkIdx;
      row.classList.toggle("is-current", on);
      if (on && scroll && follow) {
        progScroll = true;
        row.scrollIntoView({ block: "nearest", behavior: reducedMotion() ? "auto" : "smooth" });
        setTimeout(() => { progScroll = false; }, 400);
      }
    });
  }

  /* ── Navigation between chunks ────────────────────────────────── */
  function goChunk(idx, opts) {
    const o = opts || {};
    if (!hasChunks()) return;
    chunkIdx = Math.max(0, Math.min(R.chunks.length - 1, idx || 0));
    stopCountdown();
    if (mode === "repeat") {
      locked = rangeOf(chunkIdx);
      repsDone = 0;
      if (handle) {
        handle.seekTo(locked.start);
        handle.pause();
      }
      setChunk(chunkIdx, {});
      setRepText(repText());
    } else {
      locked = null;
      setChunk(chunkIdx, {});
      if (handle) handle.seekTo(chunkAt(chunkIdx).start);
    }
    if (o.play && handle && mode !== "repeat") handle.play();
  }

  function setMode(next) {
    if (!MODES.includes(next) || !hasChunks()) return;
    stopCountdown();
    mode = next;
    if (mode === "along" && rate > 1) rate = 1;
    if (mode === "repeat") {
      locked = rangeOf(chunkIdx);
      repsDone = 0;
    } else {
      locked = null;
    }
    if (handle) handle.setRate(rate);
    renderSheetWords();
    setRepText(repText());
    syncTransport();
    saveProgressSoon();
  }

  function lookupWord(word) {
    if (!word) return;
    pauseStream();
    saveProgressNow();
    const chunk = chunkAt(chunkIdx);
    const from = String(location.hash || "");
    location.hash = "#/lookup?word=" + encodeURIComponent(word) +
      "&sentence=" + encodeURIComponent(chunk ? chunk.text : "") +
      (from.startsWith("#/") && !from.startsWith("#/lookup") ? "&from=" + encodeURIComponent(from) : "");
  }

  /* ── Shared fragments ─────────────────────────────────────────── */
  function sheetMarkup() {
    const chunk = chunkAt(chunkIdx);
    return html`
      <section class="shadow-sheet" aria-label="${VS.t("Current chunk")}" data-shadow-sheet>
        <p class="shadow-chunktext" lang="en" dir="ltr" data-shadow-chunk>${chunk ? VS.raw(chunkWordsHtml(chunk)) : ""}</p>
        <div class="shadow-progress" dir="ltr" aria-hidden="true"><span class="shadow-progress-bar" data-shadow-progress></span></div>
        <div class="shadow-sel" data-shadow-sel></div>
        <div data-shadow-say></div>
        <p class="shadow-rep" role="status" data-shadow-rep></p>
      </section>`;
  }

  function transportMarkup() {
    const st = mainButtonState();
    return html`
      <div class="shadow-transport" data-shadow-transport>
        <button class="btn btn-quiet" type="button" data-action="shadow-prev" data-shadow-prev aria-label="${VS.t("Previous chunk")}">${icon("arrow-left", "icon-sm")}<span>Previous</span></button>
        <button class="btn btn-primary" type="button" data-action="${st.action}" data-shadow-main aria-label="${VS.t(st.label)}" ${st.disabled ? VS.raw("disabled") : ""}>${icon(st.iconName, "icon-sm")}<span>${st.label}</span></button>
        <button class="btn btn-tonal" type="button" data-action="shadow-say" data-shadow-saybtn>${icon("mic", "icon-sm")}<span>Say it</span></button>
        <button class="btn btn-quiet" type="button" data-action="shadow-next" data-shadow-next aria-label="${VS.t("Next chunk")}"><span>Next</span>${icon("arrow-right", "icon-sm")}</button>
      </div>
      <div class="shadow-controls">
        <div class="seg shadow-modes" role="group" aria-label="${VS.t("Practice mode")}">
          <button type="button" data-action="shadow-mode" data-shadow-mode data-mode="listen" aria-pressed="${mode === "listen"}">Listen</button>
          <button type="button" data-action="shadow-mode" data-shadow-mode data-mode="repeat" aria-pressed="${mode === "repeat"}">Repeat</button>
          <button type="button" data-action="shadow-mode" data-shadow-mode data-mode="along" aria-pressed="${mode === "along"}">Shadow along</button>
        </div>
        <div class="shadow-speeds" role="group" aria-label="${VS.t("Speed")}">
          ${SPEEDS.map((s) => html`<button class="chip" type="button" data-action="shadow-rate" data-shadow-rate data-rate="${s}" aria-pressed="${s === rate}">${s}×</button>`)}
        </div>
        <div class="shadow-optrow">
          <span class="shadow-opt-label">Loop</span>
          <div class="seg shadow-loops" role="group" aria-label="${VS.t("Loop count")}">
            ${LOOPS.map((n) => html`<button type="button" data-action="shadow-loop" data-shadow-loop data-loop="${n}" aria-pressed="${n === loopCount}">×${n}</button>`)}
          </div>
          <span class="shadow-opt-label">Gap</span>
          <div class="seg shadow-gaps" role="group" aria-label="${VS.t("Gap between repeats")}">
            ${GAPS.map((n) => html`<button type="button" data-action="shadow-gap" data-shadow-gap data-gap="${n}" aria-pressed="${n === gapSec}">${n}s</button>`)}
          </div>
        </div>
      </div>
      <div class="shadow-secondary">
        <button class="btn btn-quiet" type="button" data-action="shadow-hide" data-shadow-hide aria-pressed="${hideSubs}">Hide subtitles</button>
        <button class="btn btn-quiet" type="button" data-action="shadow-done" data-shadow-done aria-pressed="${doneSet.has(chunkIdx)}">${icon("check", "icon-sm")}<span>I can say this</span></button>
      </div>
      ${VS.listen && VS.listen.available ? html`<p class="hint shadow-listen-note">Your browser does the listening (Chrome and Edge use their online speech service). Turn Speak off in Settings.</p>` : ""}`;
  }

  function transcriptMarkup() {
    return html`
      <section class="shadow-transcript" data-shadow-transcript aria-label="${VS.t("Transcript")}">
        <div class="shadow-tx-head">
          <h2>Transcript</h2>
          <button class="btn btn-tonal" type="button" data-action="shadow-follow" data-shadow-follow hidden>Follow the voice</button>
        </div>
        <button class="btn btn-quiet shadow-tx-more" type="button" data-action="shadow-tx-earlier" data-shadow-tx-earlier>Show earlier chunks</button>
        <ol class="shadow-tx-list" data-shadow-txlist></ol>
        <button class="btn btn-quiet shadow-tx-more" type="button" data-action="shadow-tx-later" data-shadow-tx-later>Show later chunks</button>
      </section>`;
  }

  function srtMarkup() {
    return html`
      <div class="shadow-srt">
        <button class="btn btn-tonal" type="button" data-action="shadow-srt">${icon("text", "icon-sm")}<span>Add a subtitle file (.srt or .vtt)</span></button>
        <input type="file" data-shadow-srt accept=".srt,.vtt,text/vtt" hidden>
        ${srtError ? html`<p class="form-error" role="alert">${srtError}</p>` : ""}
      </div>`;
  }

  function noteText(code) {
    if (code === "offline") return "You're offline. Showing saved subtitles.";
    if (code === "quota") return "The reader is busy right now (daily limit). Try again later.";
    if (code === "no-captions") return "This video has no English subtitles to fetch. Showing saved ones.";
    if (code === "too-long") return "This video is longer than 4 hours. Showing saved subtitles.";
    return "Couldn't refresh the subtitles. Showing saved ones.";
  }

  function errorText(code) {
    if (code === "offline") return "You're offline, so the subtitles can't be fetched yet.";
    if (code === "quota") return "The reader is busy right now (daily limit). Try again later.";
    if (code === "no-captions") return "This video has no English subtitles we can fetch.";
    if (code === "too-long") return "This video is longer than 4 hours, so its subtitles can't load here.";
    return "We couldn't get this video's subtitles right now. Check your connection, then try again.";
  }

  function panelMarkup() {
    if (!R) return "";
    if (R.status === "loading") {
      return html`<p class="shadow-status" role="status">Getting this video's subtitles…</p>`;
    }
    if (R.status === "ask") {
      return html`
        <div class="shadow-panel">
          <p>Let the Shadowing room fetch this video's English subtitles. Only the video link is sent; the subtitles are saved on this device.</p>
          <div class="shadow-panel-actions">
            <button class="btn btn-primary" type="button" data-action="shadow-allow">Allow</button>
            <button class="btn btn-quiet" type="button" data-action="shadow-notnow">Not now</button>
          </div>
          ${srtMarkup()}
        </div>`;
    }
    if (R.status === "off") {
      return html`
        <div class="shadow-panel">
          <p>Captions are off for the Shadowing room.</p>
          <div class="shadow-panel-actions">
            <a class="btn btn-primary" href="#/settings">Open Settings</a>
          </div>
          ${srtMarkup()}
        </div>`;
    }
    if (R.status === "error") {
      return html`
        <div class="shadow-panel">
          <p>${errorText(R.loadCode)}</p>
          <div class="shadow-panel-actions">
            <button class="btn btn-primary" type="button" data-action="shadow-retry">Try again</button>
          </div>
          ${srtMarkup()}
        </div>`;
    }
    return "";
  }

  function facadeMarkup() {
    const url = thumbUrl(currentId);
    const title = (R && R.title) || "";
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

  /* The stage: facade, the host the API fills after a tap, or the
     way-out panel. While a handle lives the host holds the iframe
     and must never be re-rendered empty. */
  function stageMarkup() {
    if (playerError) return playerOffMarkup();
    if (handle) return html`<div class="shadow-player-host" data-shadow-host></div>`;
    return facadeMarkup();
  }

  function startPlayer() {
    const stage = document.querySelector("[data-shadow-stage]");
    if (!stage || handle) return;
    stage.innerHTML = String(html`<div class="shadow-player-host" data-shadow-host></div>`);
    const host = stage.querySelector("[data-shadow-host]");
    handle = VS.shadowPlayer.create(host, currentId, {
      onReady() {
        playerReady = true;
        if (handle) handle.setRate(rate);
        if (mode === "repeat" && hasChunks()) {
          if (!locked) locked = rangeOf(chunkIdx);
          repsDone = 0;
          playRangeOnce();
        } else if (handle) {
          handle.play();
        }
        if (!tickT) startTick();
        const frame = host && host.querySelector("iframe");
        if (frame) frame.focus({ preventScroll: true });
        syncTransport();
      },
      onState(state) {
        playing = state === 1;
        if (playing && !tickT) startTick();
        syncTransport();
      },
      onError(code) {
        playerError = (code === 101 || code === 150 || code === 100) ? "unplayable" : "api";
        stopTimers();
        destroyHandle();
        rerender();
      },
    });
    syncTransport();
  }

  function roomRow(rec) {
    const total = chunksOf(rec).length;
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

  /* ── The shelf ────────────────────────────────────────────────── */
  let addError = "";
  let addInput = "";
  let focusInputAfter = false;

  VS.views.shadow = {
    title: () => "Shadowing room",

    start() {
      destroyHandle();
      stopTimers();
      playerError = "";
      addError = "";
      addInput = "";
      focusInputAfter = false;
    },

    render() {
      const list = rooms();
      const status = list.length
        ? (typeof VS.uiCount === "function" ? VS.uiCount(list.length, "saved room") : list.length + " saved rooms")
        : "";
      return html`
        <div class="page shadow-page view-enter">
          <h1>Shadowing room</h1>
          ${status ? html`<p class="shadow-status" role="status">${status}</p>` : ""}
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
      stopTimers();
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
      const id = decode((p && p.id) || "");
      const leaving = id !== currentId;
      if (leaving) {
        destroyHandle();
        stopTimers();
        discardRecording();
        if (VS.listen) VS.listen.stop();
        playerError = "";
        currentId = id;
        R = null;
        chunkIdx = 0;
        locked = null;
        say = null;
        selected = null;
        srtError = "";
        loadRoom(id);
      }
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
      const ready = R && R.status === "ready" && hasChunks();
      const title = (R && R.title) || "";
      return html`
        <div class="page shadow-page${hideSubs && ready ? ' is-hidden' : ''}" data-shadow-room>
          <a class="shadow-back" href="#/shadow">${icon("arrow-left", "icon-sm")}<span>Back to Shadowing room</span></a>
          ${title
            ? html`<h1 class="shadow-title" lang="en"><bdi dir="auto">${title}</bdi></h1>`
            : html`<h1 class="shadow-title">Shadowing room</h1>`}
          ${ready ? html`<p class="shadow-status" role="status" data-shadow-pos>${posText()}</p>` : ""}
          ${ready && R.note ? html`<p class="shadow-status">${noteText(R.note)}</p>` : ""}
          ${ready ? html`
            <div class="shadow-room-grid">
              <div class="shadow-main">
                <div class="shadow-stage" data-shadow-stage>${stageMarkup()}</div>
                ${VS.raw(sheetMarkup() + transportMarkup())}
              </div>
              ${transcriptMarkup()}
            </div>`
            : html`
              <div class="shadow-stage" data-shadow-stage>${stageMarkup()}</div>
              ${panelMarkup()}`}
        </div>`;
    },

    mount(root) {
      if (!root) return;
      syncTransport(root);
      if (R && R.status === "ready") {
        renderSheetWords();
        renderSelected();
        renderSay();
        setRepText(repText());
        ensureWindow();
        renderTranscriptRows();
        updateTxCurrent(true);
        syncFollowBtn();
      }
      if (!root.dataset.shadowPressBound) {
        root.dataset.shadowPressBound = "true";
        root.addEventListener("pointerdown", (e) => {
          const b = e.target.closest && e.target.closest("[data-action='shadow-word']");
          if (!b) return;
          if (pressT) clearTimeout(pressT);
          const word = b.dataset.word;
          pressT = setTimeout(() => { suppressTap = true; lookupWord(word); }, 500);
        });
        ["pointerup", "pointercancel"].forEach((name) => {
          root.addEventListener(name, () => { if (pressT) { clearTimeout(pressT); pressT = null; } });
        });
      }
      const txList = root.querySelector("[data-shadow-txlist]");
      if (txList && !txList.dataset.bound) {
        txList.dataset.bound = "true";
        txList.addEventListener("scroll", () => {
          if (progScroll || !follow) return;
          follow = false;
          syncFollowBtn();
        }, { passive: true });
      }
      const srt = root.querySelector("[data-shadow-srt]");
      if (srt && !srt.dataset.bound) {
        srt.dataset.bound = "true";
        srt.addEventListener("change", async () => {
          const file = srt.files && srt.files[0];
          if (!file) return;
          let text = "";
          try { text = await file.text(); } catch (e) { text = ""; }
          const segs = VS.captions.parseSubtitleFile(text, file.name);
          if (!segs.length) {
            srtError = "We couldn't read that subtitle file.";
            rerender();
            return;
          }
          const api = storeApi();
          const saved = api ? api.shadowSaveVideo({
            id: currentId, title: (R && R.title) || "", durationSec: 0,
            trackLang: "en", trackKind: "manual", source: "srt", segments: segs,
          }) : null;
          if (saved) prepare(saved, true);
          else prepare({ id: currentId, title: (R && R.title) || "", segments: segs }, false);
          R.status = "ready";
          R.note = "";
          srtError = "";
          rerender();
        });
      }
    },

    leave() {
      saveProgressNow();
      stopTimers();
      discardRecording();
      if (VS.listen) VS.listen.stop();
      destroyHandle();
    },

    keys(e) {
      const t = e.target;
      if (t && (t.matches("input, textarea, select") || t.isContentEditable)) return;
      if (!R || R.status !== "ready") return;
      if (e.key === " ") {
        e.preventDefault();
        if (mode === "repeat") this.actions["shadow-playchunk"]();
        else this.actions["shadow-toggle"]();
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        goChunk(chunkIdx - 1, {});
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        goChunk(chunkIdx + 1, {});
      } else if (e.key === "r" || e.key === "R") {
        if (mode === "repeat") this.actions["shadow-playchunk"]();
        else { stopCountdown(); if (handle) { handle.seekTo((chunkAt(chunkIdx) || {}).start || 0); handle.play(); } }
      } else if (e.key === "h" || e.key === "H") {
        this.actions["shadow-hide"]();
      }
    },

    actions: {
      "shadow-play"() { startPlayer(); },

      "shadow-toggle"() {
        if (!handle) { startPlayer(); return; }
        if (playing) handle.pause();
        else handle.play();
      },

      "shadow-playchunk"() {
        if (!hasChunks()) return;
        if (!locked || locked.index !== chunkIdx) locked = rangeOf(chunkIdx);
        repsDone = 0;
        if (!handle) { startPlayer(); return; }
        playRangeOnce();
      },

      "shadow-prev"() { goChunk(chunkIdx - 1, {}); },
      "shadow-next"() { goChunk(chunkIdx + 1, {}); },

      "shadow-mode"(el) { setMode(el && el.dataset.mode); },

      "shadow-rate"(el) {
        const next = Number(el && el.dataset.rate);
        if (!SPEEDS.includes(next)) return;
        rate = next;
        if (handle) handle.setRate(rate);
        syncTransport();
        saveProgressSoon();
      },

      "shadow-loop"(el) {
        const n = Number(el && el.dataset.loop);
        if (!LOOPS.includes(n)) return;
        loopCount = n;
        syncTransport();
        saveProgressSoon();
      },

      "shadow-gap"(el) {
        const n = Number(el && el.dataset.gap);
        if (!GAPS.includes(n)) return;
        gapSec = n;
        syncTransport();
        saveProgressSoon();
      },

      "shadow-hide"() {
        hideSubs = !hideSubs;
        const page = document.querySelector("[data-shadow-room]");
        if (page) page.classList.toggle("is-hidden", hideSubs);
        syncTransport();
        saveProgressSoon();
      },

      "shadow-done"() {
        if (!hasChunks()) return;
        if (doneSet.has(chunkIdx)) doneSet.delete(chunkIdx);
        else doneSet.add(chunkIdx);
        repsMap[chunkIdx] = (repsMap[chunkIdx] || 0) + 1;
        syncTransport();
        renderTranscriptRows();
        const pos = document.querySelector("[data-shadow-pos]");
        if (pos) pos.textContent = posText();
        saveProgressNow();
      },

      "shadow-word"(el) {
        if (suppressTap) { suppressTap = false; return; }
        if (!hasChunks() || !el) return;
        const start = Number(el.dataset.start);
        if (!Number.isFinite(start)) return;
        stopCountdown();
        discardRecording();
        if (VS.listen) VS.listen.stop();
        listening = false;
        say = null;
        selected = { w: el.dataset.word || "", start };
        if (mode !== "repeat") {
          mode = "repeat";
        }
        locked = VS.captions.loopRangeAt(R.chunks, start);
        if (locked) chunkIdx = locked.index;
        repsDone = 0;
        setChunk(chunkIdx, { keepSelected: true, keepSay: true });
        if (!handle) startPlayer();
        else playRangeOnce();
        syncTransport();
        saveProgressSoon();
      },

      "shadow-lookup"() {
        if (selected) lookupWord(selected.w);
      },

      "shadow-clearword"() {
        selected = null;
        locked = mode === "repeat" ? rangeOf(chunkIdx) : null;
        renderSheetWords();
        renderSelected();
        syncTransport();
      },

      "shadow-say"() { sayIt(); },
      "shadow-record"() { toggleRecord(); },

      "shadow-jump"(el) {
        const idx = Number(el && el.dataset.idx);
        if (!Number.isFinite(idx)) return;
        goChunk(Math.floor(idx), {});
      },

      "shadow-follow"() {
        follow = true;
        syncFollowBtn();
        updateTxCurrent(true);
      },

      "shadow-tx-earlier"() {
        if (!hasChunks()) return;
        txLo = Math.max(0, txLo - 30);
        renderTranscriptRows();
      },

      "shadow-tx-later"() {
        if (!hasChunks()) return;
        txHi = Math.min(R.chunks.length, txHi + 30);
        renderTranscriptRows();
      },

      "shadow-allow"() {
        try { if (VS.store && VS.store.setSetting) VS.store.setSetting("shadowOnline", true); } catch (e) { /* stay undecided */ }
        loadRoom(currentId);
      },

      "shadow-notnow"() {
        if (R) R.status = "off";
        rerender();
      },

      "shadow-retry"() { loadRoom(currentId); },

      "shadow-srt"() {
        const input = document.querySelector("[data-shadow-srt]");
        if (input) input.click();
      },
    },
  };
})();
