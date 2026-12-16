/* views/paths.js — Paths (#/paths) and one roadmap (#/paths/<id>).
   ------------------------------------------------------------------
   Browse is read-only on purpose: it only helps the learner choose.
   Starting, switching and resuming all happen on the detail page,
   where the plan (daily minutes, weeks, phases) is already on screen
   when the learner commits. Browse's one stage is the active roadmap
   to continue (straight to Today) or, with none active, the roadmap
   for the level in Settings (VS.myLevel), the learner's own answer to
   "where do I start?"; there is no level picker here — changing level
   belongs to Settings, and a picker here would silently fight it.

   Persistence: progress is the store's pathProgress singleton. The
   store layer owns persistence (core/store.js + core/db.js), so this
   file reads VS.store._state().pathProgress and writes it back with
   VS.store._save() — the same internal surface core/celebrate.js
   uses, guarded the same way. core/paths.js owns all the math and
   stays pure; these views only draw and route.
   ------------------------------------------------------------------ */
(function () {
  "use strict";
  const { html, icon } = VS;
  VS.views = VS.views || {};

  const FILTERS = [
    ["all", "All"],
    ["a1-a2", "A1 → A2"],
    ["a2-b1", "A2 → B1"],
    ["b1-b2", "B1 → B2"],
    ["b2-c1", "B2 → C1"],
    ["c1-c2", "C1 → C2"],
    ["exams", "Exams"],
    ["work", "Work"],
  ];

  let filter = "all";
  let currentId = "";
  let minutes = 45;

  function readProgress() {
    try {
      const st = VS.store && typeof VS.store._state === "function" ? VS.store._state() : null;
      return st ? st.pathProgress || null : null;
    } catch (e) { return null; }
  }

  function saveProgress(next) {
    try {
      VS.store._state().pathProgress = next;
      VS.store._save();
      return true;
    } catch (e) { return false; }
  }

  function clonePlain(obj) {
    try { return JSON.parse(JSON.stringify(obj)); } catch (e) { return null; }
  }

  /* Archived roadmaps form a chain under the active progress
     (active.previous.previous …): switching archives the old active
     whole, so older roadmaps sit deeper in the chain. Walk it for a
     node — checking only .previous misses everything below the top. */
  function findInChain(active, id) {
    let node = active && active.previous;
    while (node) {
      if (node.roadmapId === id) return node;
      node = node.previous;
    }
    return null;
  }

  function validMinutes(v) {
    const n = Number(v);
    return VS.paths.DAILY_MINUTES.includes(n) ? n : 45;
  }

  const lvlClass = (rm) => {
    if (!rm || rm.kind !== "level") return "";
    const first = String(rm.fromLevel || "").charAt(0).toUpperCase();
    return first === "A" ? "lvl-a" : first === "B" ? "lvl-b" : first === "C" ? "lvl-c" : "";
  };

  const matchesFilter = (rm, f) => {
    if (!rm) return false;
    if (f === "all") return true;
    if (f === "exams") return rm.kind === "exam";
    if (f === "work") return rm.kind === "work";
    return rm.id === f;
  };

  const skillLabel = (id) => {
    const s = VS.paths.SKILLS.find((x) => x.id === id);
    return s ? s.label : id;
  };

  const weeksAt = (rm, mins) => VS.paths.durationWeeks(rm.estimatedHours, mins);

  /* Display name for a roadmap: the level title translates through the
     catalogue (data values keyed by their exact English source); codes,
     badges and exam/work titles stay as stored apart from the catalogue. */
  const roadmapName = (rm) => (rm.kind === "level"
    ? VS.msg("{title} roadmap", { title: VS.t(rm.title) })
    : VS.t(rm.title));

  /* Badge: the level range/code stays one LTR island (arrow = progression
     in code space); a category tail (Work) translates as display text. */
  const badgeDisplay = (rm) => {
    const parts = String(rm.badge || "").split(" · ");
    const range = parts.shift();
    return html`<span dir="ltr">${range}</span>${parts.length ? " · " + parts.map((c) => VS.t(c)).join(" · ") : ""}`;
  };

  const LEVEL_ORDER = ["A1", "A2", "B1", "B2", "C1", "C2"];
  const levelRank = (code) => LEVEL_ORDER.indexOf(String(code || "").toUpperCase());

  /* The roadmap that starts at the learner's Settings level. C2 has no
     roadmap of its own, so it gets the top route (C1 → C2) to keep it. */
  function recommendedFor(level) {
    if (!level || !VS.paths) return null;
    return VS.paths.forLevel(level) || (level === "C2" ? VS.paths.byId("c1-c2") : null);
  }

  /* "In progress", "Paused" or "" for one roadmap, from the chain. */
  function stateOf(rm, progress) {
    if (!progress) return "";
    if (progress.roadmapId === rm.id) return "active";
    return findInChain(progress, rm.id) ? "paused" : "";
  }

  /* ── Browse (#/paths) ─────────────────────────────────────────── */

  /* The pinned stage: the learner's own roadmap to continue when one
     is active (its one primary goes straight to Today), otherwise the
     roadmap for their Settings level. Never both — one stage, one spend. */
  function continueStage(rm, progress) {
    const today = VS.paths.todayKey();
    const s = VS.paths.summary(progress, today);
    const phase = rm.phases[Math.min(Math.max(s.phaseIndex, 0), rm.phases.length - 1)] || {};
    const finish = s.finishKey ? VS.paths.formatKey(s.finishKey) : "";
    return html`
      <section class="paths-featured" aria-labelledby="pathsFeaturedTitle">
        <p class="paths-featured-top"><span class="badge paths-featured-badge">${VS.msg("Your roadmap · day {day} of {total}", { day: s.dayNumber, total: s.totalDays })}</span></p>
        <h2 class="paths-featured-title" id="pathsFeaturedTitle"><span class="badge ${lvlClass(rm)}">${badgeDisplay(rm)}</span><span>${roadmapName(rm)}</span></h2>
        <p class="paths-featured-line">${VS.msg("Phase {n} of 4: {phase}", { n: Math.min(s.phaseIndex, 3) + 1, phase: VS.t(phase.name) })}${s.streak ? " · " + VS.msg("{words} streak", { words: VS.uiCount(s.streak, "day") }) : ""}${finish ? " · " + VS.msg("finish around {date}", { date: finish }) : ""}</p>
        <div class="paths-featured-actions">
          <a class="btn paths-featured-btn" href="#/today">Go to today</a>
          <a class="paths-featured-link" href="#/paths/${rm.id}">See your plan</a>
        </div>
      </section>`;
  }

  function featuredCard(rm, level) {
    return html`
      <section class="paths-featured" aria-labelledby="pathsFeaturedTitle">
        <p class="paths-featured-top"><span class="badge paths-featured-badge">${VS.msg("Recommended · your level is {level}", { level })}</span></p>
        <h2 class="paths-featured-title" id="pathsFeaturedTitle"><span class="badge ${lvlClass(rm)}">${badgeDisplay(rm)}</span><span>${roadmapName(rm)}</span></h2>
        <p class="paths-featured-promise">${VS.t(rm.promise)}</p>
        <p class="paths-featured-line">${VS.msg("About {weeks} at 45 min a day · all six skills · free", { weeks: VS.uiCount(weeksAt(rm, 45), "week") })}</p>
        <div class="paths-featured-actions">
          <a class="btn paths-featured-btn" href="#/paths/${rm.id}">See the plan</a>
        </div>
      </section>`;
  }

  /* How Paths work, in three steps, so choosing is not a guess. */
  function howItWorks(level) {
    const steps = [
      ["Choose a roadmap", level
        ? VS.msg("Level roadmaps start at your level in Settings ({level}). Exams and Work are for a goal.", { level })
        : VS.t("Level roadmaps start at a CEFR level. Exams and Work are for a goal.")],
      ["Set your daily time", VS.t("30, 45 or 60 minutes a day. The plan shows your weeks and finish date.")],
      ["Follow Today", VS.t("Four short tasks a day, each with a free resource, and a check-in on Sunday.")],
    ];
    return html`
      <section class="card paths-how" aria-labelledby="pathsHowTitle">
        <h2 class="paths-section-title" id="pathsHowTitle">How Paths work</h2>
        <ol class="paths-how-list">
          ${steps.map(([title, text], i) => html`
            <li class="paths-how-step">
              <span class="paths-phase-node" aria-hidden="true">${i + 1}</span>
              <div class="paths-how-copy">
                <p class="paths-how-name">${VS.t(title)}</p>
                <p class="paths-muted paths-how-text">${text}</p>
              </div>
            </li>`)}
        </ol>
      </section>`;
  }

  function roadmapCard(rm, progress, recommendedId) {
    const state = stateOf(rm, progress);
    const tag = state === "active" ? "In progress"
      : state === "paused" ? "Paused"
      : rm.id === recommendedId ? "Your level" : "";
    const startLine = VS.msg(rm.kind === "level" ? "Start at {level}" : "Best from {level}", { level: rm.fromLevel });
    return html`
      <article class="paths-card card">
        <p class="paths-card-badge">
          <span class="badge ${lvlClass(rm)}">${badgeDisplay(rm)}</span>
          ${tag ? html`<span class="paths-tag">${VS.t(tag)}</span>` : ""}
        </p>
        <h3 class="paths-card-title">${VS.t(rm.title)}</h3>
        <p class="paths-card-promise">${VS.t(rm.promise)}</p>
        <p class="paths-muted paths-card-line">${VS.msg("{start} · about {weeks} at 45 min a day", { start: startLine, weeks: VS.uiCount(weeksAt(rm, 45), "week") })}</p>
        <footer class="paths-card-foot">
          <span class="paths-tag">Free</span>
          <a class="paths-card-link" href="#/paths/${rm.id}" aria-label="${VS.msg("See the plan: {title}, {badge}", { title: VS.t(rm.title), badge: rm.badge })}"><span>See the plan</span>${icon("chevron-right", "icon-sm")}</a>
        </footer>
      </article>`;
  }

  function cardGroup(id, title, list, progress, recommendedId) {
    if (!list.length) return "";
    return html`
      <section class="paths-group" aria-labelledby="${id}">
        <h2 class="paths-section-title paths-group-title" id="${id}">${VS.t(title)}</h2>
        <div class="paths-grid">${list.map((rm) => roadmapCard(rm, progress, recommendedId))}</div>
      </section>`;
  }

  VS.views.paths = {
    title: () => "Paths",

    start() {
      filter = "all";
    },

    render() {
      const level = typeof VS.myLevel === "function" ? VS.myLevel() : "";
      const progress = readProgress();
      const activeRm = progress ? VS.paths.byId(progress.roadmapId) : null;
      const recommended = recommendedFor(level);
      /* The stage: continue the active roadmap, else the recommended one
         (only while the filter admits it). The stage roadmap is left out
         of the grid so no roadmap appears twice. */
      const stageRm = activeRm || (recommended && matchesFilter(recommended, filter) ? recommended : null);
      const rest = VS.paths.ROADMAPS.filter((rm) => matchesFilter(rm, filter) &&
        !(stageRm && rm.id === stageRm.id));
      const levels = rest.filter((rm) => rm.kind === "level");
      const goals = rest.filter((rm) => rm.kind !== "level");
      const recommendedId = recommended ? recommended.id : "";
      const nothing = !rest.length && !stageRm;
      const levelsTitle = stageRm && stageRm.kind === "level" ? "Other level roadmaps" : "Level roadmaps";
      const goalsTitle = stageRm && stageRm.kind !== "level" ? "Other roadmaps for a goal" : "Roadmaps for a goal";
      return html`
        <div class="page view-enter">
          <header class="page-head">
            <div class="page-head-copy">
              <h1>Paths</h1>
            </div>
          </header>
          ${activeRm ? continueStage(activeRm, progress) : stageRm ? featuredCard(stageRm, level) : ""}
          ${activeRm ? "" : howItWorks(level)}
          <div class="chip-row paths-filters" role="group" aria-label="Filter roadmaps">
            ${FILTERS.map(([value, label]) => html`
              <button class="chip" type="button" data-action="paths-filter" data-filter="${value}" aria-pressed="${filter === value}">${VS.t(label)}</button>`)}
          </div>
          ${nothing ? html`
            <div class="empty system-state paths-empty">
              <h2>No roadmaps here</h2>
              <p>Nothing matches this filter yet.</p>
              <div class="empty-actions">
                <button class="btn" type="button" data-action="paths-filter" data-filter="all">Show all roadmaps</button>
              </div>
            </div>` : html`
            ${cardGroup("pathsLevelsTitle", levelsTitle, levels, progress, recommendedId)}
            ${cardGroup("pathsGoalsTitle", goalsTitle, goals, progress, recommendedId)}`}
          ${activeRm ? howItWorks(level) : ""}
        </div>`;
    },

    actions: {
      "paths-filter"(el) {
        filter = el.dataset.filter || "all";
        VS.app.render();
      },
    },
  };

  /* ── Detail (#/paths/<id>) ────────────────────────────────────── */

  function planCard(rm, progress) {
    const today = VS.paths.todayKey();
    const activeThis = !!(progress && progress.roadmapId === rm.id);
    // An active roadmap projects from its real start, so the plan numbers
    // and the summary line below can never show two different finishes;
    // a roadmap not yet started projects from today.
    const anchor = activeThis && progress.startedAt ? progress.startedAt : today;
    const finishKey = VS.paths.projectedFinishKey(anchor, rm.estimatedHours, minutes);
    const finishLong = VS.paths.formatKey(finishKey);
    const weeks = weeksAt(rm, minutes);
    const sessions = VS.paths.studyDays(rm.estimatedHours, minutes);
    const previousThis = !!(progress && !activeThis && findInChain(progress, rm.id));

    let action = "";
    let mutedLine = "";
    if (activeThis) {
      const s = VS.paths.summary(progress, today);
      const finishText = s.finishKey ? VS.paths.formatKey(s.finishKey) : "";
      mutedLine = VS.msg("Day {day} of {total}", { day: s.dayNumber, total: s.totalDays }) +
        (s.streak ? " · " + VS.msg("{words} streak", { words: VS.uiCount(s.streak, "day") }) : "") +
        (finishText ? " · " + VS.msg("finish around {date}", { date: finishText }) : "") + ".";
      action = html`<a class="btn btn-primary paths-plan-btn" href="#/today">Go to today's roadmap</a>`;
    } else if (previousThis) {
      action = html`<button class="btn btn-primary paths-plan-btn" type="button" data-action="path-start">Resume this roadmap</button>`;
    } else {
      action = html`<button class="btn btn-primary paths-plan-btn" type="button" data-action="path-start">Start this roadmap</button>`;
    }

    const liveText = finishLong
      ? VS.msg("{weeks} at {mins} a day, finishing around {date}.", {
          weeks: VS.uiCount(weeks, "week"), mins: VS.uiCount(minutes, "minute"), date: finishLong })
      : VS.msg("{weeks} at {mins} a day.", {
          weeks: VS.uiCount(weeks, "week"), mins: VS.uiCount(minutes, "minute") });

    return html`
      <aside class="card paths-plan" aria-labelledby="pathPlanTitle">
        <h2 class="paths-plan-title" id="pathPlanTitle">Your plan</h2>
        <p class="paths-plan-label" id="pathMinutesLabel">Daily time</p>
        <div class="chip-row paths-minutes" role="group" aria-labelledby="pathMinutesLabel">
          ${VS.paths.DAILY_MINUTES.map((m) => html`
            <button class="chip" type="button" data-action="path-minutes" data-value="${m}" aria-pressed="${minutes === m}">${VS.msg("{n} min", { n: m })}</button>`)}
        </div>
        <p class="paths-plan-weeks"><b>${weeks}</b><span>weeks</span></p>
        <p class="paths-plan-finish">${VS.uiCount(sessions, "session")}${finishLong ? " · " + VS.msg("finish around {date}", { date: finishLong }) : ""}</p>
        <p class="paths-muted paths-plan-note">Hours are estimates. Your pace may differ.</p>
        ${action}
        <p class="paths-muted paths-plan-muted">${mutedLine || VS.t(previousThis
          ? "Your days on it are kept. Resume and Today picks up where you left off."
          : "You start today. Each day opens in Today with four short tasks.")}</p>
        <p class="paths-muted paths-plan-muted">Pause or switch anytime. Your progress stays on this device.</p>
        <span class="sr-only" role="status" aria-live="polite">${liveText}</span>
      </aside>`;
  }

  function phasesCard(rm, progress) {
    /* Non-overlapping week ranges over the plan's total weeks: quarter
       boundaries rounded once, each range starting the week after the
       previous one ends (the old pct math shared the boundary week). */
    const weeks = weeksAt(rm, minutes);
    const b1 = Math.max(1, Math.round(weeks * 0.25));
    const b2 = Math.max(b1 + 1, Math.round(weeks * 0.5));
    const b3 = Math.max(b2 + 1, Math.round(weeks * 0.75));
    const ranges = [[1, b1], [b1 + 1, b2], [b2 + 1, b3], [b3 + 1, weeks]];
    const activeThis = !!(progress && progress.roadmapId === rm.id);
    const currentPhase = activeThis ? VS.paths.phaseIndexFor(rm, progress) : -1;
    return html`
      <section class="card paths-section" aria-labelledby="pathPhasesTitle">
        <h2 class="paths-section-title" id="pathPhasesTitle">Four phases</h2>
        <ol class="paths-phases">
          ${rm.phases.map((phase, i) => {
            const range = ranges[i] || [i + 1, i + 1];
            const a = range[0];
            const b = Math.max(a, range[1]);
            const done = activeThis && i < currentPhase;
            const current = activeThis && i === currentPhase;
            const stateCls = done ? "is-done" : current ? "is-current" : "";
            return html`
              <li class="paths-phase">
                <span class="paths-phase-node ${stateCls}" aria-hidden="true">${done ? icon("check", "icon-sm") : i + 1}</span>
                <div class="paths-phase-copy">
                  <p class="paths-phase-name">${VS.t(phase.name)}</p>
                  <p class="paths-muted paths-phase-meta">${VS.raw(VS.msg("Weeks {range} · more {skill}", { range: '<span dir="ltr">' + a + "–" + b + "</span>", skill: VS.isAr() ? VS.t(skillLabel(phase.leadSkill)) : String(skillLabel(phase.leadSkill)).toLowerCase() }))}${current ? " · " + VS.t("you are here") : done ? " · " + VS.t("done") : ""}</p>
                  <p class="paths-muted paths-phase-focus">${VS.t(phase.focus)}</p>
                </div>
              </li>`;
          })}
        </ol>
      </section>`;
  }

  /* Does this roadmap fit the learner's Settings level? A quiet note
     with a link to the one that does, never a block: the learner may
     choose a different roadmap on purpose. */
  function fitNote(rm, level) {
    const lr = levelRank(level);
    const fr = levelRank(rm.fromLevel);
    if (lr < 0 || fr < 0) return "";
    if (rm.kind === "level") {
      const better = recommendedFor(level);
      if (!better || better.id === rm.id) return html`
        <p class="paths-fit">${icon("check", "icon-sm")}<span>${VS.msg("Made for your level ({level}).", { level })}</span></p>`;
      return html`
        <p class="paths-fit">${icon("info", "icon-sm")}<span>${VS.msg("Your level in Settings is {level}; this roadmap starts at {from}.", { level, from: rm.fromLevel })}
          <a class="paths-fit-link" href="#/paths/${better.id}">${VS.msg("See the {badge} roadmap", { badge: better.badge })}</a></span></p>`;
    }
    if (lr < fr) {
      const first = recommendedFor(level);
      return html`
        <p class="paths-fit">${icon("info", "icon-sm")}<span>${VS.msg("Best from {from}; your level in Settings is {level}.", { from: rm.fromLevel, level })}${first ? html`
          <a class="paths-fit-link" href="#/paths/${first.id}">${VS.msg("Start with the {badge} roadmap", { badge: first.badge })}</a>` : ""}</span></p>`;
    }
    return html`
      <p class="paths-fit">${icon("check", "icon-sm")}<span>${VS.msg("Fits your level ({level}).", { level })}</span></p>`;
  }

  function followSteps() {
    const steps = [
      ["Open Today each day", VS.msg("Four short tasks, about {mins} in all: vocabulary review in VOLISH plus three skills, each with a free resource.", { mins: VS.uiCount(minutes, "minute") })],
      ["Mark each task done", VS.t("Open the resource, do the task, come back and tap Mark done. Finish today banks the day and your streak.")],
      ["Close the week on Sunday", VS.t("Sunday has no tasks, only a short check-in. You can also take one rest day a week.")],
      ["Move through the phases", VS.t("Each phase is about a quarter of your study days. The next one starts as you bank days.")],
    ];
    return html`
      <section class="card paths-section" aria-labelledby="pathFollowTitle">
        <h2 class="paths-section-title" id="pathFollowTitle">How you follow it</h2>
        <ol class="paths-how-list paths-how-list-stack">
          ${steps.map(([title, text], i) => html`
            <li class="paths-how-step">
              <span class="paths-phase-node" aria-hidden="true">${i + 1}</span>
              <div class="paths-how-copy">
                <p class="paths-how-name">${VS.t(title)}</p>
                <p class="paths-muted paths-how-text">${text}</p>
              </div>
            </li>`)}
        </ol>
      </section>`;
  }

  function resourcesCard(rm) {
    return html`
      <section class="card paths-section" aria-labelledby="pathResourcesTitle">
        <h2 class="paths-section-title" id="pathResourcesTitle">Free resources</h2>
        <p class="paths-muted paths-section-lead">Today picks from these. Every one is free to use; some offer an optional account. Links open in a new tab.</p>
        <div class="paths-resource-groups">
          ${VS.paths.SKILLS.map((s) => {
            const list = (rm.resources && rm.resources[s.id]) || [];
            if (!list.length) return "";
            return html`
              <div class="paths-resource-group">
                <h3 class="paths-resource-title">${VS.t(s.label)}</h3>
                <ul class="paths-resource-list">
                  ${list.map((r) => html`
                    <li class="paths-resource-item">
                      ${r.url
                        ? html`<a class="paths-resource-link" href="${r.url}" target="_blank" rel="noopener"><span>${r.name}</span>${icon("external", "icon-sm")}<span class="sr-only">(opens in a new tab)</span></a>`
                        : html`<span class="paths-resource-name">${r.name}</span>`}
                      <span class="paths-muted paths-resource-note">${VS.t(r.note)}${r.url ? html` · <span dir="ltr">${VS.paths.hostOf(r.url)}</span>` : ""}</span>
                    </li>`)}
                </ul>
              </div>`;
          })}
        </div>
      </section>`;
  }

  function detailBody(rm, progress) {
    return html`
      <section class="card paths-section" aria-labelledby="pathOutcomesTitle">
        <h2 class="paths-section-title" id="pathOutcomesTitle">By the end you can</h2>
        <ul class="paths-outcomes">
          ${rm.outcomes.map((o) => html`<li>${VS.t(o)}</li>`)}
        </ul>
      </section>
      ${followSteps()}
      ${phasesCard(rm, progress)}
      <section class="card paths-section" aria-labelledby="pathSkillsTitle">
        <h2 class="paths-section-title" id="pathSkillsTitle">Where your time goes</h2>
        <ul class="paths-skills">
          ${VS.paths.SKILLS.map((s) => {
            const pct = Number(rm.skillSplit && rm.skillSplit[s.id]) || 0;
            return html`
              <li class="paths-skill">
                <span class="paths-skill-label">${VS.t(s.label)}</span>
                <span class="paths-skill-track" aria-hidden="true"><i style="--value:${pct / 100}"></i></span>
                <span class="paths-skill-pct">${pct}%</span>
              </li>`;
          })}
        </ul>
        <p class="paths-muted paths-section-note">Estimated split of your study time.</p>
      </section>
      ${resourcesCard(rm)}`;
  }

  VS.views.path = {
    /* The composed badge title is catalogue content, not chrome copy:
       pageTitle must never run it through the UI catalogue. */
    contentTitle(params) {
      const rm = VS.paths && params ? VS.paths.byId(params.id) : null;
      return rm ? rm.badge + " roadmap" : "";
    },

    title(params) {
      const rm = VS.paths && params ? VS.paths.byId(params.id) : null;
      return rm ? rm.badge + " roadmap" : "Roadmap not found";
    },

    start(params) {
      currentId = (params && params.id) || "";
      const progress = readProgress();
      if (progress && progress.roadmapId === currentId) {
        minutes = Number(progress.dailyMinutes) || 45;
      } else {
        const archived = progress ? findInChain(progress, currentId) : null;
        minutes = archived ? Number(archived.dailyMinutes) || 45 : 45;
      }
    },

    render(params) {
      const rm = VS.paths.byId((params && params.id) || currentId);
      if (!rm) {
        return html`
          <div class="page view-enter">
            <div class="empty system-state">
              <h1>Roadmap not found</h1>
              <p>That roadmap is not in VOLISH. Your words are safe on this device.</p>
              <div class="empty-actions">
                <a class="btn btn-primary" href="#/paths">Browse roadmaps</a>
              </div>
            </div>
          </div>`;
      }
      const progress = readProgress();
      const heading = roadmapName(rm);
      return html`
        <div class="page view-enter">
          <a class="link-btn paths-back" href="#/paths">${icon("arrow-left", "icon-sm")}<span>Paths</span></a>
          <header class="page-head paths-detail-head">
            <div>
              <p class="paths-badge-row"><span class="badge ${lvlClass(rm)}">${badgeDisplay(rm)}</span></p>
              <h1>${heading}</h1>
              ${fitNote(rm, typeof VS.myLevel === "function" ? VS.myLevel() : "")}
            </div>
          </header>
          <div class="paths-detail">
            ${planCard(rm, progress)}
            <div class="paths-detail-main">${detailBody(rm, progress)}</div>
          </div>
        </div>`;
    },

    actions: {
      "path-minutes"(el) {
        minutes = validMinutes(el.dataset.value);
        const progress = readProgress();
        if (progress && progress.roadmapId === currentId) {
          /* This roadmap is active, so the chips are not just a preview:
             persist, and the plan numbers, the summary line and Today's
             generation all read the same daily minutes. */
          const updated = VS.paths.withDailyMinutes(progress, minutes);
          if (updated) saveProgress(updated);
        } else if (progress && findInChain(progress, currentId)) {
          /* Archived roadmap: update that node's minutes inside a clone
             of the chain, so resuming it later keeps the choice. */
          const copy = clonePlain(progress);
          let node = copy && copy.previous;
          while (node) {
            if (node.roadmapId === currentId) { node.dailyMinutes = minutes; break; }
            node = node.previous;
          }
          if (copy) saveProgress(copy);
        }
        VS.app.render();
      },

      async "path-start"() {
        const today = VS.paths.todayKey();
        const current = readProgress();
        if (!current) {
          if (saveProgress(VS.paths.newProgress(currentId, minutes, today))) location.hash = "#/today";
          return;
        }
        if (current.roadmapId === currentId) { location.hash = "#/today"; return; }
        const currentRm = VS.paths.byId(current.roadmapId);
        const currentName = currentRm ? roadmapName(currentRm) : VS.t("your current roadmap");
        const found = findInChain(current, currentId);
        if (found) {
          const yes = await VS.confirm({
            title: "Resume this roadmap?",
            body: VS.msg("Your progress on {name} is kept. You can switch back any time.", { name: currentName }),
            confirmLabel: "Resume this roadmap",
            cancelLabel: "Keep current roadmap",
            tone: "go", icon: "play",
          });
          if (!yes) return;
          /* Splice the found node out of the chain and make it active.
             The old active takes its place, linked past it through the
             nodes that sat between active and found, ending at whatever
             sat below the found node — so no archived roadmap is lost
             and none appears twice. (Linking oldActive straight to
             found.previous would orphan those in-between nodes.) */
          const resumed = clonePlain(found);
          const oldActive = clonePlain(current);
          if (resumed && oldActive) {
            let segHead = null, segTail = null, cursor = current.previous;
            while (cursor && cursor !== found) {
              const seg = clonePlain(cursor);
              if (!seg) break;
              if (!segHead) segHead = seg; else segTail.previous = seg;
              segTail = seg;
              cursor = cursor.previous;
            }
            const deeper = found.previous ? clonePlain(found.previous) : null;
            if (segTail) segTail.previous = deeper;
            oldActive.previous = segHead || deeper;
            resumed.previous = oldActive;   // archived progress rides on this plain field
            if (saveProgress(resumed)) location.hash = "#/today";
          }
          return;
        }
        const yes = await VS.confirm({
          title: "Switch roadmap?",
          body: VS.msg("Your progress on {name} is kept. You can resume it later from its page.", { name: currentName }),
          confirmLabel: "Switch roadmap",
          cancelLabel: "Keep current roadmap",
          tone: "go", icon: "swap",
        });
        if (!yes) return;
        const next = VS.paths.newProgress(currentId, minutes, today);
        next.previous = clonePlain(current) || current;   // archived on switch, chain intact; resumed from its page
        if (saveProgress(next)) location.hash = "#/today";
      },
    },
  };
})();
