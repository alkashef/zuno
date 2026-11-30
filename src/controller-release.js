// @ts-check
/**
 * @module controller-release
 * The workflows of the release notice (REL-002 to REL-005, EX-043, DEC-041, DEC-022): `openNotice`
 * decides on `open` whether the notice shows, and the handlers of `toggleReleaseList` and
 * `closeReleaseNotice` open and close its list and save that the user closed the release. It keeps
 * no state (controller.js does) and never saves the settings. Only controller.js imports it.
 */
import { isClosed } from "./domain/release-note.js";

/** @typedef {import("./domain/release-note.js").ReleaseNote} ReleaseNote */
/** @typedef {import("./domain/release-note.js").ReleaseRecord} ReleaseRecord */

/**
 * @typedef {object} ReleaseNotice What the notice shows (REL-002).
 * @property {string} summary
 * @property {readonly string[]} changes
 * @property {boolean} listOpen Whether the list of changes shows (REL-003, REL-004).
 */

/**
 * @typedef {object} ReleaseDeps
 * @property {ReleaseNote} releaseNote The note built into the page.
 * @property {{ load: () => ReleaseRecord | null, save: (record: ReleaseRecord) => void }} releaseStorage
 */

/**
 * @typedef {object} ReleaseContext
 * @property {ReleaseDeps} deps
 * @property {() => { releaseNotice: ReleaseNotice | null }} read
 * @property {(changes: { releaseNotice: ReleaseNotice | null }) => void} update
 */

/** @typedef {{ type: "toggleReleaseList" } | { type: "closeReleaseNotice" }} ReleaseAction */

/**
 * @param {ReleaseDeps} deps
 * @returns {ReleaseNotice | null} The notice with its list closed, or `null` when the user closed
 *   this release (REL-002, EX-043).
 */
export function openNotice({ releaseNote, releaseStorage }) {
  if (isClosed(releaseStorage.load(), releaseNote)) return null;
  const { summary, changes } = releaseNote;
  return { summary, changes, listOpen: false };
}

/**
 * @param {ReleaseContext} ctx
 * @returns {void} Opens the list of changes, or closes it and keeps the notice; saves nothing
 *   (REL-003, REL-004).
 */
function toggleReleaseList(ctx) {
  const { releaseNotice } = ctx.read();
  if (releaseNotice === null) return;
  ctx.update({ releaseNotice: { ...releaseNotice, listOpen: !releaseNotice.listOpen } });
}

/**
 * @param {ReleaseContext} ctx
 * @returns {void} Saves that the user closed this release and removes the notice (REL-005, EX-043).
 */
function closeReleaseNotice(ctx) {
  const { releaseNote, releaseStorage } = ctx.deps;
  releaseStorage.save({ version: 1, closedId: releaseNote.id });
  ctx.update({ releaseNotice: null });
}

/**
 * @returns {{ toggleReleaseList: typeof toggleReleaseList, closeReleaseNotice: typeof closeReleaseNotice }}
 *   The handlers of the notice's actions.
 */
export function releaseHandlers() {
  return { toggleReleaseList, closeReleaseNotice };
}
