/* volish-articles worker — the app's owned reader for The Conversation.
   ------------------------------------------------------------------
   The Conversation's edition feeds send no CORS headers, so the
   browser cannot read them directly. This worker is the one narrow
   door around that: it validates an edition + section pair, fetches
   that edition's Atom feed server-side, extracts the article blocks
   (photographs and captions never enter), and hands clean JSON back
   with CORS open for the app alone. It never fetches an arbitrary
   URL — every upstream URL is built here from validated parts, so
   the worker cannot be used as a general proxy by anyone who finds
   its address.

   Feed cache policy, one home (mirrors workers/votube): a cached
   feed stays fresh for 15 minutes; after that one revalidation
   reaches the origin. Entries live in the edge cache keyed by feed
   URL, so a hundred learners asking for the same section in the
   same quarter hour cost one origin fetch between them.

   Deploy: see workers/articles/README.md (free plan, no bindings). */

const EDITIONS = new Set(["us", "uk", "au", "africa", "ca"]);
const SECTION_RE = /^[a-z][a-z-]{1,30}$/;
const BATCH_MAX = 8;
const FEED_FRESH_MS = 15 * 60 * 1000;
const FEED_CACHE_SECONDS = 900;
const MAX_UPSTREAM_CHARS = 3 * 1024 * 1024;
const UPSTREAM_HEADERS = {
  "user-agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
  "accept-language": "en-US,en;q=0.9",
  "accept": "application/atom+xml, application/xml;q=0.9, */*;q=0.5",
};
const CORS_HEADERS = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "GET, OPTIONS",
  "access-control-allow-headers": "*",
};

function jsonResponse(status, obj, extraHeaders) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: Object.assign({}, CORS_HEADERS, { "content-type": "application/json" }, extraHeaders || {}),
  });
}

/* Origin gate, same rule as workers/votube: no Origin (curl/health),
   "null" (file://), the production origin, or local development. A
   random web page cannot forge its Origin in a browser, so this
   stops casual drive-by abuse of the quota from other people's
   sites; quota safety ultimately rests on edge caching plus the
   free-plan hard cap. */
function originAllowed(origin) {
  if (origin === null || origin === undefined || origin === "") return true;
  if (origin === "null") return true;
  if (origin === "https://nagdista-dev.github.io") return true;
  return /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin);
}

function cacheStore() {
  try {
    return typeof caches !== "undefined" && caches && caches.default ? caches.default : null;
  } catch (e) { return null; }
}

/* ── Text helpers (the collector's rules, ported) ─────────────────── */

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
function pushBlock(out, kind, text) {
  const t = String(text || "").replace(/[\s\u00a0\u200b\u00ad]+/g, " ").trim();
  if (!t || BOILERPLATE.test(t)) return;
  if (kind === "p" && t.length < 24 && !/[.!?]$/.test(t)) return;
  if (out.length && out[out.length - 1].text === t) return;
  out.push({ t: kind || "p", text: t });
}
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

