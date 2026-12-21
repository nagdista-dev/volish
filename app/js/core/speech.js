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
  const RETRY_START_MS = 1500;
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

  /** The recording for this text, if it is a library word that has one (and we're online). */
  function recordingFor(text) {
    const st = VS.store.settings();
    if (st.recorded === false || !navigator.onLine || !VS.byId) return "";
    const w = VS.findWord(text);
    const a = w && w.audio;
    if (!a) return "";
    return (st.voice === "uk" ? a.uk || a.us : a.us || a.uk) || "";
  }

  function speak(text, button, rate, quiet, retry = null) {
    if (!synth) {
      if (!quiet) notice(VS.t("This browser has no voice. Open the app in Chrome, Edge or Safari to hear words."));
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
      done() {
        if (activeSpeech !== entry) return;
        activeSpeech = null;
        clearTimeout(timer);
        if (button) button.classList.remove("is-speaking");
      },
    };
    const canRetry = () => !retry && (selected || voicesFor(lang).some((v) => v.localService === true));
    function restart() {
      entry.done();
      synth.cancel();
      speak(text, button, rate, quiet, { voiceURI: selected?.voiceURI });
    }
    u.onstart = () => {
      if (activeSpeech !== entry) return;
      started = true;
      clearTimeout(timer);
      hideDelayNote();
    };
    u.onend = entry.done;
    u.onerror = (e) => {
      if (activeSpeech !== entry) return;
      const code = e && e.error;
      if (!started && canRetry() && ["network", "voice-unavailable", "language-unavailable", "synthesis-failed"].includes(code)) {
        restart();
        return;
      }
      entry.done();
      // An interrupted pronunciation cannot change a newer button or show a stale error.
      if (code !== "canceled" && code !== "interrupted" && !quiet) notice(reasonFor(code));
    };
    timer = setTimeout(() => {
      if (activeSpeech !== entry || started) return;
      if (canRetry()) { restart(); return; }
      entry.done();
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
      entry.done();
      if (!quiet) notice(VS.t("The voice engine refused. Tap again — if it stays quiet, restart the browser."));
    }
  }

  function play(url, text, button, rate, quiet) {
    const audio = new Audio(url);
    const entry = { audio, done };
    player = entry;
    // Speaking speed applies to recordings too (Normal = 0.9 = as recorded).
    audio.playbackRate = Math.max(0.6, Math.min(1.4, (rate || VS.store.settings().rate) / 0.9));
    audio.preservesPitch = true;
    const timer = setTimeout(fallback, RECORDING_START_MS);
    function done() {
      if (player !== entry) return false;
      player = null;
      clearTimeout(timer);
      if (button) button.classList.remove("is-speaking");
      return true;
    }
    function fallback() {
      if (!done()) return;
      audio.pause();
      audio.removeAttribute("src");
      audio.load();
      speak(text, button, rate, quiet);
    }
    if (button) button.classList.add("is-speaking");
    audio.addEventListener("playing", () => {
      if (player !== entry) return;
      clearTimeout(timer);
      hideDelayNote();
    });
    audio.addEventListener("ended", done);
    audio.addEventListener("error", fallback);
    audio.play().catch(fallback);
  }

  const settingsAction = () => ({ label: "Settings", run: () => { location.hash = "#/settings"; } });

  VS.speech = {
    supported: !!synth,

    /** Say text. `button` (optional) shows a speaking state while it plays.
        `quiet` is for automatic speech: it never explains a silence. */
    say(text, button, rate, quiet) {
      if (!text) return;
      if (!VS.store.settings().sound) {
        if (!quiet) notice(VS.t("Sound is off, so the word stays quiet. Turn it on in Settings to hear words."), settingsAction(), "sound-off");
        return;
      }
      this.stop();
      const url = recordingFor(text);
      if (url) { play(url, text, button, rate, quiet); return; }
      speak(text, button, rate, quiet);
    },

    stop() {
      if (activeSpeech) {
        activeSpeech.done();
        synth.cancel();
      }
      if (player) {
        const { audio, done } = player;
        done();
        audio.pause();
        audio.removeAttribute("src");
        audio.load();
      }
    },

    /** Say a new word on its own — only if "Say new words automatically" is on. */
    auto(text) { if (VS.store.settings().autoplay) this.say(text, null, null, true); },
  };
})();
