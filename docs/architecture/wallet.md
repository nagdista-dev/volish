# Architecture - Pocket (formerly Wallet)

Part of [ARCHITECTURE.md](../ARCHITECTURE.md) - start there.

## The pocket (`core/store.js`, `views/wallet.js`)

`state.wallet` is a list of `{ id, word, sentence, source, kind?, arabic?,
definition?, folder, added }`, newest last, capped at 300. `state.walletFolders` is
`[{ id, name }]`, built-ins first (`general`, `shared`). `walletAdd(word,
sentence, source, kind, arabic, folder)` refuses a word already in the library
and reports a duplicate; the folder defaults to `shared` for a shared word and
`general` otherwise; the stored Arabic may come from the learner (typed Arabic, or the
gloss on a word card) or silently from auto-fill senses after an English word is typed
(the slip displays the English definition, not that stored Arabic).
`walletRemove` returns the entry for Undo; `walletClear(folderId)` returns
everything removed from the whole pocket or one folder. `walletSetFolder` moves
one entry and returns `{ from }` for Undo. `walletFolderCreate`,
`walletFolderRename` and `walletFolderDelete` return `{ ok, folder }` or
`{ ok: false, error }`; deleting moves the folder's words to General.
`normalizeWallet` migrates old saves (shared → Shared, everything else →
General), adds missing built-ins, falls back from unknown ids, and enforces the
name rules. Adding a pocket word to the library removes it from the pocket
(`views/import.js`). The pocket is content, so **Reset progress** keeps it and
its folders and **Start over** returns them to General + Shared; `exportJSON`
includes both and `mergeJSON` joins folders by id then case-insensitive name,
remaps incoming entries and unions words by id, skipping words now in the
library.

The pocket is reached from the dock (fourth stop) and from the rail's
Your words group (with its count). Progress lives on the You page's
Plan group; Paths too.
`VS.walletCapture`
is the one capture path shared by the pocket's pocket and Home's compact box:
it keeps typed Arabic as the entry itself (English comes later through Make
with AI or Add now, which opens the From-Arabic picker in the Add flow),
refuses words already in the library or the pocket (with a toast that names
the folder), plays the pop, offers Undo, and for a typed English word looks
up its English definition afterwards via auto-fill `senses()` (Auto-fill on
and online only) — storing the definition for the slip and the sense's
Arabic silently for the later word card. The pocket's search appears from
two entries, and its doors hand a word to Add through `VS.walletDraft`: `{ ai: true, items, tag }` opens
Add → With AI straight on the Ask step with the words typed and their sentences and Arabic in
`st.ai.ctx`, so `VS.aiPrompt` / `VS.aiPromptMany` carry them ("use THAT
meaning") and each added row keeps its `context`, `source` and (when missing)
its pocket `arabic`; a folder batch also sets the visible batch tag and offers
a **Study** toast after adding. `{ word, context, source, arabic }` opens the
Add form. There is no sixth tab.

The page keeps the selected folder in the address (`#/pocket?folder=film`).
`views/wallet.js` validates it on `start()` and again in `render()`; an unknown
id falls back to All and the address is cleaned. Chips are links; the header,
keep-line destination, search, no-results line, bulk AI, first-time page and
Clear all read from `snapshot()`, which returns the whole pocket, the selected
folder's list and per-folder counts from one read. The folder sheet and move
sheet are body-level native dialogs so a re-render behind them does not close
them; the folder sheet stays open while `VS.confirm` deletes a folder.

**The page (rebuilt 2026-12-13, screen rebuild item 6).** `render()` draws
the shared page head, the keep line (`.card.wallet-keep`), the folder
`.chip-row`, then `.wallet-slips`: the tools (`.wallet-tools`: search, the
`data-wallet-qf` Show select, the `data-wallet-sort` Sort select and the
Select toggle) only when the folder holds two words or more, the ruled
`ol.wallet-slip-list`, the no-match line, the bulk bar in select mode, and
`.wallet-end` with Clear. With fewer than two words the Show filter resets
to All and select mode closes, so no hidden filter can hide the only word.
Native controls (Show, Sort, Saves to, ticks) go through one delegated
`change` listener that re-renders and puts focus back.

**The slip.** `slip(e)` renders one `<li class="wallet-slip">`: in select
mode a tick label first; then `.wallet-slip-body` — `.wallet-slip-head`
(the word as an `h3`, the shared speaker for English), `.wallet-def` (the
English definition, no label) or, for an Arabic word, `.wallet-next`; the
kept sentence as a serif margin quote (`wallet-sentence`) with the word
marked; one `.wallet-meta` line with the folder as a quiet text button
(`wallet-folder-tag`, opens the move sheet), the source lead and the day.
Outside select mode `.wallet-actions` follows: Add to words and Make with AI
for English, one Find the English door for Arabic (both doors opened From
Arabic), and a quiet remove. The English definition can arrive after the
slip is painted (auto-fill); `paintDefinition()` replaces the text or
inserts `.wallet-def` after the head. The move sheet title and the remove
confirm use `VS.cap(e.word)`, matching the headword. A word kept from a
definition, a memory hook or a mistake reason stores that `kind` and the
source word; `sourceLead` turns it into the meta line's lead (`From the
memory hook for …`, `From a mistake to avoid for …`) and the same lead
travels into the Add form.

**Select mode.** `st.selecting` (in memory, reset on leave and on a folder
change) shows the ticks and the bulk bar; the bar's actions are disabled
until something is ticked, and every bulk action ends the mode. Bulk Add
is one `VS.saveWords` batch with one Undo; bulk AI caps the batch at 30
before the Arabic/English split.

**Clear.** `Clear pocket` / `Clear this folder` is a `btn-danger-quiet` with
a trash icon in `.wallet-end` below the list, beside the line that says the
pocket is saved on this device and in the backup; it opens `VS.confirm`
(whose title names the whole pocket or the folder) and the toast offers
Undo through `walletRestore`. The folder sheet's rows are unruled: spacing,
a hover fill and an 8px radius carry the grouping.

Home's compact add box (`data-capture="pocket"`) routes its submit to
`VS.walletCapture` and names the current General folder; a pasted English
sentence of five or more words still opens Add → From text, checked after
Arabic. The empty library offers Add a word, or five complete starter cards
for the current level. The pocket count in the note and the bar comes from the
same `state.wallet`; the tab badge stays global while the chips show each
folder's count.
