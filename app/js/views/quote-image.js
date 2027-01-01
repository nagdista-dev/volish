/* views/quote-image.js — the Quote image studio (#/quote): a sentence
   worth sharing, written by hand on VOLISH paper.
   ------------------------------------------------------------------
   A marketing surface with a learner's job inside it: anyone can put
   a line they found in a book, a song lyric, a famous saying — or
   their own words — on the sheet, mark it with the highlighter, set
   a smaller Arabic translation under it and their name or username
   in the corner, and download or share the PNG. VOLISH's mark, paper
   and date postmark ride along, so every shared sheet carries the
   app home with it. Nothing is uploaded: the draft is kept only
   on this device (the settings store, like the notes' autosave)
   and only the finished PNG leaves the device.

   The sheet itself is painted by the card studio's own painters
   (word-image-draw.js paintQuote over word-image-measure.js
   layoutQuote): same paper, same formats, same marker rules. The
   Arabic here is the writer's own text, typed for the image — no
   app-supplied gloss, dictionary field or stored word is involved
   (the card studio for words stays #/image; see DECISIONS 2026-12-19
   round 8). */
(function () {
  "use strict";
  const { html, icon } = VS;

  const REMEMBER_Q = { format: "square", theme: "paper", accent: "highlighter" };
  const THEME_NAME = { paper: "Daylight", night: "Lamplight" };
  const ACCENT_NAME = { highlighter: "Highlighter", ink: "Ink blue", off: "No highlight" };
  /* The draft lives in the app's own settings store on this device
     (VS.store, like the notes' autosave): a refresh or a closed tab
     brings the words back instead of losing the sheet mid-thought.
     Nothing is uploaded — the setting holds the typed text and the
     three choices and nothing else. */
  let s = null;
  let root = null;
  let token = 0;
  let timer = null;
  let busy = false;

  function loadDraft() {
    try {
      const d = (VS.store.settings && VS.store.settings().quoteDraft) || {};
      if (!d || typeof d !== "object") return {};
      const out = {};
      ["signature", "sentence", "source", "arabic"].forEach((k) => {
        if (typeof d[k] === "string") out[k] = d[k];
      });
      if (d.format && VS.wordImageLayout.FORMATS[d.format]) out.format = d.format;
      if (d.theme && VS.wordImageLayout.THEMES[d.theme]) out.theme = d.theme;
      if (["highlighter", "ink", "off"].includes(d.accent)) out.accent = d.accent;
      return out;
    } catch (e) {
      return {};
    }
  }

  function saveDraft() {
    if (!s || !VS.store.setSetting) return;
    try {
      VS.store.setSetting("quoteDraft", {
        signature: s.signature, sentence: s.sentence, source: s.source, arabic: s.arabic,
        format: s.format, theme: s.theme, accent: s.accent,
      });
    } catch (e) { /* storage unavailable: the draft just stays in memory */ }
  }

  function freshState() {
    const draft = loadDraft();
    return {
      signature: draft.signature || "", sentence: draft.sentence || "",
      source: draft.source || "", arabic: draft.arabic || "",
      format: draft.format || REMEMBER_Q.format,
      theme: draft.theme || REMEMBER_Q.theme,
      accent: draft.accent || REMEMBER_Q.accent,
    };
  }

  function currentData() {
    const L = VS.wordImageLayout;
    return {
      signature: L.clip(s.signature, 40),
      sentence: String(s.sentence || "").slice(0, 600),
      source: L.clip(s.source, 80),
      arabic: L.clip(s.arabic, 300),
      highlight: s.accent !== "off",
    };
  }

  function accentForPaint() {
    return s.accent === "ink" ? "ink" : "highlighter";
  }

  /* The faces the sheet needs, loaded for the writer's own glyphs:
     Caveat may meet letters the samples never had, and Aref Ruqaa
     must shape the actual translation. Loaded per repaint; the
     browser keeps the faces once fetched. */
  function ensureFonts(data) {
    const loads = [
      document.fonts.load("600 100px 'Caveat'", data.sentence.slice(0, 120) || "note"),
      document.fonts.load("500 100px 'Caveat'", data.signature || data.source || "a word for you"),
      document.fonts.load("700 100px 'Atkinson Hyperlegible Next'", "VOLISH"),
      document.fonts.load("400 100px 'Atkinson Hyperlegible Next'", "nagdista-dev.github.io/volish"),
    ];
    /* Playpen carries every Arabic glyph on the sheet — the
       translation, an Arabic-written sentence, an Arabic signature —
       so it loads for the combined sample, not only the
       translation field (Caveat has no Arabic; without this the
       fallback would set Arabic in a plain sans). */
    const arabicSample = [data.sentence, data.arabic, data.signature].filter(Boolean).join(" ").slice(0, 120);
    if (arabicSample) {
      loads.push(document.fonts.load("600 100px 'Playpen Sans Arabic'", arabicSample));
      loads.push(document.fonts.load("400 100px 'Playpen Sans Arabic'", arabicSample));
    }
    if (data.signature) {
      loads.push(document.fonts.load("600 100px 'IBM Plex Sans Arabic'", data.signature.slice(0, 40)));
    }
    return Promise.all(loads.map((p) => p.catch(() => null)));
  }

  function paintNow() {
    if (!root || !s) return;
    const canvas = root.querySelector(".studio-canvas");
    if (!canvas) return;
    VS.wordImageDraw.paintQuote(canvas, currentData(), s.format, s.theme, accentForPaint(), 1);
    canvas.setAttribute("aria-label", VS.t("Quote image preview"));
    const stage = root.querySelector(".studio-stage");
    if (stage) {
      stage.classList.add("is-ready");
      stage.setAttribute("aria-busy", "false");
    }
    syncSummary();
    syncActions();
  }

  async function repaint() {
    if (!s) return;
    const tk = ++token;
    await ensureFonts(currentData());
    if (tk !== token || !root) return;
    paintNow();
  }

  function scheduleRepaint() {
    clearTimeout(timer);
    timer = setTimeout(() => {
      saveDraft();
      repaint();
    }, 180);
  }

  function syncSummary() {
    if (!root || !s) return;
    const F = VS.wordImageLayout.FORMATS[s.format];
    const chip = root.querySelector("[data-quote-chip]");
    if (chip) chip.textContent = `${F.w} × ${F.h}`;
    const frame = root.querySelector("[data-studio-frame]");
    if (frame) {
      frame.style.setProperty("--studio-ratio", F.ratio);
      frame.style.setProperty("--studio-ar", String(F.w / F.h));
      frame.style.setProperty("--studio-w", String(F.w));
      frame.style.setProperty("--studio-h", String(F.h));
    }
    const summary = root.querySelector("[data-quote-summary]");
    if (summary) {
      summary.textContent = VS.msg("{format} · {theme} · {accent}", {
        format: VS.t(F.label),
        theme: VS.t(THEME_NAME[s.theme]),
        accent: VS.t(ACCENT_NAME[s.accent]),
      });
    }
    const exportChip = root.querySelector("[data-studio-export]");
    if (exportChip) {
      exportChip.textContent = VS.msg("2× export · {px} px", { px: F.w * 2 });
    }
  }

  function syncControls() {
    if (!root || !s) return;
    [["quote-format", s.format], ["quote-theme", s.theme], ["quote-accent", s.accent]].forEach(([action, value]) => {
      root.querySelectorAll(`[data-action="${action}"]`).forEach((b) => {
        b.setAttribute("aria-pressed", String(b.dataset.value === value));
      });
    });
    syncSummary();
  }

  function syncActions() {
    if (!root || !s) return;
    const has = !!String(s.sentence || "").trim();
    root.querySelectorAll('[data-action="quote-download"], [data-action="quote-share"]').forEach((b) => {
      b.disabled = busy || !has;
    });
    root.querySelectorAll("[data-quote-download-label]").forEach((el) => {
      el.textContent = VS.t(busy ? "Writing the image…" : "Download PNG");
    });
    root.querySelectorAll("[data-quote-share-label]").forEach((el) => {
      el.textContent = VS.t(busy ? "Preparing…" : "Share image");
    });
  }

  function choose(kind, value) {
    if (!s) return;
    if (s[kind] === value) return;
    s[kind] = value;
    REMEMBER_Q[kind] = value;
    saveDraft();
    syncControls();
    paintNow();
  }

  function filename() {
    const bits = ["volish", "quote"];
    if (s.format !== "square") bits.push(s.format);
    if (s.theme === "night") bits.push("night");
    if (s.accent === "ink") bits.push("ink");
    return bits.join("-") + ".png";
  }

  function save(blob, name) {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }

  /* Export sizes step down 2× → 1.5× → 1×: a story sheet at 2× is
     2160×3840, which some phone browsers refuse to encode; the
     sheet still leaves at the largest size the device allows. */
  async function makeBlob() {
    const data = currentData();
    await ensureFonts(data);
    for (const scale of [2, 1.5, 1]) {
      try {
        const canvas = document.createElement("canvas");
        VS.wordImageDraw.paintQuote(canvas, data, s.format, s.theme, accentForPaint(), scale);
        const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
        if (blob) return { blob, w: canvas.width, h: canvas.height };
      } catch (e) { /* try the next size down */ }
    }
    return null;
  }

  async function download() {
    if (busy || !s || !String(s.sentence || "").trim()) return;
    busy = true;
    syncActions();
    try {
      const out = await makeBlob();
      if (!out) throw new Error("encode");
      save(out.blob, filename());
      VS.toast(VS.msg("Saved — {w} × {h} PNG.", { w: out.w, h: out.h }));
    } catch (e) {
      VS.toast(VS.t("The file couldn't be made. Try again in a moment."));
    } finally {
      busy = false;
      syncActions();
    }
  }

  async function share() {
    if (busy || !s || !String(s.sentence || "").trim()) return;
    busy = true;
    syncActions();
    try {
      const out = await makeBlob();
      if (!out) throw new Error("encode");
      const file = new File([out.blob], filename(), { type: "image/png" });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        try {
          await navigator.share({ files: [file], title: "VOLISH" });
          return;
        }
        catch (e) { if (e && e.name === "AbortError") return; }
      }
      save(out.blob, filename());
      VS.toast(VS.t("Saved — share it from your device."));
    } catch (e) {
      VS.toast(VS.t("The file couldn't be made. Try again in a moment."));
    } finally {
      busy = false;
      syncActions();
    }
  }

  /* ── Markup ─────────────────────────────────────────────────────── */

  const shapeChoice = (v, title, sub) => html`
    <button class="studio-choice" type="button" data-action="quote-format" data-value="${v}"
      aria-pressed="${s.format === v}">
      <span class="studio-glyph studio-glyph-${v}" aria-hidden="true"><i></i></span>
      <span class="studio-choice-copy"><b>${VS.t(title)}</b><small>${VS.t(sub)}</small></span>
      <span class="studio-choice-check" aria-hidden="true">${icon("check", "icon-sm")}</span>
    </button>`;

  const lookChoice = (v, title, sub) => html`
    <button class="studio-choice" type="button" data-action="quote-theme" data-value="${v}"
      aria-pressed="${s.theme === v}">
      <span class="studio-glyph studio-paper-${v}" aria-hidden="true"><i></i></span>
      <span class="studio-choice-copy"><b>${VS.t(title)}</b><small>${VS.t(sub)}</small></span>
      <span class="studio-choice-check" aria-hidden="true">${icon("check", "icon-sm")}</span>
    </button>`;

  const focusChoice = (v, title, color) => html`
    <button class="studio-choice" type="button" data-action="quote-accent" data-value="${v}"
      aria-pressed="${s.accent === v}">
      <span class="studio-marker${v === "ink" ? " is-ink" : ""}${v === "off" ? " is-off" : ""}"${color ? html` style="--mark:${color}"` : ""} aria-hidden="true"></span>
      <span class="studio-choice-copy"><b>${VS.t(title)}</b></span>
      <span class="studio-choice-check" aria-hidden="true">${icon("check", "icon-sm")}</span>
    </button>`;

  const block = (title, hint, body) => html`
    <section class="studio-block">
      <div class="studio-block-head"><p class="studio-block-name">${VS.t(title)}</p>${hint ? html`<p>${VS.t(hint)}</p>` : ""}</div>
      ${body}
    </section>`;

  function quoteMarkup() {
    const F = VS.wordImageLayout.FORMATS[s.format];
    const has = !!String(s.sentence || "").trim();
    return html`
      <div class="page studio-page view-enter">
        <header class="page-head studio-head">
          <div class="studio-head-copy">
            <h1 class="studio-title" lang="en">Quote image</h1>
            <p class="studio-facts" lang="en" dir="ltr">
              <span>${VS.t("A sentence worth sharing, on VOLISH paper.")}</span>
            </p>
          </div>
          <div class="studio-head-actions">
            <a class="btn btn-quiet" href="#/library?added=all">${icon("arrow-left", "icon-sm")} ${VS.t("Your words")}</a>
          </div>
        </header>

        <div class="studio-grid">
          <section class="studio-stage" aria-label="Preview" aria-busy="true">
            <div class="studio-stage-head">
              <div class="studio-stage-copy">
                <p class="studio-stage-name">Preview</p>
                <p>Scaled for the screen. The file leaves at 2×.</p>
              </div>
              <span class="studio-chip" data-quote-chip>${F.w} × ${F.h}</span>
            </div>
            <div class="studio-frame" data-studio-frame
              style="--studio-ratio:${F.ratio};--studio-ar:${F.w / F.h};--studio-w:${F.w};--studio-h:${F.h}">
              <canvas class="studio-canvas" width="${F.w}" height="${F.h}" role="img"
                aria-label="${VS.t("Quote image preview")}"></canvas>
              <div class="studio-loading" data-studio-loading>
                <div class="studio-loading-inner">
                  <div class="studio-sheet" aria-hidden="true">
                    <span class="studio-sheet-line is-short"></span>
                    <span class="studio-sheet-word"></span>
                    <span class="studio-sheet-line"></span>
                    <span class="studio-sheet-line is-mid"></span>
                    <span class="studio-sheet-stamp"></span>
                  </div>
                  <p>Writing the note…</p>
                  <span>Setting the type and the stamp</span>
                </div>
              </div>
            </div>
            <div class="studio-stage-foot">
              <span class="studio-summary" data-quote-summary>${VS.msg("{format} · {theme} · {accent}", { format: VS.t(F.label), theme: VS.t(THEME_NAME[s.theme]), accent: VS.t(ACCENT_NAME[s.accent]) })}</span>
              <span class="studio-export" data-studio-export data-state="idle">${VS.msg("2× export · {px} px", { px: F.w * 2 })}</span>
            </div>
          </section>

          <aside class="studio-panel quote-panel" aria-label="Quote options">
            ${block("Words", "What the paper will say.", html`
              <label class="form-field"><span>${VS.t("Sentence")}</span>
                <textarea rows="3" data-quote-field="sentence" maxlength="600"
                  placeholder="${VS.t("Write a sentence worth sharing…")}"></textarea>
              </label>
              <label class="form-field"><span>${VS.t("Source")}</span>
                <input type="text" data-quote-field="source" maxlength="80" autocomplete="off"
                  placeholder="${VS.t("A book, a song, someone wise…")}">
              </label>
              <label class="form-field"><span>${VS.t("Arabic translation")}</span>
                <textarea rows="2" dir="auto" data-quote-field="arabic" maxlength="300"
                  placeholder="${VS.t("Arabic translation (optional)")}"></textarea>
              </label>
              <label class="form-field"><span>${VS.t("Signature")}</span>
                <input type="text" data-quote-field="signature" maxlength="40" autocomplete="off"
                  placeholder="${VS.t("Your name or username, in the corner.")}">
                <small>${VS.t("Your name or username, in the corner.")}</small>
              </label>`)}

            ${block("Shape", "Where it will live.", html`
              <div class="studio-choices" role="group" aria-label="Image shape">
                ${shapeChoice("square", "Square", "1:1 · feed")}
                ${shapeChoice("story", "Story", "9:16 · story")}
              </div>`)}

            ${block("Paper", "The sheet under the words.", html`
              <div class="studio-choices" role="group" aria-label="Paper">
                ${lookChoice("paper", "Daylight", "Ivory paper")}
                ${lookChoice("night", "Lamplight", "Dark paper")}
              </div>`)}

            ${block("Highlight", "The marker, if you want it.", html`
              <div class="studio-choices" role="group" aria-label="${VS.t("Highlight")}">
                ${focusChoice("highlighter", "Highlighter", "var(--studio-mark)")}
                ${focusChoice("ink", "Ink blue", "var(--studio-ink-blue)")}
                ${focusChoice("off", "None", "")}
              </div>`)}

            <div class="studio-actions">
              <button class="btn btn-primary btn-lg" type="button" data-action="quote-download"
                ${has ? "" : " disabled"}>
                ${icon("download", "icon-sm")} <span data-quote-download-label>${VS.t("Download PNG")}</span>
              </button>
              <button class="btn btn-tonal" type="button" data-action="quote-share"
                ${has ? "" : " disabled"}>
                ${icon("share", "icon-sm")} <span data-quote-share-label>${VS.t("Share image")}</span>
              </button>
            </div>

            <div class="studio-fine">
              <p>${icon("image", "icon-sm")}<span>${VS.t("Made for sharing, with VOLISH on the sheet.")}</span></p>
              <p>${icon("lock", "icon-sm")}<span>${VS.t("Nothing is uploaded — the image is made on your device.")}</span></p>
            </div>
          </aside>
        </div>

        <p class="sr-only" role="status" aria-live="polite"></p>

        <div class="studio-dock" aria-hidden="true">
          <div class="studio-dock-inner">
            <button class="btn btn-primary" type="button" data-action="quote-download" tabindex="-1"
              ${has ? "" : " disabled"}>
              ${icon("download", "icon-sm")} <span data-quote-download-label>${VS.t("Download PNG")}</span>
            </button>
            <button class="btn" type="button" data-action="quote-share" tabindex="-1" aria-label="${VS.t("Share image")}"
              ${has ? "" : " disabled"}>
              ${icon("share", "icon-sm")}
            </button>
          </div>
        </div>
      </div>`;
  }

  function onInput(event) {
    const field = event.target && event.target.getAttribute ? event.target.getAttribute("data-quote-field") : null;
    if (!field || !s) return;
    s[field] = event.target.value;
    syncActions();
    scheduleRepaint();
  }

  /* ── The screen ────────────────────────────────────────────────── */

  VS.views.quote = {
    title: () => "Quote image",
    contentTitle: () => VS.t("Quote image"),
    start() {
      if (!s) s = freshState();
      token++;
    },
    render() {
      if (!s) s = freshState();
      return quoteMarkup();
    },
    mount(el) {
      root = el;
      /* Field values are set here, not in the template: the draft is
         the writer's own typing (kept in page state), filled back
         into the controls as plain values. */
      el.querySelectorAll("[data-quote-field]").forEach((input) => {
        input.value = s[input.getAttribute("data-quote-field")] || "";
      });
      syncControls();
      syncActions();
      el.addEventListener("input", onInput);
      repaint();
    },
    leave() {
      token++;
      clearTimeout(timer);
      root = null;
    },
    actions: {
      "quote-format"(el) { choose("format", el.dataset.value); },
      "quote-theme"(el) { choose("theme", el.dataset.value); },
      "quote-accent"(el) { choose("accent", el.dataset.value); },
      "quote-download"() { download(); },
      "quote-share"() { share(); },
    },
  };
})();
