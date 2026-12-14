import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createPracticeLog } from '../../app/core/practice-log.js';
import { createMemoryStorage } from '../support/memory-storage.js';

async function preparedLog() {
  let now;
  const log = createPracticeLog({ storage: createMemoryStorage(), clock: () => now });
  const at = (moment) => {
    now = new Date(`2026-${moment}:00.000Z`);
  };
  at('03-01T09:00');
  await log.completeSetup({
    language: 'en',
    distanceUnit: 'metres',
    clubs: [{ catalogueKey: '52-wedge' }, { catalogueKey: '7-iron' }],
  });
  const [iron, wedge] = (await log.currentState()).bag;
  const shot = (club, swingLength, carry) => ({ clubId: club.id, swingLength, carry, total: null });

  async function closedSession(day, shots) {
    at(`${day}T10:00`);
    await log.startSession();
    for (const [index, each] of shots.entries()) {
      at(`${day}T10:${10 + index}`);
      await log.recordShot(each);
    }
    at(`${day}T11:25`);
    await log.closeSession();
    return (await log.currentState()).sessions[0].id;
  }

  return { log, at, iron, wedge, shot, closedSession };
}

test('sessions are listed newest first with their duration and shot count', async () => {
  const { log, at, iron, shot, closedSession } = await preparedLog();
  const older = await closedSession('03-02', [shot(iron, 'full', 130), shot(iron, 'full', 132)]);
  const newer = await closedSession('03-09', [shot(iron, 'half', 90)]);
  at('03-10T10:00');
  await log.startSession();

  const { sessions } = await log.currentState();

  const [open, ...closed] = sessions;
  assert.deepEqual(
    { endedAt: open.endedAt, durationMinutes: open.durationMinutes, shotCount: open.shotCount },
    { endedAt: null, durationMinutes: null, shotCount: 0 },
  );
  assert.deepEqual(closed, [
    { id: newer, startedAt: '2026-03-09T10:00:00.000Z', endedAt: '2026-03-09T11:25:00.000Z', durationMinutes: 85, shotCount: 1 },
    { id: older, startedAt: '2026-03-02T10:00:00.000Z', endedAt: '2026-03-02T11:25:00.000Z', durationMinutes: 85, shotCount: 2 },
  ]);
});

test('a session’s shots are grouped by club, then swing length, in catalogue order', async () => {
  const { log, iron, wedge, shot, closedSession } = await preparedLog();
  const id = await closedSession('03-02', [
    shot(wedge, 'full', 95),
    shot(iron, 'full', 130),
    shot(wedge, 'quarter', 30),
    shot(iron, 'half', 90),
    shot(wedge, 'full', 97),
  ]);

  const { groups } = await log.sessionDetail(id);

  assert.deepEqual(
    groups.map(({ club, swingLength, shots }) => [club.catalogueKey, swingLength, shots.map((each) => each.carry)]),
    [
      ['7-iron', 'half', [90]],
      ['7-iron', 'full', [130]],
      ['52-wedge', 'quarter', [30]],
      ['52-wedge', 'full', [95, 97]],
    ],
  );
});

test('a closed session takes no new shot', async () => {
  const { log, iron, shot, closedSession } = await preparedLog();
  const id = await closedSession('03-02', [shot(iron, 'full', 130)]);

  await assert.rejects(log.recordShot(shot(iron, 'full', 131)), { code: 'no-open-session' });

  assert.equal((await log.sessionDetail(id)).groups[0].shots.length, 1);
});

test('editing a shot in a closed session leaves its start and end time alone', async () => {
  const { log, at, iron, wedge, shot, closedSession } = await preparedLog();
  const id = await closedSession('03-02', [shot(iron, 'full', 130)]);
  const [{ shots: [recorded] }] = (await log.sessionDetail(id)).groups;
  at('04-01T12:00');

  await log.editShot(recorded.id, shot(wedge, 'half', 60));

  const detail = await log.sessionDetail(id);
  assert.equal(detail.startedAt, '2026-03-02T10:00:00.000Z');
  assert.equal(detail.endedAt, '2026-03-02T11:25:00.000Z');
  assert.deepEqual(detail.groups.map((group) => [group.club.id, group.swingLength]), [[wedge.id, 'half']]);
});

test('a deleted session is gone with its shots', async () => {
  const { log, iron, shot, closedSession } = await preparedLog();
  const kept = await closedSession('03-02', [shot(iron, 'full', 130)]);
  const deleted = await closedSession('03-09', [shot(iron, 'full', 131)]);
  const [{ shots: [gone] }] = (await log.sessionDetail(deleted)).groups;

  await log.deleteSession(deleted);

  assert.deepEqual((await log.currentState()).sessions.map((session) => session.id), [kept]);
  await assert.rejects(log.sessionDetail(deleted), { code: 'unknown-session' });
  await assert.rejects(log.deleteSession(deleted), { code: 'unknown-session' });
  await assert.rejects(log.deleteShot(gone.id), { code: 'unknown-shot' });
});
