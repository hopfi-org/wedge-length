import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createPracticeLog } from '../../app/core/practice-log.js';
import { createMemoryStorage } from '../support/memory-storage.js';

process.env.TZ = 'Europe/Berlin';

async function preparedLog() {
  let now = new Date(2026, 2, 1, 9);
  const storage = createMemoryStorage();
  const log = createPracticeLog({ storage, clock: () => now });
  await log.completeSetup({
    language: 'en',
    distanceUnit: 'metres',
    clubs: [{ catalogueKey: '52-wedge' }, { catalogueKey: '7-iron' }],
  });
  const [iron, wedge] = (await log.currentState()).bag;

  async function session(month, day, distances, { hour = 10, club = iron, swingLength = 'full' } = {}) {
    now = new Date(2026, month - 1, day, hour);
    await log.startSession();
    for (const [carry, total] of distances) {
      await log.recordShot({ clubId: club.id, swingLength, carry, total });
    }
    await log.closeSession();
    return (await log.currentState()).sessions[0].id;
  }

  async function cell(filter, club = iron, swingLength = 'full') {
    const { rows } = await log.distanceMatrix(filter);
    return rows.find((row) => row.club.id === club.id).cells.find((each) => each.swingLength === swingLength);
  }

  return { log, storage, iron, wedge, session, cell };
}

test('the matrix has a row per club in the bag, in catalogue order, and a column per swing length', async () => {
  const { log, iron, wedge } = await preparedLog();

  const { rows } = await log.distanceMatrix();

  assert.deepEqual(rows.map((row) => row.club.id), [iron.id, wedge.id]);
  for (const row of rows) {
    assert.deepEqual(row.cells.map((each) => each.swingLength), ['quarter', 'half', 'three-quarter', 'full']);
  }
});

test('a cell without shots is empty', async () => {
  const { cell } = await preparedLog();

  assert.deepEqual(await cell(), { swingLength: 'full', shotCount: 0, carry: null, total: null });
});

test('with an odd number of shots the median is the middle value', async () => {
  const { session, cell } = await preparedLog();
  await session(3, 2, [[130, 141], [100, 150], [128, 139]]);

  assert.deepEqual(await cell(), {
    swingLength: 'full',
    shotCount: 3,
    carry: { median: 128, min: 100, max: 130 },
    total: { median: 141, min: 139, max: 150 },
  });
});

test('with an even number of shots the median is the exact mean of the two middle values', async () => {
  const { session, cell } = await preparedLog();
  await session(3, 2, [[9, 20], [100, 21], [10, 20], [101, 23]]);

  const { carry, total } = await cell();

  assert.equal(carry.median, 55);
  assert.equal(total.median, 20.5);
});

test('carry and total each use only the shots that have that value', async () => {
  const { session, cell } = await preparedLog();
  await session(3, 2, [[100, null], [null, 120], [104, 110]]);

  const { shotCount, carry, total } = await cell();

  assert.equal(shotCount, 3);
  assert.deepEqual(carry, { median: 102, min: 100, max: 104 });
  assert.deepEqual(total, { median: 115, min: 110, max: 120 });
});

test('a value no shot has stays empty', async () => {
  const { session, cell } = await preparedLog();
  await session(3, 2, [[100, null]]);

  assert.equal((await cell()).total, null);
});

test('shots count only towards their own club and swing length', async () => {
  const { wedge, session, cell } = await preparedLog();
  await session(3, 2, [[60, 65]], { club: wedge, swingLength: 'half' });

  assert.equal((await cell({}, wedge, 'half')).shotCount, 1);
  assert.equal((await cell({}, wedge, 'full')).shotCount, 0);
  assert.equal((await cell()).shotCount, 0);
});

test('all sessions count by default', async () => {
  const { session, cell } = await preparedLog();
  await session(3, 2, [[100, null]]);
  await session(4, 2, [[110, null]]);

  assert.equal((await cell()).shotCount, 2);
});

test('the matrix can be limited to one session', async () => {
  const { session, cell } = await preparedLog();
  await session(3, 2, [[100, null]]);
  const second = await session(4, 2, [[110, null]]);

  assert.deepEqual((await cell({ sessionId: second })).carry, { median: 110, min: 110, max: 110 });
});

test('an unknown session is refused', async () => {
  const { log } = await preparedLog();

  await assert.rejects(log.distanceMatrix({ sessionId: 'nope' }), { code: 'unknown-session' });
});

test('a date range includes both its days, going by when each session started', async () => {
  const { session, cell } = await preparedLog();
  await session(3, 1, [[1, null]], { hour: 23 });
  await session(3, 2, [[2, null]], { hour: 0 });
  await session(3, 5, [[5, null]], { hour: 23 });
  await session(3, 6, [[6, null]], { hour: 0 });
  const range = async (from, to) => (await cell({ from, to })).carry;

  assert.deepEqual(await range('2026-03-02', '2026-03-05'), { median: 3.5, min: 2, max: 5 });
  assert.deepEqual(await range('2026-03-05', null), { median: 5.5, min: 5, max: 6 });
  assert.deepEqual(await range(null, '2026-03-02'), { median: 1.5, min: 1, max: 2 });
  assert.equal(await range('2026-04-01', null), null);
});

test('retired clubs are hidden by default', async () => {
  const { log, iron, wedge } = await preparedLog();
  await log.retireClub(iron.id);

  const { rows } = await log.distanceMatrix();

  assert.deepEqual(rows.map((row) => row.club.id), [wedge.id]);
});

test('retired clubs can be shown, in catalogue order and with their shots', async () => {
  const { log, iron, wedge, session, cell } = await preparedLog();
  const id = await session(3, 2, [[100, null]]);
  await log.retireClub(iron.id);

  const { rows } = await log.distanceMatrix({ showRetired: true });

  assert.deepEqual(rows.map((row) => row.club.id), [iron.id, wedge.id]);
  assert.equal((await cell({ showRetired: true })).shotCount, 1);
  assert.equal((await cell({ sessionId: id, showRetired: true })).shotCount, 1);
});
