# Requirements

Scope of the first release. Domain terms are defined in [GLOSSARY.md](../GLOSSARY.md). Architecture decisions are in [docs/adr/](adr/).

## Product

A mobile app for one golfer that records the carry and total of practice shots for each club and swing length. It shows the results as a distance matrix, so the golfer knows their real distances.

## Settings and first start

- There is exactly one golfer per installation, with no profiles or accounts.
- First start runs a setup, in this order:
  1. Language: German or English.
  2. Distance unit: metres or yards. The screen states that the unit can't be changed later.
  3. Bag: at least one club.
- Nothing can be recorded until the bag has at least one club.
- The language can be changed in settings at any time. Both languages are fully supported.
- The distance unit can't be changed. It's only a label: values are never converted ([ADR-0004](adr/0004-fixed-distance-unit.md)).
- "Delete all data" offers an export first, then asks for confirmation, then restarts the first-start setup.

## Clubs and bag

- Only irons and wedges exist in the app.
- A club is picked from a fixed catalogue:
  - irons 2–9;
  - PW;
  - wedges by loft, 46° to 64° in 2° steps.
- A club can also get an optional name of the golfer's choosing, which tells two clubs of the same catalogue entry apart.
- Clubs are ordered by catalogue position, from long irons to the highest loft.
- A club removed from the bag is retired:
  - it disappears from shot entry;
  - it keeps its shots;
  - it can be put back in the bag.

## Sessions

- The golfer starts and closes a session by hand. Nothing starts or closes a session automatically.
- At most one session is open at a time. Starting a new one requires closing the open one first.
- A session stores its start time and end time, nothing else (no place, notes, conditions or measurement source).
- When the app opens with a session still open, it asks whether to continue the session or close it. Closing it there sets the end time to the last shot's time, or to the start time if the session has no shots.
- Closing a session with no shots deletes it, after confirmation.
- In a closed session, the golfer can:
  - edit shots;
  - delete shots;
  - delete the whole session.
- Shots can't be added to a closed session, and session start and end times can't be edited.
- Deleting a shot or a session asks for confirmation. There's no undo.

### Session list

- Sessions are listed newest first, each showing its date, duration and shot count.
- Opening a session shows its shots grouped by club and swing length, with the edit and delete actions above.

## Shots

- A shot belongs to exactly one session.
- A shot records:
  - a club;
  - a swing length: ¼, ½, ¾ or full;
  - at least one of carry and total.
- Distances are positive whole numbers. There is no upper limit.
- Carry isn't checked against total. Total can be less than carry, for example when backspin pulls the ball back.
- Mishits aren't recorded. There are no shot series: every shot carries its own club and swing length.
- Each shot gets an automatic timestamp. It's used only for ordering and can't be edited.
- In any session, open or closed, a shot's club, swing length, carry and total can all be edited.

### Fast entry

- Club and swing length are picked with large buttons. They stay selected for the next shot, so the golfer only types distances for a run of shots with the same club.
- Carry and total are typed on a numeric keypad.
- A shot is saved with one tap.
- The last few shots appear below the entry form, where they can be edited or deleted.

## Distance matrix

- The matrix has one cell per club × swing length. Each cell shows:
  - median carry;
  - median total;
  - number of shots;
  - min–max range.
- Each median only uses the shots that have that value.
- Medians are computed from the exact stored values and shown rounded down to a whole number.
- By default the matrix covers all sessions. It can be filtered to one session or to a date range.
- Retired clubs are hidden by default, with a toggle to show them.

## Data, import and export

The data rules come from [ADR-0002](adr/0002-local-only-data.md).

- All data stays on the device, in IndexedDB. The app asks the browser to keep it persistently.
- Export produces one complete JSON file containing:
  - settings;
  - the bag, including retired clubs;
  - all sessions and shots.
- The export is saved as a `.json` download. It isn't offered to the Android share sheet, because Chrome doesn't allow sharing JSON files. There's no partial export.
- Every export has a `schemaVersion`. Import migrates older versions and rejects newer versions with a clear message.
- Import is rejected if the file's distance unit differs from the installation's unit.
- Import replaces all data on the device, after a confirmation that says the current data will be lost. There's no merge.
- Settings shows the date of the last export.
- A banner suggests exporting when there are shots newer than the last export and the last export is more than 30 days old. Nothing is exported automatically.

## Platform

The platform rules come from [ADR-0001](adr/0001-vanilla-web-stack.md) and [ADR-0003](adr/0003-android-pwa-mobile-first.md).

- The app is an Android PWA, mobile first, and works fully offline.
- It's hosted on GitHub Pages from this repository.
- App updates download in the background and take effect the next time the app starts. Nothing reloads while the golfer is entering shots.
- It has a high-contrast light theme, plus a dark theme that follows the system setting.
- Touch targets are at least 48 px. The app works in portrait only.

## Quality

- The code is modular and maintainable.
- Automated tests run with `node --test` and cover:
  - the data model and validation;
  - the median and distance matrix calculations;
  - JSON import and export, including schema migrations.
- End-to-end tests run with Playwright in mobile Chromium and cover:
  - the UI flows;
  - data surviving a reload in IndexedDB;
  - offline use.
