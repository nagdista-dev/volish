/* views/todo.js — To-do (#/todo): the learner's own list for today.
   ------------------------------------------------------------------
   Written before the study session starts: what I will do today to
   learn. Free tasks are the learner's own words, shown exactly as
   written; suggested tasks come from the same live numbers Home and
   Practice already read (due words, new words left today, a course's
   next lesson, the active roadmap's day) and are added only by the
   learner's tap — VOLISH never fills the list for them. A linked task
   opens its activity with Start and ticks itself off when the activity
   is done (core/store-todo.js todoSync); the hand tick always works.

   The stored title of a suggested task is the pinned English sentence
   it was added with, so the task reads the same from any device after
   a restore; the suggestion cards themselves speak the interface
   language while they are live.

   Rebuilt 2026-12-20 as one clean sheet per section (rows ruled apart
   inside a single surface, not a card per task — the Wallet's slip
   language stays the Wallet's): a large square tick, words first,
   then a quiet labelled action strip. From the rail's width the
   suggestions leave the column for a sticky side rail. */
(function () {
  "use strict";
  const { html, icon } = VS;

  const today = () => VS.todayKey();
  const addDays = (key, n) => {
    const dt = new Date(key + "T12:00:00");
    dt.setDate(dt.getDate() + n);
    return VS.dateKey(dt);
  };
  const estMin = (n) => Math.max(1, Math.round((n * 20) / 60));   // Home's own pace: ~20 words a minute

  function dayLabel(key) {
    const t = today();
    if (key === t) return VS.t("Today");
    if (key === addDays(t, 1)) return VS.t("Tomorrow");
    if (key === addDays(t, -1)) return VS.t("Yesterday");
    return VS.fmtDate(key, { weekday: "short", day: "numeric", month: "short" });
  }

  const REPEAT_LABELS = { daily: "Every day", weekdays: "Monday to Friday", weekly: "Once a week" };

  /* ── Suggestions: live reads, added by hand ────────────────────── */
  const PRACTICE_NAMES = { quiz: "Quiz", spell: "Spell", match: "Match", write: "Use it", speak: "Speak" };

  function suggestions() {
    const t = VS.store.totals();
    const now = today();
    const out = [];
    const taken = new Set();
    const takenHrefs = new Set();
    (VS.store.todoTasks() || []).forEach((x) => {
      if (!x.link || x.day > now) return;
      if (x.done && x.done !== now) return;
      taken.add([x.link.kind, x.link.mode || "", x.link.courseId || "", x.link.videoId || ""].join("|"));
      takenHrefs.add(x.link.href || "");
    });
    const has = (kind, mode, courseId, videoId) =>
      taken.has([kind, mode || "", courseId || "", videoId || ""].join("|"));

    if (t.due > 0 && !has("recall")) out.push({
      storeTitle: t.due === 1 ? "Recall 1 due word" : "Recall " + t.due + " due words",
      title: VS.msg("Recall {count}", { count: VS.uiCount(t.due, "due word") }),
      note: VS.msg("{count} due today", { count: VS.uiCount(t.due, "word") }),
      minutes: estMin(t.due), icon: "review",
      link: { kind: "recall", href: "#/recall" },
    });
    const learnable = Math.min(VS.newLeftToday(), VS.store.newWords().length);
    if (learnable > 0 && !has("learn")) out.push({
      storeTitle: learnable === 1 ? "Learn 1 new word" : "Learn " + learnable + " new words",
      title: VS.msg("Learn {count}", { count: VS.uiCount(learnable, "new word") }),
      note: VS.t("Waiting in your library"),
      minutes: estMin(learnable), icon: "cards-new",
      link: { kind: "learn", href: "#/new/cards" },
    });
    if (t.learnedToday.length > 0 && typeof VS.todaySteps === "function") {
      const mode = VS.todaySteps().find((m) => !VS.store.doneToday(m));
      if (mode && !has("practice", mode)) out.push({
        storeTitle: "Practise today's words with " + PRACTICE_NAMES[mode],
        title: VS.msg("Practise with {mode}", { mode: VS.t(PRACTICE_NAMES[mode]) }),
        note: VS.msg("{count} studied today", { count: VS.uiCount(t.learnedToday.length, "word") }),
        minutes: 5, icon: PRACTICE_NAMES[mode] === "Use it" ? "pen" : mode === "speak" ? "mic" : mode,
        link: { kind: "practice", mode, href: "#/today/" + mode },
      });
    }
    if (t.due === 0 && !has("quick")) {
      const quick = VS.store.quickWords(10);
      if (quick.length > 0) out.push({
        storeTitle: "Quick 5 review",
        title: "Quick 5",
        note: VS.msg("{count} to keep warm", { count: VS.uiCount(quick.length, "word") }),
        minutes: 5, icon: "bolt",
        link: { kind: "quick", href: "#/quick" },
      });
    }
    const tricky = VS.store.trickyWords();
    if (tricky.length > 0 && !has("tricky")) out.push({
      storeTitle: "Fix words I keep mixing up",
      title: VS.t("Fix your mix-ups"),
      note: VS.msg("{count} to fix", { count: VS.uiCount(tricky.length, "word") }),
      minutes: estMin(tricky.length), icon: "swap",
      link: { kind: "tricky", href: "#/tricky/quiz" },
    });
    if (VS.courses) {
      const raw = VS.store._state().courseProgress;
      const course = VS.courses.all().find((c) => {
        const entry = VS.courses.progressFor(raw, c.id);
        const sum = VS.courses.summary(c, entry);
        return sum.started && !sum.finished && sum.next;
      });
      if (course) {
        const entry = VS.courses.progressFor(raw, course.id);
        const next = VS.courses.summary(course, entry).next;
        if (next && !has("course", "", course.id, next.id)) out.push({
          storeTitle: "Continue " + course.title,
          title: VS.msg("Continue {course}", { course: course.title }),
          note: VS.msg("Next lesson: {lesson}", { lesson: next.title }),
          minutes: Math.max(1, Math.ceil((Number(next.seconds) || 0) / 60)),
          icon: "play",
          link: { kind: "course", courseId: course.id, videoId: next.id, href: "#/courses/" + course.id + "/watch/" + next.id },
        });
      }
    }
    try {
      const progress = VS.store._state().pathProgress;
      const rm = progress && VS.paths ? VS.paths.byId(progress.roadmapId) : null;
      if (rm && !VS.paths.isSunday(now)) {
        const entry = (progress.days && progress.days[now]) || {};
        if (entry.rest !== true) {
          const s = VS.paths.summary(progress, now);
          const gen = VS.paths.generateDay(rm, s.phaseIndex, now, progress.dailyMinutes);
          const doneIds = Array.isArray(entry.tasksDone) ? entry.tasksDone : [];
          const task = (gen.tasks || []).find((x) => !doneIds.includes(x.id));
          if (task && !has("roadmap")) out.push({
            storeTitle: "Today's roadmap: " + task.label,
            title: VS.msg("Your roadmap today: {task}", { task: VS.t(task.label) }),
            note: VS.t(rm.title),
            minutes: Number(task.minutes) || 0, icon: "graduation-cap",
            link: { kind: "roadmap", href: "#/today" },
          });
        }
      }
    } catch (e) { /* a roadmap read must never break the list */ }
    const wallet = VS.store.wallet ? VS.store.wallet() : [];
    if (wallet.length > 0 && !takenHrefs.has("#/wallet")) out.push({
      storeTitle: "Learn words from my wallet",
      title: VS.t("Words waiting in your wallet"),
      note: VS.msg("{count} kept for later", { count: VS.uiCount(wallet.length, "word") }),
      minutes: 0, icon: "wallet",
      link: { kind: "open", href: "#/wallet" },
    });
    if (!VS.allWords().length && !takenHrefs.has("#/add")) out.push({
      storeTitle: "Add my first word",
      title: VS.t("Add your first word"),
      note: VS.t("English or Arabic, one line"),
      minutes: 0, icon: "plus",
      link: { kind: "open", href: "#/add" },
    });
    return out;
  }

  /* ── Rows: words first, then the quiet action strip ────────────── */

  function metaItems(task) {
    const items = [];
    if (task.minutes > 0) items.push(html`<span class="todo-meta-item">${icon("clock", "icon-sm")}${VS.uiCount(task.minutes, "minute")}</span>`);
    if (task.repeat) items.push(html`<span class="todo-meta-item">${icon("refresh", "icon-sm")}${VS.t(REPEAT_LABELS[task.repeat] || "")}</span>`);
    if (!task.done && task.day < today()) items.push(html`<span class="todo-meta-item todo-meta-old">${icon("clock", "icon-sm")}${VS.t(dayLabel(task.day))}</span>`);
    return items;
  }

  /* primaryStart marks the one linked task of the day that carries
     the solid Start button; every other Start stays tonal. */
  function taskRow(task, primaryStart) {
    const done = !!task.done;
    const overdue = !done && task.day < today();
    return html`
      <li class="todo-row ${done ? "is-done" : ""}">
        <label class="check todo-check">
          <input type="checkbox" data-action="todo-toggle" data-id="${task.id}" data-task-check="${task.id}"
            ${done ? "checked" : ""} aria-label="${done ? VS.msg("Reopen {title}", { title: task.title }) : VS.msg("Mark {title} done", { title: task.title })}"/>
        </label>
        <div class="todo-body">
          <p class="todo-title" dir="auto">${task.title}</p>
          ${task.note ? html`<p class="todo-note" dir="auto">${task.note}</p>` : ""}
          ${metaItems(task).length ? html`<p class="todo-meta">${metaItems(task)}</p>` : ""}
        </div>
        <div class="todo-actions">
          ${!done && task.link ? html`<a class="btn ${primaryStart ? "btn-primary" : "btn-tonal"} todo-act" href="${task.link.href}">${icon("play", "icon-sm")}<span>${VS.t("Start")}</span></a>` : ""}
          ${overdue ? html`<button class="btn btn-quiet todo-act" type="button" data-action="todo-snooze" data-id="${task.id}">${icon("clock", "icon-sm")}<span>${VS.t("Tomorrow")}</span></button>` : ""}
          <button class="icon-btn" type="button" data-action="todo-up" data-id="${task.id}" aria-label="${VS.msg("Move {title} up", { title: task.title })}" title="${VS.t("Move up")}">${icon("chevron-up")}</button>
          <button class="icon-btn" type="button" data-action="todo-down" data-id="${task.id}" aria-label="${VS.msg("Move {title} down", { title: task.title })}" title="${VS.t("Move down")}">${icon("chevron-down")}</button>
          <button class="btn btn-quiet todo-act" type="button" data-action="todo-edit" data-id="${task.id}" data-task-edit="${task.id}" aria-label="${VS.msg("Edit {title}", { title: task.title })}">${icon("pen", "icon-sm")}<span>${VS.t("Edit")}</span></button>
          <button class="btn btn-quiet todo-act" type="button" data-action="todo-delete" data-id="${task.id}" aria-label="${VS.msg("Delete {title}", { title: task.title })}">${icon("trash", "icon-sm")}<span>${VS.t("Delete")}</span></button>
        </div>
      </li>`;
  }

  function sheetSection(title, headingId, tasks, primaryId) {
    if (!tasks.length) return "";
    return html`
      <section class="todo-section" aria-labelledby="${headingId}">
        <h2 class="todo-section-title" id="${headingId}">${VS.t(title)}</h2>
        <div class="card todo-sheet">
          <ul class="todo-list">${tasks.map((t) => taskRow(t, t.id === primaryId))}</ul>
        </div>
      </section>`;
  }

  /* ── Small shared bits ─────────────────────────────────────────── */

  const MINUTE_CHOICES = [0, 5, 10, 15, 20, 30, 45, 60];   // the edit sheet's full range
  const ADD_MINUTES = [0, 5, 10, 20, 30, 60];              // the quick-add chips stay two rows on a phone
  const minuteOptions = (sel) => MINUTE_CHOICES.map((n) => html`
    <option value="${n}" ${n === Number(sel || 0) ? "selected" : ""}>${n ? VS.uiCount(n, "minute") : VS.t("No estimate")}</option>`).join("");

  const TEMPLATES = [
    { title: "Learn new words", minutes: 10 },
    { title: "Recall due words", minutes: 5 },
    { title: "Read one article", minutes: 15 },
    { title: "Write sentences with my words", minutes: 10 },
    { title: "Watch one lesson", minutes: 20 },
  ];

  let currentSuggestions = [];
  let editingId = "";
  let addDay = "";
  let addMinutes = 0;
  let doneOpen = false;   // the Done box opens itself when a tick lands it there

  function focusTask(which, id) {
    const el = document.querySelector("[data-task-" + which + '="' + id + '"]');
    if (el) el.focus({ preventScroll: true });
  }

  function pressChips(root, action, value) {
    root.querySelectorAll('[data-action="' + action + '"]').forEach((b) => {
      b.setAttribute("aria-pressed", String(b.dataset.value === value));
    });
  }

  VS.views.todo = {
    title: () => "To-do",

    start() {
      if (VS.store.todoSync) VS.store.todoSync();   // ticks landed elsewhere show up here
      addDay = today();
      addMinutes = 0;
      doneOpen = false;
    },

    render() {
      const now = today();
      const tomorrow = addDays(now, 1);
      if (!addDay) addDay = now;
      const tasks = VS.store.todoTasks();
      const stats = VS.store.todoTodayStats(now);
      const openToday = tasks.filter((t) => !t.done && t.day <= now);
      const upcoming = tasks.filter((t) => !t.done && t.day > now)
        .sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : 0));
      const doneToday = tasks.filter((t) => t.done && t.done === now);
      const overdue = openToday.filter((t) => t.day < now);
      const showBanner = overdue.length > 0 && VS.store.todoSeen() !== now;
      const primaryId = (openToday.find((t) => t.link) || {}).id || "";
      currentSuggestions = suggestions();

      const dateText = VS.fmtDate(new Date(), { weekday: "long", day: "numeric", month: "long" });
      const statsLine = stats.totalToday
        ? VS.msg("{done} of {total} done today", { done: stats.doneToday, total: stats.totalToday })
        : "";
      const minutesLine = (stats.plannedMin + stats.doneMin) > 0
        ? VS.msg("{done} of {total}", { done: VS.uiCount(stats.doneMin, "minute"), total: VS.uiCount(stats.plannedMin + stats.doneMin, "minute") })
        : "";

      /* Upcoming groups by its day, tomorrow first. */
      const upcomingGroups = [];
      upcoming.forEach((t) => {
        const g = upcomingGroups.find((x) => x.day === t.day) || { day: t.day, tasks: [] };
        if (!upcomingGroups.includes(g)) upcomingGroups.push(g);
        g.tasks.push(t);
      });

      return html`
        <div class="page todo-page view-enter">
          <header class="page-head todo-head">
            <div class="page-head-copy">
              <h1>To-do</h1>
              <p class="page-desc"><time datetime="${now}">${dateText}</time>${statsLine ? html` · <b>${statsLine}</b>` : ""}</p>
            </div>
          </header>

          ${showBanner ? html`
            <div class="card todo-banner" role="group" aria-labelledby="todoBannerTitle">
              <p class="todo-banner-text" id="todoBannerTitle">${VS.msg("{count} from before today are still open.", { count: VS.uiCount(overdue.length, "task") })}</p>
              <div class="todo-banner-actions">
                <button class="btn btn-tonal" type="button" data-action="todo-roll-today">${VS.t("Move to today")}</button>
                <button class="btn btn-tonal" type="button" data-action="todo-roll-tomorrow">${VS.t("Move to tomorrow")}</button>
                <button class="btn btn-quiet" type="button" data-action="todo-roll-clear">${VS.t("Delete them")}</button>
              </div>
            </div>` : ""}

          <div class="todo-layout">
            <div class="todo-main">
              <form class="card todo-add" id="todoAddForm">
                <div class="todo-add-row">
                  <label class="form-field todo-add-field">
                    <span class="sr-only">${VS.t("Task title")}</span>
                    <input type="text" id="todoTitle" dir="auto" maxlength="160" autocomplete="off"
                      placeholder="${VS.t("Add a task for today")}" aria-label="${VS.t("Task title")}"/>
                  </label>
                  <button class="btn btn-primary todo-add-btn" type="submit">${icon("plus", "icon-sm")}<span>${VS.t("Add")}</span></button>
                </div>
                <div class="todo-add-opts">
                  <div class="todo-add-group" role="group" aria-label="${VS.t("Day")}">
                    <button class="chip" type="button" data-action="todo-add-day" data-value="${now}" aria-pressed="${addDay === now}">${VS.t("Today")}</button>
                    <button class="chip" type="button" data-action="todo-add-day" data-value="${tomorrow}" aria-pressed="${addDay === tomorrow}">${VS.t("Tomorrow")}</button>
                  </div>
                  <div class="todo-add-group" role="group" aria-label="${VS.t("Time estimate")}">
                    ${ADD_MINUTES.map((n) => html`<button class="chip" type="button" data-action="todo-add-minutes" data-value="${n}" aria-pressed="${addMinutes === n}">${n ? VS.uiCount(n, "minute") : VS.t("No estimate")}</button>`)}
                  </div>
                </div>
              </form>

              ${openToday.length ? html`
                <section class="todo-section" aria-labelledby="todoTodayTitle">
                  <div class="todo-section-head">
                    <h2 class="todo-section-title" id="todoTodayTitle">${VS.t("Today")}</h2>
                    ${statsLine ? html`<p class="todo-section-stats">${statsLine}${minutesLine ? html` · ${minutesLine}` : ""}</p>` : ""}
                  </div>
                  ${stats.totalToday ? html`
                    <div class="progress todo-progress" role="progressbar" aria-label="${VS.msg("To-do today: {done} of {total} done", { done: stats.doneToday, total: stats.totalToday })}"
                         aria-valuemin="0" aria-valuemax="${stats.totalToday}" aria-valuenow="${stats.doneToday}"><i style="--value:${stats.totalToday ? stats.doneToday / stats.totalToday : 0}"></i></div>` : ""}
                  <div class="card todo-sheet">
                    <ul class="todo-list">${openToday.map((t) => taskRow(t, t.id === primaryId))}</ul>
                  </div>
                </section>`
                : html`<p class="todo-empty-line">${doneToday.length ? VS.t("All done for today. Plan tomorrow whenever you like.") : VS.t("Nothing here yet. Add your first task above.")}</p>`}

              ${upcomingGroups.map((g) => sheetSection(dayLabel(g.day), "todoDay-" + g.day, g.tasks, ""))}

              ${doneToday.length ? html`
                <section class="todo-section" aria-labelledby="todoDoneTitle">
                  <details class="card todo-done-box" ${doneOpen ? "open" : ""}>
                    <summary class="todo-done-summary">
                      <h2 class="todo-section-title todo-done-title" id="todoDoneTitle">${VS.msg("Done today ({count})", { count: VS.fmtNumber(doneToday.length) })}</h2>
                    </summary>
                    <ul class="todo-list">${doneToday.map((t) => taskRow(t, false))}</ul>
                  </details>
                </section>` : ""}

              ${!tasks.length ? html`
                <div class="empty todo-empty">
                  <h2>${VS.t("Your first list")}</h2>
                  <p>${VS.t("Write what you will study today, then study it. One task at a time is plenty.")}</p>
                  <div class="todo-templates" role="group" aria-label="${VS.t("Quick starts")}">
                    ${TEMPLATES.map((t) => html`<button class="chip" type="button" data-action="todo-add-template" data-title="${t.title}" data-minutes="${t.minutes}">${icon("plus", "icon-sm")}<span>${VS.t(t.title)}</span></button>`)}
                  </div>
                </div>` : ""}
            </div>

            ${currentSuggestions.length ? html`
              <aside class="todo-side" aria-labelledby="todoSuggestTitle">
                <section class="todo-section" aria-labelledby="todoSuggestTitle">
                  <h2 class="todo-section-title" id="todoSuggestTitle">${VS.t("Suggested for today")}</h2>
                  <ul class="todo-suggest-list">
                    ${currentSuggestions.map((s, i) => html`
                      <li class="todo-suggest">
                        <span class="todo-suggest-ico" aria-hidden="true">${icon(s.icon || "list-check")}</span>
                        <div class="todo-suggest-main">
                          <p class="todo-suggest-title" dir="auto">${s.title}</p>
                          <p class="todo-suggest-note" dir="auto">${s.note}${s.minutes ? " · " + VS.uiCount(s.minutes, "minute") : ""}</p>
                        </div>
                        <button class="btn btn-tonal todo-suggest-add" type="button" data-action="todo-add-suggest" data-idx="${i}" aria-label="${VS.msg("Add {title} to your list", { title: s.title })}">${icon("plus", "icon-sm")}<span>${VS.t("Add")}</span></button>
                      </li>`)}
                  </ul>
                </section>
              </aside>` : ""}
          </div>

          <dialog class="sheet" id="todoEditSheet" aria-labelledby="todoEditTitle">
            <form id="todoEditForm" method="dialog">
              <div class="sheet-head"><h2 id="todoEditTitle">${VS.t("Edit task")}</h2>
                <button class="icon-btn" type="button" data-action="todo-edit-close" aria-label="${VS.t("Close")}">${icon("x")}</button></div>
              <div class="sheet-body todo-edit-fields">
                <label class="form-field"><span>${VS.t("Task")}</span>
                  <input type="text" id="todoEditTask" dir="auto" maxlength="160" autocomplete="off"/></label>
                <label class="form-field"><span>${VS.t("Note (optional)")}</span>
                  <textarea id="todoEditNote" dir="auto" maxlength="300" rows="2"></textarea></label>
                <label class="form-field"><span>${VS.t("Time")}</span>
                  <select id="todoEditMinutes">${VS.raw(minuteOptions(0))}</select></label>
                <label class="form-field"><span>${VS.t("Day")}</span>
                  <input type="date" id="todoEditDay"/></label>
                <label class="form-field"><span>${VS.t("Repeats")}</span>
                  <select id="todoEditRepeat">
                    <option value="">${VS.t("Does not repeat")}</option>
                    <option value="daily">${VS.t("Every day")}</option>
                    <option value="weekdays">${VS.t("Monday to Friday")}</option>
                    <option value="weekly">${VS.t("Once a week")}</option>
                  </select></label>
                <div class="todo-edit-actions">
                  <button class="btn btn-primary" type="submit">${VS.t("Save changes")}</button>
                  <button class="btn btn-quiet" type="button" data-action="todo-edit-close">${VS.t("Cancel")}</button>
                </div>
              </div>
            </form>
          </dialog>
        </div>`;
      },

    mount(root) {
      const addForm = root.querySelector("#todoAddForm");
      if (addForm) addForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        const titleEl = root.querySelector("#todoTitle");
        const title = titleEl ? titleEl.value : "";
        if (!title.trim()) { if (titleEl) titleEl.focus(); return; }
        const task = await VS.store.todoAdd({
          title, minutes: addMinutes || 0, day: addDay || today(),
        });
        if (!task) { VS.toast(VS.t("Your list is full. Delete a task to add another.")); return; }
        VS.app.render();
        const input = document.querySelector("#todoTitle");
        if (input) input.focus({ preventScroll: true });
      });
      const editForm = root.querySelector("#todoEditForm");
      if (editForm) editForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        const g = (id) => { const el = root.querySelector(id); return el ? el.value : ""; };
        const day = g("#todoEditDay");
        const res = await VS.store.todoSave(editingId, {
          title: g("#todoEditTask"), note: g("#todoEditNote"),
          minutes: Number(g("#todoEditMinutes")), repeat: g("#todoEditRepeat"),
          day: /^\d{4}-\d{2}-\d{2}$/.test(day) ? day : undefined,
        });
        const dlg = root.querySelector("#todoEditSheet");
        if (dlg && dlg.open) dlg.close();
        if (!res.ok) { VS.toast(VS.t("A task needs a title.")); return; }
        VS.app.render();
        focusTask("edit", editingId);
      });
    },

    actions: {
      "todo-add-day"(el) {
        addDay = el.dataset.value || today();
        pressChips(document, "todo-add-day", addDay);
      },
      "todo-add-minutes"(el) {
        addMinutes = Number(el.dataset.value) || 0;
        pressChips(document, "todo-add-minutes", String(addMinutes));
      },

      async "todo-toggle"(el) {
        const id = el.dataset.id;
        if (el.checked) doneOpen = true;   // the tick lands in the Done box, open to show it
        VS.store.todoToggle(id, el.checked);
        VS.app.render();
        focusTask("check", id);
      },

      async "todo-add-suggest"(el) {
        const s = currentSuggestions[Number(el.dataset.idx)];
        if (!s) return;
        const task = await VS.store.todoAdd({
          title: s.storeTitle, minutes: s.minutes || 0, day: today(), link: s.link,
        });
        if (!task) { VS.toast(VS.t("Your list is full. Delete a task to add another.")); return; }
        VS.app.render();
        focusTask("check", task.id);
      },

      async "todo-add-template"(el) {
        const task = await VS.store.todoAdd({
          title: el.dataset.title || "", minutes: Number(el.dataset.minutes) || 0, day: today(),
        });
        if (!task) return;
        VS.app.render();
        const input = document.querySelector("#todoTitle");
        if (input) input.focus({ preventScroll: true });
      },

      "todo-up"(el) {
        if (VS.store.todoMove(el.dataset.id, -1)) { VS.app.render(); focusTask("edit", el.dataset.id); }
      },
      "todo-down"(el) {
        if (VS.store.todoMove(el.dataset.id, 1)) { VS.app.render(); focusTask("edit", el.dataset.id); }
      },

      "todo-snooze"(el) {
        VS.store.todoSnooze(el.dataset.id, addDays(today(), 1));
        VS.app.render();
        focusTask("check", el.dataset.id);
      },

      async "todo-delete"(el) {
        const id = el.dataset.id;
        const gone = await VS.store.todoRemove(id);
        VS.app.render();
        if (gone) VS.toast(VS.t("Task deleted."), {
          label: "Undo",
          run: async () => { await VS.store.todoRestore(gone); VS.app.render(); },
        });
      },

      "todo-edit"(el) {
        const task = VS.store.todoTask(el.dataset.id);
        const root = document.querySelector(".todo-page");
        const dlg = root && root.querySelector("#todoEditSheet");
        if (!task || !dlg) return;
        editingId = task.id;
        const set = (sel, v) => { const n = root.querySelector(sel); if (n) n.value = v; };
        set("#todoEditTask", task.title);
        set("#todoEditNote", task.note || "");
        set("#todoEditMinutes", String(task.minutes || 0));
        set("#todoEditDay", task.day);
        set("#todoEditRepeat", task.repeat || "");
        if (typeof dlg.showModal === "function") dlg.showModal();
        const titleEl = root.querySelector("#todoEditTask");
        if (titleEl) { titleEl.focus(); titleEl.select(); }
      },

      "todo-edit-close"() {
        const dlg = document.querySelector("#todoEditSheet");
        if (dlg && dlg.open) dlg.close();
        focusTask("edit", editingId);
      },

      "todo-roll-today"() {
        VS.store.todoMoveOverdue(today());
        VS.store.todoSeenSet(today());
        VS.app.render();
      },
      "todo-roll-tomorrow"() {
        VS.store.todoMoveOverdue(addDays(today(), 1));
        VS.store.todoSeenSet(today());
        VS.app.render();
      },
      async "todo-roll-clear"() {
        const now = today();
        const overdue = VS.store.todoTasks().filter((t) => !t.done && t.day < now);
        if (!overdue.length) return;
        const yes = await VS.confirm({
          title: VS.msg("Delete {count}?", { count: VS.uiCount(overdue.length, "task") }),
          body: VS.t("These tasks are still open from before today. Deleting them only clears this list."),
          confirmLabel: "Delete tasks",
          cancelLabel: "Keep them",
          tone: "danger",
        });
        if (!yes) return;
        for (const t of overdue) await VS.store.todoRemove(t.id);
        VS.store.todoSeenSet(now);
        VS.app.render();
      },
    },
  };
})();
