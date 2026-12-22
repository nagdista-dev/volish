/* core/articles-fetch.js — Articles, fetched live in the browser.
   ------------------------------------------------------------------
   Since 2026-12-21 articles are no longer collected at build time.
   Opening Articles (or the boot prefetch after the first screen)
   asks each source for its newest pieces, in parallel, and the
   learner's device keeps the last good copy of each source in Cache
   Storage (stale-while-revalidate: the cached shelf paints at once,
   the fresh one replaces it when it lands).

   Sources, by how the browser can reach them:
     direct (CORS-open, no key): Simple English Wikipedia and English
       Wikinews (MediaWiki Action API, `origin=*`), Wikibooks/
       Wikisource REST HTML, and Global Voices (WordPress REST JSON).
     through our own Worker (workers/articles): The Conversation,
       whose feeds send no CORS headers — the worker fetches and
       extracts them and adds the headers, cached at the edge.
   Every source is optional (Settings → Articles online) and sends
   nothing but the request itself: no account, no key, no identifier.

   Levels are declared by sources or not at all: Simple English
   Wikipedia is written for learners (the Easier door, A2–B1) and
   Wikijunior books for children (A1–A2). Everything else carries no
   level badge and stays out of the level filter — no estimated
   grades. Bodies stay lazy where a source can afford it: list calls
   fetch intros/metadata, and opening an article fetches its full
   text once (then both are cached on this device).

   Reading text follows the old collector's rules: photographs and
   their captions never enter, Arabic-script lines are left out
   (D-019), and Global Voices partner republications are not carried.
   ------------------------------------------------------------------ */
