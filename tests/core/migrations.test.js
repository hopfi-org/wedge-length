import assert from 'node:assert/strict';
import { test } from 'node:test';
import { migrate, migrations, schemaVersion } from '../../app/core/migrations.js';

const passedThrough = (version) => (file) => ({ ...file, passed: [...(file.passed ?? []), version] });
const threeVersions = [1, 2, 3].map(passedThrough);

test('an older file is upgraded one version at a time up to the current one', () => {
  assert.deepEqual(migrate({ schemaVersion: 1 }, threeVersions), { schemaVersion: 3, passed: [2, 3] });
  assert.deepEqual(migrate({ schemaVersion: 2 }, threeVersions), { schemaVersion: 3, passed: [3] });
});

test('a file of the current version is left as it is', () => {
  assert.deepEqual(migrate({ schemaVersion: 3 }, threeVersions), { schemaVersion: 3 });
});

test('the current schema version is 1 and its step changes nothing', () => {
  const file = { schemaVersion: 1, clubs: [] };

  assert.equal(schemaVersion, 1);
  assert.equal(migrations.length, 1);
  assert.deepEqual(migrations[0](file), file);
});

test('a version without a place in the chain cannot be upgraded', () => {
  for (const version of [undefined, 0, 1.5, '1']) {
    assert.throws(() => migrate({ schemaVersion: version }), { code: 'invalid-file' });
  }
  assert.throws(() => migrate({ schemaVersion: 2 }), { code: 'newer-version' });
});
