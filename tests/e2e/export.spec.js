import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';

const press = (page, name) => page.getByRole('button', { name, exact: true }).click();
const banner = (page) => page.getByRole('complementary');

async function setUp(page, names = ['English', 'Metres', '7 iron', 'Finish setup']) {
  await page.clock.setFixedTime(new Date('2026-03-01T10:00:00Z'));
  await page.goto('./');
  for (const name of names) await press(page, name);
}

async function recordShot(page) {
  await press(page, 'Start session');
  await press(page, '7 iron');
  await press(page, 'Full');
  await page.getByRole('textbox', { name: /^Carry/ }).fill('130');
  await press(page, 'Save shot');
  await expect(page.getByRole('listitem')).toHaveCount(1);
  await press(page, 'Home');
}

async function downloadBy(page, action) {
  const [download] = await Promise.all([page.waitForEvent('download'), action()]);
  return {
    name: download.suggestedFilename(),
    data: JSON.parse(await readFile(await download.path(), 'utf8')),
  };
}

test('settings downloads the whole export and then shows when that was', async ({ page }) => {
  await setUp(page);
  await recordShot(page);
  await press(page, 'Settings');
  await expect(page.getByText('Last export: never')).toBeVisible();

  const { name, data } = await downloadBy(page, () => press(page, 'Export data'));

  expect(name).toBe('wedge-length-2026-03-01.json');
  expect(data).toMatchObject({
    schemaVersion: 1,
    distanceUnit: 'metres',
    settings: { language: 'en', lastExportedAt: '2026-03-01T10:00:00.000Z' },
    clubs: [{ catalogueKey: '7-iron', retired: false }],
    sessions: [{ endedAt: null, shots: [{ swingLength: 'full', carry: 130, total: null }] }],
  });
  await expect(page.getByText(/Last export: Mar 1, 2026/)).toBeVisible();
  await page.reload();
  await press(page, 'Continue session');
  await press(page, 'Home');
  await press(page, 'Settings');
  await expect(page.getByText(/Last export: Mar 1, 2026/)).toBeVisible();
});

test('the backup banner appears with shots to back up and disappears after an export', async ({ page }) => {
  await setUp(page);
  await expect(page.getByRole('button', { name: 'Start session' })).toBeVisible();
  await expect(banner(page)).toHaveCount(0);

  await recordShot(page);
  await expect(banner(page)).toContainText('Back up your shots');
  const { data } = await downloadBy(page, () => banner(page).getByRole('button', { name: 'Export data' }).click());

  expect(data.sessions[0].shots).toHaveLength(1);
  await expect(banner(page)).toHaveCount(0);
});

test('the backup banner returns for newer shots once the export is more than 30 days old', async ({ page }) => {
  await setUp(page);
  await recordShot(page);
  await downloadBy(page, () => banner(page).getByRole('button', { name: 'Export data' }).click());
  await expect(banner(page)).toHaveCount(0);
  await page.clock.setFixedTime(new Date('2026-03-02T10:00:00Z'));
  await press(page, 'Continue session');
  await page.getByRole('textbox', { name: /^Carry/ }).fill('132');
  await press(page, '7 iron');
  await press(page, 'Full');
  await press(page, 'Save shot');
  await expect(page.getByRole('listitem')).toHaveCount(2);
  await press(page, 'Home');
  await expect(page.getByRole('button', { name: 'Continue session' })).toBeVisible();
  await expect(banner(page)).toHaveCount(0);

  await page.clock.setFixedTime(new Date('2026-04-01T10:00:00Z'));
  await press(page, 'Settings');
  await press(page, 'Back');

  await expect(banner(page)).toBeVisible();
});

test('the banner and the last export are shown in German', async ({ page }) => {
  await setUp(page, ['Deutsch', 'Meter', 'Eisen 7', 'Einrichtung abschließen']);
  await press(page, 'Einstellungen');
  await expect(page.getByText('Letzter Export: noch nie')).toBeVisible();
  await press(page, 'Zurück');
  await press(page, 'Session starten');
  await press(page, 'Eisen 7');
  await press(page, 'Voll');
  await page.getByRole('textbox', { name: /^Carry/ }).fill('130');
  await press(page, 'Schlag speichern');
  await press(page, 'Start');

  await expect(banner(page)).toContainText('Sichere deine Schläge');
  await downloadBy(page, () => press(page, 'Daten exportieren'));
  await press(page, 'Einstellungen');

  await expect(page.getByText('Letzter Export: 01.03.2026')).toBeVisible();
});
