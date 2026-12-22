/* core/nav.js — the one list of destinations (VS.NAV).
   ------------------------------------------------------------------
   Navigation is the margin of the study desk, not a strip over the page.
   The same list draws two projections:

     · the paper rail from 1024px (brand, Add, search, the Study /
       Your words / Explore groups, Settings and the profile card)
     · the dock below 1024px (Home, Library, Practice, Wallet, You)

   The You page (#/more) draws the rest of the places at every width.
   A destination has exactly one label, icon, href rule, count and active
   rule. Runtime only: counts and last-context doors read VS.store /
   VS.sessions when drawn, never at load, so this file may load before
   the store is ready.

   Shape per item:
     id         stable key (also data-nav-id in the markup)
     label      visible label
     icon       core/icons.js name
     route      base href, or a function resolving it (Community)
     count      null | "due" | "learnReady" | "library" | "wallet" | "notes" | "articles" | "todoOpen" | "pairs"
     group      rail group: "action" | "top" | "Study" | "Your words" |
                "Explore" | "pinned"
     youGroup   You page group: "Your words" | "Plan" | "Explore" | "App" |
                "VOLISH"
     external   opens in a new tab
     dock       "home" | "library" | "practice" | "wallet" | "you" | null

   Dynamic hrefs: library/wallet/progress/articles/votube reopen the last
   context the learner stood in (VS.sessions.lastUrl). Counts hide at zero;
   the aria label always spells the exact count out in words. */
