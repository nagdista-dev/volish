# Design - The Backup & move page

Part of [DESIGN.md](../DESIGN.md) - start there. Written when the page
was rebuilt (screen rebuild item 11, 2026-12-13).

### Backup & move (`#/backup`)

- The job: a learner always knows where their words are, how to keep a
  copy, how to bring it back and how to move it. The page answers those
  questions in that order, on the standard `.page` frame and the shared
  page head (title alone; the On this device sheet carries the local-first
  facts). No head actions: the one primary is Save backup file.
- **On this device** is the sheet at the top: where the data is
  (this browser only; another browser starts empty; clearing site data
  erases it), four facts as label-over-value (Words, Studied, Notes,
  Last backup), and Save backup file with the file name it writes under
  it. With no backup yet, or one 14 days old or more, one line on the
  teacher's-note surface (`--note-*`, never the memory yellow) says so
  and why. From 1200px this card is the sticky right rail at Home's rail
  width, so Save stays in reach; below that it leads the page.
- **Restore a backup** has one way in, Choose a backup file. The file is
  read first (`VS.backup.describe`, core/backup.js) and shown in a card:
  its name, the day it was saved, its words, studied words and notes.
  Merge and Replace then sit side by side from 600px, each with one
  sentence on what it does; Replace keeps the red-quiet button and still
  asks in `.confirm`. Cancel clears the file. A file that is not a
  VOLISH backup shows that in the same card (`role="alert"`) with Choose
  another file. Nothing on the device changes before Merge or Replace;
  the merge and replace themselves are unchanged.
- **Move to another device** names both ways (send the backup file and
  restore it there, or the moving QR code) and embeds the shared QR sheet
  (views/transfer.js). The QR choices are rows inside that one sheet, not
  sheets in a sheet. The QR error's "Use a backup file" lands on On this
  device (`#/backup?section=keep`).
- **Your words as a spreadsheet** says a spreadsheet carries words, not
  the rest of the progress, then two ruled rows on the page (no box):
  Export words (All words / Studied, Download CSV, Copy as table, the
  word count in the sentence) and Import words (Choose a file, Sample
  table). Text left and actions right from 1024px.
- Start over stays the quiet strip at the end; the Print & PDF link
  follows it.
- `#/backup?section=keep|restore|move|sheet` scrolls to and focuses that
  section's heading once per visit (`#/transfer` lands on `move`). After
  a file is read, focus moves to its name (or to Choose another file).
- Phone: facts 2 × 2, every action full width. Light and Night use the
  token layer only.
