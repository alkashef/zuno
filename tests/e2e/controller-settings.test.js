// @ts-check
/** @module controller-settings.test Settings workflows through src/controller.js with fake api, storage and clock (SET-001, SET-002, SET-004 to SET-006, SET-008 to SET-013, SET-015, SET-018, SET-020, PIN-003, PIN-004, HIJ-002, HIJ-003, LAY-003, LAY-005, EX-019, EX-027). */
import assert from "node:assert/strict";
import { test } from "node:test";

import { config } from "../../src/config.js";
import { createController } from "../../src/controller.js";
import { createPlace, placeName } from "../../src/domain/places.js";
import { pickerWindow } from "../../src/domain/picker.js";
import { defaultSettings, parseSettings } from "../../src/domain/settings.js";
import { zoneOffset } from "../../src/domain/zones.js";
import { emptyHolidayTable } from "../unit/holiday-fixtures.js";
import { fakeNote, fakeReleaseStorage } from "../unit/release-fixtures.js";

/** @typedef {import("../../src/domain/settings.js").Settings} Settings */

const start = Date.UTC(2026, 10, 17, 10);

/** @returns {Settings} A saved record with no places, so the page starts empty (SET-007). */
function savedWithNoPlaces() {
  return { ...defaultSettings(540, 1020), places: [] };
}

/**
 * @param {{ saved?: Settings | null, store?: { saved: Settings | null } }} [options] Starting
 *   settings (a saved record with no places unless given; `null` is "nothing saved"), or a storage
 *   record shared between controllers.
 * @returns {{ controller: ReturnType<typeof createController>, calls: string[], store: { saved: Settings | null }, saves: Settings[] }}
 */
function setup({ saved = savedWithNoPlaces(), store = { saved } } = {}) {
  /** @type {string[]} */
  const calls = [];
  /** @type {Settings[]} */
  const saves = [];
  const controller = createController({
    holidayTable: emptyHolidayTable,
    api: {
      getHolidays: async (countryCode, year) => {
        calls.push(`${countryCode}-${year}`);
        return { status: "loaded", holidays: [] };
      },
    },
    storage: {
      load: () => store.saved,
      save: (settings) => {
        store.saved = settings;
        saves.push(settings);
      },
    },
    releaseNote: fakeNote,
    releaseStorage: fakeReleaseStorage(),
    holidayStorage: { load: () => null, save: () => {} },
    files: { saveText: () => {}, readText: async () => ({ status: "unreadable" }) },
    holidaysFileName: "zuno-holidays.json",
    clock: { now: () => start },
    defaultHours: { start: 540, end: 1020 },
    pickerLimits: { defaultHours: 24, minHours: 24, maxHours: 48 },
    mapLimits: { minHeight: 240, maxHeight: 900 },
    defaultCityIds: config.defaultCityIds,
  });
  return { controller, calls, store, saves };
}

/**
 * @param {ReturnType<typeof createController>} controller
 * @returns {string[]} The place ids in the settings, in order.
 */
function placeIds(controller) {
  return (controller.getState().settings?.places ?? []).map((place) => place.id);
}

/**
 * @param {ReturnType<typeof createController>} controller
 * @returns {(string | null)[]} The city ids of the places in the settings, in order.
 */
function shownCityIds(controller) {
  return (controller.getState().settings?.places ?? []).map((place) => place.cityId);
}

test("test_set_014_no_saved_settings_shows_the_seven_default_places_in_order", async () => {
  const { controller, calls } = setup({ saved: null });
  await controller.dispatch({ type: "open" });
  const expected = ["tokyo", "cairo", "new-delhi", "madrid", "bogota", "riyadh", "islamabad"];
  assert.deepEqual(shownCityIds(controller), expected);
  assert.equal(controller.getState().isEmpty, false);
  assert.equal(controller.getState().picker.length, 7);
  const countries = ["CO", "EG", "ES", "IN", "JP", "PK", "SA"].map((code) => code + "-2026");
  assert.deepEqual([...calls].sort(), countries);
});

