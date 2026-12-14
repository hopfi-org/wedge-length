import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createPracticeLog } from '../../app/core/practice-log.js';
import { createMemoryStorage } from '../support/memory-storage.js';

function adjustableClock(start) {
  let time = Date.parse(start);
  return Object.assign(() => new Date(time), {
    set(moment) {
      time = Date.parse(moment);
    },
  });
}

async function setUpLog({ clubs = [{ catalogueKey: '7-iron' }] } = {}) {
  const clock = adjustableClock('2026-03-01T10:00:00.000Z');
  const log = createPracticeLog({ storage: createMemoryStorage(), clock });
  await log.completeSetup({ language: 'de', distanceUnit: 'yards', clubs });
  return { log, clock };
}

async function recordShot(log, entry = { carry: 130 }) {
  const { bag } = await log.currentState();
  await log.recordShot({ clubId: bag[0].id, swingLength: 'full', ...entry });
}

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

test('the export holds the schema version, unit, settings, all clubs and all sessions with their shots', async () => {
  const { log, clock } = await setUpLog({ clubs: [{ catalogueKey: 'pw' }, { catalogueKey: '7-iron', name: 'Blade' }] });
  const [iron, wedge] = (await log.currentState()).bag;
  await log.startSession();
  clock.set('2026-03-01T10:05:00.000Z');
  await log.recordShot({ clubId: iron.id, swingLength: 'full', carry: 130, total: 140 });
  clock.set('2026-03-01T11:00:00.000Z');
  await log.closeSession();
  await log.retireClub(wedge.id);
  clock.set('2026-03-02T09:00:00.000Z');
  await log.startSession();
  clock.set('2026-03-02T09:30:00.000Z');

  const data = await log.exportData();

  const [first, second] = data.sessions;
  assert.deepEqual(data, {
    schemaVersion: 1,
    distanceUnit: 'yards',
    settings: { language: 'de', lastExportedAt: '2026-03-02T09:30:00.000Z' },
    clubs: [
      { id: iron.id, catalogueKey: '7-iron', name: 'Blade', retired: false },
      { id: wedge.id, catalogueKey: 'pw', name: null, retired: true },
    ],
    sessions: [
      {
        id: first.id,
        startedAt: '2026-03-01T10:00:00.000Z',
        endedAt: '2026-03-01T11:00:00.000Z',
        shots: [{
          id: first.shots[0].id,
          clubId: iron.id,
          swingLength: 'full',
          carry: 130,
          total: 140,
          recordedAt: '2026-03-01T10:05:00.000Z',
        }],
      },
      { id: second.id, startedAt: '2026-03-02T09:00:00.000Z', endedAt: null, shots: [] },
    ],
  });
  for (const id of [iron.id, wedge.id, first.id, second.id, first.shots[0].id]) assert.match(id, uuid);
});

test('nothing can be exported before setup', async () => {
  const log = createPracticeLog({ storage: createMemoryStorage(), clock: () => new Date() });

  await assert.rejects(log.exportData(), { code: 'setup-not-done' });
});

test('a recorded export is remembered in the settings', async () => {
  const { log, clock } = await setUpLog();
  const data = await log.exportData();
  clock.set('2026-03-01T10:01:00.000Z');

  await log.recordExport(data.settings.lastExportedAt);

  assert.deepEqual((await log.currentState()).settings, {
    language: 'de',
    distanceUnit: 'yards',
    lastExportedAt: '2026-03-01T10:00:00.000Z',
  });
});

test('changing the language keeps the last export time', async () => {
  const { log } = await setUpLog();
  await log.recordExport('2026-03-01T10:00:00.000Z');

  await log.changeLanguage('en');

  assert.equal((await log.currentState()).settings.lastExportedAt, '2026-03-01T10:00:00.000Z');
});

test('no backup is due while there are no shots', async () => {
  const { log, clock } = await setUpLog();
  await log.startSession();
  assert.equal(await log.backupDue(), false);

  await log.recordExport('2026-03-01T10:00:00.000Z');
  clock.set('2027-03-01T10:00:00.000Z');

  assert.equal(await log.backupDue(), false);
});

test('a backup is due as soon as there are shots that were never exported', async () => {
  const { log } = await setUpLog();
  await log.startSession();

  await recordShot(log);

  assert.equal(await log.backupDue(), true);
});

test('shots newer than the last export make a backup due only once it is more than 30 days old', async () => {
  const { log, clock } = await setUpLog();
  await log.startSession();
  await log.recordExport('2026-03-01T10:00:00.000Z');
  clock.set('2026-03-01T10:00:00.001Z');
  await recordShot(log);

  clock.set('2026-03-31T10:00:00.000Z');
  assert.equal(await log.backupDue(), false);

  clock.set('2026-03-31T10:00:00.001Z');
  assert.equal(await log.backupDue(), true);
});

test('an old export is enough while no shot is newer than it', async () => {
  const { log, clock } = await setUpLog();
  await log.startSession();
  await recordShot(log);
  await log.recordExport('2026-03-01T10:00:00.000Z');

  clock.set('2027-03-01T10:00:00.000Z');

  assert.equal(await log.backupDue(), false);
});

test('a new export settles a due backup', async () => {
  const { log, clock } = await setUpLog();
  await log.startSession();
  await recordShot(log);
  clock.set('2026-05-01T10:00:00.000Z');

  await log.recordExport((await log.exportData()).settings.lastExportedAt);

  assert.equal(await log.backupDue(), false);
});

test('asking whether a backup is due exports nothing', async () => {
  const { log } = await setUpLog();
  await log.startSession();
  await recordShot(log);

  await log.backupDue();

  assert.equal((await log.currentState()).settings.lastExportedAt, undefined);
});
