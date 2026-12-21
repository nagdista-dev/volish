#!/usr/bin/env node
/* tools/tests/test_ai_prompt.js — the prompt sent to an AI follows the learner's
   saved level and spoken dialect, rebuilt at send time.
   ------------------------------------------------------------------
   Regression covered here: the card template used to be a const array
   evaluated once at page load, so the arabic: line kept naming the dialect
   captured then (Modern Standard Arabic for a first-run learner) and never
   followed a later change until reload. The builders must read the current
   settings on every call. Also covered: per-level example caps in the
   parser, and no MSA gloss examples priming every dialect.

       node tools/tests/test_ai_prompt.js        (no dependencies)
   ------------------------------------------------------------------ */
"use strict";
const path = require("path");

const settings = { level: "B1", dialect: "eg" };
global.window = { addEventListener() {} };
global.document = { addEventListener() {} };
/* Load the real registry first: VS.knownSenses/VS.wordKey live in core/vs.js
   and the prompts below must exclude meanings from the real VS.words. */
require(path.join(__dirname, "..", "..", "app", "js", "core", "vs.js"));
global.VS = global.window.VS;
global.VS.store = { settings: () => settings, setSetting: (n, v) => { settings[n] = v; } };
global.VS.importer = { TYPES: ["Noun", "Verb", "Adjective", "Adverb", "Phrase", "Phrasal Verb", "Idiom"] };
global.VS.icon = () => "";
require(path.join(__dirname, "..", "..", "app", "js", "core", "learner-profile.js"));
require(path.join(__dirname, "..", "..", "app", "js", "core", "ai-prompt.js"));
const VS = global.window.VS;

let failed = 0;
let cases = 0;
const ok = (cond, what) => { cases++; if (!cond) { failed++; console.log("  FAIL " + what); } };
const has = (text, needle, what) => ok(text.includes(needle), what + " — missing: " + JSON.stringify(needle));
const lacks = (text, needle, what) => ok(!text.includes(needle), what + " — should not contain: " + JSON.stringify(needle));

// B1 + Egyptian: level rules, spoken anchors, word's-own-level line.
let p = VS.aiPrompt({ word: "deliver" });
has(p, "CEFR level B1", "B1 in learner line");
has(p, "at most 12 words", "B1 definition cap in template");
has(p, "14 words or fewer, at B1 grammar", "B1 example cap in template");
has(p, "عايز", "Egyptian anchor want");
has(p, "دلوقتي", "Egyptian anchor now");
has(p, "أوي", "Egyptian anchor very");
has(p, "not my level", "level: line is the word's own level");
lacks(p, "يلعب", "no MSA play gloss example");
lacks(p, "يعزف", "no MSA play gloss example");

// Change settings mid-session: the NEXT prompt must follow, no reload.
settings.level = "A2";
settings.dialect = "ma";
p = VS.aiPrompt({ word: "deliver" });
has(p, "CEFR level A2", "A2 after change");
has(p, "10 words or fewer, at A2 grammar", "A2 example cap after change");
has(p, "Moroccan Arabic", "Moroccan dialect after change");
has(p, "بغيت", "Moroccan anchor want");
has(p, "دابا", "Moroccan anchor now");
has(p, "بزاف", "Moroccan anchor very");
lacks(p, "عايز", "Egyptian anchors gone after change");

// A1: identifying phrase, no passive, gated extras.
settings.level = "A1";
settings.dialect = "eg";
p = VS.aiPrompt({ word: "water" });
has(p, "You drink it.", "A1 identifying-phrase definition");
has(p, "8 words or fewer, at A1 grammar", "A1 example cap");
has(p, "present simple only", "A1 grammar rule");
has(p, "up to 2 very common synonyms", "A1 synonyms gated");

// C2: no stifling caps, but register still named.
settings.level = "C2";
settings.dialect = "sa";
p = VS.aiPrompt({ word: "resilient" });
has(p, "native-like", "C2 natural usage rule");
has(p, "أبغى", "Saudi anchor want");
has(p, "مرة", "Saudi anchor very");

