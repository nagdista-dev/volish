/* views/notes.js — paper notes: the shelf (#/notes) and the sheet (#/notes/<id>).
   ------------------------------------------------------------------
   The learner's own notebook, kept on this device (core/store-notes.js
   + core/note-format.js). A note is a title and a body written on a
   ruled sheet; it saves itself as they type, so there is no Save
   button to forget — the saved line inside the sheet margin is the
   only status. Anything goes in a note (a grammar rule, a plan, a
   sentence to keep), in English or in the learner's own Arabic, shown
   exactly as written; the app's own chrome stays English (D-019).

   The editor is deliberately small and dependency-free: a
   contenteditable sheet, execCommand for the essentials (bold,
   italic, underline, headings, lists, quote, divider), a hand-rolled
   highlighter (a real <mark>, unwrapped on the second tap), and the
   toolbar roving pattern from modern-web-guidance (one tab stop,
   arrows move, toggles carry aria-pressed). Every keystroke path
   ends in VS.noteSanitize, so stored bodies stay inside the subset
   core/note-format.js allows — editor, restored backup and AI
   paste-back alike.

   AI help follows the house pattern (core/ai-prompt.js): the prompt
   is built fresh from the learner's level and spoken dialect, copied
   or opened in ChatGPT/Claude by their own tap, and the answer is
   pasted back and set into note HTML only when they press the apply
   button. Nothing is sent anywhere automatically.

   Print and PDF grow from one hidden sheet (.note-print-doc, always
   light like every printed page): Print shows it alone; PDF draws a
   full-size copy off-screen with the vendored html2pdf maker (the
   views/print.js technique) and stamps the maker's credit as real
   PDF text. Download gives a .md file with the same structure. */
