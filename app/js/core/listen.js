/* core/listen.js — the app listens to you say a word (Speak) or a
   whole chunk (the Shadowing room's Say it).
   ------------------------------------------------------------------
   Uses the browser's own speech recognition (Web Speech API). It needs no
   key and no account, but it is the browser's service, not the app's:
   Chrome and Edge send the audio to their speech servers; Safari can
   recognise on the device. The Speak screen says so, and Settings →
   Speak practice switches it off. Firefox has no recognition, so Speak
   simply doesn't appear there.

     VS.listen.supported          → can this browser listen (and is it on)?
     VS.listen.hear(word)       → Promise<{ ok, heard, error }>  (Speak)
     VS.listen.hearPhrase()     → Promise<{ heard, guesses, error }> (raw,
                                  for the room to score word by word)
   ------------------------------------------------------------------ */
(function () {
  "use strict";

  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  let active = null;

  /** Does what you said match the word? Any of the browser's guesses counts,
      and a guess that contains the word ("a borrow") counts too. */
  function matches(guesses, word) {
    const want = VS.normalise(word).replace(/[^a-z' ]/g, "");
    return guesses.some((g) => {
      const got = VS.normalise(g).replace(/[^a-z' ]/g, "");
      return got === want || (" " + got + " ").includes(" " + want + " ");
    });
  }

  /* One recognition run, raw guesses out. hear() judges them
     against its word; hearPhrase() hands them to the caller. */
  function runRecognition() {
    return new Promise((resolve) => {
      if (!SR) { resolve({ guesses: [], error: "unsupported" }); return; }
      VS.listen.stop();
      const r = new SR();
      r.lang = VS.store.settings().voice === "uk" ? "en-GB" : "en-US";
      r.interimResults = false;
      r.maxAlternatives = 5;
      let done = false;
      const finish = (out) => { if (!done) { done = true; active = null; resolve(out); } };
      r.onresult = (e) => {
        const guesses = [...e.results[0]].map((a) => a.transcript.trim());
        finish({ guesses, error: "" });
      };
      r.onerror = (e) => finish({ guesses: [], error: e.error || "error" });
      r.onend = () => finish({ guesses: [], error: "no-speech" });
      active = r;
      VS.speech.stop();          // don't let the app's own voice answer for you
      try { r.start(); } catch (e) { finish({ guesses: [], error: "busy" }); }
    });
  }

  VS.listen = {
    get supported() { return !!SR && VS.store.settings().speak !== false; },
    available: !!SR,

    hear(word) {
      return runRecognition().then((r) => ({
        ok: !!r.guesses.length && matches(r.guesses, word),
        heard: r.guesses[0] || "",
        error: r.error,
      }));
    },

    hearPhrase() {
      return runRecognition().then((r) => ({
        heard: r.guesses[0] || "",
        guesses: r.guesses,
        error: r.error,
      }));
    },

    stop() { if (active) { try { active.abort(); } catch (e) { /* already stopped */ } active = null; } },
  };
})();
