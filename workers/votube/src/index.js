/* volish-votube worker — the app's owned RSS/page reader.
   ------------------------------------------------------------------
   YouTube's RSS and channel pages send no CORS headers, so the
   browser cannot read them directly. This worker is the one
   narrow door around that: it validates a channel id / handle /
   vanity name, fetches the matching YouTube URL server-side, and
   hands the body back with CORS open for the app alone. It never
   fetches an arbitrary URL — every upstream URL is built here
   from a validated component, so the worker cannot be used as a
   general proxy by anyone who finds its address.

   Deploy: see workers/votube/README.md (free plan, no bindings). */

const UC_RE = /^UC[0-9A-Za-z_-]{22}$/;
const VIDEO_RE = /^[0-9A-Za-z_-]{11}$/;
const MAX_UPSTREAM_CHARS = 3 * 1024 * 1024;
/* Feed cache policy, one home. A cached copy stays fresh for 15
   minutes (the app itself does not re-check a channel for an hour);
   after that one revalidation reaches YouTube. The copy lives for
   six hours so a failing upstream can still be answered from the
   last good feed instead of handing the learner an error. */
const FEED_FRESH_MS = 15 * 60 * 1000;
const FEED_CACHE_SECONDS = 6 * 60 * 60;
/* One batched check may name this many channels: enough to turn a
   thirty-channel first run into four requests, small enough that a
   single slow feed cannot hold the whole answer for long. */
const FEED_BATCH_MAX = 8;
/* Browser-like headers: YouTube serves datacenter egress (this
   worker) a consent redirect that a browser-shaped request
   mostly avoids — and when it does redirect, the consent flow
   below cooperates instead of erroring out. */
const UPSTREAM_HEADERS = {
  "user-agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
  "accept-language": "en-US,en;q=0.9",
  "accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
};
const CORS_HEADERS = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "GET, OPTIONS",
  "access-control-allow-headers": "*",
};

function jsonResponse(status, obj) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: { ...CORS_HEADERS, "content-type": "application/json" },
  });
}

/* A handle (one leading @ is stripped by the caller): letters and
   numbers in any script plus the separators . _ - and the middle
   dot, 3-30 code points, never starting or ending with a
   separator — the same rule the app applies before sending. */
const HANDLE_SEPS = "._-\u00B7";
const HANDLE_CHAR_RE = /^[\p{L}\p{N}._\-\u00B7]$/u;

/* A bare legacy vanity name (the app sends it without @): 3-30
   characters, no slash, space or query/fragment marks. Kept for
   /feed?user= because older installed app builds still ask for it;
   the current app treats a bare name as a handle and never sends
   user= (a bare-name feed can return a different channel sharing
   the display name — live-verified). */
function validUserName(name) {
  return typeof name === "string" && [...name].length >= 3 && [...name].length <= 30 &&
    !/[\s/?&#@]/.test(name);
}

function validHandle(handle) {
  if (typeof handle !== "string") return false;
  const chars = [...handle];
  if (chars.length < 3 || chars.length > 30) return false;
  if (HANDLE_SEPS.includes(chars[0]) || HANDLE_SEPS.includes(chars[chars.length - 1])) return false;
  return chars.every((c) => HANDLE_CHAR_RE.test(c));
}

/* Origin gate for /feed and /channel. Allowed: no Origin header
   at all (curl / health checks), "null" (the file:// build of the
   app), the production origin exactly, and local development on
   http://localhost / http://127.0.0.1 with any port. WHY: a random
   web page cannot forge its Origin in a browser, so this stops
   casual drive-by abuse of the quota from other people's sites.
   Honest limit: a scripted client CAN forge Origin — quota safety
   ultimately rests on response caching plus the free-plan hard
   cap (see README "Security & abuse"). */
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

async function cacheMatch(request) {
  const store = cacheStore();
  if (!store) return null;
  try { return await store.match(request); } catch (e) { return null; }
}

async function storeInCache(request, response, ctx, maxAgeSeconds) {
  const store = cacheStore();
  if (!store) return;
  try {
    const cachedResponse = new Response(await response.clone().text(), {
      status: response.status,
      headers: {
        ...Object.fromEntries(response.headers.entries()),
        "access-control-allow-origin": "*",
        "cache-control": "public, max-age=" + maxAgeSeconds,
      },
    });
    const put = store.put(request, cachedResponse);
    if (put && typeof put.catch === "function") put.catch(() => {});
    if (ctx && typeof ctx.waitUntil === "function") ctx.waitUntil(put);
    else await put;
  } catch (e) { /* best-effort: the live response still goes out */ }
}

/* ── Feed cache, shared by /feed and /feeds ─────────────────────
   One cache entry per channel, keyed by the same URL /feed uses,
   so a batch and a single check never fetch the same channel
   twice. Entries carry their ETag and the moment they were read;
   "fresh" is 15 minutes, and a stale entry is revalidated once.
   When YouTube itself fails (transport or 5xx), the last good copy
   is served instead — an outage must not empty the learner's feed. */
function feedUrl(id) {
  return "https://www.youtube.com/feeds/videos.xml?channel_id=" + id;
}

function feedCacheKey(id, request) {
  return new Request(new URL("/feed?id=" + encodeURIComponent(id), request.url).href, { method: "GET" });
}

function feedEtag(text) {
  let a = 0x811c9dc5;
  let b = 0;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    a = Math.imul(a ^ c, 16777619);
    b = (Math.imul(b, 31) + c) | 0;
  }
  return '"' + (a >>> 0).toString(16) + "-" + (b >>> 0).toString(16) + "-" + text.length.toString(16) + '"';
}

