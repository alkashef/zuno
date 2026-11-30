// @ts-check
/**
 * @module views/header
 * Owns the header's "Updated" time: shows when the times were last recomputed (REF-001, DSP-005). It does
 * not react to clicks (views/actions.js does) and does not compute the time (domain/format.js
 * does). The title, subtitle and buttons are static markup in index.html.
 */
import { formatClock, TimeFormat } from "../domain/format.js";

/** @typedef {{ now: number, settings: { timeFormat: import("../domain/format.js").TimeFormatValue } | null }} HeaderView */

/**
 * @param {Document} doc The page.
 * @returns {{ render: (view: HeaderView) => void }} The header; `render` shows `view.now` in the
 *   saved time format (12-hour before any settings are loaded).
 * @throws {Error} When the page has no "Updated" element.
 */
export function createHeader(doc) {
  const updated = doc.querySelector('[data-role="updated"]');
  if (updated === null) {
    throw new Error('header: the page has no [data-role="updated"] element');
  }
  return {
    render(view) {
      updated.textContent = `Updated ${formatClock(view.now, view.settings?.timeFormat ?? TimeFormat.twelveHour)}`;
    },
  };
}
