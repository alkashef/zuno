# Plan — Zuno

Only unfinished milestones. Delete a milestone's row and block in the commit that finishes it; git
history is the record. Template: `docs/workflow.md`.

**Next milestone number: M65**

## Milestones at a glance

| Milestone                       | Description                                           | Model  | Effort | Status   |
| ------------------------------- | ----------------------------------------------------- | ------ | ------ | -------- |
| **M61** 24-hour time: logic and display | A saved 24-hour setting shows every time of day as 09:25; 12-hour stays the default | sonnet | high | open |
| **M62** Time format setting | A 12-hour or 24-hour choice in Settings that the whole page follows at once | sonnet | medium | open |
| **M63** Release notice: logic | The release note is built into the page; the controller shows it until it is closed and remembers that | sonnet | medium | open |
| **M64** Release notice: the line | The line above the header with the summary, the list of changes and a close button | sonnet | high | open |

## Milestones

Every Gate below also requires: `npm test`, `npm run typecheck`, `npm run lint`,
`npm run lint:css` and `npm run format:check` pass, and docs the change made inaccurate are updated
(`docs/design.md` rows of the modules changed, `README.md`).

### M61 — 24-hour time: logic and display

- **Refs:** DSP-005, DSP-002, SET-020, SET-004, EX-006, EX-040, DEC-040.
- **Owner:** `src/domain/format.js` (`TimeFormat` and the formatters), `src/domain/settings.js`
  (`timeFormat`, `withTimeFormat`), `src/domain/places.js` (`placePin`), `src/controller.js`
  (`setTimeFormat`) and the views that show a time: `header.js`, `map.js`, `picker.js`,
  `picker-hover.js`, `settings-file.js` and `settings.js`. `main.js` only if a connection changes.
