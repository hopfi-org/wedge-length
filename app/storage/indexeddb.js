const databaseName = 'wedge-length';
const stores = {
  settings: { autoIncrement: true },
  clubs: { keyPath: 'id' },
  sessions: { keyPath: 'id' },
};
const storeNames = Object.keys(stores);

export function createIndexedDbStorage() {
  let database;
  return {
    async load() {
      database ??= openDatabase();
      const transaction = (await database).transaction(storeNames, 'readonly');
      const [settings, clubs, sessions] = await Promise.all(
        storeNames.map((name) => resultOf(transaction.objectStore(name).getAll())),
      );
      return { settings: settings[0] ?? null, clubs, sessions };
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
