// Regression tests for delayed, interrupted and unavailable pronunciation.
"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const path = require("node:path");
const source = fs.readFileSync(path.join(__dirname, "../../app/js/core/speech.js"), "utf8");
const device = { name: "Device", lang: "en-US", voiceURI: "device", localService: true };
const remote = { name: "Google Natural", lang: "en-US", voiceURI: "remote", localService: false };
const british = { name: "Device UK", lang: "en-GB", voiceURI: "uk", localService: true };

function fixture(overrides = {}, voices = [remote, device, british], online = true) {
  const timers = new Map(), sent = [], notices = [], audios = [];
  let now = 0, nextId = 0, canceled = 0, resumed = 0;
  const settings = { sound: true, voice: "us", rate: 0.9, ...overrides };
  const synth = {
    paused: false,
    getVoices: () => [...voices],
    speak: (u) => sent.push(u),
    cancel: () => { canceled++; sent.at(-1)?.onerror?.({ error: "canceled" }); },
    resume() { resumed++; this.paused = false; },
  };
  class Audio {
    constructor(url) { this.url = url; this.events = {}; this.paused = false; audios.push(this); }
    addEventListener(name, f) { this.events[name] = f; }
    pause() { this.paused = true; }
    removeAttribute() { this.url = ""; }
    load() {}
    play() { return Promise.resolve(); }
  }
  const lookups = [];
  const VS = { t: (s) => s, toast: (s) => notices.push(s), byId: {}, store: { settings: () => settings },
    findWord: (word) => ({ word, audio: overrides.noSavedAudio ? null : { us: "us.mp3", uk: "uk.mp3" } }),
    autofill: { enabled: () => settings.autofill !== false,
      pronunciation: (word, signal) => new Promise((resolve) => lookups.push({ word, signal, resolve })) } };

  vm.runInNewContext(source, {
    window: { speechSynthesis: synth }, document: { querySelector: () => null }, navigator: { onLine: online },
    VS, Audio, AbortController, SpeechSynthesisUtterance: function (text) { this.text = text; },
    setTimeout(fn, delay) { timers.set(++nextId, [now + delay, fn]); return nextId; },
    clearTimeout: (id) => timers.delete(id),
  });
  return { say: (text = "Incessant", btn, quiet) => VS.speech.say(text, btn, null, quiet), stop: () => VS.speech.stop(),
    sent, notices, audios, lookups, synth, get canceled() { return canceled; }, get resumed() { return resumed; },
    tick(ms) {
      const target = now + ms;
      for (;;) {
        const next = [...timers].filter(([, [at]]) => at <= target).sort((a, b) => a[1][0] - b[1][0])[0];
        if (!next) break;
        timers.delete(next[0]); now = next[1][0]; next[1][1]();
      }
      now = target;
    },
  };
}
const button = () => { const flags = new Set(); return { classList: { add: (c) => flags.add(c), remove: (c) => flags.delete(c) }, flags }; };

