/* views/start.js — first run: four short steps to a working library.
   ------------------------------------------------------------------
   The app opens on the setup desk, not an empty library. The screen
   does one job at a time:

     1. The app's language         → settings.lang, two native-radio
        cards (English / العربية in their own scripts). Picking one
        flips the whole flow to that language at once — the one change
        here that re-renders instead of patching (focus is restored by
        the router's focus-key mechanism).
     2. Where your Arabic is from  → settings.dialect, from one country
        select (English options only; the dialect name appears under it).
     3. How much English you know  → settings.level, six radio cards on
        one visible scale, with the real first word named live. A learner
        who does not know their level can detour into the level check
        (below): twelve English questions that only SUGGEST a level —
        the learner still confirms or picks another card themselves
        (DECISIONS 2026-12-19).
     4. The first five            → the actual starter card, the five
        words, and one honest action.

   The language step carries the welcome, so there is no tap spent on a
   screen that only says hello (the boot splash already did that). The
   answers have defaults, so the primary action works on the first tap.
   Nothing reaches Settings until the last tap; an unfinished choice
   rides in a session draft (the sanctioned sessionStorage exception in
   tools/check.py) so a restored or duplicated tab keeps it. Finishing
   seeds five complete starter cards for the chosen level — offline, no
   AI call — only when the library is empty.

   Steps are in-page, and the browser Back button walks them (one
   pushState per forward step; popstate re-renders without pushing).
   Nothing is re-rendered on a country or level change: the live fields
   are patched in place, so focus never moves and the card settles into
   its new shape. Every visible class has a rule in views/start.css. */