(function () {
  "use strict";
  const { html, icon } = VS;

  /* ── Shared bits ─────────────────────────────────────────────── */

  const editedText = (d) => VS.msg("Edited {date}", { date: VS.ui.dateText(VS.dateKey(new Date(d.updated))) });
  /* Untitled notes shelve by their first heading or first words, so
     several of them stay tellable apart; the stored title stays empty. */
  const shownTitle = (d) => {
    if (!d) return "Untitled note";
    if (d.title) return d.title;
    const head = String(d.body || "").match(/<h[23][^>]*>([\s\S]*?)<\/h[23]>/i);
    if (head) {
      const t = VS.notePlainText(head[1]);
      if (t) return t.length > 60 ? t.slice(0, 59).trimEnd() + "…" : t;
    }
    const words = VS.notePlainText(d.body).split(/\s+/).filter(Boolean).slice(0, 6).join(" ");
    return words ? words + "…" : "Untitled note";
  };
  const slugOf = (title) => {
    const s = String(title || "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-+|-+$/g, "").slice(0, 60);
    return s || "note";
  };
  const downloadText = (name, text, type) => {
    const blob = new Blob(["\ufeff" + text], { type: (type || "text/plain") + ";charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  /* Arabic words in an inline box with a fixed gap, so html2canvas
     keeps the spaces between them (the views/print.js fix). */
  function boxArabicWords(root) {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    const nodes = [];
    while (walker.nextNode()) {
      const n = walker.currentNode;
      if (n.nodeValue && /\p{Script=Arabic}/u.test(n.nodeValue) && n.nodeValue.trim()) nodes.push(n);
    }
    nodes.forEach((node) => {
      const frag = document.createDocumentFragment();
      node.nodeValue.trim().split(/\s+/).forEach((word) => {
        const box = document.createElement("span");
        box.className = "ar-word";
        box.textContent = word;
        frag.appendChild(box);
      });
      node.replaceWith(frag);
    });
  }

  /* ── The shelf: every note, newest edit first ────────────────── */

  const listSt = { q: "" };
  const rowHay = new Map();   // note id → lowercase title+body search text

  function parseListQ(query) {
    try {
      return (new URLSearchParams(String(query || "").replace(/^\?/, "")).get("q") || "").slice(0, 120);
    } catch (e) { return ""; }
  }

  function sortedDocs() {
    return VS.store.noteDocs().slice().sort((a, b) => b.updated - a.updated);
  }

  function filterRows(root) {
    const q = listSt.q.trim().toLowerCase();
    let shown = 0;
    (root || document).querySelectorAll("[data-note-row]").forEach((row) => {
      const hit = !q || (rowHay.get(row.dataset.noteRow) || "").includes(q);
      row.hidden = !hit;
      if (hit) shown++;
    });
    const none = root && root.querySelector(".note-none");
    if (none) none.hidden = !(q && shown === 0);
    const live = root && root.querySelector("#noteSearchStatus");
    if (live) {
      live.textContent = !q ? "" : shown === 0 ? VS.t("No notes match")
        : VS.msg(shown === 1 ? "{count} matches" : "{count} match", { count: VS.uiCount(shown, "note") });
    }
    const clear = root && root.querySelector(".note-search-clear");
    if (clear) clear.hidden = !q;
    return shown;
  }

  VS.views.notes = {
    title: () => "Notes",

    start(p) {
      listSt.q = parseListQ(p.query);
    },

    render() {
      const docs = sortedDocs();
      rowHay.clear();
      docs.forEach((d) => rowHay.set(d.id, (d.title + " " + VS.notePlainText(d.body)).toLowerCase()));
      const total = docs.length;
      return html`
        <div class="page view-enter">
          <header class="page-head notes-head">
            <div class="page-head-copy">
              <h1>Notes</h1>
              ${total ? html`<p class="page-desc"><b>${VS.uiCount(total, "paper note")}</b> · saved on this device.</p>` : ""}
            </div>
            ${total ? html`<div class="page-head-actions">
              <button class="btn btn-primary" type="button" data-action="note-new">${icon("plus", "icon-sm")}<span>New note</span></button>
            </div>` : ""}
          </header>

          ${total > 1 ? html`
            <label class="field note-search">${icon("search", "icon-sm")}<span class="sr-only">Search your notes</span>
              <input type="search" id="noteSearch" maxlength="120" value="${listSt.q}" placeholder="Search your notes" autocomplete="off" spellcheck="false"/>
              <button class="icon-btn note-search-clear" type="button" data-action="note-search-clear" aria-label="Clear search" title="Clear search" hidden>${icon("x", "icon-sm")}</button>
            </label>
            <p class="sr-only" id="noteSearchStatus" role="status"></p>` : ""}

          ${total ? html`
            <p class="note-none" hidden>No notes match. <button class="link-btn" type="button" data-action="note-search-clear">Clear search</button></p>
            <ul class="note-list" aria-label="Your notes">
              ${docs.map((d) => html`
                <li class="note-row-item" data-note-row="${d.id}">
                  <a class="note-row" href="#/notes/${d.id}">
                    <span class="note-row-title" dir="auto">${shownTitle(d)}</span>
                    ${VS.noteExcerpt(d.body) ? html`<span class="note-row-excerpt" dir="auto">${VS.noteExcerpt(d.body)}</span>` : ""}
                    <span class="note-row-meta">${editedText(d)}</span>
                  </a>
                </li>`)}
            </ul>` : html`
            <div class="empty">
              <h2>No notes yet</h2>
              <p>Write anything here — a grammar rule, a plan, a sentence you want to keep. It stays on this device.</p>
              <div class="row empty-actions">
                <button class="btn btn-primary" type="button" data-action="note-new">${icon("plus", "icon-sm")}<span>New note</span></button>
              </div>
            </div>`}
        </div>`;
    },

    mount(root) {
      const input = root.querySelector("#noteSearch");
      if (input) {
        input.addEventListener("input", () => {
          listSt.q = input.value;
          filterRows(root);
        });
        filterRows(root);
      }
    },

    actions: {
      /* The dispatcher passes (el, event) — never a root element. */
      "note-search-clear"() {
        listSt.q = "";
        const input = document.querySelector("#noteSearch");
        if (input) { input.value = ""; input.focus(); }
        filterRows(document);
      },
    },
  };

  /* ── The sheet: one note, writing and formatting ─────────────── */

  const ed = {
    id: "",
    fresh: false,          // opened straight from New: focus the title
    creating: false,       // #/notes/new is minting its document
    timer: null,
    saving: false,
    root: null,
    savedRange: null,
    handlers: null,
    lastFocusInBody: false,
  };

  const bodyEl = () => (ed.root && ed.root.querySelector("#noteBody")) || null;
  const titleEl = () => (ed.root && ed.root.querySelector("#noteTitle")) || null;

  const wordCount = (text) => (String(text || "").trim().match(/\S+/g) || []).length;

  function setStatus(text) {
    if (!ed.root) return;
    const el = ed.root.querySelector("#noteSaved");
    if (el && el.textContent !== text) el.textContent = text;
    /* Mirrored at the sheet foot, where the eyes already are while
       writing — a failure must not live only in the far corner. */
    const foot = ed.root.querySelector("#noteSaveState");
    if (foot) foot.textContent = text === "Saved on this device" ? "" : "· " + text;
  }

  function autosizeTitle() {
    const t = titleEl();
    if (!t) return;
    t.style.height = "auto";
    t.style.height = t.scrollHeight + "px";
  }

  /* The visible line flips every keystroke (a live region would read
     "Saving… Saved" at every pause); only the settled state is spoken. */
  function announceSaved(text) {
    const el = ed.root && ed.root.querySelector("#noteSavedLive");
    if (el) el.textContent = text;
  }

  /* Direction is per-block and live-only (storage stays
     attribute-free): Arabic paragraphs read right-to-left. */
  function applyDirs(scope) {
    if (!scope) return;
    Array.from(scope.childNodes).forEach((node) => {
      if (node.nodeType !== 1) return;
      if (!node.hasAttribute("dir")) node.setAttribute("dir", "auto");
      if (node.tagName === "UL" || node.tagName === "OL") {
        Array.from(node.querySelectorAll(":scope > li")).forEach((li) => {
          if (!li.hasAttribute("dir")) li.setAttribute("dir", "auto");
        });
      }
    });
  }

  function syncMeta() {
    const body = bodyEl();
    if (!body) return;
    const words = wordCount(body.innerText || "");
    const wc = ed.root.querySelector("#noteWords");
    if (wc) wc.textContent = VS.uiCount(words, "word");
    body.classList.toggle("is-empty", !body.textContent.trim());
    applyDirs(body);
    const len = (body.innerText || "").length;
    const chars = ed.root.querySelector("#noteChars");
    if (chars) {
      chars.hidden = len < 96000;
      if (!chars.hidden) chars.textContent = "· Nearly full — keep under about 120,000 characters";
    }
  }

  function rememberRange() {
    const sel = window.getSelection();
    const body = bodyEl();
    if (!sel || !sel.rangeCount || !body) return;
    const range = sel.getRangeAt(0);
    if (body.contains(range.commonAncestorContainer)) {
      ed.savedRange = range.cloneRange();
      ed.lastFocusInBody = true;
    }
  }

  function restoreRange() {
    const body = bodyEl();
    const sel = window.getSelection();
    if (!body || !sel) return;
    const inside = sel.rangeCount && body.contains(sel.anchorNode);
    if (!inside && ed.savedRange) {
      sel.removeAllRanges();
      sel.addRange(ed.savedRange);
    }
  }

  function exec(cmd, value) {
    try { return document.execCommand(cmd, false, value || null); } catch (e) { return false; }
  }

  /* The printed/PDF sheet always shows the sheet as it now stands. */
  function syncPrintSheet() {
    const body = bodyEl();
    const sheet = ed.root && ed.root.querySelector(".note-print-body");
    const head = ed.root && ed.root.querySelector(".note-print-title");
    const meta = ed.root && ed.root.querySelector(".note-print-meta");
    if (!body || !sheet) return;
    const doc = VS.store.noteDoc(ed.id);
    const title = (titleEl() && titleEl().value.trim()) || (doc && doc.title) || "Untitled note";
    sheet.innerHTML = VS.noteSanitize(body.innerHTML) || "<p></p>";
    /* A body that opens with the title as its heading prints it
       twice; the sheet head already carries it, so drop the echo. */
    const first = sheet.firstElementChild;
    if (first && (first.tagName === "H2" || first.tagName === "H3") &&
        first.textContent.trim().toLowerCase() === title.trim().toLowerCase()) {
      first.remove();
    }
    applyDirs(sheet);
    if (head) head.textContent = title;
    /* The printed line carries the note's own edited day, not the
       day it happened to be printed. */
    if (meta) meta.textContent = VS.msg("Edited {date} · VOLISH paper note", { date: VS.ui.dateText(VS.dateKey(new Date((doc && doc.updated) || Date.now()))) });
  }

  async function flushSave(announce) {
    if (!ed.id || ed.creating) return true;
    if (ed.timer) { clearTimeout(ed.timer); ed.timer = null; }
    /* A flush is already in flight and the learner kept typing: queue
       one more pass with the newest words instead of dropping them —
       the loop below drains until a pass starts with nothing typed
       since. Without this, exiting inside a slow flush could lose
       the last keystrokes the status line called saved. */
    if (ed.saving) { ed.again = true; return ed.savingPromise || true; }
    ed.saving = true;
    /* Capture the elements once, at entry: leave() nulls ed.root
       synchronously, and a drain pass must still read the (now
       detached) sheet the learner was typing in — re-querying
       through the null root would silently drop the last words. */
    const body = bodyEl();
    const title = titleEl();
    /* The id is captured with the elements: start() for the next
       note overwrites ed.id, and the drain must never save this
       note's words into that one. */
    const id = ed.id;
    ed.savingPromise = (async () => {
      let ok = true;
      do {
        ed.again = false;
        if (!body || !title) break;
        if (announce) setStatus("Saving…");
        const result = await VS.store.noteDocSave(id, { title: title.value, body: body.innerHTML });
        ok = result.ok;
        syncPrintSheet();
        if (!ok) break;
      } while (ed.again);
      ed.saving = false;
      ed.savingPromise = null;
      if (ok) {
        ed.failed = false;
        setStatus("Saved on this device");
        announceSaved("Saved on this device");
        const live = bodyEl();
        if (live && live.innerHTML.length >= 118000 && !ed.capWarned) {
          ed.capWarned = true;
          VS.toast("This note reached its size limit. The last part may not have saved — splitting it across two notes keeps everything.");
        }
      } else {
        const wasFailed = ed.failed;
        ed.failed = true;
        setStatus("Not saved — tap the page to try again");
        announceSaved("Not saved. Tap the page to try again.");
        /* Once per failure episode, whichever path (debounced or
           explicit) discovered it — silence loses the note. */
        if (!wasFailed) VS.toast("Couldn't save this note on this device. Tap the page to try again.");
      }
      return ok;
    })();
    return ed.savingPromise;
  }

  function scheduleSave() {
    setStatus("Saving…");
    if (ed.timer) clearTimeout(ed.timer);
    ed.timer = setTimeout(() => flushSave(false), 600);
  }

  /* An untouched fresh sheet is not a note: leave() prunes it. The
     emptiness verdict is captured from the live DOM at leave time
     (the last words the learner actually had), then re-checked
     against the store after the flush lands — never from a stale
     snapshot taken while a save was in flight. */
  function pruneIfEmpty(wasEmpty, id) {
    if (!wasEmpty) return;
    const doc = VS.store.noteDoc(id);
    if (!doc) return;
    if (!doc.title.trim() && VS.noteIsEmpty(doc.body)) {
      if (VS.db && VS.db.kvDel) VS.db.kvDel("noteAiPaste:" + doc.id);
      VS.store.noteDocRemove(id);
    }
  }

  /* ── Formatting ──────────────────────────────────────────────── */

  function markAncestor(range) {
    let node = range.commonAncestorContainer;
    const body = bodyEl();
    while (node && node !== body) {
      if (node.nodeType === 1 && node.tagName === "MARK") return node;
      node = node.parentNode;
    }
    return null;
  }

  function toggleMark() {
    const sel = window.getSelection();
    const body = bodyEl();
    if (!sel || !sel.rangeCount || !body) return;
    let range = sel.getRangeAt(0);
    if (range.collapsed) {
      /* No selection: take the word under the caret, the way a
         highlighter pen would. Where Selection.modify is absent
         (Safari/WebKit) that silently fails — say so instead. */
      try { sel.modify("extend", "backward", "word"); sel.modify("extend", "forward", "word"); } catch (e) { /* per-browser */ }
      if (!sel.rangeCount) return false;
      range = sel.getRangeAt(0);
      if (range.collapsed) {
        VS.toast("Select some words first, then tap Mark.");
        return false;
      }
    }
    const existing = markAncestor(range);
    if (existing && existing.contains(range.startContainer) && existing.contains(range.endContainer)) {
      const parent = existing.parentNode;
      while (existing.firstChild) parent.insertBefore(existing.firstChild, existing);
      parent.removeChild(existing);
      parent.normalize();
    } else {
      const mark = document.createElement("mark");
      mark.appendChild(range.extractContents());
      range.insertNode(mark);
      /* Keep the words selected: the toggle stays live (pressed state
         reads true) and a second tap unmarks them. */
      const again = document.createRange();
      again.selectNodeContents(mark);
      sel.removeAllRanges();
      sel.addRange(again);
    }
    return true;
  }

  /* Clear formatting inside the selection: unwrap every inline tag
     the subset knows, keep the words and the breaks. */
  function clearFormatting() {
    const sel = window.getSelection();
    const body = bodyEl();
    if (!sel || !sel.rangeCount || !body) return;
    const range = sel.getRangeAt(0);
    if (range.collapsed) return;
    const frag = range.extractContents();
    const unwrap = (node) => {
      Array.from(node.childNodes).forEach((child) => {
        if (child.nodeType !== 1) return;
        unwrap(child);
        if (["STRONG", "B", "EM", "I", "U", "MARK", "FONT", "SPAN", "A"].includes(child.tagName)) {
          while (child.firstChild) node.insertBefore(child.firstChild, child);
          node.removeChild(child);
        }
      });
    };
    unwrap(frag);
    range.insertNode(frag);
  }

  const blockOf = () => {
    let node = (window.getSelection() && window.getSelection().anchorNode);
    const body = bodyEl();
    while (node && node !== body) {
      if (node.nodeType === 1 && ["P", "H2", "H3", "LI", "BLOCKQUOTE"].includes(node.tagName)) return node.tagName;
      node = node.parentNode;
    }
    return "";
  };

  /* Phone selection bar: formatting at the thumb while words are
     selected (the main toolbar has scrolled away by then). */
  function syncSelBar() {
    const bar = ed.root && ed.root.querySelector("#noteSelBar");
    if (!bar) return;
    const body = bodyEl();
    const sel = window.getSelection();
    const narrow = window.matchMedia("(max-width: 599px)").matches;
    bar.hidden = !(narrow && body && sel && sel.rangeCount && !sel.isCollapsed && body.contains(sel.anchorNode));
  }

  function syncToolbar() {
    const bar = ed.root && ed.root.querySelector(".note-toolbar");
    const body = bodyEl();
    if (!bar || !body) return;
    const sel = window.getSelection();
    if (!sel || !sel.rangeCount || !body.contains(sel.anchorNode)) return;
    const pressed = (fmt, on) => {
      /* Toolbar and selection bar carry twin buttons per command. */
      ed.root.querySelectorAll('[data-fmt="' + fmt + '"]').forEach((btn) => {
        if (btn.hasAttribute("aria-pressed")) btn.setAttribute("aria-pressed", String(!!on));
      });
    };
    pressed("bold", document.queryCommandState("bold"));
    pressed("italic", document.queryCommandState("italic"));
    pressed("underline", document.queryCommandState("underline"));
    pressed("marker", !!markAncestor(sel.getRangeAt(0)));
    const block = blockOf();
    pressed("h2", block === "H2");
    pressed("h3", block === "H3");
    pressed("quote", block === "BLOCKQUOTE");
    /* Body is a momentary command (no pressed state to sync). */
    let inList = null;
    let node = sel.anchorNode;
    while (node && node !== body) {
      if (node.nodeType === 1 && (node.tagName === "UL" || node.tagName === "OL")) { inList = node.tagName; break; }
      node = node.parentNode;
    }
    pressed("list-ul", inList === "UL");
    pressed("list-ol", inList === "OL");
  }

  function applyFormat(fmt) {
    const body = bodyEl();
    if (!body) return;
    restoreRange();
    body.focus();
    restoreRange();
    let ok = true;
    if (fmt === "bold" || fmt === "italic" || fmt === "underline") ok = exec(fmt);
    else if (fmt === "marker") ok = toggleMark() !== false;
    else if (fmt === "h2") ok = exec("formatBlock", "H2");
    else if (fmt === "h3") ok = exec("formatBlock", "H3");
    else if (fmt === "body") ok = exec("formatBlock", "P");
    else if (fmt === "quote") ok = exec("formatBlock", blockOf() === "BLOCKQUOTE" ? "P" : "BLOCKQUOTE");
    else if (fmt === "list-ul" || fmt === "list-ol") {
      /* A listify inside a heading nests invalidly; flatten first. */
      const b = blockOf();
      if (b === "H2" || b === "H3") exec("formatBlock", "P");
      ok = exec(fmt === "list-ul" ? "insertUnorderedList" : "insertOrderedList");
    }
    else if (fmt === "table") {
      const sel = window.getSelection();
      if (sel && sel.rangeCount) {
        const range = sel.getRangeAt(0);
        const tpl = document.createElement("template");
        tpl.innerHTML = "<table><thead><tr><th>Wrong</th><th>Correct</th></tr></thead><tbody><tr><td></td><td></td></tr></tbody></table><p></p>";
        const tableEl = tpl.content.querySelector("table");
        range.deleteContents();
        range.insertNode(tpl.content.cloneNode(true));
        const td = tableEl.querySelector("tbody td");
        if (td) { const r2 = document.createRange(); r2.setStart(td, 0); r2.collapse(true); sel.removeAllRanges(); sel.addRange(r2); }
        ok = true;
      }
    }
    else if (fmt === "divider") { ok = exec("insertHorizontalRule"); exec("formatBlock", "P"); }
    else if (fmt === "clear") {
      const sel = window.getSelection();
      if (!sel || sel.isCollapsed) {
        VS.toast("Select some words first, then tap Clear style.");
        ok = true;   /* already said; no generic failure toast on top */
      } else {
        clearFormatting();
        ok = exec("removeFormat");
      }
    }
    if (!ok && fmt !== "marker") VS.toast("That formatting isn't available here.");
    rememberRange();
    syncToolbar();
    syncMeta();
    scheduleSave();
  }

  /* Toolbar roving tab stop (modern-web-guidance fallback): one stop,
     arrows/Home/End travel, focusin remembers the place. Skipped
     where the platform's own focusgroup handles it. */
  function wireToolbarKeys(bar) {
    const items = () => Array.from(bar.querySelectorAll("button"));
    const native = "focusGroup" in window.HTMLElement.prototype;
    if (!native) {
      items().forEach((b, i) => { b.tabIndex = i ? -1 : 0; });
      bar.addEventListener("focusin", (e) => {
        items().forEach((b) => { b.tabIndex = b === e.target ? 0 : -1; });
      });
    }
    bar.addEventListener("keydown", (e) => {
      const list = items().filter((b) => !b.disabled);
      const i = list.indexOf(document.activeElement);
      if (i < 0) return;
      const rtl = getComputedStyle(bar).direction === "rtl";
      let next = null;
      if (e.key === "Home") next = list[0];
      else if (e.key === "End") next = list[list.length - 1];
      else if (e.key === "ArrowRight") next = list[(i + (rtl ? -1 : 1) + list.length) % list.length];
      else if (e.key === "ArrowLeft") next = list[(i + (rtl ? 1 : -1) + list.length) % list.length];
      if (next) { e.preventDefault(); next.focus(); }
    });
  }

  /* ── AI help: prompt out, answer in (house pattern) ──────────── */

  function buildPrompt() {
    const doc = VS.store.noteDoc(ed.id);
    const body = bodyEl();
    const title = (titleEl() && titleEl().value.trim()) || (doc && doc.title) || "Untitled note";
    const plain = body ? (body.innerText || "").trim() : "";
    const mode = ed.aiMode || (plain ? "tidy" : "write");
    return VS.aiPromptNote(title, plain, mode);
  }

  function syncAiMode() {
    if (!ed.root || !ed.aiMode) return;
    ed.root.querySelectorAll('[data-action="note-ai-mode"]').forEach((b) => {
      b.setAttribute("aria-pressed", String(b.dataset.mode === ed.aiMode));
    });
  }

  function refreshAiPreview() {
    const pre = ed.root && ed.root.querySelector("#noteAiPromptText");
    if (pre) pre.textContent = buildPrompt();
  }

  /* ── Download as .md ─────────────────────────────────────────── */

  function inlineMd(node) {
    if (node.nodeType === 3) return node.nodeValue;
    if (node.nodeType !== 1) return "";
    const inner = Array.from(node.childNodes).map(inlineMd).join("");
    if (node.tagName === "BR") return " ";
    if (node.tagName === "STRONG" || node.tagName === "B") return "**" + inner.trim() + "**";
    if (node.tagName === "EM" || node.tagName === "I") return "*" + inner.trim() + "*";
    if (node.tagName === "MARK") return "==" + inner.trim() + "==";
    return inner;
  }

  function noteMarkdown() {
    const body = bodyEl();
    const doc = VS.store.noteDoc(ed.id);
    const title = (titleEl() && titleEl().value.trim()) || (doc && doc.title) || "Untitled note";
    const parts = ["# " + title, ""];
    if (body) {
      Array.from(body.childNodes).forEach((node) => {
        if (node.nodeType === 3) {
          if (node.nodeValue.trim()) parts.push(node.nodeValue.trim(), "");
          return;
        }
        if (node.nodeType !== 1) return;
        const tag = node.tagName;
        if (tag === "H2") parts.push("## " + inlineMd(node).trim(), "");
        else if (tag === "H3") parts.push("### " + inlineMd(node).trim(), "");
        else if (tag === "HR") parts.push("---", "");
        else if (tag === "BLOCKQUOTE") parts.push("> " + inlineMd(node).trim(), "");
        else if (tag === "UL" || tag === "OL") {
          let n = 0;
          Array.from(node.querySelectorAll(":scope > li")).forEach((li) => {
            n++;
            parts.push((tag === "OL" ? n + ". " : "- ") + inlineMd(li).trim());
          });
          parts.push("");
        } else if (inlineMd(node).trim()) parts.push(inlineMd(node).trim(), "");
      });
    }
    return parts.join("\n").trim() + "\n";
  }

  /* ── PDF (the vendored maker, the print view's technique) ────── */

  const loadPdfLib = () => VS.loadScript("assets/vendor/html2pdf.bundle.min.js", "html2pdf");

  function stampNotePages(pdf, title) {
    /* jsPDF's helvetica cannot encode Arabic: an Arabic-titled note
       gets the VOLISH line instead of garbled header text. */
    const headTitle = /\p{Script=Arabic}/u.test(title) ? "VOLISH paper note" : title;
    const total = pdf.internal.getNumberOfPages();
    const width = pdf.internal.pageSize.getWidth();
    const height = pdf.internal.pageSize.getHeight();
    for (let i = 1; i <= total; i++) {
      pdf.setPage(i);
      pdf.setFont("helvetica", "normal");
      pdf.setFontSize(7.5);
      pdf.setTextColor(115);
      if (i > 1) {
        pdf.text(headTitle, 12, 7.2);
        pdf.setDrawColor(185);
        pdf.setLineWidth(0.2);
        pdf.line(12, 9.3, width - 12, 9.3);
      }
      pdf.setTextColor(130);
      const made = "Made with VOLISH · nagdista-dev.github.io/volish · by ";
      pdf.text(made, 12, height - 5.5);
      pdf.textWithLink("nagdista.com", 12 + pdf.getTextWidth(made), height - 5.5, { url: VS.credit.url });
      pdf.text("Page " + i + " of " + total, width - 12, height - 5.5, { align: "right" });
    }
    pdf.setTextColor(0);
  }

  async function downloadPdf(button) {
    const sheet = ed.root && ed.root.querySelector(".note-print-doc");
    if (!sheet || !button) return;
    const doc = VS.store.noteDoc(ed.id);
    const title = (titleEl() && titleEl().value.trim()) || (doc && doc.title) || "Untitled note";
    const filename = "volish-note-" + slugOf(title) + "-" + VS.todayKey() + ".pdf";
    let handle = null;
    if (typeof window.showSaveFilePicker === "function") {
      try {
        handle = await window.showSaveFilePicker({
          suggestedName: filename,
          types: [{ description: "PDF document", accept: { "application/pdf": [".pdf"] } }],
        });
      } catch (err) {
        if (err && err.name === "AbortError") return;
        handle = null;
      }
    }
    const label = button.querySelector("span");
    const wasLabel = label ? label.textContent : "";
    button.disabled = true;
    button.setAttribute("aria-busy", "true");
    if (label) label.textContent = "Preparing PDF…";
    let wrap = null;
    try {
      const html2pdf = await loadPdfLib();
      await document.fonts.ready;
      await Promise.all([
        document.fonts.load('600 12pt "Atkinson Hyperlegible Next"'),
        document.fonts.load('700 12pt "Atkinson Hyperlegible Next"'),
        document.fonts.load('500 12pt "IBM Plex Sans Arabic"'),
      ]).catch(() => {});
      wrap = document.createElement("div");
      Object.assign(wrap.style, { position: "fixed", left: "-100000px", top: "0", width: "186mm", pointerEvents: "none" });
      const copy = sheet.cloneNode(true);
      copy.setAttribute("aria-hidden", "true");
      copy.classList.remove("note-print-doc");
      copy.classList.add("note-pdf-doc");
      wrap.appendChild(copy);
      document.body.appendChild(wrap);
      boxArabicWords(copy);
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      const w = copy.offsetWidth || 703;
      const h = copy.offsetHeight || 1000;
      const cap = window.matchMedia("(pointer: coarse)").matches ? 14e6 : 42e6;
      const scale = Math.max(0.5, Math.min(3, Math.sqrt(cap / (w * h))));
      const worker = html2pdf().set({
        margin: [12, 12, 12, 12],
        filename,
        image: { type: "jpeg", quality: 0.96 },
        html2canvas: { scale, useCORS: true, backgroundColor: "#ffffff", scrollX: 0, scrollY: 0 },
        jsPDF: { unit: "mm", format: "a4", orientation: "portrait" },
        pagebreak: { mode: ["css", "legacy"], avoid: ["li", "h2", "h3", "blockquote", ".note-print-title"] },
      }).from(copy).toPdf();
      const pdf = await worker.get("pdf");
      stampNotePages(pdf, title);
      pdf.setProperties({
        title: (/\p{Script=Arabic}/u.test(title) ? "VOLISH paper note" : title) + " — VOLISH paper note",
        author: "VOLISH", creator: "VOLISH",
      });
      if (handle) {
        const writable = await handle.createWritable();
        try {
          await writable.write(pdf.output("blob"));
          await writable.close();
        } catch (err) {
          try { await writable.abort(); } catch (ignore) { /* already closed */ }
          throw err;
        }
        VS.toast("PDF saved.");
      } else {
        pdf.save(filename);
        VS.toast("PDF saved to your downloads.");
      }
    } catch (e) {
      VS.notify({
        kind: "warning", title: "PDF not made", body: "Your note did not change.",
        action: { label: "Try again", run: () => downloadPdf(button) },
        secondary: { label: "Print", run: () => window.print() },
      });
    } finally {
      if (wrap) wrap.remove();
      button.disabled = false;
      button.removeAttribute("aria-busy");
      if (label) label.textContent = wasLabel;
    }
  }

  /* ── Toolbar markup ──────────────────────────────────────────── */

  /* Momentary commands (Body, Divider, Clear) carry no aria-pressed:
     pressed state is only for toggles that stay on or off. */
  const tbBtn = (fmt, label, inner, title, pressedState) => html`
    <button class="icon-btn note-tb-btn" type="button" data-action="note-fmt" data-fmt="${fmt}"
      ${pressedState === false ? "" : VS.raw('aria-pressed="false"')} aria-label="${VS.t(label)}" title="${VS.t(title || label)}">${VS.raw(inner)}</button>`;
  /* Icon buttons carry their word visibly (touch shows no tooltips);
     the word is the accessible name, pressed only for toggles. */
  const tbWord = (fmt, iconName, word, title, pressedState) => html`
    <button class="icon-btn note-tb-btn" type="button" data-action="note-fmt" data-fmt="${fmt}"
      ${pressedState === false ? "" : VS.raw('aria-pressed="false"')} aria-label="${VS.t(word)}" title="${VS.t(title || word)}">${icon(iconName)}<span class="note-tb-word" aria-hidden="true">${VS.t(word)}</span></button>`;
  const tbSep = html`<span class="note-tb-sep" role="separator" aria-orientation="vertical" aria-hidden="true"></span>`;

  VS.views.note = {
    title: () => "Note",
    contentTitle: (p) => {
      const doc = p && p.id ? VS.store.noteDoc(p.id) : null;
      return doc && doc.title ? doc.title : "";
    },

    start(p) {
      ed.id = (p && p.id) || "";
      ed.aiMode = null;
      /* Per-note save state resets on switch: a flush still in flight
         for the previous sheet finishes on its captured elements/id,
         and this note's saves must not queue behind it. */
      ed.saving = false;
      ed.savingPromise = null;
      ed.again = false;
      ed.failed = false;
      ed.capWarned = false;
      ed.aiUndo = null;
      ed.fresh = false;
      ed.creating = !!(p && p.mode === "new");
      ed.savedRange = null;
      ed.lastFocusInBody = false;
      if (ed.timer) { clearTimeout(ed.timer); ed.timer = null; }
    },

    render(p) {
      if (ed.creating) {
        return html`<div class="page view-enter"><p class="hint note-opening">Opening a fresh sheet…</p></div>`;
      }
      const doc = VS.store.noteDoc(ed.id);
      if (!doc) {
        return html`<div class="page view-enter"><div class="empty system-state">
          <h1>This note is gone</h1>
          <p>It may have been deleted on this device. Your words are safe — nothing else was lost.</p>
          <div class="empty-actions"><a class="btn btn-primary" href="#/notes">Back to your notes</a></div>
        </div></div>`;
      }
      return html`
        <div class="page view-enter">
          <h1 class="sr-only">Note</h1>
          <header class="note-sheet-head">
            <a class="btn btn-quiet" href="#/notes">${icon("arrow-left", "icon-sm")}<span>Notes</span></a>
            <p class="note-saved" id="noteSaved">Saved on this device</p>
            <span class="sr-only" id="noteSavedLive" role="status"></span>
            <div class="note-head-actions">
              <button class="btn" type="button" data-action="note-print">${icon("print", "icon-sm")}<span>Print…</span></button>
              <button class="btn" type="button" data-action="note-pdf">${icon("download", "icon-sm")}<span>Save PDF</span></button>
            </div>
          </header>

          <section class="note-sheet" aria-label="The sheet">
            <label class="sr-only" for="noteTitle">Note title</label>
            <textarea id="noteTitle" class="note-title" dir="auto" maxlength="120" rows="1"
              placeholder="Give it a title" autocomplete="off" spellcheck="false">${doc.title}</textarea>

            <div class="note-toolbar" role="toolbar" focusgroup="toolbar wrap" aria-label="Formatting" aria-controls="noteBody">
              <div class="note-tb-group" role="group" aria-label="Style">
                ${tbBtn("bold", "Bold", html`<span class="note-tb-letter is-b" aria-hidden="true">B</span><span class="note-tb-word is-ghost" aria-hidden="true">${VS.t("Bold")}</span>`, "Bold (Ctrl+B)")}
                ${tbBtn("italic", "Italic", html`<span class="note-tb-letter is-i" aria-hidden="true">I</span><span class="note-tb-word is-ghost" aria-hidden="true">${VS.t("Italic")}</span>`, "Italic (Ctrl+I)")}
                ${tbBtn("underline", "Underline", html`<span class="note-tb-letter is-u" aria-hidden="true">U</span><span class="note-tb-word is-ghost" aria-hidden="true">${VS.t("Underline")}</span>`, "Underline (Ctrl+U)")}
                ${tbWord("marker", "marker", "Highlight", "Highlight the selection (Ctrl+Shift+M)")}
              </div>
              ${tbSep}
              <div class="note-tb-group" role="group" aria-label="Headings">
                ${tbBtn("h2", "Heading", html`<span class="note-tb-letter is-h" aria-hidden="true">H<i>2</i></span><span class="note-tb-word" aria-hidden="true">${VS.t("Heading")}</span>`, "Heading (Alt+1)")}
                ${tbBtn("h3", "Subheading", html`<span class="note-tb-letter is-h" aria-hidden="true">H<i>3</i></span><span class="note-tb-word" aria-hidden="true">${VS.t("Subheading")}</span>`, "Subheading (Alt+2)")}
                ${tbBtn("body", "Text", '<span class="note-tb-letter is-body" aria-hidden="true">Text</span>', "Normal text (Alt+0)", false)}
              </div>
              ${tbSep}
              <div class="note-tb-group" role="group" aria-label="Lists and quote">
                ${tbWord("list-ul", "list-ul", "Bullets")}
                ${tbWord("list-ol", "list-ol", "Numbered")}
                ${tbWord("quote", "quote", "Quote")}
              </div>
              ${tbSep}
              <div class="note-tb-group" role="group" aria-label="Insert and clear">
                ${tbWord("table", "grid", "Table", "Insert a Wrong | Correct table", false)}
                ${tbWord("divider", "divider", "Divider", "Divider line", false)}
                ${tbWord("clear", "eraser", "Clear style", "Clear formatting from the selection", false)}
              </div>
              <div class="note-tb-group note-tb-finish" role="group" aria-label="Finish">
                <button class="btn" type="button" data-action="note-print">${icon("print", "icon-sm")}<span>Print…</span></button>
                <button class="btn" type="button" data-action="note-pdf">${icon("download", "icon-sm")}<span>Save PDF</span></button>
              </div>
            </div>

            <div class="note-selbar" id="noteSelBar" role="toolbar" aria-label="Formatting for the selection" hidden>
              ${tbBtn("bold", "Bold", '<span class="note-tb-letter is-b" aria-hidden="true">B</span>', "Bold (Ctrl+B)")}
              ${tbBtn("italic", "Italic", '<span class="note-tb-letter is-i" aria-hidden="true">I</span>', "Italic (Ctrl+I)")}
              ${tbBtn("underline", "Underline", '<span class="note-tb-letter is-u" aria-hidden="true">U</span>', "Underline (Ctrl+U)")}
              ${tbWord("marker", "marker", "Highlight", "Highlight the selection (Ctrl+Shift+M)")}
              ${tbBtn("h2", "Heading", '<span class="note-tb-letter is-h" aria-hidden="true">H<i>2</i></span>', "Heading (Alt+1)")}
              ${tbBtn("body", "Text", '<span class="note-tb-letter is-body" aria-hidden="true">Text</span>', "Normal text (Alt+0)", false)}
            </div>

            <div id="noteBody" class="note-body${VS.noteIsEmpty(doc.body) ? " is-empty" : ""}" contenteditable="true" data-no-lookup
              role="textbox" aria-multiline="true" aria-label="Note body" aria-placeholder="Start writing…"
              aria-describedby="noteBodyHint" spellcheck="true"
              data-placeholder="Start writing…">${VS.raw(doc.body)}</div>
            <p class="sr-only" id="noteBodyHint">Write anything on this sheet. The formatting buttons above the writing style it.</p>

            <p class="note-sheet-foot">
              <span id="noteWords">${VS.uiCount(wordCount(VS.notePlainText(doc.body)), "word")}</span>
              <span aria-hidden="true">·</span>
              <span>${editedText(doc)}</span>
              <span class="note-chars" id="noteChars" hidden></span>
              <span id="noteSaveState" aria-hidden="true"></span>
            </p>
            <details class="note-help" ${!doc.title && VS.noteIsEmpty(doc.body) ? VS.raw("open") : ""}>
              <summary>Formatting & shortcuts</summary>
              <p>Bold, italic, underline and Highlight mark the words that matter. Headings split the sheet into parts, Bullets and Numbered make lists, Quote sets a line apart, Table starts a Wrong | Correct comparison, Divider drops a line, and Clear style removes formatting. Shortcuts: Ctrl/⌘+B, I, U; Ctrl/⌘+S saves now; Ctrl/⌘+Shift+M highlights; Alt+1, Alt+2, Alt+0 for heading, subheading and normal text. Pasting brings in words only — format them here with the buttons above.</p>
            </details>
          </section>

          <details class="ai2" id="noteAi2">
            <summary class="ai2-head" aria-label="Write it with AI — ask the AI">
              <span class="ai2-ico" aria-hidden="true">${icon("bot", "icon-sm")}</span>
              <span class="ai2-head-copy">
                <b>Write it with AI</b>
                <small>A teacher's draft for this sheet — free with ChatGPT, Claude or Gemini.</small>
              </span>
              <span class="ai2-open">Ask the AI ${icon("chevron-right", "icon-sm")}</span>
            </summary>
            <div class="ai2-body">
              <div class="ai2-mode" role="group" aria-label="What should the AI do">
                <button type="button" class="ai2-choice" data-action="note-ai-mode" data-mode="write" aria-pressed="false">
                  <span class="ai2-choice-t">Write a new note</span><small>From your title alone — “Present simple, make it with AI” is enough.</small>
                </button>
                <button type="button" class="ai2-choice" data-action="note-ai-mode" data-mode="tidy" aria-pressed="false">
                  <span class="ai2-choice-t">Tidy my draft</span><small>Fix and format what you already wrote.</small>
                </button>
              </div>
              <div class="ai2-level">${VS.levelPick()}</div>
              <div class="ai2-step">
                <span class="ai2-n" aria-hidden="true">1</span>
                <div class="ai2-step-body">
                  <h2>Ask the AI</h2>
                  <p class="ai2-step-note">Tap a chat and the prompt is already typed — send it there. It writes at your level, with help in your own Arabic where it counts.</p>
                  ${VS.aiAsk({ openAction: "note-ai-open", copyAction: "note-ai-copy", title: "Ask an AI to write or tidy this note" })}
                  <details class="ai2-prompt" id="noteAiPromptBox">
                    <summary>See exactly what will be sent</summary>
                    <pre class="ai2-prompt-text" id="noteAiPromptText" dir="auto" tabindex="0"></pre>
                  </details>
                </div>
              </div>
              <div class="ai2-step">
                <span class="ai2-n" aria-hidden="true">2</span>
                <div class="ai2-step-body">
                  <h2>Paste its answer</h2>
                  <label class="sr-only" for="noteAiPaste">The AI's answer for this note</label>
                  <textarea class="ai2-input" id="noteAiPaste" rows="5" dir="auto"
                    placeholder="Paste the AI's note here…"></textarea>
                  <details class="ai2-result-box" id="noteAiResultBox" hidden>
                    <summary>See it on the page</summary>
                    <div class="note-body ai2-result" id="noteAiResult"></div>
                  </details>
                  <div class="ai2-undo" id="noteAiUndo" hidden>
                    <span class="ai2-undo-text">Your previous writing is kept here until you edit the sheet.</span>
                    <button class="btn btn-tonal" type="button" data-action="note-ai-undo">Undo</button>
                    <button class="icon-btn" type="button" data-action="note-ai-undo-dismiss" aria-label="Dismiss">${icon("x", "icon-sm")}</button>
                  </div>
                  <div class="ai2-apply-row">
                    <button class="btn btn-primary" type="button" id="noteAiApply" data-action="note-ai-apply" disabled>${icon("pen", "icon-sm")}<span>Put it on the page</span></button>
                    <p class="hint">Your title stays, and Undo follows if you change your mind.</p>
                  </div>
                </div>
              </div>
            </div>
          </details>

          <div class="note-actions">
            <button class="btn" type="button" data-action="note-download" title="A plain-text file (.md) — opens in any text editor">${icon("text", "icon-sm")}<span>Text file (.md)</span></button>
            <button class="btn btn-danger-quiet note-delete" type="button" data-action="note-delete">${icon("trash", "icon-sm")}<span>Delete note</span></button>
          </div>

          <article class="print-doc note-print-doc" aria-hidden="true">
            <h1 class="note-print-title">${shownTitle(doc)}</h1>
            <p class="note-print-meta">${VS.msg("Edited {date} · VOLISH paper note", { date: VS.ui.dateText(VS.dateKey(new Date(doc.updated))) })}</p>
            <div class="note-print-body">${VS.raw(doc.body || "<p></p>")}</div>
            <p class="note-print-foot">${VS.raw(VS.msg("Made with VOLISH · nagdista-dev.github.io/volish · by {credit}", { credit: String(VS.credit.link()) }))}</p>
          </article>
        </div>`;
    },

    mount(root, p) {
      ed.root = root;
      if (ed.creating) {
        ed.creating = false;
        (async () => {
          const doc = await VS.store.noteDocCreate();
          if (!doc) {
            VS.toast("Your shelf is full — 300 notes. Delete one to start another.");
            location.hash = "#/notes";
            return;
          }
          ed.id = doc.id;
          ed.fresh = true;
          VS.replaceAddress(VS.cleanPath() + "#/notes/" + doc.id);
          if (VS.app.current() === "note") VS.app.render();
        })();
        return;
      }
      const body = bodyEl();
      const title = titleEl();
      if (!body || !title) return;

      const onInput = () => {
        syncMeta();
        scheduleSave();
        const strip = root.querySelector("#noteAiUndo");
        if (strip) strip.hidden = true;
      };
      const onTitleInput = () => { autosizeTitle(); scheduleSave(); };
      const onPaste = (e) => {
        e.preventDefault();
        const text = (e.clipboardData || window.clipboardData).getData("text/plain");
        exec("insertText", text);
        syncMeta();
        scheduleSave();
      };
      const onKeydown = (e) => {
        const mod = e.ctrlKey || e.metaKey;
        if (mod && (e.key === "s" || e.key === "S")) {
          e.preventDefault();
          flushSave(true);
          return;
        }
        if (e.target === title && e.key === "Enter") {
          e.preventDefault();
          body.focus();
          return;
        }
        if (e.target === body && mod && e.shiftKey && e.key.toLowerCase() === "m") {
          e.preventDefault();
          applyFormat("marker");
          return;
        }
        if (e.target === body && e.altKey && !mod) {
          const block = e.key === "1" ? "h2" : e.key === "2" ? "h3" : e.key === "0" ? "body" : "";
          if (block) {
            e.preventDefault();
            applyFormat(block);
          }
          return;
        }
        if (e.target === body && mod && !e.altKey) {
          const k = e.key.toLowerCase();
          if (k === "b" || k === "i" || k === "u") {
            e.preventDefault();
            applyFormat(k === "b" ? "bold" : k === "i" ? "italic" : "underline");
          }
        }
      };
      /* The failed-save line says "tap the page" — make the tap true. */
      const onRetryTap = () => {
        if (ed.failed) {
          ed.failed = false;
          flushSave(true);
        }
      };
      const onToolbarDown = (e) => {
        if (e.target.closest && e.target.closest(".note-tb-btn")) e.preventDefault();
      };
      const onFocusIn = (e) => {
        if (e.target === body) ed.lastFocusInBody = true;
        if (e.target === title) ed.lastFocusInBody = false;
      };
      const onSelection = () => { rememberRange(); syncToolbar(); syncSelBar(); };
      const onVisibility = () => { if (document.visibilityState === "hidden") flushSave(false); };
      const onPageHide = () => flushSave(false);

      body.addEventListener("input", onInput);
      title.addEventListener("input", onTitleInput);
      body.addEventListener("paste", onPaste);
      root.addEventListener("pointerdown", onRetryTap);
      root.addEventListener("keydown", onKeydown);
      root.addEventListener("mousedown", onToolbarDown);
      root.addEventListener("focusin", onFocusIn);
      document.addEventListener("selectionchange", onSelection);
      document.addEventListener("visibilitychange", onVisibility);
      window.addEventListener("pagehide", onPageHide);
      /* The AI paste box rides out a tab death: kept per note in the
         kv store (the pairs-draft pattern), cleared on apply. The
         apply button stays asleep until a paste actually exists. */
      const aiArea = root.querySelector("#noteAiPaste");
      const applyBtn = root.querySelector("#noteAiApply");
      const toggleApply = () => { if (applyBtn) applyBtn.disabled = !(aiArea && aiArea.value.trim()); };
      /* The rendered result, before committing to it (F14): the
         paste converted with the same rules the apply will use. */
      const renderAiResult = () => {
        const box = root.querySelector("#noteAiResultBox");
        const out = root.querySelector("#noteAiResult");
        if (!box || !out || !aiArea) return;
        const has = !!aiArea.value.trim();
        box.hidden = !has;
        if (has) {
          out.innerHTML = VS.noteTextToHtml(aiArea.value);
          applyDirs(out);
        }
      };
      if (aiArea && VS.db && VS.db.kvGet) {
        const onAiInput = () => { VS.db.kvSet("noteAiPaste:" + ed.id, aiArea.value); toggleApply(); renderAiResult(); };
        aiArea.addEventListener("input", onAiInput);
        ed.handlersAi = onAiInput;
        VS.db.kvGet("noteAiPaste:" + ed.id).then((v) => {
          if (typeof v === "string" && v && aiArea.isConnected && !aiArea.value) {
            aiArea.value = v;
            toggleApply();
            renderAiResult();
          }
        }).catch(() => {});
      }
      /* Write vs Tidy starts from the sheet (bare → write, drafted →
         tidy) and is the learner's to change; the preview always
         shows the exact prompt the current choice will send. */
      ed.aiMode = (body.innerText || "").trim() ? "tidy" : "write";
      syncAiMode();
      const ai2 = root.querySelector("#noteAi2");
      if (ai2) ai2.addEventListener("toggle", () => { if (ai2.open) refreshAiPreview(); });
      const promptBox = root.querySelector("#noteAiPromptBox");
      if (promptBox) promptBox.addEventListener("toggle", () => { if (promptBox.open) refreshAiPreview(); });
      ed.handlers = { onInput, onTitleInput, onPaste, onKeydown, onToolbarDown, onFocusIn, onSelection, onVisibility, onPageHide, onRetryTap };

      /* Ask the browser for <p> paragraphs on Enter (Chrome/Edge
         honour it; others keep their dialect and the ruled CSS
         covers their divs too). */
      try { document.execCommand("defaultParagraphSeparator", false, "p"); } catch (e) { /* dialect kept */ }

      const bar = root.querySelector(".note-toolbar");
      if (bar) wireToolbarKeys(bar);
      syncMeta();
      autosizeTitle();
      syncToolbar();
      syncSelBar();
      syncPrintSheet();

      if (ed.fresh) {
        ed.fresh = false;
        title.focus();
        title.select();
      }
    },

    leave() {
      const h = ed.handlers;
      const body = bodyEl();
      if (h && body) {
        body.removeEventListener("input", h.onInput);
        body.removeEventListener("paste", h.onPaste);
      }
      const title = titleEl();
      if (h && title) title.removeEventListener("input", h.onTitleInput);
      if (h && ed.root) {
        ed.root.removeEventListener("keydown", h.onKeydown);
        ed.root.removeEventListener("mousedown", h.onToolbarDown);
        ed.root.removeEventListener("focusin", h.onFocusIn);
        ed.root.removeEventListener("pointerdown", h.onRetryTap);
      }
      if (ed.handlersAi && ed.root) {
        const aiArea = ed.root.querySelector("#noteAiPaste");
        if (aiArea) aiArea.removeEventListener("input", ed.handlersAi);
        ed.handlersAi = null;
      }
      if (h) {
        document.removeEventListener("selectionchange", h.onSelection);
        document.removeEventListener("visibilitychange", h.onVisibility);
        window.removeEventListener("pagehide", h.onPageHide);
      }
      ed.handlers = null;
      if (ed.id && !ed.creating) {
        const wasEmpty = body && title ? !title.value.trim() && !body.textContent.trim() : false;
        const idAtLeave = ed.id;
        flushSave(false).then(() => pruneIfEmpty(wasEmpty, idAtLeave));
      }
      ed.root = null;
    },

    actions: {
      async "note-ai-undo"() {
        const body = bodyEl();
        const strip = ed.root && ed.root.querySelector("#noteAiUndo");
        if (!body || ed.aiUndo == null) return;
        body.innerHTML = ed.aiUndo;
        ed.aiUndo = null;
        if (strip) strip.hidden = true;
        syncMeta();
        syncToolbar();
        await flushSave(false);
        body.focus();
        VS.toast("Previous writing is back.");
      },
      "note-ai-undo-dismiss"() {
        const strip = ed.root && ed.root.querySelector("#noteAiUndo");
        if (strip) strip.hidden = true;
        ed.aiUndo = null;
      },
      "note-ai-mode"(el) {
        ed.aiMode = el.dataset.mode;
        syncAiMode();
        refreshAiPreview();
      },
      "note-fmt"(el) {
        applyFormat(el.dataset.fmt);
      },
      "note-ai-open"(el) {
        if (el.dataset.to === "here") {
          if (VS.aiRunning()) { VS.aiAbortHere(); return; }
          const area = document.getElementById("noteAiPaste");
          VS.aiRunHere(buildPrompt(), {
            el, into: area,
            onDone: () => VS.toast("Answer ready — check it, then put it on the page."),
          });
          return;
        }
        VS.aiOpen(el.dataset.to, buildPrompt());
      },
      async "note-ai-copy"() {
        const prompt = buildPrompt();
        if (await VS.copyText(prompt)) VS.toast("Prompt copied — paste it in any AI chat.");
        else VS.copySheet(prompt, "Your prompt");
      },
      async "note-ai-apply"() {
        const area = ed.root && ed.root.querySelector("#noteAiPaste");
        const body = bodyEl();
        if (!area || !body) return;
        const text = area.value.trim();
        if (!text) { VS.toast("Paste the AI's answer first."); area.focus(); return; }
        const htmlIn = VS.noteTextToHtml(text);
        if (!VS.notePlainText(htmlIn)) { VS.toast("That paste has no writing in it yet."); return; }
        const yes = await VS.confirm({
          title: "Put the AI's version on this sheet?",
          body: "The writing now on the sheet is replaced. Your title stays, and nothing is saved until you look it over.",
          confirmLabel: "Put it on the page",
          tone: "go", icon: "bot",
        });
        if (!yes) return;
        /* The replaced writing gets a persistent Undo strip, not a
           fading toast: it stays until the next edit or dismiss. */
        ed.aiUndo = body.innerHTML;
        body.innerHTML = htmlIn;
        area.value = "";
        const applyBtn = ed.root && ed.root.querySelector("#noteAiApply");
        if (applyBtn) applyBtn.disabled = true;
        const strip = ed.root && ed.root.querySelector("#noteAiUndo");
        if (strip) strip.hidden = false;
        if (VS.db && VS.db.kvDel) VS.db.kvDel("noteAiPaste:" + ed.id);
        syncMeta();
        syncToolbar();
        await flushSave(false);
        body.focus();
        VS.toast("On the page — read it through; it saves itself.");
      },
      async "note-print"() {
        await flushSave(false);
        syncPrintSheet();
        window.print();
      },
      async "note-pdf"(el) {
        await flushSave(false);
        syncPrintSheet();
        downloadPdf(el);
      },
      "note-download"() {
        const doc = VS.store.noteDoc(ed.id);
        const title = (titleEl() && titleEl().value.trim()) || (doc && doc.title) || "Untitled note";
        const filename = "volish-note-" + slugOf(title) + "-" + VS.todayKey() + ".md";
        downloadText(filename, noteMarkdown(), "text/markdown");
        VS.toast(VS.msg("{file} downloaded — opens in any text editor.", { file: filename }));
      },
      async "note-delete"() {
        const doc = VS.store.noteDoc(ed.id);
        if (!doc) return;
        const title = (titleEl() && titleEl().value.trim()) || shownTitle(doc);
        const yes = await VS.confirm({
          title: "Delete \u201C" + title + "\u201D?",
          body: "This note leaves this device for good. Your words are not touched.",
          confirmLabel: "Delete",
          tone: "danger",
        });
        if (!yes) return;
        if (ed.timer) { clearTimeout(ed.timer); ed.timer = null; }
        if (VS.db && VS.db.kvDel) VS.db.kvDel("noteAiPaste:" + ed.id);
        const gone = await VS.store.noteDocRemove(ed.id);
        location.hash = "#/notes";
        if (gone) {
          VS.toast("Note deleted.", {
            label: "Undo",
            run: async () => { await VS.store.noteDocRestore(gone); VS.app.render(); },
          });
        }
      },
    },
  };

  /* New note lives globally: the shelf head, its empty state and any
     future door mint the sheet the same way — create, then open it
     with the title waiting for writing. */
  VS.actions = VS.actions || {};
  VS.actions["note-new"] = async () => {
    const doc = await VS.store.noteDocCreate();
    if (!doc) {
      VS.toast("Your shelf is full — 300 notes. Delete one to start another.");
      return;
    }
    ed.fresh = true;
    location.hash = "#/notes/" + doc.id;
  };
})();
