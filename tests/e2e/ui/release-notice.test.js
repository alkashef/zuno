// @ts-check
/** @module release-notice.test Headless-browser tests of the release notice above the header (REL-002 to REL-005, EX-042, EX-043, NFR-001, DEC-041). */
import assert from "node:assert/strict";
import { after, before, test } from "node:test";

import { config } from "../../../src/config.js";
import {
  browserNames,
  buildToScratch,
  buildWithNote,
  launchBrowser,
  openPage,
} from "./page-fixture.js";

/** @typedef {import("./page-fixture.js").Browser} Browser */
/** @typedef {import("./page-fixture.js").Page} Page */
/** @typedef {import("./page-fixture.js").PageBuild} PageBuild */
/** @typedef {import("./page-fixture.js").NotedBuild} NotedBuild */

/** The release note of EX-042. */
const timeNote = {
  id: "2026-12-01",
  summary: "12-hour or 24-hour time",
  changes: ["Choose 12-hour or 24-hour time in Settings.", "Pin a place to make it first."],
};

/** The release note of the last build of EX-043. */
const nowNote = {
  id: "2026-12-02",
  summary: "Now button",
  changes: ["Press Now to bring the marker back to the current time."],
};

/** @type {PageBuild} */
let committed;
/** @type {Map<string, Browser>} */
const browsers = new Map();
/** @type {NotedBuild[]} */
const noted = [];

before(async () => {
  committed = await buildToScratch();
  await Promise.all(
    browserNames.map(async (name) => browsers.set(name, await launchBrowser(name))),
  );
});

after(async () => {
  await Promise.all([...browsers.values()].map((browser) => browser.close()));
  await Promise.all(noted.map((build) => build.remove()));
  await committed.remove();
});

/**
 * @param {string} name One of `browserNames`; Chromium by default.
 * @returns {Browser} The launched browser of that name.
 */
function browserOf(name = "chromium") {
  const browser = browsers.get(name);
  if (browser === undefined) throw new Error(`Browser ${name} did not launch.`);
  return browser;
}

/**
 * @param {import("./page-fixture.js").InventedNote} note
 * @returns {Promise<NotedBuild>} A page built with the invented note, removed after the tests.
 */
async function builtWith(note) {
  const build = await buildWithNote(note);
  noted.push(build);
  return build;
}

/**
 * @param {Page} page
 * @returns {import("playwright").Locator} The notice.
 */
function noticeOf(page) {
  return page.getByRole("region", { name: "What's new in this release" });
}

/**
 * @param {Page} page
 * @returns {Promise<string[]>} The changes the notice lists.
 */
function listedChanges(page) {
  return page.locator(".release-notice-list li").allTextContents();
}

/**
 * @param {Page} page
 * @returns {Promise<string>} The closed `id` the page saved, or an empty text.
 */
async function savedClosedId(page) {
  const text = await page.evaluate((key) => localStorage.getItem(key), config.releaseStorageKey);
  return text === null ? "" : JSON.parse(text).closedId;
}

test("ui_rel_002_the_line_shows_above_the_header_on_a_first_visit_ex_042", async () => {
  const build = await builtWith(timeNote);
  const { page, requestUrls } = await openPage(browserOf(), build.url, { showNotice: true });
  const notice = noticeOf(page);
  assert.equal(await notice.count(), 1);
  assert.equal(
    (await notice.innerText()).replaceAll(/\s+/g, " ").trim(),
    "New in this release: 12-hour or 24-hour time See what's new",
  );
  assert.equal(await notice.getByRole("button", { name: "See what's new" }).count(), 1);
  assert.equal(await notice.getByRole("button", { name: "Dismiss the release notice" }).count(), 1);
  assert.equal(await notice.getByRole("list").count(), 0);
  const above = await notice.evaluate((region) => {
    const header = /** @type {Element} */ (region.ownerDocument.querySelector(".header"));
    return region.getBoundingClientRect().bottom <= header.getBoundingClientRect().top;
  });
  assert.equal(above, true);
  assert.deepEqual(
    requestUrls.filter((url) => url !== build.url && !url.startsWith(config.holidayServiceBaseUrl)),
    [],
  );
});

test("ui_rel_003_see_whats_new_lists_the_changes_and_reads_hide_ex_042", async () => {
  const build = await builtWith(timeNote);
  const { page } = await openPage(browserOf(), build.url, { showNotice: true });
  await noticeOf(page).getByRole("button", { name: "See what's new" }).click();
  assert.deepEqual(await listedChanges(page), timeNote.changes);
  const hide = noticeOf(page).getByRole("button", { name: "Hide" });
  assert.equal(await hide.getAttribute("aria-expanded"), "true");
  assert.equal(await noticeOf(page).getByRole("button", { name: "See what's new" }).count(), 0);
});

