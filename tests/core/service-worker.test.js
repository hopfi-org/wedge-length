import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readdir, readFile } from 'node:fs/promises';
import { relative, sep } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const appRoot = fileURLToPath(new URL('../../app/', import.meta.url));
const serviceWorker = await readFile(`${appRoot}sw.js`, 'utf8');

const entries = await readdir(appRoot, { recursive: true, withFileTypes: true });
const appFiles = entries
  .filter((entry) => entry.isFile() && !entry.name.startsWith('.'))
  .map((entry) => relative(appRoot, `${entry.parentPath}${sep}${entry.name}`).split(sep).join('/'))
  .filter((path) => path !== 'sw.js')
  .sort();

test('the service worker caches every app file', () => {
  const list = serviceWorker.match(/const files = \[(.*?)\];/s)[1];
  const cached = [...list.matchAll(/'([^']*)'/g)].map(([, path]) => path).sort();

  assert.deepEqual(cached, ['./', ...appFiles].sort());
});

test('the service worker version changes whenever an app file does', async () => {
  const hash = createHash('sha256');
  for (const path of appFiles) {
    hash.update(path).update(await readFile(`${appRoot}${path}`));
  }
  const expected = hash.digest('hex').slice(0, 12);
  const actual = serviceWorker.match(/const version = '([^']*)'/)[1];

  assert.equal(actual, expected, `set the version in app/sw.js to '${expected}'`);
});
