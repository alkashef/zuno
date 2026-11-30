# Plan — Zuno

Only unfinished milestones. Delete a milestone's row and block in the commit that finishes it; git
history is the record. Template: `docs/workflow.md`.

**Next milestone number: M65**

## Milestones at a glance

| Milestone                        | Description                                                                        | Model  | Effort | Status |
| -------------------------------- | ---------------------------------------------------------------------------------- | ------ | ------ | ------ |
| **M64** Release notice: the line | The line above the header with the summary, the list of changes and a close button | sonnet | high   | open   |

## Milestones

Every Gate below also requires: `npm test`, `npm run typecheck`, `npm run lint`,
`npm run lint:css` and `npm run format:check` pass, and docs the change made inaccurate are updated
(`docs/design.md` rows of the modules changed, `README.md`).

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
