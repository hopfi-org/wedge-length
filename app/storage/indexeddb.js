const databaseName = 'wedge-length';
const storeNames = ['settings', 'clubs', 'sessions'];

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
    request.result.createObjectStore('settings', { autoIncrement: true });
    request.result.createObjectStore('clubs', { keyPath: 'id' });
    request.result.createObjectStore('sessions', { keyPath: 'id' });
  };
  return resultOf(request);
}

function resultOf(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}