test("test_set_014_defaults_are_not_saved_until_a_setting_changes", async () => {
  const { controller, saves } = setup({ saved: null });
  await controller.dispatch({ type: "open" });
  assert.equal(saves.length, 0);
  await controller.dispatch({ type: "setShowHijri", value: true });
  assert.equal(saves.length, 1);
  assert.deepEqual(
    saves[0].places.map((place) => place.cityId),
    config.defaultCityIds,
  );
});

test("test_set_007_empty_page_only_when_the_settings_hold_no_places", async () => {
  const first = setup({ saved: null });
  await first.controller.dispatch({ type: "open" });
  for (const place of [...(first.controller.getState().settings?.places ?? [])]) {
    await first.controller.dispatch({ type: "removePlace", placeId: place.id });
  }
  assert.equal(first.controller.getState().isEmpty, true);
  const second = setup({ store: first.store });
  await second.controller.dispatch({ type: "open" });
  assert.equal(second.controller.getState().isEmpty, true);
  assert.deepEqual(shownCityIds(second.controller), []);
});

test("test_set_001_add_and_remove_place_workflow", async () => {
  const { controller, calls } = setup();
  await controller.dispatch({ type: "open" });
  assert.equal(controller.getState().isEmpty, true);
  await controller.dispatch({ type: "addPlace", cityId: "london" });
  await controller.dispatch({ type: "addPlace", cityId: "washington-dc" });
  assert.deepEqual(placeIds(controller), ["place-1", "place-2"]);
  assert.equal(controller.getState().isEmpty, false);
  assert.equal(controller.getState().picker.length, 2);
  assert.deepEqual([...calls].sort(), ["GB-2026", "US-2026"]);
  await controller.dispatch({ type: "removePlace", placeId: "place-1" });
  assert.deepEqual(placeIds(controller), ["place-2"]);
  await controller.dispatch({ type: "removePlace", placeId: "place-2" });
  assert.equal(controller.getState().isEmpty, true);
});

test("test_set_001_new_place_after_removal_gets_an_unused_id", async () => {
  const { controller } = setup();
  await controller.dispatch({ type: "open" });
  await controller.dispatch({ type: "addPlace", cityId: "london" });
  await controller.dispatch({ type: "addPlace", cityId: "washington-dc" });
  await controller.dispatch({ type: "removePlace", placeId: "place-1" });
  await controller.dispatch({ type: "addPlace", cityId: "tokyo" });
  assert.deepEqual(placeIds(controller), ["place-2", "place-3"]);
});

test("test_set_001_removed_place_keeps_holidays_another_place_uses", async () => {
  const { controller, calls } = setup();
  await controller.dispatch({ type: "open" });
  await controller.dispatch({ type: "addPlace", cityId: "washington-dc" });
  await controller.dispatch({ type: "addPlace", cityId: "washington-dc" });
  await controller.dispatch({ type: "addPlace", cityId: "london" });
  await controller.dispatch({ type: "removePlace", placeId: "place-1" });
  assert.deepEqual(Object.keys(controller.getState().holidayResults).sort(), ["GB", "US"]);
  await controller.dispatch({ type: "removePlace", placeId: "place-3" });
  assert.deepEqual(Object.keys(controller.getState().holidayResults), ["US"]);
  assert.deepEqual([...calls].sort(), ["GB-2026", "US-2026"]);
});

test("test_set_001_removing_the_only_place_leaves_the_empty_page", async () => {
  const { controller } = setup();
  await controller.dispatch({ type: "open" });
  await controller.dispatch({ type: "addPlace", cityId: "london" });
  await controller.dispatch({ type: "removePlace", placeId: "place-1" });
  assert.equal(controller.getState().isEmpty, true);
});

test("test_set_002_add_city_sets_name_country_and_zone", async () => {
  const { controller } = setup();
  await controller.dispatch({ type: "open" });
  await controller.dispatch({ type: "addPlace", cityId: "mumbai" });
  const place = controller.getState().settings?.places[0];
  assert.equal(place?.cityId, "mumbai");
  assert.equal(place && placeName(place, true), "Mumbai, India");
  assert.equal(place?.zone, "Asia/Kolkata");
  assert.equal(place && zoneOffset(start, place.zone), 5.5 * 60 * 60 * 1000);
});

