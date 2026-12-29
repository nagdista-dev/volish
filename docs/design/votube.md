# Design - VoTube

Part of [DESIGN.md](../DESIGN.md) - start there. Screen rebuild item 8
([roadmap/screen-rebuilds.md](../roadmap/screen-rebuilds.md)), rebuilt
2026-12-13. Code: `app/js/views/votube.js`, `app/css/views/votube.css`.

## Place and rules

- The Library stays the one word list. VoTube is an Explore satellite like
  Articles: in the Explore group (rail and You page), never a dock stop,
  no chrome count, never the hero stage or yellow.
- It should feel like a real video site made calm: thumbnails carry the
  frame and the words sit on the paper under them (pages, not boxes).
  No recommendations, nothing from YouTube's home page, no autoplay.
- Unwatched is a small blue dot, and the word Unwatched where a count
  helps; watched is the word Watched plus a muted thumbnail. Colour
  never carries it alone.
- Video and channel titles are remote strings: each sits in
  `<bdi dir="auto">`, so an Arabic title reads right inside English UI.

## Starter content

- The first VoTube visit seeds three lists — Podcasts, Arab, English —
  and two channels: ZAmericanEnglish (in Arab) and Learn English With TV
  Series (in English). They are ordinary local records: the learner can
  rename or remove a list, move a channel to another list, or remove the
  channel, and removing any of them never brings it back (the one-time
  `channelsSeeded` / `listsSeeded` marks stop the seed from running
  again). Seeding sends no request: the UC ids and handles are already
  resolved, and titles stay English until the first check.
- Podcasts starts empty on purpose: it is the shelf for shows the
  learner adds, not a set of guesses.
- The two channels are a starting point, not a catalog. Every other
  channel is the learner's own: Add a channel accepts a handle, a link or
  a UC id, and there is no catalog page to browse.

## The feed (`#/votube`)

- The shared page head: VoTube and its actions — Check for new videos
  (icon button) and Add channel (tonal). There is no explainer line: the
  feed says what it is. With no channels the head carries no actions;
  the empty state holds the one primary Add a channel.
- The online ask (when `votubeOnline` is `ask`) is a note strip right
  under the head, never inside it — but only once the feed has videos.
  On the first run, when no channel has been read yet, the ask becomes
  the feed body's card (heading, one line, Allow and check, Not now), so
  the screen never asks twice. After Not now, the body keeps a plain
  note with one Allow and check, not a second ask and not a dashed box.
- List chips: All, each list with its channel count, then Lists — or a
  single Make a list chip when the learner has no lists. The three
  starter lists arrive on the first visit, and more are made from Your
  channels.
- The status line: the latest check (named "Latest check", never "last
  checked" — one fresh channel must not make the rest look fresh), how
  many channels were never checked, offline, and how many channels could
  not be checked. It is a live region, so the result is announced.
- The channel strip: one scrolling row of picture doors at every
  width — All channels first, then the channels with unwatched videos,
  then the newest. Each door is the channel's 44px tile (picture, or
  its initial until the picture arrives); the name and state live in
  `title` and `aria-label`, a blue dot marks unwatched videos, and a
  small `!` marks a failed check. It reuses `.chip-row` for the
  scroll, the edge fade and the phone gutter bleed.
- Unwatched videos: every unwatched saved video of the channels in
  view, newest first, as a grid (1 column below 600, 2 from 600, 3
  from 1024), 12 at a time with Show more (focus moves to the first
  card revealed). When all are watched the shelf says so in one line.
- Watched: the watched videos, newest first, 6 at first, then 12 more
  per Show more. Coming back from a channel or a video keeps the shelves
  as long as they were, so the scroll lands on the same card.

## Video cards

- `.votube-card`: the 16:9 thumbnail (hairline border, `--r-lg`, soft
  shadow, the duration on `--surface`/`--ink` at bottom-end), then the
  words on the paper: on the feed the channel tile and name, then the
  title (2 lines), then the meta line (new dot, when, Short, Watched).
  The title link stretches over the card, so the whole card is one tap
  target with one focus ring on the card.
