import { expect, test } from '@playwright/test';

const press = (page, name) => page.getByRole('button', { name, exact: true }).click();
const dialog = (page) => page.getByRole('dialog');

async function startSession(page, { language = 'English', unit = 'Metres', club = '7 iron', finish = 'Finish setup', start = 'Start session' } = {}) {
  await page.clock.setFixedTime(new Date('2026-03-01T10:00:00'));
  await page.goto('./');
  for (const name of [language, unit, club, finish, start]) await press(page, name);
  await expect(page.getByRole('button', { name: /^(Save shot|Schlag speichern)$/ })).toBeVisible();
}

async function recordShotAt(page, time) {
  await page.clock.setFixedTime(new Date(time));
  await press(page, '7 iron');
  await press(page, 'Full');
  await page.getByRole('textbox', { name: /^Carry/ }).fill('130');
  await press(page, 'Save shot');
  await expect(page.getByRole('listitem')).toHaveCount(1);
}

const storedSessions = (page) => page.evaluate(async () => {
  const { createIndexedDbStorage } = await import('./storage/indexeddb.js');
  return (await createIndexedDbStorage().load()).sessions;
});

test('continuing a session left open goes straight to shot entry', async ({ page }) => {
  await startSession(page);
  await recordShotAt(page, '2026-03-01T10:20:00');

  await page.reload();
  await expect(page.getByRole('heading', { name: /Continue the session from Mar 1, 2026.*or close it\?/ })).toBeVisible();
  await press(page, 'Continue session');

  await expect(page.getByRole('button', { name: 'Save shot' })).toBeVisible();
  await expect(page.getByRole('listitem')).toHaveCount(1);
  expect((await storedSessions(page))[0].endedAt).toBeNull();
});

test('closing a session left open ends it at its last shot, not now', async ({ page }) => {
  await startSession(page);
  await recordShotAt(page, '2026-03-01T10:20:00');
  await page.clock.setFixedTime(new Date('2026-03-05T18:00:00'));

  await page.reload();
  await press(page, 'Close session');

  await expect(page.getByRole('button', { name: 'Start session' })).toBeVisible();
  const [session] = await storedSessions(page);
  expect(session.endedAt).toBe(session.shots[0].recordedAt);
  await page.reload();
  await expect(page.getByRole('button', { name: 'Start session' })).toBeVisible();
});

test('closing an empty session left open deletes it only after confirmation', async ({ page }) => {
  await startSession(page);

  await page.reload();
  await press(page, 'Close session');
  await dialog(page).getByRole('button', { name: 'Cancel' }).click();
  await expect(page.getByRole('button', { name: 'Continue session' })).toBeVisible();
  expect(await storedSessions(page)).toHaveLength(1);

  await press(page, 'Close session');
  await dialog(page).getByRole('button', { name: 'Delete session' }).click();

  await expect(page.getByRole('button', { name: 'Start session' })).toBeVisible();
  expect(await storedSessions(page)).toHaveLength(0);
});

test('a session left open is asked about in German', async ({ page }) => {
  await startSession(page, { language: 'Deutsch', unit: 'Meter', club: 'Eisen 7', finish: 'Einrichtung abschließen', start: 'Session starten' });

  await page.reload();

  await expect(page.getByRole('heading', { name: /Session vom 01\.03\.2026.*fortsetzen oder beenden\?/ })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Session fortsetzen' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Session beenden' })).toBeVisible();
});

test('tapping close twice closes once, without an error', async ({ page }) => {
  await startSession(page);
  await recordShotAt(page, '2026-03-01T10:20:00');
  await page.reload();

  await page.getByRole('button', { name: 'Close session' }).evaluate((close) => {
    close.click();
    close.click();
  });

  await expect(page.getByRole('button', { name: 'Start session' })).toBeVisible();
  await expect(page.getByRole('alert')).toHaveCount(0);
});