function feedHeaders(etag, contentType) {
  const headers = {
    ...CORS_HEADERS,
    "content-type": contentType || "text/xml; charset=utf-8",
    "cache-control": "public, max-age=900",
    "x-volish-fetched-at": String(Date.now()),
  };
  if (etag) headers.etag = etag;
  return headers;
}

/* Resolve one channel's feed through the cache. Returns
   { status, text, contentType, etag } — the caller builds its own
   response. A missing cache API simply means every call is live. */
async function loadFeed(id, request, ctx, forceFresh) {
  const key = feedCacheKey(id, request);
  const hit = await cacheMatch(key);
  let cached = "";
  let cachedType = "";
  let cachedEtag = "";
  let cachedAt = 0;
  if (hit) {
    cached = await hit.text();
    cachedType = hit.headers.get("content-type") || "";
    cachedEtag = hit.headers.get("etag") || feedEtag(cached);
    cachedAt = Number(hit.headers.get("x-volish-fetched-at") || "0");
    if (!forceFresh && cachedAt && Date.now() - cachedAt < FEED_FRESH_MS) {
      return { status: 200, text: cached, contentType: cachedType, etag: cachedEtag };
    }
  }

  const result = await fetchUpstreamText(feedUrl(id));
  if (result.error) {
    if (cached) return { status: 200, text: cached, contentType: cachedType, etag: cachedEtag };
    const text = await result.error.text();
    return { status: result.error.status, text, contentType: "application/json", etag: "" };
  }
  if (result.status === 200) {
    const etag = feedEtag(result.text);
    const response = new Response(result.text, {
      status: 200,
      headers: feedHeaders(etag, result.contentType),
    });
    await storeInCache(key, response, ctx, FEED_CACHE_SECONDS);
    return { status: 200, text: result.text, contentType: result.contentType, etag };
  }
  /* A 5xx is an outage, not evidence the feed is gone: serve the
     last good copy when one exists. A genuine 404 still passes
     through, so the app can say "not found" honestly. */
  if (cached && result.status >= 500) {
    return { status: 200, text: cached, contentType: cachedType, etag: cachedEtag };
  }
  return { status: result.status, text: result.text, contentType: result.contentType, etag: "" };
}

/* Upstream fetch with a redirect lockdown, plus one cooperating
   exception. Manual redirects are followed at most 3 times and
   ONLY to https on youtube.com hosts — any other target is a 502,
   so the worker never becomes an open redirector. The exception:
   Cloudflare egress IPs get bounced to YouTube's consent page
   (live-verified: cookie retry alone did not clear it). So every
   request starts with pre-seeded consent cookies, and on a
   redirect to consent.youtube.com (max once) we also submit its
   first form when present, harvest cookies into the jar, then
   RE-FETCH the original URL once and proceed normally from that
   response (its own chain still locked as above). Cookies from
   every response in the chain feed the jar. A 3xx without
   Location is returned as-is. Resolves {status, text,
   contentType} or {error: Response} for the 502 shapes. */
/* Minimal entity decoder for consent-form attribute values
   (single pass, like the app's: &amp; must not double-decode). */
