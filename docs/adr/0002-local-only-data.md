# Local-only data, with JSON as the only way in or out

There is no backend. All data is stored locally on the device. The only way to move data on or off the device is JSON import and export, and that is also the user's backup mechanism.

## Consequences

- No accounts, sync or server-side backup. If the user loses the device without an export, the data is lost.
- Data is stored in IndexedDB, and the app asks the browser to keep it persistently so Android is less likely to clear it.
- The JSON format is a long-lived interface. Every export has a `schemaVersion`. The app migrates older versions on import and rejects newer ones.
- Import replaces all data on the device, after confirmation. There's no merge.