(function () {
  "use strict";
  const { html, icon } = VS;

  /* Level, country and dialect data live in core/learner-profile.js
     (VS.LEVELS with tips, VS.countries/countryInfo, VS.dialectSelect and
     VS.levelPicker — Round 2 unification: first run and the profile
     sheet render the same components). */

  let country = VS.DEFAULT_DIALECT;
  let level = VS.DEFAULT_LEVEL;
  let lang = "ar";
  let step = "language";
  let known = false;
  let rootEl = null;

  const STEPS = ["language", "country", "level", "ready"];
  const hasWords = () => VS.allWords().length > 0;
  const countryOf = () => VS.countryInfo(country) || VS.countries()[0];
  const validCountry = (v) => VS.countries().some((c) => c.value === v);
  const validLevel = (v) => VS.LEVELS.some((l) => l.code === v);
  const validLang = (v) => v === "en" || v === "ar";

  /* Flip the runtime language now — <html> lang/dir, the VS current
     language and its first-paint mirror — without writing the setting:
     settings.lang is written only by finish(), like every other answer
     here. The pick already flipped once, so repaint stays consistent. */
  function applyRuntimeLang(next) {
    const v = validLang(next) ? next : "en";
    document.documentElement.lang = v;
    document.documentElement.dir = v === "ar" ? "rtl" : "ltr";
    document.documentElement.dataset.lang = v;
    if (VS.setLang) VS.setLang(v);
    if (VS.db && VS.db.mirrorLang) VS.db.mirrorLang(v);
    /* The shell skip link is static markup the app render never
       revisits: swap it with the flip, as the boot pair does on load. */
    const skip = document.querySelector(".skip-link");
    if (skip && VS.t) skip.textContent = VS.t("Skip to content");
  }

  /** A fresh copy of a level's starter cards: the data is never mutated. */
  function startersFor(lv) {
    const list = (window.VS_STARTERS || {})[lv] || [];
    return JSON.parse(JSON.stringify(list));
  }

  /** Put a level's starter cards in the library. Shared with the empty state. */
  VS.seedStarters = function (lv) {
    const words = startersFor(lv);
    if (!words.length) return null;
    return VS.store.saveUserWords(words);
  };

  /** The preview is the level's first real card — the word the learner
      will meet first, shown honestly before they commit to anything. */
  const previewWord = () => startersFor(level)[0] || null;

  /* ── The level check ──────────────────────────────────────────────
     For a learner who cannot place themselves on A1–C2: two short
     English items per level (a word's meaning, or the word missing
     from a sentence), in a mixed order so difficulty never visibly
     climbs. Every question offers "I don't know" — an honest miss
     must cost less than a lucky guess, so guessing cannot push the
     suggestion up. Answers are only ever English (learning content);
     no Arabic gloss is shown anywhere here (D-019).

     Scoring is deliberately rough and biased DOWN: a clean run at
     one level (both its items right, everything above missed) lands
     inside that level's band, and borderline learners start easier,
     where the first five words meet them kindly. The check only
     suggests — "Use this level" is the learner's own tap, and every
     card stays one tap away (DECISIONS 2026-12-19). */
  const CHECK_QUESTIONS = [
    { level: "B1", kind: "gap", before: "", after: " it was raining, we went out for a walk.", options: ["Although", "Because", "So", "If"], answer: 0 },
    { level: "A1", kind: "mean", word: "hungry", options: ["Wanting to sleep.", "Ready to leave now.", "Wanting food.", "Feeling very cold."], answer: 2 },
    { level: "B2", kind: "gap", before: "Despite ", after: " tired, Sara finished the report.", options: ["was", "being", "be", "been"], answer: 1 },
    { level: "A2", kind: "mean", word: "advice", options: ["A place where you buy things.", "Money you borrow from a bank.", "A long trip away from home.", "Helpful words about what someone should do."], answer: 3 },
    { level: "C1", kind: "mean", word: "reluctant", options: ["Very happy to help anyone.", "Not willing to do something.", "Certain to happen very soon.", "Able to do two things at once."], answer: 1 },
    { level: "A1", kind: "gap", before: "Can I ", after: " your pen for a minute? I will give it back.", options: ["lend", "borrow", "buy", "sell"], answer: 1 },
    { level: "B2", kind: "mean", word: "reliable", options: ["Able to speak very fast.", "Expensive and hard to find.", "Able to be trusted to do what you expect.", "New and never used before."], answer: 2 },
    { level: "C1", kind: "gap", before: "The manager gave a ", after: " answer, so nobody knew what she meant.", options: ["inevitable", "thorough", "ambiguous", "reluctant"], answer: 2 },
    { level: "A2", kind: "gap", before: "We decided ", after: " at home because it was raining.", options: ["staying", "stay", "to stay", "stayed"], answer: 2 },
    { level: "B1", kind: "mean", word: "achieve", options: ["To start something completely new.", "To ask someone for help.", "To finish earlier than planned.", "To succeed in doing something after working for it."], answer: 3 },
    { level: "C2", kind: "gap", before: "Phones are ", after: " in modern life. You see them everywhere.", options: ["reluctant", "inevitable", "ambiguous", "ubiquitous"], answer: 3 },
    { level: "C2", kind: "mean", word: "nuance", options: ["The main idea of a whole text.", "A very small difference in meaning or feeling.", "A loud and clear sound.", "A short trip to another city."], answer: 1 },
  ];
  const CHECK_WEIGHT = { A1: 1, A2: 2, B1: 3, B2: 4, C1: 5, C2: 6 };
  function suggestLevel(answers) {
    let score = 0;
    CHECK_QUESTIONS.forEach((q, i) => { if (answers && answers[i] === q.answer) score += CHECK_WEIGHT[q.level] || 0; });
    if (score <= 3) return "A1";
    if (score <= 8) return "A2";
    if (score <= 15) return "B1";
    if (score <= 24) return "B2";
    if (score <= 33) return "C1";
    return "C2";
  }
  VS.LEVEL_CHECK_QUESTIONS = CHECK_QUESTIONS;
  VS.levelCheckSuggest = suggestLevel;
  let check = null;   // { phase: "intro" | "quiz" | "done", i, answers: [], suggested }

  /* ── The unfinished-choice draft ────────────────────────────────
     Settings stay untouched until the last tap (writing them early
     would mark the profile set and strand a returning learner in an
     empty library). The answers themselves ride in session storage
     instead — the one sanctioned exception in tools/check.py — so
     restoring or duplicating the tab mid-flow keeps the choices
     (sessionStorage does not survive a fresh tab), and finishing clears
     them. */
  function readDraft() {
    try {
      const d = JSON.parse(sessionStorage.getItem("volish-start-draft") || "null");
      return d && typeof d === "object" ? d : null;
    } catch (e) { return null; }
  }
  function saveDraft() {
    try { sessionStorage.setItem("volish-start-draft", JSON.stringify({ country, level, lang })); } catch (e) { /* private mode: the defaults still carry the learner */ }
  }
  function clearDraft() {
    try { sessionStorage.removeItem("volish-start-draft"); } catch (e) { /* nothing to clear */ }
  }

  /* ── Copy helpers ─────────────────────────────────────────────── */

  /* renderChrome() patches these three lines in place with textContent,
     which the VS.html rewrite never sees — so they go through VS.t/VS.msg
     themselves and speak the current UI language after a flip. */
  function ctaLabel() {
    if (step === "ready") return VS.t(known ? "Save and go Home" : "Add 5 words");
    return VS.t("Continue");
  }

  function reassureText() {
    if (step === "language" || step === "country") {
      return VS.t("No account. Nothing is saved until you finish.");
    }
    if (step === "level") {
      return VS.t("Both answers stay on this device. No account.");
    }
    return VS.t(known
      ? "Change both answers any time in Settings."
      : "Saved to your library. Works offline.");
  }

  function stepLabel(index) {
    return VS.msg("Step {n} of {total}", { n: index + 1, total: STEPS.length });
  }

  /* ── The illustration ─────────────────────────────────────────────
     One index card, in the app's own paper language, carrying the real
     first A2 word and its real sense. Six review days sit on a measured
     rail below it — log-spaced, as the schedule itself is. No mascot,
     no gradients, no Arabic. Decorative only: the stage line and the
     copy carry the meaning, and the aria-hidden SVG is never read out. */
  function artMarkup() {
    return html`
      <svg class="start-art" viewBox="0 0 520 420" dir="ltr" lang="en" aria-hidden="true" focusable="false">
        <g transform="rotate(3 260 180)">
          <rect x="96" y="78" width="356" height="216" rx="12" style="fill: var(--hero-ink)" opacity=".08"/>
        </g>
        <g transform="rotate(-1.2 260 180)">
          <rect x="88" y="70" width="356" height="216" rx="12" style="fill: var(--hero-ink)" opacity=".12"/>
        </g>
        <g transform="rotate(-2 260 180)">
          <rect x="80" y="62" width="356" height="216" rx="12" style="fill: var(--paper-card); stroke: var(--line-strong)" stroke-width="1.5"/>
          <rect x="104" y="86" width="46" height="24" rx="6" style="fill: var(--lvl-a-soft)"/>
          <text x="127" y="103" text-anchor="middle" style="font-family: var(--font-body); fill: var(--lvl-a)" font-size="14" font-weight="700">A2</text>
          <g class="start-art-mark">
            <rect x="102" y="137" width="238" height="36" rx="2" style="fill: var(--mark)" transform="rotate(-1 221 155)"/>
          </g>
          <text x="104" y="170" style="font-family: var(--font-word); fill: var(--on-mark)" font-size="72" font-weight="700">advice</text>
          <text x="104" y="200" style="font-family: var(--font-ipa); fill: var(--ink-2)" font-size="22">/ədˈvaɪs/</text>
          <line x1="104" y1="222" x2="412" y2="222" style="stroke: var(--line)" stroke-width="1.5"/>
          <text x="104" y="250" style="font-family: var(--font-body); fill: var(--ink-2)" font-size="20">helpful suggestion</text>
          <g>
            <circle cx="398" cy="160" r="17" style="fill: var(--mark-soft)"/>
            <path d="M392 154h4l5-4v11l-5-4h-4z" fill="none" style="stroke: var(--on-mark-soft)" stroke-width="1.8" stroke-linejoin="round"/>
            <path d="M405 156a5.5 5.5 0 0 1 0 8" fill="none" style="stroke: var(--on-mark-soft)" stroke-width="1.8" stroke-linecap="round"/>
          </g>
        </g>
        <line class="start-art-rail" pathLength="1" x1="80" y1="360" x2="440" y2="360" style="stroke: var(--hero-ink)" stroke-opacity=".3" stroke-width="2"/>
        <g style="font-family: var(--font-body)" font-size="20" font-weight="600" text-anchor="middle">
          <circle cx="80" cy="360" r="22" style="fill: var(--hero-ink)"/>
          <text x="80" y="367" style="fill: var(--hero-bg)">1</text>
          <circle cx="178" cy="360" r="22" style="fill: var(--hero-bg); stroke: var(--hero-ink)" stroke-width="1.8"/>
          <text x="178" y="367" style="fill: var(--hero-ink)">3</text>
          <circle cx="252" cy="360" r="22" style="fill: var(--hero-bg); stroke: var(--hero-ink)" stroke-width="1.8"/>
          <text x="252" y="367" style="fill: var(--hero-ink)">7</text>
          <circle cx="313" cy="360" r="22" style="fill: var(--hero-bg); stroke: var(--hero-ink)" stroke-width="1.8"/>
          <text x="313" y="367" style="fill: var(--hero-ink)">14</text>
          <circle cx="381" cy="360" r="22" style="fill: var(--hero-bg); stroke: var(--hero-ink)" stroke-width="1.8"/>
          <text x="381" y="367" style="fill: var(--hero-ink)">30</text>
          <circle cx="440" cy="360" r="22" style="fill: var(--hero-ink)"/>
          <text x="440" y="367" style="fill: var(--hero-bg)">60</text>
        </g>
      </svg>`;
  }

  /* ── Markup ───────────────────────────────────────────────────── */

  /* The language pick reuses the level cards' native-radio pattern
     (VS.levelPicker card variant: sr-only input + .level-card, check
     disc, focus ring on the card) — one component language, two cards.
     Each card's name, code and note are that language's own, from the
     catalogue's native names (VS.native), so English reads "English"
     and Arabic reads العربية in either UI language; the heading and
     hint are UI copy and go through VS.t. */
  function languageField() {
    const card = (value, codeKey, nameKey, noteKey, islandLang, islandDir) => html`
      <label class="level-card-opt">
        <input class="sr-only level-card-input" type="radio" id="start-lang-${value}" name="lang" value="${value}"${lang === value ? VS.raw(" checked") : ""}>
        <span class="level-card">
          <span class="level-code" lang="${islandLang}" dir="${islandDir}">${VS.native(codeKey)}</span>
          <span class="level-text" lang="${islandLang}" dir="${islandDir}">
            <span class="level-name">${VS.native(nameKey)}</span>
            <span class="level-note">${VS.native(noteKey)}</span>
          </span>
          <span class="level-check" aria-hidden="true">${icon("check", "icon-sm")}</span>
        </span>
      </label>`;
    return html`
      <fieldset class="start-field">
        <legend class="sr-only">${VS.t("Interface language")}</legend>
        <div class="level-cards">
          ${card("en", "native-language:en-code", "native-language:en", "native-language:en-note", "en", "ltr")}
          ${card("ar", "native-language:ar-code", "native-language:ar", "native-language:ar-note", "ar", "rtl")}
        </div>
      </fieldset>`;
  }

  function countryField() {
    const c = countryOf();
    return html`
      <div class="start-ask">
        <label class="start-question" for="startCountry">Where is your Arabic from?</label>
        ${VS.dialectSelect({ id: "startCountry", value: country })}
        <div class="start-dialect" aria-live="polite">
          <span class="start-dialect-flag" data-dialect-flag aria-hidden="true">${VS.raw(VS.flagChip(c.value))}</span>
          <span class="start-dialect-text">
            <strong class="start-dialect-name" data-dialect-name>${VS.t(c.dialect)}</strong>
            <span class="start-dialect-line" data-dialect-line>${VS.dialectSummaryLine(c)}</span>
          </span>
        </div>
        <p class="start-hint">You can change this any time in Settings.</p>
      </div>`;
  }

  function levelField() {
    return html`
      <fieldset class="start-field" aria-describedby="startLevelHint">
        <legend class="sr-only">Your English level</legend>
        <div class="start-scale" aria-hidden="true"><span>A1 · easiest</span><span>C2 · hardest</span></div>
        ${VS.levelPicker({ name: "level", value: level, variant: "card" })}
        <button class="start-check-open" type="button" data-check-open>
          <span class="start-check-open-text">
            <strong>${VS.t("Not sure of your level?")}</strong>
            <span>${VS.t("12 quick questions — about a minute. We suggest, you choose.")}</span>
          </span>
          ${icon("arrow-right", "icon-sm")}
        </button>
        <p class="start-hint" id="startLevelHint">${VS.t("You can change it any time in Settings.")}</p>
        <p class="start-firstword" aria-live="polite">Your first word will be <strong data-first-word>${previewWord() ? previewWord().word : ""}</strong>.</p>
      </fieldset>`;
  }

  function readyMarkup() {
    const w = previewWord();
    /* The preview body is English learning content: an LTR island keeps
       its punctuation in order under an Arabic UI. The level badge above
       it stays in the UI language; the speak button's label is UI copy,
       so it re-declares the UI language for assistive tech. */
    return html`
      <div class="start-wordcard study-surface">
        <div class="start-wordcard-top">
          <span class="start-wordcard-kind">${VS.t(known ? "A word at your level" : "Your first word")}</span>
          <span class="badge ${VS.levelGroup(level)} start-wordcard-badge" data-ready-badge>${VS.msg("Level {level}", { level })}</span>
        </div>
        <div class="start-wordcard-body" data-ready-body dir="ltr" lang="en">
          <div class="start-wordcard-wordrow">
            <p class="start-wordcard-word">
              <span class="mark" data-ready-word>${w ? w.word : ""}</span>
              <span class="start-wordcard-ipa" data-ready-ipa>${w ? w.ipa : ""}</span>
            </p>
            ${w ? html`<button class="speak-btn start-wordcard-speak" type="button" data-action="speak" data-say="${w.word}" lang="${VS.isAr() ? "ar" : "en"}" aria-label="${VS.msg("Hear {word}", { word: w.word })}">${icon("volume", "icon-sm")}</button>` : ""}
          </div>
          <p class="start-wordcard-def" data-ready-def>${w ? w.definition : ""}</p>
          ${w ? html`<p class="start-wordcard-ex" data-ready-ex>“${w.example}”</p>` : ""}
        </div>
      </div>
      <div class="start-five" data-five ${known ? VS.raw("hidden") : ""}>
        <p class="start-five-label">All five, ready to practise</p>
        <ol class="start-five-list" data-five-list>${fiveMarkup()}</ol>
      </div>`;
  }

  function fiveMarkup() {
    return html`${startersFor(level).map((x, i) => html`
      <li class="start-five-item"><span class="start-five-num">${String(i + 1).padStart(2, "0")}</span><span class="start-five-word">${x.word}</span></li>`)}`;
  }

  function languageStep() {
    return html`
      ${known
        ? html`<p class="start-kicker">Setup</p>`
        : html`<p class="start-kicker">Welcome <span class="start-kicker-soft">· about a minute</span></p>`}
      <h1 class="start-title" id="startTitleLanguage" tabindex="-1" data-step-title>${VS.t("Choose your language")}</h1>
      <p class="start-lede">${VS.t("You can change this any time in Settings.")}</p>`;
  }

  function welcomeStep() {
    return html`
      <p class="start-kicker">Your Arabic</p>
      <h1 class="start-title start-title-display" id="startTitleCountry" tabindex="-1" data-step-title>English that stays.</h1>
      <p class="start-lede">Keep the words you meet. Each one comes back on day 1, 3, 7, 14, 30 and 60 — until it stays.</p>`;
  }

  function setupStep() {
    return html`
      <p class="start-kicker">Setup</p>
      <h1 class="start-title" id="startTitleCountry" tabindex="-1" data-step-title>Your Arabic and level.</h1>
      <p class="start-lede">Change your answers. Your library stays exactly as it is.</p>`;
  }

  /* ── In-place patches (no re-render, no focus loss) ───────────── */

  function restart(el, cls) {
    if (!el) return;
    el.classList.remove(cls);
    void el.offsetWidth;   // restart the animation
    el.classList.add(cls);
  }

  function patchCountry() {
    const c = countryOf();
    const flag = rootEl.querySelector("[data-select-flag]");
    if (flag) flag.innerHTML = VS.flagChip(c.value);
    const dflag = rootEl.querySelector("[data-dialect-flag]");
    if (dflag) dflag.innerHTML = VS.flagChip(c.value);
    const name = rootEl.querySelector("[data-dialect-name]");
    if (name) name.textContent = VS.t(c.dialect);
    const line = rootEl.querySelector("[data-dialect-line]");
    if (line) line.textContent = VS.t(VS.dialectSummaryLine(c));
    restart(rootEl.querySelector(".start-dialect"), "is-swapping");
  }

  function patchLevel() {
    const w = previewWord();
    const hint = rootEl.querySelector("[data-first-word]");
    if (hint) hint.textContent = w ? w.word : "";
    const card = rootEl.querySelector(".start-wordcard");
    if (!card) return;
    const badge = rootEl.querySelector("[data-ready-badge]");
    if (badge) {
      badge.textContent = VS.msg("Level {level}", { level });
      badge.className = "badge start-wordcard-badge " + VS.levelGroup(level);
    }
    const put = (sel, text) => { const el = rootEl.querySelector(sel); if (el) el.textContent = text; };
    put("[data-ready-word]", w ? w.word : "");
    put("[data-ready-ipa]", w ? w.ipa : "");
    put("[data-ready-def]", w ? w.definition : "");
    put("[data-ready-ex]", w ? "“" + w.example + "”" : "");
    const speak = rootEl.querySelector(".start-wordcard-speak");
    if (speak && w) { speak.dataset.say = w.word; speak.setAttribute("aria-label", VS.msg("Hear {word}", { word: w.word })); }
    const list = rootEl.querySelector("[data-five-list]");
    if (list) list.innerHTML = String(fiveMarkup());
    restart(rootEl.querySelector("[data-ready-body]"), "is-swapping");
  }

  /* ── The level check screens (one body, patched per phase) ──────
     The check rides inside the level step's place in the flow: the
     rail still reads Step 3 of 4, the pinned action hides (each phase
     carries its own), and Back — on screen or the browser's — returns
     to the level cards exactly as they were left. Nothing here writes
     a setting; "Use this level" only moves the level variable, checks
     its card and patches the live preview, like any manual pick. */

  function focusCheckFirst() {
    const first = rootEl.querySelector("[data-check-answer]");
    if (first) first.focus({ preventScroll: true });
  }

  function renderCheck() {
    const body = rootEl.querySelector("[data-check-body]");
    const title = rootEl.querySelector("#startTitleCheck");
    if (!body || !title || !check) return;
    if (check.phase === "intro") {
      title.textContent = VS.t("Find your level");
      body.innerHTML = String(html`
        <p class="start-lede">${VS.t("12 quick questions in English. Pick “I don't know” whenever you are not sure — guessing only pushes the suggested level up. We suggest a level at the end; you still choose.")}</p>
        <div class="start-check-actions">
          <button class="btn btn-primary btn-lg" type="button" data-check-start><span>${VS.t("Start the check")}</span>${icon("arrow-right", "icon-sm")}</button>
          <button class="btn btn-quiet" type="button" data-check-exit>${VS.t("I'll choose myself")}</button>
        </div>`);
      return;
    }
    if (check.phase === "done") {
      const info = VS.LEVELS.find((l) => l.code === check.suggested) || VS.LEVELS[1];
      const right = CHECK_QUESTIONS.filter((q, i) => check.answers[i] === q.answer).length;
      title.textContent = VS.msg("Sounds like {level}.", { level: info.code });
      body.innerHTML = String(html`
        <div class="start-check-result">
          <span class="badge ${VS.levelGroup(info.code)}">${info.code} · ${VS.t(info.name)}</span>
          <p class="start-check-score">${VS.msg("You answered {right} of {total} right.", { right, total: CHECK_QUESTIONS.length })}</p>
          <p class="start-check-tip">${VS.t(info.tip)}</p>
          <p class="start-check-note">${VS.t("This is a starting point, not a final score. Your first words will be at this level, and you can move up or down any time in Settings.")}</p>
        </div>
        <div class="start-check-actions">
          <button class="btn btn-primary btn-lg" type="button" data-check-use><span>${VS.msg("Use {level} level", { level: info.code })}</span>${icon("arrow-right", "icon-sm")}</button>
          <button class="btn btn-quiet" type="button" data-check-exit>${VS.t("Choose a different level")}</button>
          <button class="btn btn-quiet" type="button" data-check-retake>${VS.t("Take it again")}</button>
        </div>`);
      return;
    }
    /* quiz phase: one question at a time; a tap answers and moves on,
       with no right/wrong colour — judgement would turn later items
       into lessons and teach the ladder's shape. */
    const q = CHECK_QUESTIONS[check.i];
    const total = CHECK_QUESTIONS.length;
    title.textContent = VS.t("Find your level");
    body.innerHTML = String(html`
      <div class="start-check-qhead">
        <p class="start-check-count">${VS.msg("Question {n} of {total}", { n: check.i + 1, total })}</p>
      </div>
      <div class="start-check-rail" role="progressbar" aria-label="${VS.t("Level check")}" aria-valuemin="1" aria-valuemax="${total}" aria-valuenow="${check.i + 1}">
        <span class="start-check-fill" style="--p:${(check.i + 1) / total}"></span>
      </div>
      ${q.kind === "mean"
        ? html`<p class="start-check-label">${VS.t("What does this word mean?")}</p>
               <p class="q-word start-check-word" lang="en" dir="ltr">${q.word}</p>`
        : html`<p class="start-check-label">${VS.t("Choose the word that completes the sentence.")}</p>
               <p class="q-sentence start-check-sentence" lang="en" dir="ltr">${q.before}<span class="gap"><span class="sr-only">blank</span></span>${q.after}</p>`}
      <div class="options start-check-options" role="group" aria-label="${VS.t("Answers")}" aria-describedby="checkKeys">
        ${q.options.map((o, i) => html`<button class="option" type="button" data-check-answer="${i}" aria-label="Option ${"ABCD"[i]} (${i + 1}): ${o}"><kbd class="opt-key"><span class="opt-letter">${"ABCD"[i]}</span><span class="opt-num">${i + 1}</span></kbd><span class="opt-label"><span class="opt-word" lang="en" dir="ltr">${o}</span></span><span class="opt-mark" aria-hidden="true"></span></button>`)}
      </div>
      <button class="btn btn-quiet start-check-dk" type="button" data-check-answer="-1">${VS.t("I don't know")}</button>
      <p class="sr-only" id="checkKeys">${VS.t("Press 1 to 4 to answer, or 5 for “I don't know.”")}</p>`);
  }

  function answerCheck(value) {
    if (!check || check.phase !== "quiz") return;
    check.answers[check.i] = value;
    if (check.i >= CHECK_QUESTIONS.length - 1) {
      check.suggested = suggestLevel(check.answers);
      check.phase = "done";
      renderCheck();
      const title = rootEl.querySelector("#startTitleCheck");
      if (title) title.focus({ preventScroll: true });
      const use = rootEl.querySelector("[data-check-use]");
      if (use) use.focus({ preventScroll: true });
      restart(rootEl.querySelector('.start-step[data-step="check"]'), "is-entering");
    } else {
      check.i += 1;
      renderCheck();
      focusCheckFirst();
    }
  }

  function enterCheck() {
    check = { phase: "intro", i: 0, answers: [], suggested: "" };
    try { history.pushState({ volishStart: 2, volishCheck: 1 }, "", location.hash); } catch (e) { /* no history to push: the step still works */ }
    setStep("check", { focus: true });
    renderCheck();
  }

  function exitCheck() {
    check = null;
    /* Leaving by a button pushes a fresh level entry, so the check's
       own entry stays behind it as a Forward stop — otherwise a later
       browser Back from the level cards would land on the stale check
       entry and reopen a quiz the learner already left. (Leaving via
       history.back() never reaches here: popstate sets the step.) */
    try { history.pushState({ volishStart: 2 }, "", location.hash); } catch (e) { /* no history to push: the step still works */ }
    setStep("level", { focus: true });
  }

  function useSuggestion() {
    if (!check || !validLevel(check.suggested)) return;
    level = check.suggested;
    const radio = rootEl.querySelector('input[name="level"][value="' + level + '"]');
    if (radio) radio.checked = true;
    patchLevel();
    saveDraft();
    exitCheck();
  }

  /* ── Steps and history ─────────────────────────────────────────── */

  function stepIndex(name) {
    const i = STEPS.indexOf(name);
    return i < 0 ? 0 : i;
  }

  function renderChrome() {
    /* The check detour keeps the level step's place (Step 3 of 4) and
       hides the pinned action — each check phase carries its own. */
    const index = stepIndex(step === "check" ? "level" : step);
    rootEl.dataset.check = step === "check" ? "1" : "";
    rootEl.dataset.step = step;
    rootEl.querySelectorAll(".start-step").forEach((section) => {
      section.hidden = section.dataset.step !== step;
    });
    const back = rootEl.querySelector(".start-back");
    if (back) back.hidden = index === 0;
    const label = rootEl.querySelector("[data-step-label]");
    if (label) label.textContent = stepLabel(index);
    const rail = rootEl.querySelector(".start-rail");
    if (rail) rail.setAttribute("aria-valuenow", String(index + 1));
    rootEl.querySelectorAll(".start-rail-seg").forEach((seg, i) => {
      seg.classList.toggle("is-done", i <= index);
    });
    const cta = rootEl.querySelector("[data-cta-label]");
    if (cta) cta.textContent = ctaLabel();
    const reassure = rootEl.querySelector("[data-reassure]");
    if (reassure) reassure.textContent = reassureText();
    if (step === "ready") {
      const active = rootEl.querySelector('.start-step[data-step="ready"]');
      restart(active, "is-entering");
      restart(rootEl.querySelector("[data-ready-body]"), "is-swapping");
    }
  }

  function setStep(name, opts) {
    if (stepIndex(name) === stepIndex(step) && rootEl.dataset.step === name) return;
    if (name !== "check" && !STEPS.includes(name)) return;
    const moving = opts && opts.focus;
    step = name;
    renderChrome();
    if (moving) {
      const title = rootEl.querySelector('.start-step:not([hidden]) [data-step-title]');
      if (title) title.focus({ preventScroll: true });
      window.scrollTo(0, 0);
      restart(rootEl.querySelector('.start-step:not([hidden])'), "is-entering");
    }
  }

  function goto(name) {
    if (!STEPS.includes(name) || name === step) return;
    const index = stepIndex(name);
    try {
      history.pushState({ volishStart: index }, "", location.hash);
    } catch (e) { /* no history to push: the step still works */ }
    setStep(name, { focus: true });
  }

  function goBack() {
    if (step === "check") {
      const state = (typeof history !== "undefined" && history.state) || null;
      if (state && state.volishCheck) { history.back(); return; }
      exitCheck();
      return;
    }
    const index = stepIndex(step);
    if (index === 0) return;
    const state = (typeof history !== "undefined" && history.state) || null;
    if (state && Number.isInteger(state.volishStart) && state.volishStart === index) {
      history.back();
      return;
    }
    setStep(STEPS[index - 1], { focus: true });
  }

  function onPopState(e) {
    if (!rootEl || !rootEl.isConnected) return;
    if (!String(location.hash || "").startsWith("#/start")) return;
    const state = e && e.state;
    if (state && state.volishCheck) {
      if (!check) check = { phase: "intro", i: 0, answers: [], suggested: "" };
      setStep("check", { focus: true });
      renderCheck();
      return;
    }
    const index = state && Number.isInteger(state.volishStart) ? state.volishStart : 0;
    setStep(STEPS[index] || "language", { focus: true });
  }

  function finish() {
    /* Seed first, save second: if the words cannot be added, stay here
       and say so — never land a new learner in an empty library in
       silence. (The starter data is completeness-checked by
       tools/check.py, so this is a guard, not an expected path.) */
    if (!hasWords()) {
      let result = null;
      try {
        result = VS.seedStarters(level);
      } catch (e) {
        result = null;
      }
      if (!result || !result.added || !result.added.length) {
        VS.toast(VS.t("We could not save your five words. Please try again."));
        return;
      }
      // seedStarters → saveUserWords → VS.addWords returns normalized
      // word objects (id/word/arabic) — the same shape import.js
      // save() passes to celebrateAdded (views/shared.js).
      if (VS.celebrateAdded) VS.celebrateAdded(result.added);
    }
    VS.store.setSetting("level", level);
    VS.store.setSetting("dialect", country);
    /* The language reaches Settings only here, with the other answers —
       after the seed guard above, so a failed seed never persists any
       of the three. A returning learner (known) lands here too: the
       seed block was skipped, and the picked language still saves. */
    VS.store.setSetting("lang", validLang(lang) ? lang : "en");
    if (VS.db && VS.db.mirrorLang) VS.db.mirrorLang(validLang(lang) ? lang : "en");
    clearDraft();
    location.hash = "#/";
  }

  /* ── The view ─────────────────────────────────────────────────── */

  VS.views.start = {
    title: () => "Set up your Arabic and English level",

    start() {
      const savedLevel = VS.myLevel();
      level = validLevel(savedLevel) ? savedLevel : VS.DEFAULT_LEVEL;
      known = hasWords();
      const savedCountry = VS.store.settings().dialect;
      country = validCountry(savedCountry) ? savedCountry : VS.DEFAULT_DIALECT;
      /* Country precedence: a valid saved setting, then this session's
         unfinished draft (only when the saved setting was invalid),
         then the browser language's region, then Egypt. An unfinished
         choice from this session fills each field whose saved setting
         was invalid: restoring or duplicating the tab mid-flow must
         not silently reset the learner (a fresh tab starts from the
         defaults, and a saved setting always wins). */
      const draft = readDraft();
      if (draft) {
        if (!validLevel(savedLevel) && validLevel(draft.level)) level = draft.level;
        if (!validCountry(savedCountry) && validCountry(draft.country)) country = draft.country;
      }
      if (!validCountry(savedCountry) && !(draft && validCountry(draft.country))) {
        try {
          const langs = (Array.isArray(navigator.languages) && navigator.languages.length ? navigator.languages.slice() : [])
            .concat(navigator.language ? [navigator.language] : []);
          for (const lang of langs) {
            let region = null;
            try { region = new Intl.Locale(lang).region; } catch (e) { /* fall through to the regex */ }
            if (!region) {
              const m = String(lang).match(/[-_]([A-Za-z]{2})$/);
              region = m ? m[1] : null;
            }
            if (region && validCountry(region.toLowerCase())) { country = region.toLowerCase(); break; }
          }
        } catch (e) { /* no language to read: Egypt, the default, stands */ }
      }
      /* Language precedence: the saved setting for a learner who has
         finished (or is returning with words — existing users are never
         moved), then this session's unfinished draft (flipped live, so
         the first render is already in it), then Arabic — the first-run
         default for a brand-new learner (founder ruling, 2026-12-16,
         amending the Arabic-interface decision's English default: the
         learner's own language is the chrome they start in, and they
         tap English only to switch). The default never overrides a
         saved setting or a draft. It flips the runtime with it
         (applyRuntimeLang), so the first render is already Arabic RTL
         and the checked card is live — tapping the already-checked
         radio would fire no change event and leave a new learner on
         an English step they never chose. settings.lang is still
         written only by finish(), and the stored default stays "en"
         (core/store.js) so an existing learner's save that predates
         the setting never flips. */
      const savedLang = VS.store.settings().lang;
      const draftLang = draft && validLang(draft.lang) ? draft.lang : null;
      if (known || VS.profileSet()) {
        lang = validLang(savedLang) ? savedLang : "en";
      } else if (draftLang) {
        lang = draftLang;
        applyRuntimeLang(lang);
      } else {
        lang = "ar";
        applyRuntimeLang(lang);
      }
      step = "language";
      check = null;
    },

    render() {
      return html`
        <div class="page start-page view-enter" data-start-app data-step="${step}" data-known="${known ? "true" : "false"}">
          <div class="start-stage">
            <header class="start-stage-top">
              <a class="start-brand" href="#/" aria-label="VOLISH — home">${VS.brandMark}</a>
              ${known
                ? html`<a class="start-exit" href="#/">${icon("home", "icon-sm")} Home</a>`
                : ""}
            </header>
            <div class="start-stage-art">${artMarkup()}</div>
            <div class="start-stage-foot">
              <p class="start-stage-note"><strong>One card. Six returns.</strong> Then it stays.</p>
              <p class="start-stage-credit">${VS.raw(VS.msg("Made by {credit}.", { credit: String(VS.credit.link()) }))}</p>
            </div>
          </div>

          <div class="start-panel">
            <div class="start-panel-in">
              <div class="start-progress">
                <button class="start-back" type="button" data-back hidden>${icon("arrow-left", "icon-sm")} Back</button>
                <div class="start-rail" role="progressbar" aria-label="Setup progress" aria-valuemin="1" aria-valuemax="4" aria-valuenow="1">
                  <span class="start-rail-seg" data-rail-seg><span class="start-rail-fill"></span></span>
                  <span class="start-rail-seg" data-rail-seg><span class="start-rail-fill"></span></span>
                  <span class="start-rail-seg" data-rail-seg><span class="start-rail-fill"></span></span>
                  <span class="start-rail-seg" data-rail-seg><span class="start-rail-fill"></span></span>
                </div>
                <span class="start-step-label" data-step-label>${stepLabel(0)}</span>
              </div>

              <form class="start-form" id="startForm" novalidate>
                <div class="start-steps">
                  <section class="start-step" data-step="language" aria-labelledby="startTitleLanguage">
                    ${languageStep()}
                    ${languageField()}
                  </section>
                  <section class="start-step" data-step="country" aria-labelledby="startTitleCountry" hidden>
                    ${known ? setupStep() : welcomeStep()}
                    ${countryField()}
                  </section>
                  <section class="start-step" data-step="level" aria-labelledby="startTitleLevel" hidden>
                    <p class="start-kicker">Your English</p>
                    <h1 class="start-title" id="startTitleLevel" tabindex="-1" data-step-title>How much English do you know?</h1>
                    <p class="start-lede">Meanings and examples are pitched to this level. Pick where you are now.</p>
                    ${levelField()}
                  </section>
                  <section class="start-step" data-step="check" aria-labelledby="startTitleCheck" hidden>
                    <p class="start-kicker">Your English</p>
                    <h1 class="start-title" id="startTitleCheck" tabindex="-1" data-step-title>Find your level</h1>
                    <div data-check-body></div>
                  </section>
                  <section class="start-step" data-step="ready" aria-labelledby="startTitleReady" hidden>
                    <p class="start-kicker">Ready</p>
                    <h1 class="start-title" id="startTitleReady" tabindex="-1" data-step-title>${VS.t(known ? "Everything is set." : "Your first five words.")}</h1>
                    <p class="start-lede">${VS.t(known
                      ? "Save these answers and open Home. Your words stay as they are."
                      : "Five complete cards, ready offline: meaning, example, pronunciation — and the mistake to avoid.")}</p>
                    ${readyMarkup()}
                  </section>
                </div>

                <footer class="start-actions">
                  <button class="btn btn-primary btn-lg start-cta" type="submit">
                    <span data-cta-label>${ctaLabel()}</span>
                    ${icon("arrow-right", "icon-sm")}
                  </button>
                  <p class="start-reassure">${icon("lock", "icon-sm")}<span data-reassure>${reassureText()}</span></p>
                </footer>
              </form>
            </div>
          </div>
        </div>`;
    },

    mount(root) {
      /* The shell carries one crawlable sr-only h1 (app/page.html);
         this screen has its own visible h1, so the shell one is hidden from
         assistive tech while the start screen is up (see leave()). */
      const shellH1 = document.querySelector("body > h1.sr-only");
      if (shellH1) shellH1.setAttribute("aria-hidden", "true");
      rootEl = root.querySelector("[data-start-app]");
      if (!rootEl) return;

      try { history.replaceState({ volishStart: 0 }, "", location.hash); } catch (e) { /* no history: steps still work */ }

      const form = VS.$("#startForm", root);
      if (form) {
        form.addEventListener("change", (e) => {
          const t = e.target;
          if (t.name === "lang") {
            if (!validLang(t.value)) return;
            lang = t.value;
            saveDraft();
            /* The sanctioned exception to this file's no-re-render rule:
               a language pick must flip the whole step (and doc) at
               once. VS.app.render() captures focus by element id
               (focusKey in app.js) and restores the twin radio by its
               stable id (start-lang-en / start-lang-ar), so a keyboard
               learner stays on the card they just picked. */
            applyRuntimeLang(lang);
            if (VS.app && VS.app.render) VS.app.render();
          } else if (t.name === "dialect") {
            if (!validCountry(t.value)) return;
            country = t.value;
            patchCountry();
            saveDraft();
          } else if (t.name === "level" && validLevel(t.value)) {
            level = t.value;
            patchLevel();
            saveDraft();
          }
        });
        form.addEventListener("submit", (e) => {
          e.preventDefault();
          if (step === "check") return;   // the check carries its own actions; the pinned foot is hidden there
          const sel = root.querySelector("select[name=dialect]");
          if (sel && validCountry(sel.value)) country = sel.value;
          const radio = root.querySelector("input[name=level]:checked");
          if (radio && validLevel(radio.value)) level = radio.value;
          const langRadio = root.querySelector("input[name=lang]:checked");
          if (langRadio && validLang(langRadio.value)) lang = langRadio.value;
          if (step === "ready") finish();
          else goto(STEPS[stepIndex(step) + 1]);
        });
      }

      const back = root.querySelector(".start-back");
      if (back) back.addEventListener("click", goBack);

      /* The level check's own controls (all type="button", so the form
         never submits from inside the check). One delegated listener
         on the desk root: phases re-render the body, never the root. */
      rootEl.addEventListener("click", (e) => {
        if (!e.target.closest) return;
        if (e.target.closest("[data-check-open]")) { enterCheck(); return; }
        if (e.target.closest("[data-check-start]")) {
          if (!check) return;
          check.phase = "quiz"; check.i = 0; check.answers = [];
          renderCheck();
          const title = rootEl.querySelector("#startTitleCheck");
          if (title) title.focus({ preventScroll: true });
          focusCheckFirst();
          restart(rootEl.querySelector('.start-step[data-step="check"]'), "is-entering");
          return;
        }
        const ans = e.target.closest("[data-check-answer]");
        if (ans) { answerCheck(parseInt(ans.dataset.checkAnswer, 10)); return; }
        if (e.target.closest("[data-check-use]")) { useSuggestion(); return; }
        if (e.target.closest("[data-check-retake]")) {
          check = { phase: "intro", i: 0, answers: [], suggested: "" };
          renderCheck();
          const title = rootEl.querySelector("#startTitleCheck");
          if (title) title.focus({ preventScroll: true });
          return;
        }
        if (e.target.closest("[data-check-exit]")) exitCheck();
      });

      renderChrome();
      window.addEventListener("popstate", onPopState);
    },

    leave() {
      window.removeEventListener("popstate", onPopState);
      rootEl = null;
      const shellH1 = document.querySelector("body > h1.sr-only");
      if (shellH1) shellH1.removeAttribute("aria-hidden");
    },

    /* 1–4 answer the question, 5 is "I don't know" (the sr-only hint
       on each question says so, as the Quiz round does). */
    keys(e) {
      if (step !== "check" || !check || check.phase !== "quiz") return;
      const ae = document.activeElement;
      if (ae && (ae.tagName === "INPUT" || ae.tagName === "SELECT" || ae.tagName === "TEXTAREA")) return;
      const n = parseInt(e.key, 10);
      if (n >= 1 && n <= 4) { e.preventDefault(); answerCheck(n - 1); }
      else if (n === 5) { e.preventDefault(); answerCheck(-1); }
    },
  };
})();