function decodeHtmlEntities(s) {
  return String(s || "").replace(/&(#x[0-9A-Fa-f]+|#[0-9]+|amp|lt|gt|quot|apos);/g, (m, body) => {
    if (body === "amp") return "&";
    if (body === "lt") return "<";
    if (body === "gt") return ">";
    if (body === "quot") return '"';
    if (body === "apos") return "'";
    const cp = body[1] === "x" ? parseInt(body.slice(2), 16) : parseInt(body.slice(1), 10);
    return Number.isFinite(cp) && cp >= 0 && cp <= 0x10FFFF ? String.fromCodePoint(cp) : m;
  });
}

/* The consent page's first form, if any: {action, fields} for a
   usable submit, {invalid: true} when an action is present but
   leaves the allowlist (caller aborts 502), null when there is
   no form to cooperate with (cookie-only retry still applies). */
function parseConsentForm(html, baseUrl) {
  const formM = /<form\b[^>]*>/i.exec(html);
  if (!formM) return null;
  const actionM = /\baction="([^"]*)"/i.exec(formM[0]);
  if (!actionM) return null;
  let action;
  try { action = new URL(decodeHtmlEntities(actionM[1]), baseUrl); } catch (e) {
    return { invalid: true };
  }
  if (action.protocol !== "https:" ||
      (action.hostname !== "consent.youtube.com" && action.hostname !== "www.youtube.com")) {
    return { invalid: true };
  }
  const rest = html.slice(formM.index + formM[0].length, formM.index + formM[0].length + 20000);
  const fields = [];
  for (const m of rest.matchAll(/<input\b[^>]*>/gi)) {
    const tag = m[0];
    if (!/\btype="hidden"/i.test(tag)) continue;
    const nameM = /\bname="([^"]*)"/i.exec(tag);
    if (!nameM) continue;
    const valueM = /\bvalue="([^"]*)"/i.exec(tag);
    fields.push([decodeHtmlEntities(nameM[1]), valueM ? decodeHtmlEntities(valueM[1]) : ""]);
  }
  return { action: action.href, fields };
}

async function fetchUpstreamText(originalUrl) {
  /* Pre-seeded consent cookie: a bare SOCS=CAI is the value that
     clears YouTube's consent wall from Cloudflare egress —
     live-verified 2026-12-14, while the longer SOCS + CONSENT pair
     the worker used before was bounced to consent.youtube.com every
     time. Harvested cookies overwrite this on name conflict.
     Harmless when no wall is present. */
  const jar = new Map([["SOCS", "SOCS=CAI"]]);
  const harvest = (resp) => {
    try {
      const raw = typeof resp.headers.getSetCookie === "function"
        ? resp.headers.getSetCookie()
        : (resp.headers.get("set-cookie") ? [resp.headers.get("set-cookie")] : []);
      for (const entry of raw) {
        const pair = String(entry).split(";")[0].trim();
        const eq = pair.indexOf("=");
        if (eq > 0) jar.set(pair.slice(0, eq).trim(), pair);
      }
    } catch (e) { /* cookies are best-effort */ }
  };
  const readBody = async (upstream) => {
    const text = await upstream.text();
    if (text.length > MAX_UPSTREAM_CHARS) {
      return { error: jsonResponse(502, { error: "upstream response too large" }) };
    }
    return { status: upstream.status, text, contentType: upstream.headers.get("content-type") };
  };

  let current = originalUrl;
  let consentUsed = false;
  let redirects = 0;
  for (;;) {
    const headers = { ...UPSTREAM_HEADERS };
    if (jar.size) headers.cookie = [...jar.values()].join("; ");
    let upstream;
    try {
      upstream = await fetch(current, { headers, redirect: "manual" });
    } catch (e) {
      return { error: jsonResponse(502, { error: "upstream fetch failed" }) };
    }
    harvest(upstream);
    if (upstream.status < 300 || upstream.status >= 400) {
      return readBody(upstream);
    }
    const location = upstream.headers.get("location");
    if (!location) return readBody(upstream);
    let next;
    try { next = new URL(location, current); } catch (e) {
      return { error: jsonResponse(502, { error: "bad upstream redirect" }) };
    }
    if (next.hostname === "consent.youtube.com" && next.protocol === "https:") {
      if (consentUsed) {
        return { error: jsonResponse(502, { error: "upstream redirect not allowed" }) };
      }
      consentUsed = true;
      try {
        const consentResp = await fetch(next.href, { headers, redirect: "manual" });
        harvest(consentResp);
        /* Best-effort form cooperation: submit the consent page's
           first form (hidden fields) so YouTube actually records
           the consent, then retry the original with the jar.
           No form / unparsable form → cookie-only retry (v3
           behavior). A form leaving the allowlist aborts 502. */
        try {
          const consentHtml = await consentResp.text();
          const form = parseConsentForm(consentHtml, next.href);
          if (form && form.invalid) {
            return { error: jsonResponse(502, { error: "bad consent form action" }) };
          }
          if (form) {
            const formHeaders = { ...UPSTREAM_HEADERS, "content-type": "application/x-www-form-urlencoded" };
            if (jar.size) formHeaders.cookie = [...jar.values()].join("; ");
            const formResp = await fetch(form.action, {
              method: "POST",
              headers: formHeaders,
              body: new URLSearchParams(form.fields).toString(),
              redirect: "manual",
            });
            harvest(formResp);
          }
        } catch (e) { /* form cooperation is best-effort */ }
      } catch (e) {
        return { error: jsonResponse(502, { error: "upstream fetch failed" }) };
      }
      current = originalUrl;
      redirects = 0;
      continue;
    }
    if (next.protocol !== "https:" ||
        (next.hostname !== "www.youtube.com" && next.hostname !== "youtube.com")) {
      return { error: jsonResponse(502, { error: "upstream redirect not allowed" }) };
    }
    if (redirects >= 3) {
      return { error: jsonResponse(502, { error: "too many upstream redirects" }) };
    }
    redirects++;
    current = next.href;
  }
}

