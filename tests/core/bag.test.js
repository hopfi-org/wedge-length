import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createPracticeLog } from '../../app/core/practice-log.js';
import { createMemoryStorage } from '../support/memory-storage.js';

const clock = () => new Date('2026-03-01T10:00:00Z');

async function preparedLog() {
  const log = createPracticeLog({ storage: createMemoryStorage(), clock });
  await log.completeSetup({
    language: 'en',
    distanceUnit: 'metres',
    clubs: [{ catalogueKey: '7-iron' }, { catalogueKey: '52-wedge' }],
  });
  const [iron, wedge] = (await log.currentState()).bag;
  const bagKeys = async () => (await log.currentState()).bag.map((club) => club.catalogueKey);
  return { log, iron, wedge, bagKeys };
}

async function recordedShot(log, club) {
  await log.startSession();
  await log.recordShot({ clubId: club.id, swingLength: 'full', carry: 100 });
  const [shot] = (await log.currentState()).openSession.shots;
  return shot;
}

test('an added club joins the bag in catalogue order', async () => {
  const { log, bagKeys } = await preparedLog();

  await log.addClub({ catalogueKey: 'pw' });

  assert.deepEqual(await bagKeys(), ['7-iron', 'pw', '52-wedge']);
});

test('an added club has an optional name, trimmed as in setup', async () => {
  const { log } = await preparedLog();

  await log.addClub({ catalogueKey: '56-wedge', name: '  new  ' });
  await log.addClub({ catalogueKey: '58-wedge', name: '   ' });

  const { bag } = await log.currentState();
  assert.deepEqual(bag.slice(-2).map(({ name, retired }) => ({ name, retired })), [
    { name: 'new', retired: false },
    { name: null, retired: false },
  ]);
});

test('two clubs of the same catalogue entry can be in the bag', async () => {
  const { log, bagKeys } = await preparedLog();

  await log.addClub({ catalogueKey: '52-wedge', name: 'new' });

  assert.deepEqual(await bagKeys(), ['7-iron', '52-wedge', '52-wedge']);
});

test('a club outside the catalogue cannot be added', async () => {
  const { log, bagKeys } = await preparedLog();

  await assert.rejects(log.addClub({ catalogueKey: 'driver' }), { code: 'unknown-club' });

  assert.deepEqual(await bagKeys(), ['7-iron', '52-wedge']);
});

test('a club cannot be added before setup', async () => {
  const log = createPracticeLog({ storage: createMemoryStorage(), clock });

  await assert.rejects(log.addClub({ catalogueKey: 'pw' }), { code: 'setup-not-done' });
});

test('a retired club leaves the bag but stays among the clubs', async () => {
  const { log, iron, wedge } = await preparedLog();

  await log.retireClub(iron.id);

  const { bag, clubs } = await log.currentState();
  assert.deepEqual(bag.map((club) => club.id), [wedge.id]);
  assert.deepEqual(clubs.map((club) => [club.id, club.retired]), [[iron.id, true], [wedge.id, false]]);
});

test('a retired club keeps its shots and takes no new ones', async () => {
  const { log, iron } = await preparedLog();
  const shot = await recordedShot(log, iron);

  await log.retireClub(iron.id);

  assert.deepEqual((await log.currentState()).openSession.shots, [shot]);
  await assert.rejects(
    log.recordShot({ clubId: iron.id, swingLength: 'full', carry: 100 }),
    { code: 'club-not-in-bag' },
  );
});

test('a club put back is in the bag again and takes shots', async () => {
  const { log, iron, bagKeys } = await preparedLog();
  await log.retireClub(iron.id);

  await log.putClubBack(iron.id);

  assert.deepEqual(await bagKeys(), ['7-iron', '52-wedge']);
  assert.equal((await recordedShot(log, iron)).clubId, iron.id);
});

test('the last club in the bag cannot be retired', async () => {
  const { log, iron, wedge, bagKeys } = await preparedLog();
  await log.retireClub(iron.id);

  await assert.rejects(log.retireClub(wedge.id), { code: 'last-club' });

  assert.deepEqual(await bagKeys(), ['52-wedge']);
});

test('retiring a retired club again changes nothing, even with one club left', async () => {
  const { log, iron, bagKeys } = await preparedLog();
  await log.retireClub(iron.id);

  await log.retireClub(iron.id);

  assert.deepEqual(await bagKeys(), ['52-wedge']);
});

for (const command of ['retireClub', 'putClubBack']) {
  test(`${command} refuses a club that does not exist`, async () => {
    const { log } = await preparedLog();

    await assert.rejects(log[command]('nope'), { code: 'unknown-bag-club' });
  });
}
