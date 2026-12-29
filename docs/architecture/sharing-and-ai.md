# Architecture - Sharing, words and AI

Part of [ARCHITECTURE.md](../ARCHITECTURE.md) - start there.

## Sharing words with a friend (core/share.js, views/share.js)

`VS.share.encode({ title, from, note, keys, words })` packs a list as rows of
values (`k` names the fields: a d e p l i c), deflate-raw + base64url, marked
`z.` (or `u.` where CompressionStream is missing); `VS.share.link(payload)`
puts it after `#/shared?d=`, so no server ever receives it. `decode` throws
`broken` (a cut link), `old-browser` or `version`. `#/share` builds the
payload a moment after each change and paints the send panel in place;
`#/shared` adds through `VS.saveWords` (views/import.js: Auto-fill, pocket
clean-up) or keeps them in the pocket (`walletAdd(…, "shared", arabic)`).
Limits: 200 words a link, a QR while the link is ≤ 1,800 characters.
## Moving between devices (views/transfer.js)

`store.exportJSON()` → deflate (`CompressionStream`) → base64 → frames of
600 characters (900 for big libraries): `VS1:<session>:<z|u>:<part>:<parts>:<data>`.
The sender loops the frames as QR codes (assets/vendor/qrcode.js); the
receiver reads them from the camera (`BarcodeDetector` where it exists,
assets/vendor/jsQR.js otherwise), in any order, then `store.mergeJSON`.
## The learner's words

`VS.store.saveUserWords(words)` adds them to `state.library` and returns
`{ added, skipped, needsArabic }`. The rule is **one English word per Arabic
meaning**: `VS.arKey` removes diacritics and tatweel, unifies alef/ya/ta-marbuta,
drops punctuation, collapses spaces and a leading `ال`, so "البنك." and "بنك"
match. The first meaning keeps the base id (`bank`); every further meaning gets
a hidden, stable `variant` (`bank~بنك`, id `bank~ضفه`) that is never shown in
the interface. Same word + same Arabic meaning is `skipped`; same word with no
Arabic on the new row is `needsArabic`; same word + a different Arabic meaning
is added as a variant.

Only the fields the learner gave are stored; `core/autofill.js` fills the empty
ones later with `store.fillUserWord` — never overwriting (the only exception: a
capital the dictionary proves, "wednesday" → "Wednesday", which keeps the id).
Words added offline keep `auto: "todo"` and are filled when the app is next
online. `editUserWord` returns `{ id, variant }` after a change, or an error
(`duplicate`, `needsArabic`); it moves progress, notes and tags when the id
changes. `deleteUserWords` / `resetWords` work on any list (the library's
actions).

`VS.parseTags` splits on `, ; ، #`, trims, removes repeats and caps at 12.
Tags are stored on the word, shown in its open row, and edited in the same
form as its other fields. A word can carry as many tags as the learner wants.
## Adding words with AI (`views/import.js`, `views/import-ai.js`, `core/ai-prompt.js`, `views/shared.js`)

The "With AI" chapter is a four-step checklist on one sheet. A quiet progress
bar of four segments (`is-done`, `is-current`) and a "Step n of 4" caption sit
at the top; `st.ai.step` (1–4) is the only state and only that step's
`.ai-panel` is unhidden. The source segmented control above the card picks
what the AI starts from — **Words**, **Topic** or **Arabic** — and each mode
keeps its own draft slot, so switching never loses work.

`showStep(n, { note, focus })` is the single mover: it updates
`#aiFlow`'s `data-ai-step`, the progress segments, the caption, the panels,
the live region, and focus (`title`, `words`, `paste` or `review`). Each
panel after step 1 ends with a quiet Back link. Copy or open calls
`showStep(3, { focus: "paste" })`; a paste that parses at least one row calls
`showStep(4, { focus: "review" })`; typing never moves. Step 4 focuses the
tags field and scrolls the review bar to the start, so the rows are not under
the fixed Add bar. A pocket **Make with AI** handoff arrives with its words (or Arabic) already
filled, so `takeWalletDraft` lands it straight on step 2 — no Next first; the level picker above
the flow stays reachable when the profile is not set yet, with the ask buttons waiting behind
their hint. Step 1 values live in `st.ai` (`words`, `topic`, `ar`,
`count`, `mode`).