{
  const f = fixture({ recorded: false });
  f.synth.paused = true;
  const btn = button();
  f.say("Incessant", btn);
  assert.equal(f.sent[0].voice, device);
  assert.equal(f.canceled, 0);
  assert.equal(f.resumed, 1);
  f.tick(750);
  assert.equal(f.sent[1].voice, british);
  assert.equal(f.notices.length, 0);
  f.sent[0].onstart(); // An onset reported after cancellation is stale.
  f.sent[0].onend(); // Late callback from the canceled request.
  assert.ok(btn.flags.has("is-speaking"));
  f.sent[1].onstart();
  f.tick(2000);
  assert.equal(f.sent.length, 2);
  f.sent[1].onend();
  assert.equal(btn.flags.size, 0);
}
{
  const f = fixture({ recorded: true, voice: "uk" });
  const btn = button();
  f.say("Incessant", btn);
  assert.equal(f.audios[0].url, "uk.mp3");
  f.tick(1000);
  assert.equal(f.audios[0].paused, true);
  assert.equal(f.sent[0].voice, british);
  f.audios[0].events.ended();
  assert.ok(btn.flags.has("is-speaking"));
  f.stop();
  assert.equal(btn.flags.size, 0);
}
{
  const f = fixture({ recorded: true });
  f.say();
  f.audios[0].events.playing();
  f.tick(3000);
  assert.equal(f.sent.length, 0, "a playing recording may finish at its own pace");
  f.audios[0].events.ended();
}
{
  const f = fixture({ recorded: true, voice: "uk" }, [remote, device], false);
  f.say();
  assert.equal(f.audios.length, 0);
  assert.equal(f.sent[0].voice, device);
}
{
  const f = fixture({ recorded: false });
  f.say("A");
  f.say("B");
  f.sent[0].onerror({ error: "network" });
  f.sent[1].onerror({ error: "not-allowed" });
  f.tick(3000);
  assert.equal(f.sent.length, 2, "permission failure must not retry");
  assert.match(f.notices[0], /browser blocked/);
}
{
  const f = fixture({ recorded: false, voice: "uk" }, []);
  f.say("Incessant", null, true);
  assert.equal(f.sent[0].lang, "en-GB");
  f.tick(3000);
  assert.equal(f.notices.length, 0, "automatic pronunciation stays quiet on failure");
}
{
  const f = fixture({ recorded: false });
  const first = button(), latest = button();
  f.say("Incessant", first);
  f.tick(749);
  f.say("opportunity", latest);
  f.sent[0].onstart(); f.sent[0].onend();
  assert.equal(f.canceled, 1);
  assert.equal(first.flags.size, 0);
  assert.ok(latest.flags.has("is-speaking"));
  assert.deepEqual(f.sent.map((u) => [u.text, u.lang]), [["Incessant", "en-US"], ["opportunity", "en-US"]]);
  f.tick(100); // The first tap's old deadline cannot start over.
  f.sent[1].onstart(); f.sent[1].onend();
  f.tick(2000);
  assert.equal(f.sent.length, 2);
  assert.equal(f.notices.length, 0);
  assert.equal(latest.flags.size, 0);
}
(async () => {
  const f = fixture({ recorded: true, noSavedAudio: true, voice: "uk" });
  const btn = button();
  f.say("Explain", btn);
  assert.equal(f.lookups[0].word, "Explain");
  assert.equal(f.sent.length, 0);
  assert.ok(btn.flags.has("is-speaking"));
  f.lookups[0].resolve({ us: "dictionary-us.mp3", uk: "dictionary-uk.mp3" });
  await Promise.resolve();
  assert.equal(f.audios[0].url, "dictionary-uk.mp3");
  f.audios[0].events.playing();
  f.audios[0].events.ended();
  assert.equal(btn.flags.size, 0);

  const canceled = fixture({ recorded: true, noSavedAudio: true });
  canceled.say("Incessant");
  canceled.say("Explain");
  assert.equal(canceled.lookups[0].signal.aborted, true);
  canceled.lookups[0].resolve({ us: "stale.mp3" });
  await Promise.resolve();
  assert.equal(canceled.audios.length, 0);
  canceled.tick(6000);
  assert.equal(canceled.lookups[1].signal.aborted, true);
  assert.equal(canceled.sent[0].text, "Explain");

  for (const [settings, text, quiet, online] of [
    [{ recorded: false }, "Explain", false, true],
    [{ autofill: false }, "Explain", false, true],
    [{}, "Explain", false, false],
    [{}, "Explain this sentence.", false, true],
    [{}, "Explain", true, true],
  ]) {
    const off = fixture({ recorded: true, noSavedAudio: true, ...settings }, [device], online);
    off.say(text, null, quiet);
    assert.equal(off.lookups.length, 0);
    assert.equal(off.sent[0].text, text);
  }
  console.log("speech: playback, cancellation, timeout and privacy cases passed");
})().catch((error) => { console.error(error); process.exitCode = 1; });
