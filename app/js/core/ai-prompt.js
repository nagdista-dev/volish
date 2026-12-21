/* core/ai-prompt.js — AI prompt builders and answer parsers.
   ------------------------------------------------------------------
   Every AI answer is a stack of complete word cards — one per meaning
   (cardLines below). The learner copies a prompt into any AI chat and
   pastes the answer back; the parsers keep only fields that pass the
   same checks as typing. Prompts are built fresh on every call so the
   level/dialect lines follow the learner's saved choices (core/
   learner-profile.js). This file was views/shared.js lines 289-521
   before the 2026-12-09 split; the copy/paste UI stayed in shared.js.

   "Ask here" (BYOK) at the bottom is the in-app door: with the learner's
   own API key (Settings, this device only), the same prompt goes to an
   OpenAI-compatible chat endpoint and the answer returns into these
   parsers — the learner never leaves the site. Copy/open stay as the
   fallback for learners without a key.
   ------------------------------------------------------------------ */
(function () {
  "use strict";

  /* Every AI answer is a stack of complete word cards — one per meaning.
     The same lines serve one word and many, so a learner who learns one
     prompt has learned them all.
     Built fresh for every prompt, never cached: the level and dialect lines
     are baked from the learner's saved choices, and a template built once at
     page load kept sending the first dialect the learner ever picked (or
     Modern Standard Arabic for a first-run learner) until the next reload.
     The caps and the level-gated fields ride inside the lines themselves,
     where the writing happens. */
  const cardLines = () => {
    const p = VS.levelProfile();
    const lv = VS.levelCode() || "B1";
    const defMax = p ? p.defMax : 12;
    const exMax = p ? p.exMax : 14;
    const low = lv === "A1" || lv === "A2";   // below B1 the extras fire noise, not help
    return [
      "word: <the English base form>",
      "sense: <2–4 English words naming THIS meaning — REQUIRED, never blank and never just the part of speech. E.g. games and sport, music>",
      VS.aiArabicLine(),
      lv === "A1"
        ? "definition: <one identifying phrase, " + defMax + " words or fewer, using only words I already know (You drink it.)>"
        : "definition: <one simple English definition, " + defMax + " words or fewer, using only " + lv + "-or-easier words — learner-dictionary style>",
      "example: <one natural example sentence, " + exMax + " words or fewer, at " + lv + " grammar, that uses the word in THIS meaning>",
      "type: <Noun, Verb, Adjective, Adverb, Phrase, Phrasal Verb or Idiom>",
      "level: <the CEFR level of THIS word itself: A1, A2, B1, B2, C1 or C2 — not my level>",
      "ipa: <American English IPA inside /slashes/>",
      low
        ? "synonyms: <up to 2 very common synonyms at or below my level, comma-separated, or — if none>"
        : "synonyms: <up to 3 words with the same meaning, comma-separated, or —>",
      low
        ? "antonyms: <1 very common opposite everyone knows, or —>"
        : "antonyms: <up to 3 opposites, comma-separated, or —>",
      "goes with: <up to 3 natural word partners for THIS meaning (play the piano), comma-separated, or —>",
      "memory: <a short memory hook in English, 12 words or fewer, that ties this meaning to the word, or —>",
      low
        ? "# one mistake Arab learners often make with THIS meaning at my level — only if it is real and specific; otherwise — for all three:"
        : "# one mistake Arab learners often make with THIS meaning — only when it is real and specific; otherwise — for all three:",
      "wrong: <the wrong sentence, or —>",
      "right: <the correct sentence, or —>",
      "why: <one short line in English explaining the rule, or —>",
    ];
  };
  /* differentCheck=false for a fixed/refresh prompt (its wording must stay
     byte-identical: one pinned meaning, nothing to exclude) and for the
     topic/arabic builders (unchanged by this feature — check (4) belongs
     to the wizard's new-meaning prompts). */
  const answerShape = (differentCheck) => {
    const lv = VS.levelCode() || "B1";
    const checkDifferent = differentCheck !== false;
    return [
      "",
      "Put ALL the blocks inside ONE markdown code block (```markdown … ```) so I can copy it in one tap — nothing outside it.",
      "Each block has exactly these lines, with a blank line between blocks. Every line is in English except the arabic: line — including the memory hook and the mistake's why:",
      ...cardLines(),
      "",
      "Before sending, silently check every block and rewrite any that fail: (1) " + VS.dialectCheck() +
        "; (2) definition and example stay within the " + lv + " limits above, and the example uses THIS meaning; " +
        "(3) sense: names THIS meaning and level: is this word's own level" +
        (checkDifferent ? "; (4) every block is a genuinely different meaning, not a rewording of another block or of a meaning I listed as already known" : "") +
        ". If a block fails, fix it before you reply — no explanation, just the code block.",
    ];
  };

  /* One already-known meaning as a prompt line (definition truncated here,
     at render time; withDef=false is the many-prompt budget fallback). */
  const knownEntryLine = (k, withDef, word) => {
    if (!k) return "";
    const ar = String(k.arabic || "").trim();
    const se = String(k.sense || "").trim();
    const def = withDef === false ? "" : String(k.definition || "").trim().slice(0, 80);
    const parts = [];
    if (ar) parts.push(ar);
    if (se) parts.push("(" + se + ")");
    let line = parts.join(" ");
    if (def) line += (line ? " — " : "") + def;
    return line ? "- " + (word ? word + ": " : "") + line : "";
  };
  /* Single-word known block, capped at ~900 chars so the encoded prompt
     stays inside the chat URL limit (VS.aiOpen, 6000): definitions drop
     first, then trailing entries drop (cap 3 entries to begin with). */
  const knownLinesOf = (list) => {
    const entries = (Array.isArray(list) ? list : []).filter(Boolean).slice(0, 3);
    let lines = entries.map((k) => knownEntryLine(k, true)).filter(Boolean);
    if (lines.join("\n").length > 900) lines = entries.map((k) => knownEntryLine(k, false)).filter(Boolean);
    while (lines.length > 1 && lines.join("\n").length > 900) lines.pop();
    if (lines.join("\n").length > 900) lines = [lines.join("\n").slice(0, 900)];
    return lines;
  };

  function aiPrompt(w, opts) {
    const refresh = !!(opts && opts.intent === "refresh");
    // w.known never joins the fixed test: known senses alone still ask for
    // OTHER meanings. A pin (or refresh intent) wins by omission — no
    // exclusion block renders at all, and the one-block wording stands alone.
    const fixed = refresh || !!(w.context || w.arabic || w.sense);
    const build = (knownLines) => {
      const head = [
        VS.aiLearnerLine() + " Help me with the English word “" + w.word + "”" + (w.sense ? " (" + w.sense + ")" : "") + ".",
        w.context ? "I met it in this sentence: “" + w.context + "” — use THAT meaning." : "",
        w.arabic ? "My current Arabic meaning is: " + w.arabic + " — keep this meaning; fix the Arabic if it is wrong." : "",
        w.sense ? "My label for this meaning is: " + w.sense + "." : "",
        ...(knownLines.length ? ["I already know these meanings — do not repeat or paraphrase them:", ...knownLines] : []),
      ].filter(Boolean).join("\n");
      return [head, "",
        fixed
          ? "Give exactly ONE block — this one meaning only. Do not add other meanings."
          : knownLines.length
            ? "Give only a clearly DIFFERENT common meaning — do not repeat or paraphrase any meaning above; do not invent a rare meaning just to differ: if no other common meaning exists, repeat the known one as the only block."
            : "Give each common meaning of “" + w.word + "” its own block — up to 4. Example: play (games and sport) is one block; play (music) is another. Skip rare meanings. If it has one common meaning, one block only.",
        ...answerShape(!fixed)].join("\n");
    };
    let known = fixed ? [] : knownLinesOf(w.known);
    let prompt = build(known);
    // Encoded-length guard behind the raw ~900-char cap above: the base
    // prompt alone is already ~5.3k encoded chars and Arabic expands ~6x
    // in a URL, so raw length alone can still bust VS.aiOpen's 6000 limit.
    // Drop trailing known lines, then trim the last one, until it fits.
    while (known.length > 1 && encodeURIComponent(prompt).length > 5970) {
      known = known.slice(0, -1);
      prompt = build(known);
    }
    if (known.length === 1) {
      while (known[0].length > 2 && encodeURIComponent(prompt).length > 5970) {
        known = [known[0].slice(0, -8)];
        prompt = build(known);
      }
    }
    return prompt;
  }
  VS.aiPrompt = aiPrompt;

  /** Several words I already know I want — with the sentences they were
      met in and the Arabic meanings the learner already knows. */
  VS.aiPromptMany = (words, contexts, arabics, knowns) => {
    const met = words.map((word, i) => {
      const c = (contexts || [])[i];
      const ar = (arabics || [])[i];
      if (!c && !ar) return "";
      return "- " + word + (c ? ": “" + c + "”" : "") + (ar ? " — the meaning I know: " + ar : "");
    }).filter(Boolean);
    // Known meanings, in their own block (never merged into `met`): a word
    // with a met pin gets no known line — the pin already picks its meaning.
    // Budget-capped (~1200 chars): definitions drop first, then the block is cut.
    const knownEntries = [];
    words.forEach((word, i) => {
      if ((contexts || [])[i] || (arabics || [])[i]) return;
      (Array.isArray((knowns || [])[i]) ? knowns[i] : []).forEach((k) => { if (k) knownEntries.push({ word, k }); });
    });
    let knownText = knownEntries.map((e) => knownEntryLine(e.k, true, e.word)).filter(Boolean).join("\n");
    if (knownText.length > 1200) knownText = knownEntries.map((e) => knownEntryLine(e.k, false, e.word)).filter(Boolean).join("\n");
    if (knownText.length > 1200) knownText = knownText.slice(0, 1200);
    const known = knownText ? knownText.split("\n").filter(Boolean) : [];
    return [VS.aiLearnerLine() + " For EACH of these English words, give a complete word card:", words.join(", "),
      ...(met.length ? ["", "I met some of them in these sentences, and I know some in Arabic — use THAT meaning for those words:", ...met] : []),
      ...(known.length ? ["", "I already know these meanings — do not repeat or paraphrase them; for these words give only different meaning(s):", ...known] : []),
      "",
      "One block per word. If a word has two very common, clearly different meanings (like play: games and sport / play: music), give it two blocks — no more than two per word, each with its own sense and arabic. When I give a sentence or an Arabic meaning, use THAT meaning only. The arabic: line of each block must follow the template line exactly — my spoken dialect, or clear simple Modern Standard Arabic if that is what I chose — and different blocks must be genuinely different meanings, not rewordings of one meaning.",
      ...answerShape()].join("\n");
  };
  /** The most useful words about a topic, at a level. The level caps the
      words themselves here, not just the writing: an A2 learner asking for
      travel words needs A2 travel words, not C1 words defined simply. */
  VS.aiPromptTopic = (topic, n) => [
    VS.aiLearnerLine() + " Choose the " + n + " most useful English words and phrases about “" + topic + "” for my level.",
    "Every word you choose must be CEFR " + (VS.levelCode() || "B1") + " or easier — never above my level, unless the topic has no word at my level for something people there really need (then, and only then, take the common word everyone uses). Pick the words people really use in that situation. One block per word, with the meaning that fits this topic:",
    ...answerShape(false)].join("\n");
  /** A paper note (views/notes.js): write one from my title, or tidy
      the draft I already have. The answer comes straight back onto the
      sheet, so the shape is pinned: only the note, light markdown the
      app can set (headings, lists, bold, ==highlight==), English at my
      level, and any Arabic help in my own spoken dialect. */
  VS.aiPromptNote = (title, bodyText, mode) => {
    const d = VS.myDialect();
    const dialectLine = d
      ? "I speak " + d[1] + " at home. If a short Arabic help line would genuinely help me remember a rule, write it in that spoken Arabic — the way a friend there would say it, not news or textbook Arabic. Keep such lines rare and short; the note itself stays in English."
      : "Any short Arabic help line must be in clear, simple Modern Standard Arabic with everyday words. Keep such lines rare; the note itself stays in English.";
    const mine = String(bodyText || "").trim();
    const task = mode === "tidy" && mine
      ? "Here is my draft note. Tidy it into a clean study note: keep every fact and example I wrote, fix the English, and format it so I can revise from it."
      : "Write a complete study note on this topic for me: the rule in one clear sentence first, then how to use it, with short everyday examples (at most three per point), and the mistakes Arabic speakers usually make with it, each with the correct form. Keep it as short as the topic allows — a note I can revise in two minutes, not an essay.";
    return [
      VS.aiLearnerLine() + " " + task,
      dialectLine,
      "Reply with the finished note inside ONE markdown code block (```markdown … ```) so I can copy it in one tap — nothing outside the block: no introduction, no explanation of what you did, no closing words. Format it in simple markdown: a \"#\" heading only if the note truly needs sections, \"##\" for a part title, \"-\" for bullet lists, \"1.\" for numbered steps, \"**bold**\" for the few words that carry the rule, \"==highlighted==\" for one thing to remember, \">\" for one short line to say to myself, and a \"| Wrong | Correct |\" markdown table (with a --- separator row) when comparing mistakes with their fixes. Short paragraphs, one idea each.",
      "Title: " + title,
      mine ? "My draft:\n" + mine.slice(0, 6000) : "",
    ].filter(Boolean).join("\n\n");
  };
  /** Arabic I know → the natural English for it. */
  VS.aiPromptArabic = (arabic) => [
    VS.aiLearnerLine() + " For EACH Arabic word or phrase below, give the most natural English word or phrase with that meaning.",
    "One block per Arabic item. Keep my Arabic in the “arabic” line as I wrote it (keep the short phrase that carries this meaning if I wrote a whole sentence) — I may have written it in my own spoken dialect; do not rewrite it into fusha. The “sense” line names the English meaning, and the English word must be one a learner at my level can use.",
    arabic.join("\n"),
    ...answerShape(false)].join("\n");
  /**
   * The AI's answer for several words → [{ word, arabic, … }].
   * Reads a JSON array (or { meanings: [] }), or "key: value" blocks
   * (a new "word:" line starts a new block).
   */
  VS.parseAiWords = function (text) {
    const t = String(text || "").replace(/```[a-z]*\n?/gi, "").trim();
    if (!t) return [];
    const a = t.indexOf("["), b = t.lastIndexOf("]");
    if (a >= 0 && b > a) {
      try {
        const arr = JSON.parse(t.slice(a, b + 1));
        if (Array.isArray(arr)) return arr.map((o) => VS.parseAiWord(JSON.stringify(o))).filter((o) => o.word);
      } catch (e) { /* not JSON: read the lines */ }
    }
    const oa = t.indexOf("{"), ob = t.lastIndexOf("}");
    if (oa >= 0 && ob > oa) {
      try {
        const o = JSON.parse(t.slice(oa, ob + 1));
        const arr = Array.isArray(o.meanings) ? o.meanings : Array.isArray(o.words) ? o.words : null;
        if (arr) return arr.map((x) => VS.parseAiWord(JSON.stringify(x))).filter((x) => x.word);
      } catch (e) { /* not JSON: read the lines */ }
    }
    const blocks = [];
    let cur = [];
    const isWordLine = (line) => /^\s*[-*•]?\s*\**\s*(word|headword)\s*\**\s*[:：]/i.test(line);
    t.split(/\r?\n/).forEach((line) => {
      if (isWordLine(line) && cur.some(isWordLine)) { blocks.push(cur); cur = []; }
      cur.push(line);
    });
    blocks.push(cur);
    return blocks.map((lines) => VS.parseAiWord(lines.join("\n"))).filter((o) => o.word || o.arabic || o.definition);
  };
  const AI_KEYS = {
    word: "word", headword: "word", arabic: "arabic", "arabic meaning": "arabic", meaning: "arabic", "المعنى": "arabic", "عربي": "arabic",
    sense: "sense", "sense label": "sense", "meaning label": "sense",
    definition: "definition", "english definition": "definition", example: "example", "example sentence": "example",
    type: "type", "part of speech": "type", pos: "type", level: "level", cefr: "level", "cefr level": "level",
    ipa: "ipa", pronunciation: "ipa", synonyms: "synonyms", "similar words": "synonyms", similar: "synonyms",
    antonyms: "antonyms", antonym: "antonyms", opposites: "antonyms", "opposite words": "antonyms", opposite: "antonyms",
    "goes with": "goes", collocations: "goes", collocation: "goes", "word partners": "goes", partners: "goes",
    memory: "memory", "memory hook": "memory", "memory trick": "memory", mnemonic: "memory", note: "memory",
    mistake: "mistake", "mistake to avoid": "mistake", "common mistake": "mistake", error: "mistake",
    wrong: "mistakeWrong", "wrong sentence": "mistakeWrong", right: "mistakeRight", "right sentence": "mistakeRight", correct: "mistakeRight",
    why: "mistakeWhy", reason: "mistakeWhy", rule: "mistakeWhy", explanation: "mistakeWhy",
    context: "context", sentence: "context", "where i met it": "context",
  };
  const AI_NONE = /^(?:—|–|-|n\/?a|none|null|nil|nothing|لا يوجد|لا|غير متاح|<.*>)$/i;
  const hasArabic = (s) => /[\u0600-\u06FF]/.test(s || "");

  /**
   * A short sense label made from a definition, for answers that skip the
   * sense line: the first clause, at most five words, without the article or
   * the "to" that starts a learner definition.
   */
  VS.senseFrom = function (definition) {
    const first = String(definition || "").split(/[.;:,—–(]/)[0].trim();
    let words = first.split(/\s+/).filter(Boolean);
    while (words.length && /^(?:to|a|an|the|be|being|someone|something)$/i.test(words[0])) words.shift();
    // "leave someone or something behind" is a definition, not a sense:
    // take the filler out, keep the four words that still say the meaning.
    words = words.join(" ")
      .replace(/\b(?:someone|something)\b(?:\s+or\s+(?:someone|something))?/gi, " ")
      .split(/\s+/).filter(Boolean).slice(0, 4);
    while (words.length > 1 && /^(?:so|that|which|who|it|to|with|from|of|in|on|at|for|about|by|than|without|into|through|during|before|after|over|under|between|around)$/i.test(words[words.length - 1])) words.pop();
    return words.join(" ").replace(/[^\w' -]+$/g, "").toLowerCase();
  };
  /* Hard ceiling for an example sentence, per learner level: the prompt asks
     for stricter caps (LEVEL_PROFILE in core/learner-profile.js); these are the prompt cap plus a
     couple of words of slack, enforced when an AI answer is read back. */
  VS.exampleCaps = { A1: 10, A2: 12, B1: 16, B2: 18, C1: 22, C2: 26 };
  /** The AI's answer → { field: value } (only fields that look right). */
  VS.parseAiWord = function (text, opts) {
    let t = String(text || "").replace(/```[a-z]*\n?/gi, "").trim();
    const raw = {};
    let json = null;
    try { json = JSON.parse(t.slice(t.indexOf("{"), t.lastIndexOf("}") + 1)); } catch (e) { /* lines below */ }
    if (json && typeof json === "object" && !Array.isArray(json)) {
      Object.keys(json).forEach((k) => {
        const key = AI_KEYS[k.toLowerCase()];
        if (!key) return;
        const v = json[k];
        if (key === "mistake") {
          if (v && typeof v === "object") {
            if (v.wrong) raw.mistakeWrong = v.wrong;
            if (v.right) raw.mistakeRight = v.right;
            if (v.why) raw.mistakeWhy = v.why;
          } else if (v) raw.mistake = v;
        } else raw[key] = Array.isArray(v) ? v.join(", ") : String(v == null ? "" : v);
      });
    } else {
      t.split(/\r?\n/).forEach((line) => {
        const m = /^\s*(?:[-*•]|\u274C|\u2705)?\s*\**\s*([A-Za-z\u0600-\u06FF ]{2,24}?)\s*\**\s*[:：]\s*(.+)$/.exec(line);
        const key = m && AI_KEYS[m[1].trim().toLowerCase()];
        if (key && !raw[key]) raw[key] = m[2].trim();
      });
    }
    const out = {};
    const clean = (v) => String(v).replace(/\*\*/g, "").trim().replace(/^["“'«]+|["”'»]+$/g, "").trim();
    Object.keys(raw).forEach((k) => {
      let v = clean(raw[k]);
      if (!v || AI_NONE.test(v)) return;                                  // "—" and the template itself are not values
      if (k === "arabic" && !hasArabic(v)) return;
      if ((k === "mistakeWhy" || k === "memory") && hasArabic(v)) return;   // explanations are English only
      if (k === "level") { v = v.toUpperCase().match(/[ABC][12]/); if (!v) return; v = v[0]; }
      if (k === "type") { const hit = VS.importer.TYPES.find((x) => x.toLowerCase() === v.toLowerCase()); if (!hit) return; v = hit; }
      if (k === "ipa") v = "/" + v.replace(/^\/+|\/+$/g, "") + "/";
      if (k === "example") {
        /* The prompt asks for a short, level-true sentence; this is the hard
           ceiling, with a couple of words of slack so one long word doesn't
           cost the whole sentence. A sentence far above the learner's level
           is dropped (the empty field is theirs to fix when they review)
           rather than taught. No level chosen → the old flat ceiling of 22. */
        if (v.split(/\s+/).length > (VS.exampleCaps[VS.myLevel()] || 22)) return;
      }
      if (k === "context") v = v.slice(0, 300);
      if (k === "sense") v = v.replace(/^[([{]+|[)\]}]+$/g, "").slice(0, 60);
      if (k === "synonyms") v = VS.parseTags(v).slice(0, 6).join(", ");
      if (k === "antonyms") v = VS.parseTags(v).slice(0, 4).join(", ");
      if (k === "goes") v = VS.parseTags(v).slice(0, 6).join(", ");
      if (k === "memory") v = v.slice(0, 300);
      out[k] = v.slice(0, 400);
    });
    if (out.mistake && !out.mistakeWrong && !out.mistakeRight && !out.mistakeWhy) {
      const m = VS.cleanMistake(out.mistake);
      if (m) {
        out.mistakeWrong = m.wrong; out.mistakeRight = m.right;
        if (!hasArabic(m.why)) out.mistakeWhy = m.why;   // English-only explanations: keep the trap, drop an Arabic why
      }
    }
    delete out.mistake;
    // The sense is the short label beside the headword. If an answer skipped
    // it, take the first phrase of the definition: the card is never bare.
    // The quick refresh passes deriveSense: false — the word already has a
    // label, and a partial answer must not rename it (and change its id).
    if (!(opts && opts.deriveSense === false) && !out.sense && out.definition) out.sense = VS.senseFrom(out.definition);
    return out;
  };

  /* ── Ask here: the learner's own key (BYOK) ─────────────────────────
     One OpenAI-compatible code path for every provider: the learner
     picks a preset (or a custom base URL), pastes their own key in
     Settings, and the same prompts the copy/open doors send go straight
     to that endpoint. The key lives in the settings (IndexedDB) on this
     device only — exportJSON strips it, so it never travels in a backup
     (core/store-library.js). Nothing is sent until the learner taps
     "Ask here", and the Settings disclosure says exactly what leaves. */
  const AI_PROVIDERS = [
    { id: "deepseek", name: "DeepSeek", base: "https://api.deepseek.com/v1", keyUrl: "https://platform.deepseek.com/api_keys",
      models: ["deepseek-chat", "deepseek-reasoner"] },
    { id: "openai", name: "OpenAI", base: "https://api.openai.com/v1", keyUrl: "https://platform.openai.com/api-keys",
      models: ["gpt-4o-mini", "gpt-4.1-mini", "gpt-4o"] },
    { id: "openrouter", name: "OpenRouter", base: "https://openrouter.ai/api/v1", keyUrl: "https://openrouter.ai/keys",
      models: ["openai/gpt-4o-mini", "google/gemini-2.0-flash-001", "meta-llama/llama-3.3-70b-instruct:free"] },
    { id: "gemini", name: "Google Gemini", base: "https://generativelanguage.googleapis.com/v1beta/openai/", keyUrl: "https://aistudio.google.com/apikey",
      models: ["gemini-2.0-flash", "gemini-2.0-flash-lite"] },
    { id: "groq", name: "Groq", base: "https://api.groq.com/openai/v1", keyUrl: "https://console.groq.com/keys",
      models: ["openai/gpt-oss-120b", "openai/gpt-oss-20b", "llama-3.3-70b-versatile", "llama-3.1-8b-instant"] },
    { id: "custom", name: "Custom", base: "", keyUrl: "",
      models: [] },
  ];
  VS.aiProviders = AI_PROVIDERS;
  const aiPresetOf = (id) => AI_PROVIDERS.find((p) => p.id === id) || AI_PROVIDERS[0];

  /* Settings → the resolved endpoint. Pure over the settings object so
     the tests can pin it without a store. */
  function aiConfigOf(s) {
    const preset = aiPresetOf(s && s.aiProvider);
    const base = String((s && s.aiBaseUrl) || preset.base || "").trim().replace(/\/+$/, "");
    const model = String((s && s.aiModel) || "").trim() || (preset.models[0] || "");
    const key = String((s && s.aiKey) || "").trim();
    const on = !!s && s.aiChat === true;
    return { on, provider: preset.id, providerName: preset.name, base, model, key,
             configured: on && !!base && !!model && !!key };
  }
  VS.aiConfig = () => aiConfigOf(VS.store ? VS.store.settings() : {});
  VS.aiConfigured = () => VS.aiConfig().configured;

  const aiErrorCode = (status) =>
    status === 401 || status === 403 ? "auth"
    : status === 402 ? "balance"
    : status === 404 ? "model"
    : status === 429 ? "rate"
    : status >= 500 ? "server" : "failed";
  /* One SSE line → { text } | { done } | null. Pure, pinned in tests. */
  function aiSseChunk(line) {
    const t = String(line || "").trim();
    if (!t.startsWith("data:")) return null;
    const data = t.slice(5).trim();
    if (data === "[DONE]") return { done: true };
    try {
      const j = JSON.parse(data);
      const d = j && j.choices && j.choices[0] && j.choices[0].delta;
      return d && typeof d.content === "string" && d.content ? { text: d.content } : null;
    } catch (e) { return null; }
  }
  /* A /models payload → sorted model ids. Pure, pinned in tests:
     providers return { data: [{ id }] }; anything stranger is no list. */
  function aiModelIds(json) {
    const data = json && Array.isArray(json.data) ? json.data : null;
    if (!data) return [];
    const ids = data.map((m) => (m && typeof m.id === "string" ? m.id.trim() : "")).filter(Boolean);
    return [...new Set(ids)].sort((a, b) => a.localeCompare(b));
  }

  /* The provider's live model list for the Settings select: every model
     the key can reach, so a learner who does not know a name still sees
     them all. Resolves { ok, models }, never rejects. */
  async function fetchModelsFor(cfg) {
    if (!cfg.base || !cfg.key) return { ok: false, models: [] };
    try {
      const r = await fetch(cfg.base + "/models", { headers: { Authorization: "Bearer " + cfg.key } });
      if (!r.ok) return { ok: false, models: [] };
      return { ok: true, models: aiModelIds(await r.json()) };
    } catch (e) { return { ok: false, models: [] }; }
  }
  async function aiFetchModels() {
    return fetchModelsFor(VS.aiConfig());
  }
  VS.aiFetchModels = aiFetchModels;

  /* The model to fall back on when the saved one is not offered: the
     preset's own pick that the provider does carry, else its first. */
  function healModelFor(cfg, models) {
    if (!models || !models.length) return null;
    const preset = aiPresetOf(cfg.provider);
    return preset.models.find((m) => models.includes(m)) || models[0] || null;
  }
  VS._aiChat = { configOf: aiConfigOf, errorCode: aiErrorCode, sseChunk: aiSseChunk, providers: AI_PROVIDERS, modelIds: aiModelIds, healFor: healModelFor };
  /* The words for each failure code (sources; screens translate). One
     map so Settings' test button and every Ask-here flow say the same. */
  const AI_ERROR_SOURCES = {
    notconfigured: "Add your AI key in Settings to ask here.",
    auth: "That key was refused — check it in Settings.",
    balance: "No balance left with this provider.",
    model: "This model name was not found — check it in Settings.",
    rate: "The provider is busy right now — try again in a minute.",
    server: "The provider hit a problem — try again.",
    offline: "No connection — check your internet and try again.",
    empty: "The AI answered with nothing — ask again.",
    aborted: "Stopped.",
    failed: "The AI could not be asked — try again.",
  };
  VS.aiErrorText = (code) => AI_ERROR_SOURCES[code] || AI_ERROR_SOURCES.failed;
  const aiErr = (code) => Object.assign(new Error(code), { code });

  /* Ask the configured provider with one prompt. Streams when the
     provider streams (onToken per chunk); resolves the full answer.
     Rejects with a coded Error (auth/balance/model/rate/server/offline/
     aborted/empty/failed) — the UI maps codes to words. */
  async function aiChatRun(prompt, opts) {
    const cfg = VS.aiConfig();
    if (!cfg.configured) throw aiErr("notconfigured");
    const onToken = opts && typeof opts.onToken === "function" ? opts.onToken : null;
    const signal = opts && opts.signal ? opts.signal : null;
    const headers = { "Content-Type": "application/json", Authorization: "Bearer " + cfg.key };
    const runOnce = async (model) => {
      let res;
      try {
        res = await fetch(cfg.base + "/chat/completions", {
          method: "POST", headers, signal: signal || undefined,
          body: JSON.stringify({ model, messages: [{ role: "user", content: String(prompt || "") }], stream: true }),
        });
      } catch (e) {
        throw aiErr(e && e.name === "AbortError" ? "aborted" : "offline");
      }
      if (!res.ok) throw aiErr(aiErrorCode(res.status));
      let full = "";
      try {
        if (res.body && typeof res.body.getReader === "function") {
          const reader = res.body.getReader();
          const dec = new TextDecoder();
          let buf = "";
          for (;;) {
            const { done, value } = await reader.read();
            if (done) break;
            buf += dec.decode(value, { stream: true });
            let idx;
            while ((idx = buf.indexOf("\n")) >= 0) {
              const chunk = aiSseChunk(buf.slice(0, idx));
              buf = buf.slice(idx + 1);
              if (chunk && chunk.text) { full += chunk.text; if (onToken) onToken(chunk.text, full); }
              if (chunk && chunk.done) break;
            }
          }
        } else {
          const j = await res.json();
          full = (j && j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content) || "";
          if (onToken && full) onToken(full, full);
        }
      } catch (e) {
        if (e && e.code) throw e;
        throw aiErr(signal && signal.aborted ? "aborted" : "failed");
      }
      if (!full.trim()) throw aiErr("empty");
      return full;
    };
    try {
      return await runOnce(cfg.model);
    } catch (e) {
      /* The saved model name is not offered (renamed, deprecated, or a
         stale pick from another provider): fetch the live list, switch
         to a model the provider does carry, and ask once more — a
         learner should never have to fix a model name by hand. */
      if (!e || e.code !== "model" || (signal && signal.aborted)) throw e;
      const list = await fetchModelsFor(cfg);
      const pick = list.ok ? healModelFor(cfg, list.models) : null;
      if (!pick) throw e;
      if (VS.store && VS.store.setSetting) VS.store.setSetting("aiModel", pick);
      return runOnce(pick);
    }
  }
  VS.aiChatRun = aiChatRun;

  /* Settings' Test connection: the models list where the provider offers
     one, else a one-token ping. Resolves { ok, code? }, never rejects. */
  async function aiChatTest() {
    const cfg = VS.aiConfig();
    if (!cfg.configured) return { ok: false, code: "notconfigured" };
    const headers = { Authorization: "Bearer " + cfg.key };
    const ping = async (model) => {
      const r = await fetch(cfg.base + "/chat/completions", {
        method: "POST", headers: Object.assign({ "Content-Type": "application/json" }, headers),
        body: JSON.stringify({ model, messages: [{ role: "user", content: "ping" }], max_tokens: 1, stream: false }),
      });
      return r.ok ? { ok: true } : { ok: false, code: aiErrorCode(r.status) };
    };
    const healTo = async () => {
      const list = await fetchModelsFor(cfg);
      const pick = list.ok ? healModelFor(cfg, list.models) : null;
      if (!pick) return { ok: false, code: "model" };
      if (VS.store && VS.store.setSetting) VS.store.setSetting("aiModel", pick);
      return ping(pick);
    };
    try {
      const r = await fetch(cfg.base + "/models", { headers });
      if (r.ok) {
        /* The list answered, but the saved name may not be on it
           (renamed/deprecated): switch to one that is, then it is ready. */
        let models = [];
        try { models = aiModelIds(await r.json()); } catch (e) { models = []; }
        if (models.length && !models.includes(cfg.model)) return healTo();
        return { ok: true };
      }
      if (r.status !== 404 && r.status !== 405) return { ok: false, code: aiErrorCode(r.status) };
    } catch (e) { return { ok: false, code: "offline" }; }
    try {
      const first = await ping(cfg.model);
      if (first.ok || first.code !== "model") return first;
      return healTo();
    } catch (e) { return { ok: false, code: "offline" }; }
  }
  VS.aiChatTest = aiChatTest;
})();
