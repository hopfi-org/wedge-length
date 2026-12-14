import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';

const press = (page, name) => page.getByRole('button', { name, exact: true }).click();
const dialog = (page) => page.getByRole('dialog');

async function setUpWithShot(page) {
  await page.goto('./');
  for (const name of ['English', 'Metres', '7 iron', 'Finish setup', 'Start session', '7 iron', 'Full']) {
    await press(page, name);
  }
  await page.getByRole('textbox', { name: /^Carry/ }).fill('130');
  await press(page, 'Save shot');
  await expect(page.getByRole('listitem')).toHaveCount(1);
  await press(page, 'Home');
  await press(page, 'Settings');
}

async function expectDataKept(page) {
  await page.reload();
  await press(page, 'Continue session');
  await expect(page.getByRole('listitem')).toHaveCount(1);
}

test('after deleting all data, setup runs again with the other unit and the history is empty', async ({ page }) => {
  await setUpWithShot(page);

  await press(page, 'Delete all data');
  await expect(dialog(page)).toContainText('Export your data first?');
  await press(page, 'Continue without export');
  await expect(dialog(page)).toContainText('cannot be undone');
  await dialog(page).getByRole('button', { name: 'Delete all data' }).click();

  await expect(page.getByRole('heading', { name: 'Sprache / Language' })).toBeVisible();
  await page.reload();
  for (const name of ['English', 'Yards', 'PW', 'Finish setup']) await press(page, name);
  await press(page, 'Sessions');
  await expect(page.getByText('No sessions yet.')).toBeVisible();
  await press(page, 'Back');
  await press(page, 'Settings');
  await expect(page.getByText('Distance unit: Yards')).toBeVisible();
  await expect(page.getByText('Last export: never')).toBeVisible();
});

test('the offered export downloads the data before the confirmation', async ({ page }) => {
  await setUpWithShot(page);
  await press(page, 'Delete all data');

  const [download] = await Promise.all([
    page.waitForEvent('download'),
    dialog(page).getByRole('button', { name: 'Export data' }).click(),
  ]);

  const data = JSON.parse(await readFile(await download.path(), 'utf8'));
  expect(data.sessions[0].shots).toHaveLength(1);
  await expect(dialog(page)).toContainText('cannot be undone');
  await press(page, 'Cancel');
  await expect(page.getByText('Last export: never')).toHaveCount(0);
  await expectDataKept(page);
});

test('cancelling the export offer changes nothing', async ({ page }) => {
  await setUpWithShot(page);
  await press(page, 'Delete all data');

  await press(page, 'Cancel');

  await expect(dialog(page)).toHaveCount(0);
  await expect(page.getByText('Last export: never')).toBeVisible();
  await expectDataKept(page);
});

test('cancelling the confirmation changes nothing', async ({ page }) => {
  await setUpWithShot(page);
  await press(page, 'Delete all data');
  await press(page, 'Continue without export');

  await press(page, 'Cancel');

  await expect(dialog(page)).toHaveCount(0);
  await expect(page.getByText('Last export: never')).toBeVisible();
  await expectDataKept(page);
});

test('the export offer and the confirmation are shown in German', async ({ page }) => {
  await page.goto('./');
  for (const name of ['Deutsch', 'Meter', 'Eisen 7', 'Einrichtung abschließen', 'Einstellungen']) {
    await press(page, name);
  }

  await press(page, 'Alle Daten löschen');
  await expect(dialog(page)).toContainText('Vorher die Daten exportieren?');
  await press(page, 'Ohne Export weiter');

  await expect(dialog(page)).toContainText('nicht rückgängig');
});