// MSA choice: clear simple MSA, no dialect anchors.
settings.level = "B2";
settings.dialect = "msa";
p = VS.aiPrompt({ word: "deliver" });
has(p, "clear, simple Modern Standard Arabic", "MSA arabic line");
lacks(p, "Spoken anchors", "no anchors for MSA");

// Topic prompt caps the chosen words at the learner's level.
settings.level = "A2";
settings.dialect = "eg";
p = VS.aiPromptTopic("travel", 10);
has(p, "CEFR A2 or easier", "topic words capped at learner level");
lacks(p, "every block is a genuinely different meaning", "topic builder unchanged by the known-meanings check");

// From-Arabic prompt keeps the learner's spoken Arabic as written.
p = VS.aiPromptArabic(["عايز أروح"]);
has(p, "as I wrote it", "arabic input kept as written");
has(p, "do not rewrite it into fusha", "no fusha rewrite instruction");
lacks(p, "every block is a genuinely different meaning", "arabic builder unchanged by the known-meanings check");

// Parser: per-level example ceiling (prompt caps + slack), drop beyond it.
settings.level = "A1";
settings.dialect = "eg";
const long13 = "word: cat\nexample: " + Array(13).fill("word").join(" ") + "\ndefinition: an animal";
ok(!VS.parseAiWord(long13).example, "A1 parser drops a 13-word example");
const short7 = "word: cat\nexample: " + Array(7).fill("word").join(" ") + "\ndefinition: an animal";
ok(!!VS.parseAiWord(short7).example, "A1 parser keeps a 7-word example");
settings.level = "C2";
ok(!!VS.parseAiWord(long13).example, "C2 parser keeps the same 13-word example");

// Parser boundaries: exactly at the cap is kept, one word over is dropped.
const ex = (n) => "word: cat\nexample: " + Array(n).fill("word").join(" ") + "\ndefinition: an animal";
settings.level = "A1";
ok(!!VS.parseAiWord(ex(10)).example, "A1 parser keeps a 10-word example (at cap)");
ok(!VS.parseAiWord(ex(11)).example, "A1 parser drops an 11-word example (over cap)");
settings.level = "B1";
ok(!!VS.parseAiWord(ex(16)).example, "B1 parser keeps a 16-word example (at cap)");
ok(!VS.parseAiWord(ex(17)).example, "B1 parser drops a 17-word example (over cap)");

// Parser language gate: an Arabic-script mistakeWhy or memory hook is dropped
// (the trap/card itself is kept); English explanations stay.
settings.level = "B1";
settings.dialect = "eg";
const arabicWhyCard = VS.parseAiWord([
  "word: depend",
  "definition: to rely on someone or something",
  "wrong: It depends of the weather.",
  "right: It depends on the weather.",
  "why: «يعتمد على» is on, never of",
].join("\n"));
ok(!arabicWhyCard.mistakeWhy, "parser drops an Arabic-script mistakeWhy");
ok(arabicWhyCard.mistakeWrong === "It depends of the weather." && arabicWhyCard.mistakeRight === "It depends on the weather.",
  "parser keeps the trap sentences when mistakeWhy is dropped");
const englishWhyCard = VS.parseAiWord([
  "word: depend",
  "definition: to rely on someone or something",
  "wrong: It depends of the weather.",
  "right: It depends on the weather.",
  "why: Always depend on — never of, from or at.",
].join("\n"));
ok(englishWhyCard.mistakeWhy === "Always depend on — never of, from or at.", "parser keeps an English mistakeWhy");
const arabicMemoryCard = VS.parseAiWord([
  "word: depend",
  "definition: to rely on someone or something",
  "memory: تذكرها كصورة",
].join("\n"));
ok(!arabicMemoryCard.memory && arabicMemoryCard.word === "depend", "parser drops an Arabic-script memory hook, keeps the card");
const arabicMistakeCard = VS.parseAiWord([
  "word: depend",
  "definition: to rely on someone or something",
  "mistake: «يعتمد على»",
].join("\n"));
ok(!arabicMistakeCard.mistakeWhy, "parser drops Arabic-script why from the cleanMistake path");

