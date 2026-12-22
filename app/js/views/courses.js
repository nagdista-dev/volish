/* views/courses.js — Courses: free YouTube playlists, watched in place.
   ------------------------------------------------------------------
   Three screens share this file, on the Paths/VoTube patterns:

     #/courses                             browse every course, with a
                                           continue stage for the one in
                                           progress, skill and language
                                           filters, and search once the
                                           shelf holds more than one
     #/courses/<id>                        one course: its details, your
                                           progress, and every lesson in
                                           playlist order
     #/courses/<id>/watch/<video id>       one lesson behind a play
                                           facade, mark-watched, previous
                                           and next, and the rest of the
                                           course beside it

   Courses are an Explore satellite like Articles and VoTube: no dock
   stop, You owns the current state below the rail. The catalogue is
   app/data/courses.js (VS_COURSES); progress math is core/courses.js
   (VS.courses), persisted as the store's courseProgress map — the
   same _state/_save surface views/paths.js uses for pathProgress.
   Nothing plays and nothing is fetched until the learner presses
   play: the facade is typographic, the embed (VS.votube's nocookie
   builder, the one home for YouTube URLs) loads on that press, and
   "Watch on YouTube" is always beside it. Course and lesson titles
   are the creator's own strings, so every one sits in <bdi dir="auto">
   like a VoTube title. Toggling watched updates the button, the
   progress line and the rail in place — a re-render would restart a
   playing embed.
   ------------------------------------------------------------------ */
