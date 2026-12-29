# Design - Shadowing room

Part of [DESIGN.md](../DESIGN.md) - start there. Code:
`app/js/views/shadow.js`, `app/css/views/shadow.css`,
`app/js/core/captions.js`, `app/js/core/shadow-player.js`,
`app/js/core/store-shadow.js`. Decision: DECISIONS 2026-12-22
(Shadowing room ruling).

## Place and rules

- An Explore satellite like VoTube and Courses: in the Explore group
  (rail and You page, `repeat` icon), never a dock stop; the You dock
  stop parents it below 1024px, exactly as VoTube.
- Operate surface: the video on the paper, the current chunk as the
  lesson sheet under it. By this page's choice the stage shapes mirror the
  VoTube facade/16:9 box/way-out panel, transport reuses `.btn`,
  `.chip` and `.seg`, and every value is a token.
- The page head is the title (the video's own title in `<bdi
  dir="auto">`, else "Shadowing room"); the line under it is live
  status only (chunk position, or which saved-subtitle note applies).
- English captions only. A tapped word's meaning opens the existing
  lookup page (D-019 is untouched); there is no Arabic caption layer.

## The shelf (`#/shadow`)

- One primary action: paste a YouTube link (any watch/shorts/youtu.be
  shape `VS.votube.parseInput` accepts as a video) and Open room.
- Saved rooms are rows, not a dashboard: thumbnail (only built when
  captions are on — the VoTube `canThumb` rule), title, and one meta
  line (chunk position · date). Remove asks through the shared
  confirm sheet. An empty shelf says so plainly under the form.

## One room (`#/shadow/<video id>`)

- Mobile-first single column: stage, chunk sheet, transport,
  controls, transcript. From 1024px the transcript takes the right
  rail (`--shadow-rail-w`, the VoTube rail token pattern) and the
  list grows taller; the sheet column keeps its measure.
- Nothing plays until the facade is tapped. After that the page is
  never re-rendered while the player lives: the tick and every
  action update their own nodes (sheet words, progress hairline,
  transcript current row, button pressed states), so focus and the
  iframe survive. Leaving the room destroys the player and saves
  progress.
- Chunk sheet: the current chunk in the word face
  (`--text-2xl`, `--lh-word`), every word a tap target in the
  standing tap-word style (hairline underline is the invitation).
  The progress hairline is a `scaleX` transform in `--brand-fill`;
  yellow (`--mark`) means the one selected word only. Words before
  a tapped-word loop start sit dimmed in `--ink-3`.
- Tap a word: the video restarts 0.2s before that word, the word
  selects (chip with Look up + clear), and Repeat mode engages with
  the loop re-cut from the word. Long-press or the chip's Look up
  pauses and opens `#/lookup` with the chunk as the sentence;
  Back returns to the paused chunk.
- Transcript: a windowed list (±15 chunks around the current one,
  Show earlier/later extend by 30) so a two-hour video never puts
  a thousand rows in the DOM. Current row is `--surface-2` plus
  weight — never colour alone; done rows carry a check, scored
  rows their best %. Auto-follow scrolls the current row in;
  a manual scroll turns follow off and offers "Follow the voice".
  Hide subtitles covers sheet and row text (`visibility: hidden`)
  while layout and times stay.

## Modes and Say it

- Listen: continuous play, chunk follows the player time.
  Repeat: play the loop, pause at its end, count the gap
  (0/2/4s), replay ×1/×2/×3/×5, then "Your turn — say it".
  Shadow along: continuous at the chosen speed (≤1×).
  One primary action per state; Next chunk is the step after a
  finished loop. Speeds, loop, gap, mode, hide, done, reps and
  best scores persist per room (`shadowProgress`, debounced).
- Say it pauses the video and listens (browser speech recognition
  under the Speak setting, with the Speak disclosure line in the
  room). The heard line prints verbatim; target words are marked
  right (`--good` + check) or missed (`--bad` + underline);
  music symbols skip. Best-of-guesses scoring, unlimited tries,
  a miss is never graded. Where recognition is unavailable the
  same button records on-device instead (never uploaded, discarded
  on leave) and plays it back beside the chunk.
- Keyboard: `Space` mode-aware play, `←`/`→` previous/next chunk,
  `R` replay, `H` hide — ignored while typing. Reduced motion:
  instant scrolls, static countdown numerals, no progress
  transition. Forced colours: the progress hairline, selected
  word and current row take `Highlight` outlines/fills.

## States (never a dead end)

Loading is a status line, never a spinner. Captions ask-first is an
Allow/Not now panel (Allow writes the setting). Off, no-captions,
too-long, quota, offline and failed each say what happened in one
line and offer the way onward: Try again, Open Settings, add your
own .srt/.vtt, or Watch on YouTube. With a saved transcript the
room always opens on it and notes when a refresh could not happen.
An unembeddable video or a dead player API lands on the VoTube
way-out panel shape.