The ask row is shared: **ChatGPT**, **Claude** and **Copy prompt**
(`VS.aiAsk`, the same component in the "Fill it in with AI" panel).
ChatGPT and Claude open with the prompt already typed; Copy is for Gemini or
any other chat. The prompt asks for one block per word — or two blocks for one
English word with two common meanings, each with its own Arabic — carrying
`sense`, `arabic`, `definition`, `example`, `type`, `level`, `ipa`, synonyms,
antonyms, word partners, a memory hook and an optional mistake (tags are the
learner's own, entered on the review step). `VS.parseAiWords` reads it whether the AI answers with labelled lines, a table
or JSON. The learner can then edit each row or untick one; the batch tags
field above the rows merges into every added word.

**The prompt is rebuilt at send time from the learner's saved level and
dialect** (`cardLines()`/`answerShape()` in `core/ai-prompt.js`, called by every
builder on every click — never cached at page load, which once froze the
first dialect a learner ever picked into every later prompt). Each CEFR level
carries countable rules — definition and example word caps, allowed grammar,
"every word easier than the headword" — repeated inside the template lines
themselves, and `VS.parseAiWord` enforces a hard per-level example ceiling
(prompt cap plus two words of slack) when the answer is read back. The
`arabic:` line demands the learner's everyday spoken variety (voice-note
Arabic, anchored by three spoken function words for the major dialects),
never news fusha, unless the learner chose Modern Standard Arabic; the
topic prompt additionally caps the *chosen words* at the learner's level.
The pairs prompt (`views/pairs.js`) reuses the same learner and dialect
lines. `tools/tests/test_ai_prompt.js` (run by `tools/check.py`)
pins the rebuild-at-send behaviour.
The review marks each row **Ready**, **Another meaning**, **In your library**
or **Needs Arabic** using the same Arabic-aware duplicate rule as the store; a
blocked row cannot be added. Nothing is saved until **Add N**.

