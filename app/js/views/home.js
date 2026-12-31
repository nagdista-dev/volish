/* views/home.js — Home, the daily page at #/.
   ------------------------------------------------------------------
   Home answers one question — what do I do now? — and then gets out
   of the way. The Catalog Desk (2026-12-31): today's session is one
   catalog card — the next step as a sentence, the page's one primary
   action at natural width, the actual English words waiting in that
   step as numbered entries (headwords only — never a definition
   beside a recall word) — with today's plan as a plain ruled list
   beside it and the daily goal at the list's foot. Under it, ruled
   sections on the paper ground: Your progress (streak, the week
   ruler, mastery as typographic columns), Word of the day as an
   editorial plate (cache only, never fetched), Your words with an
   Add words door that never duplicates the primary action, Quick
   actions only while they hold words (Quick 5, Mix-ups, Pocket),
   and to-do / active Path / backup rows while they hold.

   Chrome follows the interface language; learning content stays
   English. No Arabic meaning appears on Home. Behaviour kept: the
   study-reminder dialog Settings opens, the backup dismissal, and a
   redraw when auto-fill lands a word.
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
      /* The actual words inside the next step, headwords only: due words
         for Recall, today's allowance for Learn, today's met words for
         Practise. The session panel shows a few of them as chips; no
         definition ever sits beside a recall word. */
      dueList: VS.store.dueWords ? VS.store.dueWords() : [],
      newList: news,
      learnedList: (t.learnedToday || []).map((id) => VS.byId[id]).filter(Boolean),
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
        markup: html`<span class="home-phrase">Done</span> <span class="home-phrase">for today.</span>`,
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
        markup: html`<span class="home-phrase">${due}</span>`,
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
        markup: html`<span class="home-phrase">${waiting}</span>`,
        line: "Meet each one once: meaning, example, sound.",
      };
    }
    return {
      kicker: "Up next",
      markup: html`<span class="home-phrase">Today's words</span> <span class="home-phrase">are ready</span> <span class="home-phrase">to practise.</span>`,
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
    return html`
      <span class="home-cta-row">
        <a class="home-cta" href="${act.href}">${VS.t(act.label)}${icon("arrow-right", "icon-sm")}</a>
        <span class="home-cta-note">${VS.t(act.sub)}</span>
      </span>`;
  }

  /* ── The words waiting in the next step ───────────────────────── */
  /* Headwords only, never definitions: a recall word shown with its
     meaning would give the answer away before the learner steps in. */
  function waitingWords(p) {
    const n = p.next;
    if (!n) return { words: [], total: 0, label: "" };
    if (n.key === "recall") return { words: p.dueList, total: p.dueList.length, label: "due today" };
    if (n.key === "learn") return { words: p.newList.slice(0, n.count), total: n.count, label: "New words" };
    return { words: p.learnedList, total: p.learnedList.length, label: "Today's words" };
  }

  function waitingMarkup(p) {
    const w = waitingWords(p);
    if (!w.words.length) return "";
    const shown = w.words.slice(0, 5);
    const extra = w.total - shown.length;
    const pad = (n) => String(n).padStart(2, "0");
    return html`
      <div class="home-waiting">
        <p class="home-today-title">${VS.t(w.label)}</p>
        <ul class="home-waiting-words" lang="en" dir="ltr">
          ${shown.map((word, i) => html`<li><span class="home-waiting-idx" aria-hidden="true">${pad(i + 1)}</span><span class="home-waiting-word">${VS.cap(word.word)}</span></li>`)}
          ${extra > 0 ? html`<li class="is-more"><span class="home-waiting-idx" aria-hidden="true">${pad(shown.length + 1)}</span><span class="home-waiting-word">+${extra}</span></li>` : ""}
        </ul>
        ${extra > 0 ? html`<span class="sr-only">${VS.msg("+{count} more", { count: extra })}</span>` : ""}
      </div>`;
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
      <aside class="home-today" aria-label="${VS.t("Today's plan")}">
        <p class="home-today-title">${VS.t("Today's plan")}</p>
        <ol class="home-steps">
          ${rows.map((r, i) => html`
            <li class="home-step ${r.state ? "is-" + r.state : ""}" style="--i:${i}" ${r.state === "now" ? VS.raw('aria-current="step"') : ""}>
              <span class="home-step-node" aria-hidden="true">${r.state === "done" ? icon("check", "icon-sm") : i + 1}</span>
              <span class="home-step-copy">
                <span class="home-step-head">
                  <span class="home-step-name">${VS.t(r.name)}${r.state === "now" ? html` <span class="home-step-now">— ${VS.t("Now")}</span>` : ""}</span>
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
          <span class="home-goal-value">${reached
            ? VS.t("Goal met. Well done.")
            : VS.raw("<span dir=\"ltr\"><b>" + shown + "</b> / " + target + "</span> · " + VS.msg("{left} to go.", { left: Math.max(0, target - done) }))}</span>
        </p>
        <span class="home-goal-bar" role="progressbar"
              aria-label="${VS.msg("Daily goal: {done} of {target} answers and new words met today", { done: shown, target })}"
              aria-valuemin="0" aria-valuemax="${target}" aria-valuenow="${shown}"><i style="--w:${pct / 100}"></i></span>
        ${reached ? "" : html`<p class="home-goal-unit">${VS.t("Answers and new words both count.")}</p>`}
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

  /* ── Quick actions ────────────────────────────────────────────── */
  /* Only doors that lead somewhere today and are not already said by
     the session panel or the navigation margin: Quick 5, Mix-ups and
     Pocket, each only while it holds words. Add words lives in Your
     words below (and as the session action itself on an empty library);
     Notes, To-do and Learn are one tap away in the rail/dock. */
  function quickActions(p, act) {
    const doors = [];
    const quickN = VS.store.quickWords(10).length;
    if (quickN) doors.push({ href: "#/quick", key: "quick", ico: "bolt", name: "Quick 5", note: VS.msg("{words} to keep warm", { words: VS.uiCount(quickN, "word") }) });
    const trickyN = VS.store.trickyWords().length;
    if (trickyN) doors.push({ href: "#/tricky/quiz", key: "tricky", ico: "swap", name: "Mix-ups", note: VS.msg("{words} to fix", { words: VS.uiCount(trickyN, "word") }) });
    const pocketN = VS.store.wallet ? VS.store.wallet().length : 0;
    if (pocketN) doors.push({ href: "#/pocket", key: "pocket", ico: "pocket", name: "Pocket", note: VS.msg("{count} waiting in your pocket", { count: VS.uiCount(pocketN, "word") }) });
    const shown = doors.filter((d) => d.href !== act.href);
    if (!shown.length) return "";
    return html`
      <section class="home-quick" aria-labelledby="homeQuickTitle">
        ${secLabel("homeQuickTitle", "Quick actions")}
        <div class="home-tools-grid">
          ${shown.map((d, i) => html`
            <a class="home-tool" href="${d.href}" data-shortcut="${d.key}" style="--i:${i}">
              <span class="home-tool-ico" aria-hidden="true">${icon(d.ico, "icon-sm")}</span>
              <span class="home-tool-copy">
                <span class="home-tool-name">${VS.t(d.name)}</span>
                <span class="home-tool-note">${VS.t(d.note)}</span>
              </span>
              <span class="home-tool-go" aria-hidden="true">${icon("arrow-right", "icon-sm")}</span>
            </a>`)}
        </div>
      </section>`;
  }

  /* Section labels are <p> label roles, not headings: the session
     headline is the page's one h1 and these read as folio labels. */
  function secLabel(id, title, href, label) {
    return html`
      <header class="home-sec-head">
        <p class="home-sec-title" id="${id}">${VS.t(title)}</p>
        ${href ? html`<a class="home-card-link" href="${href}">${VS.t(label)}${icon("arrow-right", "icon-sm")}</a>` : ""}
      </header>`;
  }

  /* ── Your progress: streak, the week ruler and mastery ────────── */
  /* One companion sheet beside (or under) the session panel. A day with
     no answers yet is a hollow ruled slot, never an invisible bar, so a
     zero week reads as a week waiting to be filled. */
  function progressPanel(streak, streakFresh) {
    const week = VS.week.summary();
    const s = VS.store.statsFor(VS.allWords());
    const pm = s.total ? Math.round((s.mastered / s.total) * 100) : 0;
    const pl = s.total ? Math.round((s.learning / s.total) * 100) : 0;
    const max = Math.max(20, ...week.days.map((d) => (d.row ? d.row.answered : 0)));
    return html`
      <section class="home-progress" aria-labelledby="homeProgressTitle">
        ${secLabel("homeProgressTitle", "Your progress", "#/progress", "Full progress")}
        <div class="home-progress-card">
          <div class="home-streak-row ${streakFresh ? "is-fresh" : ""}">
            <span class="home-streak-ico" aria-hidden="true">${icon("flame")}</span>
            <span class="home-streak-copy" role="img" aria-label="${VS.msg("Streak: {count}", { count: VS.uiCount(streak, "day") })}"><b>${streak}</b><span>${VS.isAr() ? (streak === 2 ? VS.t("count:day:two") : streak >= 3 && streak <= 10 ? VS.t("count:day:few") : VS.t("count:day")) : (streak === 1 ? "day" : "days")}<br>${VS.t("streak")}</span></span>
            ${streak === 0 ? html`<span class="home-streak-hint">${VS.t("Study today to start a streak.")}</span>` : ""}
          </div>
          <div class="home-week-figure">
            <p class="home-week-number"><b>${week.answers}</b><span>${VS.t(week.answers === 1 ? "Answer" : "Answers")}</span></p>
            <p class="home-week-meta">${week.answers
              ? VS.msg("{count} studied this week", { count: VS.uiCount(week.studied, "day") })
              : VS.t("Study today and the week starts to fill.")}</p>
          </div>
          <ol class="home-week-days" aria-label="${VS.t("Answers each day this week")}">
            ${week.days.map((d, di) => {
              const n = d.row ? d.row.answered : 0;
              const dayDate = new Date(d.date + "T12:00:00");
              const short = VS.isAr() ? VS.fmtWeekday(dayDate, "narrow")
                : VS.fmtWeekday(dayDate, "short").slice(0, 2);
              const long = VS.fmtWeekday(dayDate, "long");
              const h = n ? Math.max(14, Math.round((n / max) * 100)) : 0;
              return html`
                <li class="${d.today ? "is-today" : ""} ${d.future ? "is-future" : ""} ${n ? "" : "is-zero"}">
                  <span class="home-week-plot" aria-hidden="true"><i style="--h:${h / 100};--i:${di}"></i></span>
                  <small aria-hidden="true">${short}</small>
                  <span class="sr-only">${long}: ${VS.uiCount(n, "answer")}${d.today ? ", " + VS.t("today") : ""}</span>
                </li>`;
            })}
          </ol>
          <div class="home-mastery">
            <p class="home-mastery-head"><span>${VS.t("Mastery")}</span><b>${VS.msg("{current} of {total}", { current: s.mastered, total: s.total })}</b></p>
            <span class="home-mastery-track" role="progressbar"
                  aria-label="${VS.msg("Mastery: {current} of {total} words mastered", { current: s.mastered, total: s.total })}"
                  aria-valuemin="0" aria-valuemax="${Math.max(1, s.total)}" aria-valuenow="${s.mastered}">
              <i class="is-mastered" style="--w:${pm}%"></i>
              <i class="is-learning" style="--w:${pl}%"></i>
            </span>
            ${s.mastered === 0 && s.total > 0 ? html`<p class="home-mastery-zero">${VS.t("No words mastered yet — keep going.")}</p>` : ""}
            <p class="home-mastery-counts">
              <span><i class="is-mastered" aria-hidden="true"></i>${s.mastered} ${VS.t("mastered")}</span>
              <span><i class="is-learning" aria-hidden="true"></i>${s.learning} ${VS.t("learning")}</span>
              <span><i class="is-new" aria-hidden="true"></i>${s.new} ${VS.t("new")}</span>
            </p>
          </div>
        </div>
      </section>`;
  }

  /* ── Your words: the three newest words ───────────────────────── */
  /* Ruled rows: the word, up to two lines of its English sense (never
     truncated to one line), and its status and date in words. Add words
     is a quiet tonal door under them — shown only when the session's own
     primary action is not already Add. */
  function recent(act) {
    const all = VS.allWords();
    if (!all.length) return "";
    const newest = all.slice()
      .sort((a, b) => (a.added < b.added ? -1 : a.added > b.added ? 1 : 0))
      .slice(-3).reverse();
    return html`
      <section class="home-recent-sec" aria-labelledby="homeWordsTitle">
        ${secLabel("homeWordsTitle", "Your words", "#/library", "Open library")}
        <div class="home-words">
          ${newest.map((w, wi) => {
            const s = VS.store.status(w.id);
            const label = s === "mastered" ? "Mastered" : s === "learning" ? "Learning" : "New";
            const sense = VS.ui.shortDef(w.definition || "") || VS.ui.senseOf(w);
            return html`
              <div class="home-recent-row" data-status="${s}">
                <button class="home-recent-open" type="button" data-action="word-open" data-id="${w.id}">
                  <span class="home-recent-word" lang="en" dir="ltr">${VS.cap(w.word)}</span>
                  ${sense ? html`<span class="home-recent-sense" lang="en" dir="ltr">${sense}</span>` : ""}
                </button>
                <span class="home-recent-meta" data-s="${s}">
                  <i aria-hidden="true"></i>${VS.t(label)}${w.added ? html` · ${VS.ui.dateText(w.added)}` : ""}
                </span>
              </div>`;
          })}
        </div>
        ${!act || act.href !== "#/add" ? html`
          <a class="home-add-btn" href="#/add">${icon("plus", "icon-sm")}${VS.t("Add words")}</a>` : ""}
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
          <p class="home-strip-kicker">Path</p>
          <h2 id="homeRoadmapTitle">${VS.t(rm.title)}</h2>
          <p class="home-strip-meta">${finish
            ? VS.msg("Day {current} of {total} · {count} streak · finish around {finish}", { current: s.dayNumber, total: s.totalDays, count: VS.uiCount(s.streak, "day"), finish })
            : VS.msg("Day {current} of {total} · {count} streak", { current: s.dayNumber, total: s.totalDays, count: VS.uiCount(s.streak, "day") })}</p>
          <div class="home-strip-bar">
            <div class="progress" role="progressbar" aria-label="${VS.msg("Path progress: {now} of {total} days done", { now, total: vmax })}"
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

  /* ── Word of the day door: the word lives on its own page now ──── */
  /* Moved off Home 2026-12-29 (founder ruling: a page, not a box on
     Home). Home keeps one ruled door row; the fetch, cache and add/keep
     actions live in views/word-of-the-day.js. The door reads the day
     cache only — it never fetches, so Home stays instant. */
  function wotdDoor() {
    if (!VS.wotd || !VS.wotd.enabled()) return "";
    const card = VS.wotd.cachedToday();
    return html`
      <section class="home-wotd" aria-label="${VS.t("Word of the day")}">
        <a class="home-wotd-door" href="#/word-of-the-day">
          <span class="home-wotd-door-label">${VS.t("Word of the day")}</span>
          ${card ? html`
            <span class="home-wotd-door-word" lang="en" dir="ltr">${VS.cap(card.word)}</span>
            <span class="home-wotd-rule" aria-hidden="true"></span>
            <span class="home-wotd-door-def" lang="en" dir="ltr">${card.definition}</span>` : html`
            <span class="home-wotd-door-word is-empty">${VS.t("Open today's word")}</span>
            <span class="home-wotd-door-def is-empty">${VS.t("One word a day")}</span>`}
          <span class="home-wotd-go">${VS.t("Open")}${icon("arrow-right", "icon-sm")}</span>
        </a>
      </section>`;
  }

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
      const wotdHtml = wotdDoor();
      const stripsHtml = (todoHtml || roadmapHtml || backupHtml) ? html`
        <div class="home-strips">${todoHtml}${roadmapHtml}${backupHtml}</div>` : "";
      const waiting = waitingWords(p);
      const stepName = p.next ? (p.next.key === "recall" ? "Recall" : p.next.key === "learn" ? "Learn" : "Practise") : "";
      const catLabel = p.next ? VS.t(stepName) + " · " + VS.t(waiting.label) : VS.t(c.kicker);
      const catEntry = waiting.total ? VS.msg("Entry {count}", { count: String(waiting.total).padStart(2, "0") }) : "";
      return html`
        <div class="page home-page view-enter">
          <header class="home-head">
            <a class="brand home-brand" href="${VS.homeHref}" aria-label="VOLISH — home">${VS.brandMark}<span class="brand-text"><span class="brand-name">VOLISH</span></span></a>
            <div class="home-head-row">
              <p class="home-hello">${VS.t(greeting())}.</p>
              <div class="home-folio">
                <p class="home-date"><time datetime="${VS.todayKey()}">${dateText()}</time></p>
                ${streak ? html`<p class="home-folio-streak">${icon("flame", "icon-sm")} ${VS.msg("Streak: {count}", { count: VS.uiCount(streak, "day") })}</p>` : ""}
              </div>
            </div>
          </header>

          <div class="home-session">
            <section class="home-cat" aria-labelledby="home-title">
              <div class="home-cat-inner">
                <div class="home-cat-head">
                  <span class="home-cat-label">${catLabel}</span>
                  ${catEntry ? html`<span class="home-cat-no">${catEntry}</span>` : ""}
                </div>
                <h1 id="home-title" tabindex="-1">${c.markup}</h1>
                <p class="home-stage-line">${VS.t(c.line)}</p>
                ${waitingMarkup(p)}
                ${actionTile(act)}
                ${cheer ? html`
                  <p class="home-cheer" role="status">${icon("flame", "icon-sm")}<span>${cheer}</span></p>` : ""}
              </div>
            </section>
            ${todayPlan(p, g.markup)}
          </div>

          ${hasWords ? progressPanel(streak, streakFresh) : ""}
          ${wotdHtml}
          ${hasWords ? recent(act) : ""}
          ${quickActions(p, act)}
          ${stripsHtml}
        </div>`;
    },


    leave() {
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
