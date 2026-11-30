// @ts-check
/** @module controller-release.test The release notice workflows through src/controller.js with a fake note and release storage (REL-002 to REL-005, EX-043, DEC-041). */
import assert from "node:assert/strict";
import { test } from "node:test";

import { createController } from "../../src/controller.js";
import { createPlace } from "../../src/domain/places.js";
import { defaultSettings } from "../../src/domain/settings.js";
import { emptyHolidayTable } from "../unit/holiday-fixtures.js";
import { fakeNote, fakeReleaseStorage } from "../unit/release-fixtures.js";

/**
 * @param {ReturnType<typeof fakeReleaseStorage>} releaseStorage
 * @param {{ note?: typeof fakeNote, places?: boolean, saves?: unknown[] }} [options]
 * @returns {ReturnType<typeof createController>}
 */
function setup(releaseStorage, { note = fakeNote, places = true, saves = [] } = {}) {
  const settings = {
    ...defaultSettings(540, 1020),
    places: places ? [createPlace("place-1", "tokyo")] : [],
  };
  return createController({
    holidayTable: emptyHolidayTable,
    api: { getHolidays: async () => ({ status: "loaded", holidays: [] }) },
    storage: { load: () => settings, save: (next) => void saves.push(next) },
    holidayStorage: { load: () => null, save: () => {} },
    releaseNote: note,
    releaseStorage,
    files: { saveText: () => {}, readText: async () => ({ status: "unreadable" }) },
    holidaysFileName: "zuno-holidays.json",
    clock: { now: () => Date.UTC(2030, 0, 1, 12) },
    defaultHours: { start: 540, end: 1020 },
    pickerLimits: { defaultHours: 24, minHours: 24, maxHours: 48 },
    mapLimits: { minHeight: 240, maxHeight: 900 },
    defaultCityIds: [],
  });
}

test("test_rel_002_open_with_no_record_shows_the_notice_with_the_list_closed", async () => {
  const controller = setup(fakeReleaseStorage());
  assert.equal(controller.getState().releaseNotice, null);
  await controller.dispatch({ type: "open" });
  assert.deepEqual(controller.getState().releaseNotice, {
    summary: fakeNote.summary,
    changes: fakeNote.changes,
    listOpen: false,
  });
});

test("test_rel_002_open_shows_the_notice_with_no_places", async () => {
  const controller = setup(fakeReleaseStorage(), { places: false });
  await controller.dispatch({ type: "open" });
  assert.equal(controller.getState().isEmpty, true);
  assert.equal(controller.getState().releaseNotice?.summary, fakeNote.summary);
});

test("test_rel_003_toggle_opens_the_list", async () => {
  const controller = setup(fakeReleaseStorage());
  await controller.dispatch({ type: "open" });
  await controller.dispatch({ type: "toggleReleaseList" });
  assert.equal(controller.getState().releaseNotice?.listOpen, true);
});

test("test_rel_004_toggle_again_closes_the_list_and_keeps_the_notice", async () => {
  const controller = setup(fakeReleaseStorage());
  await controller.dispatch({ type: "open" });
  await controller.dispatch({ type: "toggleReleaseList" });
  await controller.dispatch({ type: "toggleReleaseList" });
  assert.equal(controller.getState().releaseNotice?.listOpen, false);
  assert.equal(controller.getState().releaseNotice?.summary, fakeNote.summary);
});

test("test_rel_005_close_removes_the_notice_and_saves_the_release_ex_043", async () => {
  const storage = fakeReleaseStorage();
  const controller = setup(storage);
  await controller.dispatch({ type: "open" });
  await controller.dispatch({ type: "closeReleaseNotice" });
  assert.equal(controller.getState().releaseNotice, null);
  assert.deepEqual(storage.saves, [{ version: 1, closedId: fakeNote.id }]);
});

test("test_rel_005_close_saves_no_settings", async () => {
  /** @type {unknown[]} */
  const settingsSaves = [];
  const controller = setup(fakeReleaseStorage(), { places: false, saves: settingsSaves });
  await controller.dispatch({ type: "open" });
  await controller.dispatch({ type: "closeReleaseNotice" });
  assert.deepEqual(settingsSaves, []);
});

test("test_rel_005_the_same_release_stays_closed_for_a_second_controller_ex_043", async () => {
  const storage = fakeReleaseStorage();
  const first = setup(storage);
  await first.dispatch({ type: "open" });
  await first.dispatch({ type: "closeReleaseNotice" });
  const second = setup(storage);
  await second.dispatch({ type: "open" });
  assert.equal(second.getState().releaseNotice, null);
});

test("test_rel_002_a_new_release_shows_the_notice_again_ex_043", async () => {
  const storage = fakeReleaseStorage();
  const first = setup(storage);
  await first.dispatch({ type: "open" });
  await first.dispatch({ type: "closeReleaseNotice" });
  const later = { ...fakeNote, id: "2030-02-01", summary: "A newer summary" };
  const second = setup(storage, { note: later });
  await second.dispatch({ type: "open" });
  assert.equal(second.getState().releaseNotice?.summary, "A newer summary");
});