async function fetchUpstream(url, fallbackType) {
  const result = await fetchUpstreamText(url);
  if (result.error) return result.error;
  return new Response(result.text, {
    status: result.status,
    headers: {
      ...CORS_HEADERS,
      "content-type": result.contentType || fallbackType,
    },
  });
}

/* Channel-page extraction (server-side twin of the app's old
   parser): canonical link vs RSS-alternate channel_id must agree
   when both are present; avatar from og:image, else the first
   avatar thumbnails JSON URL — yt3 hosts only, bounded length. */
const AVATAR_RE = /^https:\/\/(yt3\.googleusercontent\.com|yt3\.ggpht\.com)\/[^\s"']+$/;
const CANONICAL_UC_RE = /\/channel\/(UC[0-9A-Za-z_-]{22})(?![0-9A-Za-z_-])/;
const RSS_UC_RE = /[?&]channel_id=(UC[0-9A-Za-z_-]{22})(?![0-9A-Za-z_-])/;

function validAvatarUrl(url) {
  return typeof url === "string" && url.length <= 600 && AVATAR_RE.test(url) ? url : "";
}

function extractChannelPage(text) {
  let canonical = "";
  let rss = "";
  for (const m of text.matchAll(/<link\b[^>]*>/g)) {
    const tag = m[0];
    const hrefM = /\bhref="([^"]*)"/.exec(tag);
    if (!hrefM) continue;
    if (!canonical && /\brel="canonical"/.test(tag)) {
      const uc = CANONICAL_UC_RE.exec(hrefM[1]);
      if (uc) canonical = uc[1];
    }
    if (!rss && hrefM[1].includes("feeds/videos.xml")) {
      const uc = RSS_UC_RE.exec(hrefM[1]);
      if (uc) rss = uc[1];
    }
  }
  if (canonical && rss && canonical !== rss) return { mismatch: true };
  const id = canonical || rss;
  if (!UC_RE.test(id)) return { mismatch: false, id: "" };
  let avatar = "";
  for (const m of text.matchAll(/<meta\b[^>]*>/g)) {
    if (!/\bproperty="og:image"/.test(m[0])) continue;
    const contentM = /\bcontent="([^"]*)"/.exec(m[0]);
    avatar = contentM ? validAvatarUrl(contentM[1]) : "";
    break;
  }
  if (!avatar) {
    const jsonM = /"avatar"\s*:\s*\{\s*"thumbnails"\s*:\s*\[\s*\{\s*"url"\s*:\s*"(https:\/\/yt3[^"\s]+)"/.exec(text);
    if (jsonM) avatar = validAvatarUrl(jsonM[1]);
  }
  return { mismatch: false, id, avatar };
}

