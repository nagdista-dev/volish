/* app/data/pair-suggestions.js — eight ready-made classic comparisons.
   ------------------------------------------------------------------
   The pairs Arab learners mix up most, written out in full. They are
   seeded once as ordinary saved pairs (views/pairs.js plants them the
   first time the pairs page opens), so a new learner's list is never a
   blank page: each classic opens, edits ("Ask again", Edit) and
   removes exactly like a pair the learner saved, and a removed one
   stays removed — the one-time seed flag never re-plants it.

   Data, not learner progress: a classic the learner edits becomes
   their own pair (it keeps its first day, like any update). The fields
   are the parser's own shape (core/pair-parse.js), so
   core/pair-suggestions.js rebuilds the labelled answer verbatim and
   the seed saves the parsed fields through the normal store path.
   Learning content stays English (D-019): no Arabic gloss lives here.

   tools/check.py (check_pair_suggestions) enforces the shape: exactly
   eight pairs, every field filled, each example carrying its word. */
window.VS_PAIR_SUGGESTIONS = [
  {
    a: "affect", b: "effect",
    difference: "Affect is usually a verb; effect is usually a noun.",
    aWhen: "Use affect when something changes another thing.",
    aExample: "The rain affected our plans.",
    bWhen: "Use effect when you mean a result.",
    bExample: "The effect was immediate.",
    trap: "Learners use effect as a verb. Affect starts with A for action; effect starts with E for end result.",
    wrong: "The weather effected my mood.",
    right: "The weather affected my mood.",
    memory: "Affect = action; effect = end result.",
  },
  {
    a: "borrow", b: "lend",
    difference: "You borrow something from a person; a person lends it to you.",
    aWhen: "Use borrow when you take something and will return it later.",
    aExample: "Can I borrow your pen?",
    bWhen: "Use lend when you give something to someone for a time.",
    bExample: "Please lend me your pen.",
    trap: "The direction flips: borrow me your pen mixes the two up.",
    wrong: "Can you borrow me your pen?",
    right: "Can you lend me your pen?",
    memory: "You borrow FROM someone; they lend TO you.",
  },
  {
    a: "say", b: "tell",
    difference: "Say a thing; tell a person a thing.",
    aWhen: "Use say when you speak words, without naming the listener.",
    aExample: "Say your name, please.",
    bWhen: "Use tell when you name the person who hears it: tell + person + thing.",
    bExample: "Tell me your name, please.",
    trap: "Tell needs a person after it; say does not.",
    wrong: "Please say me your name.",
    right: "Please tell me your name.",
    memory: "Tell a person; say a sentence.",
  },
  {
    a: "make", b: "do",
    difference: "Make creates something new; do performs an action or a duty.",
    aWhen: "Use make when you create or build something.",
    aExample: "Make a decision first.",
    bWhen: "Use do for homework, work and general actions.",
    bExample: "Do your homework first.",
    trap: "Learners use make for homework and do for a cake.",
    wrong: "Please make your homework now.",
    right: "Please do your homework now.",
    memory: "Make something new; do homework or work.",
  },
  {
    a: "advice", b: "advise",
    difference: "Advice is a noun; advise is a verb.",
    aWhen: "Use advice for the suggestion itself.",
    aExample: "Thank you for your advice.",
    bWhen: "Use advise when someone gives that suggestion.",
    bExample: "Please advise us today.",
    trap: "Advice with a c is the thing; advise with an s is the action.",
    wrong: "She advised me a good advice.",
    right: "She gave me good advice.",
    memory: "Advice is the thing; advise is the action.",
  },
  {
    a: "lose", b: "loose",
    difference: "Lose means not having something any more; loose means not tight.",
    aWhen: "Use lose when something is gone, or you do not win.",
    aExample: "Do not lose your keys.",
    bWhen: "Use loose when something is not tight or not fixed.",
    bExample: "This rope is loose.",
    trap: "Lose has one o and means miss; loose has two o's and means free.",
    wrong: "Do not loose your keys.",
    right: "Do not lose your keys.",
    memory: "Lose = miss it; loose = not tight.",
  },
  {
    a: "economic", b: "economical",
    difference: "Economic is about the economy; economical means saving money carefully.",
    aWhen: "Use economic for the economy of a country, a system or a plan.",
    aExample: "The economic plan helped many small shops.",
    bWhen: "Use economical when a person or a thing does not waste money.",
    bExample: "This economical car uses little fuel.",
    trap: "Learners use economical for a country's economy.",
    wrong: "The economical crisis hit the country.",
    right: "The economic crisis hit the country.",
    memory: "Economic = the economy; economical = saves money.",
  },
  {
    a: "story", b: "history",
    difference: "A story can be imagined; history is what really happened in the past.",
    aWhen: "Use story for a tale, true or imagined, told to others.",
    aExample: "Tell us a story about your trip.",
    bWhen: "Use history for real past events, and the study of them.",
    bExample: "We study history at school.",
    trap: "Learners use story for the school subject.",
    wrong: "We study story at school on Mondays.",
    right: "We study history at school on Mondays.",
    memory: "History really happened; a story may be imagined.",
  },
];
