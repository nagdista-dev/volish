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
  /* Preset model lists are ordered cheapest/free first (2026-12-21
     reliability pass): the first entry is the default a new learner
     gets, and the healing fallback walks this order — a paid model is
     never substituted silently. Names re-verified against each
     provider's deprecation page (Gemini 2.0 shut down 2026-06-01,
     DeepSeek legacy chat/reasoner discontinued 2026-07-24, Groq
     Llama 3.x free tier shut 2026-08-16, OpenAI GPT-4o family
     retiring 2027-01-14 in favour of gpt-6-luna). */
  const AI_PROVIDERS = [
    { id: "deepseek", name: "DeepSeek", base: "https://api.deepseek.com/v1", keyUrl: "https://platform.deepseek.com/api_keys",
      models: ["deepseek-flash", "deepseek-v4-pro"] },
    { id: "openai", name: "OpenAI", base: "https://api.openai.com/v1", keyUrl: "https://platform.openai.com/api-keys",
      models: ["gpt-6-luna", "gpt-6.2-sol", "gpt-6.1-terra"] },
    { id: "openrouter", name: "OpenRouter", base: "https://openrouter.ai/api/v1", keyUrl: "https://openrouter.ai/keys",
      models: ["google/gemma-4-31b-it:free", "z-ai/glm-5.3:free", "openrouter/free", "nvidia/nemotron-3.5-lightning:free"] },
    { id: "gemini", name: "Google Gemini", base: "https://generativelanguage.googleapis.com/v1beta/openai/", keyUrl: "https://aistudio.google.com/apikey",
      models: ["gemini-3.5-flash-lite", "gemini-3.8-flash", "gemini-3.6-flash"] },
    { id: "groq", name: "Groq", base: "https://api.groq.com/openai/v1", keyUrl: "https://console.groq.com/keys",
      models: ["openai/gpt-oss-20b", "openai/gpt-oss-120b"] },
    { id: "custom", name: "Custom", base: "", keyUrl: "",
      models: [] },
  ];
  VS.aiProviders = AI_PROVIDERS;
  const aiPresetOf = (id) => AI_PROVIDERS.find((p) => p.id === id) || AI_PROVIDERS[0];

  /* Field cleaning: a paste from a provider's docs often carries
     surrounding quotes. One home for it — config, settings saving and
     tests all trim the same way. */
  const cleanField = (v) => {
    let s = String(v == null ? "" : v).trim();
    if (s.length >= 2 && ((s[0] === '"' && s[s.length - 1] === '"') || (s[0] === "'" && s[s.length - 1] === "'"))) {
      s = s.slice(1, -1).trim();
    }
    return s;
  };
  /* Gemini's OpenAI-compatible /models lists ids with a "models/"
     prefix ("models/gemini-…") that its own /chat/completions then
     rejects; the bare name is the wire name. Detected by preset id or
     by a generativelanguage …/openai base. */
  const isGeminiCompat = (providerOrBase) => {
    const v = String(providerOrBase || "");
    if (v === "gemini") return true;
    try {
      const u = new URL(v);
      return u.hostname === "generativelanguage.googleapis.com" && /(^|\/)openai(\/|$)/.test(u.pathname);
    } catch (e) { return false; }
  };
  const normalizeModelId = (model, providerOrBase, base) => {
    const m = cleanField(model);
    return isGeminiCompat(providerOrBase) || isGeminiCompat(base) ? m.replace(/^models\//, "") : m;
  };
  /* A pasted address may be the full endpoint (…/chat/completions),
     miss its scheme, or use Gemini's native base without /openai.
     Normalise to the base the runner appends routes to. Local hosts
     stay http. */
  function normalizeBaseUrl(raw, presetBase) {
    let s = cleanField(raw || presetBase || "");
    if (!s) return "";
    s = s.replace(/\/(chat\/completions|models)\/?$/i, "");
    if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(s)) {
      s = (/^(localhost|127\.0\.0\.1|192\.168\.|10\.|\[::1\])/i.test(s) ? "http://" : "https://") + s;
    }
    try {
      const u = new URL(s);
      if (u.hostname === "generativelanguage.googleapis.com" && !/(^|\/)openai(\/|$)/.test(u.pathname)) {
        u.pathname = u.pathname.replace(/\/+$/, "") + "/openai";
      }
      return (u.origin + u.pathname).replace(/\/+$/, "");
    } catch (e) { return s.replace(/\/+$/, ""); }
  }
  /* Per-provider memory (model + address only — never the key):
     switching provider and back must not lose a hand-entered custom
     model or a local endpoint. Settings (shell-settings.js) and the
     healing writes both go through rememberAiPref. */
  const aiPrefsOf = (s) => {
    const p = s && s.aiProviderPrefs;
    return p && typeof p === "object" && !Array.isArray(p) ? p : {};
  };
  function aiPrefFor(providerId, s) {
    const src = s || (VS.store ? VS.store.settings() : {});
    const e = aiPrefsOf(src)[providerId];
    return e && typeof e === "object"
      ? { model: cleanField(e.model).slice(0, 300), base: cleanField(e.base).slice(0, 500) }
      : { model: "", base: "" };
  }
  function rememberAiPref(providerId, model, base) {
    if (!VS.store || typeof VS.store.setSetting !== "function" || !providerId) return;
    const st = VS.store.settings() || {};
    const prev = aiPrefFor(providerId, st);
    const prefs = Object.assign({}, aiPrefsOf(st));
    prefs[providerId] = {
      model: cleanField(model != null ? model : prev.model).slice(0, 300),
      base: cleanField(base != null ? base : prev.base).slice(0, 500),
    };
    try { VS.store.setSetting("aiProviderPrefs", prefs); } catch (e) { /* settings may be read-only in tests */ }
  }
  VS.aiPrefFor = (id) => aiPrefFor(id);
  VS.aiRememberPref = rememberAiPref;

  /* Settings → the resolved endpoint. Pure over the settings object so
     the tests can pin it without a store. `missing` names exactly what
     still blocks "Ask here", so the failure words can say it instead
     of always blaming the key. */
  function aiConfigOf(s) {
    const preset = aiPresetOf(s && s.aiProvider);
    const base = normalizeBaseUrl(cleanField((s && s.aiBaseUrl) || "") || preset.base, preset.base);
    const model = normalizeModelId(cleanField((s && s.aiModel) || "") || (preset.models[0] || ""), preset.id, base);
    const key = cleanField(s && s.aiKey);
    const on = !!s && s.aiChat === true;
    const missing = [];
    if (!on) missing.push("switch");
    if (!base) missing.push("base");
    if (!model) missing.push("model");
    if (!key) missing.push("key");
    return { on, provider: preset.id, providerName: preset.name, base, model, key, missing,
             configured: missing.length === 0 };
  }
  VS.aiConfig = () => aiConfigOf(VS.store ? VS.store.settings() : {});
  VS.aiConfigured = () => VS.aiConfig().configured;
  function aiMissingText(cfg) {
    if (!cfg || !cfg.missing || !cfg.missing.length) return "";
    const tr = (x) => (typeof VS.t === "function" ? VS.t(x) : x);
    const labels = { switch: tr("Ask here is off"), base: tr("the provider address"), model: tr("a model"), key: tr("your AI key") };
    const parts = cfg.missing.map((k) => labels[k]).filter(Boolean);
    if (!parts.length) return "";
    return typeof VS.msg === "function" ? VS.msg("Still needed: {what}.", { what: parts.join(", ") }) : "Still needed: " + parts.join(", ") + ".";
  }
  VS.aiMissingText = aiMissingText;

  /* Status → failure code, refined by the provider's own message
     when it carries one: a 400 saying the model is not found is a
     model failure (healable), and a context-length refusal is its
     own honest word. Pure, pinned in tests. */
  function aiErrorCode(status, detail) {
    const d = String(detail || "").toLowerCase();
    if (/context (length|window)|maximum (context|tokens)|too many tokens|exceeds?.*token|input.*too (long|large)|prompt is too long/.test(d)) return "context";
    if (status === 400 && /(not found|no longer|does not exist|doesn't exist|not exist|unknown model|invalid.*model|model.*(not found|not exist|no longer))/.test(d)) return "model";
    return status === 401 || status === 403 ? "auth"
    : status === 402 ? "balance"
    : status === 404 ? "model"
    : status === 429 ? "rate"
    : status >= 500 ? "server" : "failed";
  }
  /* The provider's error body → a short human line. Every major
     provider reports { error: { message } } (Google/OpenAI/
     OpenRouter/DeepSeek/Groq); Gemini safety refusals arrive as
     promptFeedback.blockReason with no choices at all. Capped and
     never fed headers, so a key cannot ride along. Pure, pinned. */
  function aiErrorDetail(text) {
    const raw = String(text || "").trim();
    if (!raw) return "";
    try {
      const j = JSON.parse(raw);
      const pf = j && j.promptFeedback && j.promptFeedback.blockReason;
      if (pf) return ("The provider refused the prompt (" + pf + ").").slice(0, 500);
      const e = j && j.error != null ? j.error : null;
      const m = (e && typeof e === "object" && typeof e.message === "string" && e.message) ||
        (typeof e === "string" && e) ||
        (j && typeof j.message === "string" && j.message) ||
        (j && typeof j.detail === "string" && j.detail) || "";
      return String(m).replace(/\s+/g, " ").trim().slice(0, 500);
    } catch (err) { return ""; }
  }
  /* A fetch failure → code. "offline" is reserved for the one case
     that is provably offline (navigator.onLine === false): every
     other TypeError is a browser that could not reach the provider
     (CORS, blocker, DNS, VPN) and must not blame the connection. */
  function aiNetCode(e, timedOut) {
    if (timedOut || (e && e.name === "TimeoutError")) return "timeout";
    if (e && e.name === "AbortError") return "aborted";
    if (typeof navigator !== "undefined" && navigator.onLine === false) return "offline";
    return "network";
  }
  /* One AbortController fed by an optional caller signal and an
     optional deadline, remembering which one fired — a caller stop
     and our own timeout are different failures and say so. */
  function aiFetchSignal(external, ms) {
    const ctrl = new AbortController();
    let timedOut = false;
    const timer = ms ? setTimeout(() => { timedOut = true; ctrl.abort(); }, ms) : 0;
    const onAbort = () => ctrl.abort();
    if (external) {
      if (external.aborted) ctrl.abort();
      else external.addEventListener("abort", onAbort, { once: true });
    }
    return {
      signal: ctrl.signal,
      timedOut: () => timedOut,
      cleanup: () => { if (timer) clearTimeout(timer); if (external) external.removeEventListener("abort", onAbort); },
    };
  }
  /* Message content as text: a plain string, or the parts array some
     compatible providers return. Reasoning fields are deliberately
     not read — they are the model's scratch work, not its answer. */
  function aiContentText(c) {
    if (typeof c === "string") return c;
    if (Array.isArray(c)) {
      return c.map((p) => (typeof p === "string" ? p : (p && typeof p.text === "string" ? p.text : ""))).join("");
    }
    return "";
  }
  /* One SSE line → { text } | { done } | null. Pure, pinned in tests. */
  function aiSseChunk(line) {
    const t = String(line || "").trim();
    if (!t.startsWith("data:")) return null;
    const data = t.slice(5).trim();
    if (data === "[DONE]") return { done: true };
    try {
      const j = JSON.parse(data);
      const ch = j && j.choices && j.choices[0];
      const d = ch && (ch.delta || ch.message);
      const text = d ? aiContentText(d.content) : (ch ? aiContentText(ch.text) : "");
      return text ? { text } : null;
    } catch (e) { return null; }
  }
  /* A /models payload → sorted model ids. Pure, pinned in tests:
     providers return { data: [{ id }] }; anything stranger is no list.
     For Gemini the ids come back "models/…" prefixed — stripped here
     (second argument: provider id or base) so the list matches what
     the chat endpoint accepts. */
  function aiModelIds(json, geminiRef) {
    const data = json && Array.isArray(json.data) ? json.data : null;
    if (!data) return [];
    const strip = isGeminiCompat(geminiRef);
    const ids = data.map((m) => {
      const id = m && typeof m.id === "string" ? m.id.trim() : "";
      return strip ? id.replace(/^models\//, "") : id;
    }).filter(Boolean);
    return [...new Set(ids)].sort((a, b) => a.localeCompare(b));
  }

  /* The provider's live model list: every model the key can reach, so
     a learner who does not know a name still sees them all. Bounded
     by a deadline (an unbounded fetch left Settings' test spinning
     forever). Resolves { ok, models, code?, detail?, status? },
     never rejects. */
  async function fetchModelsFor(cfg, opts) {
    if (!cfg.base || !cfg.key) return { ok: false, models: [], code: "notconfigured" };
    const o = opts || {};
    const t = aiFetchSignal(o.signal || null, o.timeoutMs || 15000);
    try {
      const r = await fetch(cfg.base + "/models", { headers: { Authorization: "Bearer " + cfg.key }, signal: t.signal });
      const text = await r.text().catch(() => "");
      if (!r.ok) {
        const detail = aiErrorDetail(text);
        return { ok: false, models: [], status: r.status, code: aiErrorCode(r.status, detail), detail };
      }
      let json = null;
      try { json = JSON.parse(text); } catch (e) { /* not JSON: no list */ }
      return { ok: true, models: aiModelIds(json, cfg.provider === "gemini" ? cfg.provider : cfg.base) };
    } catch (e) {
      return { ok: false, models: [], code: aiNetCode(e, t.timedOut()) };
    } finally { t.cleanup(); }
  }
  async function aiFetchModels() {
    return fetchModelsFor(VS.aiConfig());
  }
  VS.aiFetchModels = aiFetchModels;

  /* The model to fall back on when the saved one is not offered:
     the preset's own picks in their curated (free/cheap-first)
     order that the provider does carry, else a ":free" variant the
     provider lists, else null. Never an arbitrary first-of-list
     (that was an embedding or image model more often than a chat
     model) and never a paid upgrade substituted for a free pick. */
  function healModelFor(cfg, models) {
    if (!cfg || !models || !models.length) return null;
    const norm = [...new Set(models.map((m) => normalizeModelId(m, cfg.provider, cfg.base)).filter(Boolean))];
    const preset = aiPresetOf(cfg.provider);
    const hit = preset.models.map((m) => normalizeModelId(m, cfg.provider, cfg.base)).find((m) => norm.includes(m));
    if (hit) return hit;
    return norm.find((m) => /:free$/.test(m) || m === "openrouter/free") || null;
  }
  VS._aiChat = { configOf: aiConfigOf, errorCode: aiErrorCode, errorDetail: aiErrorDetail, netCode: aiNetCode,
    sseChunk: aiSseChunk, contentText: aiContentText, providers: AI_PROVIDERS, modelIds: aiModelIds, healFor: healModelFor,
    normalizeBase: normalizeBaseUrl, normalizeModel: normalizeModelId, cleanField, prefsOf: aiPrefsOf, prefFor: aiPrefFor };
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
    network: "Couldn't reach the provider from this browser — check your connection, or try another provider in Settings.",
    timeout: "The provider took too long — try again.",
    context: "That prompt is too long for this model — use fewer words, or pick a bigger model in Settings.",
    refused: "The provider refused that prompt.",
    empty: "The AI answered with nothing — ask again.",
    aborted: "Stopped.",
    failed: "The AI could not be asked — try again.",
  };
  VS.aiErrorText = (code) => AI_ERROR_SOURCES[code] || AI_ERROR_SOURCES.failed;
  const aiErr = (code, detail) => Object.assign(new Error(code), { code, detail: detail || "" });

  /* Ask the configured provider with one prompt. Streams when the
     provider streams (onToken per chunk); resolves the full answer.
     Rejects with a coded Error (auth/balance/model/rate/server/offline/
     aborted/empty/failed) — the UI maps codes to words. */
  async function aiChatRun(prompt, opts) {
    const cfg = VS.aiConfig();
    if (!cfg.configured) throw aiErr("notconfigured", aiMissingText(cfg));
    const o = opts || {};
    const onToken = typeof o.onToken === "function" ? o.onToken : null;
    const onSwitch = typeof o.onSwitch === "function" ? o.onSwitch : null;
    const external = o.signal || null;
    const headers = { "Content-Type": "application/json", Authorization: "Bearer " + cfg.key };
    const runOnce = async (model, stream) => {
      const t = aiFetchSignal(external, o.timeoutMs || 0);
      let res;
      try {
        res = await fetch(cfg.base + "/chat/completions", {
          method: "POST", headers, signal: t.signal,
          body: JSON.stringify({ model, messages: [{ role: "user", content: String(prompt || "") }], stream: !!stream }),
        });
      } catch (e) {
        const code = t.timedOut() ? "timeout" : (external && external.aborted) ? "aborted" : aiNetCode(e, false);
        t.cleanup();
        throw aiErr(code);
      }
      if (!res.ok) {
        const detail = aiErrorDetail(await res.text().catch(() => ""));
        t.cleanup();
        throw aiErr(aiErrorCode(res.status, detail), detail);
      }
      let full = "";
      try {
        if (stream && res.body && typeof res.body.getReader === "function") {
          const reader = res.body.getReader();
          const dec = new TextDecoder();
          let buf = "";
          const takeLine = (line) => {
            const chunk = aiSseChunk(line);
            if (chunk && chunk.text) { full += chunk.text; if (onToken) onToken(chunk.text, full); }
            return !!(chunk && chunk.done);
          };
          for (;;) {
            const { done, value } = await reader.read();
            if (done) break;
            buf += dec.decode(value, { stream: true });
            let idx;
            while ((idx = buf.indexOf("\n")) >= 0) {
              const finished = takeLine(buf.slice(0, idx));
              buf = buf.slice(idx + 1);
              if (finished) break;
            }
          }
          /* A final chunk without a trailing newline is still text —
             providers that close without one used to lose their tail. */
          buf += dec.decode();
          if (buf.trim()) takeLine(buf);
        } else {
          const text = await res.text();
          let j = null;
          try { j = JSON.parse(text); } catch (e) { /* handled below as empty */ }
          const choice = j && j.choices && j.choices[0];
          full = aiContentText(choice && choice.message ? choice.message.content : (choice && choice.text)) || "";
          if (onToken && full) onToken(full, full);
          const reason = j && j.promptFeedback && j.promptFeedback.blockReason;
          if (!full.trim() && reason) throw aiErr("refused", "The provider refused the prompt (" + reason + ").");
        }
      } catch (e) {
        if (e && e.code) { t.cleanup(); throw e; }
        const code = t.timedOut() ? "timeout" : (external && external.aborted) ? "aborted" : "failed";
        t.cleanup();
        throw aiErr(code);
      }
      t.cleanup();
      if (!full.trim()) throw aiErr("empty");
      return full;
    };
    /* One attempt at a model: stream first (the answer lands live),
       and when streaming itself is what failed — an empty answer or
       an unreadable stream — ask once more without it. Deterministic
       refusals (auth/model/rate/context) never retry. */
    const attempt = async (model) => {
      try {
        return await runOnce(model, true);
      } catch (e) {
        if (e && (e.code === "empty" || e.code === "failed") && !(external && external.aborted)) {
          return runOnce(model, false);
        }
        throw e;
      }
    };
    try {
      return await attempt(cfg.model);
    } catch (e) {
      /* The saved model name is not offered (renamed, deprecated, or a
         stale pick from another provider): fetch the live list, switch
         to a carried free/cheap model, save it, say so through
         onSwitch, and ask once more — the learner is never switched
         silently, and never to a paid model they did not pick. */
      if (!e || e.code !== "model" || (external && external.aborted)) throw e;
      const list = await fetchModelsFor(cfg, { signal: external });
      const pick = list.ok ? healModelFor(cfg, list.models) : null;
      if (!pick || pick === cfg.model) throw e;
      if (VS.store && VS.store.setSetting) VS.store.setSetting("aiModel", pick);
      rememberAiPref(cfg.provider, pick, cfg.base);
      if (onSwitch) { try { onSwitch({ from: cfg.model, to: pick }); } catch (err) { /* the UI notice must not lose the answer */ } }
      return attempt(pick);
    }
  }
  VS.aiChatRun = aiChatRun;

  /* Settings' Test connection: the models list where the provider offers
     one, else a one-token ping. Resolves { ok, code? }, never rejects. */
  async function aiChatTest() {
    const cfg = VS.aiConfig();
    if (!cfg.configured) return { ok: false, code: "notconfigured", detail: aiMissingText(cfg) };
    const headers = { "Content-Type": "application/json", Authorization: "Bearer " + cfg.key };
    const ping = async (model) => {
      const t = aiFetchSignal(null, 15000);
      try {
        const r = await fetch(cfg.base + "/chat/completions", {
          method: "POST", headers, signal: t.signal,
          body: JSON.stringify({ model, messages: [{ role: "user", content: "ping" }], max_tokens: 16, stream: false }),
        });
        if (r.ok) return { ok: true };
        const detail = aiErrorDetail(await r.text().catch(() => ""));
        return { ok: false, code: aiErrorCode(r.status, detail), detail };
      } catch (e) {
        return { ok: false, code: aiNetCode(e, t.timedOut()) };
      } finally { t.cleanup(); }
    };
    /* Switch (and say so) to a carried free/cheap model, then prove
       that one answers. The result carries switchedFrom/switchedTo
       so Settings can announce the change instead of hiding it. */
    const healTo = async (models) => {
      const pick = healModelFor(cfg, models);
      if (!pick || pick === cfg.model) {
        return { ok: false, code: "model", detail: "The provider's list does not include this model." };
      }
      if (VS.store && VS.store.setSetting) VS.store.setSetting("aiModel", pick);
      rememberAiPref(cfg.provider, pick, cfg.base);
      const r = await ping(pick);
      return Object.assign({}, r, { switchedFrom: cfg.model, switchedTo: pick });
    };
    const list = await fetchModelsFor(cfg);
    if (list.ok) {
      /* The list answered, but the saved name may not be on it
         (renamed/deprecated): switch to one that is, then it is ready. */
      const offered = list.models.map((m) => normalizeModelId(m, cfg.provider, cfg.base));
      if (offered.length && !offered.includes(cfg.model)) return healTo(list.models);
      return { ok: true };
    }
    /* A provider without a /models route (404/405 there) can still
       prove the chat endpoint directly; every other list failure is
       already the honest answer (auth, unreachable, timeout…). */
    if (list.status !== 404 && list.status !== 405) {
      return { ok: false, code: list.code || "failed", detail: list.detail || "" };
    }
    const first = await ping(cfg.model);
    if (first.ok || first.code !== "model") return first;
    const again = await fetchModelsFor(cfg);
    return healTo(again.models || []);
  }
  VS.aiChatTest = aiChatTest;
})();