// Display labels are English only: the level chip names the dialect in English.
const chip = String(VS.levelPick());
ok(chip.includes("Egyptian Arabic"), "level chip shows the English dialect name");
ok(!chip.includes('lang="ar"'), "level chip carries no lang=ar");

// No profile chosen yet: builders never throw (every sending surface gates
// on the profile, so this is preview-only).
settings.level = "";
settings.dialect = "";
ok(typeof VS.aiPrompt({ word: "deliver" }) === "string", "unset profile: aiPrompt still builds");
ok(VS.levelProfile() === null, "unset profile: no level profile invented");

// Anchorless dialect (Yemeni): the honest generic fallback, no invented anchors.
settings.level = "B1";
settings.dialect = "ye";
p = VS.aiPrompt({ word: "deliver" });
has(p, "Yemeni Arabic", "Yemeni dialect named");
has(p, "clearest everyday Arabic word", "anchorless dialect falls back to clearest everyday word");
lacks(p, "Spoken anchors", "no invented anchors for Yemeni");

// A country taught in simple MSA (Somalia) gets the MSA line, not a dialect one.
settings.dialect = "so";
p = VS.aiPrompt({ word: "deliver" });
has(p, "clear, simple Modern Standard Arabic", "Somalia uses the simple-MSA line");

// A single-word prompt stays inside the chat URL limit as aiOpen measures
// it: the full sent URL (base + ?q= + percent-encoded prompt) against 6000.
settings.level = "B1";
settings.dialect = "eg";
ok(("https://chatgpt.com/?q=" + encodeURIComponent(VS.aiPrompt({ word: "deliver" }))).length < 6000,
  "single-word prompt encoded fits the chat URL limit");

// Known meanings ride along in a new-meaning prompt (bank/بنك already stored):
// the AI is asked only for a DIFFERENT meaning, never the unqualified list.
VS.words = [{ id: "bank", word: "bank", sense: "financial institution", arabic: "بنك", definition: "a business that keeps or borrows money", type: "Noun" }];
VS.byId = { bank: VS.words[0] };
settings.level = "B1";
settings.dialect = "eg";
const knownBank = VS.knownSenses("bank");
p = VS.aiPrompt({ word: "bank", known: knownBank });
has(p, "بنك", "single+known carries the known arabic");
has(p, "financial institution", "single+known carries the known sense");
has(p, "DIFFERENT", "single+known asks for a DIFFERENT meaning");
has(p, "do not repeat or paraphrase", "single+known forbids paraphrases");
has(p, "every block is a genuinely different meaning", "silent check (4) on rewordings (single+known)");
lacks(p, "each common meaning", "single+known drops the unqualified solicitation");
ok(("https://chatgpt.com/?q=" + encodeURIComponent(p)).length < 6000,
  "single+known encoded prompt fits the chat URL limit");

// Worst-case known senses (long arabic, ~60-char sense, long definition):
// the rendered block caps at ~900 chars (definitions dropped first, then
// trailing entries) so the encoded URL still fits.
const longKnown = [0, 1, 2].map(() => ({
  arabic: "بنك ".repeat(80).trim(),
  sense: "financial institution ".repeat(4).trim().slice(0, 60),
  definition: "a business that keeps or borrows money ".repeat(6).trim(),
}));
p = VS.aiPrompt({ word: "bank", known: longKnown });
ok(("https://chatgpt.com/?q=" + encodeURIComponent(p)).length < 6000,
  "single+known worst-case encoded prompt fits the chat URL limit");

// Refresh intent forces the fixed one-block prompt, exclusion or not.
p = VS.aiPrompt({ word: "bank", known: knownBank }, { intent: "refresh" });
has(p, "exactly ONE block", "refresh with empty pin fields stays one-block");
lacks(p, "DIFFERENT", "refresh carries no exclusion instruction");
lacks(p, "already know these meanings", "refresh carries no known block");
lacks(p, "already known", "refresh carries no known-meaning silent check");
lacks(p, "borrows money", "refresh does not leak the known definition");

// A pin (arabic/context/sense) wins by omission: no exclusion block at all.
p = VS.aiPrompt({ word: "bank", arabic: "بنك", known: knownBank });
has(p, "exactly ONE block", "pinned single stays one-block");
lacks(p, "DIFFERENT", "pinned single carries no exclusion instruction");
lacks(p, "borrows money", "pinned single does not leak the known definition");