test("ui_rel_004_hide_closes_the_list_and_keeps_the_line_ex_042", async () => {
  const build = await builtWith(timeNote);
  const { page } = await openPage(browserOf(), build.url, { showNotice: true });
  await noticeOf(page).getByRole("button", { name: "See what's new" }).click();
  await noticeOf(page).getByRole("button", { name: "Hide" }).click();
  assert.equal(await noticeOf(page).getByRole("list").count(), 0);
  const seeAgain = noticeOf(page).getByRole("button", { name: "See what's new" });
  assert.equal(await seeAgain.getAttribute("aria-expanded"), "false");
  assert.match(await noticeOf(page).innerText(), /New in this release: 12-hour or 24-hour time/);
  await seeAgain.click();
  await page.reload();
  assert.equal(await noticeOf(page).count(), 1);
  assert.equal(await noticeOf(page).getByRole("list").count(), 0);
});

test("ui_rel_005_close_removes_the_notice_also_after_a_reload_ex_043", async () => {
  const build = await builtWith(timeNote);
  const { page } = await openPage(browserOf(), build.url, { showNotice: true });
  await noticeOf(page).getByRole("button", { name: "Dismiss the release notice" }).click();
  assert.equal(await noticeOf(page).count(), 0);
  assert.equal(await savedClosedId(page), timeNote.id);
  await page.reload();
  assert.equal(await noticeOf(page).count(), 0);
});

test("ui_rel_005_a_later_build_with_the_same_note_shows_nothing_ex_043", async () => {
  const build = await builtWith(timeNote);
  const { page } = await openPage(browserOf(), build.url, { showNotice: true });
  await noticeOf(page).getByRole("button", { name: "Dismiss the release notice" }).click();
  await build.rebuild({ ...timeNote, summary: "12-hour or 24-hour times" });
  await page.reload();
  assert.equal(await noticeOf(page).count(), 0);
});

test("ui_rel_002_a_build_with_a_new_note_shows_only_its_changes_ex_043", async () => {
  const build = await builtWith(timeNote);
  const { page } = await openPage(browserOf(), build.url, { showNotice: true });
  await noticeOf(page).getByRole("button", { name: "Dismiss the release notice" }).click();
  await build.rebuild(nowNote);
  await page.reload();
  assert.match(await noticeOf(page).innerText(), /New in this release: Now button/);
  await noticeOf(page).getByRole("button", { name: "See what's new" }).click();
  assert.deepEqual(await listedChanges(page), nowNote.changes);
});

test("ui_rel_002_the_committed_summary_takes_one_line_at_1280_px", async () => {
  const { page } = await openPage(browserOf(), committed.url, { showNotice: true });
  await page.setViewportSize({ width: 1280, height: 800 });
  const lines = await noticeOf(page).evaluate((region) => {
    const text = /** @type {Element} */ (region.querySelector(".release-notice-text"));
    const style = /** @type {Window} */ (region.ownerDocument.defaultView).getComputedStyle(text);
    return text.getBoundingClientRect().height / parseFloat(style.fontSize);
  });
  assert.ok(lines < 1.8, `the text is ${lines} font sizes high: it wraps`);
});

test("ui_rel_005_close_moves_the_focus_to_refresh", async () => {
  const build = await builtWith(timeNote);
  const { page } = await openPage(browserOf(), build.url, { showNotice: true });
  await noticeOf(page).getByRole("button", { name: "Dismiss the release notice" }).click();
  assert.equal(
    await page.evaluate(() => globalThis.document.activeElement?.textContent?.trim()),
    "Refresh",
  );
});

test("ui_rel_003_the_buttons_work_from_the_keyboard", async () => {
  const build = await builtWith(timeNote);
  const { page } = await openPage(browserOf(), build.url, { showNotice: true });
  /** @returns {Promise<string | undefined>} The text of the focused element. */
  const focused = () => page.evaluate(() => globalThis.document.activeElement?.textContent?.trim());
  await page.keyboard.press("Tab");
  assert.equal(await focused(), "See what's new");
  await page.keyboard.press("Enter");
  assert.deepEqual(await listedChanges(page), timeNote.changes);
  assert.equal(await focused(), "Hide");
  await page.keyboard.press("Space");
  assert.equal(await noticeOf(page).getByRole("list").count(), 0);
  assert.equal(await focused(), "See what's new");
  await page.keyboard.press("Tab");
  await page.keyboard.press("Enter");
  assert.equal(await noticeOf(page).count(), 0);
  assert.equal(await focused(), "Refresh");
});

test("ui_rel_003_the_notice_works_in_every_browser", async () => {
  const build = await builtWith(timeNote);
  for (const name of browserNames) {
    const { page } = await openPage(browserOf(name), build.url, { showNotice: true });
    await noticeOf(page).getByRole("button", { name: "See what's new" }).click();
    assert.deepEqual(await listedChanges(page), timeNote.changes, name);
    await noticeOf(page).getByRole("button", { name: "Hide" }).click();
    await noticeOf(page).getByRole("button", { name: "Dismiss the release notice" }).click();
    await page.reload();
    assert.equal(await noticeOf(page).count(), 0, name);
  }
});
