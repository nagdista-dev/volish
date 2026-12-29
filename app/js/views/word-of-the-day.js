/* views/word-of-the-day.js — Word of the day: its own page (moved off
   Home 2026-12-29, founder ruling: a page, not a box on Home).
   ------------------------------------------------------------------
   One fetched word a day (core/wotd.js): same word for everyone each UTC
   day, shown as a calm dictionary entry — word, sound, definition,
   example — with one primary door (Add to my words / Study now) and a
   tonal Keep in pocket beside it. Home keeps only a slim door row to
   this page (views/home.js wotdDoor). Fetch/cache/render logic and the
   wotd-* actions that used to live in home.js live here now; mount()
   fetches once when the day cache is stale, guarded by a token. */
(function () {
  "use strict";
  const { html, icon } = VS;

  let status = "idle"; // idle | loading | error (no card to show)
  let token = 0;
  let triedToday = "";

  const ipaOf = (ipa) => {
    const t = String(ipa || "").trim();
    return t ? (t.startsWith("/") ? t : "/" + t + "/") : "";
  };

  function loadToday() {
    if (!VS.wotd || !VS.wotd.enabled()) return;
    const today = VS.wotd.utcKey(new Date());
    if (triedToday === today || status === "loading") return;
    triedToday = today;
    status = "loading";
    const tk = ++token;
    VS.wotd.load().then((card) => {
      if (tk !== token) return;
      status = card ? "idle" : "error";
      if (VS.app.current() === "word-of-the-day") VS.app.render();
    }).catch(() => {
      if (tk !== token) return;
      status = "error";
      if (VS.app.current() === "word-of-the-day") VS.app.render();
    });
  }

  function sourceLine(card) {
    const entryOk = card.link && card.link.startsWith("https://en.wiktionary.org/");
    const tatoId = /^\d+$/.test(String(card.exampleId || "")) ? String(card.exampleId) : "";
    const parts = [];
    if (entryOk) parts.push(html`<a href="${card.link}" target="_blank" rel="noopener">Wiktionary entry</a>`);
    if (card.ipa) parts.push(html`Pronunciation from <a href="https://freedictionaryapi.com" target="_blank" rel="noopener">FreeDictionaryAPI.com</a>`);
    if (card.exampleSource === "dictionary") parts.push(html`Example from <a href="https://freedictionaryapi.com" target="_blank" rel="noopener">FreeDictionaryAPI.com</a>`);
    if (card.exampleSource === "tatoeba") parts.push(html`Example from ${tatoId ? html`<a href="https://tatoeba.org/en/sentences/show/${tatoId}" target="_blank" rel="noopener">Tatoeba</a>` : "Tatoeba"}${card.exampleOwner ? html` by ${card.exampleOwner}` : ""}${card.exampleLicense ? html` (${card.exampleLicense})` : ""}`);
    parts.push(html`<a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noopener">CC BY-SA 4.0</a>`);
    return html`<p class="wotd-src" lang="en" dir="ltr">From Wiktionary · ${parts.map((p, i) => html`${i ? " · " : ""}${p}`)}</p>`;
  }

  function entryMarkup(card) {
    const existing = VS.findWord(card.word);
    const ipaShown = card.ipa ? VS.ipaText({ ipa: ipaOf(card.ipa) }) : "";
    const kept = VS.store.wallet ? (VS.store.wallet() || []).find((e) => e.id === VS.wordKey(card.word)) : null;
    return html`
      <section class="wotd-entry" aria-labelledby="wotdWord">
        <div class="wotd-wordrow">
          <h1 id="wotdWord" class="wotd-word" lang="en" dir="ltr">${VS.cap(card.word)}</h1>
          ${VS.ui.speakButton(card.word, `Hear “${card.word}”`)}
        </div>
        ${card.pos || card.ipa ? html`<p class="wotd-meta" lang="en" dir="ltr">${card.pos ? VS.cap(card.pos) : ""}${card.pos && card.ipa ? " · " : ""}${card.ipa ? html`<span class="wotd-ipa">${ipaShown}</span>` : ""}</p>` : ""}
        <div class="wotd-rule" aria-hidden="true"></div>
        <div class="wotd-block">
          <p class="wotd-label">${VS.t("Definition")}</p>
          <p class="wotd-def" lang="en" dir="ltr">${card.definition}</p>
        </div>
        ${card.example ? html`<div class="wotd-block"><p class="wotd-label">${VS.t("Example")}</p><p class="wotd-ex" lang="en" dir="ltr">“${VS.ui.example(card)}”</p></div>` : ""}
        <div class="wotd-act">
          ${existing
            ? html`<a class="btn btn-lg btn-primary" href="#/word?id=${encodeURIComponent(existing.id)}" data-name="wotd-primary">${icon("cards-new", "icon-sm")} ${VS.t("Study now")}</a>`
            : html`<button class="btn btn-lg btn-primary" type="button" data-action="wotd-add" data-name="wotd-primary">${icon("plus", "icon-sm")} ${VS.t("Add to my words")}</button>`}
          ${kept
            ? html`<a class="btn btn-lg btn-tonal" href="#/pocket?folder=${encodeURIComponent(kept.folder || "general")}">${VS.t("In your pocket")}</a>`
            : html`<button class="btn btn-lg btn-tonal" type="button" data-action="wotd-keep">${icon("pocket", "icon-sm")} ${VS.t("Keep in pocket")}</button>`}
        </div>
        ${sourceLine(card)}
      </section>`;
  }

  VS.views["word-of-the-day"] = {
    title: () => "Word of the day",

    render() {
      const dateText = VS.fmtWeekday(new Date()) + " " + VS.fmtDate(new Date());
      const crumb = html`<div class="wotd-crumb"><a class="wotd-back" href="#/">${icon("arrow-left", "icon-sm")} ${VS.t("Back")}</a><span class="wotd-date">${dateText}</span></div>`;
      if (!VS.wotd || !VS.wotd.enabled()) {
        return html`
          <div class="page view-enter wotd-page">
            ${crumb}
            <section class="wotd-state">
              <h1>${VS.t("Word of the day")}</h1>
              <p>${VS.t("Word of the day is turned off. Turn it on in Settings, under Online helpers.")}</p>
              <p><a class="btn btn-tonal" href="#/settings">${VS.t("Settings")}</a></p>
            </section>
          </div>`;
      }
      const card = VS.wotd.cachedToday();
      if (!card) {
        return html`
          <div class="page view-enter wotd-page">
            ${crumb}
            ${status === "error" ? html`
              <section class="wotd-state" aria-labelledby="wotdWord">
                <h1 id="wotdWord">${VS.t("Word of the day")}</h1>
                <p aria-live="polite">${VS.t("Today's word needs a connection. Your words are safe — try again when you're back online.")}</p>
                <p><button class="btn btn-tonal" type="button" data-action="wotd-retry">${icon("refresh", "icon-sm")} ${VS.t("Retry")}</button></p>
              </section>`
            : html`
              <section class="wotd-state" aria-busy="true" aria-labelledby="wotdWord">
                <h1 id="wotdWord">${VS.t("Word of the day")}</h1>
                <p aria-live="polite">${VS.t("Loading today's word…")}</p>
              </section>`}
          </div>`;
      }
      return html`
        <div class="page view-enter wotd-page">
          ${crumb}
          ${entryMarkup(card)}
          <footer class="wotd-foot"><span>${VS.t("Word of the day")}</span><span>${VS.t("One word a day")}</span></footer>
        </div>`;
    },

    mount() { loadToday(); },

    leave() {
      if (status === "loading") { token++; status = "idle"; triedToday = ""; }
    },
  };

  VS.actions["wotd-add"] = () => {
    const card = VS.wotd && VS.wotd.cachedToday();
    if (!card || VS.findWord(card.word)) { VS.app.render(); return; }
    const fields = { word: card.word, definition: card.definition, source: "Word of the day" };
    if (card.pos) fields.type = VS.cap(card.pos);
    if (card.ipa) fields.ipa = ipaOf(card.ipa);
    if (card.example) fields.example = card.example;
    const result = VS.saveWords([fields]);
    if (result.added.length) {
      if (VS.sfx) VS.sfx.play("pop");
      VS.toast(VS.msg("“{word}” added to your words.", { word: card.word }));
    } else {
      VS.toast(VS.msg("“{word}” is already in your library.", { word: card.word }));
    }
    VS.app.render();
  };

  VS.actions["wotd-keep"] = () => {
    const card = VS.wotd && VS.wotd.cachedToday();
    if (!card) return;
    let folder = (VS.store.walletFolders() || []).find((f) => f.name.toLowerCase() === "word of the day");
    if (!folder) {
      const made = VS.store.walletFolderCreate("Word of the day");
      folder = made.ok ? made.folder : null;
    }
    const r = VS.store.walletAdd(card.word, card.example || card.definition, "Word of the day", "", "", folder ? folder.id : "");
    if (r.ok && r.entry && folder && r.entry.folder !== folder.id) VS.store.walletSetFolder(r.entry.id, folder.id);
    if (r.inLibrary) {
      VS.toast(VS.msg("“{word}” is already one of your words.", { word: card.word }));
      VS.app.render();
      return;
    }
    if (!r.ok) return;
    if (!r.existed && VS.sfx) VS.sfx.play("pop");
    if (VS.app && VS.app.bar) VS.app.bar();
    VS.app.render();
  };

  VS.actions["wotd-retry"] = () => {
    triedToday = "";
    status = "idle";
    VS.app.render();
    loadToday();
  };
})();
