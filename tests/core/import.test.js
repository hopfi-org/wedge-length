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

async function setUpLog({ language = 'de', distanceUnit = 'yards', clubs = [{ catalogueKey: '7-iron' }] } = {}) {
  const clock = adjustableClock('2026-03-01T10:00:00.000Z');
  const log = createPracticeLog({ storage: createMemoryStorage(), clock });
  await log.completeSetup({ language, distanceUnit, clubs });
  return { log, clock };
}

async function filledLog() {
  const { log, clock } = await setUpLog({ clubs: [{ catalogueKey: 'pw' }, { catalogueKey: '7-iron', name: 'Blade' }] });
  const [iron, wedge] = (await log.currentState()).bag;
  await log.startSession();
  await log.recordShot({ clubId: iron.id, swingLength: 'full', carry: 130, total: 140 });
  await log.recordShot({ clubId: wedge.id, swingLength: 'half', total: 60 });
  clock.set('2026-03-01T11:00:00.000Z');
  await log.closeSession();
  await log.retireClub(wedge.id);
  clock.set('2026-03-02T09:00:00.000Z');
  await log.startSession();
  await log.recordShot({ clubId: iron.id, swingLength: 'quarter', carry: 40 });
  return { log, clock };
}

const exportedText = async (log) => JSON.stringify(await log.exportData());

test('importing an export brings back everything that was in it', async () => {
  const source = await filledLog();
  const data = await source.log.exportData();
  const { log, clock } = await setUpLog({ language: 'en', clubs: [{ catalogueKey: '56-wedge' }] });
  await log.startSession();
  await log.recordShot({ clubId: (await log.currentState()).bag[0].id, swingLength: 'full', carry: 80 });
  clock.set(data.settings.lastExportedAt);

  await log.importData(JSON.stringify(data));

  assert.deepEqual(await log.exportData(), data);
});

async function assertRejected(log, text, code) {
  const before = await log.exportData();

  await assert.rejects(log.importData(text), { code });

  assert.deepEqual(await log.exportData(), before);
}

test('an export in another distance unit is rejected and the data stays unchanged', async () => {
  const source = await setUpLog({ distanceUnit: 'metres' });
  const { log } = await filledLog();

  await assertRejected(log, await exportedText(source.log), 'unit-mismatch');
});

test('an export from a newer app version is rejected and the data stays unchanged', async () => {
  const { log } = await filledLog();
  const data = await log.exportData();

  await assertRejected(log, JSON.stringify({ ...data, schemaVersion: 2, somethingNew: true }), 'newer-version');
});

function broken(data, change) {
  const copy = structuredClone(data);
  change(copy);
  return JSON.stringify(copy);
}

const corruptions = {
  'no schema version': (data) => delete data.schemaVersion,
  'a schema version of 0': (data) => { data.schemaVersion = 0; },
  'a textual schema version': (data) => { data.schemaVersion = '1'; },
  'no distance unit': (data) => delete data.distanceUnit,
  'an unknown distance unit': (data) => { data.distanceUnit = 'feet'; },
  'no settings': (data) => delete data.settings,
  'an unknown language': (data) => { data.settings.language = 'fr'; },
  'no last export time': (data) => delete data.settings.lastExportedAt,
  'no clubs': (data) => delete data.clubs,
  'an empty bag': (data) => { data.clubs = []; data.sessions = []; },
  'only retired clubs': (data) => { for (const club of data.clubs) club.retired = true; },
  'a club that is not an object': (data) => { data.clubs.push(null); },
  'a club without an id': (data) => delete data.clubs[0].id,
  'two clubs with one id': (data) => { data.clubs.push(data.clubs[0]); },
  'a club outside the catalogue': (data) => { data.clubs[0].catalogueKey = 'driver'; },
  'a numeric club name': (data) => { data.clubs[0].name = 7; },
  'no retired flag': (data) => delete data.clubs[0].retired,
  'no sessions': (data) => delete data.sessions,
  'sessions that are not a list': (data) => { data.sessions = {}; },
  'a session without an id': (data) => delete data.sessions[0].id,
  'two sessions with one id': (data) => { data.sessions.push({ ...data.sessions[0], shots: [] }); },
  'a session without a start time': (data) => delete data.sessions[0].startedAt,
  'a session start that is no time': (data) => { data.sessions[0].startedAt = 'yesterday'; },
  'a session start outside UTC': (data) => { data.sessions[0].startedAt = '2026-03-01T11:00:00.000+01:00'; },
  'a session without an end field': (data) => delete data.sessions[0].endedAt,
  'two open sessions': (data) => { data.sessions[0].endedAt = null; },
  'a session without shots list': (data) => delete data.sessions[0].shots,
  'a shot without an id': (data) => delete data.sessions[0].shots[0].id,
  'two shots with one id': (data) => { data.sessions[1].shots.push(data.sessions[0].shots[0]); },
  'a shot of an unknown club': (data) => { data.sessions[0].shots[0].clubId = data.sessions[0].id; },
  'an unknown swing length': (data) => { data.sessions[0].shots[0].swingLength = 'half-ish'; },
  'a shot without a carry field': (data) => delete data.sessions[0].shots[0].carry,
  'a shot without a total field': (data) => delete data.sessions[0].shots[0].total,
  'a shot without a distance': (data) => { data.sessions[0].shots[0].carry = null; data.sessions[0].shots[0].total = null; },
  'a textual distance': (data) => { data.sessions[0].shots[0].carry = '130'; },
  'a fractional distance': (data) => { data.sessions[0].shots[0].total = 130.5; },
  'a shot without a time': (data) => delete data.sessions[0].shots[0].recordedAt,
};

for (const [corruption, change] of Object.entries(corruptions)) {
  test(`a file with ${corruption} is rejected and the data stays unchanged`, async () => {
    const { log } = await filledLog();

    await assertRejected(log, broken(await log.exportData(), change), 'invalid-file');
  });
}

for (const [content, text] of Object.entries({
  'an empty file': '',
  'other text': 'club;carry\n7-iron;130',
  'JSON that is no object': '[]',
  'the JSON value null': 'null',
  'some other JSON document': '{"name":"wedge-length"}',
})) {
  test(`${content} is rejected and the data stays unchanged`, async () => {
    const { log } = await filledLog();

    await assertRejected(log, text, 'invalid-file');
  });
}

test('a truncated export is rejected and the data stays unchanged', async () => {
  const { log } = await filledLog();
  const text = await exportedText(log);

  await assertRejected(log, text.slice(0, text.length / 2), 'invalid-file');
});

test('nothing can be imported before setup', async () => {
  const { log: source } = await setUpLog();
  const log = createPracticeLog({ storage: createMemoryStorage(), clock: () => new Date() });

  await assert.rejects(log.importData(await exportedText(source)), { code: 'setup-not-done' });
});
