// @ts-check
/**
 * @module data/release-note
 * The note of the latest release, built into the page (REL-001, DEC-041). Data only: the page reads
 * it through domain/release-note.js. A new `id` (the release's date, `YYYY-MM-DD`, with `-2` and so
 * on for a later release of that day) shows the notice again; a corrected typo keeps the `id`.
 */
export const releaseNote = Object.freeze({
  id: "2026-11-30",
  summary: "12-hour or 24-hour time",
  changes: Object.freeze([
    "Choose 12-hour or 24-hour time in Settings.",
    "Press the pin on a place's card to make it the first place.",
    "Press Now to bring the time marker back to the current time.",
  ]),
});
