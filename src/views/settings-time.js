// @ts-check
/**
 * @module views/settings-time
 * Owns the two working-hours lists and the "Time format" choice of the settings panel: lists the times
 * of day in the saved format, keeps the chosen times when the format changes, and dispatches
 * `setWorkingHours` and `setTimeFormat` (SET-005, SET-020, DSP-002, DSP-005, DEC-040). It does not
 * open the panel (views/settings.js) and saves nothing (the controller does).
 */
import { formatMinutes } from "../domain/format.js";

/** @typedef {import("../controller.js").Action} Action */
/** @typedef {import("../domain/format.js").TimeFormatValue} TimeFormatValue */

/**
 * @typedef {object} TimeSettings The saved values this part shows.
 * @property {number} workStartMinutes
 * @property {number} workEndMinutes
 * @property {TimeFormatValue} timeFormat
 */

/**
 * @typedef {object} TimeDeps
 * @property {number} hoursStepMinutes Minutes between two choices of the lists.
 * @property {(action: Action) => Promise<void>} dispatch The controller's `dispatch`.
 */

/**
 * @param {ParentNode} root
 * @param {string} role A `data-role` value.
 * @returns {HTMLElement} The element with that role.
 * @throws {Error} When there is none.
 */
function part(root, role) {
  const found = root.querySelector(`[data-role="${role}"]`);
  if (!(found instanceof HTMLElement)) {
    throw new Error(`settings-time: the markup has no [data-role="${role}"] element`);
  }
  return found;
}

/**
 * @param {number} step Minutes between two choices.
 * @param {number} saved The saved time, listed even when it falls between two steps.
 * @returns {number[]} The times of day to list, in minutes after midnight, in order.
 */
function hourChoices(step, saved) {
  const count = Math.ceil((24 * 60) / step);
  const steps = Array.from({ length: count }, (_, index) => index * step);
  return steps.includes(saved) ? steps : [...steps, saved].sort((a, b) => a - b);
}

/**
 * @param {HTMLSelectElement} select
 * @param {number} chosen The time to select, in minutes after midnight.
 * @param {TimeFormatValue} timeFormat
 * @param {number} step Minutes between two choices.
 * @returns {void} Fills the list in that format and selects the time.
 */
function fillList(select, chosen, timeFormat, step) {
  select.replaceChildren(
    ...hourChoices(step, chosen).map(
      (minutes) => new Option(formatMinutes(minutes, timeFormat), String(minutes)),
    ),
  );
  select.value = String(chosen);
}

/**
 * @param {HTMLElement} panel
 * @param {TimeDeps} deps
 * @returns {void} Sets the working hours when the start is before the end; otherwise marks the end
 *   time as invalid and changes nothing (SET-005).
 */
function submitHours(panel, deps) {
  const start = Number(/** @type {HTMLSelectElement} */ (part(panel, "work-start")).value);
  const end = Number(/** @type {HTMLSelectElement} */ (part(panel, "work-end")).value);
  part(panel, "work-end").setAttribute("aria-invalid", String(start >= end));
  if (start < end) void deps.dispatch({ type: "setWorkingHours", start, end });
}

/**
 * @param {HTMLElement} panel
 * @param {TimeSettings} saved
 * @param {TimeDeps} deps
 * @returns {(timeFormat: TimeFormatValue) => void} Lists the times in a format, keeping the chosen
 *   times (the ones on the page, or the saved ones the first time).
 */
function hourLists(panel, saved, deps) {
  const fields = /** @type {const} */ ([
    ["work-start", saved.workStartMinutes],
    ["work-end", saved.workEndMinutes],
  ]);
  const selects = fields.map(([role]) => /** @type {HTMLSelectElement} */ (part(panel, role)));
  selects.forEach((select) => select.addEventListener("change", () => submitHours(panel, deps)));
  return (timeFormat) => {
    fields.forEach(([, initial], index) => {
      const select = selects[index];
      const chosen = select.value === "" ? initial : Number(select.value);
      fillList(select, chosen, timeFormat, deps.hoursStepMinutes);
    });
  };
}

/**
 * @param {HTMLElement} panel
 * @param {TimeSettings} saved The saved hours and format, or the defaults when nothing is saved.
 * @param {TimeDeps} deps
 * @returns {void} Lists the times, checks the saved format and wires the lists and the two choices
 *   (SET-005, SET-020).
 */
export function setUpTime(panel, saved, deps) {
  const list = hourLists(panel, saved, deps);
  list(saved.timeFormat);
  const group = part(panel, "time-format");
  for (const radio of group.querySelectorAll("input")) {
    radio.checked = radio.value === saved.timeFormat;
  }
  group.addEventListener("change", (event) => {
    if (!(event.target instanceof HTMLInputElement)) return;
    list(/** @type {TimeFormatValue} */ (event.target.value));
    void deps.dispatch({ type: "setTimeFormat", value: event.target.value });
  });
}
