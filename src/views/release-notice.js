// @ts-check
/**
 * @module views/release-notice
 * Owns the release notice: the region above the header with "New in this release:" and the summary,
 * the "See what's new" button (named "Hide" while the list is open) and the close button, and the
 * list of changes under them (REL-002 to REL-005, DEC-041). It clones its markup from a `<template>`
 * in index.html, inserts text with `textContent`, dispatches `toggleReleaseList` and
 * `closeReleaseNotice`, and after a close moves the focus to the Refresh button. It decides nothing
 * about whether the notice shows (controller-release.js does).
 */
/** @typedef {import("../controller.js").Action} Action */
/** @typedef {import("../controller-release.js").ReleaseNotice} ReleaseNotice */

/**
 * @typedef {object} Parts
 * @property {HTMLElement} region
 * @property {HTMLElement} summary
 * @property {HTMLElement} toggle
 * @property {HTMLElement} close
 * @property {HTMLElement} list
 */

/**
 * @param {ParentNode} root
 * @param {string} role The `data-role` of the element.
 * @returns {HTMLElement} The element.
 * @throws {Error} When the markup has none.
 */
function part(root, role) {
  const found = root.querySelector(`[data-role="${role}"]`);
  if (!(found instanceof HTMLElement)) {
    throw new Error(`release notice: the markup has no [data-role="${role}"]`);
  }
  return found;
}

/**
 * @param {Document} doc The page.
 * @returns {HTMLTemplateElement} The notice's template.
 * @throws {Error} When the page has none.
 */
function templateOf(doc) {
  const template = doc.querySelector("#release-notice-template");
  if (!(template instanceof HTMLTemplateElement)) {
    throw new Error("release notice: the page has no #release-notice-template");
  }
  return template;
}

/**
 * @param {Document} doc The page.
 * @param {(action: Action) => Promise<void>} dispatch The controller's `dispatch`.
 * @returns {Parts} The notice's elements, in a new region that is not on the page yet, with their
 *   buttons connected to `dispatch`.
 */
function buildRegion(doc, dispatch) {
  const fragment = /** @type {DocumentFragment} */ (templateOf(doc).content.cloneNode(true));
  const parts = {
    region: part(fragment, "release-notice"),
    summary: part(fragment, "release-summary"),
    toggle: part(fragment, "release-toggle"),
    close: part(fragment, "release-close"),
    list: part(fragment, "release-list"),
  };
  parts.toggle.addEventListener("click", () => void dispatch({ type: "toggleReleaseList" }));
  parts.close.addEventListener("click", () => void dispatch({ type: "closeReleaseNotice" }));
  return parts;
}

/**
 * @param {Parts} parts
 * @param {ReleaseNotice} notice
 * @returns {void} Shows the notice's text, its list and the state of its button.
 */
function fill(parts, notice) {
  const { document: doc } = /** @type {Window} */ (parts.region.ownerDocument.defaultView);
  parts.summary.textContent = notice.summary;
  parts.toggle.textContent = notice.listOpen ? "Hide" : "See what's new";
  parts.toggle.setAttribute("aria-expanded", String(notice.listOpen));
  parts.list.hidden = !notice.listOpen;
  if (parts.list.childElementCount !== notice.changes.length) {
    parts.list.replaceChildren(
      ...notice.changes.map((change) => {
        const item = doc.createElement("li");
        item.textContent = change;
        return item;
      }),
    );
  }
}

/**
 * @param {Document} doc The page.
 * @returns {{ header: Element, refresh: HTMLElement }} The header the notice goes above and the
 *   Refresh button that gets the focus when the notice goes.
 * @throws {Error} When the page has no header, Refresh button or notice template.
 */
function pageParts(doc) {
  const header = doc.querySelector('[data-role="header"]');
  const refresh = doc.querySelector('[data-action="refresh"]');
  if (header === null || !(refresh instanceof HTMLElement)) {
    throw new Error("release notice: the page has no header or Refresh button");
  }
  templateOf(doc);
  return { header, refresh };
}

/**
 * @param {Document} doc The page.
 * @param {{ dispatch: (action: Action) => Promise<void> }} deps
 * @returns {{ render: (view: { releaseNotice: ReleaseNotice | null }) => void }} The notice;
 *   `render` shows it above the header while `view.releaseNotice` is set, and removes it, with the
 *   focus on Refresh, when the notice goes.
 * @throws {Error} When the page has no header, Refresh button or notice template.
 */
export function createReleaseNotice(doc, { dispatch }) {
  const { header, refresh } = pageParts(doc);
  /** @type {Parts | null} */
  let shown = null;
  return {
    render({ releaseNotice }) {
      if (releaseNotice !== null) {
        if (shown === null) {
          shown = buildRegion(doc, dispatch);
          header.before(shown.region);
        }
        fill(shown, releaseNotice);
      } else if (shown !== null) {
        shown.region.remove();
        shown = null;
        refresh.focus();
      }
    },
  };
}
