# Word of the Day — spec (2026-12-15)

> **Archived 2026-12-29.** Executed against the code of its day; current decisions live in docs/DECISIONS.md. Do not execute steps against current code without re-audit.

Frozen decisions from the founder discussion in the 2026-12-15 sessions
(ses_d8683b4c4ffeMDLNm0OqWZdBd0 and ses_d862c0dbfffeo7fH4rj1jGhHte). The
founder delegated final calls, so this spec records the settled choices;
implementation follows it.

## What it is

One new English word every day, shown outside the learner's library on
Home, under the stage. The learner may add it to their library and study
it like any word added on the Add page. It is suggestion content, never a
shipped word list and never forced into the library or the plan.

## Source (free, no key, no account, browser-callable)

1. **Wiktionary Word of the Day** via the MediaWiki featured feed
   (`action=featuredfeed&feed=wotd&origin=*`, RSS/XML — the `origin=*`
   parameter is what enables CORS in the browser): the day's word (in
   the description's title span, not the item title), part of speech,
   English definitions, and the entry link (the anchor inside the
   description; the item link is only the FeedItem page). Licence
   CC BY-SA 4.0 — visible attribution + licence link in the card is
   mandatory. Older feed shapes fall back to the sanitized item
   title/link only when the span/anchor are absent.
2. **FreeDictionaryAPI.com** (`/api/v1/entries/en/{word}`): IPA and an
   example when available. No example/IPA is invented when absent.
3. **Tatoeba** (already used for "More examples"): example fallback only,
   with the sentence's own licence credited.

The feed publishes at 00:00 GMT; the newest item by `pubDate` (UTC) is
today's word for every learner. Provenance is recorded on the saved word
(`source: "Word of the day"`).

## Behaviour

- Home card below the stage, shown even with an empty library; the stage
  CTA stays Home's one primary action. No new navigation stop.
- English only (D-019 unchanged): word, part of speech, IPA when known,
  English definition, example when known, attribution line. No Arabic on
  the card; the saved word's Arabic starts empty for the learner (the
  normal Auto-fill may fill empty fields afterwards, as for any word).
- **Add to my words** saves the full record through the normal add path:
  it enters Learn and counts toward the daily new-words limit and goal
  like any added word. A quieter **Keep in wallet** action saves it for
  later through the normal wallet seam instead — into a dedicated
  "Word of the day" wallet folder, created on first keep — without joining the
  library or its daily limits. After adding, the button becomes
  **Study now** (the word page). If the word is already in the library, the card shows Study now.
- The fetched card is cached on the device keyed by its UTC date after
  the first successful load that day; reopening offline shows the cache.
- First open of a day while offline: a calm "Today's word needs a
  connection" line with Retry; the rest of Home is unaffected.
- Settings → Online helpers gains a **Word of the day** switch, on by
  default. Off: no fetch, no card. It sends only the day's word (for the
  IPA/example lookups); no account, no key, no tracking.
- Once added, the word is a normal library word stored on the device and
  works fully offline.

## Scope ruling

The out-of-scope line bans shipped/bundled word lists beyond the 30
starter cards. Word of the Day ships no list: one word a day is fetched
live from a free external source, on request, behind a switch. This is
the recorded carve-out (see DECISIONS.md, 2026-12-15) and an explicit
exception to the ROADMAP Gate 1 ordering ("no new features"), taken with
the full build/check/screenshot discipline instead of a waiver of it.
