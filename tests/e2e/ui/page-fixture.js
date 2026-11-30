// @ts-check
/**
 * @module page-fixture
 * Shared set-up for the headless-browser tests: builds the one-file page into a scratch folder,
 * starts a browser, and opens the file with a fixed clock and a faked holiday service (DEC-011).
 * It never touches the real network, the real clock or a real user profile.
 */
import { cp, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";

import { chromium, firefox, webkit } from "playwright";

import { buildPage } from "../../../scripts/build.mjs";
import { config } from "../../../src/config.js";
import { currentReleaseNote } from "../../../src/domain/release-note.js";
import { serviceRecord } from "../../unit/holiday-fixtures.js";

/** @typedef {import("playwright").Browser} Browser */
/** @typedef {import("playwright").Page} Page */
/** @typedef {import("../../../src/domain/settings.js").Settings} Settings */

/** An invented instant for the fixed clock: 16 November 2026, 09:25 UTC. */
export const startInstant = new Date("2026-11-16T09:25:00Z");

/**
 * @typedef {object} PageBuild
 * @property {string} url `file:` URL of the built page.
 * @property {() => Promise<void>} remove Deletes the scratch folder.
 */

/**
 * @typedef {object} InventedNote An invented release note (DEC-041).
 * @property {string} id
 * @property {string} summary
 * @property {string[]} changes
 */

/**
 * @typedef {PageBuild & { rebuild: (note: InventedNote) => Promise<void> }} NotedBuild
 * @property {(note: InventedNote) => Promise<void>} rebuild Builds the page again, to the same
 *   file, with another invented note.
 */

/** @returns {Promise<PageBuild>} The page built into a new scratch folder. */
export async function buildToScratch() {
  const scratch = await mkdtemp(path.join(tmpdir(), "zuno-ui-"));
  const srcDir = path.resolve(import.meta.dirname, "../../../src");
  const outFile = path.join(scratch, "zuno.html");
  await buildPage({
    srcDir,
    outFile,
    holidayServiceBaseUrl: config.holidayServiceBaseUrl,
    mapOutlineFile: path.resolve(import.meta.dirname, "../../../data/map-outline.svg"),
    builtAt: new Date(Date.UTC(2026, 10, 18, 14, 32)),
  });
  return {
    url: pathToFileURL(outFile).href,
    remove: () => rm(scratch, { recursive: true }),
  };
}

/**
 * Builds the page from a scratch copy of `src/` and `data/` whose release note is invented, so a
 * test can show the notice of any note without touching the committed one (EX-042, EX-043).
 * @param {InventedNote} note The first note.
 * @returns {Promise<NotedBuild>} The build; `rebuild` writes the same file again with another note.
 */
export async function buildWithNote(note) {
  const scratch = await mkdtemp(path.join(tmpdir(), "zuno-ui-note-"));
  const root = path.resolve(import.meta.dirname, "../../..");
  await cp(path.join(root, "src"), path.join(scratch, "src"), { recursive: true });
  await cp(path.join(root, "data"), path.join(scratch, "data"), { recursive: true });
  const outFile = path.join(scratch, "zuno.html");
  /** @param {InventedNote} next */
  const rebuild = async (next) => {
    const source = `export const releaseNote = ${JSON.stringify(next)};
`;
    await writeFile(path.join(scratch, "data", "release-note.js"), source);
    await buildPage({
      srcDir: path.join(scratch, "src"),
      outFile,
      holidayServiceBaseUrl: config.holidayServiceBaseUrl,
      mapOutlineFile: path.join(scratch, "data", "map-outline.svg"),
      builtAt: new Date(Date.UTC(2026, 10, 18, 14, 32)),
    });
  };
  await rebuild(note);
  return {
    url: pathToFileURL(outFile).href,
    remove: () => rm(scratch, { recursive: true }),
    rebuild,
  };
}

/** The browsers of NFR-002; `edge` is Chromium launched through the `msedge` channel (DEC-011). */
export const browserNames = Object.freeze(["chromium", "firefox", "webkit", "edge"]);

/**
 * @param {typeof browserNames[number]} [name] One of `browserNames`; Chromium by default.
 * @returns {Promise<Browser>} A headless browser of that kind.
 */
export function launchBrowser(name = "chromium") {
  if (name === "firefox") return firefox.launch();
  if (name === "webkit") return webkit.launch();
  if (name === "edge") return chromium.launch({ channel: "msedge" });
  return chromium.launch();
}

/**
 * @typedef {object} OpenOptions
 * @property {"light" | "dark"} [colorScheme] The operating-system colour scheme; light by default.
 * @property {Settings | null} [saved] The settings already saved in the browser, if any; written
 *   before the first load only, so a reload keeps what the page saved since.
 * @property {import("../../../src/domain/user-holidays.js").UserHolidays | null} [savedHolidays]
 *   The added and hidden holidays already saved in the browser, if any; written like `saved`.
 * @property {string[]} [failingCountries] Country codes whose holiday requests fail (no answer).
 * @property {string} [locale] The browser's language; `en-US` by default.
 * @property {boolean} [showNotice] Whether the release notice shows; false by default, so that the
 *   page shows none: the record of a closed notice is there while the page starts and gone once it
 *   has read it, so a test that lists the saved records finds only what the page saved (REL-005).
 */

/**
 * @typedef {object} OpenedPage
 * @property {Page} page
 * @property {string[]} holidayRequests The `CC-YYYY` of every holiday request, in order.
 * @property {string[]} requestUrls The URL of every request the page makes, in order (NFR-001).
 */

/**
 * Makes the browser hold a record that the user closed the committed release note while each page
 * starts, and removes it when the page has read it (the page reads it on `open`, before
 * `DOMContentLoaded`).
 * @param {import("playwright").BrowserContext} context
 * @returns {Promise<void>}
 */
async function closeNoticeAtStart(context) {
  const record = {
    key: config.releaseStorageKey,
    value: JSON.stringify({ version: 1, closedId: currentReleaseNote().id }),
  };
  await context.addInitScript(({ key, value }) => {
    if (localStorage.getItem(key) !== null) return;
    localStorage.setItem(key, value);
    globalThis.addEventListener("DOMContentLoaded", () => localStorage.removeItem(key));
  }, record);
}

/**
 * Opens the built page in a new browser context. Every holiday request is answered with one
 * invented public holiday; the time is fixed at `startInstant` (no real clock).
 * @param {Browser} browser
 * @param {string} url The built page.
 * @param {OpenOptions} [options]
 * @returns {Promise<OpenedPage>}
 */
export async function openPage(
  browser,
  url,
  {
    colorScheme = "light",
    saved = null,
    savedHolidays = null,
    failingCountries = [],
    locale = "en-US",
    showNotice = false,
  } = {},
) {
  const context = await browser.newContext({ colorScheme, timezoneId: "UTC", locale });
  if (!showNotice) await closeNoticeAtStart(context);
  if (saved !== null) {
    const record = { key: config.storageKey, value: JSON.stringify(saved) };
    await context.addInitScript(({ key, value }) => {
      if (localStorage.getItem(key) === null) localStorage.setItem(key, value);
    }, record);
  }
  if (savedHolidays !== null) {
    const record = { key: config.holidaysStorageKey, value: JSON.stringify(savedHolidays) };
    await context.addInitScript(({ key, value }) => {
      if (localStorage.getItem(key) === null) localStorage.setItem(key, value);
    }, record);
  }
  /** @type {string[]} */
  const holidayRequests = [];
  /** @type {string[]} */
  const requestUrls = [];
  context.on("request", (request) => requestUrls.push(request.url()));
  await context.route(`${config.holidayServiceBaseUrl}/Holidays/**`, (route) => {
    const [, countryCode, year] =
      new URL(route.request().url()).pathname.match(/(\w+)\/(\d+)$/) ?? [];
    holidayRequests.push(`${countryCode}-${year}`);
    if (failingCountries.includes(countryCode ?? "")) return route.abort();
    return route.fulfill({
      contentType: "application/json",
      headers: { "access-control-allow-origin": "*" },
      body: JSON.stringify([serviceRecord(`${year}-12-25`, "Invented Day", ["Public"])]),
    });
  });
  const page = await context.newPage();
  await page.clock.install({ time: startInstant });
  await page.clock.setFixedTime(startInstant);
  await page.goto(url);
  return { page, holidayRequests, requestUrls };
}