(function () {
  "use strict";
  const { html, icon } = VS;

  const C = () => VS.courses;
  let filter = "all";
  let langFilter = "all";
  let query = "";
  let currentCourseId = "";
  let currentVideoId = "";
  let playerState = "idle";      // idle | playing
  let focusPlayerAfter = false;  // the press that swapped the facade for the embed
  let navToken = 0;              // guards mount-time saves after leaving

  /* ── Stored progress ───────────────────────────────────────────── */

  function readProgress() {
    try {
      const st = VS.store && typeof VS.store._state === "function" ? VS.store._state() : null;
      return C().sanitizeProgress(st ? st.courseProgress : null);
    } catch (e) { return {}; }
  }

  function saveProgress(next) {
    try {
      VS.store._state().courseProgress = C().sanitizeProgress(next);
      VS.store._save();
      return true;
    } catch (e) { return false; }
  }

  function entryFor(course, progress) {
    return C().sanitizeProgress(progress)[course.id] || { done: {}, last: "" };
  }

  function todayKey() {
    return VS.paths && typeof VS.paths.todayKey === "function" ? VS.paths.todayKey() : "";
  }

  /* ── Shared fragments ──────────────────────────────────────────── */

  const bdi = (s) => VS.raw('<bdi dir="auto">' + VS.escape(String(s == null ? "" : s)) + "</bdi>");
  const lessonsHref = (course) => "#/courses/" + encodeURIComponent(course.id);
  const watchHref = (course, videoId) => lessonsHref(course) + "/watch/" + encodeURIComponent(videoId);
  /* The channel's own YouTube page, through VS.votube's builder (the one
     home for channel URLs); a catalogue channel without a usable UC id
     builds nothing and its name stays plain text. */
  const channelUrl = (course) => {
    if (!course || !course.channelId) return "";
    const u = VS.votube && typeof VS.votube.channelUrl === "function"
      ? VS.votube.channelUrl({ id: course.channelId, title: course.channel || "" }) : "";
    if (u) return String(u);
    return /^UC[0-9A-Za-z_-]+$/.test(course.channelId)
      ? "https://www.youtube.com/channel/" + course.channelId : "";
  };
  const channelLink = (course) => {
    const url = channelUrl(course);
    const name = bdi(course.channel || "");
    return url
      ? html`<a class="courses-channel-link" href="${url}" target="_blank" rel="noopener">${name}${icon("external", "icon-sm")}<span class="sr-only"> (${VS.t("opens in a new tab")})</span></a>`
      : name;
  };
  const watchUrl = (videoId) => {
    const u = VS.votube && typeof VS.votube.watchUrl === "function" ? VS.votube.watchUrl(videoId) : "";
    return u || (C().validVideoId(videoId) ? "https://www.youtube.com/watch?v=" + videoId : "");
  };
  const embedUrl = (videoId) =>
    VS.votube && typeof VS.votube.embedUrl === "function" ? String(VS.votube.embedUrl(videoId) || "") : "";
  const clock = (seconds) => C().formatClock(seconds);

  function skillsOf(courses) {
    const seen = [];
    courses.forEach((c) => (c.skills || []).forEach((s) => { if (!seen.includes(s)) seen.push(s); }));
    return seen;
  }

  /* The languages the catalogue is taught in, in catalogue order: the
     browse filter row appears only when there is more than one. */
  function languagesOf(courses) {
    const seen = [];
    courses.forEach((c) => { if (c.language && !seen.includes(c.language)) seen.push(c.language); });
    return seen;
  }

  function matchesBrowse(c) {
    if (filter !== "all" && !(c.skills || []).includes(filter)) return false;
    if (langFilter !== "all" && c.language !== langFilter) return false;
    const q = query.trim().toLowerCase();
    if (!q) return true;
    const hay = [c.title, c.channel, c.blurb, c.level, c.language]
      .concat(c.skills || []).join(" ").toLowerCase();
    return hay.includes(q);
  }

  function progressBar(course, sum, label) {
    return html`
      <div class="progress courses-progress" role="progressbar" aria-valuemin="0" aria-valuemax="100"
        aria-valuenow="${sum.percent}" aria-label="${label}"><i style="--value:${sum.percent / 100}"></i></div>`;
  }

  function watchedText() {
    return html`<span class="courses-watched">${icon("check", "icon-sm")}<span>${VS.t("Watched")}</span></span>`;
  }

  /* One lesson, not a box: a node (its number, or a check once watched),
     the title link, and quiet meta under it. The title link is the row's
     one tap target; watched is words plus a check, never colour alone. */
  function lessonRow(course, les, i, entry, nextId) {
    const done = !!entry.done[les.id];
    const isNext = !done && les.id === nextId;
    return html`
      <li class="courses-lesson${done ? " is-watched" : ""}">
        <span class="courses-lesson-node${done ? " is-done" : ""}" aria-hidden="true">${done ? icon("check", "icon-sm") : i + 1}</span>
        <div class="courses-lesson-copy">
          <p class="courses-lesson-name"><a class="courses-lesson-link" href="${watchHref(course, les.id)}">${bdi(les.title)}</a></p>
          <p class="courses-lesson-meta">
            <span dir="ltr">${clock(les.seconds)}</span>
            ${done ? watchedText() : isNext ? html`<span class="courses-tag">${VS.t("Next")}</span>` : ""}
          </p>
        </div>
      </li>`;
  }

  /* ── Browse (#/courses) ────────────────────────────────────────── */

  function continueStage(course, sum, entry) {
    const next = sum.next || course.lessons[0];
    return html`
      <section class="courses-featured" aria-labelledby="coursesFeaturedTitle">
        <p class="courses-featured-top"><span class="badge courses-featured-badge">${VS.msg("Lesson {current} of {total}", { current: C().lessonIndex(course, next.id) + 1, total: sum.total })}</span></p>
        <h2 class="courses-featured-title" id="coursesFeaturedTitle">${bdi(course.title)}</h2>
        <p class="courses-featured-line">${VS.msg("{done} of {total} watched · {left} left", { done: sum.done, total: sum.total, left: VS.uiCount(sum.leftCount, "lesson") })}</p>
        <div class="courses-featured-bar">${progressBar(course, sum, VS.t("Course progress"))}</div>
        <div class="courses-featured-actions">
          <a class="btn courses-featured-btn" href="${watchHref(course, next.id)}">${icon("play", "icon-sm")}<span>${VS.t("Continue")}</span></a>
          <a class="courses-featured-link" href="${lessonsHref(course)}">${VS.t("See the course")}</a>
        </div>
      </section>`;
  }

  function courseCard(course, progress) {
    const entry = entryFor(course, progress);
    const sum = C().summary(course, entry);
    const cta = sum.finished ? "Review course" : sum.started ? "Continue" : "Start course";
    const ctaHref = sum.finished ? lessonsHref(course)
      : watchHref(course, (sum.next || course.lessons[0] || {}).id || "");
    /* The card states the whole course (every lesson, the full time);
       progress under it counts inside the displayed preview only. The
       channel lives once, in the footer, and the footer's only tag is
       Finished (every course here is free, so saying so on every card
       would be noise); the badge row never wraps a lone tag onto a
       second line either way. The clock is its own LTR island: in an Arabic
       sentence the lesson count and the time keep their order. */
    const meta = VS.raw(VS.msg("{lessons} · {time}", {
      lessons: VS.uiCount(course.lessons.length, "lesson"),
      time: '<span dir="ltr">' + clock(C().totalSeconds(course)) + "</span>",
    }));
    return html`
      <article class="courses-card card">
        <p class="courses-card-badges">
          ${course.level ? html`<span class="badge">${VS.t(course.level)}</span>` : ""}
          ${(course.skills || []).map((s) => html`<span class="badge">${VS.t(s)}</span>`)}
          ${course.language ? html`<span class="badge">${VS.t(course.language)}</span>` : ""}
        </p>
        <h3 class="courses-card-title"><a class="courses-card-link" href="${lessonsHref(course)}">${bdi(course.title)}</a></h3>
        <p class="courses-card-blurb">${VS.t(course.blurb || "")}</p>
        <p class="courses-muted courses-card-meta">${meta}</p>
        ${sum.started ? html`
          <div class="courses-card-progress">
            ${progressBar(course, sum, VS.t("Course progress"))}
            <p class="courses-card-progress-line"><span>${VS.msg("{done} of {total} watched", { done: sum.done, total: sum.total })}</span><span class="courses-card-pct">${sum.percent}%</span></p>
          </div>` : ""}
        <footer class="courses-card-foot">
          <span class="courses-muted courses-card-channel">${bdi(course.channel || "")}</span>
          <span class="courses-card-foot-end">
            ${sum.finished ? html`<span class="courses-tag">${VS.t("Finished")}</span>` : ""}
            <a class="courses-card-cta" href="${ctaHref}" aria-label="${VS.msg("{action}: {title}", { action: VS.t(cta), title: course.title || "" })}"><span>${VS.t(cta)}</span>${icon("chevron-right", "icon-sm")}</a>
          </span>
        </footer>
      </article>`;
  }

  VS.views.courses = {
    title: () => "Courses",

    start() {
      filter = "all";
      langFilter = "all";
      query = "";
    },

    render() {
      const courses = C().all();
      const progress = readProgress();
      const skills = skillsOf(courses);
      const languages = languagesOf(courses);
      const shown = courses.filter(matchesBrowse);
      /* The stage: the first course in progress (not finished), so
         Continue is one tap from the shelf. It leaves the grid when
         the grid shows it, so no course appears twice — the Paths
         browse pattern. It ignores the browse filters and the search
         on purpose: it is the learner's own place, not catalog
         results, and hiding it when a filter excludes its course made
         the page jump and the course vanish entirely. */
      const stageCourse = courses.find((c) => {
        const s = C().summary(c, entryFor(c, progress));
        return s.started && !s.finished;
      }) || null;
      const rest = shown.filter((c) => !stageCourse || c.id !== stageCourse.id);
      const totalLessons = courses.reduce((n, c) => n + (c.lessons ? c.lessons.length : 0), 0);
      const live = courses.length
        ? VS.msg("{courses} · {lessons}", {
            courses: VS.uiCount(courses.length, "course"),
            lessons: VS.uiCount(totalLessons, "lesson"),
          })
        : "";
      return html`
        <div class="page view-enter">
          <header class="page-head">
            <div class="page-head-copy">
              <h1>${VS.t("Courses")}</h1>
              ${live ? html`<p class="page-desc">${live}</p>` : ""}
            </div>
          </header>
          ${stageCourse ? continueStage(stageCourse, C().summary(stageCourse, entryFor(stageCourse, progress)), entryFor(stageCourse, progress)) : ""}
          ${courses.length > 1 ? html`
            <div class="courses-toolbar">
              <label class="form-field courses-search">
                <input type="search" dir="auto" data-courses-search value="${query}"
                  placeholder="${VS.t("Search courses")}" aria-label="${VS.t("Search courses")}"
                  autocomplete="off" spellcheck="false">
              </label>
              ${skills.length > 1 || languages.length > 1 ? html`
              <div class="courses-filter-line">
                ${skills.length > 1 ? html`
                <div class="courses-filter-group">
                  <span class="courses-filter-label" id="coursesSkillLabel">${VS.t("Skill")}</span>
                  <span class="chip-row courses-filter-chips" role="group" aria-labelledby="coursesSkillLabel">
                    ${["all", ...skills].map((s) => html`
                      <button class="chip" type="button" data-action="courses-filter" data-kind="skill" data-filter="${s}" aria-pressed="${filter === s}">${s === "all" ? VS.t("All") : VS.t(s)}</button>`)}
                  </span>
                </div>` : ""}
                ${skills.length > 1 && languages.length > 1 ? html`<span class="courses-filter-divider" aria-hidden="true"></span>` : ""}
                ${languages.length > 1 ? html`
                <div class="courses-filter-group">
                  <span class="courses-filter-label" id="coursesLangLabel">${VS.t("Language")}</span>
                  <span class="chip-row courses-filter-chips" role="group" aria-labelledby="coursesLangLabel">
                    ${["all", ...languages].map((l) => html`
                      <button class="chip" type="button" data-action="courses-filter" data-kind="language" data-filter="${l}" aria-pressed="${langFilter === l}">${l === "all" ? VS.t("All") : VS.t(l)}</button>`)}
                  </span>
                </div>` : ""}
              </div>` : ""}
            </div>` : ""}
          ${!shown.length ? html`
            <div class="empty system-state courses-empty">
              <h2>${VS.t("No courses here")}</h2>
              <p>${VS.t("Nothing matches this filter yet.")}</p>
              <div class="empty-actions">
                <button class="btn" type="button" data-action="courses-filter" data-kind="all" data-filter="all">${VS.t("Show all courses")}</button>
              </div>
            </div>` : html`
            <div class="courses-grid">
              ${rest.map((c) => courseCard(c, progress))}
            </div>`}
        </div>`;
    },

    mount(root) {
      const input = root && root.querySelector ? root.querySelector("[data-courses-search]") : null;
      if (!input) return;
      let timer = null;
      input.addEventListener("input", () => {
        const value = input.value;
        if (timer) clearTimeout(timer);
        timer = setTimeout(() => {
          query = value;
          VS.app.render();
          const again = document.querySelector("[data-courses-search]");
          if (again) {
            again.focus();
            const end = again.value.length;
            if (again.setSelectionRange) again.setSelectionRange(end, end);
          }
        }, 250);
      });
    },

    actions: {
      "courses-filter"(el) {
        const kind = el.dataset.kind || "skill";
        if (kind === "all") {
          filter = "all";
          langFilter = "all";
          query = "";
        } else if (kind === "language") {
          langFilter = el.dataset.filter || "all";
        } else {
          filter = el.dataset.filter || "all";
        }
        VS.app.render();
      },
    },
  };

  /* ── Detail (#/courses/<id>) ───────────────────────────────────── */

  function progressCard(course, entry) {
    const sum = C().summary(course, entry);
    const primary = sum.finished
      ? html`<a class="btn btn-primary courses-plan-btn" href="${watchHref(course, (course.lessons[0] || {}).id || "")}">${VS.t("Watch from the start")}</a>`
      : sum.started
        ? html`<a class="btn btn-primary courses-plan-btn" href="${watchHref(course, (sum.next || {}).id || "")}">${icon("play", "icon-sm")}<span>${VS.t("Continue")}</span></a>`
        : html`<a class="btn btn-primary courses-plan-btn" href="${watchHref(course, (course.lessons[0] || {}).id || "")}">${icon("play", "icon-sm")}<span>${VS.t("Start course")}</span></a>`;
    const pl = C().playlistUrl(course);
    return html`
      <aside class="card courses-plan" aria-labelledby="coursePlanTitle">
        <h2 class="courses-plan-title" id="coursePlanTitle">${VS.t("Your progress")}</h2>
        <p class="courses-plan-pct">${sum.percent}<span>%</span></p>
        ${progressBar(course, sum, VS.t("Course progress"))}
        <p class="courses-plan-line">${sum.finished
          ? VS.t("Course finished — every lesson watched.")
          : VS.msg("{done} of {total} watched · {left} left", { done: sum.done, total: sum.total, left: VS.uiCount(sum.leftCount, "lesson") })}</p>
        <p class="courses-muted courses-plan-time">${VS.msg("{time} left", { time: clock(sum.leftSeconds) })}</p>
        ${primary}
        ${pl ? html`<a class="link-btn courses-plan-playlist" href="${pl}" target="_blank" rel="noopener"><span>${VS.t("Open playlist on YouTube")}</span>${icon("external", "icon-sm")}<span class="sr-only"> (${VS.t("opens in a new tab")})</span></a>` : ""}
        ${sum.started ? html`<button class="btn btn-quiet courses-plan-reset" type="button" data-action="course-reset">${VS.t("Reset progress")}</button>` : ""}
        <p class="courses-muted courses-plan-note">${VS.t("Your progress stays on this device.")}</p>
      </aside>`;
  }

  /* The course's own facts, in one place: who made it (linked to their
     channel), where the playlist lives on YouTube (the address itself),
     and the two counts the head already promised, stated plainly. */
  function infoCard(course) {
    const pl = C().playlistUrl(course);
    const row = (term, value) => html`
      <div class="courses-info-row">
        <dt class="courses-info-term">${VS.t(term)}</dt>
        <dd class="courses-info-value">${value}</dd>
      </div>`;
    return html`
      <section class="card courses-section" aria-labelledby="courseInfoTitle">
        <h2 class="courses-section-title courses-info-title" id="courseInfoTitle">${VS.t("Course info")}</h2>
        <dl class="courses-info">
          ${row("Channel", channelLink(course))}
          ${pl ? row("YouTube playlist", html`<a class="courses-info-url" dir="ltr" href="${pl}" target="_blank" rel="noopener">${pl}${icon("external", "icon-sm")}<span class="sr-only"> (${VS.t("opens in a new tab")})</span></a>`) : ""}
          ${course.language ? row("Language", VS.t(course.language)) : ""}
          ${row("Lessons", VS.uiCount(course.lessons.length, "lesson"))}
          ${row("Total time", html`<span dir="ltr">${clock(C().totalSeconds(course))}</span>`)}
          ${course.level ? row("Level", VS.t(course.level)) : ""}
        </dl>
      </section>`;
  }

  /* Shown when a long course is previewed: VOLISH is the door to the
     course, the rest of it lives on the original playlist. */
  function moreOnYouTube(course, shownCount) {
    const pl = C().playlistUrl(course);
    return html`
      <div class="courses-more">
        <p class="courses-more-title">${VS.t("Continue the rest on YouTube")}</p>
        <p class="courses-more-text">${VS.msg("{shown} of {total} lessons shown here. Big courses stay light in VOLISH; the rest lives on the original playlist.", {
          shown: shownCount, total: course.lessons.length,
        })}</p>
        ${pl ? html`<a class="btn btn-primary" href="${pl}" target="_blank" rel="noopener">${icon("external", "icon-sm")}<span>${VS.t("Open playlist on YouTube")}</span><span class="sr-only"> (${VS.t("opens in a new tab")})</span></a>` : ""}
      </div>`;
  }

  function detailBody(course, entry) {
    const sum = C().summary(course, entry);
    const shown = C().displayedLessons(course);
    const hasMore = course.lessons.length > shown.length;
    const paras = String(course.description || "").split(/\n\s*\n/).map((s) => s.trim()).filter(Boolean);
    return html`
      <section class="card courses-section" aria-labelledby="courseLessonsTitle">
        <div class="courses-section-head">
          <h2 class="courses-section-title" id="courseLessonsTitle">${VS.t("Lessons")}</h2>
          <span class="courses-muted courses-section-count">${VS.uiCount(sum.total, "lesson")}</span>
        </div>
        <ol class="courses-lessons">
          ${shown.map((les, i) => lessonRow(course, les, i, entry, sum.next ? sum.next.id : ""))}
        </ol>
        ${hasMore ? moreOnYouTube(course, shown.length) : ""}
      </section>
      ${course.description ? html`
      <section class="card courses-section" aria-labelledby="courseAboutTitle">
        <h2 class="courses-section-title" id="courseAboutTitle">${VS.t("About this course")}</h2>
        ${paras.map((p) => html`<p class="courses-about" dir="auto">${p}</p>`)}
        <p class="courses-muted courses-section-note">${VS.t("Videos play on YouTube. Your progress stays on this device.")}</p>
      </section>` : ""}
      ${infoCard(course)}`;
  }

  VS.views.course = {
    contentTitle(params) {
      const c = params ? C().byId(params.id) : null;
      return c ? c.title : "";
    },

    title(params) {
      const c = params ? C().byId(params.id) : null;
      return c ? "Course" : "Course not found";
    },

    start(params) {
      currentCourseId = (params && params.id) || "";
    },

    render(params) {
      const course = C().byId((params && params.id) || currentCourseId);
      if (!course) {
        return html`
          <div class="page view-enter">
            <div class="empty system-state">
              <h1>${VS.t("Course not found")}</h1>
              <p>${VS.t("That course is not in VOLISH. Your words are safe on this device.")}</p>
              <div class="empty-actions">
                <a class="btn btn-primary" href="#/courses">${VS.t("Browse courses")}</a>
              </div>
            </div>
          </div>`;
      }
      const entry = entryFor(course, readProgress());
      return html`
        <div class="page view-enter">
          <a class="link-btn courses-back" href="#/courses">${icon("arrow-left", "icon-sm")}<span>${VS.t("Courses")}</span></a>
          <header class="page-head courses-detail-head">
            <div>
              <p class="courses-badge-row">
                ${course.level ? html`<span class="badge">${VS.t(course.level)}</span>` : ""}
                ${(course.skills || []).map((s) => html`<span class="badge">${VS.t(s)}</span>`)}
                ${course.language ? html`<span class="badge">${VS.t(course.language)}</span>` : ""}
              </p>
              <h1 class="courses-detail-title">${bdi(course.title)}</h1>
              <p class="courses-channel-line">${VS.raw(VS.msg("By {channel} · {lessons} · {time}", {
                channel: String(channelLink(course)),
                lessons: VS.uiCount(course.lessons.length, "lesson"),
                time: clock(C().totalSeconds(course)),
              }))}</p>
              ${course.blurb ? html`<p class="courses-blurb">${VS.t(course.blurb)}</p>` : ""}
            </div>
          </header>
          <div class="courses-detail">
            ${progressCard(course, entry)}
            <div class="courses-detail-main">${detailBody(course, entry)}</div>
          </div>
        </div>`;
    },

    actions: {
      async "course-reset"() {
        const course = C().byId(currentCourseId);
        if (!course) return;
        /* The confirm sheet writes its body as plain text (VS.confirm
           sets textContent), so the course name goes in as text, never
           as markup — a <bdi> here would print as raw tags. */
        const yes = await VS.confirm({
          title: VS.t("Reset your progress on this course?"),
          body: VS.msg("Your watched marks on {name} will clear. The videos stay on YouTube.", {
            name: course.title || "",
          }),
          confirmLabel: VS.t("Reset progress"),
          cancelLabel: VS.t("Keep my progress"),
          tone: "reset", icon: "refresh",
        });
        if (!yes) return;
        if (saveProgress(C().withoutCourse(readProgress(), course.id))) VS.app.render();
      },
    },
  };

  /* ── Watch (#/courses/<id>/watch/<video id>) ───────────────────── */

  function facadeMarkup(course, les) {
    return html`
      <button type="button" class="courses-player" data-action="course-play">
        <span class="courses-player-placeholder" aria-hidden="true">${icon("screen")}</span>
        <span class="courses-play-tile" aria-hidden="true">${icon("play")}</span>
        <span class="courses-player-dur" aria-hidden="true" dir="ltr">${clock(les.seconds)}</span>
        <span class="sr-only">${VS.msg("Play: {title}", { title: les.title || "" })}</span>
      </button>`;
  }

  function iframeMarkup(les) {
    const base = embedUrl(les.id);
    if (!base) {
      return html`
        <div class="courses-player-off">
          <p>${VS.t("This lesson can't play here.")}</p>
          <a class="btn btn-primary" href="${watchUrl(les.id)}" target="_blank" rel="noopener">${icon("external", "icon-sm")}<span>${VS.t("Watch on YouTube")}</span></a>
        </div>`;
    }
    const src = base + (base.includes("?") ? "&" : "?") + "autoplay=1";
    return html`
      <div class="courses-player-box">
        <iframe class="courses-embed" src="${src}" title="${VS.msg("Video player: {title}", { title: les.title || "" })}"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
          allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe>
      </div>`;
  }

  function stageMarkup(course, les) {
    return playerState === "playing" ? iframeMarkup(les) : facadeMarkup(course, les);
  }

  function toggleMarkup(watched) {
    return watched
      ? html`${icon("check", "icon-sm")}<span>${VS.t("Watched")}</span>`
      : html`<span>${VS.t("Mark watched")}</span>`;
  }

  function upNext(course, entry, les, list) {
    const lessons = list && list.length ? list : C().displayedLessons(course);
    const idx = lessons.findIndex((l) => l.id === les.id);
    const sum = C().summary(course, entry);
    /* Playlist order starting after this lesson, wrapping to the
       earlier ones — the course reads as one loop from here. The rail
       shows the next stretch only (15) of the displayed preview: a
       series can hold hundreds of lessons, and the rest continues on
       the original playlist (the course page says where). */
    const ordered = lessons.map((l, i) => ({ l, i }))
      .filter((x) => x.l.id !== les.id)
      .sort((a, b) => (((a.i - idx - 1) % lessons.length) + lessons.length) % lessons.length
        - (((b.i - idx - 1) % lessons.length) + lessons.length) % lessons.length)
      .slice(0, 15);
    if (!ordered.length) return "";
    return html`
      <aside class="courses-upnext" aria-labelledby="courseUpNextTitle">
        <h2 class="courses-upnext-title" id="courseUpNextTitle">${VS.t("Up next")}</h2>
        <ol class="courses-upnext-list">
          ${ordered.map(({ l, i }) => {
            const done = !!entry.done[l.id];
            const isNext = sum.next && l.id === sum.next.id;
            return html`
            <li>
              <a class="courses-upnext-row" href="${watchHref(course, l.id)}">
                ${lessonRowBits(l, i, done, isNext)}
              </a>
            </li>`;
          })}
        </ol>
      </aside>`;
  }

  /* The row body shared by the Up next rail: number, title, meta. The
     detail page's lessonRow wraps the same facts in an <li> of its own. */
  function lessonRowBits(les, i, done, isNext) {
    return html`
      <span class="courses-lesson-node${done ? " is-done" : ""}" aria-hidden="true">${done ? icon("check", "icon-sm") : i + 1}</span>
      <span class="courses-upnext-copy">
        <span class="courses-upnext-name">${bdi(les.title)}</span>
        <span class="courses-lesson-meta">
          <span dir="ltr">${clock(les.seconds)}</span>
          <span data-state-for="${les.id}">${done ? watchedText() : isNext ? html`<span class="courses-tag">${VS.t("Next")}</span>` : ""}</span>
        </span>
      </span>`;
  }

  function watchProgressLine(course, entry) {
    const sum = C().summary(course, entry);
    return html`
      <div class="courses-watch-progress">
        ${progressBar(course, sum, VS.t("Course progress"))}
        <p class="courses-watch-progress-line" data-course-progress-line>${VS.msg("{done} of {total} watched · {percent}%", { done: sum.done, total: sum.total, percent: sum.percent })}</p>
      </div>`;
  }

  VS.views.courseWatch = {
    contentTitle(params) {
      const course = params ? C().byId(params.id) : null;
      const les = course && params
        ? (C().displayedLessons(course).find((l) => l.id === params.video) || null) : null;
      return les ? les.title : "";
    },

    title() { return "Watch"; },

    start(params) {
      navToken += 1;
      currentCourseId = (params && params.id) || "";
      currentVideoId = (params && params.video) || "";
      playerState = "idle";
      focusPlayerAfter = false;
    },

    render(params) {
      const course = C().byId((params && params.id) || currentCourseId);
      const requested = (params && params.video) || currentVideoId;
      /* Only the displayed preview watches here; a lesson further on
         in a long course is a real lesson with its own state below. */
      const shown = course ? C().displayedLessons(course) : [];
      const les = course ? (shown.find((l) => l.id === requested) || null) : null;
      if (course && !les && C().lesson(course, requested)) {
        const pl = C().playlistUrl(course);
        return html`
          <div class="page view-enter">
            <div class="empty system-state">
              <h1>${VS.t("Continue on YouTube")}</h1>
              <p>${VS.msg("{shown} of {total} lessons shown here. Big courses stay light in VOLISH; the rest lives on the original playlist.", {
                shown: shown.length, total: course.lessons.length,
              })}</p>
              <div class="empty-actions">
                ${pl ? html`<a class="btn btn-primary" href="${pl}" target="_blank" rel="noopener">${icon("external", "icon-sm")}<span>${VS.t("Open playlist on YouTube")}</span><span class="sr-only"> (${VS.t("opens in a new tab")})</span></a>` : ""}
                <a class="btn btn-tonal" href="${lessonsHref(course)}">${VS.t("Back to the course")}</a>
                <a class="btn btn-quiet" href="#/courses">${VS.t("Browse courses")}</a>
              </div>
            </div>
          </div>`;
      }
      if (!course || !les) {
        return html`
          <div class="page view-enter">
            <div class="empty system-state">
              <h1>${VS.t("Lesson not found")}</h1>
              <p>${VS.t("That lesson is not in this course. Your words are safe on this device.")}</p>
              <div class="empty-actions">
                <a class="btn btn-primary" href="#/courses">${VS.t("Browse courses")}</a>
                ${course ? html`<a class="btn btn-tonal" href="${lessonsHref(course)}">${VS.t("Back to the course")}</a>` : ""}
              </div>
            </div>
          </div>`;
      }
      currentCourseId = course.id;
      currentVideoId = les.id;
      const entry = entryFor(course, readProgress());
      const watched = !!entry.done[les.id];
      const idx = shown.findIndex((l) => l.id === les.id);
      const prev = idx > 0 ? shown[idx - 1] : null;
      const next = idx >= 0 && idx < shown.length - 1 ? shown[idx + 1] : null;
      const hasMore = course.lessons.length > shown.length;
      const playlist = C().playlistUrl(course);
      return html`
        <div class="page view-enter">
          <a class="link-btn courses-back" href="${lessonsHref(course)}">${icon("arrow-left", "icon-sm")}<span>${VS.raw(VS.msg("Back to {course}", { course: '<bdi dir="auto">' + VS.escape(course.title || "") + "</bdi>" }))}</span></a>
          <div class="courses-watch">
            <div class="courses-watch-main">
              <div class="courses-stage" data-course-player>${stageMarkup(course, les)}</div>
              <h1 class="courses-watch-title">${bdi(les.title)}</h1>
              <p class="courses-watch-meta">${VS.msg("Lesson {current} of {total} · {time}", { current: idx + 1, total: shown.length, time: clock(les.seconds) })}</p>
              <p class="courses-watch-course"><a href="${lessonsHref(course)}">${bdi(course.title)}</a></p>
              ${watchProgressLine(course, entry)}
              <div class="courses-watch-actions">
                <button class="btn btn-quiet courses-watch-toggle" type="button" data-action="course-toggle-watched" data-id="${les.id}" aria-pressed="${watched}">${toggleMarkup(watched)}</button>
                <a class="btn btn-quiet" href="#/shadow/${les.id}">${icon("repeat", "icon-sm")}<span>${VS.t("Shadow this lesson")}</span></a>
                <a class="btn btn-quiet" href="${watchUrl(les.id)}" target="_blank" rel="noopener">${icon("external", "icon-sm")}<span>${VS.t("Watch on YouTube")}</span><span class="sr-only"> (${VS.t("opens in a new tab")})</span></a>
              </div>
              <nav class="courses-prevnext" aria-label="${VS.t("Lessons")}">
                ${prev
                  ? html`<a class="btn btn-tonal" href="${watchHref(course, prev.id)}">${icon("arrow-left", "icon-sm")}<span>${VS.t("Previous lesson")}</span></a>`
                  : html`<button class="btn btn-tonal" type="button" disabled>${VS.t("Previous lesson")}</button>`}
                ${next
                  ? html`<a class="btn btn-primary" href="${watchHref(course, next.id)}"><span>${VS.t("Next lesson")}</span>${icon("arrow-right", "icon-sm")}</a>`
                  : hasMore && playlist
                    ? html`<a class="btn btn-primary" href="${playlist}" target="_blank" rel="noopener"><span>${VS.t("Continue on YouTube")}</span>${icon("external", "icon-sm")}<span class="sr-only"> (${VS.t("opens in a new tab")})</span></a>`
                    : html`<a class="btn btn-primary" href="${lessonsHref(course)}"><span>${VS.t("Back to the course")}</span></a>`}
              </nav>
            </div>
            ${upNext(course, entry, les, shown)}
          </div>
        </div>`;
    },

    mount(root) {
      /* Opening a lesson remembers it as the stopping point, without
         marking it watched. Saved quietly; a same-value save skips. */
      const course = C().byId(currentCourseId);
      const les = course
        ? (C().displayedLessons(course).find((l) => l.id === currentVideoId) || null) : null;
      if (course && les) {
        const progress = readProgress();
        const entry = entryFor(course, progress);
        if (entry.last !== les.id) saveProgress(C().withLast(progress, course.id, les.id));
      }
      if (focusPlayerAfter && root) {
        focusPlayerAfter = false;
        const embed = root.querySelector("iframe.courses-embed");
        if (embed) embed.focus();
      }
    },

    leave() {
      navToken += 1;
      playerState = "idle";
      focusPlayerAfter = false;
    },

    actions: {
      /* The press that starts playback: swap the facade for the embed
         in place (no re-render, focus moves to the player). Autoplay
         joins the URL only here, never on load. */
      "course-play"() {
        const course = C().byId(currentCourseId);
        const les = course ? C().lesson(course, currentVideoId) : null;
        if (!course || !les || playerState === "playing") return;
        playerState = "playing";
        focusPlayerAfter = true;
        const stage = document.querySelector("[data-course-player]");
        if (stage) {
          stage.innerHTML = String(iframeMarkup(les));
          const embed = stage.querySelector("iframe.courses-embed");
          if (embed) embed.focus();
          focusPlayerAfter = false;
        } else {
          VS.app.render();
        }
      },

      /* Mark watched, updated in place: the toggle, the progress line
         and this lesson's rail mark change without a re-render, so a
         playing video never restarts. */
      "course-toggle-watched"(el) {
        const course = C().byId(currentCourseId);
        const les = course ? C().lesson(course, currentVideoId) : null;
        if (!course || !les) return;
        const next = C().withDone(readProgress(), course.id, les.id, todayKey());
        if (!saveProgress(next)) return;
        if (VS.store.todoSync) VS.store.todoSync();   // a linked lesson task ticks itself off
        const entry = entryFor(course, next);
        const watched = !!entry.done[les.id];
        const sum = C().summary(course, entry);
        el.setAttribute("aria-pressed", String(watched));
        el.innerHTML = String(toggleMarkup(watched));
        const scope = document;
        const line = scope.querySelector("[data-course-progress-line]");
        if (line) line.textContent = VS.msg("{done} of {total} watched · {percent}%", { done: sum.done, total: sum.total, percent: sum.percent });
        const bar = scope.querySelector(".courses-watch-progress .progress");
        if (bar) {
          bar.setAttribute("aria-valuenow", String(sum.percent));
          const fill = bar.querySelector("i");
          if (fill) fill.style.setProperty("--value", String(sum.percent / 100));
        }
        scope.querySelectorAll('[data-state-for="' + les.id + '"]').forEach((node) => {
          node.innerHTML = String(watched ? watchedText() : "");
        });
      },
    },
  };
})();
