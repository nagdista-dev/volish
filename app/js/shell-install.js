/* shell-install.js — the installable app: service-worker registration,
   the new-version bar, and the permanent install bar. Extracted from
   app.js in the 2026-12-09 reorganization; app.js keeps routing and calls
   VS.installNudgeSync() after each render. The current route is read
   via VS.app.current(). */
(function () {
  "use strict";
  const { html, icon } = VS;

  /* ── Installable app (PWA) ─────────────────────────────────────
     The service worker only runs over http(s) — opened as a file the
     app still works, just without install and offline caching. */
  let installPrompt = null;
  let installedNow = false;
  const isStandalone = () => matchMedia("(display-mode: standalone)").matches || navigator.standalone;
  const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent) ||
    (navigator.maxTouchPoints > 1 && /Macintosh/.test(navigator.userAgent));   // iPadOS reports a Mac
  if ("serviceWorker" in navigator && /^https?:$/.test(location.protocol)) {
    window.addEventListener("load", () => navigator.serviceWorker.register("sw.js")
      .then((reg) => reg.update().catch(() => {}))
      .catch(() => {}));
    // A long-lived tab checks again when it comes back, so a deploy is
    // offered without waiting for the next cold load.
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState !== "visible") return;
      navigator.serviceWorker.getRegistration().then((reg) => reg && reg.update().catch(() => {})).catch(() => {});
    });
    // A new version was published: the new service worker takes over, and we
    // offer a reload instead of switching code under the learner's feet.
    const hadController = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.addEventListener("controllerchange", () => {
      if (!hadController) return;                 // first install, nothing to announce
      /* The studio is a task with a file at the end. A reload offer
         over the export buttons can only lose the sheet the learner
         is working on; the new version can wait for the next screen. */
      if (VS.app && VS.app.current && (VS.app.current() === "image" || VS.app.current() === "quote")) return;
      if (document.querySelector(".update-bar:not(.storage-bar)")) return;
      const bar = document.createElement("div");
      bar.className = "update-bar";
      bar.setAttribute("role", "status");
      bar.innerHTML = String(html`<span>A new version is ready.</span>
        <button class="btn btn-primary" type="button" data-action="reload">Update now</button>`);
      document.body.appendChild(bar);
    });
  }
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    installPrompt = e;
    syncInstallNudge();               // the bar gains its Install button live
  });
  window.addEventListener("appinstalled", () => {
    installPrompt = null;
    installedNow = true;
    removeNudge();
    VS.toast("VOLISH is installed.");
  });

  /* ── The permanent install bar ─────────────────────────────────
     Founder ruling 2026-12-16: on a phone or tablet the invitation
     never goes away. Whoever opens VOLISH in a browser — not
     installed, not standalone — sees the bar on every screen, every
     visit, with no close button; installing the app is the only way
     it leaves. Large fine-pointer screens (≥1024px, the labelled
     rail band) are the one exemption: there the browser's own
     install affordance lives. The bar is a non-modal region, never
     a dialog: the page stays operable (no focus trap, and Settings
     stays reachable on browsers with no install prompt, where the
     manual instructions are the way in). It yields only where it
     would cover the screen's one primary bar — an activity in
     progress, the card studio, the AI review bar, a focused field
     (the keyboard owns the foot then) and the guided AI steps past
     the first. Its height is reserved at the page foot in
     overlays.css, so it never covers a primary action. */
  const smallScreen = () => !matchMedia("(min-width: 1024px) and (pointer: fine)").matches;

  function nudgeWanted() {
    const route = VS.app.current ? VS.app.current() : null;
    // The guided AI add is a task in progress: the bar would fight
    // the wizard's own pinned actions between steps.
    const flow = document.querySelector("#aiFlow");
    const aiBusy = !!flow && Number(flow.dataset.aiStep) > 1;
    return !isStandalone() && !installedNow && smallScreen()
      && route && route !== "start" && route !== "image" && route !== "quote" && !aiBusy
      && document.body.dataset.mode !== "activity";
  }

  function removeNudge() {
    const el = VS.$("#installNudge");
    if (el) el.remove();
  }

  function nudgeMarkup() {
    const native = !!installPrompt && !isIOS;
    const title = isIOS ? "Add it to your Home Screen" : native ? "Keep it on your home screen" : "Keep it one tap away";
    const text = native
      ? "Your words open full screen and still work offline. Free, no account."
      : isIOS
        ? "Tap Share, then Add to Home Screen. It opens full screen and still works offline."
        : "Use your browser menu → Install app / Add to Home screen. It opens full screen and still works offline.";
    return html`
      <span class="install-nudge-ico" aria-hidden="true">${VS.brandMark}</span>
      <div class="install-nudge-copy">
        <p class="install-nudge-title" id="installNudgeTitle">${VS.t(title)}</p>
        <p class="install-nudge-text" id="installNudgeText">${VS.t(text)}</p>
      </div>
      ${native && html`<button class="btn btn-primary" type="button" data-action="install-now">${VS.t("Install app")}</button>`}`;
  }

  // The bar's content keys on the prompt state and the interface
  // language: either changing rebuilds it in place (a dismissed
  // install prompt drops the button back to the manual instructions;
  // a language switch re-labels it); a plain re-render leaves it be.
  let barKey = "";

  // The page foot reserves the bar's own height (overlays.css,
  // --install-clear): the bar's height varies with width, language
  // and text size, so it is measured where it stands — plus the
  // --s-2 gap under it — instead of guessed in the token. The token
  // stays the first-paint fallback.
  function measureBar() {
    const el = VS.$("#installNudge");
    if (el && el.offsetHeight) document.documentElement.style.setProperty("--install-clear", (el.offsetHeight + 8) + "px");
  }

  function showNudge() {
    const native = !!installPrompt && !isIOS;
    const key = (native ? "native" : "manual") + "|" + (VS.isAr() ? "ar" : "en");
    let el = VS.$("#installNudge");
    if (el) {
      if (barKey !== key) { el.innerHTML = String(nudgeMarkup()); barKey = key; }
      measureBar();
      return;
    }
    el = document.createElement("div");
    el.id = "installNudge";
    el.className = "install-nudge";
    el.setAttribute("role", "region");
    el.setAttribute("aria-labelledby", "installNudgeTitle");
    el.setAttribute("aria-describedby", "installNudgeText");
    el.innerHTML = String(nudgeMarkup());
    barKey = key;
    document.body.appendChild(el);
    measureBar();
  }

  function syncInstallNudge() {
    // Called after every render: the bar follows the learner across
    // screens — up where it is wanted, gone where it is not (an
    // activity, the studio), back when the task ends.
    if (!nudgeWanted()) { removeNudge(); return; }
    showNudge();
  }

  window.addEventListener("resize", () => {
    clearTimeout(syncInstallNudge.timer);
    syncInstallNudge.timer = setTimeout(syncInstallNudge, 250);
  });
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") syncInstallNudge();
  });
  // A late font swap can rewrap the bar taller or shorter: remeasure once.
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(measureBar).catch(() => {});

  function installMarkup() {
    if (isStandalone()) return html`<p class="hint">${icon("check", "icon-sm")} Installed — you're using the app.</p>`;
    if (installPrompt) return html`<button class="btn btn-primary" type="button" data-action="install">Install VOLISH</button>
      <p class="hint">Opens like an app from your home screen and works offline.</p>`;
    if (isIOS) return html`<p class="hint">${VS.raw(VS.msg("On iPhone/iPad: tap {share}, then {add}.", {
      share: "<b>" + VS.escape(VS.t("Share")) + "</b>", add: "<b>" + VS.escape(VS.t("Add to Home Screen")) + "</b>" }))}</p>`;
    if (location.protocol === "file:") return html`<p class="hint">Open the online version (GitHub Pages) to install it as an app.</p>`;
    return html`<p class="hint">${VS.raw(VS.msg("Use your browser menu → {install} / {add}.", {
      install: "<b>" + VS.escape(VS.t("Install app")) + "</b>", add: "<b>" + VS.escape(VS.t("Add to Home screen")) + "</b>" }))}</p>`;
  }

  VS.installMarkup = installMarkup;
  VS.installNudgeSync = syncInstallNudge;
  VS.actions = VS.actions || {};
  Object.assign(VS.actions, {
    install() {
      if (!installPrompt) return;
      installPrompt.prompt();
      installPrompt.userChoice.then((choice) => {
        installPrompt = null;
        if (choice && choice.outcome === "accepted") installedNow = true;
        syncInstallNudge();       // accepted: the bar leaves; dismissed: it stays
        if (VS.app.current() === "settings") VS.app.redrawSettings();
      }).catch(() => {
        installPrompt = null;
        syncInstallNudge();
        if (VS.app.current() === "settings") VS.app.redrawSettings();
      });
    },
    "install-now"(el) {
      if (!installPrompt) return;               // the bar stays; nothing to prompt with
      const prompt = installPrompt;
      el.disabled = true;
      prompt.prompt();
      prompt.userChoice.then((choice) => {
        installPrompt = null;
        if (choice && choice.outcome === "accepted") installedNow = true;
        syncInstallNudge();       // dismissed: the bar rebuilds with the manual text
      }).catch(() => {
        installPrompt = null;
        syncInstallNudge();
      });
    },
  });
})();