(function () {
  "use strict";

  const CACHE_NAME = "volish-articles-v1";
  const SOURCE_TIMEOUT_MS = 15000;
  const CONV_TIMEOUT_MS = 20000;
  const WIKI_BATCH = 20;

  /* The one taxonomy (≤18 chips): every topic key a source may emit,
     in chip order, stamped here — the single home the view reads.
     Older slugs survive as aliases below, so saved ?cat= links and
     bookmarks from the build-time era keep their meaning. */
  const TAXONOMY = [
    ["world", "World"], ["politics", "Politics"], ["business", "Business"],
    ["technology", "Science & Tech"], ["science", "Science"],
    ["health", "Health"], ["environment", "Environment"],
    ["education", "Education"], ["arts", "Culture"], ["books", "Books & Ideas"],
    ["ethics", "Ethics"], ["society", "Society"], ["history", "History"],
    ["sports", "Sports"], ["food", "Food"], ["travel", "Travel"],
  ].map(([key, label]) => ({ key, label }));
  const TAXONOMY_KEYS = new Set(TAXONOMY.map((c) => c.key));
  const CATEGORY_ALIASES = { climate: "environment", culture: "society", scitech: "technology" };
  function categoryOf(key) {
    const k = String(key || "").trim().toLowerCase().replace(/^category:/, "");
    if (TAXONOMY_KEYS.has(k)) return k;
    if (CATEGORY_ALIASES[k]) return CATEGORY_ALIASES[k];
    return "world";
  }
  const categoryName = (key) => {
    const hit = TAXONOMY.find((c) => c.key === categoryOf(key));
    return hit ? hit.label : "World";
  };

  /* Source shelves (the ?src= filter), in row order. */
  const SOURCE_KEYS = ["simplewiki", "wikinews", "conversation", "globalvoices", "books"];
  const SOURCE_NAMES = {
    simplewiki: "Simple English Wikipedia",
    wikinews: "English Wikinews",
    conversation: "The Conversation",
    globalvoices: "Global Voices",
    books: "Wikibooks & Wikisource",
  };

  /* The hand-picked Simple English shelf (title → topic), checked live
     through the API on 2026-12-13 and expanded 2026-12-21. Titles are
     the canonical ones (redirects resolved); a title whose page grew
     past a readable length is skipped by the normalizer, not cut. */
  const TITLES_SIMPLE = [
    ["Nile", "world"], ["Sahara", "world"], ["Petra", "world"],
    ["Great Pyramid of Giza", "world"], ["Ibn Battuta", "world"],
    ["Desert", "environment"], ["Water cycle", "environment"],
    ["Rain", "environment"], ["Weather", "environment"],
    ["Recycling", "environment"], ["Coral", "environment"],
    ["Honey bee", "environment"], ["Camel", "environment"],
    ["Date palm", "environment"], ["Earthquake", "environment"],
    ["Volcano", "environment"], ["Ocean", "environment"],
    ["Forest", "environment"], ["Climate change", "environment"],
    ["Photosynthesis", "science"], ["Moon", "science"],
    ["Gravity", "science"], ["Whale", "science"], ["Penguin", "science"],
    ["Elephant", "science"], ["Dog", "science"],
    ["Internet", "technology"], ["Mobile phone", "technology"],
    ["Robot", "technology"], ["Airplane", "technology"],
    ["Train", "technology"], ["Bicycle", "technology"],
    ["E-mail", "technology"], ["Television", "technology"],
    ["Physical exercise", "health"], ["Tooth", "health"],
    ["Honey", "health"], ["Physician", "health"], ["Hospital", "health"],
    ["Medicine", "health"], ["Food", "health"], ["Fruit", "health"],
    ["Vegetable", "health"],
    ["School", "education"], ["Library", "education"],
    ["One Thousand and One Nights", "arts"], ["Tea", "arts"], ["Bread", "arts"],
    ["Book", "books"], ["Novel", "books"], ["Poetry", "books"],
    ["Author", "books"], ["William Shakespeare", "books"],
    ["City", "society"], ["Village", "society"], ["Market", "society"],
    ["Family", "society"], ["Wedding", "society"], ["Clothing", "society"],
    ["Language", "society"],
    ["Roman Empire", "history"], ["Printing press", "history"],
    ["Association football", "sports"], ["Tennis", "sports"],
    ["Running", "sports"], ["Swimming", "sports"],
    ["Money", "business"], ["Bank", "business"], ["Trade", "business"],
  ];
  /* Wikijunior books (children's plain-language books on Wikibooks),
     fetched as REST HTML and cut to a readable opening slice. */
  const TITLES_KIDS = [
    ["Wikijunior:Shapes", "science"], ["Wikijunior:Colors", "arts"],
    ["Wikijunior:Animals", "science"], ["Wikijunior:Alphabet", "books"],
    ["Wikijunior:Big Cats", "science"], ["Wikijunior:Solar System", "science"],
  ];
  /* Wikisource book openings (public-domain classics, by chapter). */
  /* [fetch title, category, display title, declared band] — unadapted
     literary originals carry the Advanced C1–C2 band: that is what
     C1/C2 reading lists are made of, stated as our shelf band. */
  const TITLES_BOOKS = [
    ["Pride and Prejudice/Chapter 1", "books", "Pride and Prejudice – Chapter 1", "advanced"],
    ["Dracula/Chapter 1", "books", "Dracula – Chapter 1", "advanced"],
    ["Treasure Island/Chapter 1", "books", "Treasure Island – Chapter 1", "advanced"],
    ["Jane Eyre (1st edition)/Volume 1/Chapter 1", "books", "Jane Eyre – Chapter 1", "advanced"],
    ["A Tale of Two Cities/Chapter 1", "books", "A Tale of Two Cities – Chapter 1", "advanced"],
    ["Alice's Adventures in Wonderland/Chapter 1", "books", "Alice's Adventures in Wonderland – Chapter 1", null],
  ];

  const SIMPLE_HOME = "https://simple.wikipedia.org/";
  const SIMPLE_CHANGES = "Pictures, tables, reference lists and link sections are left out, " +
    "and so are names in Arabic script in brackets. The rest of the text is unchanged.";
  const GV_CHANGES = "Pictures, embeds and photo credits are left out.";
  const GV_PARTNER = /content partnership|republished by global voices|edited and republished|originally written by|originally published by|this article was published on/i;
  const GV_CREDIT = /used with permission|^image (courtesy|via|by)\b|^photo (by|via|courtesy)\b|^written by [^.!?]{1,60}\.?$/i;
  /* Arabic-script ranges by code point (the build gate bans Arabic
     literals in app code; the ranges themselves are the detector). */
  const ARABIC_CLASS = [[0x0600, 0x06FF], [0x0750, 0x077F], [0x08A0, 0x08FF],
    [0xFB50, 0xFDFF], [0xFE70, 0xFEFF]]
    .map((r) => String.fromCharCode(r[0]) + "-" + String.fromCharCode(r[1])).join("");
  const ARABIC = new RegExp("[" + ARABIC_CLASS + "]");
  const ARABIC_BRACKET = new RegExp(
    "\\s*[(\][^()\\[\\]]*[" + ARABIC_CLASS + "][^()\\[\\]]*[)\\]]", "g");

  function decodeEntities(s) {
    return String(s || "")
      .replace(/&#x([0-9a-fA-F]+);/g, (_, h) => String.fromCodePoint(parseInt(h, 16)))
      .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(parseInt(n, 10)))
      .replace(/&nbsp;/g, " ").replace(/&amp;/g, "&")
      .replace(/&lt;/g, "<").replace(/&gt;/g, ">")
      .replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&#39;/g, "'");
  }
  const cleanText = (s) => decodeEntities(String(s || "").replace(/<[^>]+>/g, " "))
    .replace(/[\s\u00a0\u200b\u00ad]+/g, " ").trim();

  const BOILERPLATE = /^(read more|read more:|this article (is|was)|republish this article|sign up|subscribe|donate|listen to|watch:)/i;
  const pushBlock = (out, kind, text) => {
    const t = String(text || "").replace(/[\s\u00a0\u200b\u00ad]+/g, " ").trim();
    if (!t || BOILERPLATE.test(t)) return;
    if (kind === "p" && t.length < 24 && !/[.!?]$/.test(t)) return;
    if (out.length && out[out.length - 1].text === t) return;
    out.push({ t: kind || "p", text: t });
  };

  /* HTML → blocks, by tag token scan (the build-time collector's rules,
     ported): photographs and their captions, scripts, tables and asides
     never enter; inline tags vanish keeping their words. */
  const SKIP_TAGS = new Set(["figure", "figcaption", "script", "style", "aside", "table", "svg", "noscript"]);
  const BLOCK_TAGS = { p: "p", h2: "h2", h3: "h3", h4: "h2", blockquote: "blockquote", li: "p" };
  function blocksFromHtml(html) {
    const out = [];
    let buf = "", kind = "", skip = 0;
    const flush = () => { pushBlock(out, kind, decodeEntities(buf)); buf = ""; kind = ""; };
    const tokens = String(html || "").match(/<[^>]+>|[^<]+/g) || [];
    for (const tok of tokens) {
      if (tok.charAt(0) !== "<") {
        if (!skip) buf += tok;
        continue;
      }
      const m = tok.match(/^<\/?\s*([a-zA-Z0-9]+)/);
      if (!m) continue;
      const tag = m[1].toLowerCase();
      const closing = tok.charAt(1) === "/";
      if (SKIP_TAGS.has(tag)) {
        skip = closing ? Math.max(0, skip - 1) : skip + 1;
        continue;
      }
      if (skip) continue;
      if (tag === "br") { buf += " "; continue; }
      if (BLOCK_TAGS[tag]) {
        if (closing) flush();
        else { flush(); kind = BLOCK_TAGS[tag]; }
      }
    }
    flush();
    return out;
  }

  const SIMPLE_STOP = new Set([
    "references", "related pages", "other websites", "notes", "sources",
    "gallery", "further reading", "external links", "see also",
    "bibliography", "footnotes", "citations", "other pages",
  ]);
  function stripArabicBrackets(text) {
    let before = null;
    let out = String(text || "");
    while (before !== out) { before = out; out = out.replace(ARABIC_BRACKET, ""); }
    return out.trim();
  }
  /* Plain-text MediaWiki extract (== Heading == lines) → blocks. */
  function blocksFromExtract(extract) {
    const out = [];
    for (const raw of String(extract || "").split("\n")) {
      const line = raw.replace(/[\s\u00a0\u200b\u00ad]+/g, " ").trim();
      if (!line) continue;
      const head = line.match(/^(={2,6})\s*(.*?)\s*\1$/);
      if (head) {
        const title = head[2].trim();
        if (SIMPLE_STOP.has(title.toLowerCase())) break;
        if (out.length && out[out.length - 1].t !== "p") out.pop();
        out.push({ t: head[1].length === 2 ? "h2" : "h3", text: title });
        continue;
      }
      const kept = stripArabicBrackets(line);
      if (!kept || ARABIC.test(kept)) continue;
      if (kept.length < 24 && !/[.!?]$/.test(kept)) continue;
      if (out.length && out[out.length - 1].text === kept) continue;
      out.push({ t: "p", text: kept });
    }
    while (out.length && out[out.length - 1].t !== "p") out.pop();
    return out;
  }

  /* ── Pasted articles: the learner's own copy, plain text in ────────
     A paste is never fetched and never sent anywhere: the learner copies
     text from any page (or opens a .txt/.md file) and VOLISH keeps that
     one copy on this device, read with the same tap-word reader as every
     fetched piece. Text only — markup in a paste is stripped to words,
     never kept, so a pasted page cannot script this one. Caps are the
     reader's sanity, not a paywall for long books split by the learner:
     100,000 chars in, paragraphs split so no block outgrows the reader. */
  const PASTE_MAX_CHARS = 100000;
  const PASTE_MIN_WORDS = 20;
  const PASTE_BLOCK_MAX = 1500;

  function pushPaste(out, kind, text) {
    const t = decodeEntities(String(text || "").replace(/<[^>]+>/g, " "))
      .replace(/[\s\u00a0\u200b\u00ad]+/g, " ").trim();
    if (!t || BOILERPLATE.test(t)) return;
    if (kind === "p" && t.length > PASTE_BLOCK_MAX) {
      let rest = t;
      while (rest.length > PASTE_BLOCK_MAX) {
        let cut = rest.lastIndexOf(" ", PASTE_BLOCK_MAX);
        if (cut < 200) cut = PASTE_BLOCK_MAX;
        pushPaste(out, "p", rest.slice(0, cut));
        rest = rest.slice(cut).trim();
      }
      if (rest) pushPaste(out, "p", rest);
      return;
    }
    if (out.length && out[out.length - 1].text === t) return;
    out.push({ t: kind || "p", text: t });
  }

  /* Plain text (or a pasted HTML fragment) → the reader's blocks.
     Hard-wrapped lines join into one paragraph; blank lines split them;
     Markdown `#`/`>`/list lines keep their shape as text, never markup. */
  function blocksFromText(raw) {
    const s = String(raw || "");
    if (/<\s*\/?\s*[a-zA-Z][^>]*>/.test(s)) return blocksFromHtml(s);
    const out = [];
    let buf = "", quote = "";
    const flushP = () => { if (buf) { pushPaste(out, "p", buf); buf = ""; } };
    const flushQ = () => { if (quote) { pushPaste(out, "blockquote", quote); quote = ""; } };
    const flushAll = () => { flushP(); flushQ(); };
    for (const rawLine of s.split(/\r\n|\r|\n/)) {
      const line = rawLine.replace(/\s+/g, " ").trim();
      if (!line) { flushAll(); continue; }
      const head = line.match(/^(#{1,6})\s+(.*?)\s*#*$/);
      if (head) {
        flushAll();
        pushPaste(out, head[1].length <= 2 ? "h2" : "h3", head[2]);
        continue;
      }
      if (buf && /^(={3,}|-{3,})$/.test(line)) {
        pushPaste(out, "h2", buf); buf = ""; flushQ();
        continue;
      }
      if (/^>\s?/.test(line)) {
        flushP();
        quote = (quote ? quote + " " : "") + line.replace(/^>\s?/, "");
        continue;
      }
      const item = line.match(/^(?:[-*+]\s+|\d+[.)]\s+)(.*)$/);
      if (item) {
        flushAll();
        pushPaste(out, "p", item[1]);
        continue;
      }
      flushQ();
      buf = (buf ? buf + " " : "") + line;
    }
    flushAll();
    while (out.length > 1 && out[out.length - 1].t !== "p") out.pop();
    return out;
  }

  function pastedArticle(opts) {
    const o = opts || {};
    const text = typeof o.text === "string" ? o.text : "";
    if (!text.trim()) return { ok: false, error: "empty" };
    if (text.length > PASTE_MAX_CHARS) return { ok: false, error: "long" };
    let title = cleanText(o.title || "").slice(0, 120);
    let blocks;
    if (!title && /<\s*\/?\s*[a-zA-Z][^>]*>/.test(text)) {
      blocks = blocksFromHtml(text);
      if (blocks.length && blocks[0].t === "h2") {
        title = blocks[0].text.slice(0, 120);
        blocks = blocks.slice(1);
      }
    } else {
      let bodyText = text;
      if (!title) {
        const lines = text.split(/\r\n|\r|\n/);
        const firstAt = lines.findIndex((l) => l.trim());
        const first = firstAt >= 0 ? lines[firstAt].replace(/\s+/g, " ").trim() : "";
        const afterBlank = firstAt >= 0 && lines.slice(firstAt + 1).some((l) => !l.trim());
        if (first && first.length <= 140 && !/[.!?…]$/.test(first) &&
            first.split(/\s+/).filter(Boolean).length <= 20 && afterBlank &&
            lines.slice(firstAt + 1).some((l) => l.trim())) {
          title = first;
          bodyText = lines.slice(firstAt + 1).join("\n");
        }
      }
      blocks = blocksFromText(bodyText);
    }
    const words = wordCount(blocks.map((b) => b.text).join("\n\n"));
    if (words < PASTE_MIN_WORDS) return { ok: false, error: "short" };
    if (!title) title = (blocks[0] ? blocks[0].text : "").slice(0, 80) || "Untitled article";
    const cat = categoryOf(o.category || "world");
    const url = /^https?:\/\/[^\s]+$/i.test(String(o.url || "").trim())
      ? String(o.url).trim().slice(0, 300) : "";
    const now = Date.now();
    return {
      ok: true,
      article: {
        id: "paste-" + now.toString(36) + Math.random().toString(36).slice(2, 6),
        title,
        summary: firstSentence(blocks),
        category: cat,
        categoryName: categoryName(cat),
        author: "",
        origin: cleanText(o.source || "").slice(0, 120),
        published: new Date(now).toISOString(),
        created: now,
        url,
        source: "Pasted by you",
        sourceKey: "paste",
        license: null,
        licenseUrl: "",
        changes: "Your own copy, kept only on this device. Nothing was sent anywhere.",
        levelBand: null,
        level: null,
        words,
        minutes: minutesOf(words),
        body: blocks,
      },
    };
  }

  /* Find-in-article matches over block texts (views/articles.js paints
     them). Char offsets are into the block's own text, so a Range can be
     built over the rendered nodes without touching the DOM. */
  function findInBlocks(blocksToSearch, query) {
    const q = String(query || "").trim().toLowerCase();
    if (!q || !Array.isArray(blocksToSearch)) return [];
    const hits = [];
    blocksToSearch.forEach((b, i) => {
      const hay = String((b && b.text) || "").toLowerCase();
      let at = hay.indexOf(q);
      while (at >= 0) {
        hits.push({ block: i, at, len: q.length });
        at = hay.indexOf(q, at + Math.max(1, q.length));
      }
    });
    return hits;
  }

  const firstSentence = (blocks) => {
    for (const b of blocks || []) {
      if (b.t !== "p") continue;
      const m = b.text.match(/^(.+?[.!?])(\s|$)/);
      return (m ? m[1] : b.text).slice(0, 240);
    }
    return "";
  };
  const wordCount = (text) => (String(text || "").match(/[A-Za-z][A-Za-z'’-]*/g) || []).length;
  const minutesOf = (words) => Math.max(1, Math.round(words / 200));

  function wikiApiUrl(host, params) {
    const q = new URLSearchParams(params || {});
    q.set("origin", "*");
    return "https://" + host + "/w/api.php?" + q.toString();
  }

  /* Fetch with a hard timeout and no credentials, votube-style. A
     custom User-Agent is never sent: it is a forbidden header in
     browsers and breaks Wikimedia's preflight in Firefox/Safari. */
  function fetchText(url, timeoutMs, priority) {
    const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;
    const opts = { credentials: "omit", cache: "no-store" };
    if (controller) opts.signal = controller.signal;
    if (priority) { try { opts.priority = priority; } catch (e) { /* older engines ignore it */ } }
    return fetch(url, opts)
      .then((r) => {
        if (!r.ok) throw new Error("http " + r.status);
        return r.text();
      })
      .finally(() => { if (timer) clearTimeout(timer); });
  }
  const fetchJson = (url, timeoutMs, priority) =>
    fetchText(url, timeoutMs, priority).then((t) => JSON.parse(t));

  /* ── Normalizers (pure; the tested seams) ───────────────────────── */

  function normalizeSimpleWiki(pages, titleCats, opts) {
    const introOnly = !!(opts && opts.introOnly);
    const host = (opts && opts.host) || "simple.wikipedia.org";
    const home = "https://" + host + "/";
    const out = [];
    for (const page of pages || []) {
      if (!page || page.missing || page.invalid) continue;
      const title = cleanText(page.title || "");
      const url = page.fullurl || page.canonicalurl || "";
      if (!title || !url.startsWith(home)) continue;
      const blocks = blocksFromExtract(page.extract || "");
      const text = blocks.map((b) => b.text).join("\n\n");
      const words = wordCount(text);
      if (!introOnly && (words < 120 || words > 1800)) continue;
      if (introOnly && !blocks.length) continue;
      const cat = categoryOf((titleCats || {})[page.title] || (titleCats || {})[title] || "world");
      const revisions = page.revisions || [];
      out.push({
        id: "sw-" + page.pageid,
        title,
        summary: firstSentence(blocks),
        category: cat,
        categoryName: categoryName(cat),
        author: "Simple English Wikipedia contributors",
        published: (revisions[0] && revisions[0].timestamp) || page.touched || "",
        url,
        historyUrl: url + "?action=history",
        source: "Simple English Wikipedia",
        sourceKey: "simplewiki",
        license: "CC BY-SA 4.0",
        licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0/",
        changes: SIMPLE_CHANGES,
        levelBand: "easier",
        level: "A2–B1",
        words: introOnly ? null : words,
        minutes: introOnly ? null : minutesOf(words),
        body: introOnly ? null : blocks,
      });
    }
    return out;
  }

  const WN_CATEGORY_RULES = [
    [/sport/i, "sports"], [/econom|business/i, "business"],
    [/politic|conflict|war/i, "politics"], [/environment|climate/i, "environment"],
    [/health/i, "health"], [/science/i, "science"], [/technolog/i, "technology"],
    [/education/i, "education"], [/culture|entertainment|arts/i, "arts"],
    [/education/i, "education"],
  ];
  function wikinewsCategory(categories) {
    for (const c of categories || []) {
      const name = String((c && c.title) || "").replace(/^Category:/i, "");
      for (const [re, key] of WN_CATEGORY_RULES) {
        if (re.test(name)) return key;
      }
    }
    return "world";
  }
  function normalizeWikinews(pages, introByTitle) {
    const out = [];
    for (const page of pages || []) {
      if (!page || page.ns !== 0 || page.missing || page.invalid) continue;
      const title = cleanText(page.title || "");
      const url = page.fullurl || "";
      if (!title || !url.startsWith("https://en.wikinews.org/")) continue;
      const cat = wikinewsCategory(page.categories);
      const intro = (introByTitle || {})[page.title] || "";
      const blocks = intro ? blocksFromExtract(intro) : [];
      out.push({
        id: "nw-" + page.pageid,
        title,
        summary: firstSentence(blocks),
        category: cat,
        categoryName: categoryName(cat),
        author: "",
        published: page.touched || "",
        url,
        source: "English Wikinews",
        sourceKey: "wikinews",
        license: "CC BY 2.5",
        licenseUrl: "https://creativecommons.org/licenses/by/2.5/",
        levelBand: null,
        level: null,
        words: null,
        minutes: null,
        body: null,
      });
    }
    return out;
  }

  /* A REST-HTML book opening (Wikijunior / Wikisource): blocks from the
     rendered page, cut to a readable opening slice. The full book is
     one link away at the source (stated in `changes`). */
  function sliceBlocks(blocks, maxWords) {
    const out = [];
    let words = 0;
    for (const b of blocks || []) {
      out.push(b);
      words += wordCount(b.text);
      if (words >= maxWords) break;
    }
    while (out.length && out[out.length - 1].t !== "p" && out.length > 1) out.pop();
    return out;
  }
  /* Display title for a book page: drop the namespace prefix
     ("Wikijunior:Shapes" → "Shapes") and flatten chapter paths
     ("Pride and Prejudice/Chapter 1" → "Pride and Prejudice – Chapter 1"). */
  function displayTitle(raw) {
    let t = String(raw || "").trim();
    const colon = t.indexOf(":");
    if (colon > 0 && colon < 40 && !/\s/.test(t.slice(0, colon))) t = t.slice(colon + 1).trim();
    return cleanText(t.replace(/\//g, " – "));
  }
  function normalizeRestBook(entry, html) {
    const blocks = sliceBlocks(blocksFromHtml(html), 1500);
    const words = wordCount(blocks.map((b) => b.text).join("\n\n"));
    if (words < 60) return null;
    const cat = categoryOf(entry.category || "books");
    return {
      id: entry.id,
      title: entry.displayTitle || displayTitle(entry.title),
      summary: firstSentence(blocks),
      category: cat,
      categoryName: categoryName(cat),
      author: entry.author || "",
      published: "",
      url: entry.url,
      source: entry.source,
      sourceKey: "books",
      license: entry.license,
      licenseUrl: entry.licenseUrl,
      changes: entry.changes,
      levelBand: entry.levelBand || null,
      level: entry.level || null,
      words,
      minutes: minutesOf(words),
      body: blocks,
    };
  }

  /* Global Voices (WordPress REST). List posts carry topic category
     ids; the embedded terms (when fetched with _embed) name them. */
  const GV_TOPIC_IDS = {
    250: "environment", 239: "arts", 257: "health", 276: "science",
    287: "politics", 259: "society", 247: "education", 279: "technology",
  };
  function gvCategory(post, catMap) {
    const terms = (((post || {})._embedded || {})["wp:term"] || [])[0] || [];
    const bySlug = { environment: "environment", "arts-culture": "arts", health: "health",
      science: "science", politics: "politics", "human-rights": "society",
      education: "education", technology: "technology" };
    for (const t of terms) {
      if (bySlug[t.slug]) return bySlug[t.slug];
    }
    for (const id of post.categories || []) {
      if ((catMap || GV_TOPIC_IDS)[id]) return (catMap || GV_TOPIC_IDS)[id];
    }
    return "world";
  }
  function normalizeGvPosts(posts, catMap, authorNames = {}) {
    const out = [];
    for (const post of posts || []) {
      const title = cleanText((post.title || {}).rendered || post.title || "");
      const url = String(post.link || "").trim();
      if (!title || !url.startsWith("https://globalvoices.org/")) continue;
      const cat = gvCategory(post, catMap);
      const embedded = (((post || {})._embedded || {}).author || [])[0];
      out.push({
        id: "gv-" + post.id,
        title,
        summary: cleanText((post.excerpt || {}).rendered || ""),
        category: cat,
        categoryName: categoryName(cat),
        author: cleanText(authorNames[post.author] || (embedded && embedded.name) || ""),
        published: post.date || "",
        url,
        source: "Global Voices",
        sourceKey: "globalvoices",
        license: "CC BY 3.0",
        licenseUrl: "https://creativecommons.org/licenses/by/3.0/",
        changes: GV_CHANGES,
        levelBand: null,
        level: null,
        words: null,
        minutes: null,
        body: null,
      });
    }
    return out;
  }
  function normalizeGvSingle(post, base) {
    if (!post || !base) return null;
    const htmlText = (post.content || {}).rendered || "";
    let blocks = blocksFromHtml(htmlText);
    /* The story's own credit line ("Written by …") is the author of
       record — GV's REST users endpoint is authenticated-only. Read it
       from the raw text near the end (the block rules drop the short
       credit line from the body itself). */
    let author = base.author || "";
    const rawText = cleanText(htmlText);
    const creditMatches = [...rawText.matchAll(/Written by ([^.!?]{1,60})/g)];
    if (creditMatches.length) {
      const last = creditMatches[creditMatches.length - 1];
      if (last.index > rawText.length * 0.8) author = last[1].trim();
    }
    blocks = blocks.filter((b) => !ARABIC.test(b.text)
      && !(b.text.length <= 220 && GV_CREDIT.test(b.text)));
    const text = blocks.map((b) => b.text).join("\n\n");
    if (GV_PARTNER.test(text)) return null;
    const words = wordCount(text);
    if (words < 250 || words > 1800) return null;
    return Object.assign({}, base, { body: blocks, words, minutes: minutesOf(words), author });
  }

  /* Conversation items arrive already extracted by our Worker; the
     client still owns the rights gate (the collector's old rule). */
  function normalizeConvItem(item) {
    if (!item || !item.id || !item.title) return null;
    if (!item.license || /reserved/i.test(item.license)) return null;
    if (!Array.isArray(item.body) || !item.body.length) return null;
    const cat = categoryOf(item.category || "world");
    return {
      id: String(item.id),
      title: cleanText(item.title),
      summary: cleanText(item.summary || ""),
      category: cat,
      categoryName: categoryName(cat),
      author: cleanText(item.author || ""),
      published: item.published || "",
      url: String(item.url || ""),
      source: "The Conversation",
      sourceKey: "conversation",
      license: item.license,
      licenseUrl: item.licenseUrl || "https://creativecommons.org/licenses/by-nd/4.0/",
      changes: null,
      levelBand: null,
      level: null,
      words: item.words || null,
      minutes: item.minutes || null,
      body: item.body,
    };
  }

  const canonUrl = (u) => String(u || "").trim().toLowerCase().split("#")[0].split("?")[0].replace(/\/+$/, "");
  const normTitle = (t) => String(t || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  function dedupe(items) {
    const seenId = new Set(), seenUrl = new Set(), seenTitle = new Set(), out = [];
    for (const a of items || []) {
      const aid = String(a.id || ""), url = canonUrl(a.url), title = normTitle(a.title);
      if ((aid && seenId.has(aid)) || (url && seenUrl.has(url)) || (title && seenTitle.has(title))) continue;
      if (aid) seenId.add(aid);
      if (url) seenUrl.add(url);
      if (title) seenTitle.add(title);
      out.push(a);
    }
    return out;
  }

  function online() {
    try {
      const s = VS.store && VS.store.settings ? VS.store.settings() : null;
      return !s || s.articlesOnline !== false;
    } catch (e) { return true; }
  }

  /* ── Per-source list fetchers ───────────────────────────────────── */

  function batches(list, n) {
    const out = [];
    for (let i = 0; i < list.length; i += n) out.push(list.slice(i, i + n));
    return out;
  }

  async function fetchSimpleWiki(priority) {
    const titleCats = {};
    TITLES_SIMPLE.forEach(([t, c]) => { titleCats[t] = c; });
    /* Intro batches in parallel: four requests instead of four
       sequential round trips (the extracts batch limit is 20). */
    const groups = await Promise.all(batches(TITLES_SIMPLE.map(([t]) => t), WIKI_BATCH)
      .map((chunk) => fetchJson(wikiApiUrl("simple.wikipedia.org", {
        action: "query", format: "json", formatversion: 2,
        prop: "extracts|info|revisions", explaintext: 1, exsectionformat: "wiki",
        exintro: 1, exlimit: "max", inprop: "url", rvprop: "timestamp",
        titles: chunk.join("|"),
      }), SOURCE_TIMEOUT_MS, priority)));
    const pages = groups.flatMap((d) => (((d || {}).query || {}).pages || []));
    return normalizeSimpleWiki(pages, titleCats, { introOnly: true });
  }

  const WN_PORTALS = [
    ["Politics and conflicts", "politics"], ["Economy and business", "business"],
    ["Environment", "environment"], ["Health", "health"],
    ["Science and technology", "technology"], ["Sports", "sports"],
    ["Culture and entertainment", "arts"],
  ];
  async function fetchWikinews(priority) {
    const byId = new Map();
    /* Portals in parallel (one categorymembers + two batch calls
       each); sequentially this source alone blew the timeout. */
    /* Two portals at a time: seven portals at once meant 21 queued
       requests to one host and timeouts behind the browser's own
       per-host connection limit. */
    for (const slice of batches(WN_PORTALS, 2)) {
    await Promise.all(slice.map(async ([cat]) => {
      const d = await fetchJson(wikiApiUrl("en.wikinews.org", {
        action: "query", format: "json", formatversion: 2,
        list: "categorymembers", cmtitle: "Category:" + cat,
        cmlimit: 6, cmtype: "page", cmsort: "timestamp", cmdir: "desc",
        prop: "info|categories", inprop: "url", cllimit: "max",
      }), SOURCE_TIMEOUT_MS, priority).catch(() => null);
      const members = (((d || {}).query || {}).categorymembers || []).filter((m) => m.ns === 0);
      const titles = members.map((m) => m.title);
      if (!titles.length) return;
      const [infoD, introD] = await Promise.all([
        fetchJson(wikiApiUrl("en.wikinews.org", {
          action: "query", format: "json", formatversion: 2, prop: "info|categories",
          inprop: "url", cllimit: "max", titles: titles.join("|"),
        }), SOURCE_TIMEOUT_MS, priority).catch(() => null),
        fetchJson(wikiApiUrl("en.wikinews.org", {
          action: "query", format: "json", formatversion: 2, prop: "extracts",
          explaintext: 1, exintro: 1, exlimit: "max", titles: titles.join("|"),
        }), SOURCE_TIMEOUT_MS, priority).catch(() => null),
      ]);
      const pages = (((infoD || {}).query || {}).pages || []);
      const introByTitle = {};
      (((introD || {}).query || {}).pages || []).forEach((p) => { introByTitle[p.title] = p.extract || ""; });
      normalizeWikinews(pages, introByTitle).forEach((a) => {
        if (!byId.has(a.id)) byId.set(a.id, a);
      });
    }));
    }
    return [...byId.values()];
  }

  async function fetchGv(priority) {
    const catIds = Object.keys(GV_TOPIC_IDS).join(",");
    const listUrl = "https://globalvoices.org/wp-json/wp/v2/posts?per_page=15" +
      "&categories=" + encodeURIComponent(catIds) +
      "&_fields=id,date,slug,title,link,excerpt,categories,author";
    let d;
    try {
      d = await fetchJson(listUrl, SOURCE_TIMEOUT_MS, priority);
    } catch (e) {
      /* GV intermittently refuses whole networks at its edge; the
         worker replays the same trimmed query from its own egress. */
      const base = workerBase();
      if (!base) throw e;
      d = await fetchJson(base + "/gv-posts", SOURCE_TIMEOUT_MS, priority);
    }
    /* Author names in one batched users call (GV embeds none). */
    const authorNames = {};
    const authorIds = [...new Set((Array.isArray(d) ? d : []).map((p) => p.author).filter(Boolean))];
    if (authorIds.length) {
      try {
        const users = await fetchJson(
          "https://globalvoices.org/wp-json/wp/v2/users?include=" + authorIds.join(",") +
          "&per_page=100&_fields=id,name", SOURCE_TIMEOUT_MS, priority);
        (Array.isArray(users) ? users : []).forEach((u) => { authorNames[u.id] = u.name || ""; });
      } catch (e) { /* bylines fall back to the source name */ }
    }
    const main = normalizeGvPosts(d, GV_TOPIC_IDS, authorNames);
    let sport = [];
    try { sport = await fetchGvSports(priority); } catch (e) { /* the desk is a bonus shelf */ }
    const sportIds = new Set(sport.map((a) => a.id));
    return main.filter((a) => !sportIds.has(a.id)).concat(sport);
  }

  /* The sport desk: GV has no sports category, so its sport stories
     are found by search and kept only when the title or standfirst
     actually says sport. Direct first, worker replay as fallback —
     and a failure here never sinks the main GV list. */
  const GV_SPORT_TERMS = ["football", "olympic", "sport"];
  const GV_SPORT_WORD = /\b(sport|football|soccer|olympics?|athlete|championship|tournament|stadium|medal|league)\b/i;
  async function fetchGvSports(priority) {
    const fields = "&_fields=id,date,slug,title,link,excerpt,categories,author";
    let posts;
    try {
      const groups = await Promise.all(GV_SPORT_TERMS.map((term) =>
        fetchJson("https://globalvoices.org/wp-json/wp/v2/posts?search=" + term + fields,
          SOURCE_TIMEOUT_MS, priority)));
      posts = groups.flat();
    } catch (e) {
      const base = workerBase();
      if (!base) throw e;
      posts = await fetchJson(base + "/gv-search?terms=" + GV_SPORT_TERMS.join(","),
        SOURCE_TIMEOUT_MS, priority);
    }
    const arts = normalizeGvPosts((Array.isArray(posts) ? posts : []).filter((p) => {
      const hay = cleanText((p.title || {}).rendered || "") + " " + cleanText((p.excerpt || {}).rendered || "");
      return GV_SPORT_WORD.test(hay);
    }), GV_TOPIC_IDS);
    arts.forEach((a) => { a.category = "sports"; a.categoryName = categoryName("sports"); });
    return arts;
  }

  const CONV_PLAN = [
    ["us", 6, ["world", "politics", "business", "technology", "health", "environment", "education", "arts", "ethics"]],
    ["uk", 3, ["world", "politics", "business", "technology", "health", "environment", "education", "arts"]],
    ["au", 2, ["arts", "business", "education", "environment", "health", "politics", "technology"]],
    ["africa", 2, ["arts", "business", "education", "environment", "health", "politics", "technology"]],
    ["ca", 2, ["arts", "business", "education", "environment", "health", "politics", "technology"]],
  ];
  const CONV_EXTRA = [
    ["au", "books", "books", 6], ["africa", "climate", "environment", 4], ["ca", "culture", "society", 4],
  ];
  function convRequests() {
    const reqs = [];
    for (const [edition, limit, sections] of CONV_PLAN) {
      for (const section of sections) reqs.push({ edition, section, category: section, limit });
    }
    for (const [edition, section, category, limit] of CONV_EXTRA) {
      reqs.push({ edition, section, category, limit });
    }
    return reqs;
  }
  async function fetchConversation(priority) {
    const base = workerBase();
    if (!base) throw new Error("conversation worker not configured");
    const reqs = convRequests();
    const batches8 = batches(reqs, 8);
    const groups = await Promise.all(batches8.map(async (batch) => {
      const list = batch.map((r) => r.edition + ":" + r.section + ":" + r.limit).join(",");
      const d = await fetchJson(base + "/conv?list=" + encodeURIComponent(list), CONV_TIMEOUT_MS, priority);
      return Array.isArray(d && d.articles) ? d.articles : [];
    }));
    const items = groups.flat();
    return items.map(normalizeConvItem).filter(Boolean);
  }

  async function fetchRestBook(title, category, meta) {
    const slug = title.replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "").toLowerCase();
    const url = "https://" + meta.host + "/api/rest_v1/page/html/" + encodeURIComponent(title);
    let html;
    try {
      html = await fetchText(url, SOURCE_TIMEOUT_MS);
    } catch (e) {
      /* Wikisource rate-limits bursts (429): one retry after a pause
         lands most of them; the per-source cache keeps the rest. */
      if (!/http (429|5\d\d)/.test(String(e && e.message))) throw e;
      await new Promise((r) => setTimeout(r, 900));
      html = await fetchText(url, SOURCE_TIMEOUT_MS);
    }
    return normalizeRestBook({
      id: meta.prefix + slug,
      title,
      displayTitle: meta.displayTitle || null,
      category,
      url: "https://" + meta.host + "/wiki/" + encodeURIComponent(title.replace(/ /g, "_")),
      source: meta.source,
      license: meta.license,
      licenseUrl: meta.licenseUrl,
      changes: meta.changes,
      levelBand: meta.levelBand || null,
      level: meta.level || null,
      author: meta.author || "",
    }, html);
  }

  async function fetchBooks(priority) {
    void priority;
    /* Sequential on purpose: the REST endpoints rate-limit bursts
       (429s), and the per-source cache keeps every win. */
    const out = [];
    for (const [title, cat] of TITLES_KIDS) {
      const book = await fetchRestBook(title, cat, {
        host: "en.wikibooks.org", prefix: "wb-",
        source: "Wikibooks (Wikijunior)",
        license: "CC BY-SA 4.0", licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0/",
        changes: "The opening part only; pictures are left out. The full book continues at Wikibooks.",
        levelBand: "a1a2", level: "A1–A2", author: "Wikibooks contributors",
      }).catch(() => null);
      if (book) out.push(book);
    }
    for (const [title, cat, display, band] of TITLES_BOOKS) {
      const book = await fetchRestBook(title, cat, {
        host: "en.wikisource.org", prefix: "ws-",
        source: "Wikisource",
        license: "CC BY-SA 4.0", licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0/",
        changes: "The opening chapter only; pictures are left out. The full text continues at Wikisource.",
        levelBand: band || null, level: band === "advanced" ? "C1–C2" : null,
        displayTitle: display || null, author: "Wikisource contributors",
      }).catch(() => null);
      if (book) out.push(book);
    }
    return out;
  }

  const SOURCES = [
    { key: "simplewiki", fetch: (p) => fetchSimpleWiki(p) },
    { key: "wikinews", fetch: (p) => fetchWikinews(p) },
    { key: "globalvoices", fetch: (p) => fetchGv(p) },
    { key: "conversation", fetch: (p) => fetchConversation(p) },
    { key: "books", fetch: (p) => fetchBooks(p) },
  ];

  /* ── Cache (last good copy per source) ──────────────────────────── */
  const cacheAvailable = () => typeof caches !== "undefined" && !!caches.open;
  async function readCache() {
    if (!cacheAvailable()) return null;
    try {
      const cache = await caches.open(CACHE_NAME);
      const res = await cache.match("articles-index");
      if (!res) return null;
      const data = await res.json();
      return data && data.byKey && typeof data.byKey === "object" ? data : null;
    } catch (e) { return null; }
  }
  async function writeCache(data) {
    if (!cacheAvailable()) return;
    try {
      const cache = await caches.open(CACHE_NAME);
      await cache.put("articles-index", new Response(JSON.stringify(data), {
        headers: { "content-type": "application/json" },
      }));
    } catch (e) { /* a full cache must never break reading */ }
  }
  async function readBodyCache(id) {
    if (!cacheAvailable()) return null;
    try {
      const cache = await caches.open(CACHE_NAME);
      const res = await cache.match("body:" + id);
      return res ? await res.json() : null;
    } catch (e) { return null; }
  }
  async function writeBodyCache(id, article) {
    if (!cacheAvailable()) return;
    try {
      const cache = await caches.open(CACHE_NAME);
      await cache.put("body:" + id, new Response(JSON.stringify(article), {
        headers: { "content-type": "application/json" },
      }));
    } catch (e) { /* as above */ }
  }

  const sortNewest = (list) => list.slice().sort((a, b) =>
    String(b.published || "").localeCompare(String(a.published || "")));

  let loadPromise = null;

  /* One retry per source: transient timeouts under parallel load are
     common, and a second attempt seconds later usually lands. */
  async function fetchWithRetry(s, priority) {
    try {
      return await s.fetch(priority);
    } catch (e) {
      await new Promise((r) => setTimeout(r, 600));
      return s.fetch(priority);
    }
  }

  async function runNetwork(priority) {
    const results = await Promise.allSettled(SOURCES.map((s) => fetchWithRetry(s, priority)));
    const sources = [];
    const byKey = {};
    results.forEach((r, i) => {
      const key = SOURCES[i].key;
      if (r.status === "fulfilled" && Array.isArray(r.value)) {
        byKey[key] = r.value;
        sources.push({ key, ok: true, count: r.value.length });
      } else {
        byKey[key] = null;
        sources.push({ key, ok: false, error: String((r.reason && r.reason.message) || r.reason || "failed") });
      }
    });
    return { byKey, sources };
  }

  function mergeState(byKey, fetchedAt, stale, failedSources) {
    const merged = [];
    for (const s of SOURCES) {
      const list = byKey[s.key];
      if (Array.isArray(list)) merged.push(...list);
    }
    const list = sortNewest(dedupe(merged));
    try { VS.articlesFetch._count = list.length; } catch (e) { /* the nav-count mirror only */ }
    return {
      articles: list,
      fetchedAt,
      stale: !!stale,
      sources: failedSources || [],
    };
  }

  /* The seam: resolve with the cached shelf at once when there is one
     (`stale:true`, with `fresh` pending), otherwise with the network
     result. `fresh` resolves to the refreshed state (or the same
     state when the network failed and the cache was kept). */
  async function applyFresh(networkResult) {
    const { byKey, sources } = networkResult;
    const cached = await readCache();
    const prevByKey = (cached && cached.byKey) || {};
    const mergedByKey = {};
    let anyFresh = false;
    for (const s of SOURCES) {
      /* An empty fresh list never overwrites a stocked cache: a source
         that rate-limited or timed out into [] keeps its last copy. */
      if (Array.isArray(byKey[s.key]) && byKey[s.key].length) {
        mergedByKey[s.key] = byKey[s.key];
        anyFresh = true;
      } else if (Array.isArray(prevByKey[s.key]) && prevByKey[s.key].length) {
        mergedByKey[s.key] = prevByKey[s.key];
        if (Array.isArray(byKey[s.key])) {
          const st = sources.find((x) => x.key === s.key);
          if (st) { st.ok = false; st.error = "empty"; }
        }
      } else {
        mergedByKey[s.key] = Array.isArray(byKey[s.key]) ? byKey[s.key] : null;
        if (Array.isArray(byKey[s.key])) anyFresh = true;
      }
    }
    const fetchedAt = anyFresh ? Date.now() : (cached && cached.fetchedAt) || 0;
    if (anyFresh) await writeCache({ fetchedAt, byKey: mergedByKey });
    const state = mergeState(mergedByKey, fetchedAt, !anyFresh, sources);
    state.sources = sources;
    state.fresh = Promise.resolve(state);
    return state;
  }

  function load(opts) {
    const options = opts || {};
    if (loadPromise && !options.force) return loadPromise;
    const run = (async () => {
      const cached = await readCache();
      if (!online()) {
        if (cached) {
          const state = mergeState(cached.byKey, cached.fetchedAt, true,
            SOURCES.map((s) => ({ key: s.key, ok: false, error: "off" })));
          state.sources = SOURCES.map((s) => ({ key: s.key, ok: Array.isArray(cached.byKey[s.key]), error: "off" }));
          state.fresh = Promise.resolve(state);
          return state;
        }
        const empty = {
          articles: [], fetchedAt: 0, stale: false,
          sources: SOURCES.map((s) => ({ key: s.key, ok: false, error: "off" })),
        };
        empty.fresh = Promise.resolve(empty);
        return empty;
      }
      const freshPromise = runNetwork(options.background ? "low" : undefined).then(applyFresh);
      if (cached && !options.force) {
        const state = mergeState(cached.byKey, cached.fetchedAt, true, []);
        state.sources = SOURCES.map((s) => ({ key: s.key, ok: Array.isArray(cached.byKey[s.key]) }));
        state.fresh = freshPromise;
        return state;
      }
      const fresh = await freshPromise;
      return Object.assign({}, fresh, { fresh: Promise.resolve(fresh) });
    })();
    loadPromise = run.then((state) => { loadPromise = null; return state; },
      (err) => { loadPromise = null; throw err; });
    return loadPromise;
  }

  /* Reading one article's body (lazy for the list-only sources). */
  async function loadBody(article) {
    if (!article || Array.isArray(article.body)) return article;
    const cached = await readBodyCache(article.id);
    if (cached && Array.isArray(cached.body)) {
      return Object.assign({}, article, cached);
    }
    let full = null;
    if (article.sourceKey === "simplewiki" || article.sourceKey === "wikinews") {
      const host = article.sourceKey === "simplewiki" ? "simple.wikipedia.org" : "en.wikinews.org";
      const d = await fetchJson(wikiApiUrl(host, {
        action: "query", format: "json", formatversion: 2,
        prop: "extracts|info|revisions", explaintext: 1, exsectionformat: "wiki",
        inprop: "url", rvprop: "timestamp", titles: article.title,
      }), SOURCE_TIMEOUT_MS);
      const pages = (((d || {}).query || {}).pages || []);
      const normalized = article.sourceKey === "simplewiki"
        ? normalizeSimpleWiki(pages, {}, {})[0]
        : normalizeWikinews(pages, {})[0];
      if (normalized && Array.isArray(normalized.body)) full = normalized;
    } else if (article.sourceKey === "globalvoices") {
      const m = String(article.id).match(/^gv-(\d+)$/);
      if (!m) return null;
      let post;
      try {
        post = await fetchJson(
          "https://globalvoices.org/wp-json/wp/v2/posts/" + m[1] + "?_fields=content,title",
          SOURCE_TIMEOUT_MS);
      } catch (e) {
        const base = workerBase();
        if (!base) throw e;
        post = await fetchJson(base + "/gv-post?id=" + m[1], SOURCE_TIMEOUT_MS);
      }
      full = normalizeGvSingle(post, article);
      if (!full) return null;
    }
    if (!full) return null;
    const merged = Object.assign({}, article, {
      body: full.body, words: full.words, minutes: full.minutes,
      author: full.author || article.author,
    });
    await writeBodyCache(article.id, merged);
    return merged;
  }

  function workerBase() {
    try {
      const raw = VS.articlesFetch && VS.articlesFetch.CONFIG &&
        typeof VS.articlesFetch.CONFIG.workerUrl === "string"
        ? VS.articlesFetch.CONFIG.workerUrl : "";
      return raw.trim().replace(/\/+$/, "");
    } catch (e) { return ""; }
  }

  VS.articlesFetch = {
    CONFIG: { workerUrl: "https://volish-articles.nagdista.workers.dev" },
    TAXONOMY,
    SOURCE_KEYS,
    SOURCE_NAMES,
    TITLES_SIMPLE,
    TITLES_KIDS,
    TITLES_BOOKS,
    GV_TOPIC_IDS,
    categoryOf,
    categoryName,
    online,
    wikiApiUrl,
    blocksFromExtract,
    blocksFromHtml,
    normalizeSimpleWiki,
    normalizeWikinews,
    normalizeRestBook,
    normalizeGvPosts,
    normalizeGvSingle,
    normalizeConvItem,
    blocksFromText,
    pastedArticle,
    findInBlocks,
    PASTE_MAX_CHARS,
    dedupe,
    load,
    loadBody,
  };
})();
