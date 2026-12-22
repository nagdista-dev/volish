/* shell-settings.js — the Settings page (#/settings): markup and view.
   Extracted from app.js in the 2026-12-09 reorganization; app.js owns
   the router, the redraw-in-place behaviour (VS.app.redrawSettings)
   and every setting action — this file builds the markup through
   VS.settingsMarkup() and registers VS.views.settings around it.
   Rebuilt 2026-12-13 (screen rebuild 9) on the shared .page frame and
   .page-head: every section is open, a sticky summary rail (from 1200px)
   or a sticky chip strip (below it) jumps to each one, and both follow
   the section being read as the page scrolls. */
(function () {
  "use strict";
  const { html, icon } = VS;

  const QUIZ_TYPES = [["meaning", "Definition → word"], ["wordmean", "Word → definition"],
                      ["gap", "Fill the gap"], ["listen", "Listening"]];

  const ACCENTS = [["blue", "Ink blue"], ["teal", "Teal"], ["sky", "Sky"], ["violet", "Violet"],
                   ["plum", "Plum"], ["rose", "Rose"], ["cocoa", "Cocoa"], ["amber", "Amber"], ["graphite", "Graphite"]];

  const THEMES = [["light", "Light", "is-light"], ["night", "Night", "is-night"], ["auto", "Auto", "is-auto"]];

  /* id, rail label, chip label — one list drives both jump navs, so the
     rail and the chips can never disagree about the sections. */
  const SECTIONS = [
    ["settings-lang", "Language & level", "Language"],
    ["settings-learning", "Learning", "Learning"],
    ["settings-sound", "Sound", "Sound"],
    ["settings-look", "Look", "Look"],
    ["settings-online", "Online helpers", "Online"],
    ["settings-data", "Your data & the app", "Data"],
    ["settings-help", "Help & about", "Help"],
    ["settings-reset", "Start again", "Reset"],
  ];

  /* The section being read (last jumped to, or scrolled to). render()
     marks it, so a redraw-in-place keeps it; a jump or a scroll moves
     only the DOM markers (no re-render). Each entry starts at the top. */
  let activeSection = "settings-lang";

  /* One live line per section, drawn from the settings themselves: the
     rail is where a learner sees where they stand before scrolling. */
  function summaries(st) {
    const accent = VS.t((ACCENTS.find(([v]) => v === st.accent) || ACCENTS[0])[1]);
    const theme = VS.t((THEMES.find(([v]) => v === st.theme) || THEMES[0])[1]);
    return {
      "settings-lang": VS.profileSet() ? `${VS.myLevel()} · ${VS.t(VS.dialectDisplayName(VS.myDialect()[0]))}` : VS.t("Not chosen yet"),
      "settings-learning": VS.msg("{count} a day · goal {goal}", { count: VS.uiCount(st.newPerDay, "new word"), goal: st.dailyGoal || VS.t("Off") }),
      "settings-sound": VS.msg("{voice} · effects {state}", { voice: VS.t(st.voice === "uk" ? "British" : "American"), state: VS.t(st.effects ? "on" : "off") }),
      "settings-look": `${theme} · ${accent}`,
      "settings-online": VS.t("Auto-fill, grammar, VoTube, today's word") + (st.aiChat === true ? " · " + VS.t("your AI key") : ""),
      "settings-data": VS.t("Backup, move, install"),
      "settings-help": VS.t("Community, ideas"),
      "settings-reset": VS.t("Reset or start over"),
    };
  }

  // Google paused or back (core/autofill.js): the settings page says so at once.
  VS.google.onStatus(() => { if (VS.app && VS.app.current() === "settings" && VS.app.redrawSettings) VS.app.redrawSettings(); });

  function settingsMarkup() {
    const st = VS.store.settings();
    const choice = (name, value, label) =>
      html`<button type="button" data-action="setting" data-name="${name}" data-value="${value}" aria-pressed="${String(st[name]) === String(value)}">${VS.t(label)}</button>`;

    /* Label-left / control-right row; the hint is the small text under
       the label. app.js's setting action stores data-value as-is. Wide
       controls (quiz checks, swatches) take "settings-row-wide" so they
       stack under the label below 1200px instead of spilling the card. */
    const row = (label, hint, ctl, cls = "") =>
      html`<div class="settings-row${cls ? " " + cls : ""}"><div class="settings-row-text"><b>${VS.t(label)}</b>${hint ? html`<small>${VS.t(hint)}</small>` : ""}</div><div class="settings-row-ctl">${ctl}</div></div>`;

    /* Binary prefs are switches (role=switch, patterned on views/write.js);
       multi-way and tri-state prefs stay segmented. data-value is the
       OPPOSITE of the current state, aria-checked is true only when the
       setting itself is true. The button's id is stable across toggles:
       app.js's focus restore keys on #id first, and a data-value twin
       would never match after the value flips — without it, a keyboard
       toggle would drop focus to <body>. */
    function switchRow(name, label, hint) {
      const on = st[name] === true;
      const labelId = `settings-${name}-label`;
      const hintId = `settings-${name}-hint`;
      return html`<div class="settings-row"><div class="settings-row-text"><b id="${labelId}">${VS.t(label)}</b>${hint ? html`<small id="${hintId}">${VS.t(hint)}</small>` : ""}</div><div class="settings-row-ctl"><button type="button" class="switch" id="settings-${name}-switch" role="switch" aria-checked="${on}" aria-labelledby="${labelId}"${hint ? html` aria-describedby="${hintId}"` : ""} data-action="setting" data-name="${name}" data-value="${!on}"><span class="switch-track"><span class="switch-thumb"></span></span></button></div></div>`;
    }

    const seg = (...btns) => html`<div class="seg">${btns}</div>`;

    /* Section heads are the shared .section-title (as on Practice) with
       one line under them; the h2 is what a jump scrolls to and focuses. */
    const secHead = (id, title, sub) =>
      html`<div class="section-title settings-sec-title"><h2 id="${id}" tabindex="-1">${VS.t(title)}</h2></div><p class="hint settings-sec-hint">${VS.t(sub)}</p>`;

    const aiPreset = (VS.aiProviders || []).find((p) => p.id === st.aiProvider) || (VS.aiProviders || [])[0] ||
      { id: "deepseek", name: "DeepSeek", base: "", models: [], keyUrl: "" };
    const reminder = VS.store.reminder();
    /* The daily rhythm in one line, under the Learning heading: the
       answer to "what am I set to?" before any control. */
    /* One whole sentence through VS.msg (bold numbers ride as raw params):
       fragmented segments reversed in RTL. English stays byte-identical. */
    const nounPhrase = (n, unit) => {
      const s = VS.uiCount(n, unit);
      const num = String(n);
      return s.startsWith(num + " ") ? s.slice(num.length + 1) : s;
    };
    const boldNum = (n, unit) => {
      const s = VS.uiCount(n, unit);
      return VS.isAr() && !s.startsWith(String(n) + " ")
        ? "<b>" + VS.escape(s) + "</b>"
        : "<b>" + n + "</b> " + VS.escape(nounPhrase(n, unit));
    };
    const rhythmParams = {
      words: boldNum(st.newPerDay, "new word"),
      answers: st.dailyGoal ? boldNum(st.dailyGoal, "answer") : "",
      rounds: "<b>" + st.roundSize + "</b>",
      break: st.breakEvery ? "<b>" + (VS.isAr() ? VS.escape(VS.uiCount(st.breakEvery, "minute")) : st.breakEvery + " min") + "</b>" : "",
      nogoal: VS.isAr() ? VS.escape(VS.t("no daily goal")) : "<b>no</b> daily goal",
      nobreak: VS.isAr() ? VS.escape(VS.t("no break reminder")) : "<b>no</b> break reminder",
    };
    const rhythmKey = st.dailyGoal
      ? (st.breakEvery
          ? "{words} a day · goal {answers} · rounds of {rounds} · a break every {break}"
          : "{words} a day · goal {answers} · rounds of {rounds} · {nobreak}")
      : (st.breakEvery
          ? "{words} a day · {nogoal} · rounds of {rounds} · a break every {break}"
          : "{words} a day · {nogoal} · rounds of {rounds} · {nobreak}");
    const rhythm = html`${VS.raw(VS.msg(rhythmKey, rhythmParams))}`;

    return html`
      <header class="page-head">
        <div class="page-head-copy">
          <h1 id="settingsTitle" tabindex="-1">Settings</h1>
        </div>
      </header>
      ${/* Chips use aria-pressed (the .chip pattern in components.css); the rail uses aria-current="location". syncActive() keeps both in step. */ ""}
      <div class="settings-chips chip-row" role="group" aria-label="Settings sections">
        ${SECTIONS.map(([target, , chip]) => html`<button type="button" class="chip" data-action="settings-jump" data-target="${target}" aria-pressed="${activeSection === target}">${VS.t(chip)}</button>`)}
      </div>

      <section class="settings-sec" aria-labelledby="settings-lang">
        ${secHead("settings-lang", "Language & level", "Who the app writes for.")}
        <div class="card settings-card">
          ${row(VS.t("Interface language"), VS.t("The language of buttons, headings and help. Your words and lessons stay in English."),
            seg(choice("lang", "en", html`<span lang="en" dir="ltr">${VS.native("native-language:en")}</span>`),
                choice("lang", "ar", html`<span lang="ar" dir="rtl">${VS.native("native-language:ar")}</span>`)))}
          <div class="settings-row settings-row-lang"><div class="settings-row-text"><b>Level &amp; Arabic</b><small>The AI writes meanings and examples for your level, with the Arabic in your own dialect.</small></div><div class="settings-row-ctl">${VS.levelPick()}</div></div>
        </div>
      </section>

      <section class="settings-sec" aria-labelledby="settings-learning">
        ${secHead("settings-learning", "Learning", rhythm)}
        <div class="card settings-card">
          ${row("New words per day", "How many new words “Learn” brings each day. The rest wait for tomorrow.",
            seg(choice("newPerDay", 5, "5"), choice("newPerDay", 10, "10"), choice("newPerDay", 20, "20"), choice("newPerDay", 30, "30")))}
          ${row("Daily goal", "Answers per day across all activities (each new word you meet counts too). Progress shows on today's plan.",
            seg(choice("dailyGoal", 20, "20"), choice("dailyGoal", 50, "50"), choice("dailyGoal", 100, "100"), choice("dailyGoal", 200, "200"), choice("dailyGoal", 0, "Off")))}
          ${row("Round size", "",
            seg(choice("roundSize", 10, "10"), choice("roundSize", 20, "20"), choice("roundSize", 30, "30")))}
          ${row("Quiz questions", "",
            html`<div class="checks">${QUIZ_TYPES.map(([v, l]) => html`<label class="check"><input type="checkbox" data-quiz-type value="${v}" ${(st.quizTypes || []).map((t) => t === "english" ? "wordmean" : t === "arabic" ? "meaning" : t).includes(v) ? VS.raw("checked") : ""}><span>${VS.t(l)}</span></label>`)}</div>`, "settings-row-wide")}
          ${row("Study reminder", reminder ? "In your calendar: " + reminder + ". A new choice adds a new event — delete the old one in your calendar." : "A calendar event on the days and at the time you choose — a small file you open once.",
            html`<button class="btn" type="button" data-action="daily-reminder">${icon("clock", "icon-sm")} ${VS.t(reminder ? "Change the time or days" : "Choose a time and days")}</button>`)}
          ${row("Break reminder", "",
            seg(choice("breakEvery", 25, "25 min"), choice("breakEvery", 50, "50 min"), choice("breakEvery", 0, "Off")))}
        </div>
      </section>

      <section class="settings-sec" aria-labelledby="settings-sound">
        ${secHead("settings-sound", "Sound", "Voices and effects.")}
        <div class="card settings-card">
          <button class="btn settings-hear" type="button" data-action="speak" data-say="borrow">${icon("volume", "icon-sm")} Hear “borrow” with these settings</button>
          ${VS.speech.supported ? "" : html`<p class="hint settings-hear-hint">This browser has no built-in voices, so words can't be read aloud.</p>`}
          ${row("Voice", "", seg(choice("voice", "us", "American"), choice("voice", "uk", "British")))}
          ${switchRow("sound", "Pronunciation", "Show the IPA and word stress.")}
          ${switchRow("recorded", "Recorded voice", "Off by default. Play a dictionary recording online. If Auto-fill is on, finding a recording may send the English word to the dictionary and a public audio ID to Wikimedia Commons. Offline and for sentences, use the browser voice.")}
          ${switchRow("autoplay", "Say new words automatically", "")}
          ${row("Speaking speed", "", seg(choice("rate", 0.7, "Slow"), choice("rate", 0.9, "Normal"), choice("rate", 1.1, "Fast")))}
          ${switchRow("effects", "Sound effects", "")}
          ${switchRow("celebrations", "Celebrations", "Confetti and milestone moments when a word sticks, a streak grows, or a round is perfect. Separate from sound effects above.")}
          ${VS.listen.available ? switchRow("speak", "Speak practice", "Say words out loud and the app checks them. Your browser does the listening — Chrome and Edge use their online speech service.") : ""}
        </div>
      </section>

      <section class="settings-sec" aria-labelledby="settings-look">
        ${secHead("settings-look", "Look", "Your desk, as you like it.")}
        <div class="card settings-card">
          <div class="settings-preview study-surface" aria-hidden="true">
            <div class="settings-preview-word" dir="ltr" lang="en"><span class="mark">borrow</span></div>
            ${st.sound !== false ? html`<p class="settings-preview-ipa" dir="ltr" lang="en">/ˈbɒrəʊ/ · <i>May I borrow your pen?</i></p>` : ""}
          </div>
          <div class="settings-row"><div class="settings-row-text"><b>Theme</b><small>Night is easier in a dark room. Auto follows your device. Printing and PDFs are always light.</small></div></div>
          <div class="settings-thumbs">
            ${THEMES.map(([v, l, c]) => html`<button type="button" class="settings-thumb" data-action="setting" data-name="theme" data-value="${v}" aria-pressed="${String(st.theme) === v}"><span class="settings-thumb-prev ${c}"></span><span class="settings-thumb-label">${VS.t(l)}</span></button>`)}
          </div>
          ${row("Text size", "", seg(choice("textScale", 1, "Normal"), choice("textScale", 1.12, "Large"), choice("textScale", 1.25, "Larger")))}
          ${row("Accent colour", "",
            html`<span class="settings-swatches">${ACCENTS.map(([v, l]) => html`<button type="button" class="settings-swatch" data-action="setting" data-name="accent" data-value="${v}" aria-pressed="${st.accent === v}" aria-label="${VS.t(l)}"><i class="settings-swatch-disc sw-${v}"></i></button>`)}</span>`, "settings-row-wide")}
        </div>
      </section>

      <section class="settings-sec" aria-labelledby="settings-online">
        ${secHead("settings-online", "Online helpers", "All optional, no account. Each sends only what it needs.")}
        <div class="card settings-card">
          ${st.autofill !== false && VS.google.status() === "paused" ? html`<p class="setting-status" role="status">${icon("clock", "icon-sm")}
            <span>Google Translate isn't answering right now. New words get what the other dictionaries have, and are
            finished when it's back — in about ${Math.max(1, Math.round((VS.google.pausedUntil() - Date.now()) / 60000))} min.</span></p>` : ""}
          ${switchRow("autofill", "Auto-fill meanings", "Fills in the Arabic, definition, example, pronunciation and the words it goes with, from free online dictionaries. Only the English word is sent. Off: no word leaves this device.")}
          ${switchRow("wotdOnline", "Word of the day", "One new English word a day on Home, from Wiktionary with pronunciation and examples from free dictionaries. No account or key; only that word is looked up. Off: no card on Home and nothing is fetched.")}
          ${switchRow("articlesOnline", "Articles online", "Fresh articles whenever you open Articles, from free sources (Simple English Wikipedia, Wikinews, Global Voices, The Conversation and public-domain books). Only the source addresses are requested — nothing about you. Off: Articles show the last copy fetched on this device.")}
          ${row("Grammar check", "In Use it, LanguageTool checks your sentence for grammar and spelling (“She don't”). Only that sentence is sent, only when you press Check, and Ask waits for your yes the first time.",
            seg(choice("grammarOnline", "ask", "Ask"), choice("grammarOnline", true, "On"), choice("grammarOnline", false, "Off")))}
          ${row("VoTube feed", "VoTube reads a channel's public YouTube feed through a small reader service, which sees only the channel you asked for. Your channels and watched videos stay on this device. Thumbnails come from YouTube; opening a video asks YouTube whether it can play here, and the player itself loads only when you press play. Off: VoTube shows what it saved and loads nothing.",
            seg(choice("votubeOnline", "ask", "Ask"), choice("votubeOnline", true, "On"), choice("votubeOnline", false, "Off")))}
          ${row("Shadowing captions", "The Shadowing room asks a public reader for a video's English subtitles. Only the video link is sent; the subtitles are saved on this device. Off: the room shows saved subtitles and subtitle files you add yourself.",
            seg(choice("shadowOnline", "ask", "Ask"), choice("shadowOnline", true, "On"), choice("shadowOnline", false, "Off")))}
          ${switchRow("aiChat", "Ask here with your own AI key", "Answers come straight into VOLISH — no other chat to open. Only the prompt you wrote (the word, its sentence, your level) goes to the provider you choose, and only when you tap Ask here. Your key stays on this device and never rides in a backup.")}
          ${st.aiChat === true ? html`
            ${row("AI provider", "Any service with an OpenAI-compatible chat endpoint. Custom covers local models and anything else.",
              html`<label class="pick"><select id="settings-ai-provider" data-ai-field="provider" aria-label="${VS.t("AI provider")}">${(VS.aiProviders || []).map((p) => html`<option value="${p.id}" ${p.id === aiPreset.id ? VS.raw("selected") : ""}>${VS.escape(p.name)}</option>`)}</select></label>`)}
            ${row("Address", "The provider's API address. Presets fill this in; change it only for a custom endpoint.",
              html`<label class="field"><input dir="ltr" lang="en" id="settings-ai-base" data-ai-field="baseUrl" value="${st.aiBaseUrl || aiPreset.base}" placeholder="https://…" autocomplete="off" spellcheck="false"></label>`, "settings-row-wide")}
            ${row("Model", "Type any model name, or pick from the suggestions — they fill in from the provider when your key can reach it.",
              html`<label class="field"><input dir="ltr" lang="en" id="settings-ai-model" data-ai-field="model" value="${st.aiModel || aiPreset.models[0] || ""}" list="aiModelList" placeholder="llama3" autocomplete="off" spellcheck="false"></label><datalist id="aiModelList">${[...new Set([st.aiModel, ...aiPreset.models].filter(Boolean))].map((m) => html`<option value="${m}"></option>`)}</datalist>`, "settings-row-wide")}
            <p class="ai-fill-status" data-ai-model-hint role="status" hidden></p>
            ${aiPreset.id === "custom" ? html`<p class="hint">${VS.t("Custom needs an OpenAI-compatible address (its base, like …/v1). A local app may also need to allow this site's origin.")}</p>` : ""}
            ${row("API key", "Pasted once, stored only on this device. Without a key, Ask here stays off.",
              html`<label class="field"><input type="password" dir="ltr" lang="en" id="settings-ai-key" data-ai-field="key" value="${st.aiKey}" autocomplete="off" autocapitalize="none" spellcheck="false"></label>`, "settings-row-wide")}
            ${aiPreset.keyUrl ? html`<p class="hint">${VS.raw(VS.msg("No key yet? Get one from {name} (one-time, on their site), then paste it here.", { name: "<b>" + VS.escape(aiPreset.name) + "</b>" }))} <a href="${aiPreset.keyUrl}" target="_blank" rel="noopener">${VS.t("Get a key")}${icon("external", "icon-sm")}</a></p>` : ""}
            ${row("Connection", "One tiny request to the provider, only when you tap.",
              html`<button class="btn" type="button" data-action="ai-test" id="settings-ai-test">${VS.t("Test connection")}</button><p class="ai-fill-status" data-ai-test-status role="status" hidden></p>`)}
          ` : ""}
        </div>
      </section>

      <section class="settings-sec" aria-labelledby="settings-data">
        ${secHead("settings-data", "Your data & the app", "Everything lives on this device. Changes save as you make them.")}
        <div class="card settings-card">
          ${row("Backup & move", "Saved in this browser only. Back it up, restore it on another device, or export your words.",
            html`<a class="btn" href="#/backup">Open<span class="sr-only"> backup and move</span></a>`)}
          ${row("Move to another device", "Send everything to another device by QR code.",
            html`<a class="btn" href="#/backup?section=move">${icon("qr", "icon-sm")} Open<span class="sr-only"> move to another device</span></a>`)}
          <div class="settings-row settings-row-wide"><div class="settings-row-text"><b>Install VOLISH</b></div><div class="settings-row-ctl"><span class="settings-install">${VS.installMarkup()}</span></div></div>
        </div>
      </section>

      <section class="settings-sec" aria-labelledby="settings-help">
        ${secHead("settings-help", "Help & about", "Updates, ideas, and the people behind VOLISH.")}
        <div class="card settings-card">
          ${row("Community", "Updates, suggestions and app talk with other learners — one WhatsApp group.",
            html`<a class="btn" href="${VS.COMMUNITY_URL}" target="_blank" rel="noopener">${icon("whatsapp", "icon-sm")} Join the community</a>`)}
          ${row("Ideas, problems, anything", "Something you'd add, change or remove — or something that isn't working? Send it on WhatsApp or by email; every message is read.",
            VS.feedback.buttons())}
          <details class="settings-row shortcuts">
            <summary><b>Keyboard shortcuts</b>${icon("chevron-right", "icon-sm")}</summary>
            <dl>
              <div><dt><kbd>Space</kbd></dt><dd>Flip the card · show the answer</dd></div>
              <div><dt><kbd>1</kbd>–<kbd>4</kbd></dt><dd>Choose an answer · grade a card</dd></div>
              <div><dt><kbd>Enter</kbd></dt><dd>Check · next question</dd></div>
              <div><dt><kbd>←</kbd> <kbd>→</kbd></dt><dd>Still learning · I know it (cards)</dd></div>
              <div><dt><kbd>H</kbd></dt><dd>A hint in recall</dd></div>
              <div><dt><kbd>U</kbd></dt><dd>Undo the last answer (cards, recall)</dd></div>
              <div><dt><kbd>/</kbd></dt><dd>Search words</dd></div>
              <div><dt><kbd>n</kbd></dt><dd>New word (capture box)</dd></div>
            </dl>
          </details>
          ${row("About VOLISH", "What it does and why, in Arabic — a page to share with a friend.",
            html`<a class="btn" href="about.html">Read it in Arabic</a>`)}
          <p class="hint settings-credit">${VS.raw(VS.msg("Made by {credit} — free and open source.", { credit: String(VS.credit.link()) }))}</p>
        </div>
      </section>

      <section class="settings-sec settings-sec-reset" aria-labelledby="settings-reset">
        ${secHead("settings-reset", "Start again", "Careful: these cannot be undone.")}
        <div class="card settings-card">
          ${row("Reset progress only", "Keep your words and settings. Clear the recall schedule, streak and scores.",
            html`<button class="btn btn-danger-quiet" type="button" data-action="reset-progress">Reset progress</button>`)}
          ${row("Start over", "Delete every word, note and answer on this device and go back to the first day. You'll save a backup first.",
            html`<a class="btn btn-danger-quiet" href="#/reset">Start over…</a>`)}
        </div>
      </section>`;
  }

  VS.settingsMarkup = settingsMarkup;

  let entered = false;   // the title takes focus once per entry, never on a redraw
  let spying = false;    // the scroll listener is on while the page is open
  let jumpUntil = 0;     // a jump's own smooth scroll owns the marker until then
  let spyFrame = 0;

  /* Mark one section current in both navs, in the DOM only (no
     re-render): the rail's aria-current, the chips' aria-pressed, and
     the strip scrolled sideways so the pressed chip is in view. */
  function syncActive(id) {
    activeSection = id;
    VS.$$(".settings-nav-item[data-target]").forEach((b) => {
      if (b.dataset.target === id) b.setAttribute("aria-current", "location");
      else b.removeAttribute("aria-current");
    });
    const strip = VS.$(".settings-chips");
    if (!strip) return;
    VS.$$(".chip[data-target]", strip).forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.target === id)));
    const chip = VS.$(`.chip[data-target="${id}"]`, strip);
    if (chip && strip.scrollWidth > strip.clientWidth) {
      strip.scrollLeft = Math.max(0, chip.offsetLeft - (strip.clientWidth - chip.offsetWidth) / 2);
    }
  }

  /* The section being read: the last heading that has passed the line
     under the sticky chip strip (or the top, beside the rail). At the
     very bottom of the page the last section wins, because a short
     last section can never reach that line. */
  function spy() {
    spyFrame = 0;
    if (Date.now() < jumpUntil) return;
    const heads = SECTIONS.map(([id]) => document.getElementById(id)).filter(Boolean);
    if (!heads.length) return;
    const strip = VS.$(".settings-chips");
    const line = (strip && strip.offsetParent ? strip.getBoundingClientRect().bottom : 0) + 24;
    let id = heads[0].id;
    heads.forEach((h) => { if (h.getBoundingClientRect().top <= line) id = h.id; });
    const atEnd = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2;
    if (atEnd && window.scrollY > 0) id = heads[heads.length - 1].id;
    if (id !== activeSection) syncActive(id);
  }
  const onScroll = () => { if (!spyFrame) spyFrame = requestAnimationFrame(spy); };

  /* The Ask-here fields (provider/address/model/key) save on change:
     text fields quietly (no redraw — typing must never lose focus),
     while picking a provider refills its address and model, so that
     one redraws in place (focus returns to the select by its id). */
  /* Fill the model suggestions with the provider's live list,
     fetched with the saved key — every model the key can reach, so
     nobody has to know a name by heart. The preset suggestions stand
     until the fetch lands, and a fetch that finishes after the
     learner changed provider/key applies nothing.
     The saved model is never rewritten here: opening Settings only
     learns, it does not switch. When the saved name is not in the
     live list the hint under the field says so plainly — any actual
     switch happens on a real ask/test failure, announced there. */
  async function refreshAiModels() {
    const hint = document.querySelector("[data-ai-model-hint]");
    if (!VS.aiFetchModels || !VS.aiConfigured()) return;
    const cfg = VS.aiConfig();
    const r = await VS.aiFetchModels();
    const now = VS.aiConfig();
    if (now.base !== cfg.base || now.key !== cfg.key || now.provider !== cfg.provider) return;
    const shown = hint && hint.isConnected ? hint : document.querySelector("[data-ai-model-hint]");
    if (!r.ok || !r.models.length) {
      if (shown) {
        shown.hidden = false;
        shown.classList.remove("is-ok");
        shown.textContent = VS.t("Couldn't load the provider's model list — you can still type any model name.");
      }
      return;
    }
    const norm = VS._aiChat && VS._aiChat.normalizeModel
      ? [...new Set(r.models.map((m) => VS._aiChat.normalizeModel(m, now.provider, now.base)).filter(Boolean))]
      : [...r.models];
    const dl = document.getElementById("aiModelList");
    if (dl) {
      dl.textContent = "";
      norm.forEach((m) => {
        const o = document.createElement("option");
        o.value = m;
        dl.appendChild(o);
      });
    }
    if (shown) {
      const offered = !now.model || norm.includes(now.model);
      shown.hidden = false;
      shown.classList.toggle("is-ok", offered);
      shown.textContent = offered
        ? VS.msg("Loaded {count} models from the provider.", { count: norm.length })
        : VS.t("The saved model isn't in the provider's list — it may have been retired. Pick another, or keep it to try anyway.");
    }
  }

  let aiFieldsWired = false;
  function wireAiFields() {
    if (aiFieldsWired) return;
    aiFieldsWired = true;
    const clean = (v) => (VS._aiChat && VS._aiChat.cleanField ? VS._aiChat.cleanField(v) : String(v || "").trim());
    const rememberFromFields = () => {
      if (!VS.aiRememberPref) return;
      const st = VS.store.settings();
      const modelEl = document.getElementById("settings-ai-model");
      const baseEl = document.getElementById("settings-ai-base");
      VS.aiRememberPref(st.aiProvider, modelEl ? modelEl.value : st.aiModel, baseEl ? baseEl.value : st.aiBaseUrl);
    };
    /* Text fields also save as they are typed (debounced, no redraw —
       typing must never lose focus): a learner who pastes a key and
       taps away on a phone without a blur would otherwise ask with
       the previous value still saved. */
    document.addEventListener("input", (e) => {
      const f = e.target && e.target.closest ? e.target.closest("[data-ai-field]") : null;
      if (!f || f.dataset.aiField === "provider") return;
      clearTimeout(f._aiTimer);
      f._aiTimer = setTimeout(() => {
        if (!f.isConnected) return;
        const name = { baseUrl: "aiBaseUrl", model: "aiModel", key: "aiKey" }[f.dataset.aiField];
        if (name) VS.store.setSetting(name, clean(f.value));
        if (f.dataset.aiField !== "key") rememberFromFields();
      }, 600);
    });
    document.addEventListener("change", (e) => {
      const f = e.target && e.target.closest ? e.target.closest("[data-ai-field]") : null;
      if (!f) return;
      const kind = f.dataset.aiField;
      if (kind === "provider") {
        /* Remember what this provider had, then restore what the new
           one had last time (or its preset) — switching away and back
           must not throw away a hand-typed model or local address. */
        rememberFromFields();
        const preset = (VS.aiProviders || []).find((p) => p.id === f.value) || (VS.aiProviders || [])[0];
        const pref = VS.aiPrefFor ? VS.aiPrefFor(f.value) : { model: "", base: "" };
        VS.store.setSetting("aiProvider", f.value);
        if (preset) {
          VS.store.setSetting("aiBaseUrl", pref.base || preset.base);
          const model = pref.model || preset.models[0] || "";
          VS.store.setSetting("aiModel", VS._aiChat && VS._aiChat.normalizeModel
            ? VS._aiChat.normalizeModel(model, f.value, pref.base || preset.base) : model);
        }
        if (VS.app && VS.app.redrawSettings) VS.app.redrawSettings();
        return;
      }
      const name = { baseUrl: "aiBaseUrl", model: "aiModel", key: "aiKey" }[kind];
      if (name) VS.store.setSetting(name, clean(f.value));
      if (kind !== "key") rememberFromFields();
    });
  }

  VS.views.settings = {
    title: () => "Settings",

    start() { entered = false; activeSection = SECTIONS[0][0]; },

    render() {
      const sum = summaries(VS.store.settings());
      return html`<div class="page settings-page view-enter">
        <nav class="settings-rail" aria-label="Settings sections">
          ${SECTIONS.map(([target, label]) => html`<button class="settings-nav-item${target === "settings-reset" ? " is-reset" : ""}" type="button" data-action="settings-jump" data-target="${target}"${activeSection === target ? VS.raw(' aria-current="location"') : ""}><b>${VS.t(label)}</b><small>${VS.t(sum[target])}</small></button>`)}
        </nav>
        <div class="settings-main">${settingsMarkup()}</div>
      </div>`;
    },

    mount(root) {
      wireAiFields();
      refreshAiModels();
      if (!spying) { window.addEventListener("scroll", onScroll, { passive: true }); spying = true; }
      if (entered) return;
      entered = true;
      const title = VS.$("#settingsTitle", root);
      if (title) title.focus({ preventScroll: true });
    },

    leave() {
      window.removeEventListener("scroll", onScroll);
      if (spyFrame) cancelAnimationFrame(spyFrame);
      spying = false; spyFrame = 0;
    },

    actions: {
      /* One tiny request to the chosen provider, only on tap. The key
         and model are read live from the fields, so a test right after
         pasting needs no blur first. */
      async "ai-test"(el) {
        /* Save the text fields as typed (the provider select saves itself
           and would redraw the page, wiping this very status line). */
        document.querySelectorAll("[data-ai-field]").forEach((f) => {
          if (f.dataset.aiField !== "provider") f.dispatchEvent(new Event("change", { bubbles: true }));
        });
        const status = document.querySelector("[data-ai-test-status]");
        if (status) { status.hidden = false; status.classList.remove("is-ok"); status.textContent = VS.t("Checking…"); }
        if (el) el.disabled = true;
        const r = await VS.aiChatTest();
        if (el && el.isConnected) el.disabled = false;
        if (status && status.isConnected) {
          status.classList.toggle("is-ok", r.ok);
          if (r.ok) {
            let txt = VS.msg("Connected — {model} is ready.", { model: VS.aiConfig().model });
            if (r.switchedTo) {
              txt += " " + VS.msg("{from} was not found, so it switched to {to}.", { from: r.switchedFrom, to: r.switchedTo });
            }
            status.textContent = txt;
          } else if (r.code === "notconfigured" && r.detail) {
            status.textContent = r.detail;
          } else {
            status.textContent = VS.t(VS.aiErrorText(r.code)) + (r.detail ? " " + r.detail : "");
          }
        }
        if (r.ok) refreshAiModels();
      },
      "settings-jump"(el) {
        const id = el && el.dataset.target;
        const heading = id && document.getElementById(id);
        if (!heading) return;
        /* A jump redraws nothing: it marks the section, then scrolls to
           and focuses its heading. The scroll spy stands back while the
           smooth scroll runs, so the marker does not flicker past the
           sections in between. */
        const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        jumpUntil = Date.now() + (reduced ? 0 : 800);
        syncActive(id);
        heading.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "start" });
        heading.focus({ preventScroll: true });
      },
    },
  };
})();