- `.votube-mini` (Up next): a row, the thumbnail then title, channel
  (when another channel's) and the meta line.

## Every channel (`#/votube/channels`)

- The same allow note as the feed, and the status line when that note is
  not showing, so the page is never a dead end when VoTube is off,
  undecided or offline. The head holds the title and Add channel; the
  tools row holds the search field and a Lists (or New list) chip.
- One row per channel: tile, name and @handle, its lists, state ("Latest
  2d ago", "No videos yet", "Not checked yet", or why a check failed),
  the latest video's still (from 600px; a door to that video), Retry and
  Remove. A check older than a day is named on the row ("Checked 3 days
  ago"), so a stale channel does not look current. There is no "N new":
  a feed only carries the latest videos, so that number could not say
  how many were really new.
- Adding a channel by link, @handle or UC id saves it at once on this
  device — with VoTube off or undecided too — and checks it in the
  background; a pending handle moves to its UC id once resolved, and an
  open channel page follows the move instead of saying "not found". A
  video link is resolved through YouTube's oEmbed metadata, which needs
  VoTube on: undecided asks in the sheet first, off refuses without a
  request. Tiles show the channel picture when fetched, the initial
  otherwise.

## One channel (`#/votube/channel/<id>`)

- Back to VoTube, then the channel head: a large tile, the name as the
  h1, a facts line (@handle · videos), and its actions: Lists, Check for
  new videos (icon), On YouTube (icon; the channel's own page, only for
  a UC id or a valid handle) and Remove channel (icon) at the far end.
- Videos: an h2, then filter chips with counts (All, Unwatched,
  Watched, and Shorts only when the channel has both kinds), then the
  grid. An empty filter says why and offers Show all videos. The
  filter is kept when you come back from one of the channel's videos.
- An automatic check runs on arrival when the saved answer is older than
  an hour; a check that found nothing new still counts, so the page does
  not re-fetch on every visit. A failed check says why (not found, busy,
  offline) and offers Retry only while VoTube is on.

## Checks and cache

- One check covers every channel in view: UC ids go to the worker's
  `/feeds` route in groups of eight, so thirty channels are four
  requests, not thirty. A pending @handle still resolves on its own
  because it has no UC id yet.
- On the device a channel is checked at most once an hour. Check for new
  videos and Check again ask the reader for a fresh answer; Retry checks
  now and may reuse a copy the reader already has.
- The worker keeps a good feed for six hours and treats it as fresh for
  15 minutes; after that it revalidates once. If YouTube itself fails,
  the last good copy is served instead of an error. `/feed` carries an
  ETag, so a matching conditional request ends in 304.
- A failed check is not repeated on every visit: ten minutes for an
  ordinary failure, a day for not-found, and until the next UTC day for
  the reader's daily limit. The failure stays named on screen.
- A channel picture fetched in the background comes from one `/channel`
  page hop (not `/resolve`). A miss cools down for ten minutes before
  the next background attempt, so a failed scrape does not run on every
  render: RSS carries no picture. When a saved picture stops loading,
  that exact URL is dropped and the current picture is fetched once
  that session; a manual refresh forces the same fresh read even when
  a picture is stored. `?fresh=1` makes the reader re-read the channel
  page and replace its cached answer. Offline keeps the saved URL for
  the next visit instead of clearing it. A handle lookup still keeps
  the picture its resolve answer carries.

## Watch (`#/votube/watch/<id>`)

- Back to the channel, then the player first: the facade (thumbnail and
  a play tile), nothing plays until it is pressed; then the embed
  (youtube-nocookie) with autoplay only on that press. Below 600 the
  player runs edge to edge. When a video cannot play here, or VoTube is
  off, the same 16:9 stage holds the way out (Watch on YouTube).
- The title (h1), then one row: the channel (tile, name, @handle and how
  many videos, a door to the channel) and this video's actions (Mark
  watched, Watch on YouTube).
- The description box (`--surface-2` panel): when it was posted, then
  the text; only safe http(s) links become links. Timestamps are buttons
  that restart the embed at that moment only when the player can seek;
  when VoTube is off or the video cannot play here they stay plain text
  rather than pretending to be controls. A long text opens folded to
  five lines with Show more, and unfolds when keyboard focus enters it.
- Up next: this channel's next unwatched videos (or its other recent
  ones once all are watched) with a link to all its saved videos, then
  the newest video of each other channel. Beside the video from 1024px
  (`--votube-rail-w`), two columns of rows under it from 600, one
  column below.
- Pressing play moves keyboard focus into the player, since the pressed
  facade button no longer exists. A shared watch link for a video outside
  the saved cache offers Watch on YouTube for any valid 11-character id.

## Network

- `votubeOnline` gates every check: `ask`, `on`, `off`. The owned reader
  worker (`workers/votube/`, free plan) fetches the channel's public feed;
  Settings says what it can see. Off shows only what is already saved,
  and thumbnails and channel pictures load only while it is on.
- The feed and channels screens check the channels whose saved answer is
  older than an hour on arrival (and after Allow), not only channels with
  no videos; a manual Check always refreshes everything in view. The
  worker's feed cache is 15 minutes, so an hourly check is one upstream
  read per channel at most.
- Adding by video link asks YouTube's oEmbed metadata for the uploader,
  and the watch page asks it whether a video can embed. Settings names
  both calls next to the reader. Off sends nothing.
- A channel page opened on a pending `p@handle` address follows the store
  when the handle resolves to its UC id, replacing the address, so a
  successful check never lands on "Channel not found".
