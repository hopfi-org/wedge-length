const version = '88e2c56c2eeb';
const cachePrefix = 'wedge-length-';
const cacheName = `${cachePrefix}${version}`;
const files = [
  './',
  'app.js',
  'core/backup.js',
  'core/catalogue.js',
  'core/domain-error.js',
  'core/matrix.js',
  'core/migrations.js',
  'core/practice-log.js',
  'core/settings.js',
  'core/shot.js',
  'i18n/de.js',
  'i18n/en.js',
  'i18n/texts.js',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'index.html',
  'manifest.webmanifest',
  'storage/indexeddb.js',
  'styles.css',
  'ui/bag.js',
  'ui/club-label.js',
  'ui/confirm.js',
  'ui/dom.js',
  'ui/entry.js',
  'ui/errors.js',
  'ui/export.js',
  'ui/history.js',
  'ui/home.js',
  'ui/install.js',
  'ui/left-open.js',
  'ui/matrix.js',
  'ui/screen-on.js',
  'ui/session-heading.js',
  'ui/settings.js',
  'ui/setup.js',
  'ui/shot-editing.js',
  'ui/shot-form.js',
];

self.addEventListener('install', (event) => {
  // GitHub Pages lets the HTTP cache serve files for ten minutes, which would mix two versions.
  const requests = files.map((file) => new Request(file, { cache: 'reload' }));
  event.waitUntil(caches.open(cacheName).then((cache) => cache.addAll(requests)));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(removeOldCaches());
});

self.addEventListener('fetch', (event) => {
  event.respondWith(fromCacheFirst(event.request));
});

async function removeOldCaches() {
  // The origin is shared with other GitHub Pages sites, so only our own caches may go.
  const names = await caches.keys();
  const old = names.filter((name) => name.startsWith(cachePrefix) && name !== cacheName);
  await Promise.all(old.map((name) => caches.delete(name)));
}

async function fromCacheFirst(request) {
  const cache = await caches.open(cacheName);
  return (await cache.match(request, { ignoreSearch: true })) ?? fetch(request);
}
