const databaseName = 'wedge-length';
const stores = {
  settings: { autoIncrement: true },
  clubs: { keyPath: 'id' },
  sessions: { keyPath: 'id' },
};
const storeNames = Object.keys(stores);

export function createIndexedDbStorage() {
  let database;
  const open = () => (database ??= openDatabase());
  return {
    async load() {
      const transaction = (await open()).transaction(storeNames, 'readonly');
      const [settings, clubs, sessions] = await Promise.all(
        storeNames.map((name) => resultOf(transaction.objectStore(name).getAll())),
      );
      return { settings: settings[0] ?? null, clubs, sessions };
    },

    async save({ settings, clubs = [] }) {
      const transaction = (await open()).transaction(['settings', 'clubs'], 'readwrite');
      const completion = completionOf(transaction);
      try {
        if (settings) transaction.objectStore('settings').put(settings, 'settings');
        for (const club of clubs) transaction.objectStore('clubs').put(club);
      } catch (failure) {
        completion.catch(() => {});
        transaction.abort();
        throw failure;
      }
      await completion;
    },
  };
}

function openDatabase() {
  const request = indexedDB.open(databaseName, 1);
  request.onupgradeneeded = () => {
    for (const [name, options] of Object.entries(stores)) {
      request.result.createObjectStore(name, options);
    }
  };
  return resultOf(request);
}

function resultOf(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function completionOf(transaction) {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onabort = () => reject(transaction.error);
  });
}
