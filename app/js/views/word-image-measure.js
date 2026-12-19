/* views/word-image-measure.js — the Card studio's measuring half:
   formats, papers, focus colours, text wrapping and the sheet layout
   (every block measured before it is painted). Split from
   views/word-image.js in the 2026-12-09 reorganization; the drawing
   half is word-image-draw.js and the screen itself stays in
   word-image.js. Loaded lazily with the studio (see app.js LAZY). */
(function () {
  "use strict";
  const { html, icon } = VS;

  const FORMATS = {
    square: {
      w: 1080, h: 1080, ratio: "1 / 1", label: "Square", large: false,
      desk: 44, pad: 62,
      headerMark: 36, headerName: 23, headerGap: 11,
      noteSize: 31, ruleGap: 14, heroGap: 32,
      wordMax: 142, wordMin: 54, wordLines: 3, wordLh: 1.1,
      accentGap: 12, accentMin: 180, accentMax: 880,
      metaSize: 18, metaGap: 16, ipaSize: 24, metaDot: 8,
      levelSize: 18, levelW: 64, levelH: 42,
      senseSize: 40, senseLh: 1.3, senseLines: 2, senseGap: 14,
      arabicSize: 54, arabicLh: 1.8, arabicLines: 2, arabicGap: 16,
      heroBodyGap: 34,
      /* Quote image (#/quote): the sentence is handwriting, sized by
         fit (largest setting whose lines fit the band), the Arabic
         translation smaller beneath it. quoteMark/quoteName are the
         quote sheet's larger header lockup (paintQuote applies
         them; the word card keeps headerMark/headerName). */
      quoteMax: 106, quoteMin: 46, quoteLines: 6, quoteArabicSize: 48, quoteGap: 36,
      quotePostmark: 70,
      defSize: 40, defLines: 4, defLh: 1.4, defLabelSize: 22,
      exSize: 36, exLines: 3, exLh: 1.4, exLabelSize: 22, exQuote: 46,
      bodyGapDef: 22, bodyScaleMin: 0.62,
      /* Body text keeps one fixed size on every card (2026-12-19 round
         2): it never grows to fill the sheet, and shrink-to-fit only
         ever lowers it. The spare paper stays spare. */
      bodyMax: { 1: 1, 2: 1, 3: 1 },
      footerH: 194, stamp: 194, qr: 172,
      ctaSize: 46, subSize: 20, domainSize: 20,
      ctaGap: 7, subGap: 6, footerTextGap: 32,
      postmark: 46,
    },
    story: {
      w: 1080, h: 1920, ratio: "9 / 16", label: "Story", large: true,
      desk: 52, pad: 100,
      headerMark: 46, headerName: 29, headerGap: 13,
      noteSize: 40, ruleGap: 18, heroGap: 48,
      wordMax: 250, wordMin: 74, wordLines: 4, wordLh: 1.1,
      accentGap: 16, accentMin: 280, accentMax: 960,
      metaSize: 23, metaGap: 20, ipaSize: 31, metaDot: 10,
      levelSize: 22, levelW: 76, levelH: 50,
      senseSize: 60, senseLh: 1.26, senseLines: 2, senseGap: 16,
      arabicSize: 80, arabicLh: 1.8, arabicLines: 3, arabicGap: 22,
      heroBodyGap: 42,
      quoteMax: 150, quoteMin: 62, quoteLines: 9, quoteArabicSize: 68, quoteGap: 48,
      quotePostmark: 76,
      defSize: 52, defLines: 6, defLh: 1.4, defLabelSize: 28,
      exSize: 48, exLines: 4, exLh: 1.4, exLabelSize: 28, exQuote: 58,
      bodyGapDef: 34, bodyScaleMin: 0.64,
      /* Fixed body size, as on Square (2026-12-19 round 2): the story
         no longer grows its text to fill the page. */
      bodyMax: { 1: 1, 2: 1, 3: 1 },
      /* The story's closing sits 104px above the content edge: TikTok and
         Reels lay their caption bar over the bottom of a 9:16 frame, so
         the stamp, postmark and closing lines keep a ~10% bottom margin
         instead of riding the sheet's edge. Square keeps the edge: its
         inset is already ~10% on every side. */
      footLift: 104,
      footerH: 290, stamp: 290, qr: 232,
      ctaSize: 60, subSize: 24, domainSize: 23,
      ctaGap: 9, subGap: 8, footerTextGap: 48,
      postmark: 68,
    },
  };

  /* A sheet of paper is the material in both themes. Light is warm ivory
     on a linen desk; Night is a dark notebook page under a lamp, with an
     ivory stamp that reads as a real sticker. The theme is deliberately
     quiet: one accent (the marker) does the expressive work.
     Canvas twin (2026-12-15): canvas cannot read CSS vars, so THEMES and
     ACCENTS below are the single canvas palette. The --studio-* tokens in
     tokens.css carry the same desk colours for the surrounding UI (night
     desk #0b0f17, paper #fbf7ed) — retune both sides together. */
  const THEMES = {
    paper: {
      night: false,
      desk: "#d7d1c4",
      deskLight: "rgba(255,255,255,.10)",
      deskDark: "rgba(74,62,40,.12)",
      deskVignette: "rgba(48,39,20,.18)",
      shadow: "rgba(38,30,16,.30)",
      paper: "#fbf7ed",
      paperHigh: "#fffdf6",
      paperLow: "#f4eee0",
      edge: "rgba(40,32,18,.18)",
      laid: "rgba(62,50,30,.020)",
      grainDark: "rgba(62,50,30,.06)",
      grainLight: "rgba(255,255,255,.34)",
      ink: "#1c2433",
      ink2: "#4c5565",
      ink3: "#5a616e",
      labelInk: "#565d6a",
      hair: "#d8cfbd",
      brand: "#2b48d6",
      logoTile: "#2b48d6",
      logoMark: "#ffe066",
      logoOn: "#ffffff",
      postmark: "rgba(158,80,70,.8)",
      stamp: "#fffdf6",
      stampEdge: "rgba(28,36,51,.20)",
      qrInk: "#141b2d",
    },
    night: {
      night: true,
      desk: "#0b0f17",
      deskLight: "rgba(255,255,255,.025)",
      deskDark: "rgba(0,0,0,.22)",
      deskVignette: "rgba(0,0,0,.38)",
      shadow: "rgba(0,0,0,.55)",
      paper: "#1b2230",
      paperHigh: "#202838",
      paperLow: "#161c29",
      edge: "rgba(0,0,0,.46)",
      laid: "rgba(238,233,220,.022)",
      grainDark: "rgba(0,0,0,.10)",
      grainLight: "rgba(255,255,255,.045)",
      ink: "#f1ecdf",
      ink2: "#c6ccd8",
      ink3: "#9aa2b1",
      labelInk: "#aeb6c4",
      hair: "#384254",
      brand: "#9aabff",
      logoTile: "#3d5bf0",
      logoMark: "#ffe066",
      logoOn: "#ffffff",
      postmark: "rgba(238,176,158,.68)",
      stamp: "#f2ecdc",
      stampEdge: "rgba(0,0,0,.24)",
      qrInk: "#10151f",
    },
  };

  const ACCENTS = {
    highlighter: { paper: "#f5d94f", night: "#f7d76b" },
    ink: { paper: "#0f5fc8", night: "#9aabff" },
  };

  /* The headword is Fraunces Bold (2026-12-19, superseding the
     2026-12-14 Bricolage choice): the card is read downsized on a phone
     feed, and a bold serif's thick strokes stay legible there where a
     display sans thins into the paper; its soft curves also sit with
     Caveat's hand and the cream sheet instead of against them. Long
     phrases stay separate because chooseWord wraps and sizes them to
     the measure, not because the face is upright. Atkinson remains
     the reading voice — sense, labels, definition, example and footer
     — so the card and the app share one Latin face. Caveat writes
     only the asides a person would add by hand ("a word for you",
     "Keep this word."). Aref Ruqaa is the learner's Arabic meaning
     line, as it was on the desk; IBM Plex Sans Arabic still carries
     Arabic that turns up inside an English field. Noto Serif keeps
     the IPA, which Atkinson does not cover. */
  const FACE = {
    head: "'Fraunces', 'Newsreader', 'Noto Serif', Georgia, serif",
    body: "'Atkinson Hyperlegible Next', 'Segoe UI', system-ui, sans-serif",
    quote: "'Newsreader', 'Noto Serif', Georgia, serif",
    hand: "'Caveat', 'Instrument Serif', 'Noto Serif', cursive",
    arabic: "'Amiri', 'IBM Plex Sans Arabic', 'Segoe UI', Tahoma, serif",
    arabicHand: "'Aref Ruqaa', 'IBM Plex Sans Arabic', 'Segoe UI', Tahoma, sans-serif",
    quoteArabic: "'Playpen Sans Arabic', 'Aref Ruqaa', 'IBM Plex Sans Arabic', 'Segoe UI', Tahoma, sans-serif",
    quoteHand: "'Caveat', 'Playpen Sans Arabic', 'IBM Plex Sans Arabic', 'Instrument Serif', 'Noto Serif', cursive",
    arabicReading: "'IBM Plex Sans Arabic', 'Segoe UI', Tahoma, sans-serif",
    label: "'Atkinson Hyperlegible Next', 'Segoe UI', system-ui, sans-serif",
    ipa: "'Noto Serif', 'Doulos SIL', Georgia, serif",
    display: "'Atkinson Hyperlegible Next', 'Segoe UI', system-ui, sans-serif",
    mark: "'Atkinson Hyperlegible Next', 'Atkinson Hyperlegible', 'Segoe UI', system-ui, sans-serif",
  };

  const headFont = (size) => `700 ${size}px ${FACE.head}`;

  /* Headword spacing, canvas only (2026-12-19 rounds 2/11): a single
     word is tracked −2% so the large serif reads as one held word;
     a phrase is tracked only −1% and gains word spacing by length
     (0.08em for two words, 0.12em for three or more), so its words
     stay visibly separate ("address a god" never collapses to one
     blob) while the phrase still holds together. This is the
     exported artifact's display exception — the app UI keeps the
     no-negative-tracking rule (docs/design/tokens-and-type.md) — and
     measurement and painting share this one function. */
  const HEAD_TRACK_SINGLE = -0.02;
  const HEAD_TRACK_PHRASE = -0.01;
  function headSpacing(text, size) {
    const words = String(text || "").trim().split(/\s+/).filter(Boolean).length;
    const trackEm = words >= 2 ? HEAD_TRACK_PHRASE : HEAD_TRACK_SINGLE;
    /* Word spacing by phrase length: a two-word phrase needs only a
       breath more air (0.08em); longer phrases open to 0.12em so
       they never read as one word — without going so wide the
       phrase falls apart. */
    const wsEm = words >= 3 ? 0.12 : words === 2 ? 0.08 : 0;
    return {
      track: px(trackEm * size),
      wordSpacing: px(wsEm * size),
    };
  }

  const px = (n) => Math.round(n * 100) / 100;
  const clip = (v, n) => String(v == null ? "" : v).replace(/\s+/g, " ").trim().slice(0, n);

  /* Direction follows the letters that carry the sentence, not the
     first Arabic word inside an English example. A field is RTL only
     when Arabic letters outnumber Latin ones, so an English sentence
     quoting one Arabic word keeps its LTR reading while a pure
     translation is set RTL. */
  const ARABIC_RE = /[\u0590-\u08FF]/;
  const rtl = (t) => {
    const s = String(t || "");
    let ar = 0;
    let la = 0;
    for (const ch of s) {
      if (ARABIC_RE.test(ch)) ar++;
      else if (/[A-Za-z]/.test(ch)) la++;
    }
    if (ar || la) return ar > la;
    return !!(VS.ui && VS.ui.textDir && VS.ui.textDir(s) === "rtl");
  };

  /* Typographic baseline inside a line box, from the font's own
     metrics. Centring the ink this way keeps one-line headings and
     multi-line paragraphs on the same optical rhythm. */
  function baseline(ctx, size, lh, sample) {
    /* The sample must belong to the drawn face: Aref Ruqaa has no Latin
       letters, so measuring "Hxgy" there would take the fallback font's
       metrics and centre the Arabic line wrong. */
    const m = ctx.measureText(sample || "Hxgy");
    const a = m.fontBoundingBoxAscent;
    const d = m.fontBoundingBoxDescent;
    if (a && d != null) return (lh - (a + d)) / 2 + a;
    return lh ? lh * 0.5 + size * 0.34 : size * 0.86;
  }
  const WEAK_BREAK = new Set(["a", "an", "the", "and", "or", "but", "for", "of", "to", "in", "on", "at", "by", "with", "without", "from", "as", "until", "than", "that", "this", "these", "those", "is", "are", "was", "were", "be", "been", "being", "it", "its", "his", "her", "their", "our", "your", "my"]);
  const WEAK_START = new Set(["and", "or", "but", "nor", "yet", "so"]);

  /* A stable grain: the same note must look the same on every redraw,
     and paper noise must never flicker when the learner changes theme. */
  function rng(seed) {
    let s = seed;
    return function () {
      s |= 0; s = s + 0x6D2B79F5 | 0;
      let t = Math.imul(s ^ s >>> 15, 1 | s);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }

  function themeColors(theme, accent) {
    const base = THEMES[theme] || THEMES.paper;
    const chosen = ACCENTS[accent] || ACCENTS.highlighter;
    return Object.assign({}, base, { accent: chosen[theme] || chosen.paper, accentName: accent });
  }

  /* ── Canvas primitives ─────────────────────────────────────────── */

  function rrect(ctx, x, y, w, h, r) {
    const rr = Math.max(0, Math.min(r, w / 2, h / 2));
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.arcTo(x + w, y, x + w, y + h, rr);
    ctx.arcTo(x + w, y + h, x, y + h, rr);
    ctx.arcTo(x, y + h, x, y, rr);
    ctx.arcTo(x, y, x + w, y, rr);
    ctx.closePath();
  }

  function wrap(ctx, text, maxW) {
    const words = String(text || "").replace(/\s+/g, " ").trim().split(" ").filter(Boolean);
    const lines = [];
    const arabic = rtl(text);
    let line = "";
    let hyphenated = false;
    for (const word of words) {
      const next = line ? line + " " + word : word;
      if (line && ctx.measureText(next).width > maxW) { lines.push(line); line = word; }
      else line = next;

      /* A single word wider than the column is broken with a hyphen
         instead of being cut off with an ellipsis. Arabic is never
         broken: its letters join and change shape. */
      if (!arabic && line.indexOf(" ") === -1 && ctx.measureText(line).width > maxW) {
        while (line.length > 2 && ctx.measureText(line).width > maxW) {
          let cut = line.length - 1;
          while (cut > 1 && ctx.measureText(line.slice(0, cut) + "-").width > maxW) cut--;
          if (cut < 2) break;
          lines.push(line.slice(0, cut) + "-");
          line = line.slice(cut);
          hyphenated = true;
        }
      }
    }
    if (line) lines.push(line);
    if (!lines.length) return [""];

    /* Short paragraphs read better when their lines are close in width:
       "end of a" / "journey." is a lonely last line, "end of" /
       "a journey." is not. Two and three line settings are cheap enough
       to try every break. */
    if (!hyphenated && lines.length >= 2 && lines.length <= 3 && words.length > lines.length) {
      const balanced = balanceWrap(ctx, words, maxW, lines.length, arabic);
      if (balanced) return balanced;
    }
    return lines;
  }

  function balanceWrap(ctx, words, maxW, count, arabic) {
    const n = words.length;
    if (count < 2 || n <= count) return null;
    if (count === 3 && n > 24) return null;
    let best = null;
    let bestScore = Infinity;
    const consider = (cuts) => {
      const parts = [];
      let start = 0;
      for (const cut of cuts) {
        parts.push(words.slice(start, cut).join(" "));
        start = cut;
      }
      parts.push(words.slice(start).join(" "));
      const widths = parts.map((p) => ctx.measureText(p).width);
      if (widths.some((w) => w > maxW + 0.5)) return;
      let weak = 0;
      for (const cut of cuts) {
        if (arabic) continue;
        if (WEAK_BREAK.has(words[cut - 1].toLowerCase())) weak++;
        if (WEAK_START.has(words[cut].toLowerCase())) weak++;
      }

      /* A short first line is a broken opening, not a stylish rag; a
         short last line is ordinary. Penalise the opening harder than
         the spread so "The chance / occurrence of a happy / …" loses
         to a setting whose first line carries its weight. */
      const firstShort = Math.max(0, maxW * 0.55 - widths[0]);
      const lastShort = Math.max(0, maxW * 0.22 - widths[widths.length - 1]) * 0.5;
      const score = Math.max(...widths) - Math.min(...widths)
        + weak * maxW * 0.2 + firstShort * 1.5 + lastShort;
      if (score < bestScore) { bestScore = score; best = parts; }
    };
    if (count === 2) {
      for (let a = 1; a < n; a++) consider([a]);
    } else {
      for (let a = 1; a < n - 1; a++) {
        for (let b = a + 1; b < n; b++) consider([a, b]);
      }
    }
    return best;
  }

  /* Balanced wrapping for four or more lines (the quote sentence):
     a small DP over break positions minimising squared slack, the
     first line weighted harder (a short opening reads broken), the
     last lighter (a short close is ordinary), with the same weak
     break/start penalties as balanceWrap. The word card's reading
     blocks keep their proven 2–3 line enumeration above. */
  function balanceWrapDP(ctx, words, maxW, count, arabic) {
    const n = words.length;
    if (count < 4 || n <= count) return null;
    const spaceW = ctx.measureText(" ").width;
    const ww = words.map((w) => ctx.measureText(w).width);
    const widthOf = (i, j) => {
      let w = 0;
      for (let k = i; k < j; k++) w += ww[k] + (k > i ? spaceW : 0);
      return w;
    };
    const lineCost = (i, j, k) => {
      const w = widthOf(i, j);
      if (w > maxW + 0.5 && j - i > 1) return Infinity;
      const slack = Math.max(0, maxW - w);
      let cost = slack * slack * (i === 0 ? 1.5 : 1) * (k === count ? 0.5 : 1);
      if (!arabic && k < count) {
        if (WEAK_BREAK.has(words[j - 1].toLowerCase())) cost += maxW * maxW * 0.04;
        if (WEAK_START.has(words[j].toLowerCase())) cost += maxW * maxW * 0.04;
      }
      return cost;
    };
    let prev = new Array(n + 1).fill(Infinity);
    prev[0] = 0;
    const parents = [];
    for (let k = 1; k <= count; k++) {
      const cur = new Array(n + 1).fill(Infinity);
      const par = new Array(n + 1).fill(-1);
      for (let i = k; i <= n - (count - k); i++) {
        for (let j = k - 1; j < i; j++) {
          if (!isFinite(prev[j])) continue;
          const c = prev[j] + lineCost(j, i, k);
          if (c < cur[i]) { cur[i] = c; par[i] = j; }
        }
      }
      parents[k] = par;
      prev = cur;
    }
    if (!isFinite(prev[n])) return null;
    const parts = [];
    let end = n;
    for (let k = count; k >= 1; k--) {
      const start = parents[k][end];
      if (start < 0) return null;
      parts.unshift(words.slice(start, end).join(" "));
      end = start;
    }
    return parts;
  }

  /* No widow line: if the last line carries under half the longest
     line's width, borrow the previous line's last word down to it
     (the same rescue measureLines applies to reading blocks). A
     hyphenated break never lends its word. */
  function fixWidow(ctx, lines, maxW) {
    if (!lines || lines.length < 2) return lines;
    const last = lines[lines.length - 1];
    if (!last || !last.trim()) return lines;
    const widths = lines.map((l) => ctx.measureText(l).width);
    const maxLineW = Math.max(...widths);
    if (!maxLineW || widths[widths.length - 1] >= maxLineW * 0.5) return lines;
    const prevWords = lines[lines.length - 2].split(/\s+/).filter(Boolean);
    if (prevWords.length < 2) return lines;
    if (lines[lines.length - 2].trim().endsWith("-")) return lines;
    const candLast = prevWords[prevWords.length - 1] + " " + last;
    if (ctx.measureText(candLast).width > maxW) return lines;
    const out = lines.slice();
    out[out.length - 2] = prevWords.slice(0, -1).join(" ");
    out[out.length - 1] = candLast;
    return out;
  }

  /* Display punctuation: no space before sentence punctuation
     (Latin or Arabic) in drawn text — "لتحت ." becomes "لتحت.".
     Stored text is untouched; this only cleans what is painted. */
  function stripSpaceBeforePunct(text) {
    const PUNCT = new Set([0x2c, 0x2e, 0x3a, 0x21, 0x3f, 0x060c, 0x061b, 0x061f]);
    const s = String(text || "");
    let out = "";
    for (let i = 0; i < s.length; i++) {
      const ch = s[i];
      if ((ch === " " || ch === "\t") && out) {
        let j = i + 1;
        while (j < s.length && (s[j] === " " || s[j] === "\t")) j++;
        if (j < s.length && PUNCT.has(s.charCodeAt(j))) continue;
      }
      out += ch;
    }
    return out;
  }

  function clampLines(ctx, lines, maxLines, maxW) {
    if (lines.length <= maxLines) return lines;
    const kept = lines.slice(0, maxLines);
    let last = kept[kept.length - 1];
    while (last.length > 1 && ctx.measureText(last + "…").width > maxW) last = last.slice(0, -1);
    kept[kept.length - 1] = last.replace(/[\s,;:.!?—–-]+$/, "") + "…";
    return kept;
  }

  /* A single word on the last line is a widow, and a note should not
     end on one. Borrow the last word of the previous line when it fits;
     the line count never changes, the paragraph just ends with weight. */
  function keepLastLine(ctx, lines, maxW) {
    if (lines.length < 2) return lines;
    const last = lines[lines.length - 1];
    if (last.includes(" ")) return lines;
    const prev = lines[lines.length - 2].split(" ");
    if (prev.length < 2) return lines;
    const moved = prev[prev.length - 1] + " " + last;
    if (ctx.measureText(moved).width > maxW) return lines;
    prev.pop();
    return lines.slice(0, -2).concat([prev.join(" "), moved]);
  }

  /* ── Measurement ───────────────────────────────────────────────── */

  function wordOptions(ctx, text, F, maxW, maxH) {
    const out = [];
    /* The serif hero's spacing comes from headSpacing (single word
       −2%; phrase −1% plus .15em word spacing): measured here and
       painted from the same values, so widths, wrapping and the
       marker's reach all agree with what is drawn. */
    const metrics = (lines, size, lh) => {
      const base = baseline(ctx, size, lh);
      const last = ctx.measureText(lines[lines.length - 1] || "");
      const inkDescent = Math.max(0, last.actualBoundingBoxDescent || 0);
      const sp = headSpacing(text, size);
      return {
        baseline: base,
        inkDescent,
        font: headFont(size),
        track: sp.track,
        wordSpacing: sp.wordSpacing,
        h: base + (lines.length - 1) * lh + inkDescent + F.accentGap,
      };
    };
    for (let size = F.wordMax; size >= F.wordMin; size -= 2) {
      ctx.font = headFont(size);
      const sp = headSpacing(text, size);
      ctx.letterSpacing = `${sp.track}px`;
      ctx.wordSpacing = `${sp.wordSpacing}px`;
      const lines = wrap(ctx, text, maxW);
      const widths = lines.map((l) => ctx.measureText(l).width);
      const lh = size * F.wordLh;
      const m = metrics(lines, size, lh);
      if (lines.length <= F.wordLines
        && Math.max(...widths, 0) <= maxW + 0.5
        && m.h <= maxH + 0.5) {
        out.push({ size, lines, widths, lh, ...m });
      }
    }
    ctx.letterSpacing = "0px";
    ctx.wordSpacing = "0px";

    if (!out.length) {
      const size = F.wordMin;
      ctx.font = headFont(size);
      const sp = headSpacing(text, size);
      ctx.letterSpacing = `${sp.track}px`;
      ctx.wordSpacing = `${sp.wordSpacing}px`;
      const lines = clampLines(ctx, wrap(ctx, text, maxW), F.wordLines, maxW);
      const widths = lines.map((l) => ctx.measureText(l).width);
      const lh = size * F.wordLh;
      const m = metrics(lines, size, lh);
      ctx.letterSpacing = "0px";
      ctx.wordSpacing = "0px";
      out.push({ size, lines, widths, lh, ...m });
    }
    return out;
  }

  function chooseWord(ctx, text, F, maxW, maxH) {
    /* Options run from largest to smallest. A long phrase gains
       presence from the largest setting that fits, but not at the cost
       of a stub line or a broken two-word phrase. */
    const options = wordOptions(ctx, text, F, maxW, maxH);
    const fits = options.filter((o) => o.h <= maxH + 0.5);
    if (!fits.length) return options[options.length - 1];

    const words = String(text || "").trim().split(/\s+/).filter(Boolean).length;
    if (words <= 2) {
      const oneLine = fits.find((o) => o.lines.length === 1);
      if (oneLine) return oneLine;
    }
    if (words === 1) {
      const minLines = Math.min(...fits.map((o) => o.lines.length));
      return fits.find((o) => o.lines.length === minLines) || fits[0];
    }

    /* A line carrying less than half the measure reads as a stub:
       "Take something for granted" should stay on two lines rather
       than earn a third that holds only "for" or "granted". */
    const roomy = fits.filter((o) => o.lines.length === 1
      || Math.min(...o.widths) >= maxW * 0.42);
    return (roomy.length ? roomy : fits)[0];
  }

  function measureLines(ctx, text, maxW, size, lh, maxLines, font, weight) {
    if (!text) return null;
    const dir = rtl(text);
    const useFont = dir ? FACE.arabicReading : font;
    const useWeight = dir ? 400 : weight;
    let s = dir ? size * 1.06 : size;
    let fontSpec = `${useWeight} ${s}px ${useFont}`;
    ctx.font = fontSpec;
    let raw = wrap(ctx, text, maxW);
    let lines = clampLines(ctx, raw, maxLines, maxW);
    const clipped = raw.length > maxLines;
    if (!clipped && !raw.some((l) => /-$/.test(l))) lines = keepLastLine(ctx, lines, maxW);

    /* A three-line paragraph whose opening line is half empty reads
       as a broken rag. A setting a few percent smaller often lets the
       first line carry its full share, so try that before accepting. */
    if (!dir && maxLines >= 3 && lines.length === 3 && !raw.some((l) => /-$/.test(l))) {
      if (ctx.measureText(lines[0]).width < maxW * 0.55) {
        for (const k of [0.96, 0.92, 0.88]) {
          const s2 = Math.round(s * k * 100) / 100;
          const f2 = `${useWeight} ${s2}px ${useFont}`;
          ctx.font = f2;
          const raw2 = wrap(ctx, text, maxW);
          if (raw2.length === 3 && ctx.measureText(raw2[0]).width >= maxW * 0.55) {
            s = s2; fontSpec = f2; raw = raw2; lines = raw2;
            break;
          }
        }
        ctx.font = fontSpec;
      }
    }
    const lhPx = s * lh;
    const base = baseline(ctx, s, lhPx);
    return { text, lines, size: s, lh: lhPx, baseline: base, h: lines.length * lhPx, font: fontSpec, rtl: dir, clipped };
  }

  /* Unicode property escapes keep every Arabic-script literal out of the
     app: this file may not carry a single Arabic character (R2). */
  const AR_MARK = /\p{M}/u;

  /* Arabic is cut by code point, never by byte or by UTF-16 unit, and a
     combining mark is never left hanging at the cut. */
  function clampArabic(ctx, lines, maxLines, maxW) {
    if (lines.length <= maxLines) return { lines, clipped: false };
    const kept = lines.slice(0, maxLines);
    const chars = Array.from(kept[kept.length - 1]);
    let out = chars.join("");
    while (chars.length > 1 && ctx.measureText(out + "…").width > maxW) {
      chars.pop();
      while (chars.length > 1 && AR_MARK.test(chars[chars.length - 1])) chars.pop();
      out = chars.join("");
    }
    kept[kept.length - 1] = out.replace(/[\s\p{P}]+$/u, "") + "…";
    return { lines: kept, clipped: true };
  }

  /* The learner's Arabic meaning is its own block, never a Latin field
     that happens to carry Arabic: forced RTL, letter-spacing 0
     always (tracking breaks the joining), and 1.8 leading so its
     long ascenders, dots, maddas and harakat never touch the line
     above. Faces per round 11 below.
     Round 2 (2026-12-19): when the gloss carries more than one
     translation, the first is the main meaning at full size and the
     rest follow smaller and lighter, so the eye lands on one Arabic
     answer first. Separators are the Arabic comma, a Latin comma, or
     a spaced dash — the dash never prints. The rest rides on the
     main line's baseline when it fits beside it, stacked below only
     when it must. A lone short word (no spaces, at most five
     letters) is set a quarter again as large: one small word should
     not whisper under a large English headword. */
  function measureArabic(ctx, text, maxW, size, lh, maxLines, opts) {
    if (!text) return null;
    const rawText = String(text).trim();
    /* The Arabic comma by code point: an escape or a literal here
       would read as an Arabic-script literal to the R2 gate. */
    let commaAt = -1;
    for (let i = 0; i < rawText.length; i++) {
      const c = rawText.charCodeAt(i);
      if (c === 0x2c || c === 0x060c) { commaAt = i; break; }
    }
    const dashMatch = rawText.match(/\s[-\u2013\u2014]\s/);
    const dashAt = dashMatch ? dashMatch.index : -1;
    /* A long gloss is a sentence, not a translation list: split by
       comma there would bold-and-shrink its second clause for no
       reason. Eight words is the list ceiling; beyond it the whole
       text sets at one weight. */
    const totalWords = rawText.split(/\s+/).filter(Boolean).length;
    let cutAt = totalWords > 8 ? -1 : commaAt;
    let cutLen = 1;
    if (totalWords <= 8 && dashAt >= 0 && (cutAt < 0 || dashAt < cutAt)) {
      cutAt = dashAt;
      cutLen = dashMatch[0].length;
    }
    let mainText = cutAt > 0 ? rawText.slice(0, cutAt).trim() : rawText;
    let altText = cutAt > 0 ? rawText.slice(cutAt + cutLen).trim() : "";
    if (!altText) {
      let m = rawText;
      for (;;) {
        const t = m.replace(/\s+$/, "");
        if (t.endsWith(",") || t.endsWith(String.fromCharCode(0x060c))) m = t.slice(0, -1);
        else { m = t; break; }
      }
      mainText = m.trim() || rawText;
      altText = "";
    }
    const single = !/\s/.test(mainText) && Array.from(mainText).length <= 5;
    const mainSize = single ? size * 1.25 : size;
    const altSize = altText ? Math.round(size * 0.8) : 0;
    /* Further translations join with the Arabic comma, whatever
       separator the stored gloss used (round 4): a spaced dash
       further along the gloss becomes one, never printed as a dash.
       The painter adds the comma after the main meaning (draw.js),
       so its width is reserved here. */
    if (altText) {
      altText = altText.replace(/\s[-\u2013\u2014]\s/g, " " + String.fromCharCode(0x060c) + " ");
    }
    mainText = stripSpaceBeforePunct(mainText);
    if (altText) altText = stripSpaceBeforePunct(altText);
    const commaW = altText ? Math.round(mainSize * 0.3) : 0;

    /* Faces (round 11): the word card's main meaning is Amiri Bold
       (Naskh: dictionary-clear even downsized, and it carries
       tanwin without crowding), falling back to Ruqaa only for a
       gloss of one or two words, where its hand character matters
       more than its cramped joins. The quote sheet passes its own
       face (Playpen Sans Arabic) and weights. Arabic is never
       letter-tracked here — that is what breaks its joining. */
    const mainWords = mainText.split(/\s+/).filter(Boolean).length;
    const face = (opts && opts.face) || (mainWords <= 2 ? FACE.arabicHand : FACE.arabic);
    const mainWeight = (opts && opts.mainWeight != null) ? opts.mainWeight : (face === FACE.arabicHand ? 400 : 700);
    const altWeight = (opts && opts.altWeight != null) ? opts.altWeight : 400;
    const singleLh = (opts && opts.singleLh != null) ? opts.singleLh : (face === FACE.arabic ? 1.5 : 1.35);
    /* At most two translations share a line: with three or more the
       rest stack under the main meaning instead of riding beside it. */
    const manyAlt = !!altText && (altText.includes(",") || altText.includes(String.fromCharCode(0x060c)));
    const altLinesMax = manyAlt ? 2 : 1;

    const measureBlock = (t, sz, linesMax, blockMaxW, weight) => {
      const limit = blockMaxW || maxW;
      const font = `${weight} ${sz}px ${face}`;
      ctx.save();
      ctx.direction = "rtl";
      ctx.textAlign = "right";
      ctx.font = font;
      ctx.letterSpacing = "0px";
      ctx.wordSpacing = "0px";
      const raw = fixWidow(ctx, wrap(ctx, t, limit), limit);
      const w = raw.reduce((m, l) => Math.max(m, ctx.measureText(l).width), 0);
      const cut = clampArabic(ctx, raw, linesMax, limit);
      /* One line needs no second-line leading: a tighter box keeps
         the ascenders clear of the line above without buying height
         nothing uses. */
      const lhPx = sz * (raw.length === 1 ? singleLh : lh);
      const base = baseline(ctx, sz, lhPx, raw[0] || t);
      ctx.restore();
      return {
        lines: cut.lines, lh: lhPx, baseline: base, font, size: sz, w,
        h: cut.lines.length * lhPx, clipped: cut.clipped,
      };
    };

    const main = measureBlock(mainText, mainSize, maxLines, altText ? maxW - commaW : maxW, mainWeight);
    const alt = altText ? measureBlock(altText, altSize, altLinesMax, maxW, altWeight) : null;
    const altGap = alt ? Math.round(mainSize * 0.3) : 0;
    /* Beside the main line when both fit on one: the smaller setting
       shares the main baseline, to its left (RTL order preserved),
       and costs the sheet no height at all. */
    let altInline = false;
    let altOffset = 0;
    if (alt && !manyAlt && main.lines.length === 1 && alt.lines.length === 1) {
      const gapX = Math.round(mainSize * 0.35);
      if (main.w + commaW + gapX + alt.w <= maxW) {
        altInline = true;
        altOffset = main.w + commaW + gapX;
      }
    }
    return {
      text: rawText,
      lines: main.lines,
      altLines: alt ? alt.lines : null,
      altText: alt ? altText : "",
      altInline,
      altOffset,
      size: main.size,
      altSize: alt ? alt.size : 0,
      lh: main.lh,
      altLh: alt ? alt.lh : 0,
      baseline: main.baseline,
      altBaseline: alt ? alt.baseline : 0,
      altGap,
      single,
      h: main.h + (alt && !altInline ? altGap + alt.h : 0),
      font: main.font,
      altFont: alt ? alt.font : "",
      rtl: true,
      clipped: main.clipped || !!(alt && alt.clipped),
    };
  }

  function measureMeta(ctx, data, F, maxW) {
    const parts = [];
    if (data.type) parts.push({ kind: "type", text: clip(data.type, 24).toLowerCase() });
    if (data.ipa) parts.push({ kind: "ipa", text: clip(data.ipa, 64) });
    if (!parts.length) return null;

    const measure = (list) => {
      let total = 0;
      list.forEach((p, i) => {
        if (p.kind === "type") {
          p.font = `600 ${F.metaSize + 1}px ${FACE.body}`;
          ctx.font = p.font;
          ctx.letterSpacing = `${px(0.02 * F.metaSize)}px`;
          p.w = ctx.measureText(p.text).width;
        } else {
          p.font = `400 ${F.ipaSize}px ${FACE.ipa}`;
          ctx.font = p.font;
          ctx.letterSpacing = "0px";
          p.w = ctx.measureText(p.text).width;
        }
        if (i) total += F.metaDot * 2;
        total += p.w;
      });
      ctx.letterSpacing = "0px";
      return total;
    };

    let list = parts.slice();
    let total = measure(list);
    if (total > maxW && list.length > 1) {
      list = [list[0]];
      total = measure(list);
    }
    if (!list.length) return null;

    let x = 0;
    list.forEach((p, i) => {
      if (i) x += F.metaDot * 2;
      p.x = x;
      x += p.w;
    });
    const h = Math.max(F.metaSize * 1.45, F.ipaSize * 1.3);
    return { parts: list, w: total, h, dot: "·", dotGap: F.metaDot };
  }

  function attachLabel(block, label, labelSize) {
    if (!block) return block;
    const labelH = Math.round(labelSize * 1.35);
    const labelGap = Math.round(labelSize * 0.5);
    block.label = label;
    block.labelSize = labelSize;
    block.labelH = labelH;
    block.labelGap = labelGap;
    block.textTop = labelH + labelGap;
    block.textH = block.h;
    block.h = block.textTop + block.h;
    return block;
  }

  /* ── Layout: one sheet, a written hero, a reading body, a stamped close ── */

  function contentBox(F) {
    const inset = F.desk + F.pad;
    return {
      x: inset, y: inset,
      w: F.w - inset * 2, h: F.h - inset * 2,
      right: F.w - inset, bottom: F.h - inset,
    };
  }

  function layoutHeader(ctx, data, F) {
    const box = contentBox(F);
    const brandH = Math.max(F.headerMark, F.headerName * 1.3);
    const ruleY = box.y + brandH + F.ruleGap;
    const heroY = ruleY + F.heroGap;
    return { box, brandH, brandY: box.y, ruleY, heroY };
  }

  function layoutHero(ctx, data, F, box, heroY, footerY) {
    const empty = !data.definition && !data.example;
    const room = Math.max(0, footerY - heroY - (empty ? 54 : 96));
    const cap = F.wordMax * F.wordLh + F.accentGap;
    const maxWordH = Math.max(
      F.wordMin * F.wordLh + F.accentGap,
      Math.min(cap, room * (empty ? 0.7 : 0.46)),
    );
    const word = chooseWord(ctx, data.word, F, box.w, maxWordH);
    const sense = data.sense
      ? measureLines(ctx, data.sense, box.w, F.senseSize, F.senseLh, F.senseLines, FACE.body, 400)
      : null;
    const levelText = data.level ? clip(data.level, 4).toUpperCase() : "";
    const levelW = levelText ? F.levelW : 0;
    const meta = measureMeta(ctx, data, F, box.w - (levelW ? levelW + 28 : 0));
    const arabic = data.arabic
      ? measureArabic(ctx, data.arabic, box.w, F.arabicSize, F.arabicLh, F.arabicLines)
      : null;

    const top = heroY;
    const wordY = top;
    let y = wordY + word.h;
    const senseY = sense ? y + F.senseGap : 0;
    if (sense) y = senseY + sense.h;

    const factsH = meta ? meta.h : levelW ? F.levelH : 0;
    const metaY = factsH ? y + F.metaGap : 0;
    if (factsH) y = metaY + factsH;

    /* The Arabic meaning closes the headword cluster, under the English
       facts and right-aligned to the same content edge as the sheet's
       note and stamp. It is a line of the note, not a new module. It
       keeps a clear margin above itself (24/30px) so it reads as its
       own unit; a lone short word, set large, sits half that margin
       down, closer to the English word it answers. When the sense is
       missing no hole is reserved for it: everything below simply
       moves up into its place. */
    const arabicGap = arabic && arabic.single && !arabic.altText
      ? Math.round(F.arabicGap * 0.5)
      : F.arabicGap;
    const arabicY = arabic ? y + arabicGap : 0;
    if (arabic) y = arabicY + arabic.h;
    const h = y - top;

    /* The level sits at the end of the facts line, circled by hand, not
       pushed to the far edge of the sheet. */
    const levelX = box.x + (meta ? meta.w + F.levelSize * 1.5 : 0);
    return {
      word, sense, arabic, arabicY, arabicTextTop: arabicY,
      meta, levelText, levelW, levelX, levelH: F.levelH,
      h, top, wordY, senseY, metaY,
    };
  }

  function measureBody(ctx, data, F, scale, includeExample, defLines, exLines) {
    const box = contentBox(F);
    const measureW = Math.round(box.w);
    const def = attachLabel(
      data.definition
        ? measureLines(ctx, data.definition, measureW, F.defSize * scale, F.defLh, defLines || F.defLines, FACE.body, 400)
        : null,
      "the meaning", F.defLabelSize || F.exLabelSize,
    );

    let ex = null;
    if (includeExample && data.example) {
      const quote = F.exQuote * scale;
      /* The quote is ornament, not body: Newsreader italic keeps the
         written voice and avoids a synthetic oblique in the sans. */
      const quoteFont = `italic 400 ${Math.round(quote)}px ${FACE.quote}`;
      ctx.font = quoteFont;
      const quoteW = ctx.measureText("“").width;
      const sample = String(data.example).trim();
      const quoted = /^[“"']/.test(sample) || /[”"']$/.test(sample);
      /* The opening quote hangs in the margin; the closing one is
         measured with the last line, so it can never be orphaned. */
      const closeW = quoted || rtl(sample) ? 0 : ctx.measureText("”").width + quote * 0.02;
      /* The example is a quotation, so it speaks in a quotation's
         voice: Newsreader italic — the app's own example face
         (docs/design/tokens-and-type.md) and the card's quote-mark
         voice — set against the upright Atkinson definition. A
         synthesized oblique of Atkinson would only lean the sans.
         Arabic examples keep their upright Plex via the RTL branch
         in measureLines. */
      ex = measureLines(ctx, data.example, measureW - closeW, F.exSize * scale, F.exLh, exLines || F.exLines, FACE.quote, "italic 400");
      if (ex) {
        ex.quote = quoted || rtl(sample) ? 0 : quote;
        ex.quoteW = quoteW;
        ex.quoteClose = !quoted && !rtl(sample);
        attachLabel(ex, "as in", F.exLabelSize);
      }
    }

    const blocks = [];
    if (def) blocks.push({ kind: "def", ...def });
    if (ex) blocks.push({ kind: "ex", ...ex });
    const gaps = [];
    for (let i = 0; i < blocks.length - 1; i++) {
      gaps.push(F.bodyGapDef * scale);
    }
    const h = blocks.reduce((n, b) => n + b.h, 0) + gaps.reduce((n, g) => n + g, 0);
    return { scale, def, ex, blocks, gaps, h };
  }

  function layoutBody(ctx, data, F, available, includeExample) {
    const count = (data.definition ? 1 : 0) + (includeExample && data.example ? 1 : 0);
    /* One fixed body size on every card (2026-12-19 round 2): the body
       never grows to fill spare paper — consistency is what makes the
       card recognizable at a glance, and the empty paper is where a
       story sticker or a caption can live. Fitting only ever shrinks. */
    const maxScale = (F.bodyMax && F.bodyMax[count]) || (F.bodyMax && F.bodyMax[3]) || 1;
    /* The sense is the deck under the headword. The body never grows
       past the line that introduces it. */
    const senseCap = data.sense ? (F.senseSize / F.defSize) : maxScale;
    const bodyCap = Math.min(maxScale, senseCap);
    let best = null;
    let smallest = null;
    for (let scale = bodyCap; scale >= F.bodyScaleMin - 0.001; scale -= 0.04) {
      const cand = measureBody(ctx, data, F, scale, includeExample);
      smallest = cand;
      const clipped = [cand.def, cand.ex].some((b) => b && b.clipped);
      if (clipped) continue;
      best = cand;
      if (cand.h <= available + 0.5) break;
    }
    if (!best) best = smallest || measureBody(ctx, data, F, F.bodyScaleMin, includeExample);

    /* The example never drops out to make room (2026-12-19 round 2):
       it is half the card's value when shared. At the floor size the
       definition gives up lines first, then the example gives up
       lines down to one — both blocks stay on the sheet. Only if
       even that cannot fit above the stamp does the example drop,
       rather than the body ever printing over the closing. */
    if (best.h > available + 0.5) {
      const scale = F.bodyScaleMin;
      let cand = null;
      let fitted = false;
      for (let dl = F.defLines - 1; dl >= 1 && !fitted; dl--) {
        for (let xl = F.exLines; xl >= 1; xl--) {
          cand = measureBody(ctx, data, F, scale, includeExample, dl, xl);
          if (cand.h <= available + 0.5) { fitted = true; break; }
        }
      }
      if (!fitted) {
        cand = measureBody(ctx, data, F, scale, false, 1);
      }
      best = cand;
    }

    best.offset = 0;
    return best;
  }

  function layoutFooter(ctx, F) {
    const box = contentBox(F);
    const stamp = F.stamp;
    const lift = F.footLift || 0;
    const sx = box.right - stamp;
    const sy = box.bottom - stamp - lift;
    /* The postmark sits in the gutter between the closing and the
       stamp, its ring overlapping the stamp's edge a little the way a
       hand-stamped mark lands half on the stamp — never over a QR
       module (the code's quiet zone starts further right, at the
       stamp's inner border). It is the second half of the mailing
       idea: the stamp carries the code, the postmark carries the day. */
    const pmR = F.postmark;
    const pmX = sx - pmR + (F.large ? 24 : 18);
    const pmY = sy + stamp * 0.5;
    const textW = Math.min(
      sx - box.x - F.footerTextGap,
      (pmX - pmR) - box.x - (F.large ? 26 : 20),
    );

    const ctaText = "Keep this word.";
    let ctaSize = F.ctaSize;
    let ctaFont = `600 ${ctaSize}px ${FACE.hand}`;
    ctx.font = ctaFont;
    while (ctaSize > F.ctaSize * 0.8 && ctx.measureText(ctaText).width > textW) {
      ctaSize -= 1;
      ctaFont = `600 ${ctaSize}px ${FACE.hand}`;
      ctx.font = ctaFont;
    }
    const ctaH = ctaSize * 1.08;
    const cta = { text: ctaText, size: ctaSize, h: ctaH, font: ctaFont, w: ctx.measureText(ctaText).width };

    const sub1 = "Scan the code to keep it.";
    let subSize = F.subSize;
    ctx.font = `400 ${subSize}px ${FACE.body}`;
    const longSub = ctx.measureText(sub1).width;
    if (longSub > textW) subSize = Math.max(11, Math.floor(subSize * textW / longSub));
    const subFont = `400 ${subSize}px ${FACE.body}`;
    const subLh = subSize * 1.4;
    const domainText = "volish.nagdista.com";
    const domainFont = `400 ${F.domainSize}px ${FACE.body}`;
    const domainH = F.domainSize * 1.35;

    const blockH = ctaH + F.ctaGap + subLh + F.subGap + domainH;
    const top = box.bottom - lift - blockH;

    ctx.font = ctaFont;
    const ctaBase = top + baseline(ctx, ctaSize, ctaH);
    ctx.font = subFont;
    const sub1Top = top + ctaH + F.ctaGap;
    const sub1Base = sub1Top + baseline(ctx, subSize, subLh);
    const domainBase = box.bottom - lift - (domainH - F.domainSize) / 2;

    return {
      stamp, sx, sy, stampTop: sy, textX: box.x, textW,
      cta, ctaBase, sub1, subSize, subFont, subLh, sub1Base,
      domainText, domainFont, domainBase,
      pmX, pmY, pmR,
    };
  }

  /* ── Quote image (#/quote): a sentence worth sharing, on the same
     sheet — with no header and no app icon at all (round 14). The
     blue mark outshouted the sentence; paper, handwriting, marker
     and the enlarged date postmark (VOLISH written inside it) carry
     the identity quietly. Handwriting for the sentence, a smaller
     hand for the Arabic translation beneath it, and one closing
     row: the writer's signature at the left, the postmark at the
     right, on one baseline. The sentence block centers optically
     (45%) in the band between the sheet's top edge and that row. */
  function layoutQuoteFooter(ctx, F) {
    const box = contentBox(F);
    /* Story keeps the quote closing out of the bottom fifth (platform
       caption bars live there); square keeps the sheet's own inset. */
    const lift = F.large ? 232 : (F.footLift || 0);
    const pmR = F.quotePostmark || F.postmark;
    const pmX = box.right - pmR;
    const pmY = box.bottom - pmR - lift;
    return { pmX, pmY, pmR, top: pmY - pmR };
  }

  function layoutQuote(ctx, data, F) {
    const box = contentBox(F);
    const footer = layoutQuoteFooter(ctx, F);
    /* Story keeps its content out of the top ~14% (platform chrome);
       square starts at the content edge. */
    const topBand = box.y + (F.large ? Math.max(0, Math.round(F.h * 0.14) - box.y) : 0);
    /* The band ends clear of the postmark in the closing row, so
       the last Arabic line never runs under the seal. */
    const bottomBand = footer.top - (F.large ? 96 : 56);
    /* The translation keeps to two lines by shrinking, never by
       ellipsis: try a tenth larger first (a one-line translation
       reads better for it), then step down until it fits whole. */
    let arabic = null;
    if (data.arabic) {
      for (const f of [1.1, 1, 0.9, 0.8, 0.7]) {
        const cand = measureArabic(ctx, data.arabic, box.w, Math.round(F.quoteArabicSize * f), F.arabicLh, 2, {
          face: FACE.quoteArabic, mainWeight: 600, altWeight: 400, singleLh: 1.35,
        });
        arabic = cand;
        if (cand && !cand.clipped) break;
      }
    }
    /* Manual line breaks survive (a verse, a lyric, a sentence the
       writer broke where it breathes); the rest wraps as needed. */
    const sentence = stripSpaceBeforePunct(String(data.sentence || "").replace(/\r\n?/g, "\n").trim());
    const sourceText = stripSpaceBeforePunct(clip(data.source, 80));
    const srcGap = Math.round(F.quoteGap * 0.72);
    const srcHFor = (size) => (sourceText ? srcGap + Math.round(size * 0.52) * 1.3 : 0);

    /* The sentence keeps a clear margin at the right too: it wraps
       inside 92% of the content width, balanced line against line. */
    const quoteLimit = Math.round(box.w * 0.92);
    const trySize = (size) => {
      const font = `600 ${size}px ${FACE.quoteHand}`;
      ctx.font = font;
      ctx.letterSpacing = "0px";
      ctx.wordSpacing = "0px";
      const rawLines = [];
      if (sentence) {
        sentence.split("\n").forEach((seg) => {
          if (!seg.trim()) { rawLines.push(""); return; }
          const segLines = wrap(ctx, seg.trim(), quoteLimit);
          let fixed = segLines;
          if (segLines.length >= 4) {
            const words = seg.trim().split(/\s+/).filter(Boolean);
            const bal = balanceWrapDP(ctx, words, quoteLimit, segLines.length, false);
            fixed = bal || segLines;
          }
          rawLines.push(...fixWidow(ctx, fixed, quoteLimit));
        });
      }
      const lh = size * 1.2;
      const widths = rawLines.map((l) => ctx.measureText(l).width);
      const sample = rawLines.find((l) => l.trim()) || sentence || "Hxgy";
      return {
        size, lines: rawLines, widths, lh, font,
        baseline: baseline(ctx, size, lh, sample),
        h: rawLines.length * lh,
      };
    };

    /* A sentence with no translation earns a slightly larger
       setting (a gentle step, not a jump): with nothing beneath
       it, the band's air would otherwise dwarf it. A source line
       alone does not change the setting. */
    const startSize = arabic ? F.quoteMax : Math.round(F.quoteMax * 1.07);
    let chosen = null;
    for (let size = startSize; size >= F.quoteMin; size -= 4) {
      const cand = trySize(size);
      const total = cand.h + srcHFor(size) + (arabic ? F.quoteGap + arabic.h : 0);
      if (cand.lines.length <= F.quoteLines && topBand + total <= bottomBand + 0.5) {
        chosen = cand;
        break;
      }
      if (size === F.quoteMin) chosen = cand;
    }
    if (!chosen) chosen = trySize(F.quoteMin);
    if (chosen.lines.length > F.quoteLines) {
      ctx.font = chosen.font;
      ctx.letterSpacing = "0px";
      ctx.wordSpacing = "0px";
      chosen.lines = clampLines(ctx, chosen.lines, F.quoteLines, quoteLimit);
      chosen.widths = chosen.lines.map((l) => ctx.measureText(l).width);
      chosen.h = chosen.lines.length * chosen.lh;
    }

    /* The optional source line (a book, a song, someone wise): one
       quiet hand line under the sentence, smaller and lighter. */
    let source = null;
    if (sourceText) {
      const srcSize = Math.max(24, Math.round(chosen.size * 0.52));
      const srcLh = srcSize * 1.3;
      const srcFont = `500 ${srcSize}px ${FACE.quoteHand}`;
      ctx.font = srcFont;
      ctx.letterSpacing = "0px";
      ctx.wordSpacing = "0px";
      const srcLines = clampLines(ctx, wrap(ctx, sourceText, box.w), 1, box.w);
      source = {
        text: "— " + (srcLines[0] || sourceText),
        size: srcSize, lh: srcLh, font: srcFont,
        baseline: baseline(ctx, srcSize, srcLh, srcLines[0] || sourceText),
        h: srcLh,
      };
    }

    /* The signature measure: handwriting, weight 600, shrunk only
       until it fits the clear paper left of the postmark. */
    let signature = null;
    const sigText = clip(data.signature, 40);
    if (sigText) {
      let sigSize = F.large ? 104 : 72;
      const availW = Math.max(120, footer.pmX - footer.pmR - 24 - box.x);
      const sigFontFor = (sz) => `600 ${sz}px ${FACE.quoteHand}`;
      ctx.font = sigFontFor(sigSize);
      ctx.letterSpacing = "0px";
      ctx.wordSpacing = "0px";
      while (sigSize > 34 && ctx.measureText(sigText).width > availW) {
        sigSize -= 2;
        ctx.font = sigFontFor(sigSize);
      }
      signature = {
        text: sigText, size: sigSize, font: sigFontFor(sigSize),
        w: ctx.measureText(sigText).width,
        x: box.x,
        /* On the postmark's row: signature baseline aligns with the
           stamp's center, so the closing reads as one line. */
        baseY: footer.pmY + Math.round(sigSize * 0.36),
      };
    }

    const arabicGap = F.quoteGap;
    const total = chosen.h
      + (source ? srcGap + source.h : 0)
      + (arabic ? (source ? arabicGap : F.quoteGap) + arabic.h : 0);
    /* The whole block (sentence, source, translation) centers in
       the safe band — optically at 45% of its height, true center
       once the block fills most of it — whether or not a
       translation follows, so a lone sentence never strands a
       void beneath it. */
    const bandH = Math.max(0, bottomBand - topBand);
    const frac = total > bandH * 0.75 ? 0.5 : 0.45;
    const startY = Math.max(topBand, topBand + bandH * frac - total / 2);
    const sourceY = source ? startY + chosen.h + srcGap : 0;
    const arabicY = arabic
      ? startY + chosen.h + (source ? srcGap + source.h + arabicGap : F.quoteGap)
      : 0;
    return {
      box, footer, sentence: chosen, source, sourceY, arabic, signature,
      arabicY, arabicTextTop: arabicY, startY, w: F.w, h: F.h,
    };
  }

  function layoutCard(ctx, data, F, link) {
    const box = contentBox(F);
    const header = layoutHeader(ctx, data, F);
    const footer = layoutFooter(ctx, F);
    const hero = layoutHero(ctx, data, F, box, header.heroY, footer.sy - (F.large ? 40 : 24));
    const baseTop = hero.top + hero.h + F.heroBodyGap;
    /* The last body line keeps clear paper above the stamp (16/32px
       guaranteed; on any card that fits at full size the spare height
       leaves far more than that above the code). */
    const footTop = footer.sy - (F.large ? 32 : 16);
    const available = Math.max(0, footTop - baseTop);
    const body = layoutBody(ctx, data, F, available, true);
    const blocks = body.blocks.length;
    const joined = body.gaps.length;

    /* The paper is a page, not a column: the spare height is shared
       between the space after the word and the space between the
       voices, so a short note opens up instead of dropping one hole
       above the closing. */
    const free = Math.max(0, available - body.h);
    const capAfter = F.large ? 430 : 64;
    const capBetween = F.large ? 280 : 40;
    const extraHero = blocks ? Math.min(free * 0.52, capAfter) : 0;
    const extraBetween = joined ? Math.min(free * 0.4, capBetween) : 0;
    const perGap = joined ? extraBetween / joined : 0;

    if (!blocks) {
      /* Only a word: let the hero sit in the optical middle instead of
         hanging from the rule with the whole page empty below it. */
      const emptyRoom = Math.max(0, footTop - (hero.top + hero.h));
      const shift = Math.min(emptyRoom * 0.42, F.large ? 430 : 138);
      hero.top += shift;
      hero.wordY += shift;
      hero.senseY += shift;
      hero.metaY += shift;
      if (hero.arabic) {
        hero.arabicY += shift;
        hero.arabicTextTop += shift;
      }
    }

    const bodyTop = hero.top + hero.h + F.heroBodyGap + extraHero;
    let y = bodyTop;
    body.blocks.forEach((b, i) => {
      b.y = y;
      y += b.h;
      if (i < body.blocks.length - 1) y += (body.gaps[i] || 0) + perGap;
    });

    return { w: F.w, h: F.h, box, header, hero, body, bodyTop, footer, link, available, free, extraHero };
  }

  VS.wordImageLayout = { FORMATS, THEMES, ACCENTS, FACE, headFont, headSpacing, px, clip, baseline, rng, rrect, themeColors, layoutCard, layoutQuote };
})();
