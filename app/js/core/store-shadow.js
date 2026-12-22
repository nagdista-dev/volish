/* core/store-shadow.js — saved Shadowing rooms (VS.store.shadow*):
   one record per video the learner opened in the Shadowing room,
   holding its English caption segments and practice progress.
   Split from core/store.js following core/store-todo.js: the
   shared state and save queue stay in core/store.js, reached here
   through VS.store._state()/_save().

   A record is { id (video id), title, durationSec, trackLang,
   trackKind, source, segments, createdAt, updatedAt, progress }.
   Segments are the coerced shape core/captions.js produces
   ({start, dur, text, words:[{w,start,end}]}) — chunks are derived
   from them at read time, never stored. Progress is
   {chunk, at, rate, mode, loop, gap, hide, done, reps, scores}.

   _normalizeShadowVideos is the storage boundary and never
   throws: a hand-made backup can carry anything in this key.
   Records with a bad video id or no usable segments drop (a room
   without captions can never be practised in), duplicate ids keep
   the later-edited copy, and the shelf caps at MAX_ROOMS keeping
   the most recently practised. Rooms are the learner's content:
   they travel in backups, survive a progress reset, and only
   shadowRemove (the learner's explicit remove) or Start over
   ever deletes one. */
(function () {
  "use strict";

  const VIDEO_RE = /^[0-9A-Za-z_-]{11}$/;
  const MAX_ROOMS = 60;
  const MODES = ["listen", "repeat", "along"];
  const LOOPS = [1, 2, 3, 5];
  const GAPS = [0, 2, 4];

  const isPlain = (v) => !!v && typeof v === "object" && !Array.isArray(v);
  const cleanText = (v, max) => (typeof v === "string" ? v.trim().slice(0, max) : "");
  const finiteNum = (v) => {
    const n = Number(v);
    return Number.isFinite(n) ? n : NaN;
  };
  const clampInt = (v, lo, hi, fallback) => {
    const n = Number(v);
    if (!Number.isFinite(n)) return fallback;
    return Math.min(hi, Math.max(lo, Math.floor(n)));
  };

  /* Segment coercion lives in core/captions.js (one home); this
     fallback only runs if a boot or test harness reaches the
     normalizer before that file loaded. It keeps the stored
     shape honest (finite times, short strings) without the
     interpolation/dedupe smarts. */
  function fallbackSegments(raw) {
    if (!Array.isArray(raw)) return [];
    const out = [];
    for (const s of raw) {
      if (!isPlain(s)) continue;
      const start = finiteNum(s.start);
      const dur = finiteNum(s.dur);
      const text = cleanText(s.text, 2000);
      if (!Number.isFinite(start) || start < 0 || !text) continue;
      const words = (Array.isArray(s.words) ? s.words : []).slice(0, 64).map((w) => {
        if (!isPlain(w)) return null;
        const ws = finiteNum(w.start);
        const we = finiteNum(w.end);
        const word = cleanText(w.w, 100);
        if (!word || !Number.isFinite(ws) || ws < 0) return null;
        return { w: word, start: ws, end: Number.isFinite(we) && we >= ws ? we : ws };
      }).filter(Boolean);
      out.push({
        start,
        dur: Number.isFinite(dur) && dur > 0 ? dur : 0,
        text,
        words,
      });
      if (out.length >= 4000) break;
    }
    return out;
  }

  function cleanSegments(raw) {
    if (VS.captions && typeof VS.captions.coerceSegments === "function") {
      try { return VS.captions.coerceSegments(raw); } catch (e) { return fallbackSegments(raw); }
    }
    return fallbackSegments(raw);
  }

  function cleanIndexMap(src, hi) {
    const out = {};
    if (!isPlain(src)) return out;
    Object.keys(src).forEach((k) => {
      const idx = Number(k);
      if (!Number.isFinite(idx) || idx < 0 || Math.floor(idx) !== idx) return;
      const v = Number(src[k]);
      if (!Number.isFinite(v)) return;
      out[idx] = Math.min(hi, Math.max(0, Math.floor(v)));
    });
    return out;
  }

  function cleanProgress(p) {
    const src = isPlain(p) ? p : {};
    const doneSeen = new Set();
    const done = [];
    (Array.isArray(src.done) ? src.done : []).forEach((v) => {
      const n = Number(v);
      if (Number.isFinite(n) && n >= 0 && Math.floor(n) === n && !doneSeen.has(n)) {
        doneSeen.add(n);
        done.push(n);
      }
    });
    done.sort((a, b) => a - b);
    const rate = finiteNum(src.rate);
    return {
      chunk: clampInt(src.chunk, 0, 1000000, 0),
      at: Number.isFinite(rate) || Number.isFinite(finiteNum(src.at)) ? Math.max(0, finiteNum(src.at) || 0) : 0,
      rate: Number.isFinite(rate) ? Math.min(2, Math.max(0.25, Math.round(rate * 100) / 100)) : 1,
      mode: MODES.includes(src.mode) ? src.mode : "listen",
      loop: LOOPS.includes(Number(src.loop)) ? Number(src.loop) : 3,
      gap: GAPS.includes(Number(src.gap)) ? Number(src.gap) : 2,
      hide: src.hide === true,
      done: done.slice(0, 10000),
      reps: cleanIndexMap(src.reps, 999),
      scores: cleanIndexMap(src.scores, 100),
    };
  }

  /* One stored room, or null when it cannot be a room (bad id, or
     no usable caption segments). `now` is passed by callers that
     stamp a fresh save; normalization falls back to the record's
     own stamps. */
  function cleanRecord(raw, now) {
    if (!isPlain(raw)) return null;
    const id = typeof raw.id === "string" ? raw.id : "";
    if (!VIDEO_RE.test(id)) return null;
    const segments = cleanSegments(raw.segments);
    if (!segments.length) return null;
    const created = finiteNum(raw.createdAt);
    const updated = finiteNum(raw.updatedAt);
    const stamp = Number.isFinite(now) ? now : Date.now();
    return {
      id,
      title: cleanText(raw.title, 200),
      durationSec: Math.max(0, Math.floor(finiteNum(raw.durationSec) || 0)),
      trackLang: cleanText(raw.trackLang, 20),
      trackKind: raw.trackKind === "asr" ? "asr" : "manual",
      source: raw.source === "srt" ? "srt" : "captions",
      segments,
      createdAt: Number.isFinite(created) && created > 0 ? created : stamp,
      updatedAt: Number.isFinite(updated) && updated > 0 ? updated : stamp,
      progress: cleanProgress(raw.progress),
    };
  }

  function normalizeShadowVideos(st) {
    if (!Array.isArray(st.shadowVideos)) st.shadowVideos = [];
    const byId = new Map();
    st.shadowVideos.forEach((raw) => {
      const rec = cleanRecord(raw, NaN);
      if (!rec) return;
      const mine = byId.get(rec.id);
      if (!mine || rec.updatedAt >= mine.updatedAt) byId.set(rec.id, rec);
    });
    let clean = Array.from(byId.values());
    if (clean.length > MAX_ROOMS) {
      const keep = new Set(
        clean.slice().sort((a, b) => b.updatedAt - a.updatedAt).slice(0, MAX_ROOMS).map((r) => r.id)
      );
      clean = clean.filter((r) => keep.has(r.id));
    }
    st.shadowVideos = clean;
    return st;
  }

  function list() {
    return (VS.store._state().shadowVideos || []);
  }

  Object.assign(VS.store, {
    _normalizeShadowVideos: normalizeShadowVideos,
    shadowLimit: MAX_ROOMS,

    shadowVideos: () => list(),

    shadowVideo(id) {
      return list().find((r) => r && r.id === id) || null;
    },

    /** Save (or refresh) one room from a fetch/import answer.
        Null when the record cannot be a room, or the shelf is
        full and this is a new video. */
    shadowSaveVideo(rec) {
      const now = Date.now();
      const clean = cleanRecord(rec, now);
      if (!clean) return null;
      const rooms = VS.store._state().shadowVideos || (VS.store._state().shadowVideos = []);
      const at = rooms.findIndex((r) => r && r.id === clean.id);
      if (at >= 0) {
        clean.createdAt = rooms[at].createdAt || clean.createdAt;
        /* A refetch refreshes captions/title but keeps practice:
           the stored progress rides along unless the caller
           brought its own. */
        if (!isPlain(rec.progress) && rooms[at].progress) clean.progress = rooms[at].progress;
        clean.updatedAt = now;
        rooms[at] = clean;
      } else {
        if (rooms.length >= MAX_ROOMS) return null;
        rooms.push(clean);
      }
      VS.store._save();
      return clean;
    },

    /** Merge a sanitized progress patch into one room. Only the
        known progress keys survive; anything else is ignored. */
    shadowProgress(id, patch) {
      const rec = list().find((r) => r && r.id === id) || null;
      if (!rec) return null;
      rec.progress = cleanProgress(Object.assign({}, rec.progress, isPlain(patch) ? patch : {}));
      rec.updatedAt = Date.now();
      VS.store._save();
      return rec;
    },

    shadowRemove(id) {
      const rooms = list();
      const at = rooms.findIndex((r) => r && r.id === id);
      if (at < 0) return false;
      rooms.splice(at, 1);
      VS.store._save();
      return true;
    },
  });
})();
