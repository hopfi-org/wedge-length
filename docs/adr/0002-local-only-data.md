# Local-only data, with JSON as the only way in or out

There is no backend. All data is stored locally on the device. The only way to move data on or off the device is JSON import and export, and that is also the user's backup mechanism.

## Consequences

- No accounts, sync or server-side backup. If the user loses the device without an export, the data is lost.
- The JSON format is a long-lived public interface. Changing its schema needs a migration path for older exports.
- Which browser storage API to use (localStorage, IndexedDB, etc.) is still open.