test("test_set_013_only_listed_cities_can_be_added", async () => {
  const { controller, saves } = setup();
  await controller.dispatch({ type: "open" });
  await controller.dispatch({ type: "addPlace", cityId: "nairobi" });
  assert.deepEqual(saves, []);
  assert.deepEqual(controller.getState().settings?.places, []);
  assert.equal(controller.getState().isEmpty, true);
});

/** The whole day only: 24, 24, 24; the map from 240 to 900 px. */
const wholeDay = {
  defaultHours: 24,
  minHours: 24,
  maxHours: 24,
  mapLimits: { minHeight: 240, maxHeight: 900 },
};

test("test_set_015_saved_place_outside_the_list_is_dropped", async () => {
  const { countryCode, zone, ...london } = createPlace("place-1", "london");
  const unlisted = { ...london, id: "place-2", cityId: "nairobi" };
  const raw = { ...defaultSettings(540, 1020), places: [london, unlisted] };
  const { controller } = setup({ store: { saved: parseSettings(raw, wholeDay) } });
  await controller.dispatch({ type: "open" });
  const places = controller.getState().settings?.places ?? [];
  assert.deepEqual(
    places.map((place) => placeName(place, false)),
    ["London"],
  );
  assert.deepEqual([places[0].countryCode, places[0].zone], [countryCode, zone]);
});

test("test_set_015_version_1_record_is_read_as_no_saved_settings", async () => {
  const raw = { ...defaultSettings(540, 1020), version: 1, places: [createPlace("a", "riyadh")] };
  const { controller } = setup({ store: { saved: parseSettings(raw, wholeDay) } });
  await controller.dispatch({ type: "open" });
  assert.deepEqual(shownCityIds(controller), config.defaultCityIds);
  assert.equal(controller.getState().isEmpty, false);
});

test("test_set_004_change_is_saved_and_restored_on_next_open", async () => {
  const first = setup();
  await first.controller.dispatch({ type: "open" });
  await first.controller.dispatch({ type: "addPlace", cityId: "riyadh" });
  await first.controller.dispatch({ type: "setShowHijri", value: true });
  assert.equal(first.saves.length, 2);
  const second = setup({ store: first.store });
  await second.controller.dispatch({ type: "open" });
  assert.deepEqual(second.controller.getState().settings, first.controller.getState().settings);
  assert.deepEqual(placeIds(second.controller), ["place-1"]);
  assert.equal(second.controller.getState().settings?.showHijri, true);
});

test("test_set_004_refused_change_is_not_saved", async () => {
  const { controller, saves } = setup();
  await controller.dispatch({ type: "open" });
  await controller.dispatch({ type: "setWorkingHours", start: 600, end: 600 });
  assert.deepEqual(saves, []);
  assert.equal(controller.getState().settings?.workStartMinutes, 540);
});

test("test_set_005_set_working_hours", async () => {
  const { controller } = setup({ saved: { ...defaultSettings(540, 1020), places: [] } });
  await controller.dispatch({ type: "open" });
  await controller.dispatch({ type: "setWorkingHours", start: 480, end: 960 });
  assert.equal(controller.getState().settings?.workStartMinutes, 480);
  assert.equal(controller.getState().settings?.workEndMinutes, 960);
  await controller.dispatch({ type: "setWorkingHours", start: 960, end: 480 });
  assert.equal(controller.getState().settings?.workStartMinutes, 480);
});

test("test_set_005_hours_set_before_any_place_start_from_the_defaults", async () => {
  const { controller } = setup();
  await controller.dispatch({ type: "open" });
  await controller.dispatch({ type: "setWorkingHours", start: 480, end: 960 });
  await controller.dispatch({ type: "addPlace", cityId: "london" });
  const settings = controller.getState().settings;
  assert.deepEqual([settings?.workStartMinutes, settings?.workEndMinutes], [480, 960]);
});

