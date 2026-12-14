import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createPracticeLog } from '../../app/core/practice-log.js';
import { createMemoryStorage } from '../support/memory-storage.js';

async function preparedLog() {
  let now = new Date('2026-03-01T10:00:00.000Z');
  const storage = createMemoryStorage();
  const log = createPracticeLog({ storage, clock: () => now });
  await log.completeSetup({
    language: 'en',
    distanceUnit: 'metres',
    clubs: [{ catalogueKey: '7-iron' }, { catalogueKey: '52-wedge' }],
  });
  const [iron, wedge] = (await log.currentState()).bag;
  return {
    log,
    storage,
    iron,
    wedge,
    shot: { clubId: iron.id, swingLength: 'full', carry: 130, total: 140 },
    at(time) {
      now = new Date(`2026-03-01T${time}.000Z`);
    },
    async openSession() {
      return (await log.currentState()).openSession;
    },
    async sessions() {
      return (await storage.load()).sessions;
    },
  };
}

test('starting a session records its start time', async () => {
  const { log, openSession } = await preparedLog();

  await log.startSession();

  const session = await openSession();
  assert.equal(session.startedAt, '2026-03-01T10:00:00.000Z');
  assert.equal(session.endedAt, null);
  assert.deepEqual(session.shots, []);
});

test('a second session cannot start while one is open', async () => {
  const { log, sessions } = await preparedLog();
  await log.startSession();

  await assert.rejects(log.startSession(), { code: 'session-open' });

  assert.equal((await sessions()).length, 1);
});

test('no session can start before setup', async () => {
  const log = createPracticeLog({ storage: createMemoryStorage(), clock: () => new Date() });

  await assert.rejects(log.startSession(), { code: 'setup-not-done' });
});

test('closing a session records its end time', async () => {
  const { log, shot, at, openSession, sessions } = await preparedLog();
  await log.startSession();
  await log.recordShot(shot);
  at('11:30:00');

  await log.closeSession();

  assert.equal(await openSession(), null);
  assert.equal((await sessions())[0].endedAt, '2026-03-01T11:30:00.000Z');
});

test('closing a session with no shots deletes it', async () => {
  const { log, sessions } = await preparedLog();
  await log.startSession();

  await log.closeSession();

  assert.deepEqual(await sessions(), []);
});

test('there is nothing to close or record into without an open session', async () => {
  const { log, shot } = await preparedLog();

  await assert.rejects(log.closeSession(), { code: 'no-open-session' });
  await assert.rejects(log.recordShot(shot), { code: 'no-open-session' });
});

test('a shot keeps its club, swing length, distances and the time it was recorded', async () => {
  const { log, shot, at, openSession } = await preparedLog();
  await log.startSession();
  at('10:05:00');

  await log.recordShot({ ...shot, recordedAt: '1999-01-01T00:00:00.000Z' });

  const [{ id, ...recorded }] = (await openSession()).shots;
  assert.ok(id);
  assert.deepEqual(recorded, { ...shot, recordedAt: '2026-03-01T10:05:00.000Z' });
});

test('shots are ordered by the time they were recorded', async () => {
  const { log, shot, at, openSession } = await preparedLog();
  await log.startSession();
  at('10:10:00');
  await log.recordShot({ ...shot, carry: 2 });
  at('10:05:00');
  await log.recordShot({ ...shot, carry: 1 });

  assert.deepEqual((await openSession()).shots.map((each) => each.carry), [1, 2]);
});

test('shots saved at the same moment are all kept', async () => {
  const { log, shot, openSession } = await preparedLog();
  await log.startSession();

  await Promise.all([log.recordShot(shot), log.recordShot(shot)]);

  assert.equal((await openSession()).shots.length, 2);
});

for (const [rule, distances] of [
  ['only a carry', { carry: 100, total: null }],
  ['only a total', { carry: null, total: 110 }],
  ['a total shorter than the carry', { carry: 100, total: 95 }],
  ['a very long distance', { carry: 100000, total: null }],
]) {
  test(`a shot with ${rule} is accepted`, async () => {
    const { log, shot, openSession } = await preparedLog();
    await log.startSession();

    await log.recordShot({ ...shot, ...distances });

    const [{ carry, total }] = (await openSession()).shots;
    assert.deepEqual({ carry, total }, distances);
  });
}

