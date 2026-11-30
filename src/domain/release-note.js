// @ts-check
/**
 * @module domain/release-note
 * The release note and the record of the closed notice (REL-001, REL-002, REL-005, EX-043, DEC-041):
 * checks the note, validates the stored record and tells whether the record closed the note. It is
 * the only reader of data/release-note.js. It saves nothing and draws nothing (the controller and
 * the views do).
 */
import { releaseNote } from "../../data/release-note.js";

/**
 * @typedef {object} ReleaseNote
 * @property {string} id Not empty; new for each release.
 * @property {string} summary Not empty, one line.
 * @property {readonly string[]} changes One or more texts.
 */

/**
 * @typedef {object} ReleaseRecord
 * @property {1} version
 * @property {string} closedId The `id` of the note the user closed.
 */

/**
 * @param {unknown} value
 * @returns {value is string} Whether it is a string with some text.
 */
function isText(value) {
  return typeof value === "string" && value.trim() !== "";
}

/**
 * Checks a release note.
 * @param {unknown} value
 * @returns {ReleaseNote} The note.
 * @throws {TypeError} For an empty `id`, a summary that is empty or holds a line break, or no
 *   changes (or a change that is not text).
 */
export function readReleaseNote(value) {
  const note = /** @type {Record<string, unknown>} */ (value ?? {});
  const { id, summary, changes } = note;
  if (!isText(id)) throw new TypeError("The release note has no id");
  if (!isText(summary) || /[\r\n]/.test(summary)) {
    throw new TypeError("The release note's summary must be one line of text");
  }
  if (!Array.isArray(changes) || changes.length === 0 || !changes.every(isText)) {
    throw new TypeError("The release note must list one or more changes");
  }
  return { id, summary, changes: [...changes] };
}

/** @returns {ReleaseNote} The note committed in data/release-note.js, checked. */
export function currentReleaseNote() {
  return readReleaseNote(releaseNote);
}

/**
 * @param {unknown} value A stored value.
 * @returns {ReleaseRecord | null} The record, or `null` when it is not a valid version 1 record.
 */
export function parseReleaseRecord(value) {
  if (typeof value !== "object" || value === null) return null;
  const record = /** @type {Record<string, unknown>} */ (value);
  if (record.version !== 1 || !isText(record.closedId)) return null;
  return { version: 1, closedId: record.closedId };
}

/**
 * @param {ReleaseRecord | null} record
 * @param {ReleaseNote} note
 * @returns {boolean} Whether the record closed the release with this note's `id` (EX-043).
 */
export function isClosed(record, note) {
  return record !== null && record.closedId === note.id;
}