- **Tests first:**
  - `tests/unit/format.test.js`: `test_dsp_005_time_is_a_two_digit_hour_with_no_am_or_pm_ex_040`,
    `test_dsp_005_midnight_and_the_end_of_the_day_are_00_00_ex_040`,
    `test_dsp_005_updated_time_follows_the_format`.
  - `tests/unit/places.test.js`: `test_dsp_005_a_map_pin_time_follows_the_format`.
  - `tests/unit/settings.test.js`: `test_set_020_default_time_format_is_12_hour`,
    `test_set_020_a_saved_record_without_a_time_format_reads_as_12_hour`,
    `test_set_020_a_value_that_is_not_a_time_format_is_refused`.
  - `tests/e2e/controller-settings.test.js`:
    `test_set_020_set_time_format_is_saved_and_read_by_a_second_controller`.
  - `tests/e2e/ui/settings-display.test.js`:
    `ui_dsp_005_a_saved_24_hour_setting_shows_every_time_without_am_or_pm` (map labels, picker rows,
    hour axis, hover time, marker description, "Updated" time, working-hours lists and an imported
    file's time).
  - Changed: the existing tests of the three formatters and of `placePin` pass `12h`, because
    DSP-002 changed; their expected text does not change.
- **Build:** DEC-040 without the choice in Settings. `TimeFormat` is a frozen object of
  `domain/format.js`; `formatTime`, `formatMinutes`, `formatClock` and `placePin` take the format as
  a required last argument. The settings hold `timeFormat` (a record without it reads as `12h`;
  another value refuses the record); `withTimeFormat` and the action `setTimeFormat` work as the
  theme's do. Every view passes the saved format, and the list of imported files redraws when it
  changes. `views/settings.js` only passes the format to its working-hours lists; M62 moves them.
  No release note in this milestone: `data/release-note.js` does not exist yet, and M63 creates it
  with approved text that names this feature.
- **Gate:** the browser tests pass in the four browsers; the report names the existing tests changed.

### M62 — Time format setting

- **Refs:** SET-020, DSP-002, DSP-005, SET-004, SET-005, EX-041, DEC-040.
- **Owner:** new `src/views/settings-time.js` (view layer: the working-hours lists and the
  time-format choice), `src/views/settings.js` (hands the lists over), `#settings-panel-template` in
  `src/index.html` (the fieldset in the Display card), `src/settings.css`, `src/main.js` (passes the
  factory).
- **Tests first:** `tests/e2e/ui/settings-display.test.js`:
  `ui_set_020_the_time_format_choice_starts_at_12_hour_ex_041`,
  `ui_set_020_choosing_24_hour_changes_every_time_without_a_reload_ex_041`,
  `ui_set_020_the_choice_stays_after_a_reload_and_12_hour_returns_ex_041`,
  `ui_set_005_the_working_hours_lists_keep_their_times_when_the_format_changes`,
  `ui_set_020_the_choice_works_from_the_keyboard`.
- **Build:** DEC-040. Move the working-hours lists from `views/settings.js` to
  `views/settings-time.js`, which also owns a fieldset "Time format" above Theme, with the radio
  buttons "12-hour" and "24-hour" and the hint of the canvas board `Proposal-Settings-Time`. It
  dispatches `setWorkingHours` and `setTimeFormat` and, on a new format, renames the options of the
  lists and keeps the chosen times. The README's "What it does" names the choice. No release note in
  this milestone: M63 creates it.
- **Gate:** `views/settings.js` is shorter than before; the existing working-hours tests pass
  unchanged; the browser tests pass in the four browsers, and the new choice is readable in the light
  and the dark theme.

### M63 — Release notice: logic

- **Refs:** REL-001 to REL-005, SET-014, EX-043, DEC-041, DEC-022.
- **Owner:** new `data/release-note.js` (data: the note), new `src/domain/release-note.js` (logic:
  reads and checks the note and the closed record), new `src/controller-release.js` (logic: the
  notice's workflows), `src/controller.js`, `src/config.js` (`releaseStorageKey`), `src/main.js`.
- **Tests first:**
  - `tests/unit/release-note.test.js` (new):
    `test_rel_001_the_committed_note_has_an_id_a_one_line_summary_and_changes`,
    `test_rel_001_a_note_missing_its_id_summary_or_changes_is_refused`,
    `test_rel_001_a_summary_of_two_lines_is_refused`,
    `test_rel_005_a_stored_record_that_is_not_valid_reads_as_none`,
    `test_rel_002_a_record_closes_only_the_release_it_names_ex_043`.
  - `tests/unit/build.test.js`: `test_rel_001_the_built_page_holds_the_committed_note`.
  - `tests/e2e/controller-release.test.js` (new):
    `test_rel_002_open_with_no_record_shows_the_notice_with_the_list_closed`,
    `test_rel_002_open_shows_the_notice_with_no_places`,
    `test_rel_003_toggle_opens_the_list`,
    `test_rel_004_toggle_again_closes_the_list_and_keeps_the_notice`,
    `test_rel_005_close_removes_the_notice_and_saves_the_release_ex_043`,
    `test_rel_005_close_saves_no_settings`,
    `test_rel_005_the_same_release_stays_closed_for_a_second_controller_ex_043`,
    `test_rel_002_a_new_release_shows_the_notice_again_ex_043`.
  - Changed: `tests/unit/import-rules.test.js` gains the two import rules of DEC-041; the four
    controller test files pass a fake note and release storage.
- **Build:** DEC-041 without the view. `data/release-note.js` exports `releaseNote` with `id` the
  date of this milestone's run (`YYYY-MM-DD`), the summary "12-hour or 24-hour time" and the changes
  "Choose 12-hour or 24-hour time in Settings.", "Press the pin on a place's card to make it the
  first place." and "Press Now to bring the time marker back to the current time." (text approved by
  the user on 2026-11-30). Add the domain module, the controller module and its connections, the
  setting `releaseStorageKey` (`zuno.release`) and, in `main.js`, the third storage record. Nothing
  new shows on the page.
- **Gate:** the note's text is exactly the approved text; the existing controller tests change only
  to pass the two new dependencies.

### M64 — Release notice: the line

- **Refs:** REL-002 to REL-005, EX-042, EX-043, NFR-001, DEC-041.
- **Owner:** new `src/views/release-notice.js` (view layer: the notice), new
  `src/release-notice.css`, `src/styles.css` (imports it), `src/index.html`, `src/theme.css`
  (`--color-notice`), `src/main.js`, `tests/e2e/ui/page-fixture.js`.
- **Tests first:** `tests/e2e/ui/release-notice.test.js` (new):
  `ui_rel_002_the_line_shows_above_the_header_on_a_first_visit_ex_042`,
  `ui_rel_003_see_whats_new_lists_the_changes_and_reads_hide_ex_042`,
  `ui_rel_004_hide_closes_the_list_and_keeps_the_line_ex_042`,
  `ui_rel_005_close_removes_the_notice_also_after_a_reload_ex_043`,
  `ui_rel_005_a_later_build_with_the_same_note_shows_nothing_ex_043`,
  `ui_rel_002_a_build_with_a_new_note_shows_only_its_changes_ex_043`,
  `ui_rel_002_the_committed_summary_takes_one_line_at_1280_px`,
  `ui_rel_005_close_moves_the_focus_to_refresh`,
  `ui_rel_003_the_buttons_work_from_the_keyboard`.
- **Build:** DEC-041. The view draws the region "What's new in this release" above the header, as the
  canvas board `Proposal-Notice-Bar` shows it, inserts text with `textContent`, dispatches
  `toggleReleaseList` and `closeReleaseNotice` and, after a close, focuses the Refresh button. Add
  the token `--color-notice` (`#dff3f3` light, `#161b2a` dark). The fixture closes the committed
  note unless a test asks for the notice, and can build the page with an invented note from a scratch
  copy of `src/` and `data/`, again to the same file. The README's "What it does" names the notice.
  The release note does not change in this milestone: M63 holds the approved text.
- **Gate:** the existing browser tests pass with no change but the fixture's; the browser tests pass
  in the four browsers; the page makes no new request (NFR-001).

## Human checks

For the user, after the run. A session cannot do them.

- ICN-001, DEC-038: open `dist/zuno.html` in Chrome, Edge, Firefox and Safari and look at the tab.
  Playwright cannot see the tab, and an older Safari may show no icon.
- PIN-001, PIN-002, DEC-039: look at the pins in the picker and in the settings, light and dark.
- PCK-012, PCK-013, DEC-037: leave the page open for a few minutes, then drag the marker, wait a
  minute, and press Now; look at the Now button's muted and normal look.
- The "Zuno UI" canvas does not show the Now button, the pins or the tab icon (design, DEC-037 to
  DEC-039): update it if you keep it as the visual reference.
- SET-020, DSP-005, DEC-040: choose 24-hour in Settings and look at the map, the picker and the
  working-hours lists, light and dark.
- REL-002 to REL-005, DEC-041: on the published page, read the notice, open its list, close it and
  reload; do the same with a downloaded `zuno.html`.
- The "Zuno UI" canvas still holds the rejected board `Proposal-Notice-Banner`: delete it there.