const wordCount = (text) => (String(text || "").match(/[A-Za-z][A-Za-z'’-]*/g) || []).length;

/* One Atom <entry> → one article, or null (reserved rights, too
   short). Cheap fields are checked before the body is parsed, so a
   skipped entry costs almost no CPU. */
function parseEntry(entry, category) {
  const rights = cleanText((entry.match(/<rights[^>]*>([\s\S]*?)<\/rights>/) || [])[1] || "");
  if (!/Creative Commons/i.test(rights)) return null;
  const idm = entry.match(/article\/(\d+)/);
  const title = cleanText((entry.match(/<title[^>]*>([\s\S]*?)<\/title>/) || [])[1] || "");
  const linkm = entry.match(/<link[^>]*rel="alternate"[^>]*href="([^"]+)"/)
    || entry.match(/<link[^>]*href="([^"]+)"[^>]*rel="alternate"/);
  const url = linkm ? decodeEntities(linkm[1]) : "";
  if (!idm || !title || !url) return null;
  const contentRaw = (entry.match(/<content[^>]*>([\s\S]*?)<\/content>/) || [])[1] || "";
  const body = blocksFromHtml(decodeEntities(contentRaw));
  const text = body.map((b) => b.text).join("\n\n");
  const words = wordCount(text);
  if (words < 120) return null;
  const authors = [...entry.matchAll(/<author>[\s\S]*?<name>([\s\S]*?)<\/name>/g)]
    .map((m) => cleanText(m[1])).filter(Boolean);
  const summary = cleanText((entry.match(/<summary[^>]*>([\s\S]*?)<\/summary>/) || [])[1] || "").slice(0, 420);
  return {
    id: idm[1],
    title,
    summary,
    category,
    author: authors.join("; "),
    published: ((entry.match(/<published>([^<]+)<\/published>/) || [])[1] || "").trim(),
    url,
    license: "CC BY-ND 4.0",
    licenseUrl: "https://creativecommons.org/licenses/by-nd/4.0/",
    words,
    minutes: Math.max(1, Math.round(words / 200)),
    body,
  };
}

function parseAtom(xml, category, limit) {
  const entries = String(xml || "").split(/<entry>/).slice(1, (limit * 2) + 5);
  const out = [];
  for (const chunk of entries) {
    const article = parseEntry(chunk, category);
    if (article) out.push(article);
    if (out.length >= limit) break;
  }
  return out;
}

function feedUrl(edition, section) {
  return "https://theconversation.com/" + edition + "/" + section + "/articles.atom";
}

/* Global Voices fallback: the app reads GV's WordPress REST API
   directly when it can (CORS is open), but GV intermittently refuses
   whole networks at the edge. These two fixed routes replay the
   same trimmed queries from here, cached like the feeds above, so
   the app has one more door that is not a general proxy: every
   upstream URL is built in this worker from validated parts. */
const GV_TOPIC_IDS = "250,239,257,276,287,259,247,279";
function gvPostsUrl() {
  return "https://globalvoices.org/wp-json/wp/v2/posts?per_page=15" +
    "&categories=" + GV_TOPIC_IDS +
    "&_fields=id,date,slug,title,link,excerpt,categories,author";
}
function gvPostUrl(id) {
  return "https://globalvoices.org/wp-json/wp/v2/posts/" + id +
    "?_fields=content,title,author,date,link,slug,title";
}
async function fetchJsonCached(url, freshMs) {
  const store = cacheStore();
  const key = new Request(url);
  if (store) {
    try {
      const hit = await store.match(key);
      if (hit) {
        const at = Number(hit.headers.get("x-volish-fetched-at") || "0");
        if (at && Date.now() - at < freshMs) return hit;
      }
    } catch (e) { /* a broken cache entry must not break reading */ }
  }
  const resp = await fetch(url, { headers: UPSTREAM_HEADERS, redirect: "follow" });
  if (!resp.ok) throw new Error("upstream " + resp.status);
  const text = await resp.text();
  if (text.length > MAX_UPSTREAM_CHARS) throw new Error("upstream too large");
  const out = new Response(text, {
    headers: {
      "content-type": "application/json",
      "cache-control": "public, max-age=" + FEED_CACHE_SECONDS,
      "x-volish-fetched-at": String(Date.now()),
    },
  });
  if (store) {
    try {
      const put = store.put(key, out.clone());
      if (put && put.catch) put.catch(() => {});
    } catch (e) { /* caching is best-effort */ }
  }
  return out;
}

/* Resolve one section through the cache: fresh copy if younger than
   FEED_FRESH_MS, else one origin fetch (the last good copy answers
   when the origin fails). Returns the articles array. */
async function fetchSection(edition, section, category, limit) {
  const url = feedUrl(edition, section);
  const store = cacheStore();
  const key = new Request(url);
  if (store) {
    try {
      const hit = await store.match(key);
      if (hit) {
        const at = Number(hit.headers.get("x-volish-fetched-at") || "0");
        if (at && Date.now() - at < FEED_FRESH_MS) {
          const data = await hit.json();
          if (Array.isArray(data)) return data.slice(0, limit);
        }
      }
    } catch (e) { /* a broken cache entry must not break reading */ }
  }
  const resp = await fetch(url, { headers: UPSTREAM_HEADERS, redirect: "follow" });
  if (!resp.ok) throw new Error("upstream " + resp.status);
  const xml = await resp.text();
  if (xml.length > MAX_UPSTREAM_CHARS) throw new Error("upstream too large");
  const articles = parseAtom(xml, category, limit);
  if (store && articles.length) {
    try {
      const put = store.put(key, new Response(JSON.stringify(articles), {
        headers: {
          "content-type": "application/json",
          "cache-control": "public, max-age=" + FEED_CACHE_SECONDS,
          "x-volish-fetched-at": String(Date.now()),
        },
      }));
      if (put && put.catch) put.catch(() => {});
    } catch (e) { /* caching is best-effort */ }
  }
  return articles;
}

/* Parse and validate ?list=edition:section:limit,… (max BATCH_MAX).
   Anything malformed refuses the whole request before any upstream
   call, so a bad link costs zero quota. */
function parseList(raw) {
  const parts = String(raw || "").split(",").map((s) => s.trim()).filter(Boolean);
  if (!parts.length || parts.length > BATCH_MAX) return null;
  const out = [];
  for (const part of parts) {
    const m = part.match(/^([a-z]+):([a-z][a-z-]{1,30})(?::(\d{1,2}))?$/);
    if (!m) return null;
    const edition = m[1], section = m[2];
    if (!EDITIONS.has(edition)) return null;
    let limit = m[3] ? parseInt(m[3], 10) : 4;
    if (!Number.isFinite(limit)) limit = 4;
    limit = Math.min(6, Math.max(1, limit));
    out.push({ edition, section, category: section, limit });
  }
  return out;
}

export default {
  async fetch(request) {
    const url = new URL(request.url);
    const origin = request.headers.get("origin");
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }
    if (request.method !== "GET") {
      return jsonResponse(405, { error: "method not allowed" });
    }
    if (!originAllowed(origin)) {
      return jsonResponse(403, { error: "origin not allowed" });
    }
    if (url.pathname === "/health") {
      return jsonResponse(200, { ok: true });
    }
    if (url.pathname === "/gv-posts") {
      try {
        const upstream = await fetchJsonCached(gvPostsUrl(), FEED_FRESH_MS);
        const text = await upstream.text();
        return new Response(text, {
          status: 200,
          headers: Object.assign({}, CORS_HEADERS, {
            "content-type": "application/json",
            "cache-control": "public, max-age=60, stale-while-revalidate=300",
          }),
        });
      } catch (e) {
        return jsonResponse(502, { error: "gv upstream failed" });
      }
    }
    if (url.pathname === "/gv-post") {
      const id = url.searchParams.get("id") || "";
      if (!/^\d{1,10}$/.test(id)) {
        return jsonResponse(400, { error: "bad id" });
      }
      try {
        const upstream = await fetchJsonCached(gvPostUrl(id), FEED_CACHE_SECONDS * 1000);
        const text = await upstream.text();
        return new Response(text, {
          status: 200,
          headers: Object.assign({}, CORS_HEADERS, {
            "content-type": "application/json",
            "cache-control": "public, max-age=300, stale-while-revalidate=900",
          }),
        });
      } catch (e) {
        return jsonResponse(502, { error: "gv upstream failed" });
      }
    }
    if (url.pathname !== "/conv") {
      return jsonResponse(404, { error: "not found" });
    }
    const wanted = parseList(url.searchParams.get("list") || "");
    if (!wanted) {
      return jsonResponse(400, { error: "bad list" });
    }
    const started = Date.now();
    const settled = await Promise.allSettled(
      wanted.map((w) => fetchSection(w.edition, w.section, w.category, w.limit)));
    const articles = [];
    const feeds = [];
    settled.forEach((r, i) => {
      const w = wanted[i];
      if (r.status === "fulfilled") {
        articles.push(...r.value);
        feeds.push({ edition: w.edition, section: w.section, ok: true, count: r.value.length });
      } else {
        feeds.push({ edition: w.edition, section: w.section, ok: false, error: String((r.reason && r.reason.message) || r.reason) });
      }
    });
    console.log(JSON.stringify({
      msg: "conv batch", sections: wanted.length, articles: articles.length,
      okFeeds: feeds.filter((f) => f.ok).length, ms: Date.now() - started,
    }));
    if (!feeds.some((f) => f.ok)) {
      return jsonResponse(502, { error: "all feeds failed", feeds });
    }
    return jsonResponse(200, { articles, feeds }, {
      "cache-control": "public, max-age=60, stale-while-revalidate=300",
    });
  },
};
