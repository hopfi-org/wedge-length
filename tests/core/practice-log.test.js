import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createPracticeLog } from '../../app/core/practice-log.js';
import { createMemoryStorage } from '../../app/storage/memory.js';

const clock = () => new Date('2026-03-01T10:00:00Z');

test('setup is not done on an empty store', async () => {
  const log = createPracticeLog({ storage: createMemoryStorage(), clock });

  const state = await log.currentState();

  assert.equal(state.setupDone, false);
});