for (const [rule, change, code] of [
  ['neither carry nor total', { carry: null, total: null }, 'distance-missing'],
  ['a distance of zero', { carry: 0 }, 'invalid-distance'],
  ['a negative distance', { total: -5 }, 'invalid-distance'],
  ['a fraction of a distance unit', { carry: 99.5 }, 'invalid-distance'],
  ['a distance that is not a number', { total: Number.NaN }, 'invalid-distance'],
  ['another swing length', { swingLength: 'tenth' }, 'invalid-swing-length'],
  ['a club that is not in the bag', { clubId: 'nope' }, 'club-not-in-bag'],
]) {
  test(`a shot with ${rule} is refused`, async () => {
    const { log, shot, openSession } = await preparedLog();
    await log.startSession();

    await assert.rejects(log.recordShot({ ...shot, ...change }), { code });

    assert.deepEqual((await openSession()).shots, []);
  });
}

test('a retired club cannot be picked for a new shot, but its shots stay editable', async () => {
  const { log, storage, iron, wedge, shot, openSession } = await preparedLog();
  await log.startSession();
  await log.recordShot(shot);
  await storage.save({ clubs: [{ ...iron, retired: true }] });
  const [{ id }] = (await openSession()).shots;

  await assert.rejects(log.recordShot(shot), { code: 'club-not-in-bag' });
  await log.editShot(id, { ...shot, carry: 125 });
  await log.editShot(id, { ...shot, clubId: wedge.id });
  await assert.rejects(log.editShot(id, shot), { code: 'club-not-in-bag' });
});

test('every part of a shot can be edited, except when it was recorded', async () => {
  const { log, wedge, shot, at, openSession } = await preparedLog();
  await log.startSession();
  await log.recordShot(shot);
  const [{ id, recordedAt }] = (await openSession()).shots;
  at('12:00:00');
  const changes = { clubId: wedge.id, swingLength: 'half', carry: 60, total: null };

  await log.editShot(id, { ...changes, recordedAt: '1999-01-01T00:00:00.000Z' });

  assert.deepEqual((await openSession()).shots, [{ id, recordedAt, ...changes }]);
});

test('a shot of a closed session can still be edited and deleted', async () => {
  const { log, shot, openSession, sessions } = await preparedLog();
  await log.startSession();
  await log.recordShot(shot);
  const [{ id }] = (await openSession()).shots;
  await log.closeSession();

  await log.editShot(id, { ...shot, carry: 128 });
  assert.equal((await sessions())[0].shots[0].carry, 128);

  await log.deleteShot(id);
  assert.deepEqual((await sessions())[0].shots, []);
});

test('an edit that breaks a rule leaves the shot as it was', async () => {
  const { log, shot, openSession } = await preparedLog();
  await log.startSession();
  await log.recordShot(shot);
  const [before] = (await openSession()).shots;

  await assert.rejects(log.editShot(before.id, { ...shot, carry: null, total: null }), { code: 'distance-missing' });

  assert.deepEqual((await openSession()).shots, [before]);
});

test('a deleted shot is gone, and cannot be edited or deleted again', async () => {
  const { log, shot, openSession } = await preparedLog();
  await log.startSession();
  await log.recordShot(shot);
  const [{ id }] = (await openSession()).shots;

  await log.deleteShot(id);

  assert.deepEqual((await openSession()).shots, []);
  await assert.rejects(log.editShot(id, shot), { code: 'unknown-shot' });
  await assert.rejects(log.deleteShot(id), { code: 'unknown-shot' });
});

test('a session left open is closed at the time of its last shot', async () => {
  const { log, shot, at, sessions } = await preparedLog();
  await log.startSession();
  at('10:20:00');
  await log.recordShot(shot);
  at('10:10:00');
  await log.recordShot(shot);
  at('23:00:00');

  await log.closeSessionLeftOpen();

  assert.equal((await sessions())[0].endedAt, '2026-03-01T10:20:00.000Z');
});

test('a session left open without any shot is deleted when closed', async () => {
  const { log, at, sessions } = await preparedLog();
  await log.startSession();
  at('23:00:00');

  await log.closeSessionLeftOpen();

  assert.deepEqual(await sessions(), []);
});

test('there is no session left open to close when none is open', async () => {
  const { log } = await preparedLog();

  await assert.rejects(log.closeSessionLeftOpen(), { code: 'no-open-session' });
});

test('opening the app never closes a session by itself', async () => {
  const { log, storage, at } = await preparedLog();
  await log.startSession();
  at('23:00:00');

  const reopened = createPracticeLog({ storage, clock: () => new Date('2026-04-01T10:00:00.000Z') });

  assert.equal((await reopened.currentState()).openSession.endedAt, null);
});