(function () {
  "use strict";

  const lastHref = (view, fallback) => {
    try { return (VS.sessions && VS.sessions.lastUrl(view)) || fallback; } catch (e) { return fallback; }
  };

  VS.NAV = [
    { id: "add", label: "Add words", icon: "plus", route: "#/add", count: null, group: "action", dock: null },
    { id: "you", label: "You", icon: "user", route: "#/more", count: null, dock: "you" },
    { id: "home", label: "Home", icon: "home", route: "#/", count: null, group: "top", dock: "home" },
    { id: "todo", label: "To-do", icon: "list-check", route: "#/todo", count: "todoOpen", group: "Study", youGroup: "Plan" },
    { id: "practice", label: "Practice", icon: "bolt", route: "#/practice", count: null, group: "Study", dock: "practice" },
    { id: "recall", label: "Recall", icon: "review", route: "#/recall", count: "due", group: "Study" },
    { id: "learn", label: "Learn new words", icon: "cards-new", route: "#/new/cards", count: "learnReady", group: "Study" },
    { id: "split", label: "Split view", icon: "columns", route: "#/split?left=pocket&right=votube", group: "Study", youGroup: "Plan" },
    { id: "library", label: "Library", icon: "book", route: "#/library", count: "library", group: "Your words", dock: "library" },
    { id: "shelves", label: "Shelves", icon: "shelf", route: "#/shelves", group: "Your words", youGroup: "Your words" },
    { id: "wallet", label: "Pocket", icon: "pocket", route: "#/pocket", count: "wallet", group: "Your words", dock: "wallet" },
    { id: "pairs", label: "Words you mix up", icon: "swap", route: "#/pairs", count: "pairs", group: "Your words", youGroup: "Your words" },
    { id: "notes", label: "Notes", icon: "pen", route: "#/notes", count: "notes", group: "Your words", youGroup: "Your words" },
    { id: "quote", label: "Quote image", icon: "quote", route: "#/quote", group: "Your words", youGroup: "Your words" },
    { id: "articles", label: "Articles", icon: "read", route: "#/articles", count: "articles", group: "Explore", youGroup: "Explore" },
    { id: "votube", label: "VoTube", icon: "screen", route: "#/votube", group: "Explore", youGroup: "Explore" },
    { id: "shadow", label: "Shadowing room", icon: "repeat", route: "#/shadow", group: "Explore", youGroup: "Explore" },
    { id: "courses", label: "Courses", icon: "list-ol", route: "#/courses", group: "Explore", youGroup: "Explore" },
    { id: "paths", label: "Paths", icon: "graduation-cap", route: "#/paths", youGroup: "Plan" },
    { id: "progress", label: "Progress", icon: "chart", route: "#/progress", youGroup: "Plan" },
    { id: "settings", label: "Settings", icon: "gear", route: "#/settings", group: "pinned", youGroup: "App" },
    { id: "share", label: "Share", icon: "share", route: "#/share", youGroup: "App" },
    { id: "backup", label: "Backup & move", icon: "download", route: "#/backup", youGroup: "App" },
    { id: "community", label: "Community", icon: "whatsapp", route: () => VS.COMMUNITY_URL, youGroup: "VOLISH", external: true },
    { id: "about", label: "About", icon: "info", route: "about.html", youGroup: "VOLISH", external: true },
  ];

  const byId = (item) => (typeof item === "string" ? VS.NAV.find((n) => n.id === item) : item) || null;

  VS.navItem = (id) => VS.NAV.find((n) => n.id === id) || null;

  /* The href for a place: a last-context door where one was kept, the
     base route otherwise; function routes (Community) resolve live. */
  VS.navHref = (item) => {
    const n = byId(item);
    if (!n) return "#/";
    if (typeof n.route === "function") return n.route();
    switch (n.id) {
      case "library": return lastHref("library", "#/library");
      case "wallet": return lastHref("wallet", "#/pocket");
      case "progress": return lastHref("progress", "#/progress");
      case "articles": return lastHref("articles", "#/articles");
      case "votube": return lastHref("votube", "#/votube");
      case "shadow": return lastHref("shadowRoom", "#/shadow");
      case "courses": return lastHref("courses", "#/courses");
      default: return n.route;
    }
  };

  /* The exact count behind a badge or a You row (0 hides it). learnReady
     is Home's own formula: today's allowance left, capped by the unlearned
     queue. */
  VS.navCount = (item) => {
    const n = byId(item);
    if (!n || !n.count) return 0;
    try {
      switch (n.count) {
        case "due": return VS.store.totals().due || 0;
        case "learnReady":
          return (typeof VS.newLeftToday === "function" && VS.store.newWords)
            ? Math.min(VS.newLeftToday(), VS.store.newWords().length) : 0;
        case "library": return VS.store.totals().words || 0;
        case "wallet": return VS.store.wallet().length;
        case "notes": return VS.store.noteDocs ? VS.store.noteDocs().length : 0;
        case "todoOpen": return VS.store.todoTodayStats ? VS.store.todoTodayStats().open : 0;
        case "pairs": return VS.store.pairs ? VS.store.pairs().length : 0;
        case "articles": return (VS.articlesFetch && VS.articlesFetch._count) || 0;
        default: return 0;
      }
    } catch (e) { return 0; }
  };

  /* The five You-stack pages: the dock's You stop owns them because the
     dock has no stop of its own for them. Settings keeps its own rail row
     (the profile card stands down there), so this predicate is broader
     than the rail's profile-card current rule. */
  const YOU_STACK = ["more", "settings", "share", "shared", "backup", "data", "transfer", "progress",
    "paths", "path", "today", "pairs", "notes", "note", "import", "todo", "split"];

  /* Is this place the screen on show? Read through VS.app (app.js owns
     the router state). Practice owns its activities; Recall owns due
     review (not the quick round, which Practice owns); Learn owns the
     new-words cards. */
  VS.navOn = (item) => {
    const n = byId(item);
    if (!n || !VS.app || !VS.app.current) return false;
    const c = VS.app.current();
    const p = (VS.app.params && VS.app.params()) || {};
    switch (n.id) {
      case "home": return c === "home";
      case "add": return c === "import";
      case "recall": return c === "recall" && p.scope !== "quick";
      case "learn": return c === "cards" && p.scope === "new";
      case "practice":
        return c === "practice" ||
          (c === "recall" && p.scope === "quick") ||
          (["cards", "quiz", "spell", "match", "speak", "write"].includes(c) && !(c === "cards" && p.scope === "new"));
      case "paths": return ["paths", "path", "today"].includes(c);
      case "progress": return c === "progress";
      case "library": return c === "library";
      case "shelves": return ["shelves", "shelf"].includes(c);
      case "wallet": return c === "wallet";
      case "split": return c === "split";
      case "pairs": return c === "pairs";
      case "notes": return c === "notes" || c === "note";
      case "todo": return c === "todo";
      case "articles": return c === "articles" || c === "article";
      case "votube": return ["votube", "votubeChannels", "votubeChannel", "votubeWatch"].includes(c);
      case "shadow": return c === "shadow" || c === "shadowRoom";
      case "courses": return ["courses", "course", "courseWatch"].includes(c);
      case "share": return c === "share" || c === "shared";
      case "backup": return ["backup", "data", "transfer"].includes(c);
      case "settings": return c === "settings";
      case "you": return YOU_STACK.includes(c);
      default: return false;
    }
  };

  /* The spoken name of a place: the label, the exact count in words
     when there is one, and the new-tab warning for external doors. */
  VS.navAriaLabel = (item) => {
    const n = byId(item);
    if (!n) return "";
    const count = VS.navCount(n);
    let label = VS.t(n.label);
    if (count > 0) {
      switch (n.count) {
        case "due": label += " — " + VS.uiCount(count, "word") + " " + VS.t("due today"); break;
        case "learnReady": label += " — " + count + " " + VS.t("ready"); break;
        case "library": label += " — " + VS.uiCount(count, "word"); break;
        case "wallet": label += " — " + VS.uiCount(count, "word"); break;
        case "notes": label += " — " + VS.uiCount(count, "paper note"); break;
        case "todoOpen": label += " — " + VS.msg("{count} in today's list", { count: VS.uiCount(count, "task") }); break;
        case "pairs": label += " — " + VS.uiCount(count, "pair"); break;
        case "articles": label += " — " + VS.uiCount(count, "article"); break;
        default: break;
      }
    }
    if (n.external) label += " " + VS.t("(opens in a new tab)");
    return label;
  };
})();