test("test_set_006_choose_region", async () => {
  const { controller } = setup();
  await controller.dispatch({ type: "open" });
  await controller.dispatch({ type: "addPlace", cityId: "washington-dc" });
  assert.equal(controller.getState().settings?.places[0].region, "");
  await controller.dispatch({
    type: "editPlace",
    placeId: "place-1",
    changes: { region: "US-CA" },
  });
  assert.equal(controller.getState().settings?.places[0].region, "US-CA");
  await controller.dispatch({ type: "editPlace", placeId: "place-1", changes: { region: "" } });
  assert.equal(controller.getState().settings?.places[0].region, "");
});

test("test_set_008_move_place_reorders_picker_and_grid", async () => {
  const { controller } = setup();
  await controller.dispatch({ type: "open" });
  for (const cityId of ["london", "washington-dc", "tokyo"]) {
    await controller.dispatch({ type: "addPlace", cityId });
  }
  await controller.dispatch({ type: "movePlace", placeId: "place-3", offset: -1 });
  const state = controller.getState();
  assert.deepEqual(placeIds(controller), ["place-1", "place-3", "place-2"]);
  assert.deepEqual(
    state.picker.map((row) => row.placeId),
    ["place-1", "place-3", "place-2"],
  );
  assert.equal(state.grid.length, 3);
  await controller.dispatch({ type: "movePlace", placeId: "place-1", offset: -1 });
  assert.deepEqual(placeIds(controller), ["place-1", "place-3", "place-2"]);
});

test("test_set_008_new_first_place_requests_its_window_years", async () => {
  const { controller, calls } = setup();
  await controller.dispatch({ type: "open" });
  await controller.dispatch({ type: "addPlace", cityId: "washington-dc" });
  await controller.dispatch({ type: "addPlace", cityId: "tokyo" });
  await controller.dispatch({ type: "movePlace", placeId: "place-2", offset: -1 });
  assert.deepEqual(placeIds(controller), ["place-2", "place-1"]);
  assert.deepEqual([...calls].sort(), ["JP-2026", "US-2026"]);
});

test("test_set_009_set_display_name", async () => {
  const { controller } = setup();
  await controller.dispatch({ type: "open" });
  await controller.dispatch({ type: "addPlace", cityId: "london" });
  await controller.dispatch({
    type: "editPlace",
    placeId: "place-1",
    changes: { label: "Ana's desk" },
  });
  assert.equal(controller.getState().settings?.places[0].label, "Ana's desk");
});

test("test_set_010_turn_on_country_names", async () => {
  const { controller } = setup();
  await controller.dispatch({ type: "open" });
  await controller.dispatch({ type: "setShowCountry", value: true });
  assert.equal(controller.getState().settings?.showCountry, true);
  await controller.dispatch({ type: "setShowCountry", value: false });
  assert.equal(controller.getState().settings?.showCountry, false);
});

test("test_set_011_turn_on_hijri", async () => {
  const { controller } = setup();
  await controller.dispatch({ type: "open" });
  await controller.dispatch({ type: "addPlace", cityId: "riyadh" });
  assert.equal(controller.getState().grid[0][0].hijri, null);
  await controller.dispatch({ type: "setShowHijri", value: true });
  assert.equal(controller.getState().settings?.showHijri, true);
  assert.notEqual(controller.getState().grid[0][0].hijri, null);
});

test("test_hij_002_choose_variant_per_place", async () => {
  const { controller } = setup();
  await controller.dispatch({ type: "open" });
  await controller.dispatch({ type: "addPlace", cityId: "riyadh" });
  await controller.dispatch({ type: "addPlace", cityId: "riyadh" });
  await controller.dispatch({
    type: "editPlace",
    placeId: "place-2",
    changes: { hijriVariant: "tabular" },
  });
  const variants = controller.getState().settings?.places.map((place) => place.hijriVariant);
  assert.deepEqual(variants, ["umalqura", "tabular"]);
});

