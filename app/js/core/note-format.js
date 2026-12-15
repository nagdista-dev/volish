/* core/note-format.js — paper-note text: the one sanitizer and converters.
   ------------------------------------------------------------------
   A note body is the learner's own formatted writing (views/notes.js),
   stored as a small HTML subset. Anything that reaches storage or the
   printed page passes through sanitizeNoteHtml first — the editor, a
   restored backup and an AI paste-back all land here — so stored HTML
   can never carry a script, a style, a link or an event handler into
   the app. Allowed markup is re-emitted canonically (own tag names,
   no attributes), never copied through.

   Pure string functions (no DOM), so tools/tests/test_notes.js pins
   them in Node. Markup on the way in: p, h2, h3, strong, em, u, mark,
   ul, ol, li, blockquote, hr, br. div becomes p (contenteditable
   dialects differ); a span carrying a background becomes mark (the
   highlighter colour some browsers write); b/i become strong/em.

   noteTextToHtml turns an AI answer (plain text, light markdown) into
   the same subset; notePlainText/noteExcerpt read a stored body back
   for the list, search, downloads and the next AI prompt. */
(function () {
  "use strict";

  const MAX_BODY = 120000;
  const INLINE = { strong: "strong", b: "strong", em: "em", i: "em", u: "u", mark: "mark" };
  const BLOCKS = { p: "p", h2: "h2", h3: "h3", blockquote: "blockquote", ul: "ul", ol: "ol", li: "li", table: "table", tr: "tr", th: "th", td: "td" };

  const decodeEntities = (s) => s
    .replace(/&nbsp;?/gi, " ")
    .replace(/&lt;/gi, "<").replace(/&gt;/gi, ">").replace(/&quot;/gi, '"')
    .replace(/&#0*39;|&apos;/gi, "'")
    .replace(/&#x([0-9a-f]+);/gi, (m, h) => safeCode(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (m, d) => safeCode(parseInt(d, 10)))
    .replace(/&amp;/gi, "&");
  const safeCode = (n) => {
    try { return n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : ""; } catch (e) { return ""; }
  };
  const escapeText = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

  /* One tokenizing pass. `stack` holds {from, to} for every emitted
     open tag so a close tag (or a mis-nested one) always lands on the
     tag we actually opened; unknown tags emit nothing and their text
     falls through escaped. script/style contents are dropped whole. */
  function sanitizeNoteHtml(input) {
    const src = String(input || "").slice(0, MAX_BODY + 4096);
    const out = [];
    const stack = [];
    let skipDepth = 0;
    const closeTo = (name) => {
      for (let i = stack.length - 1; i >= 0; i--) {
        if (stack[i].to === name || stack[i].from === name) {
          while (stack.length > i) out.push("</" + stack.pop().to + ">");
          return true;
        }
      }
      return false;
    };
    const open = (from, to) => { stack.push({ from, to }); out.push("<" + to + ">"); };
    /* Bare top-level words belong to a paragraph: some editors leave
       the first line as a text node, and an unwrapped run would store
       (and reload) without its ruling. Whitespace alone stays out. */
    const ensurePara = () => { if (!stack.length) open("text", "p"); };
    const tokens = src.match(/<[^>]*>|[^<]+/g) || [];
    tokens.forEach((tok) => {
      if (tok.charAt(0) !== "<") {
        if (!skipDepth) {
          if (!stack.length && !decodeEntities(tok).trim()) return;
          ensurePara();
          out.push(escapeText(decodeEntities(tok)));
        }
        return;
      }
      const m = tok.match(/^<\s*(\/?)\s*([a-z][a-z0-9-]*)([^>]*)>$/i);
      if (!m) return;                                  // comments, doctypes, junk: dropped
      const closing = !!m[1];
      const name = m[2].toLowerCase();
      const attrs = m[3] || "";
      if (name === "script" || name === "style") {
        /* A self-closed "<script/>" opens nothing — without this check
           the rest of the note would be swallowed as script content. */
        if (!closing && !/\/\s*$/.test(attrs)) skipDepth++;
        else if (closing) skipDepth = Math.max(0, skipDepth - 1);
        return;
      }
      if (skipDepth) return;
      if (name === "br") { if (!closing) out.push("<br>"); return; }
      if (name === "hr") { if (!closing) { closeTo("p"); out.push("<hr>"); } return; }
      if (name === "div" || name === "p") {
        if (closing) { closeTo("p"); return; }
        closeTo("p");
        open(name, "p");
        return;
      }
      if (INLINE[name]) {
        const to = INLINE[name];
        if (closing) closeTo(to);
        else if (!stack.some((e) => e.to === to)) { ensurePara(); open(name, to); }
        return;
      }
      if (name === "span") {
        /* Some browsers carry bold/italic/underline/highlight as a
           styled span instead of a tag. Each becomes its tag; a
           highlight (background) wins when several are present, and
           a span with none of them is transparent. */
        if (closing) { closeTo("span"); return; }
        const style = attrs.toLowerCase();
        const as = /background/i.test(style) ? "mark"
          : /font-weight\s*:\s*(bold|[6-9]00)/.test(style) ? "strong"
          : /font-style\s*:\s*italic/.test(style) ? "em"
          : /text-decoration[^;]*underline/.test(style) ? "u" : null;
        if (as && !stack.some((e) => e.from === "span" && e.to === as)) { ensurePara(); open("span", as); }
        return;
      }
      /* Table row groups are transparent: rows carry the structure. */
      if (name === "thead" || name === "tbody" || name === "tfoot") return;
      if (BLOCKS[name]) {
        if (closing) { closeTo(name === "li" ? "li" : BLOCKS[name]); return; }
        if ((name === "th" || name === "td") && !stack.some((e) => e.to === "tr")) return;
        if (name === "tr" && !stack.some((e) => e.to === "table")) { open("tr", "p"); return; }
        if (name === "tr") closeTo("tr");
        else if (name === "th" || name === "td") { closeTo("th"); closeTo("td"); }
        if (name === "li") {
          if (!stack.some((e) => e.to === "ul" || e.to === "ol")) { open("li", "p"); return; }
          closeTo("li");
          open("li", "li");
          return;
        }
        closeTo("p");
        /* Lists and tables never nest inside a heading (a browser
           listify inside an H2 would otherwise store that way). */
        if (name === "ul" || name === "ol" || name === "table") { closeTo("h2"); closeTo("h3"); }
        if (name === "h2" || name === "h3" || name === "blockquote") { closeTo("h2"); closeTo("h3"); closeTo("blockquote"); }
        open(name, BLOCKS[name]);
        return;
      }
      /* Everything else (a, img, font, table, …): tag dropped, text kept. */
    });
    while (stack.length) out.push("</" + stack.pop().to + ">");
    return out.join("")
      .replace(/^(<p>(?:<br>|\s)*<\/p>)+/, "")
      .replace(/(<p>(?:<br>|\s)*<\/p>)+$/, "")
      .slice(0, MAX_BODY);
  }

  /* Inline light-markdown → the allowed subset, on already-escaped text. */
  function inlineText(escaped) {
    return escaped
      .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
      .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
      .replace(/__([^_]+)__/g, "<strong>$1</strong>")
      .replace(/==([^=]+)==/g, "<mark>$1</mark>")
      .replace(/~~([^~]+)~~/g, "<u>$1</u>")
      .replace(/(^|[^*])\*([^*\n]+)\*/g, "$1<em>$2</em>")
      .replace(/(^|[^_])_([^_\n]+)_/g, "$1<em>$2</em>")
      .replace(/`([^`]+)`/g, "$1");
  }

  /* An AI answer → note HTML. Headings, quotes, lists and rules keep
     their shape; wrapped plain lines join into one paragraph; every
     word is escaped before any tag is added, so a paste-back can
     never smuggle markup in. */
  function noteTextToHtml(text) {
    const raw = String(text || "").replace(/\r\n?/g, "\n")
      .replace(/```[a-z]*\n?/gi, "").replace(/```/g, "");
    const lines = raw.split("\n");
    const html = [];
    let para = [];
    let list = null;      // "ul" | "ol" | null
    let quote = [];
    const flushPara = () => {
      if (!para.length) return;
      html.push("<p>" + inlineText(escapeText(para.join(" ").trim())) + "</p>");
      para = [];
    };
    const flushList = () => { if (list) { html.push("</" + list + ">"); list = null; } };
    const flushQuote = () => {
      if (!quote.length) return;
      html.push("<blockquote><p>" + inlineText(escapeText(quote.join(" ").trim())) + "</p></blockquote>");
      quote = [];
    };
    const flushAll = () => { flushPara(); flushList(); flushQuote(); };
    const splitCells = (s) => s.trim().replace(/^\|/, "").replace(/\|$/, "").split("|").map((c) => c.trim());
    const isTableSep = (s) => /^\|?[\s:|-]+$/.test(s) && s.includes("---");
    for (let li = 0; li < lines.length; li++) {
      const t = lines[li].trim();
      if (!t) { flushAll(); continue; }
      /* A markdown table — Wrong | Correct is the shape grammar notes
         live on. Header row, --- separator, then pipe rows. */
      if (t.includes("|") && li + 1 < lines.length && isTableSep(lines[li + 1].trim())) {
        flushAll();
        const head = splitCells(t);
        const rows = [];
        let ni = li + 2;
        while (ni < lines.length && lines[ni].trim().startsWith("|")) { rows.push(splitCells(lines[ni].trim())); ni++; }
        html.push("<table><thead><tr>" + head.map((c) => "<th>" + inlineText(escapeText(c)) + "</th>").join("") + "</tr></thead><tbody>" +
          rows.map((r) => "<tr>" + r.map((c) => "<td>" + inlineText(escapeText(c)) + "</td>").join("") + "</tr>").join("") +
          "</tbody></table>");
        li = ni - 1;
        continue;
      }
      const heading = t.match(/^(#{1,3})\s+(.*)$/);
      const bullet = t.match(/^[-*•]\s+(.*)$/);
      const numbered = t.match(/^\d+[.)]\s+(.*)$/);
      if (/^(-{3,}|\*{3,}|_{3,})$/.test(t)) { flushAll(); html.push("<hr>"); continue; }
      if (heading) {
        flushAll();
        const tag = heading[1].length === 1 ? "h2" : "h3";
        html.push("<" + tag + ">" + inlineText(escapeText(heading[2].trim())) + "</" + tag + ">");
        continue;
      }
      if (/^>\s?/.test(t)) {
        flushPara(); flushList();
        quote.push(t.replace(/^>\s?/, ""));
        continue;
      }
      if (bullet || numbered) {
        flushPara(); flushQuote();
        const want = bullet ? "ul" : "ol";
        if (list !== want) { flushList(); html.push("<" + want + ">"); list = want; }
        html.push("<li>" + inlineText(escapeText((bullet || numbered)[1].trim())) + "</li>");
        continue;
      }
      flushList(); flushQuote();
      para.push(t);
    }
    flushAll();
    return sanitizeNoteHtml(html.join(""));
  }

  /* Stored body → readable lines: block ends become line breaks,
     inline tags vanish, entities come back to characters. */
  function notePlainText(body) {
    const withBreaks = String(body || "")
      .replace(/<br\s*\/?>/gi, "\n")
      .replace(/<\/(p|h2|h3|li|blockquote|ul|ol|td|th|tr|table)>/gi, "\n")
      .replace(/<\/(?:strong|em|u|mark)>/gi, "")
      .replace(/<(?:hr)[^>]*>/gi, "\n")
      .replace(/<[^>]+>/g, "");
    return decodeEntities(withBreaks)
      .split("\n")
      .map((l) => l.replace(/\s+/g, " ").trim())
      .join("\n")
      .replace(/\n{3,}/g, "\n\n")
      .trim();
  }

  /* Block lines join with a middle dot, so a heading on the shelf
     still reads as its own line instead of run-on prose. */
  const noteExcerpt = (body, n) => {
    const t = notePlainText(body).split("\n")
      .map((l) => l.replace(/\s+/g, " ").trim())
      .filter(Boolean).join(" · ");
    const max = n || 140;
    return t.length > max ? t.slice(0, max - 1).trimEnd() + "…" : t;
  };

  const noteIsEmpty = (body) => !notePlainText(body);

  VS.noteSanitize = sanitizeNoteHtml;
  VS.noteTextToHtml = noteTextToHtml;
  VS.notePlainText = notePlainText;
  VS.noteExcerpt = noteExcerpt;
  VS.noteIsEmpty = noteIsEmpty;
})();
