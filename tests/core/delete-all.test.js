import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createPracticeLog } from '../../app/core/practice-log.js';
import { createMemoryStorage } from '../support/memory-storage.js';

async function filledLog() {
  const storage = createMemoryStorage();
  const log = createPracticeLog({ storage, clock: () => new Date('2026-03-01T10:00:00.000Z') });
  await log.completeSetup({ language: 'de', distanceUnit: 'yards', clubs: [{ catalogueKey: '7-iron' }] });
  await log.startSession();
  const [club] = (await log.currentState()).bag;
  await log.recordShot({ clubId: club.id, swingLength: 'full', carry: 130 });
  await log.recordExport('2026-03-01T10:00:00.000Z');
  return { log, storage };
}

test('deleting all data removes settings, bag, sessions and shots from storage', async () => {
  const { log, storage } = await filledLog();

  await log.deleteAllData();

  assert.deepEqual(await storage.load(), { settings: null, clubs: [], sessions: [] });
});

test('after deleting all data, setup is not done', async () => {
  const { log } = await filledLog();

  await log.deleteAllData();

  assert.deepEqual(await log.currentState(), {
    setupDone: false,
    settings: null,
    clubs: [],
    bag: [],
    openSession: null,
    sessions: [],
  });
  assert.equal(await log.backupDue(), false);
  await assert.rejects(log.startSession(), { code: 'setup-not-done' });
});

test('setup can be completed again with the other unit and starts an empty history', async () => {
  const { log } = await filledLog();
  await log.deleteAllData();

  await log.completeSetup({ language: 'en', distanceUnit: 'metres', clubs: [{ catalogueKey: 'pw' }] });

  const { settings, clubs, sessions } = await log.currentState();
  assert.deepEqual(settings, { language: 'en', distanceUnit: 'metres' });
  assert.deepEqual(clubs.map((club) => club.catalogueKey), ['pw']);
  assert.deepEqual(sessions, []);
});