test("test_hij_003_adjust_hijri_per_place", async () => {
  const { controller } = setup({
    saved: {
      ...defaultSettings(540, 1020),
      showHijri: true,
      places: [createPlace("a", "riyadh"), createPlace("b", "riyadh")],
    },
  });
  await controller.dispatch({ type: "open" });
  const before = controller.getState().grid[0][0].hijri;
  await controller.dispatch({ type: "editPlace", placeId: "a", changes: { hijriAdjust: 1 } });
  const places = controller.getState().settings?.places;
  assert.deepEqual(
    places?.map((place) => place.hijriAdjust),
    [1, 0],
  );
  assert.notDeepEqual(controller.getState().grid[0][0].hijri, before);
  assert.deepEqual(controller.getState().grid[1][0].hijri, before);
  await controller.dispatch({ type: "editPlace", placeId: "a", changes: { hijriAdjust: 2 } });
  assert.equal(controller.getState().settings?.places[0].hijriAdjust, 1);
});

test("test_set_012_choose_theme_is_saved_and_a_wrong_value_refused", async () => {
  const { controller, store } = setup({ saved: null });
  await controller.dispatch({ type: "open" });
  assert.equal(controller.getState().settings?.theme, "auto");
  assert.equal(Boolean(store.saved), false);
  await controller.dispatch({ type: "setTheme", value: "dark" });
  assert.equal(controller.getState().settings?.theme, "dark");
  assert.equal(store.saved?.theme, "dark");
  await controller.dispatch({ type: "setTheme", value: "blue" });
  assert.equal(store.saved?.theme, "dark");
});

test("test_set_020_set_time_format_is_saved_and_read_by_a_second_controller", async () => {
  const { controller, store, saves } = setup({ saved: null });
  await controller.dispatch({ type: "open" });
  assert.equal(controller.getState().settings?.timeFormat, "12h");
  await controller.dispatch({ type: "setTimeFormat", value: "24h" });
  assert.equal(controller.getState().settings?.timeFormat, "24h");
  assert.equal(store.saved?.timeFormat, "24h");
  await controller.dispatch({ type: "setTimeFormat", value: "13h" });
  assert.equal(store.saved?.timeFormat, "24h");
  assert.equal(saves.length, 1);
  const second = setup({ store });
  await second.controller.dispatch({ type: "open" });
  assert.equal(second.controller.getState().settings?.timeFormat, "24h");
});

test("test_set_016_user_chooses_a_places_weekend_days", async () => {
  const { controller, saves } = setup({
    saved: { ...defaultSettings(540, 1020), places: [createPlace("a", "new-delhi")] },
  });
  await controller.dispatch({ type: "open" });
  const place = () => controller.getState().settings?.places[0];
  assert.equal(place()?.weekendDays, null);
  assert.equal(controller.getState().grid[0][6].isWeekend, false);
  await controller.dispatch({ type: "editPlace", placeId: "a", changes: { weekendDays: [6, 7] } });
  assert.deepEqual(place()?.weekendDays, [6, 7]);
  assert.equal(saves.length, 1);
  const marked = controller.getState().grid[0].filter((day) => day.isWeekend);
  assert.deepEqual(
    marked.slice(1, 3).map((day) => day.date),
    ["2026-11-07", "2026-11-08"],
  );
  for (const weekendDays of [[], [0], [8], [6, 6]]) {
    await controller.dispatch({ type: "editPlace", placeId: "a", changes: { weekendDays } });
  }
  assert.deepEqual(place()?.weekendDays, [6, 7]);
  assert.equal(saves.length, 1);
  await controller.dispatch({ type: "editPlace", placeId: "a", changes: { weekendDays: null } });
  assert.equal(place()?.weekendDays, null);
  assert.equal(saves.length, 2);
});