/* ── Handle resolution, no key ──────────────────────────────────
   YouTube's own navigation resolver — the endpoint the site's
   search box uses to turn a pasted /@handle into a channel — is
   public JSON and is not behind the consent wall that stops the
   HTML channel page (live-verified 2026-12-14 from Cloudflare
   egress). One small POST per handle, cached for an hour. No API
   key, no account, no billing. A UC id needs no lookup at all:
   it is already the identity this worker takes. */
const YTI_CLIENT_VERSION = "2.20251201.00.00";

async function resolveHandle(handle) {
  let resp;
  try {
    resp = await fetch(
      "https://www.youtube.com/youtubei/v1/navigation/resolve_url?prettyPrint=false",
      {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "origin": "https://www.youtube.com",
          "user-agent": UPSTREAM_HEADERS["user-agent"],
        },
        body: JSON.stringify({
          context: {
            client: { clientName: "WEB", clientVersion: YTI_CLIENT_VERSION, hl: "en", gl: "US" },
          },
          url: "https://www.youtube.com/@" + encodeURIComponent(handle),
        }),
        redirect: "manual",
      });
  } catch (e) {
    return { error: jsonResponse(502, { error: "upstream fetch failed" }) };
  }
  if (resp.status === 404) return { error: jsonResponse(404, { error: "channel not found" }) };
  if (resp.status !== 200) return { error: jsonResponse(502, { error: "upstream fetch failed" }) };
  let data;
  try { data = await resp.json(); } catch (e) {
    return { error: jsonResponse(502, { error: "bad upstream answer" }) };
  }
  const endpoint = data && data.endpoint && typeof data.endpoint === "object" ? data.endpoint : null;
  const browse = endpoint && endpoint.browseEndpoint && typeof endpoint.browseEndpoint === "object"
    ? endpoint.browseEndpoint : null;
  const id = browse && typeof browse.browseId === "string" ? browse.browseId : "";
  if (!UC_RE.test(id)) return { error: jsonResponse(404, { error: "channel not found" }) };
  return { id };
}

/* ── Captions for the Shadowing room (/captions) ─────────────────
   The app needs a video's English subtitle timings (tap-a-word
   restart, chunk loops), which the web player's own tracks no
   longer give away: their timedtext URLs carry exp=xpe and answer
   an empty 200 to any request without a browser-minted PoToken.
   The mobile InnerTube clients still hand out plain signed track
   URLs (live-verified 2026-12-22 from a residential egress and
   from this worker's own deploy). So: POST youtubei/v1/player as
   ANDROID (IOS on failure), pick a track, fetch its timedtext as
   json3 through the same redirect-locked fetcher, and answer with
   normalised segments only — the HTML and the signed URL never
   leave the worker. The upstream URL is built here from the
   validated video id; the returned baseUrl is re-validated
   (youtube.com /api/timedtext only) before it is ever fetched,
   exactly like every other upstream this worker touches. */
const CAPTION_MAX_SECONDS = 4 * 60 * 60;
const CAPTION_MAX_SEGMENTS = 4000;
const CAPTION_CACHE_SECONDS = 7 * 24 * 60 * 60;
const INNERTUBE_CLIENTS = [
  {
    clientName: "ANDROID", clientVersion: "20.10.38", ytName: "3",
    ua: "com.google.android.youtube/20.10.38 (Linux; U; Android 14) gzip",
    extra: { androidSdkVersion: 30 },
  },
  {
    clientName: "IOS", clientVersion: "20.10.38", ytName: "5",
    ua: "com.google.ios.youtube/20.10.38 (iPhone17,2; U; CPU iOS 18_5 like Mac OS X;)",
    extra: { deviceMake: "Apple", deviceModel: "iPhone17,2", osVersion: "18.5.0", platform: "MOBILE" },
  },
];

async function fetchPlayerResponse(videoId, cfg) {
  let resp;
  try {
    resp = await fetch("https://www.youtube.com/youtubei/v1/player?prettyPrint=false", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "user-agent": cfg.ua,
        "origin": "https://www.youtube.com",
        "x-youtube-client-name": cfg.ytName,
        "x-youtube-client-version": cfg.clientVersion,
      },
      body: JSON.stringify({
        context: {
          client: {
            clientName: cfg.clientName, clientVersion: cfg.clientVersion,
            hl: "en", gl: "US", userAgent: cfg.ua, ...cfg.extra,
          },
        },
        videoId,
      }),
      redirect: "manual",
    });
  } catch (e) { return null; }
  if (!resp || resp.status !== 200) return null;
  try { return await resp.json(); } catch (e) { return null; }
}