// Many: the known block is separate from the met block, and only for words
// that carry known senses (play has none here).
p = VS.aiPromptMany(["bank", "play"], [], [], [knownBank, []]);
has(p, "I already know these meanings", "many renders the known block");
has(p, "بنك", "many known block carries the known arabic");
has(p, "financial institution", "many known block carries the known sense");
has(p, "- bank: بنك (financial institution)", "many known lines carry the headword");
has(p, "different blocks must be genuinely different meanings, not rewordings of one meaning", "many forbids reworded blocks");
has(p, "every block is a genuinely different meaning", "silent check (4) on rewordings (many)");
lacks(p, "I met some of them in these sentences", "many known block is separate from the met block");
lacks(p, "never give the same Arabic word for two different meanings", "many drops the old same-Arabic rule");
// A pinned word in the many prompt gets no known line.
p = VS.aiPromptMany(["bank"], ["I went to the bank to deposit money."], [], [knownBank]);
lacks(p, "I already know these meanings", "many pinned word gets no known block");
lacks(p, "borrows money", "many pinned word does not leak the known definition");

// Split safety net: views/shared.js's AI actions call the prompt builders
// in core/ai-prompt.js. A bare aiPrompt() call there once shipped dead
// (ReferenceError) while this harness stayed green, because it never
// loaded shared.js. Load it and invoke the ai-copy action for real.
require(path.join(__dirname, "..", "..", "app", "js", "views", "shared.js"));
VS.byId = { w1: { id: "w1", word: "deliver" } };
(async () => {
  let copied = "", opened = "";
  VS.copyWithFeedback = async (text) => { copied = text; };
  VS.aiOpen = (to, text) => { opened = text; };
  try {
    await VS.actions["ai-copy"]({ dataset: { id: "w1" } });
    ok(copied.includes("deliver"), "ai-copy action builds its prompt via core/ai-prompt.js");
  } catch (e) { ok(false, "ai-copy action builds its prompt via core/ai-prompt.js (" + e.message + ")"); }
  try {
    VS.actions["ai-fill-open"]({ dataset: { id: "w1", to: "chatgpt" } });
    ok(opened.includes("deliver"), "ai-fill-open action builds its prompt via core/ai-prompt.js");
  } catch (e) { ok(false, "ai-fill-open action builds its prompt via core/ai-prompt.js (" + e.message + ")"); }
  // Refresh of a populated twin: fix-the-card wording only — no known/exclusion
  // block leaks in even though VS.words holds the same meaning.
  VS.byId = { w1: { id: "w1", word: "deliver" }, bank: { id: "bank", word: "bank", sense: "financial institution", arabic: "بنك", definition: "a business that keeps or borrows money", type: "Noun" } };
  try {
    await VS.actions["ai-copy"]({ dataset: { id: "bank" } });
    ok(copied.includes("bank") && copied.includes("exactly ONE block"), "ai-copy refresh of a twin stays one-block");
    ok(!copied.includes("DIFFERENT") && !copied.includes("already know these meanings") && !copied.includes("borrows money"),
      "ai-copy refresh of a twin carries no exclusion text");
  } catch (e) { ok(false, "ai-copy refresh of a twin stays one-block (" + e.message + ")"); }
  try {
    VS.actions["ai-fill-open"]({ dataset: { id: "bank", to: "chatgpt" } });
    ok(opened.includes("bank") && opened.includes("exactly ONE block"), "ai-fill-open refresh of a twin stays one-block");
    ok(!opened.includes("DIFFERENT") && !opened.includes("already know these meanings") && !opened.includes("borrows money"),
      "ai-fill-open refresh of a twin carries no exclusion text");
  } catch (e) { ok(false, "ai-fill-open refresh of a twin stays one-block (" + e.message + ")"); }
  /* Ask here (BYOK): preset resolution, the configured gate, SSE parsing
     and the failure-code map — the pure half of core/ai-prompt.js. */
  const C = VS._aiChat;
  ok(C && typeof C.configOf === "function", "BYOK helpers exposed");
  if (C) {
    let c = C.configOf({});
    ok(c.provider === "deepseek" && c.base === "https://api.deepseek.com/v1" && c.model === "deepseek-flash" && !c.configured,
      "BYOK defaults to the DeepSeek preset, unconfigured");
    c = C.configOf({ aiChat: true, aiKey: "k" });
    ok(c.configured === true && c.key === "k", "BYOK configured with switch + key");
    c = C.configOf({ aiChat: false, aiKey: "k" });
    ok(c.configured === false, "BYOK off switch blocks even with a key");
    c = C.configOf({ aiChat: true, aiProvider: "custom", aiBaseUrl: "http://127.0.0.1:11434/v1/", aiModel: "llama3", aiKey: "k" });
    ok(c.base === "http://127.0.0.1:11434/v1" && c.model === "llama3" && c.configured,
      "BYOK custom base URL (trailing slash trimmed) and model win");
    c = C.configOf({ aiChat: true, aiProvider: "bogus", aiKey: "k" });
    ok(c.provider === "deepseek", "BYOK unknown preset falls back to DeepSeek");
    c = C.configOf({ aiChat: true, aiProvider: "openai", aiModel: "gpt-4o", aiKey: "k" });
    ok(c.base === "https://api.openai.com/v1" && c.model === "gpt-4o", "BYOK explicit model overrides the preset pick");
    c = C.configOf({ aiChat: true, aiProvider: "openrouter", aiKey: "k" });
    ok(c.base === "https://openrouter.ai/api/v1" && !!c.model, "BYOK OpenRouter preset resolves with a model");
    c = C.configOf({ aiChat: true, aiProvider: "groq", aiKey: "k" });
    const groq = C.providers.find((p) => p.id === "groq");
    ok(c.base === "https://api.groq.com/openai/v1" && c.configured && groq.keyUrl === "https://console.groq.com/keys" &&
       groq.models.includes("openai/gpt-oss-20b") && !groq.models.includes("llama-3.3-70b-versatile"),
      "BYOK Groq preset resolves with its keys page and current models");
    const ids = C.providers.map((p) => p.id);
    ok(new Set(ids).size === ids.length && ids.includes("deepseek") && ids.includes("openai") && ids.includes("custom"),
      "BYOK presets are unique and cover deepseek/openai/custom");
    ok(C.providers.every((p) => p.id === "custom" || /^https:\/\//.test(p.base)), "BYOK every preset but custom carries an https base");
    ok(C.errorCode(401) === "auth" && C.errorCode(403) === "auth" && C.errorCode(402) === "balance" &&
       C.errorCode(404) === "model" && C.errorCode(429) === "rate" && C.errorCode(503) === "server" && C.errorCode(400) === "failed",
      "BYOK status-to-code map");
    const t1 = C.sseChunk('data: {"choices":[{"delta":{"content":"hel"}}]}');
    ok(t1 && t1.text === "hel", "BYOK SSE delta text");
    const t2 = C.sseChunk("data: [DONE]");
    ok(t2 && t2.done === true, "BYOK SSE done marker");
    ok(C.sseChunk("not a data line") === null && C.sseChunk('data: {"choices":[]}') === null && C.sseChunk("data: nope") === null,
      "BYOK SSE noise lines are ignored");
    ok(typeof VS.aiErrorText === "function" && VS.aiErrorText("auth").length > 3 && VS.aiErrorText("bogus") === VS.aiErrorText("failed"),
      "BYOK error words exist and unknown codes fall back");
    const modelIdList = C.modelIds({ data: [{ id: "b-model" }, { id: "a-model" }, { id: "b-model" }, { nope: 1 }] });
    ok(JSON.stringify(modelIdList) === JSON.stringify(["a-model", "b-model"]), "BYOK modelIds dedupes and sorts");
    ok(C.modelIds(null).length === 0 && C.modelIds({}).length === 0, "BYOK modelIds tolerates junk payloads");
    const groqCfg = C.configOf({ aiChat: true, aiProvider: "groq", aiKey: "k" });
    ok(C.healFor(groqCfg, ["openai/gpt-oss-120b", "other"]) === "openai/gpt-oss-120b",
      "BYOK heal prefers the preset model the provider carries");
    ok(C.healFor(groqCfg, ["zzz-first"]) === null && C.healFor(groqCfg, []) === null,
      "BYOK heal never falls back to an arbitrary first-of-list model");
    ok(C.healFor(C.configOf({ aiChat: true, aiProvider: "openrouter", aiKey: "k" }),
      ["some/paid-model", "other/model:free"]) === "other/model:free",
      "BYOK heal takes a :free variant over an unknown paid model");
    /* Reliability pass (2026-12-21): normalization, honest codes. */
    ok(C.normalizeBase("https://api.deepseek.com/v1/chat/completions") === "https://api.deepseek.com/v1",
      "BYOK base pasted as the full chat endpoint loses its tail");
    ok(C.normalizeBase("api.groq.com/openai/v1/") === "https://api.groq.com/openai/v1",
      "BYOK base without a scheme gains https");
    ok(C.normalizeBase("localhost:11434/v1") === "http://localhost:11434/v1",
      "BYOK local base stays http");
    ok(C.normalizeBase("https://generativelanguage.googleapis.com/v1beta") === "https://generativelanguage.googleapis.com/v1beta/openai",
      "BYOK Gemini native base gains /openai");
    ok(C.normalizeModel("models/gemini-3.8-flash", "gemini") === "gemini-3.8-flash" &&
       C.normalizeModel("models/gemini-3.8-flash", "https://generativelanguage.googleapis.com/v1beta/openai/") === "gemini-3.8-flash" &&
       C.normalizeModel("models/gemini-3.8-flash", "openai") === "models/gemini-3.8-flash",
      "BYOK Gemini ids lose the models/ prefix only for Gemini");
    c = C.configOf({ aiChat: true, aiProvider: "gemini", aiModel: "models/gemini-3.8-flash", aiKey: "k" });
    ok(c.model === "gemini-3.8-flash", "BYOK saved Gemini model is normalised on resolve");
    c = C.configOf({ aiChat: true, aiProvider: "openai", aiKey: " \"sk-pasted\" " });
    ok(c.key === "sk-pasted", "BYOK pasted key loses surrounding quotes and spaces");
    c = C.configOf({ aiChat: false, aiProvider: "custom", aiKey: "k" });
    ok(!c.configured && c.missing.includes("switch") && c.missing.includes("base") && c.missing.includes("model") && !c.missing.includes("key"),
      "BYOK missing names each blocking piece, not just the key");
    const gemini = C.providers.find((p) => p.id === "gemini");
    ok(gemini.models[0] === "gemini-3.5-flash-lite" && !gemini.models.some((m) => m.includes("2.0")),
      "BYOK Gemini preset is current and free-first (2.0 shut down 2026-06-01)");
    const orPreset = C.providers.find((p) => p.id === "openrouter");
    ok(orPreset.models.every((m) => m.endsWith(":free") || m === "openrouter/free"),
      "BYOK OpenRouter preset defaults are all free variants");
    ok(C.errorCode(400, "models/gemini-2.0-flash is not found for API version v1beta") === "model",
      "BYOK a 400 naming a missing model is a model failure");
    ok(C.errorCode(400, "The prompt is too long: exceeds the maximum context length") === "context",
      "BYOK a context-length refusal gets its own code");
    ok(C.errorDetail('{"error":{"message":"API key expired. Please renew."}}') === "API key expired. Please renew.",
      "BYOK provider error message is read from the body");
    ok(C.errorDetail('{"promptFeedback":{"blockReason":"SAFETY"}}').includes("SAFETY") &&
       C.errorDetail("<html>Bad Gateway</html>") === "" && C.errorDetail("") === "",
      "BYOK safety refusals surface; non-JSON bodies stay empty");
    ok(C.netCode(new TypeError("Failed to fetch"), false) === "network",
      "BYOK a browser fetch TypeError is unreachable, not offline");
    ok(C.netCode({ name: "TimeoutError" }, false) === "timeout" && C.netCode({ name: "AbortError" }, true) === "timeout",
      "BYOK timeouts are told apart from a learner stop");
    const chunkArr = C.sseChunk('data: {"choices":[{"delta":{"content":[{"type":"text","text":"hel"}]}}]}');
    ok(chunkArr && chunkArr.text === "hel", "BYOK SSE parts-array content reads as text");
    ok(C.sseChunk('data: {"choices":[{"delta":{"reasoning_content":"thinking…"}}]}') === null,
      "BYOK SSE reasoning-only chunks stay out of the answer");
    ok(typeof VS.aiErrorText("network") === "string" && VS.aiErrorText("network").includes("reach") &&
       typeof VS.aiErrorText("context") === "string" && typeof VS.aiErrorText("timeout") === "string",
      "BYOK new failure words exist");
    /* Four surfaces, one runner: heal on a real 404 must save the
       free pick, announce it, and still answer; a stream failure
       must fall back to a plain JSON ask; an SSE tail without a
       trailing newline must not be lost. */
    settings.aiChat = true; settings.aiProvider = "gemini"; settings.aiBaseUrl = "";
    settings.aiModel = "gemini-2.0-flash"; settings.aiKey = "k"; settings.aiProviderPrefs = {};
    const enc = new TextEncoder();
    const readerOf = (parts) => {
      let i = 0;
      return { read: async () => (i < parts.length ? { done: false, value: enc.encode(parts[i++]) } : { done: true, value: undefined }) };
    };
    const realFetch = global.fetch;
    let calls = [];
    global.fetch = async (url, opts) => {
      calls.push({ url: String(url), body: opts && opts.body ? JSON.parse(opts.body) : null });
      if (String(url).endsWith("/models")) {
        return { ok: true, status: 200, text: async () => JSON.stringify({ data: [{ id: "models/gemini-3.8-flash" }, { id: "models/gemini-3.5-flash-lite" }] }) };
      }
      const bod = JSON.parse(opts.body);
      if (bod.model === "gemini-2.0-flash") {
        return { ok: false, status: 404, text: async () => JSON.stringify({ error: { message: "models/gemini-2.0-flash is not found" } }) };
      }
      return { ok: true, status: 200, body: { getReader: () => readerOf([
        'data: {"choices":[{"delta":{"content":"hel"}}]}\n',
        'data: {"choices":[{"delta":{"content":"lo"}}]}',
      ]) } };
    };
    let switched = null;
    const healedAnswer = await VS.aiChatRun("word: borrow", { onSwitch: (sw) => { switched = sw; } });
    ok(healedAnswer === "hello", "BYOK streamed answer survives a missing final newline");
    ok(switched && switched.from === "gemini-2.0-flash" && switched.to === "gemini-3.5-flash-lite" &&
       settings.aiModel === "gemini-3.5-flash-lite",
      "BYOK heal saves the free preset pick and announces the switch");
    calls = [];
    global.fetch = async (url, opts) => {
      const bod = JSON.parse(opts.body);
      calls.push({ stream: bod.stream });
      if (bod.stream) return { ok: true, status: 200, body: { getReader: () => readerOf(["data: {}\n"]) } };
      return { ok: true, status: 200, text: async () => JSON.stringify({ choices: [{ message: { content: [{ type: "text", text: "json hi" }] } }] }) };
    };
    settings.aiModel = "gemini-3.5-flash-lite";
    const jsonAnswer = await VS.aiChatRun("word: borrow", {});
    ok(jsonAnswer === "json hi" && calls.length === 2 && calls[0].stream === true && calls[1].stream === false,
      "BYOK an empty stream falls back to one non-stream ask");
    global.fetch = async () => ({ ok: false, status: 401, text: async () => JSON.stringify({ error: { message: "API key expired" } }) });
    let authErr = null;
    try { await VS.aiChatRun("word: borrow", {}); } catch (e) { authErr = e; }
    ok(authErr && authErr.code === "auth" && authErr.detail.includes("expired"),
      "BYOK auth failures carry the provider's own words");
    global.fetch = realFetch;
  }
  console.log(failed ? `ai-prompt FAILED: ${failed}/${cases}` : `ai-prompt OK (${cases} checks)`);
  process.exit(failed ? 1 : 0);
})();