test("test_lay_003_picker_hours_are_saved_and_restored", async () => {
  const limits = {
    defaultHours: 24,
    minHours: 24,
    maxHours: 48,
    mapLimits: { minHeight: 240, maxHeight: 900 },
  };
  const saved = { ...defaultSettings(540, 1020), places: [createPlace("a", "tokyo")] };
  const { controller, store, saves } = setup({ saved });
  await controller.dispatch({ type: "open" });
  await controller.dispatch({ type: "setPickerHours", hours: 30 });
  assert.equal(saves.length, 1);
  assert.equal(saves[0].pickerHours, 30);
  for (const hours of [23, 49, 26.5]) {
    await controller.dispatch({ type: "setPickerHours", hours });
  }
  assert.equal(saves.length, 1);
  const reloaded = setup({
    store: { saved: parseSettings(JSON.parse(JSON.stringify(store.saved)), limits) },
  });
  await reloaded.controller.dispatch({ type: "open" });
  const state = reloaded.controller.getState();
  assert.equal(state.settings?.pickerHours, 30);
  const window = state.pickerWindow;
  assert.ok(window);
  assert.equal(window.to - window.from, 30 * 60 * 60 * 1000);
});

test("test_lay_005_setting_the_map_height_saves_it", async () => {
  const saved = { ...defaultSettings(540, 1020), places: [createPlace("a", "tokyo")] };
  const { controller, store, saves } = setup({ saved });
  await controller.dispatch({ type: "open" });
  await controller.dispatch({ type: "setMapHeight", px: 520 });
  assert.equal(saves.length, 1);
  assert.equal(saves[0].mapHeight, 520);
  for (const px of [239, 901, 520.5]) {
    await controller.dispatch({ type: "setMapHeight", px });
  }
  assert.equal(saves.length, 1);
  const reloaded = setup({
    store: { saved: parseSettings(JSON.parse(JSON.stringify(store.saved)), wholeDay) },
  });
  await reloaded.controller.dispatch({ type: "open" });
  assert.equal(reloaded.controller.getState().settings?.mapHeight, 520);
});

const sara = { name: "Sara", zone: "Europe/Lisbon", countryCode: "PT" };

test("test_set_018_add_custom_place_saves_it_and_asks_for_the_holidays_of_its_country_ex_027", async () => {
  const { controller, calls, saves } = setup();
  await controller.dispatch({ type: "open" });
  await controller.dispatch({ type: "addCustomPlace", ...sara, name: " Sara " });
  assert.equal(saves.length, 1);
  const place = controller.getState().settings?.places[0];
  assert.ok(place);
  assert.deepEqual([place.id, place.cityId, place.custom], ["place-1", null, sara]);
  assert.deepEqual([place.countryCode, place.zone], ["PT", "Europe/Lisbon"]);
  assert.equal(placeName(place, true), "Sara, Portugal");
  assert.ok(calls.includes("PT-2026"), calls.join());
  assert.equal(zoneOffset(Date.UTC(2026, 6, 1, 12), place.zone), 60 * 60 * 1000);
  assert.equal(zoneOffset(Date.UTC(2026, 11, 1, 12), place.zone), 0);
  assert.equal(controller.getState().picker.length, 1);
  await controller.dispatch({ type: "addPlace", cityId: "london" });
  await controller.dispatch({ type: "addCustomPlace", ...sara });
  assert.deepEqual(placeIds(controller), ["place-1", "place-2", "place-3"]);
});

test("test_set_018_custom_place_with_a_bad_zone_changes_nothing", async () => {
  const { controller, saves, calls } = setup();
  await controller.dispatch({ type: "open" });
  const refused = [
    { ...sara, zone: "Mars/Olympus_Mons" },
    { ...sara, zone: "" },
    { ...sara, name: "  " },
    { ...sara, countryCode: "ZZ" },
  ];
  for (const entry of refused) {
    await controller.dispatch({ type: "addCustomPlace", ...entry });
  }
  assert.deepEqual(saves, []);
  assert.deepEqual(calls, []);
  assert.deepEqual(controller.getState().settings?.places, []);
});

test("test_set_004_custom_place_survives_a_reload", async () => {
  const first = setup();
  await first.controller.dispatch({ type: "open" });
  await first.controller.dispatch({ type: "addCustomPlace", ...sara });
  const stored = JSON.parse(JSON.stringify(first.store.saved));
  const second = setup({ store: { saved: parseSettings(stored, wholeDay) } });
  await second.controller.dispatch({ type: "open" });
  assert.deepEqual(second.controller.getState().settings, first.controller.getState().settings);
  const place = second.controller.getState().settings?.places[0];
  assert.equal(place && placeName(place, false), "Sara");
});

