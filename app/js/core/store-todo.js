/* core/store-todo.js — the learner's own to-do list (VS.store.todo*).
   Split from core/store.js in the paper-notes pattern (store-notes.js is
   the sibling); behaviour is pinned by tools/tests/test_todo.js. The
   shared state and save queue stay in core/store.js, reached here
   through the documented internal surface (VS.store._state/_save/...) —
   screens never call those.

   A task is the learner's intention for a study day, written before the
   session starts: a title in their own words, an optional note and time
   estimate, the day it belongs to, an optional repeat, and an optional
   link to a VOLISH activity. Linked tasks complete themselves when the
   activity is done (todoSync, called from the activity exits and from
   the to-do screen itself); every task can always be ticked, unticked
   or edited by hand. Tasks are content, like paper notes: they survive
   Reset progress, ride in backups, and are never sent anywhere. */
(function () {
  "use strict";

  const MAX_TASKS = 1000;
  const MAX_TITLE = 160;
  const MAX_NOTE = 300;
  const REPEATS = ["", "daily", "weekdays", "weekly"];
  /* "open" links only carry a Start door (a wallet visit, adding a
     first word); they never complete themselves. */
  const LINK_KINDS = ["recall", "learn", "quick", "tricky", "practice", "course", "roadmap", "open"];
  const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;

  const cleanText = (v, max) => String(v || "").replace(/\s+/g, " ").trim().slice(0, max);
  const cleanMinutes = (v) => {
    const n = Math.round(Number(v) || 0);
    return n > 0 ? Math.min(n, 480) : 0;
  };
  const timeOf = (v) => (typeof v === "number" && isFinite(v) && v > 0 ? Math.round(v) : 0);

  function isDayKey(key) {
    if (typeof key !== "string" || !DAY_RE.test(key)) return false;
    const [y, m, d] = key.split("-").map(Number);
    const dt = new Date(y, m - 1, d, 12);
    return dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d;
  }

  const keyFromDate = (dt) => {
    if (typeof VS.dateKey === "function") return VS.dateKey(dt);
    const pad = (n) => String(n).padStart(2, "0");
    return dt.getFullYear() + "-" + pad(dt.getMonth() + 1) + "-" + pad(dt.getDate());
  };
  const todayKey = () => (typeof VS.todayKey === "function" ? VS.todayKey() : keyFromDate(new Date()));
  const dateOfKey = (key) => {
    const [y, m, d] = String(key).split("-").map(Number);
    return new Date(y, (m || 1) - 1, d || 1, 12);
  };
  const addDaysKey = (key, n) => {
    const dt = dateOfKey(key);
    dt.setDate(dt.getDate() + n);
    return keyFromDate(dt);
  };

  /* The next day a repeating task comes back after being finished on
     `fromKey`: tomorrow, the next weekday (Mon–Fri), or the same
     weekday next week. Exported for the tests through _todoNextDay. */
  function nextRepeatDay(repeat, fromKey) {
    if (repeat === "daily") return addDaysKey(fromKey, 1);
    if (repeat === "weekly") return addDaysKey(fromKey, 7);
    if (repeat === "weekdays") {
      let key = fromKey;
      for (let i = 0; i < 7; i++) {
        key = addDaysKey(key, 1);
        const dow = dateOfKey(key).getDay();
        if (dow >= 1 && dow <= 5) return key;
      }
    }
    return "";
  }

  function cleanLink(raw) {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
    const kind = String(raw.kind || "");
    const href = String(raw.href || "").slice(0, 200);
    if (!LINK_KINDS.includes(kind) || !href.startsWith("#/")) return null;
    const link = { kind, href };
    const mode = String(raw.mode || "").slice(0, 20);
    if (["quiz", "spell", "match", "write", "speak", "cards"].includes(mode)) link.mode = mode;
    if (kind === "course") {
      const courseId = String(raw.courseId || "").slice(0, 80);
      const videoId = String(raw.videoId || "").slice(0, 40);
      if (!courseId || !/^[0-9A-Za-z_-]{11}$/.test(videoId)) return null;
      link.courseId = courseId;
      link.videoId = videoId;
    }
    return link;
  }

  const linkSig = (t) => {
    if (!t || !t.link) return "";
    const l = t.link;
    return [l.kind, l.mode || "", l.courseId || "", l.videoId || ""].join("|");
  };

  function newTaskId(tasks) {
    let id;
    do { id = "t" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
    while ((tasks || []).some((t) => t.id === id));
    return id;
  }

  /* A stored task: { id, title, note, minutes, day, repeat, done, link,
     created, updated }. An empty title is not content and drops here.
     Finished tasks older than two weeks drop too: the list shows today,
     and yesterday's ticks are history the Progress week already keeps. */
  function normalizeTodoTasks(st) {
    if (!Array.isArray(st.todoTasks)) st.todoTasks = [];
    const today = todayKey();
    const doneCutoff = addDaysKey(today, -14);
    const seen = new Set();
    const clean = st.todoTasks.reduce((out, t) => {
      if (!t || typeof t !== "object") return out;
      const title = cleanText(t.title, MAX_TITLE);
      if (!title) return out;
      const done = isDayKey(t.done) ? t.done : "";
      if (done && done < doneCutoff) return out;
      const id = typeof t.id === "string" && /^t[A-Za-z0-9_-]{1,48}$/.test(t.id) && !seen.has(t.id)
        ? t.id : newTaskId(out);
      const created = timeOf(t.created) || timeOf(t.updated) || Date.now();
      out.push({
        id,
        title,
        note: cleanText(t.note, MAX_NOTE),
        minutes: cleanMinutes(t.minutes),
        day: isDayKey(t.day) ? t.day : today,
        repeat: REPEATS.includes(t.repeat) ? t.repeat : "",
        done,
        link: cleanLink(t.link),
        created,
        updated: timeOf(t.updated) || created,
      });
      seen.add(id);
      return out;
    }, []);
    while (clean.length > MAX_TASKS) {
      let at = clean.findIndex((t) => t.done);
      if (at < 0) {
        at = clean.reduce((oldest, t, i) => (t.created < clean[oldest].created ? i : oldest), 0);
      }
      clean.splice(at, 1);
    }
    st.todoTasks = clean;
    if (!isDayKey(st.todoSeen)) st.todoSeen = "";
    return st;
  }

  /* Roll a mutation back when the flush fails (the store-notes pattern). */
  async function flushOrRollback(undo) {
    if (await VS.store._flush()) return true;
    undo();
    VS.store._save();
    return false;
  }

  /* Finish one task: stamp it with the day and, for a repeating task,
     lay out its next occurrence (never twice on the same day). */
  function completeTask(list, task, today) {
    task.done = today;
    task.updated = Date.now();
    if (!task.repeat) return null;
    const nextDay = nextRepeatDay(task.repeat, today);
    if (!nextDay) return null;
    const sig = linkSig(task);
    const dupe = list.some((t) => !t.done && t.day === nextDay && t.repeat === task.repeat &&
      (sig ? linkSig(t) === sig : t.title.toLowerCase() === task.title.toLowerCase()));
    if (dupe) return null;
    const next = {
      id: newTaskId(list), title: task.title, note: task.note, minutes: task.minutes,
      day: nextDay, repeat: task.repeat, done: "", link: task.link ? Object.assign({}, task.link) : null,
      created: Date.now(), updated: Date.now(),
    };
    list.push(next);
    return next;
  }

  Object.assign(VS.store, {
    todoTasks: () => VS.store._state().todoTasks || [],
    todoTaskLimit: MAX_TASKS,

    todoTask(id) {
      return (VS.store._state().todoTasks || []).find((t) => t.id === id) || null;
    },

    /** The counts the nav badge, Home strip and page head share. */
    todoTodayStats(day) {
      const today = isDayKey(day) ? day : todayKey();
      const list = VS.store._state().todoTasks || [];
      let open = 0, overdue = 0, doneToday = 0, plannedMin = 0, doneMin = 0;
      list.forEach((t) => {
        if (t.done) {
          if (t.done === today) { doneToday++; doneMin += t.minutes || 0; }
        } else if (t.day <= today) {
          open++;
          plannedMin += t.minutes || 0;
          if (t.day < today) overdue++;
        }
      });
      return { open, overdue, doneToday, totalToday: open + doneToday, plannedMin, doneMin };
    },

    /** Add one task. Null when there is no title to show or the list is full. */
    async todoAdd(fields) {
      const f = fields || {};
      const title = cleanText(f.title, MAX_TITLE);
      if (!title) return null;
      const list = VS.store._state().todoTasks || (VS.store._state().todoTasks = []);
      if (list.length >= MAX_TASKS) return null;
      const now = Date.now();
      const task = {
        id: newTaskId(list), title, note: cleanText(f.note, MAX_NOTE),
        minutes: cleanMinutes(f.minutes),
        day: isDayKey(f.day) ? f.day : todayKey(),
        repeat: REPEATS.includes(f.repeat) ? f.repeat : "",
        done: "", link: cleanLink(f.link), created: now, updated: now,
      };
      list.push(task);
      VS.store._save();
      const ok = await flushOrRollback(() => {
        const at = list.indexOf(task);
        if (at >= 0) list.splice(at, 1);
      });
      return ok ? task : null;
    },

    /** Change a task's own words (title, note, minutes, day, repeat). */
    async todoSave(id, fields) {
      const task = this.todoTask(id);
      if (!task) return { ok: false, error: "gone" };
      const f = fields || {};
      const before = Object.assign({}, task);
      if (f.title !== undefined) {
        const title = cleanText(f.title, MAX_TITLE);
        if (!title) return { ok: false, error: "title" };
        task.title = title;
      }
      if (f.note !== undefined) task.note = cleanText(f.note, MAX_NOTE);
      if (f.minutes !== undefined) task.minutes = cleanMinutes(f.minutes);
      if (f.day !== undefined && isDayKey(f.day)) task.day = f.day;
      if (f.repeat !== undefined) task.repeat = REPEATS.includes(f.repeat) ? f.repeat : "";
      task.updated = Date.now();
      VS.store._save();
      const ok = await flushOrRollback(() => Object.assign(task, before));
      return ok ? { ok: true, task } : { ok: false, error: "storage" };
    },

    /** Tick a task done (stamping today, spawning its next occurrence
        when it repeats) or reopen it. Returns true when it changed. */
    todoToggle(id, done) {
      const task = this.todoTask(id);
      if (!task) return false;
      const today = todayKey();
      const want = done === undefined ? !task.done : !!done;
      if (want === !!task.done) return false;
      if (want) completeTask(VS.store._state().todoTasks, task, today);
      else { task.done = ""; task.updated = Date.now(); }
      VS.store._save();
      return true;
    },

    /** Take one task out; returns it so a toast can put it back. */
    async todoRemove(id) {
      const list = VS.store._state().todoTasks || [];
      const at = list.findIndex((t) => t.id === id);
      if (at < 0) return null;
      const [gone] = list.splice(at, 1);
      VS.store._save();
      const ok = await flushOrRollback(() => { list.splice(Math.min(at, list.length), 0, gone); });
      return ok ? gone : null;
    },

    /** Put a removed task back, unless its id is taken again. */
    async todoRestore(task) {
      if (!task || typeof task !== "object") return false;
      const list = VS.store._state().todoTasks || (VS.store._state().todoTasks = []);
      if (this.todoTask(task.id) || list.length >= MAX_TASKS) return false;
      list.push(Object.assign({}, task));
      VS.store._normalizeTodoTasks(VS.store._state());
      VS.store._save();
      const ok = await flushOrRollback(() => {
        const at = list.findIndex((t) => t.id === task.id);
        if (at >= 0) list.splice(at, 1);
      });
      return ok;
    },

    /** Move a task one place within its day and state group (the
        keyboard-friendly reorder; neighbours are its section-mates). */
    todoMove(id, dir) {
      const list = VS.store._state().todoTasks || [];
      const at = list.findIndex((t) => t.id === id);
      if (at < 0) return false;
      const task = list[at];
      /* The screen groups by day and state, so the visual neighbour is
         the next task of the same group — other days in between are
         skipped, never swapped across. */
      for (let i = at + dir; i >= 0 && i < list.length; i += dir) {
        const other = list[i];
        if (other.day !== task.day || !!other.done !== !!task.done) continue;
        list[at] = other;
        list[i] = task;
        task.updated = Date.now();
        VS.store._save();
        return true;
      }
      return false;
    },

    todoSnooze(id, day) {
      const task = this.todoTask(id);
      if (!task || task.done || !isDayKey(day)) return false;
      task.day = day;
      task.updated = Date.now();
      VS.store._save();
      return true;
    },

    /** Move every overdue open task onto `day`. Returns how many moved. */
    todoMoveOverdue(day) {
      if (!isDayKey(day)) return 0;
      const today = todayKey();
      let moved = 0;
      (VS.store._state().todoTasks || []).forEach((t) => {
        if (!t.done && t.day < today) { t.day = day; t.updated = Date.now(); moved++; }
      });
      if (moved) VS.store._save();
      return moved;
    },

    /** Has the learner been shown today's overdue note yet? */
    todoSeen() { return VS.store._state().todoSeen || ""; },
    todoSeenSet(day) {
      const st = VS.store._state();
      const key = isDayKey(day) ? day : todayKey();
      if (st.todoSeen === key) return;
      st.todoSeen = key;
      VS.store._save();
    },

    /**
     * Finish linked tasks whose activity is already done today.
     * Called from the activity exits (core/practice.js finishStep, the
     * recall summary, a course lesson toggle) and when the to-do screen
     * opens, so a task ticked elsewhere lands here without a poll.
     * Recall and Learn read the same live numbers Home reads; a
     * practice mode reads its doneToday mark; a course lesson reads
     * its watched stamp. Quick and Tricky rounds leave no mark the
     * store can read back honestly, so those stay a manual tick.
     * Returns how many tasks completed.
     */
    todoSync() {
      const list = VS.store._state().todoTasks || [];
      const open = list.filter((t) => !t.done && t.link && t.day <= todayKey());
      if (!open.length) return 0;
      let totals = null;
      try { totals = VS.store.totals ? VS.store.totals() : null; } catch (e) { totals = null; }
      const doneKind = (link) => {
        try {
          if (link.kind === "recall") return !!totals && totals.due === 0 && totals.started > 0;
          if (link.kind === "learn") {
            if (VS.store.doneToday && VS.store.doneToday("learn")) return true;
            return !!totals && totals.newToday > 0 &&
              typeof VS.newLeftToday === "function" && VS.newLeftToday() === 0;
          }
          if (link.kind === "practice" && link.mode) {
            return !!(VS.store.doneToday && VS.store.doneToday(link.mode));
          }
          if (link.kind === "course" && VS.courses) {
            const entry = VS.courses.progressFor(VS.store._state().courseProgress, link.courseId);
            return !!(entry && entry.done && entry.done[link.videoId]);
          }
        } catch (e) { return false; }
        return false;
      };
      let changed = 0;
      open.forEach((t) => {
        if (doneKind(t.link)) { completeTask(list, t, todayKey()); changed++; }
      });
      if (changed) VS.store._save();
      return changed;
    },
  });
  VS.store._normalizeTodoTasks = normalizeTodoTasks;
  VS.store._todoNextDay = nextRepeatDay;
  VS.store._MAX_TODOTASKS = MAX_TASKS;
})();
