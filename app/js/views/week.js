/* views/week.js — Your week: Saturday to Friday, ready on Thursday.
   ------------------------------------------------------------------
   One page that answers "am I getting anywhere?" in the learner's own
   numbers (core/week.js): words that stuck, days studied, new words met,
   answers and time — each next to last week's — plus one short note from
   the teacher about what to do next week, and the next milestone.

     #/progress                 the week report, first on the page
     #/progress?start=2026-11-07  the week that starts on that Saturday
   ------------------------------------------------------------------ */
(function () {
  "use strict";
  const { html, icon } = VS;

  let start = "";

  /** "▲ 12" / "▼ 3" / "same" next to last week's number (in ink: green and red mean right and wrong only). */
  let sofar = false;
  let noLast = false;   // nothing at all last week (a first week): no ▲ "vs last week" — it would be hollow praise
  function delta(now, last, unit) {
    const d = now - last;
    const when = VS.t(sofar ? "last week so far" : "last week");
    if (noLast || (!last && !now)) return "";
    if (!d) return html`<small class="wk-delta">${VS.msg("same as {when}", { when })}</small>`;
    const abs = Math.abs(d);
    const count = unit === " min"
      ? (VS.isAr() ? VS.uiCount(abs, "minute") : abs + " min")
      : (VS.isAr() ? VS.fmtNumber(abs) : String(abs));
    return html`<small class="wk-delta">${VS.msg("{arrow} {count} vs {when}", { arrow: d > 0 ? "▲" : "▼", count, when })}</small>`;
  }

  /** The week as seven days, Saturday first: a filled dot for a day you studied. */
  function strip(w) {
    return html`
      <ol class="wk-days" aria-label="Days studied this week">
        ${w.days.map((d) => {
          const day = VS.fmtWeekday(d.date, "short");
          const done = d.row && (d.row.answered || d.row.seconds >= 60 || d.row.newWords);
          return html`
            <li class="${[done ? "is-done" : "", d.today ? "is-today" : "", d.future ? "is-future" : ""].join(" ")}"
                title="${VS.msg("{day}: {state}", { day, state: done ? VS.uiCount(d.row.answered, "answer") : VS.t(d.future ? "still to come" : "no study") })}">
              <span class="wk-dot">${done ? icon("check", "icon-sm") : ""}</span>
              <small>${d.today ? html`<span class="today-long">Today</span><span class="today-short">Now</span>` : day}</small>
            </li>`;
        })}
      </ol>`;
  }

  /** Toward the next milestone: 100, 500, 1000… words mastered. */
  function milestone() {
    const m = VS.milestones.next();
    const goal = m.at === 1 ? VS.t("your first word mastered")
      : VS.msg("{count} words mastered", { count: VS.isAr() ? VS.uiCount(m.at, "word") : VS.fmtNumber(m.at) });
    return html`
      <div class="wk-milestone">
        <p>${icon("trophy", "icon-sm")} <span>${VS.t("Next milestone:")} <b>${goal}</b>${m.at === 1 ? "" : html` ${VS.msg("— {left} to go", { left: VS.fmtNumber(m.left) })}`}</span></p>
        <div class="wk-track" role="progressbar" aria-label="${VS.msg("Toward {goal}", { goal })}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${m.pct}"><i style="--fill:${m.pct / 100}"></i></div>
      </div>`;
  }

  /* One sentence from the teacher: the single most useful thing for next week. */
  function note(w) {
    const acc = w.answers ? Math.round((w.right / w.answers) * 100) : 0;
    const sentences = VS.allWords().reduce((n, x) => n + x.mine.length, 0);
    const day = new Date().getDay();
    if (w.end >= VS.todayKey() && day !== 4 && day !== 5) {
      return VS.t("The week runs until Friday — keep going. Your full report, with a note on next week, is ready on Thursday.");
    }
    if (!w.studied) return VS.t("A quiet week happens. Five minutes today — a 5-minute review — and the habit is back.");
    if (w.studied < 4) return VS.t("Short sessions on more days beat one long one: memory grows in the gaps. Aim for five days next week, even if some are five minutes.");
    if (w.answers >= 40 && acc < 65) return VS.msg("{pct}% right this week — that's normal when the words are new: forgetting and remembering again is how they stick. Keep the recall days.", { pct: acc });
    if (!sentences) return VS.t("Next week, try Use it on three words: one sentence about your own life makes a word yours.");
    if (w.met > 0 && !w.mastered) return VS.t("Words count as mastered after you remember them two weeks later. This week's words will start counting soon — keep recalling them on their days.");
    return VS.t("A strong week. Keep the rhythm: recall first every day, then a few new words.");
  }

  // The Progress screen shows the same strip and milestone (views/stats.js).

  /* The week report (card + milestone + week nav) for the Progress screen
     (views/progress.js). The standalone week page retired into Progress in
     the 2026-12-09 IA merge; #/week and #/stats now land there. */
  function report(startKey) {
    const w = VS.week.summary(startKey);
    sofar = !!w.partial;
    noLast = !w.last.answers && !w.last.met && !w.last.mastered;
    const thisWeek = VS.week.range().start;
    const prev = VS.dateKey(new Date(new Date(startKey + "T12:00:00").getTime() - 7 * 864e5));
    const next = VS.dateKey(new Date(new Date(startKey + "T12:00:00").getTime() + 7 * 864e5));
    const acc = w.answers ? Math.round((w.right / w.answers) * 100) : 0;
    const marked = (txt) => '<mark class="mark">' + VS.escape(txt) + "</mark>";
    const head = w.mastered
      ? html`${VS.raw(VS.msg("You made {words} stick.", { words: marked(VS.uiCount(w.mastered, "word")) }))}`
      : w.studied ? html`${VS.raw(VS.msg("You studied on {days}.", { days: marked(VS.uiCount(w.studied, "day")) }))}`
      : html`A quiet week.`;
    return html`
          <p class="hint wk-range">${VS.msg("{range} — weeks run Saturday to Friday.", { range: VS.week.label(startKey) })}</p>
          <section class="card wk-card" aria-labelledby="wk-title">
            <h2 id="wk-title" class="wk-headline">${head}</h2>
            ${strip(w)}
            <dl class="wk-numbers">
              <div><dt>Mastered</dt><dd>${w.mastered}${delta(w.mastered, w.last.mastered)}</dd></div>
              <div><dt>Words learned</dt><dd>${w.met}${delta(w.met, w.last.met)}</dd></div>${w.added ? html`<div><dt>Words added</dt><dd>${w.added}</dd></div>` : ""}
              <div><dt>Answers</dt><dd>${VS.fmtNumber(w.answers)}${w.answers >= 30 ? html`<small> ${VS.msg("· {pct}% right", { pct: acc })}</small>` : ""}${delta(w.answers, w.last.answers)}</dd></div>
              <div><dt>Study time</dt><dd>${VS.formatDuration(w.seconds)}${delta(Math.round(w.seconds / 60), Math.round(w.last.seconds / 60), " min")}</dd></div>
            </dl>
            ${w.best ? html`<p class="hint wk-best">${VS.raw(VS.msg("Best day: {day} — {count}.", {
              day: "<b>" + VS.escape(VS.fmtWeekday(w.best.date, "long")) + "</b>",
              count: VS.uiCount(w.best.answered, "answer"),
            }))}</p>` : ""}
            <p class="wk-note">${icon("bulb", "icon-sm")}<span>${note(w)}</span></p>
          </section>

      ${milestone()}

          <nav class="row wk-nav" aria-label="Other weeks">
            <a class="btn btn-quiet" href="#/progress?start=${prev}">${icon("arrow-left", "icon-sm")} Previous week</a>
            ${startKey < thisWeek ? html`<a class="btn btn-quiet" href="#/progress?start=${next}">Next week ${icon("arrow-right", "icon-sm")}</a>` : ""}
            ${startKey !== thisWeek ? html`<a class="btn btn-quiet" href="#/progress">This week</a>` : ""}
          </nav>
`;
  }
  VS.ui.weekReport = report;

  /* Opening the report marks it read: the home screen stops offering it. */
  VS.ui.weekSeenCheck = (startKey) => {
    if (startKey === VS.week.range().start || startKey === VS.week.reportDue()) VS.store.setWeekSeen(startKey);
  };
})();