const winter = { start: "2026-12-21", end: "2026-12-31", label: "Winter break" };

/**
 * @param {ReturnType<typeof setup>} world
 * @returns {Promise<void>} Opens the page with the custom place Sara (`place-1`) and a London place.
 */
async function openWithSara(world) {
  await world.controller.dispatch({ type: "open" });
  await world.controller.dispatch({ type: "addCustomPlace", ...sara });
  await world.controller.dispatch({ type: "addPlace", cityId: "london" });
}

/**
 * @param {ReturnType<typeof createController>} controller
 * @param {string} placeId
 * @returns {import("../../src/domain/vacations.js").Vacation[]} The place's vacations.
 */
function vacationsOfPlace(controller, placeId) {
  const place = controller.getState().settings?.places.find((each) => each.id === placeId);
  return place?.vacations ?? [];
}

test("test_vac_002_add_vacation_saves_it_to_that_places_settings_ex_029", async () => {
  const world = setup();
  await openWithSara(world);
  const before = world.saves.length;
  await world.controller.dispatch({ type: "addVacation", placeId: "place-1", ...winter });
  assert.equal(world.saves.length, before + 1);
  assert.deepEqual(vacationsOfPlace(world.controller, "place-1"), [winter]);
  assert.deepEqual(vacationsOfPlace(world.controller, "place-2"), []);
  await world.controller.dispatch({ type: "showMonth", offset: 1 });
  const row = world.controller.getState().grid[0];
  assert.equal(row[20].fill.first, "vacation");
  assert.equal(row[17].fill.first, null);
  await world.controller.dispatch({ type: "addVacation", placeId: "place-1", ...winter });
  assert.equal(world.saves.length, before + 1);
  await world.controller.dispatch({ type: "addVacation", placeId: "place-9", ...winter });
  assert.equal(world.saves.length, before + 1);
});

test("test_vac_003_a_reversed_range_saves_nothing", async () => {
  const world = setup();
  await openWithSara(world);
  const before = world.saves.length;
  const reversed = { ...winter, start: "2026-12-31", end: "2026-12-21" };
  await world.controller.dispatch({ type: "addVacation", placeId: "place-1", ...reversed });
  assert.equal(world.saves.length, before);
  assert.deepEqual(vacationsOfPlace(world.controller, "place-1"), []);
  await world.controller.dispatch({ type: "addVacation", placeId: "place-1", ...winter });
  await world.controller.dispatch({
    type: "changeVacation",
    placeId: "place-1",
    original: winter,
    changes: reversed,
  });
  assert.equal(world.saves.length, before + 1);
  assert.deepEqual(vacationsOfPlace(world.controller, "place-1"), [winter]);
});

test("test_vac_005_change_and_remove_act_on_the_whole_vacation", async () => {
  const world = setup();
  await openWithSara(world);
  const trip = { start: "2026-12-22", end: "2026-12-23", label: "Trip" };
  await world.controller.dispatch({ type: "addVacation", placeId: "place-1", ...winter });
  await world.controller.dispatch({ type: "addVacation", placeId: "place-1", ...trip });
  const changes = { start: "2026-12-20", end: "2026-12-30", label: "Longer break" };
  await world.controller.dispatch({
    type: "changeVacation",
    placeId: "place-1",
    original: winter,
    changes,
  });
  assert.deepEqual(vacationsOfPlace(world.controller, "place-1"), [changes, trip]);
  await world.controller.dispatch({ type: "showMonth", offset: 1 });
  const row = world.controller.getState().grid[0];
  assert.equal(row[19].fill.first, "vacation");
  assert.equal(row[30].fill.first, null);
  await world.controller.dispatch({
    type: "removeVacation",
    placeId: "place-1",
    vacation: changes,
  });
  assert.deepEqual(vacationsOfPlace(world.controller, "place-1"), [trip]);
  const saves = world.saves.length;
  await world.controller.dispatch({
    type: "removeVacation",
    placeId: "place-1",
    vacation: changes,
  });
  assert.equal(world.saves.length, saves);
});