**English learning content.** Every field the AI writes is English except
`arabic`, the one meaning line; `memory` and the mistake's `why` are English
too. The prompt says so in `cardLines()` and the line above them. The word
page renders the hook in its `Remember` row and the recall schedule in the
memory band at the foot of the sheet, one hairline per row; the Remember
row appears only when a hook exists.
Both the hook and each mistake reason carry `data-sentence`, `data-source` and
`data-kind` and pass `VS.ui.mixed(text, { tap: true })`, so every English word
opens the same lookup page for on-demand English meaning and **Keep in
pocket**. Old stored hooks and reasons (the learner's own earlier text) are
left exactly as stored — the learner regenerates
them with the AI — and still render through the mixed-direction helper.

A closed row is one line: `views/shared.js` adds the full text as a `title`,
and `views/library.css` clips the headword and the Arabic with an ellipsis.
Opening the `<details>` switches both to normal wrapping, so the full meaning
is readable on a phone; `views/import.js` applies the same single-line rule to
"Just added" rows. There is no `is-long` branch — one rule at every width.

**Add N** ends the review: inline below the rows on a wide screen, and a
compact bar fixed above the dock below 1024px (the review reserves its height).
The button is disabled at zero and says **Add words** then. After a
successful save the view sets `location.hash = "#/library?added=today"`,
the library scrolls to its list on entry, and `VS.celebrateAdded` marks the
new rows, so the library is the next thing the learner sees. `app.js`'s `nudgeWanted()` reads `#aiFlow`'s `data-ai-step` and
suppresses the install sheet while the wizard is past step 1; `showStep` also
removes a sheet that is already open.
### Ask here (BYOK) failure handling

"Ask here" (`core/ai-prompt.js`, runner in `views/shared.js`
`VS.aiRunHere`) is one OpenAI-compatible path for every provider
preset (DeepSeek, OpenAI, OpenRouter, Gemini, Groq) plus Custom.
Settings holds one key (never exported, never logged), one provider,
and a per-provider memory of model+address (`aiProviderPrefs`, no
key) so switching provider and back never loses a hand-typed model.
The 2026-12-21 reliability ruling (see DECISIONS) pins how failures
behave; the matrix below is the contract tests and manual QA check.

| Scenario | Handling |
| --- | --- |
| Switch off / no key / custom base or model empty | `notconfigured` names the exact missing pieces (`VS.aiMissingText`), not just "add your key" |
| Address pasted as the full endpoint, schemeless, or Gemini native without `/openai/` | `normalizeBaseUrl` repairs it visibly in the field |
| Gemini `/models` ids carry a `models/` prefix the chat endpoint rejects | ids normalised (list, comparison, wire) for Gemini only |
| Saved model retired/renamed/typo (real 404, or a 400 whose message says not found) | Heal once to a carried model in curated preset order — free/cheap first, then a `:free` variant — never an arbitrary first-of-list and never a silent paid upgrade. The switch is saved **and announced** (`onSwitch` in Ask here; `switchedFrom/To` from Test connection). Opening Settings never rewrites the saved model; it only fills suggestions and hints when the saved name is absent from the live list |
| `/models` unreachable, 404/405, empty, or full of non-chat models | Suggestions fall back to the preset; the model field is free text with a datalist for every provider, so any name can be typed regardless |
| Provider rejects the stream, answers empty, or closes without a trailing newline | One non-stream retry; the SSE buffer is flushed at close; `delta.content` string-or-parts is read, `reasoning_content` ignored |
| Offline (`navigator.onLine === false`) | `offline` — the only case given that word |
| Fetch TypeError (CORS, blocker, DNS, VPN, local-origin refusal, mixed content) | `network`: names the unreachable provider with a next step; the Copy/Open doors always remain |
| Slow/hanging provider, incl. the 120 s Ask deadline | `timeout`, distinct from the learner tapping Stop (`aborted`); a partial streamed answer stays in the box as a draft, and surfaces save drafts during streaming instead of only on completion |
| 401/403 key refused, expired, referrer-restricted, project/billing gated | `auth` + the provider's capped `error.message` shown in the status line |
| 402 balance / quota exhausted | `balance`/`rate` + provider detail; no substitution to another paid model |
| 429 free-tier rate limits (per project/model, per-day `:free` caps) | `rate` + detail; one heal retry at most, never a retry loop |
| 400 context length (many words / long notes on a small model) | `context`: fewer words or a bigger model |
| Safety refusal (empty choices + `promptFeedback`) | `refused` with the block reason from the provider body |
| 5xx / unsupported region | `server` + detail, try again later; no healing |
| Backup restored on a new device | Key is stripped by design (`exportJSON`); provider/model/prefs ride along, and `notconfigured` then asks only for the key |

Preset model lists are ordered cheapest/free first and re-verified
against each provider's deprecation page whenever they are touched
(Gemini 2.0 shut 2026-06-01; DeepSeek legacy names discontinued
2026-07-24; Groq free-tier Llama 3.x shut 2026-08-16; OpenAI GPT-4o
family retiring 2027-01-14). A provider may still reroute an alias
name server-side (e.g. `deepseek-flash` tracking the newest Flash);
that substitution is the provider's, not VOLISH's, and cannot be
announced from here. Every models/test fetch carries a 15 s deadline;
the test ping asks for 16 tokens so thinking models are not failed
for an empty one-token answer.

## Installable app (PWA)

`manifest.webmanifest` names the app and its icons (`tools/build_icons.py`
renders them from `app/favicon.svg`). `tools/build.py` writes `sw.js` from
`app/sw.template.js` with the exact list of files to keep offline, fonts
and the PDF maker included. Pages load network-first;
versioned styles and scripts load cache-first. The service worker only runs
over http(s); opened as a file the app works without it. While the app runs
uninstalled in a browser on a phone or tablet, a non-modal install nudge
sits above the dock (`shell-install.js`). It offers a native Install action
only when the browser supplies a prompt; on iPhone and iPad it explains
Share → Add to Home Screen. Later or a horizontal swipe snoozes the nudge
for 24 hours without changing Settings' install row. The nudge yields when
a notice or task owns the foot, and does not appear on large fine-pointer
screens or in the installed app.
