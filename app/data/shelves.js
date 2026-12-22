/* app/data/shelves.js — the Shelves catalogue (window.VS_SHELVES).
   ------------------------------------------------------------------
   Ready-made word shelves a learner browses and adds from (views/
   shelves.js, logic in core/shelves.js): curated complete cards by
   CEFR level, exam (IELTS Academic core) and collection (idioms and
   phrases). This file is data, not the learner's library: nothing
   here reaches a word list until the learner adds it, and then it is
   an ordinary library word carrying the shelf's name as a tag.

   One entry shape for every word (the starters.js shape, so a shelf
   card and a library card carry the same detail):
     word, sense (1-4 words), type, level (A1-C2), ipa, arabic,
     definition, example, memory, mistake {wrong,right,why}, goes []

   The Arabic is deliberately clear Modern Standard Arabic (فصحى
   قريبة) every learner understands, in one wording for everyone —
   the dialect setting never rewrites the catalogue; after adding,
   the learner edits the meaning in the Library like any own word
   (D-019 as amended 2026-12-22).

   Authoring rules (tools/check.py → check_shelves enforces the shape):
   definitions, examples and glosses are original text in the
   starters voice; word selection is informed by the bundled
   frequency list and CEFR levels, never copied from published
   IELTS/TOEFL/Oxford lists (those names are labels only).

   Shelves arrive one reviewed increment at a time (A1 essentials
   first); an empty catalogue is the honest state between increments. */
window.VS_SHELVES = [];
