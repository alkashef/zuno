// @ts-check
/** @module release-fixtures Invented release note and storage for controller tests (DEC-041). */

/** @typedef {import("../../src/domain/release-note.js").ReleaseRecord} ReleaseRecord */

/** The invented note the controller tests pass. */
/** @type {import("../../src/domain/release-note.js").ReleaseNote} */
export const fakeNote = Object.freeze({
  id: "2030-01-01",
  summary: "An invented summary",
  changes: Object.freeze(["First invented change.", "Second invented change."]),
});

/**
 * @param {ReleaseRecord | null} [saved] The record the fake storage starts with.
 * @returns {{ load: () => ReleaseRecord | null, save: (record: ReleaseRecord) => void, saves: ReleaseRecord[] }}
 *   A fake release storage that keeps what is saved.
 */
export function fakeReleaseStorage(saved = null) {
  /** @type {ReleaseRecord[]} */
  const saves = [];
  let held = saved;
  return {
    load: () => held,
    save(record) {
      held = record;
      saves.push(record);
    },
    saves,
  };
}