/* Track choice, best first: an English original (manual, then
   auto-generated), then any English track (a translated English
   track still times to the speech and teaches English), then the
   first manual track (the audio's own language — the app says so
   in the room instead of pretending it is English). */
function pickCaptionTrack(renderer) {
  const tracks = (renderer && Array.isArray(renderer.captionTracks) ? renderer.captionTracks : [])
    .filter((t) => t && typeof t.baseUrl === "string" && t.baseUrl);
  if (!tracks.length) return null;
  const isEn = (t) => String(t.languageCode || "").toLowerCase().startsWith("en");
  const isManual = (t) => t.kind !== "asr";
  const original = (t) => !t.isTranslatable;
  return tracks.find((t) => isEn(t) && isManual(t) && original(t)) ||
    tracks.find((t) => isEn(t) && !isManual(t) && original(t)) ||
    tracks.find((t) => isEn(t) && isManual(t)) ||
    tracks.find(isEn) ||
    tracks.find(isManual) ||
    tracks[0];
}

const round2 = (n) => Math.round(n * 100) / 100;

/* json3 events → [{start, dur, text, words:[{w,t}]}] in seconds.
   Word times: a seg's tOffsetMs when the track carries one (auto
   captions time most words individually); a multi-word seg spreads
   its words by character length across its own span. Empty events
   (the ASR window clears between phrases) drop out. Pure shape
   work — the app re-validates everything it receives. */
