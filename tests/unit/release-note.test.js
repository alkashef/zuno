// @ts-check
/** @module release-note.test Unit tests of domain/release-note.js (REL-001, REL-002, REL-005, EX-043, DEC-041). */
import assert from "node:assert/strict";
import { test } from "node:test";

import {
  currentReleaseNote,
  isClosed,
  parseReleaseRecord,
  readReleaseNote,
} from "../../src/domain/release-note.js";

const valid = { id: "2030-01-01", summary: "One line", changes: ["A change."] };

test("test_rel_001_the_committed_note_has_an_id_a_one_line_summary_and_changes", () => {
  const note = currentReleaseNote();
  assert.match(note.id, /^\d{4}-\d{2}-\d{2}(-\d+)?$/);
  assert.equal(note.summary, "12-hour or 24-hour time");
  assert.deepEqual(note.changes, [
    "Choose 12-hour or 24-hour time in Settings.",
    "Press the pin on a place's card to make it the first place.",
    "Press Now to bring the time marker back to the current time.",
  ]);
});

test("test_rel_001_a_note_missing_its_id_summary_or_changes_is_refused", () => {
  assert.deepEqual(readReleaseNote(valid), valid);
  assert.throws(() => readReleaseNote({ ...valid, id: "" }), TypeError);
  assert.throws(() => readReleaseNote({ ...valid, summary: " " }), TypeError);
  assert.throws(() => readReleaseNote({ ...valid, changes: [] }), TypeError);
  assert.throws(() => readReleaseNote({ ...valid, changes: ["ok", ""] }), TypeError);
  assert.throws(() => readReleaseNote({ id: "x", summary: "y" }), TypeError);
  assert.throws(() => readReleaseNote(null), TypeError);
});

test("test_rel_001_a_summary_of_two_lines_is_refused", () => {
  assert.throws(() => readReleaseNote({ ...valid, summary: "One\nTwo" }), TypeError);
});

test("test_rel_005_a_stored_record_that_is_not_valid_reads_as_none", () => {
  assert.deepEqual(parseReleaseRecord({ version: 1, closedId: "2030-01-01" }), {
    version: 1,
    closedId: "2030-01-01",
  });
  assert.equal(parseReleaseRecord(null), null);
  assert.equal(parseReleaseRecord("text"), null);
  assert.equal(parseReleaseRecord({ version: 2, closedId: "x" }), null);
  assert.equal(parseReleaseRecord({ version: 1, closedId: "" }), null);
  assert.equal(parseReleaseRecord({ version: 1 }), null);
});

test("test_rel_002_a_record_closes_only_the_release_it_names_ex_043", () => {
  const record = { version: /** @type {const} */ (1), closedId: "2030-01-01" };
  assert.equal(isClosed(record, valid), true);
  assert.equal(isClosed(record, { ...valid, id: "2030-02-01" }), false);
  assert.equal(isClosed(null, valid), false);
});
