/* core/speech.js — pronunciation: a real recording when there is one, the
   browser's voice otherwise.
   ------------------------------------------------------------------
   A dictionary recording is used when enabled, available and online.
   If playback fails or stalls before it starts, fall back to speech.
   Device voices need no network and are preferred within the selected
   accent. Sentences always use speech synthesis.
   ------------------------------------------------------------------ */
(function () {
  "use strict";

  const synth = window.speechSynthesis;
  const VOICE_START_MS = 750;
  const RECORDING_START_MS = 1000;
  const RECORDING_LOOKUP_MS = 6000;
  const RETRY_START_MS = 1500;
  let pendingRecording = null; // lookup for a word without stored audio
  let player = null;       // the recording waiting to start or playing
  let activeSpeech = null; // the utterance waiting to start or speaking
  let lastNotice = { text: "", at: 0 };

  /** A quiet, specific explanation — in the card when one is open, else a toast. */
  function notice(text, action, kind) {
    const now = Date.now();
    if (text === lastNotice.text && now - lastNotice.at < 5000) return;
    lastNotice = { text, at: now };
    // The card note can carry one action. The global toast's button is the
    // shared Undo slot, so outside the card the message stays button-free.
    if (VS.cardNote && VS.cardNote(text, action, kind)) return;
    if (VS.toast) VS.toast(text);
  }

  /** Why the browser's voice did not answer, in words a learner can act on. */
  function reasonFor(code) {
    switch (code) {
      case "not-allowed":
        return VS.t("Your browser blocked the sound. Allow it for this site, then tap the speaker again.");
      case "audio-busy":
        return VS.t("Another app is using the speaker. Close it and tap again.");
      case "audio-hardware":
        return VS.t("The speaker isn't available. Check your sound output and tap again.");
      case "network":
        return VS.t("The voice needs the internet right now. Check your connection and tap again.");
      case "language-unavailable":
      case "voice-unavailable":
        return VS.t("No English voice is installed. Add one in your system settings, then tap again.");
      case "synthesis-unavailable":
      case "synthesis-failed":
        return VS.t("The voice engine stopped. Tap again — if it stays quiet, restart the browser.");
      case "text-too-long":
      case "invalid-argument":
        return VS.t("That text can't be spoken. Try a shorter one.");
      default:
        return VS.t("The voice didn't start. Check your volume, then tap again.");
    }
  }

  /** A delay note has done its job once the voice actually starts. */
  function hideDelayNote() {
    const note = document.querySelector("#view .word-card-toast");
    if (note && note.dataset.kind === "delay") note.hidden = true;
  }

  // A device voice starts without a network round trip. Keep the chosen
  // accent ahead of other English accents and rank quality within each group.
  function voicesFor(lang) {
    const want = new RegExp("^" + lang.replace("-", "[-_]") + "(?:$|[-_])", "i");
    const natural = /natural|neural|premium|enhanced/i;
    const voices = synth.getVoices().filter((v) =>
      /^en(?:$|[-_])/i.test(v.lang) && (navigator.onLine !== false || v.localService !== false));
    const score = (v) => (want.test(v.lang) ? 4 : 0) + (v.localService === true ? 2 : 0) + (natural.test(v.name) ? 1 : 0);
    return voices.sort((a, b) => score(b) - score(a));
  }

  function chooseRecording(audio) {
    if (!audio) return "";
    return (VS.store.settings().voice === "uk" ? audio.uk || audio.us : audio.us || audio.uk) || "";
  }

  function findRecording(word, text, button, rate, quiet, onDone, onBoundary, onStart) {
    const controller = new AbortController();
    if (button) button.classList.add("is-speaking");
    const timer = setTimeout(() => finish(""), RECORDING_LOOKUP_MS);
    const entry = { cancel };
    pendingRecording = entry;
    function cancel() {
      if (pendingRecording !== entry) return false;
      pendingRecording = null;
      clearTimeout(timer);
      controller.abort();
      if (button) button.classList.remove("is-speaking");
      return true;
    }
    function finish(url) {
      if (!cancel() || !VS.store.settings().sound) return;
      if (url && VS.store.settings().recorded === true && VS.autofill.enabled() && navigator.onLine) {
        play(url, text, button, rate, quiet, null, 4000, onDone, onBoundary, onStart);
      } else {
        speak(text, button, rate, quiet, null, onDone, onBoundary, onStart);
      }
    }
    VS.autofill.pronunciation(word, controller.signal).then((audio) => finish(chooseRecording(audio)), () => finish(""));
  }

  function speak(text, button, rate, quiet, retry = null, onDone, onBoundary, onStart) {
    if (!synth) {
      if (!quiet) notice(VS.t("This browser has no voice. Open the app in Chrome, Edge or Safari to hear words."));
      if (onDone) onDone(false);
      return;
    }
    const lang = VS.store.settings().voice === "uk" ? "en-GB" : "en-US";
    const voices = voicesFor(lang);
    const selected = retry
      ? voices.find((v) => v.localService === true && v.voiceURI !== retry.voiceURI)
      : voices[0];
    const u = new SpeechSynthesisUtterance(text);
    if (selected) u.voice = selected;
    u.lang = selected ? selected.lang : lang;
    u.rate = rate || VS.store.settings().rate;
    if (button) button.classList.add("is-speaking");
    let started = false;
    let timer = 0;
    const entry = {
      fired: false,
      done(ok) {
        if (activeSpeech !== entry) return;
        activeSpeech = null;
        clearTimeout(timer);
        if (button) button.classList.remove("is-speaking");
        /* The caller's queue hook (reading an article aloud): exactly
           once, and also on cancel — stop() calls done() — so a queue
           owner must guard with its own generation token. `ok` is false
           when the voice itself failed, so a queue stops instead of
           racing silently to the end of the article. */
        if (!entry.fired) { entry.fired = true; if (onDone) onDone(ok); }
      },
    };
    const canRetry = () => !retry && (selected || voicesFor(lang).some((v) => v.localService === true));
    function restart() {
      entry.fired = true;   // a retry, not a finish: the retry owns onDone
      entry.done();
      synth.cancel();
      speak(text, button, rate, quiet, { voiceURI: selected?.voiceURI }, onDone, onBoundary, onStart);
    }
    u.onstart = () => {
      if (activeSpeech !== entry) return;
      started = true;
      clearTimeout(timer);
      hideDelayNote();
      if (onStart) onStart();
    };
    /* Karaoke feed for queue owners (reading aloud): word boundaries
       as the voice reaches them. Engines differ — silent where the
       platform sends none, and the owner falls back to estimating. */
    u.onboundary = (e) => {
      if (activeSpeech !== entry || !onBoundary) return;
      if (e && typeof e.charIndex === "number") onBoundary(e.charIndex, e.charLength || 0);
    };
    u.onend = () => entry.done(true);
    u.onerror = (e) => {
      if (activeSpeech !== entry) return;
      const code = e && e.error;
      if (!started && canRetry() && ["network", "voice-unavailable", "language-unavailable", "synthesis-failed"].includes(code)) {
        restart();
        return;
      }
      entry.done(code === "canceled" || code === "interrupted" ? undefined : false);
      // An interrupted pronunciation cannot change a newer button or show a stale error.
      if (code !== "canceled" && code !== "interrupted" && !quiet) notice(reasonFor(code));
    };
    timer = setTimeout(() => {
      if (activeSpeech !== entry || started) return;
      if (canRetry()) { restart(); return; }
      entry.done(false);
      synth.cancel();
      if (!quiet) notice(reasonFor(), null, "delay");
    }, retry || !selected ? RETRY_START_MS : VOICE_START_MS);
    activeSpeech = entry;
    try {
      // Some engines stay paused after waking or switching tabs. Don't cancel
      // an idle engine before a fresh tap; that can interrupt its cold start.
      if (synth.paused) synth.resume();
      synth.speak(u);
    } catch (err) {
      entry.done(false);
      if (!quiet) notice(VS.t("The voice engine refused. Tap again — if it stays quiet, restart the browser."));
    }
  }

  function play(url, text, button, rate, quiet, recover, startMS = RECORDING_START_MS, onDone, onBoundary, onStart) {
    const audio = new Audio(url);
    const entry = { audio, done };
    player = entry;
    // Speaking speed applies to recordings too (Normal = 0.9 = as recorded).
    audio.playbackRate = Math.max(0.6, Math.min(1.4, (rate || VS.store.settings().rate) / 0.9));
    audio.preservesPitch = true;
    const timer = setTimeout(fallback, startMS);
    function done() {
      if (player !== entry) return false;
      player = null;
      clearTimeout(timer);
      if (button) button.classList.remove("is-speaking");
      if (!entry.fired) { entry.fired = true; if (onDone) onDone(); }
      return true;
    }
    function fallback() {
      entry.fired = true;   // the TTS retry below owns onDone now, not this failed play
      if (!done()) return;
      audio.pause();
      audio.removeAttribute("src");
      audio.load();
      if (recover) recover();
      else speak(text, button, rate, quiet, null, onDone, onBoundary, onStart);
    }
    if (button) button.classList.add("is-speaking");
    audio.addEventListener("playing", () => {
      if (player !== entry) return;
      clearTimeout(timer);
      hideDelayNote();
      if (onStart && !entry.started) { entry.started = true; onStart(); }
    });
    audio.addEventListener("ended", done);
    audio.addEventListener("error", fallback);
    audio.play().catch(fallback);
  }

  /* Sentence chunks for reading a whole passage aloud: some engines
     stall on very long utterances, so a paragraph is spoken sentence
     by sentence (packed to ≤180 chars) instead of in one breath. */
  function chunksOf(text) {
    const t = String(text || "").replace(/\s+/g, " ").trim();
    if (!t) return [];
    const sentences = t.match(/[^.!?]+[.!?]+["”)]?\s*|[^.!?]+$/g) || [t];
    const out = [];
    let cur = "";
    const pushLong = (s) => {
      let rest = s;
      while (rest.length > 180) {
        let cut = rest.lastIndexOf(" ", 180);
        if (cut < 60) cut = 180;
        out.push(rest.slice(0, cut).trim());
        rest = rest.slice(cut).trim();
      }
      if (rest) out.push(rest);
    };
    sentences.forEach((s) => {
      const sent = s.trim();
      if (!sent) return;
      if (sent.length > 180) { if (cur) { out.push(cur); cur = ""; } pushLong(sent); return; }
      if (cur && (cur + " " + sent).length > 180) { out.push(cur); cur = sent; }
      else cur = cur ? cur + " " + sent : sent;
    });
    if (cur) out.push(cur);
    return out;
  }

  const settingsAction = () => ({ label: "Settings", run: () => { location.hash = "#/settings"; } });

  VS.speech = {
    supported: !!synth,
    _chunks: chunksOf,

    /** Say text. `button` (optional) shows a speaking state while it plays.
        `quiet` is for automatic speech: it never explains a silence.
        `onDone` (optional) fires exactly once when this utterance ends,
        errors, or is cancelled by stop() — queue owners guard with a
        generation token of their own. `onBoundary` (optional) receives
        (charIndex, charLength) as the voice reaches each word.
        `onStart` (optional) fires when the voice actually begins. */
    say(text, button, rate, quiet, onDone, onBoundary, onStart) {
      if (!text) return;
      if (!VS.store.settings().sound) {
        if (!quiet) notice(VS.t("Sound is off, so the word stays quiet. Turn it on in Settings to hear words."), settingsAction(), "sound-off");
        if (onDone) onDone(false);
        return;
      }
      this.stop();
      const settings = VS.store.settings();
      if (settings.recorded === true && navigator.onLine && VS.byId) {
        const word = VS.findWord(text);
        const url = chooseRecording(word?.audio);
        // Do not look up sentences, autoplayed text, or words when Auto-fill is off.
        const canLookUp = !quiet && /^[a-z]+(?:['-][a-z]+)*$/i.test(word?.word || "") &&
          word.word.toLowerCase() === text.toLowerCase() && VS.autofill?.enabled();
        const lookup = () => findRecording(word.word, text, button, rate, quiet, onDone, onBoundary, onStart);
        if (url) {
          const retry = canLookUp && /^https:\/\/api\.dictionaryapi\.dev\//.test(url) ? lookup : null;
          play(url, text, button, rate, quiet, retry, RECORDING_START_MS, onDone, onBoundary, onStart);
          return;
        }
        if (canLookUp) { lookup(); return; }
      }
      speak(text, button, rate, quiet, null, onDone, onBoundary, onStart);
    },

    stop() {
      if (pendingRecording) pendingRecording.cancel();
      const hadSpeech = !!activeSpeech;
      if (activeSpeech) activeSpeech.done();
      let hadPlayer = false;
      if (player) {
        hadPlayer = true;
        const { audio, done } = player;
        done();
        audio.pause();
        audio.removeAttribute("src");
        audio.load();
      }
      if (synth && (hadSpeech || hadPlayer)) {
        /* Chrome's cancel() alone does not stop a network voice that is
           already streaming — the learner leaves the article and the
           sentence keeps speaking outside it. Pause first (halts the
           stream), cancel the queue, then resume so the next tap can
           speak at once. */
        try { synth.pause(); } catch (e) { /* engine already idle */ }
        try { synth.cancel(); } catch (e) { /* engine already idle */ }
        try { synth.resume(); } catch (e) { /* engine already idle */ }
      }
    },

    /** Say a new word on its own — only if "Say new words automatically" is on. */
    auto(text) { if (VS.store.settings().autoplay) this.say(text, null, null, true); },
  };
})();
