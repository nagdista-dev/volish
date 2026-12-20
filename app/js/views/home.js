/* views/home.js — Home, the daily page at #/.
   ------------------------------------------------------------------
   Home answers one question — what do I do now? — and then gets out
   of the way. It is not a dashboard of widgets: it is today's page.

     · a masthead: the greeting, the date, the streak
     · the stage, one white index card: the day's next step written as a
       sentence and carried by one blue action, and on its cream margin
       today's plan (every stage with what it holds and its state) with
       the daily goal at its foot
     · doors that lead somewhere today: Add words always, then new
       words, Quick 5 and Mix-ups only when they hold something
     · the three newest words as index cards
     · the week and mastery in one report, the roadmap and the backup
       nudge in a side column from 1200px, stacked below it

   English only. The two Arabic homes are the Library word card and the
   lookup page (D-019). Home keeps the same behaviour it always had:
   the daily-reminder dialog that Settings opens, the backup dismissal,
   and a redraw when auto-fill lands a word.
   ------------------------------------------------------------------ */
(function () {
  "use strict";
  const { html, icon } = VS;

  const PRACTICE = {
    quiz: { icon: "quiz", name: "Quiz", cta: "Start quiz" },
    spell: { icon: "spell", name: "Spell", cta: "Start spelling" },
    match: { icon: "match", name: "Match", cta: "Start matching" },
    write: { icon: "pen", name: "Use it", cta: "Write a sentence" },
    speak: { icon: "mic", name: "Speak", cta: "Start speaking" },
  };

  const minutes = (n) => Math.max(1, Math.round((n * 20) / 60));
  const est = (n) => VS.msg("about {time}", { time: VS.uiCount(minutes(n), "minute") });

  /* ── What is open today ───────────────────────────────────────── */
  function plan() {
    const t = VS.store.totals();
    const news = VS.store.newWords();
    const newLeft = news.length;
    const remaining = VS.newLeftToday();
    const learnDone = remaining === 0 || (newLeft === 0 && t.newToday > 0);
    const steps = [
      { key: "recall", icon: "review", name: "Recall", href: "#/recall",
        done: !t.due && t.started > 0, open: t.due > 0, count: t.due },
    ];
    if (newLeft > 0 || t.newToday > 0) steps.push({
      key: "learn", icon: "cards-new", name: "Learn", href: "#/new/cards",
      done: learnDone, open: newLeft > 0 && remaining > 0,
      count: learnDone ? 0 : Math.min(remaining, newLeft),
    });
    VS.todaySteps().forEach((mode) => steps.push({
      key: mode, icon: PRACTICE[mode].icon, name: PRACTICE[mode].name,
      cta: PRACTICE[mode].cta, href: "#/today/" + mode,
      done: t.learnedToday.length > 0 && VS.store.doneToday(mode),
      open: t.learnedToday.length > 0, count: 0,
    }));
    return {
      t, steps,
      next: steps.find((s) => s.open && !s.done),
      learned: t.learnedToday.length,
      newLeft,
    };
  }

  /* ── The sentence ─────────────────────────────────────────────── */
  function copy(p) {
    const n = p.next;
    if (!VS.allWords().length) return {
      kicker: "A fresh start",
      markup: html`<span class="home-phrase">Your first word</span> <span class="home-phrase">starts here.</span>`,
      line: "Start with one word — English or Arabic. It waits until you're ready.",
    };
    if (!n) {
      const next = VS.store.nextReview();
      return {
        kicker: "All caught up",
        markup: html`<span class="home-phrase"><mark class="mark">Done</mark></span> <span class="home-phrase">for today.</span>`,
        line: next
          ? VS.msg("Next recall: {count} {when}.", { count: VS.uiCount(next.count, "word"), when: VS.ui.whenText(next.date) })
          : "Nothing is waiting. Add a word, or get ahead below.",
      };
    }
    /* Whole-sentence VS.msg compositions: a translated count noun plus a
       separately translated English verb tail cannot reorder (Arabic
       puts the predicate after the noun phrase), and the period stays
       with its sentence. The Arabic predicates are agreement-free for
       every count form (singular, dual, few, many). */
    if (n.key === "recall") {
      const noun = VS.uiCount(n.count, "word");
      const due = n.count === 1
        ? VS.msg("{count} is due.", { count: noun })
        : VS.msg("{count} are due.", { count: noun });
      return {
        kicker: "Up next",
        markup: html`<span class="home-phrase"><mark class="mark">${due}</mark></span>`,
        line: "Pull them from memory, one at a time. Then check.",
      };
    }
    if (n.key === "learn") {
      const noun = VS.uiCount(n.count, "new word");
      const waiting = n.count === 1
        ? VS.msg("{count} is waiting.", { count: noun })
        : VS.msg("{count} are waiting.", { count: noun });
      return {
        kicker: "Up next",
        markup: html`<span class="home-phrase"><mark class="mark">${waiting}</mark></span>`,
        line: "Meet each one once: meaning, example, sound.",
      };
    }
    return {
      kicker: "Up next",
      markup: html`<span class="home-phrase"><mark class="mark">Today's words</mark></span> <span class="home-phrase">are ready</span> <span class="home-phrase">to practise.</span>`,
      line: "Quiz, spell or match — a new way in makes them stick.",
    };
  }

  function action(p) {
    const n = p.next;
    if (n) {
      if (n.key === "recall") return {
        href: "#/recall", label: "Start recall", icon: "review",
        sub: VS.msg("{words} · {time}", { words: VS.uiCount(n.count, "word"), time: est(n.count) }),
      };
      if (n.key === "learn") return {
        href: "#/new/cards", label: "Learn new words", icon: "cards-new",
        sub: VS.msg("{words} · {time}", { words: VS.uiCount(n.count, "new word"), time: est(n.count) }),
      };
      if (PRACTICE[n.key]) return {
        href: "#/today/" + n.key, label: PRACTICE[n.key].cta, icon: PRACTICE[n.key].icon,
        sub: "Today's words · a few minutes",
      };
    }
    if (!VS.allWords().length) return {
      href: "#/add", label: "Add your first word", icon: "plus",
      sub: "English or Arabic · start your library",
    };
    const quick = VS.store.quickWords(10).length;
    if (quick) return {
      href: "#/quick", label: "Do a 5-minute review", icon: "bolt",
      sub: VS.msg("{words} to keep warm", { words: VS.uiCount(quick, "word") }),
    };
    return {
      href: "#/library", label: "Open your library", icon: "cards",
      sub: "All quiet for now",
    };
  }

  function actionTile(act) {
    const inner = html`
      <span class="home-cta-ico" aria-hidden="true">${icon(act.icon)}</span>
      <span class="home-cta-copy">
        <span class="home-cta-label">${VS.t(act.label)}</span>
        <span class="home-cta-sub">${VS.t(act.sub)}</span>
      </span>
      <span class="home-cta-go" aria-hidden="true">${icon("arrow-right")}</span>`;
    return html`<a class="home-cta" href="${act.href}">${inner}</a>`;
  }

  /* ── Today's plan: every stage with what it holds ─────────────── */
  /* The plan is read, not pressed: one action lives on the CTA. Each
     row names the stage, says what it holds today, and carries its
     state in words ("Now", "Done"), never colour alone. */
  function planRows(p) {
    if (!VS.allWords().length) return [
      { name: "Add a word", detail: "English or Arabic, one line", state: "now" },
      { name: "Learn it", detail: "Meaning, example and sound", state: "" },
      { name: "Recall it", detail: "Tomorrow, then on spaced days", state: "" },
    ];
    const t = p.t;
    const nextKey = p.next ? p.next.key : "";
    const rows = [];
    const recallDone = !t.due && t.started > 0;
    rows.push({
      name: "Recall",
      detail: t.due ? VS.uiCount(t.due, "word") + " " + VS.t("due today")
        : t.started ? "Nothing left to recall"
        : "Opens once you learn words",
      state: nextKey === "recall" ? "now" : recallDone ? "done" : "",
    });
    const learn = p.steps.find((s) => s.key === "learn");
    if (learn) rows.push({
      name: "Learn",
      detail: learn.done
        ? (t.newToday ? VS.msg("{count} met", { count: VS.uiCount(t.newToday, "new word") }) : "Done for today")
        : VS.uiCount(learn.count, "new word"),
      state: nextKey === "learn" ? "now" : learn.done ? "done" : "",
    });
    const rounds = p.steps.filter((s) => s.key !== "recall" && s.key !== "learn");
    if (rounds.length) {
      const doneN = rounds.filter((s) => s.done).length;
      const allDone = doneN === rounds.length;
      rows.push({
        name: "Practise",
        detail: allDone ? "Every round done"
          : !p.learned ? "Opens after you learn today"
          : doneN ? VS.msg("{current} of {count} done", { current: doneN, count: VS.uiCount(rounds.length, "round") })
          : VS.uiCount(rounds.length, "short round"),
        state: rounds.some((s) => s.key === nextKey) ? "now" : allDone ? "done" : "",
      });
    }
    return rows;
  }

  function todayPlan(p, goalMarkup) {
    const rows = planRows(p);
    return html`
      <aside class="home-today" aria-label="Today's plan">
        <p class="home-today-title">Today's plan</p>
        <ol class="home-steps">
          ${rows.map((r, i) => html`
            <li class="home-step ${r.state ? "is-" + r.state : ""}" style="--i:${i}" ${r.state === "now" ? VS.raw('aria-current="step"') : ""}>
              <span class="home-step-node" aria-hidden="true">${r.state === "done" ? icon("check", "icon-sm") : i + 1}</span>
              <span class="home-step-copy">
                <span class="home-step-head">
                  <span class="home-step-name">${VS.t(r.name)}</span>
                  ${r.state ? html`<span class="home-step-state">${VS.t(r.state === "now" ? "Now" : "Done")}</span>` : ""}
                </span>
                <span class="home-step-detail">${VS.t(r.detail)}</span>
              </span>
            </li>`)}
        </ol>
        ${goalMarkup}
      </aside>`;
  }

  /* ── The daily goal: one line and a bar at the plan's foot ─────── */
  let prevGoalReached = null, prevStreak = null;
  let homeGoalJustDone = false;

  function goal(t, celOn) {
    const target = VS.store.settings().dailyGoal || 0;
    if (!target) return { markup: "" };
    const done = (t.today.answered || 0) + (t.today.met || 0);
    const reached = done >= target;
    const justDone = ((prevGoalReached !== null && !prevGoalReached && reached) && celOn) || homeGoalJustDone;
    prevGoalReached = reached;
    const pct = Math.min(100, Math.round((done / target) * 100));
    const shown = Math.min(done, target);
    const cls = `${reached ? "is-done" : ""} ${justDone ? "is-just-done" : ""}`.trim();
    const markup = html`
      <div class="home-goal ${cls}">
        <p class="home-goal-head">
          <span class="home-goal-label">Daily goal</span>
          <span class="home-goal-value"><span dir="ltr"><b>${shown}</b> / ${target}</span></span>
        </p>
        <span class="home-goal-bar" role="progressbar"
              aria-label="${VS.msg("Daily goal: {done} of {target} answers and new words met today", { done: shown, target })}"
              aria-valuemin="0" aria-valuemax="${target}" aria-valuenow="${shown}"><i style="--w:${pct / 100}"></i></span>
        <p class="home-goal-unit">${reached
          ? VS.t("Goal met. Well done.")
          : VS.msg("{left} to go. Answers and new words both count.", { left: Math.max(0, target - done) })}</p>
      </div>`;
    homeGoalJustDone = false;
    return { markup };
  }

  /* ── The study reminder (Settings opens this too) ─────────────── */
  const reminderAt = () => {
    const h = new Date().getHours();
    return h < 7 ? 20 : h >= 23 ? 21 : h + 1;
  };
  const DAYS = [["SA", "Sat"], ["SU", "Sun"], ["MO", "Mon"], ["TU", "Tue"], ["WE", "Wed"], ["TH", "Thu"], ["FR", "Fri"]];
  const JS_DAY = { SU: 0, MO: 1, TU: 2, WE: 3, TH: 4, FR: 5, SA: 6 };
  const pad = (x) => String(x).padStart(2, "0");
  const rem = { time: "", days: null };
  const timeText = (t) => {
    const [h, m] = t.split(":").map(Number);
    return (h % 12 || 12) + (m ? ":" + pad(m) : "") + (h < 12 ? " AM" : " PM");
  };
  const daysText = (days) => days.length === 7 ? "every day"
    : DAYS.filter(([d]) => days.includes(d)).map(([, l]) => l).join(" · ");

  function reminderMarkup() {
    const presets = [["Every day", DAYS.map(([d]) => d)], ["Sun – Thu", ["SU", "MO", "TU", "WE", "TH"]], ["Mon – Fri", ["MO", "TU", "WE", "TH", "FR"]]];
    const same = (a, b) => a.length === b.length && a.every((x) => b.includes(x));
    return html`
      <div class="sheet-head"><h2 id="reminderTitle">Study reminder</h2>
        <button class="icon-btn" type="button" data-action="close-reminder" aria-label="Close">${icon("x")}</button></div>
      <div class="sheet-body remind-body">
        <p class="hint">Your calendar reminds you — on the days and at the time you choose. Change it any time.</p>
        <label class="remind-time"><span>Time</span>
          <input type="time" id="remindTime" value="${rem.time}" step="300"></label>
        <fieldset class="remind-days">
          <legend>Days</legend>
          <div class="remind-presets">${presets.map(([l, d]) => html`<button type="button" class="chip" data-action="remind-preset" data-days="${d.join(",")}" aria-pressed="${same(rem.days, d)}">${l}</button>`)}</div>
          <div class="remind-week">${DAYS.map(([d, l]) => html`<button type="button" data-action="remind-day" data-day="${d}" aria-pressed="${rem.days.includes(d)}">${l}</button>`)}</div>
        </fieldset>
        <p class="remind-sum" aria-live="polite">${rem.days.length
          ? html`${icon("clock", "icon-sm")}<span><b>${timeText(rem.time)}</b>, ${daysText(rem.days)}</span>`
          : "Pick at least one day."}</p>
        <button class="btn btn-primary" type="button" data-action="remind-add" ${rem.days.length ? "" : VS.raw("disabled")}>${icon("plus", "icon-sm")} Add to my calendar</button>
        <span class="hint">A small file opens in your calendar app — one tap there adds it.</span>
      </div>`;
  }
  const drawReminder = () => {
    const dlg = document.getElementById("reminder");
    if (!dlg) return;
    dlg.innerHTML = String(reminderMarkup());
    VS.$("#remindTime", dlg).addEventListener("change", (e) => { if (e.target.value) { rem.time = e.target.value; drawSum(); } });
  };
  const drawSum = () => {
    const dlg = document.getElementById("reminder");
    const tmp = document.createElement("div");
    tmp.innerHTML = String(reminderMarkup());
    dlg.querySelector(".remind-sum").innerHTML = tmp.querySelector(".remind-sum").innerHTML;
  };

  VS.actions["daily-reminder"] = () => {
    const st = VS.store.settings();
    rem.time = st.reminderTime || pad(reminderAt()) + ":00";
    rem.days = Array.isArray(st.reminderDays) && st.reminderDays.length ? st.reminderDays.slice() : DAYS.map(([d]) => d);
    const settings = document.getElementById("settings");
    if (settings && settings.open) settings.close();
    let dlg = document.getElementById("reminder");
    if (!dlg) {
      dlg = document.createElement("dialog");
      dlg.id = "reminder";
      dlg.className = "sheet";
      dlg.setAttribute("aria-labelledby", "reminderTitle");
      document.body.appendChild(dlg);
    }
    drawReminder();
    dlg.showModal();
  };
  VS.actions["close-reminder"] = () => document.getElementById("reminder").close();
  VS.actions["remind-day"] = (el) => {
    const d = el.dataset.day;
    rem.days = rem.days.includes(d) ? rem.days.filter((x) => x !== d) : rem.days.concat(d);
    keepTime(); drawReminder();
  };
  VS.actions["remind-preset"] = (el) => { rem.days = el.dataset.days.split(","); keepTime(); drawReminder(); };
  const keepTime = () => { const t = VS.$("#remindTime"); if (t && t.value) rem.time = t.value; };

  VS.actions["remind-add"] = () => {
    keepTime();
    if (!rem.days.length || !rem.time) return;
    const [h, m] = rem.time.split(":").map(Number);
    const d = new Date();
    for (let i = 0; i < 8; i++) {
      const c = new Date(); c.setDate(c.getDate() + i); c.setHours(h, m, 0, 0);
      if (c > new Date() && rem.days.some((x) => JS_DAY[x] === c.getDay())) { d.setTime(c.getTime()); break; }
    }
    const day = d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate());
    const now = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d+/, "");
    const url = location.origin + location.pathname;
    const byday = DAYS.map(([x]) => x).filter((x) => rem.days.includes(x)).join(",");
    const ics = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//VOLISH//Study reminder//EN", "BEGIN:VEVENT",
      "UID:vocabstudy-reminder-" + now + "@vocabstudy", "DTSTAMP:" + now,
      "DTSTART:" + day + "T" + pad(h) + pad(m) + "00", "DURATION:PT10M", "RRULE:FREQ=WEEKLY;WKST=SA;BYDAY=" + byday,
      "SUMMARY:VOLISH — recall your words",
      "DESCRIPTION:A few minutes today keeps them for good. Open VOLISH: " + url,
      "URL:" + url,
      "BEGIN:VALARM", "ACTION:DISPLAY", "DESCRIPTION:Time for VOLISH", "TRIGGER:PT0M", "END:VALARM",
      "END:VEVENT", "END:VCALENDAR"].join("\r\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([ics], { type: "text/calendar" }));
    a.download = "volish-reminder.ics";
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
    VS.store.setSetting("reminderTime", rem.time);
    VS.store.setSetting("reminderDays", rem.days.slice());
    VS.store.setReminder(timeText(rem.time) + ", " + daysText(rem.days));
    document.getElementById("reminder").close();
    VS.toast("Open the file to add the reminder to your calendar.");
    VS.app.render();
  };

  /* ── Ways to keep going ───────────────────────────────────────── */
  /* Only doors that lead somewhere today. The stage's own step is never
     repeated here, and Add words is always the first door: on a phone
     the dock has no Add stop, so Home carries it. */
  function tools(p, act) {
    const nextKey = p.next ? p.next.key : "";
    const newCount = Math.min(VS.newLeftToday(), p.newLeft);
    const quickN = VS.store.quickWords(10).length;
    const trickyN = VS.store.trickyWords().length;
    const doors = [
      { href: "#/add", key: "add", ico: "plus", name: "Add words", note: "Write, paste text or use AI" },
    ];
    if (newCount && nextKey !== "learn") doors.push({ href: "#/new/cards", key: "new", ico: "cards-new", name: "New words", note: VS.msg("{words} ready to learn", { words: VS.uiCount(newCount, "new word") }) });
    if (quickN) doors.push({ href: "#/quick", key: "quick", ico: "bolt", name: "Quick 5", note: VS.msg("{words} to keep warm", { words: VS.uiCount(quickN, "word") }) });
    if (trickyN) doors.push({ href: "#/tricky/quiz", key: "tricky", ico: "swap", name: "Mix-ups", note: VS.msg("{words} to fix", { words: VS.uiCount(trickyN, "word") }) });
    doors.push({ href: "#/notes", key: "notes", ico: "pen", name: "Notes", note: "Write on paper, saved here" });
    const todoOpen = VS.store.todoTodayStats ? VS.store.todoTodayStats().open : 0;
    if (!todoOpen) doors.push({ href: "#/todo", key: "todo", ico: "list-check", name: "To-do", note: "Plan today's study" });
    const shown = doors.filter((d) => d.href !== act.href);
    return html`
      <section class="home-tools" aria-labelledby="homeToolsTitle">
        <header class="home-sec-head">
          <h2 id="homeToolsTitle">Keep going</h2>
        </header>
        <div class="home-tools-grid">
          ${shown.map((d, i) => html`
            <a class="home-tool" href="${d.href}" data-shortcut="${d.key}" style="--i:${i}">
              <span class="home-tool-ico" aria-hidden="true">${icon(d.ico)}</span>
              <span class="home-tool-copy">
                <span class="home-tool-name">${VS.t(d.name)}</span>
                <span class="home-tool-note">${VS.t(d.note)}</span>
              </span>
              <span class="home-tool-go" aria-hidden="true">${icon("arrow-right", "icon-sm")}</span>
            </a>`)}
        </div>
      </section>`;
  }

  function secHead(id, title, href, label) {
    return html`
      <header class="home-sec-head">
        <h2 id="${id}">${VS.t(title)}</h2>
        ${href ? html`<a class="home-card-link" href="${href}">${VS.t(label)}${icon("arrow-right", "icon-sm")}</a>` : ""}
      </header>`;
  }

  /* ── The week and mastery, in one report strip ────────────────── */
  function weekReport() {
    const week = VS.week.summary();
    const s = VS.store.statsFor(VS.allWords());
    const pm = s.total ? Math.round((s.mastered / s.total) * 100) : 0;
    const pl = s.total ? Math.round((s.learning / s.total) * 100) : 0;
    const max = Math.max(20, ...week.days.map((d) => (d.row ? d.row.answered : 0)));
    return html`
      <section class="home-week" aria-labelledby="homeWeekTitle">
        ${secHead("homeWeekTitle", "Your week", "#/progress", "Full progress")}
        <div class="home-week-card">
          <div class="home-week-grid">
            <div class="home-week-figure">
              <p class="home-week-number"><b>${week.answers}</b><span>${VS.t(week.answers === 1 ? "Answer" : "Answers")}</span></p>
              <p class="home-week-meta">${week.answers
                ? VS.msg("{count} studied this week", { count: VS.uiCount(week.studied, "day") })
                : VS.t("Study today and the week starts to fill.")}</p>
            </div>
            <ol class="home-week-days" aria-label="Answers each day this week">
              ${week.days.map((d, di) => {
                const n = d.row ? d.row.answered : 0;
                const dayDate = new Date(d.date + "T12:00:00");
                const short = VS.isAr() ? VS.fmtWeekday(dayDate, "narrow")
                  : VS.fmtWeekday(dayDate, "short").slice(0, 2);
                const long = VS.fmtWeekday(dayDate, "long");
                const h = n ? Math.max(8, Math.round((n / max) * 100)) : 0;
                return html`
                  <li class="${d.today ? "is-today" : ""} ${d.future ? "is-future" : ""}">
                    <span class="home-week-plot" aria-hidden="true"><i style="--h:${h / 100};--i:${di}"></i></span>
                    <small aria-hidden="true">${short}</small>
                    <span class="sr-only">${long}: ${VS.uiCount(n, "answer")}${d.today ? ", " + VS.t("today") : ""}</span>
                  </li>`;
              })}
            </ol>
            <div class="home-mastery">
              <p class="home-mastery-head"><span>Mastery</span><b>${VS.msg("{current} of {total}", { current: s.mastered, total: s.total })}</b></p>
              <span class="home-mastery-track" role="progressbar"
                    aria-label="${VS.msg("Mastery: {current} of {total} words mastered", { current: s.mastered, total: s.total })}"
                    aria-valuemin="0" aria-valuemax="${Math.max(1, s.total)}" aria-valuenow="${s.mastered}">
                <i class="is-mastered" style="--w:${pm}%"></i>
                <i class="is-learning" style="--w:${pl}%"></i>
              </span>
              <p class="home-mastery-counts">
                <span><i class="is-mastered" aria-hidden="true"></i>${s.mastered} ${VS.t("mastered")}</span>
                <span><i class="is-learning" aria-hidden="true"></i>${s.learning} ${VS.t("learning")}</span>
                <span><i class="is-new" aria-hidden="true"></i>${s.new} ${VS.t("new")}</span>
              </p>
            </div>
          </div>
        </div>
      </section>`;
  }

  /* ── The three newest words, as index cards ───────────────────── */
  function recent() {
    const all = VS.allWords();
    if (!all.length) return "";
    const newest = all.slice()
      .sort((a, b) => (a.added < b.added ? -1 : a.added > b.added ? 1 : 0))
      .slice(-3).reverse();
    return html`
      <section class="home-recent-sec" aria-labelledby="homeRecentTitle">
        ${secHead("homeRecentTitle", "Recently added", "#/library", "Open library")}
        <div class="home-words">
          ${newest.map((w, wi) => {
            const s = VS.store.status(w.id);
            const label = s === "mastered" ? "Mastered" : s === "learning" ? "Learning" : "New";
            const sense = VS.ui.shortDef(w.definition || "") || VS.ui.senseOf(w);
            return html`
              <article class="home-word-card" data-status="${s}" style="--i:${wi}">
                <button class="home-word-open" type="button" data-action="word-open" data-id="${w.id}">
                  <span class="home-word-card-word" lang="en">${VS.cap(w.word)}</span>
                  ${sense ? html`<span class="home-word-card-sense" lang="en" dir="ltr" title="${sense}">${sense}</span>` : ""}
                  ${w.example ? html`<span class="home-word-card-ex" dir="auto">${w.example}</span>` : ""}
                </button>
                <div class="home-word-card-foot">
                  <span class="home-word-card-meta" data-s="${s}">
                    <i aria-hidden="true"></i>${VS.t(label)}${w.added ? html` · ${VS.ui.dateText(w.added)}` : ""}
                  </span>
                  ${VS.ui.speakButton(w.word, `Hear “${w.word}”`)}
                </div>
              </article>`;
          })}
        </div>
      </section>`;
  }

  /* ── Today's to-do, only while the list holds today ──────────── */
  function todoStrip() {
    if (!VS.store.todoTodayStats) return "";
    const s = VS.store.todoTodayStats();
    const upcoming = (VS.store.todoTasks() || []).some((t) => !t.done);
    if (!s.totalToday && !upcoming) return "";
    const pct = s.totalToday ? s.doneToday / s.totalToday : 0;
    const meta = s.totalToday
      ? VS.msg("{done} of {total} done today", { done: s.doneToday, total: s.totalToday })
      : VS.t("Nothing planned for today yet");
    return html`
      <section class="home-strip home-todo-strip" aria-labelledby="homeTodoTitle">
        <span class="home-strip-ico" aria-hidden="true">${icon("list-check")}</span>
        <div class="home-strip-copy">
          <p class="home-strip-kicker">To-do</p>
          <h2 id="homeTodoTitle">${VS.t("Today's list")}</h2>
          <p class="home-strip-meta">${meta}${s.overdue ? html` · ${VS.msg("{count} from before today", { count: VS.uiCount(s.overdue, "task") })}` : ""}</p>
          ${s.totalToday ? html`
          <div class="home-strip-bar">
            <div class="progress" role="progressbar" aria-label="${VS.msg("To-do today: {done} of {total} done", { done: s.doneToday, total: s.totalToday })}"
                 aria-valuemin="0" aria-valuemax="${s.totalToday}" aria-valuenow="${s.doneToday}"><i style="--value:${pct}"></i></div>
          </div>` : ""}
        </div>
        <a class="btn btn-tonal home-strip-btn" href="#/todo">${VS.t("Open list")}</a>
      </section>`;
  }

  /* ── The roadmap, only when one is active ─────────────────────── */
  function roadmap() {
    if (!VS.paths || !VS.store || typeof VS.store._state !== "function" ||
        typeof VS.paths.byId !== "function" || typeof VS.paths.summary !== "function") return "";
    let progress = null;
    try { progress = VS.store._state().pathProgress; } catch (e) { return ""; }
    if (!progress || !progress.roadmapId) return "";
    const rm = VS.paths.byId(progress.roadmapId);
    if (!rm) return "";
    const s = VS.paths.summary(progress, VS.paths.todayKey());
    const pct = s.totalDays > 0 ? Math.min(1, s.doneDays / s.totalDays) : 0;
    const now = Math.min(s.doneDays, s.totalDays);
    const vmax = s.totalDays > 0 ? s.totalDays : 1;
    const finish = s.finishKey && typeof VS.paths.formatKey === "function"
      ? VS.paths.formatKey(s.finishKey) : "";
    return html`
      <section class="home-strip home-roadmap" aria-labelledby="homeRoadmapTitle">
        <span class="home-strip-ico" aria-hidden="true">${icon("book-open")}</span>
        <div class="home-strip-copy">
          <p class="home-strip-kicker">Roadmap</p>
          <h2 id="homeRoadmapTitle">${VS.t(rm.title)}</h2>
          <p class="home-strip-meta">${finish
            ? VS.msg("Day {current} of {total} · {count} streak · finish around {finish}", { current: s.dayNumber, total: s.totalDays, count: VS.uiCount(s.streak, "day"), finish })
            : VS.msg("Day {current} of {total} · {count} streak", { current: s.dayNumber, total: s.totalDays, count: VS.uiCount(s.streak, "day") })}</p>
          <div class="home-strip-bar">
            <div class="progress" role="progressbar" aria-label="${VS.msg("Roadmap progress: {now} of {total} days done", { now, total: vmax })}"
                 aria-valuemin="0" aria-valuemax="${vmax}" aria-valuenow="${now}"><i style="--value:${pct}"></i></div>
          </div>
        </div>
        <a class="btn btn-tonal home-strip-btn" href="#/today">Continue</a>
      </section>`;
  }

  function backup() {
    const started = VS.store.totals().started;
    if (started < 20) return "";
    const last = VS.store.lastBackup();
    const days = last ? Math.round((new Date(VS.todayKey()) - new Date(last)) / 864e5) : Infinity;
    if (days < 7) return "";
    const ignored = VS.store.backupNudgeIgnored();
    const sinceIgnored = ignored ? Math.round((new Date(VS.todayKey()) - new Date(ignored)) / 864e5) : Infinity;
    if (sinceIgnored < 7) return "";
    return html`
      <section class="home-strip home-backup" aria-labelledby="homeBackupTitle">
        <span class="home-strip-ico" aria-hidden="true">${icon("download")}</span>
        <div class="home-strip-copy">
          <p class="home-strip-kicker">Backup</p>
          <h2 id="homeBackupTitle">Keep your words safe</h2>
          <p class="home-strip-meta">${VS.uiCount(started, "word")} · ${last ? VS.agoText(days, "day") : VS.t("never backed up")}</p>
        </div>
        <a class="btn home-backup-btn" href="#/backup">Back up</a>
        <button class="icon-btn home-backup-x" type="button" data-action="backup-ignore" aria-label="Hide backup reminder for a week">${icon("x", "icon-sm")}</button>
      </section>`;
  }

  /* ── Word of the day: one fetched word, under the stage ───────── */
  /* Secondary by design (DECISIONS 2026-12-15): the stage CTA stays the
     page's one primary action. The card renders synchronously from the
     day cache; mount() fetches once when the cache is not today's, and
     a token guards a late fetch landing after the learner has moved on. */
  let wotdStatus = "idle"; // idle | loading | error (no card to show)
  let wotdToken = 0;

  const wotdIpa = (ipa) => {
    const t = String(ipa || "").trim();
    return t ? (t.startsWith("/") ? t : "/" + t + "/") : "";
  };

  let wotdTried = "";
  function loadWotd() {
    if (!VS.wotd || !VS.wotd.enabled()) return;
    const today = VS.wotd.utcKey(new Date());
    if (wotdTried === today || wotdStatus === "loading") return;
    wotdTried = today;
    wotdStatus = "loading";
    const token = ++wotdToken;
    VS.wotd.load().then((card) => {
      if (token !== wotdToken) return;
      wotdStatus = card ? "idle" : "error";
      if (VS.app.current() === "home" && !paintWotd()) VS.app.render();
    }).catch(() => {
      if (token !== wotdToken) return;
      wotdStatus = "error";
      if (VS.app.current() === "home" && !paintWotd()) VS.app.render();
    });
  }

  function wotdCard() {
    if (!VS.wotd || !VS.wotd.enabled()) return "";
    const card = VS.wotd.cachedToday();
    if (!card) {
      if (wotdStatus === "error") return html`
        <section class="home-wotd" aria-labelledby="homeWotdTitle">
          ${secHead("homeWotdTitle", "Word of the day")}
          <div class="home-wotd-card">
            <p class="home-wotd-note" aria-live="polite">Today's word needs a connection. Your words are safe — try again when you're back online.</p>
            <div class="home-wotd-act">
              <button class="btn" type="button" data-action="wotd-retry" data-name="wotd-primary">${icon("refresh", "icon-sm")} Retry</button>
            </div>
          </div>
        </section>`;
      return html`
        <section class="home-wotd" aria-labelledby="homeWotdTitle" aria-busy="true">
          ${secHead("homeWotdTitle", "Word of the day")}
          <div class="home-wotd-card">
            <p class="home-wotd-note" aria-live="polite">Loading today's word…</p>
          </div>
        </section>`;
    }
    const existing = VS.findWord(card.word);
    const ipaShown = card.ipa ? VS.ipaText({ ipa: wotdIpa(card.ipa) }) : "";
    const entryOk = card.link && card.link.startsWith("https://en.wiktionary.org/");
    const tatoId = /^\d+$/.test(String(card.exampleId || "")) ? String(card.exampleId) : "";
    const kept = VS.store.wallet ? (VS.store.wallet() || []).find((e) => e.id === VS.wordKey(card.word)) : null;
    return html`
      <section class="home-wotd" aria-labelledby="homeWotdTitle">
        ${secHead("homeWotdTitle", "Word of the day")}
        <div class="home-wotd-card">
          <div class="home-wotd-main" dir="ltr">
            <div class="home-wotd-head">
              <p class="home-wotd-word" lang="en" dir="ltr">${VS.cap(card.word)}</p>
              ${VS.ui.speakButton(card.word, `Hear “${card.word}”`)}
            </div>
            ${card.pos || card.ipa ? html`<p class="home-wotd-meta" lang="en" dir="ltr">${card.pos ? VS.cap(card.pos) : ""}${card.pos && card.ipa ? " · " : ""}${card.ipa ? html`<span class="home-wotd-ipa">${ipaShown}</span>` : ""}</p>` : ""}
            <div class="home-wotd-block">
              <p class="home-wotd-label">Definition</p>
              <p class="home-wotd-def" lang="en" dir="ltr">${card.definition}</p>
            </div>
            ${card.example ? html`<div class="home-wotd-block"><p class="home-wotd-label">Example</p><p class="home-wotd-ex" lang="en" dir="ltr">“${card.example}”</p></div>` : ""}
          </div>
          <div class="home-wotd-side">
          <div class="home-wotd-act">
            ${existing ? html`<button class="btn" type="button" data-action="word-open" data-id="${existing.id}" data-name="wotd-primary">${icon("cards-new", "icon-sm")} Study now</button>`
              : html`<button class="btn" type="button" data-action="wotd-add" data-name="wotd-primary">${icon("plus", "icon-sm")} Add to my words</button>${kept ? html`<a class="btn" href="#/wallet?folder=${encodeURIComponent(kept.folder || "general")}" data-name="wotd-primary">${icon("check", "icon-sm")} In your wallet</a>` : html`<button class="btn" type="button" data-action="wotd-keep" data-name="wotd-primary">${icon("wallet", "icon-sm")} Keep in wallet</button>`}`}
          </div>
          <details class="home-wotd-source" lang="en" dir="ltr">
            <summary>From Wiktionary · CC BY-SA 4.0</summary>
            <p class="home-wotd-source-more">${entryOk ? html`<a href="${card.link}" target="_blank" rel="noopener">Wiktionary entry</a> · ` : "Wiktionary · "}<a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noopener">CC BY-SA 4.0</a>${card.ipa || card.exampleSource ? html` · ${card.ipa ? html`Pronunciation from <a href="https://freedictionaryapi.com" target="_blank" rel="noopener">FreeDictionaryAPI.com</a>` : ""}${card.ipa && card.exampleSource ? " · " : ""}${card.exampleSource === "dictionary" ? html`Example from <a href="https://freedictionaryapi.com" target="_blank" rel="noopener">FreeDictionaryAPI.com</a>` : ""}${card.exampleSource === "tatoeba" ? html`Example from ${tatoId ? html`<a href="https://tatoeba.org/en/sentences/show/${tatoId}" target="_blank" rel="noopener">Tatoeba</a>` : "Tatoeba"}${card.exampleOwner ? html` by ${card.exampleOwner}` : ""}${card.exampleLicense ? html` (${card.exampleLicense})` : ""}` : ""}` : ""}</p>
          </details>
          </div>
        </div>
      </section>`;
  }

  /* Paint the fetched word into its own section instead of redrawing
     the whole page: the resolve used to cost a second full render
     (~23ms main-thread block on a seeded profile) plus focus/scroll
     churn with it. Falls back to a full render when the section (or
     its replacement) is gone. A focus parked on the card's primary
     door follows it to the replacement. */
  function paintWotd() {
    const sec = document.querySelector(".home-wotd");
    const body = wotdCard();
    if (!sec || !body) return false;
    const keepFocus = document.activeElement && document.activeElement.dataset
      && document.activeElement.dataset.name === "wotd-primary";
    sec.outerHTML = String(body);
    if (keepFocus) {
      const el = document.querySelector('[data-name="wotd-primary"]');
      if (el) el.focus({ preventScroll: true });
    }
    return true;
  }

  VS.actions["wotd-add"] = () => {
    const card = VS.wotd && VS.wotd.cachedToday();
    if (!card || VS.findWord(card.word)) { if (VS.app.current() === "home") VS.app.render(); return; }
    const fields = { word: card.word, definition: card.definition, source: "Word of the day" };
    if (card.pos) fields.type = VS.cap(card.pos);
    if (card.ipa) fields.ipa = wotdIpa(card.ipa);
    if (card.example) fields.example = card.example;
    const result = VS.saveWords([fields]);
    if (result.added.length) {
      if (VS.sfx) VS.sfx.play("pop");
      VS.toast(VS.msg("“{word}” added to your words.", { word: card.word }));
    } else {
      VS.toast(VS.msg("“{word}” is already in your library.", { word: card.word }));
    }
    if (VS.app.current() === "home") VS.app.render();
  };

  VS.actions["wotd-keep"] = () => {
    const card = VS.wotd && VS.wotd.cachedToday();
    if (!card) return;
    let folder = (VS.store.walletFolders() || []).find((f) => f.name.toLowerCase() === "word of the day");
    if (!folder) {
      const made = VS.store.walletFolderCreate("Word of the day");
      folder = made.ok ? made.folder : null;
    }
    const r = VS.store.walletAdd(card.word, card.example || card.definition, "Word of the day", "", "", folder ? folder.id : "");
    if (r.ok && r.entry && folder && r.entry.folder !== folder.id) VS.store.walletSetFolder(r.entry.id, folder.id);
    if (r.inLibrary) {
      VS.toast(VS.msg("“{word}” is already one of your words.", { word: card.word }));
      if (VS.app.current() === "home") VS.app.render();
      return;
    }
    if (!r.ok) return;
    if (!r.existed && VS.sfx) VS.sfx.play("pop");
    if (VS.app && VS.app.bar) VS.app.bar();
    if (VS.app.current() === "home") VS.app.render();
  };

  VS.actions["wotd-retry"] = () => {
    wotdTried = "";
    wotdStatus = "idle";
    if (VS.app.current() === "home" && !paintWotd()) VS.app.render();
    loadWotd();
  };

  VS.actions["backup-ignore"] = () => {
    VS.store.ignoreBackupNudge();
    VS.toast("Hidden for a week. We'll remind you again next week.");
    VS.app.render();
  };

  /* ── Small facts ──────────────────────────────────────────────── */
  const greeting = () => {
    const h = new Date().getHours();
    return h < 5 ? "Good evening" : h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
  };
  const dateText = () => VS.fmtDate(new Date(), { weekday: "long", day: "numeric", month: "long" });

  VS.views.home = {
    title: () => "Home",

    start() {
      if (VS.store.todoSync) VS.store.todoSync();   // ticks landed in an activity show here
    },

    render() {
      const p = plan();
      const c = copy(p);
      const act = action(p);
      const celOn = !VS.celebrate || VS.celebrate.enabled() !== false;
      const ch = VS.celebrate?.claimHome?.() || null;
      homeGoalJustDone = !!(ch && ch.goalJustDone);
      const streak = p.t.streak || 0;
      const streakFresh = prevStreak !== null && streak > prevStreak;
      prevStreak = streak;
      const g = goal(p.t, celOn);
      let cheer = "";
      if (ch && ch.streakHit >= 7) {
        const hit = ch.streakHit;
        cheer = hit === 7 ? VS.t("7 days in a row — a habit now, not a day's enthusiasm.")
          : hit === 30 ? VS.t("30 days in your bank. Your words feel it.")
          : hit === 100 ? VS.t("100 days in a row — this is who you are as a learner now.")
          : hit === 365 ? VS.t("A full year: 365 days in your bank.")
          : hit === 60 ? VS.msg("{count} in a row — your memory has a rhythm now.", { count: VS.uiCount(hit, "day") })
          : VS.msg("{count} in a row.", { count: VS.uiCount(hit, "day") });
      }
      const hasWords = VS.allWords().length > 0;
      const todoHtml = todoStrip();
      const roadmapHtml = roadmap();
      const backupHtml = backup();
      const wotdHtml = wotdCard();
      return html`
        <div class="page home-page view-enter">
          <div class="home-intro">
            <header class="home-head">
              <a class="brand home-brand" href="${VS.homeHref}" aria-label="VOLISH — home">${VS.brandMark}<span class="brand-text"><span class="brand-name">VOLISH</span></span></a>
              <div class="home-head-row">
                <div class="home-head-copy">
                  <p class="home-hello">${VS.t(greeting())}.</p>
                  <p class="home-date"><time datetime="${VS.todayKey()}">${dateText()}</time></p>
                </div>
                ${streak ? html`
                  <span class="home-streak ${streakFresh ? "is-fresh" : ""}" aria-label="${VS.msg("Streak: {count}", { count: VS.uiCount(streak, "day") })}">
                    <span class="home-streak-ico" aria-hidden="true">${icon("flame")}</span>
                    <span class="home-streak-copy"><b>${streak}</b><span>${VS.isAr() ? (streak === 2 ? VS.t("count:day:two") : streak >= 3 && streak <= 10 ? VS.t("count:day:few") : VS.t("count:day")) : (streak === 1 ? "day" : "days")}<br>${VS.t("streak")}</span></span>
                  </span>` : ""}
              </div>
            </header>

            <div class="home-stage">
              <div class="home-stage-main">
                <p class="home-kicker"><span class="home-kicker-dot" aria-hidden="true"></span>${VS.t(c.kicker)}</p>
                <h1 id="home-title" tabindex="-1">${c.markup}</h1>
                <p class="home-stage-line">${VS.t(c.line)}</p>
                ${actionTile(act)}
                ${cheer ? html`
                  <p class="home-cheer" role="status">${icon("flame", "icon-sm")}<span>${cheer}</span></p>` : ""}
              </div>
              ${todayPlan(p, g.markup)}
            </div>
          </div>

          ${wotdHtml}

          ${hasWords || todoHtml || roadmapHtml || backupHtml ? html`
          <div class="home-more">
            ${hasWords ? html`
              <div class="home-main">
                ${tools(p, act)}
                ${recent()}
              </div>` : ""}
            ${(hasWords || todoHtml || roadmapHtml || backupHtml) ? html`
              <div class="home-side">
                ${hasWords ? weekReport() : ""}
                ${todoHtml}${roadmapHtml}${backupHtml}
              </div>` : ""}
          </div>` : ""}
        </div>`;
    },

    mount(root) { loadWotd(); },

    leave() {
      if (wotdStatus === "loading") { wotdToken++; wotdStatus = "idle"; wotdTried = ""; }
      if (fillRedrawTimer) { clearTimeout(fillRedrawTimer); fillRedrawTimer = 0; }
    },
  };

  // A word just filled in by auto-fill: redraw the recent cards.
  // Coalesced: a burst of fills (a word brought in from the day card, a
  // bulk add landing just as Home opens) costs one trailing render,
  // not one full-page render per filled word.
  let fillRedrawTimer = 0;
  VS.autofill.onFill(() => {
    if (VS.app.current() !== "home" || fillRedrawTimer) return;
    fillRedrawTimer = setTimeout(() => {
      fillRedrawTimer = 0;
      if (VS.app.current() === "home") VS.app.render();
    }, 250);
  });
})();