function parseTimedtextJson3(text) {
  let data;
  try { data = JSON.parse(text); } catch (e) { return []; }
  const events = data && Array.isArray(data.events) ? data.events : [];
  const segments = [];
  for (const ev of events) {
    if (!ev || !Array.isArray(ev.segs) || !ev.segs.length) continue;
    const evStart = (Number(ev.tStartMs) || 0) / 1000;
    const evDur = (Number(ev.dDurationMs) || 0) / 1000;
    const text = ev.segs.map((s) => String((s && s.utf8) || "")).join("").replace(/\s+/g, " ").trim();
    if (!text) continue;
    const words = [];
    ev.segs.forEach((seg, i) => {
      const raw = String((seg && seg.utf8) || "").replace(/\s+/g, " ").trim();
      if (!raw) return;
      const segStart = evStart + (Number(seg && seg.tOffsetMs) || 0) / 1000;
      const next = ev.segs[i + 1];
      const segEnd = next && Number(next.tOffsetMs) > 0
        ? evStart + Number(next.tOffsetMs) / 1000
        : evStart + evDur;
      const parts = raw.split(" ").filter(Boolean);
      if (parts.length === 1) { words.push({ w: parts[0], t: round2(segStart) }); return; }
      const total = raw.length;
      let seen = 0;
      for (const part of parts) {
        words.push({ w: part, t: round2(segStart + (segEnd - segStart) * (seen / total)) });
        seen += part.length + 1;
      }
    });
    segments.push({ start: round2(evStart), dur: round2(evDur), text, words });
    if (segments.length >= CAPTION_MAX_SEGMENTS) break;
  }
  return segments;
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const params = url.searchParams;
    const gated = url.pathname === "/feed" || url.pathname === "/feeds" ||
      url.pathname === "/channel" || url.pathname === "/resolve" ||
      url.pathname === "/captions";
    if (request.method === "OPTIONS") {
      if (gated && !originAllowed(request.headers.get("origin"))) {
        return jsonResponse(403, { error: "origin not allowed" });
      }
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }
    if (request.method !== "GET") {
      return jsonResponse(405, { error: "method not allowed" });
    }
    if (gated && !originAllowed(request.headers.get("origin"))) {
      return jsonResponse(403, { error: "origin not allowed" });
    }

    if (url.pathname === "/health") {
      return jsonResponse(200, { ok: true, service: "volish-votube" });
    }

    if (url.pathname === "/feeds") {
      /* The batched check: one request for up to eight channels.
         Each channel goes through the same cache entry /feed uses,
         so mixing batch and single checks still reaches YouTube at
         most once per fresh window. The answer names every channel
         it was asked about, with its own status — one dead feed
         never hides the others. */
      const raw = params.get("ids") || "";
      const ids = Array.from(new Set(raw.split(",").filter(Boolean)));
      if (!ids.length || ids.length > FEED_BATCH_MAX) {
        return jsonResponse(400, { error: "expected 1-" + FEED_BATCH_MAX + " channel ids" });
      }
      if (!ids.every((id) => UC_RE.test(id))) {
        return jsonResponse(400, { error: "bad channel id" });
      }
      const forceFresh = params.get("fresh") === "1";
      const feeds = await Promise.all(ids.map(async (id) => {
        const feed = await loadFeed(id, request, ctx, forceFresh);
        return { id, status: feed.status, body: feed.text, etag: feed.etag };
      }));
      return jsonResponse(200, { feeds });
    }

    if (url.pathname === "/feed") {
      if (params.has("id")) {
        const id = params.get("id") || "";
        if (!UC_RE.test(id)) return jsonResponse(400, { error: "bad channel id" });
        const feed = await loadFeed(id, request, ctx, params.get("fresh") === "1");
        if (feed.status !== 200) {
          return new Response(feed.text, {
            status: feed.status,
            headers: { ...CORS_HEADERS, "content-type": feed.contentType || "text/xml; charset=utf-8" },
          });
        }
        const ifNoneMatch = request.headers.get("if-none-match");
        if (ifNoneMatch && feed.etag && ifNoneMatch === feed.etag) {
          return new Response(null, {
            status: 304,
            headers: { ...CORS_HEADERS, etag: feed.etag, "cache-control": "public, max-age=900" },
          });
        }
        return new Response(feed.text, {
          status: 200,
          headers: feedHeaders(feed.etag, feed.contentType),
        });
      }
      /* Legacy bare-name feed, kept for older installed builds. The
         current app treats a bare name as a handle (a bare-name feed
         can return a different channel sharing the display name). */
      if (params.has("user")) {
        const name = params.get("user") || "";
        if (!validUserName(name)) return jsonResponse(400, { error: "bad channel name" });
        const upstreamUrl = "https://www.youtube.com/feeds/videos.xml?user=" + encodeURIComponent(name);
        const hit = await cacheMatch(request);
        if (hit) return hit;
        const response = await fetchUpstream(upstreamUrl, "text/xml; charset=utf-8");
        if (response.status === 200) {
          await storeInCache(request, response, ctx, 900);
        }
        return response;
      }
      return jsonResponse(400, { error: "bad channel id" });
    }

    /* Handle resolution, keyless: the handle goes to YouTube's own
       public resolver (see resolveHandle above), cached for an
       hour. A validated UC id is already the answer, so it never
       leaves the worker. This is the app's primary add path. */
    if (url.pathname === "/resolve") {
      const present = ["id", "handle"].filter((k) => params.has(k));
      if (present.length !== 1) {
        return jsonResponse(400, { error: "expected exactly one of id, handle" });
      }
      if (present[0] === "id") {
        const id = params.get("id") || "";
        if (!UC_RE.test(id)) return jsonResponse(400, { error: "bad channel id" });
        return jsonResponse(200, { id, title: "", handle: "", avatar: "" });
      }
      const raw = params.get("handle") || "";
      const handle = raw.startsWith("@") ? raw.slice(1) : raw;
      if (!validHandle(handle)) return jsonResponse(400, { error: "bad handle" });
      const hit = await cacheMatch(request);
      if (hit) return hit;
      const resolved = await resolveHandle(handle);
      if (resolved.error) return resolved.error;
      const response = jsonResponse(200, {
        id: resolved.id,
        title: "",
        handle,
        avatar: "",
      });
      await storeInCache(request, response, ctx, 3600);
      return response;
    }

    if (url.pathname === "/channel") {
      /* ?user= is gone here too (same correctness hazard as the
         feed): resolve the handle, or the id — nothing ambiguous. */
      if (params.has("user")) {
        return jsonResponse(400, { error: "user feed removed; use /channel then /feed?id=" });
      }
      const present = ["id", "handle"].filter((k) => params.has(k));
      if (present.length !== 1) {
        return jsonResponse(400, { error: "expected exactly one of id, handle" });
      }
      let upstreamUrl;
      if (present[0] === "id") {
        const id = params.get("id") || "";
        if (!UC_RE.test(id)) return jsonResponse(400, { error: "bad channel id" });
        upstreamUrl = "https://www.youtube.com/channel/" + id;
      } else {
        const raw = params.get("handle") || "";
        const handle = raw.startsWith("@") ? raw.slice(1) : raw;
        if (!validHandle(handle)) return jsonResponse(400, { error: "bad handle" });
        upstreamUrl = "https://www.youtube.com/@" + encodeURIComponent(handle);
      }
      /* Channel pages change rarely (id + avatar are stable), so
         the extracted JSON caches for an hour — most repeat lookups
         never reach YouTube at all. Same best-effort contract as
         feeds. The page HTML itself never leaves the worker: the
         app gets {id, avatar} JSON, which is all it ever used.
         ?fresh=1 (a manual refresh, or a picture that failed to
         load in the app) skips the cached copy and reads the page
         again; the new answer replaces the canonical entry, so
         later plain lookups see it too. The cache key never carries
         fresh, or every fresh read would mint its own entry. */
      const fresh = params.get("fresh") === "1";
      const cacheUrl = new URL(url.href);
      cacheUrl.searchParams.delete("fresh");
      const cacheKey = new Request(cacheUrl.href, { method: "GET" });
      if (!fresh) {
        const hit = await cacheMatch(cacheKey);
        if (hit) return hit;
      }
      const result = await fetchUpstreamText(upstreamUrl);
      if (result.error) return result.error;
      if (result.status === 404) {
        return jsonResponse(404, { error: "channel not found" });
      }
      if (result.status !== 200) {
        return jsonResponse(502, { error: "upstream fetch failed" });
      }
      const extracted = extractChannelPage(result.text);
      if (extracted.mismatch) {
        return jsonResponse(502, { error: "channel page mismatch" });
      }
      if (!extracted.id) {
        return jsonResponse(502, { error: "channel page has no id" });
      }
      const response = jsonResponse(200, { id: extracted.id, avatar: extracted.avatar });
      await storeInCache(cacheKey, response, ctx, 3600);
      return response;
    }

    if (url.pathname === "/captions") {
      /* ?video=<id> only. Captions for a public video do not change,
         so the normalised answer caches for a week; the signed
         timedtext URL inside it expires long before that, which is
         why the fetch happens here and only segments go out. */
      const id = params.get("video") || "";
      if (!VIDEO_RE.test(id)) return jsonResponse(400, { error: "bad video id" });
      const cacheKey = new Request(new URL("/captions?video=" + encodeURIComponent(id), request.url).href, { method: "GET" });
      const hit = await cacheMatch(cacheKey);
      if (hit) return hit;
      let chosen = null;
      let meta = null;
      let anyResponse = false;
      for (const cfg of INNERTUBE_CLIENTS) {
        const data = await fetchPlayerResponse(id, cfg);
        if (!data) continue;
        anyResponse = true;
        const track = pickCaptionTrack(data.captions && data.captions.playerCaptionsTracklistRenderer);
        if (track) { chosen = track; meta = data; break; }
      }
      if (!chosen) {
        return anyResponse
          ? jsonResponse(404, { error: "no-captions" })
          : jsonResponse(502, { error: "upstream fetch failed" });
      }
      let timedUrl;
      try { timedUrl = new URL(chosen.baseUrl); } catch (e) { return jsonResponse(502, { error: "bad caption track" }); }
      if (timedUrl.protocol !== "https:" || timedUrl.hostname !== "www.youtube.com" ||
          timedUrl.pathname !== "/api/timedtext") {
        return jsonResponse(502, { error: "bad caption track" });
      }
      timedUrl.searchParams.set("fmt", "json3");
      const result = await fetchUpstreamText(timedUrl.href);
      if (result.error) return result.error;
      if (result.status !== 200) return jsonResponse(502, { error: "upstream fetch failed" });
      const durationSec = Number(meta.videoDetails && meta.videoDetails.lengthSeconds) || 0;
      if (durationSec > CAPTION_MAX_SECONDS) return jsonResponse(400, { error: "too-long" });
      const segments = parseTimedtextJson3(result.text);
      if (!segments.length) return jsonResponse(404, { error: "no-captions" });
      const response = jsonResponse(200, {
        videoId: id,
        title: String(meta.videoDetails && meta.videoDetails.title || ""),
        durationSec,
        track: { lang: String(chosen.languageCode || ""), kind: chosen.kind === "asr" ? "asr" : "manual" },
        segments,
      });
      await storeInCache(cacheKey, response, ctx, CAPTION_CACHE_SECONDS);
      return response;
    }

    return jsonResponse(404, { error: "not found" });
  },
};