test("test_vac_006_vacation_changes_are_saved_and_restored", async () => {
  const first = setup();
  await openWithSara(first);
  await first.controller.dispatch({ type: "addVacation", placeId: "place-1", ...winter });
  await first.controller.dispatch({ type: "addVacation", placeId: "place-2", ...winter });
  await first.controller.dispatch({ type: "removeVacation", placeId: "place-2", vacation: winter });
  const stored = JSON.parse(JSON.stringify(first.store.saved));
  const second = setup({ store: { saved: parseSettings(stored, wholeDay) } });
  await second.controller.dispatch({ type: "open" });
  assert.deepEqual(vacationsOfPlace(second.controller, "place-1"), [winter]);
  assert.deepEqual(vacationsOfPlace(second.controller, "place-2"), []);
});

/**
 * @returns {Promise<ReturnType<typeof setup>>} A page with London, Washington and Tokyo, in this
 *   order (place-1 to place-3).
 */
async function threePlaces() {
  const world = setup();
  await world.controller.dispatch({ type: "open" });
  for (const cityId of ["london", "washington-dc", "tokyo"]) {
    await world.controller.dispatch({ type: "addPlace", cityId });
  }
  return world;
}

test("test_pin_003_pin_place_moves_it_first_in_the_picker_the_grid_and_the_places_ex_039", async () => {
  const { controller } = await threePlaces();
  await controller.dispatch({ type: "pinPlace", placeId: "place-3" });
  const state = controller.getState();
  assert.deepEqual(placeIds(controller), ["place-3", "place-1", "place-2"]);
  assert.deepEqual(
    state.picker.map((row) => row.placeId),
    ["place-3", "place-1", "place-2"],
  );
  assert.equal(state.grid.length, 3);
});

test("test_pin_003_pin_place_saves_the_order_and_a_new_controller_reads_it_ex_039", async () => {
  const { controller, store, saves } = await threePlaces();
  const before = saves.length;
  await controller.dispatch({ type: "pinPlace", placeId: "place-2" });
  assert.equal(saves.length, before + 1);
  const reloaded = setup({ store });
  await reloaded.controller.dispatch({ type: "open" });
  assert.deepEqual(placeIds(reloaded.controller), ["place-2", "place-1", "place-3"]);
});

test("test_pin_004_pin_place_of_the_first_place_changes_and_saves_nothing_ex_039", async () => {
  const { controller, saves } = await threePlaces();
  const before = saves.length;
  await controller.dispatch({ type: "pinPlace", placeId: "place-1" });
  assert.equal(saves.length, before);
  assert.deepEqual(placeIds(controller), ["place-1", "place-2", "place-3"]);
});

test("test_pin_003_pin_place_of_an_unknown_id_changes_and_saves_nothing", async () => {
  const { controller, saves } = await threePlaces();
  const before = saves.length;
  await controller.dispatch({ type: "pinPlace", placeId: "nope" });
  assert.equal(saves.length, before);
  assert.deepEqual(placeIds(controller), ["place-1", "place-2", "place-3"]);
});

test("test_pin_003_pin_place_keeps_a_following_marker_at_now", async () => {
  const { controller } = await threePlaces();
  await controller.dispatch({ type: "pinPlace", placeId: "place-3" });
  const state = controller.getState();
  assert.equal(state.marker.instant, start);
  assert.equal(state.following, true);
});

test("test_pin_003_pin_place_keeps_a_moved_marker_inside_the_window", async () => {
  const { controller } = await threePlaces();
  await controller.dispatch({ type: "setMarker", instant: start + 20 * 60 * 60 * 1000 });
  await controller.dispatch({ type: "pinPlace", placeId: "place-3" });
  const state = controller.getState();
  assert.ok(state.settings);
  const window = pickerWindow(state.settings, state.selectedDay);
  assert.ok(window);
  assert.ok(state.marker.instant >= window.from && state.marker.instant < window.to);
  assert.equal(state.following, false);
});
