# Contributing to VOLISH

Thanks for helping! VOLISH is plain HTML, CSS and JavaScript — no
framework, no npm. If you can edit a text file and run Python 3, you can
contribute.

## Run it

```bash
python3 tools/build.py        # check everything, generate index.html
open _site/index.html         # or double-click it — no server needed
```

## Before you open a pull request

```bash
python3 tools/check.py        # must say: check OK
python3 tools/screenshots.py  # required for visual changes (widths/themes in docs/AGENT-DESIGN.md)
```

Then test the screens you changed at phone, tablet and desktop widths in
both themes. Follow the commit style in `docs/CONVENTIONS.md`.

## Ground rules

The full rules live in one owner each — read them before changing code:

- [docs/CONVENTIONS.md](docs/CONVENTIONS.md): sources vs generated files,
  folder map, naming, code rules, testing, commit style.
- [docs/AGENT-DESIGN.md](docs/AGENT-DESIGN.md): building UI without a new
  look — existing components and tokens, page patterns, states,
  accessibility, and the Arab-identity test.
- [docs/PRODUCT.md](docs/PRODUCT.md): principles, the English-immersion
  rule (Arabic meaning in exactly four places, the Shelves catalogue
  cards included, enforced by `check.py`),
  free-forever and local-first constraints.

In short: edit sources, never generated files; tokens only; shared logic
in `app/js/core/`; the learner's data stays on their device; comments
explain why, names explain what.

## The best first contribution: a usage trap

If you teach English to Arabic speakers, you know mistakes the app doesn't
yet. Add one to `app/js/core/usage-traps.js`:

```js
["depend|dependent", "prep", "It depends of the weather.", "It depends on the weather.",
  "Always depend on — it takes on, never of, from or at.", "\\bdepend\\w*\\s+(?:of|from|at)\\b"],
```

keys · kind (prep, mix, meaning, count, with, grammar) · what learners say ·
what natives say · one line on why · a pattern that finds the mistake in a
sentence. Then run `node tools/tests/test_traps.js`: the pattern must catch your
wrong sentence, miss your right one, and leave everyday good English alone.

## Ideas that fit well

- New question types for the quiz (see `app/js/views/quiz.js → promptMarkup`)
- New print layouts (see `app/js/views/print.js`)
- More sound traps for Arabic speakers (see `app/js/core/sound-traps.js`)
- Other language pairs (only `arabic` would change — a `meaning` field is a
  good first refactor; the two-place display rule in `docs/PRODUCT.md`
  Principle 4 would apply to any successor meaning field)

Read `docs/ARCHITECTURE.md` for how the app boots and routes, and
`docs/LEARN.md` for a guided tour of the code.
