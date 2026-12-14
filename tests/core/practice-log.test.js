import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createPracticeLog } from '../../app/core/practice-log.js';
import { catalogue } from '../../app/core/catalogue.js';
import { createMemoryStorage } from '../support/memory-storage.js';

const clock = () => new Date('2026-03-01T10:00:00Z');

test('setup is not done on an empty store', async () => {
  const log = createPracticeLog({ storage: createMemoryStorage(), clock });

  const state = await log.currentState();

  assert.equal(state.setupDone, false);
});

const setup = {
  language: 'de',
  distanceUnit: 'metres',
  clubs: [{ catalogueKey: '7-iron' }],
};

function emptyLog(storage = createMemoryStorage()) {
  return createPracticeLog({ storage, clock });
}

test('a completed setup keeps the language, distance unit and bag', async () => {
  const storage = createMemoryStorage();
  await emptyLog(storage).completeSetup(setup);

  const state = await emptyLog(storage).currentState();

  assert.equal(state.setupDone, true);
  assert.deepEqual(state.settings, { language: 'de', distanceUnit: 'metres' });
  assert.equal(state.bag.length, 1);
  assert.equal(state.bag[0].catalogueKey, '7-iron');
  assert.equal(state.bag[0].retired, false);
});

for (const [rule, change, code] of [
  ['without a club', { clubs: [] }, 'bag-empty'],
  ['with a club outside the catalogue', { clubs: [{ catalogueKey: 'driver' }] }, 'unknown-club'],
  ['with another language', { language: 'fr' }, 'invalid-language'],
  ['with another distance unit', { distanceUnit: 'feet' }, 'invalid-unit'],
]) {
  test(`setup is refused ${rule}`, async () => {
    const log = emptyLog();

    await assert.rejects(log.completeSetup({ ...setup, ...change }), { code });

    assert.equal((await log.currentState()).setupDone, false);
  });
}

test('setup happens only once, so the distance unit stays', async () => {
  const log = emptyLog();
  await log.completeSetup(setup);

  await assert.rejects(log.completeSetup({ ...setup, distanceUnit: 'yards' }), { code: 'setup-done' });

  assert.equal((await log.currentState()).settings.distanceUnit, 'metres');
});

test('the bag is in catalogue order, from long irons to the highest loft', async () => {
  const log = emptyLog();
  const keys = ['64-wedge', 'pw', '46-wedge', '2-iron', '9-iron'];

  await log.completeSetup({ ...setup, clubs: keys.map((catalogueKey) => ({ catalogueKey })) });

  const { bag } = await log.currentState();
  assert.deepEqual(bag.map((club) => club.catalogueKey), ['2-iron', '9-iron', 'pw', '46-wedge', '64-wedge']);
});

test('the catalogue has irons 2 to 9, PW and wedges from 46° to 64° in 2° steps', () => {
  assert.deepEqual(catalogue, [
    '2-iron', '3-iron', '4-iron', '5-iron', '6-iron', '7-iron', '8-iron', '9-iron', 'pw',
    '46-wedge', '48-wedge', '50-wedge', '52-wedge', '54-wedge', '56-wedge', '58-wedge', '60-wedge', '62-wedge', '64-wedge',
  ]);
});

test('two clubs of the same catalogue entry are told apart by their optional names', async () => {
  const log = emptyLog();

  await log.completeSetup({
    ...setup,
    clubs: [
      { catalogueKey: '52-wedge', name: '  Old  ' },
      { catalogueKey: '52-wedge', name: ' ' },
    ],
  });

  const { bag } = await log.currentState();
  assert.deepEqual(bag.map((club) => club.name), ['Old', null]);
  assert.notEqual(bag[0].id, bag[1].id);
});

test('the language can be changed after setup, without touching the distance unit', async () => {
  const log = emptyLog();
  await log.completeSetup(setup);

  await log.changeLanguage('en');

  assert.deepEqual((await log.currentState()).settings, { language: 'en', distanceUnit: 'metres' });
});

test('changing to another language is refused', async () => {
  const log = emptyLog();
  await log.completeSetup(setup);

  await assert.rejects(log.changeLanguage('fr'), { code: 'invalid-language' });
});

test('the language cannot be changed before setup', async () => {
  await assert.rejects(emptyLog().changeLanguage('en'), { code: 'setup-not-done' });
});

test('clubs of the same catalogue entry are ordered by name, unnamed last', async () => {
  const log = emptyLog();
  const names = ['', 'Old', 'New'];

  await log.completeSetup({ ...setup, clubs: names.map((name) => ({ catalogueKey: '52-wedge', name })) });

  const { bag } = await log.currentState();
  assert.deepEqual(bag.map((club) => club.name), ['New', 'Old', null]);
});
