/* core/ui-ar.js — Arabic app chrome (app/data/ui-ar.json, inlined by the
   build as window.VOLISH_AR_MESSAGES so file:// needs no fetch).
   English learning material and learner data never go through the
   catalogue. Runtime-gated: Arabic is produced only while the current
   language is "ar". The starting language comes from <html data-lang>,
   which the pre-paint script in page.html sets from the volish-lang
   mirror; VS.setLang (core/vs.js) flips it later via VOLISH_UI.setLang.
   The built page loads this file twice — inline in <head> (so the splash
   can use it before the bundle) and again in the startup bundle after
   vs.js — so a second load is a no-op rather than wiping the catalogue
   it already consumed. */
(function () {
  "use strict";
  if (window.VOLISH_UI) return;
  const messages = window.VOLISH_AR_MESSAGES || {};
  delete window.VOLISH_AR_MESSAGES;
  const own = (key) => Object.prototype.hasOwnProperty.call(messages, key);
  const normLang = (value) => {
    const lang = String(value || "").toLowerCase();
    return lang === "ar" || lang.indexOf("ar-") === 0 ? "ar" : "en";
  };
  const root = typeof document !== "undefined" ? document.documentElement : null;
  let current = normLang(root ? root.dataset.lang || root.lang : "en");
  let cache = new WeakMap();
  const entities = { amp: "&", quot: '"', apos: "'", rsquo: "’", lsquo: "‘", hellip: "…" };
  const key = (text) => text.replace(/&(amp|quot|apos|rsquo|lsquo|hellip);|&#39;/g,
    (entity, name) => name ? entities[name] : "'").trim().replace(/\s+/g, " ");
  // Identity in English (and for non-strings / catalogue misses), so gated
  // callers can pass source strings through unconditionally.
  const t = (source) => {
    if (current !== "ar" || typeof source !== "string") return source;
    const k = key(source);
    return own(k) ? messages[k] : source;
  };
  /* Native language names (the onboarding/Settings language pickers):
     a language's name in its own script, in BOTH UI languages — unlike
     t(), this is never gated on the current language, and it is for
     those names only (keys "native-language:…"), never for UI copy. */
  const native = (source) => {
    if (typeof source !== "string") return source;
    const k = key(source);
    if (k.indexOf("native-language:") !== 0) return source;
    return own(k) ? messages[k] : source;
  };
  const escape = (s) => s.replace(/[&<>"]/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[ch]);
  const attributes = /(\s)(aria-label|placeholder|title)="([^"\uE000]*)"/g;
  const tags = /<!--[\s\S]*?-->|<(?=[!/a-zA-Z])(?:[^>"']|"[^"]*"|'[^']*')*>/g;
  const text = (segment) => segment.split(/(\uE000)/g).map(part => {
    if (!part.trim() || part === "\uE000") return part;
    const localized = t(part);
    if (localized === part) return part;
    return part.match(/^\s*/)[0] + escape(localized) + part.match(/\s*$/)[0];
  }).join("");
  // Localize author-written HTML quasis only. Dynamic values are interpolated
  // and escaped later; even a learner's note equal to "Home" remains "Home".
  function markup(strings) {
    if (current !== "ar") return strings;
    if (cache.has(strings)) return cache.get(strings);
    const source = strings.join("\uE000");
    let last = 0;
    let out = "";
    for (const match of source.matchAll(tags)) {
      const tag = match[0];
      out += text(source.slice(last, match.index));
      out += tag.startsWith("<!--") ? tag : tag.replace(attributes,
        (_, gap, attr, value) => gap + attr + '="' + (t(value) === value ? value : escape(t(value))) + '"');
      last = match.index + tag.length;
    }
    out += text(source.slice(last));
    const localized = out.split("\uE000");
    cache.set(strings, localized);
    return localized;
  }
  // Treat learner-authored and lesson titles as content, even when they
  // happen to be equal to a dictionary key such as "Home" or "Settings".
  function pageTitle(view, params) {
    const content = view.contentTitle ? view.contentTitle(params) : "";
    if (content) return content + " · VOLISH";
    const title = view.title ? view.title(params) : "";
    return title && title !== "VOLISH" ? t(title) + " · VOLISH" : t("VOLISH — vocabulary with spaced recall");
  }
  function setLang(lang) {
    const next = normLang(lang);
    if (next !== current) { current = next; cache = new WeakMap(); }
    return current;
  }
  window.VOLISH_UI = Object.freeze({
    t, native, markup, pageTitle, setLang,
    lang: () => current,
    isAr: () => current === "ar",
  });
})();
