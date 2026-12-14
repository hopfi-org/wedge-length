import { expect, test } from '@playwright/test';

async function setUp(page, { language = 'English', unit = 'Metres', clubs = ['7 iron', '52°'], finish = 'Finish setup' } = {}) {
  await page.goto('./');
  await page.getByRole('button', { name: language }).click();
  await page.getByRole('button', { name: unit }).click();
  for (const club of clubs) await page.getByRole('button', { name: club, exact: true }).click();
  await page.getByRole('button', { name: finish }).click();
}

const press = (page, name) => page.getByRole('button', { name, exact: true }).click();
const pressed = (page, name) => page.getByRole('button', { name, exact: true, pressed: true });
const carry = (page) => page.getByRole('textbox', { name: /^Carry/ });
const total = (page) => page.getByRole('textbox', { name: /^Total/ });
const shots = (page) => page.getByRole('listitem');
const dialog = (page) => page.getByRole('dialog');

async function saveShot(page, carryValue, totalValue = '') {
  await carry(page).fill(carryValue);
  await total(page).fill(totalValue);
  await press(page, 'Save shot');
}

test('start, record several shots, fix one and close, surviving reloads', async ({ page }) => {
  await setUp(page);
  await press(page, 'Start session');
  await press(page, '7 iron');
  await press(page, '½');

  await saveShot(page, '110', '118');
  await expect(carry(page)).toHaveValue('');
  await expect(pressed(page, '7 iron')).toBeVisible();
  await expect(pressed(page, '½')).toBeVisible();
  await saveShot(page, '112');
  await press(page, '52°');
  await press(page, 'Full');
  await saveShot(page, '', '95');

  await expect(shots(page)).toHaveText([/52° · Full · Total 95 m/, /7 iron · ½ · Carry 112 m/, /7 iron · ½ · Carry 110 m · Total 118 m/]);
  await expect(carry(page)).toHaveAttribute('inputmode', 'numeric');

  await page.reload();
  await expect(page.getByText(/Session open since .*2026|Session open since/)).toBeVisible();
  await press(page, 'Continue session');
  await expect(shots(page)).toHaveCount(3);

  await shots(page).nth(1).getByRole('button', { name: 'Edit' }).click();
  await expect(pressed(page, '7 iron')).toBeVisible();
  await expect(carry(page)).toHaveValue('112');
  await press(page, '52°');
  await press(page, '¾');
  await carry(page).fill('88');
  await press(page, 'Save changes');
  await expect(shots(page).nth(1)).toContainText('52° · ¾ · Carry 88 m');

  await shots(page).first().getByRole('button', { name: 'Delete' }).click();
  await dialog(page).getByRole('button', { name: 'Cancel' }).click();
  await expect(shots(page)).toHaveCount(3);
  await shots(page).first().getByRole('button', { name: 'Delete' }).click();
  await dialog(page).getByRole('button', { name: 'Delete' }).click();
  await expect(shots(page)).toHaveCount(2);

  await press(page, 'Close session');
  await expect(page.getByRole('button', { name: 'Start session' })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('button', { name: 'Start session' })).toBeVisible();
  const stored = await page.evaluate(async () => {
    const { createIndexedDbStorage } = await import('./storage/indexeddb.js');
    return (await createIndexedDbStorage().load()).sessions;
  });
  expect(stored).toHaveLength(1);
  expect(stored[0].endedAt).not.toBeNull();
  expect(stored[0].shots.map(({ swingLength, carry }) => [swingLength, carry]).sort()).toEqual([
    ['half', 110],
    ['three-quarter', 88],
  ]);
});

test('closing a session with no shots deletes it after confirmation', async ({ page }) => {
  await setUp(page);
  await press(page, 'Start session');

  await press(page, 'Close session');
  await dialog(page).getByRole('button', { name: 'Cancel' }).click();
  await expect(page.getByRole('button', { name: 'Save shot' })).toBeVisible();

  await press(page, 'Close session');
  await expect(dialog(page)).toContainText('no shots');
  await dialog(page).getByRole('button', { name: 'Delete session' }).click();

  await expect(page.getByRole('button', { name: 'Start session' })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('button', { name: 'Start session' })).toBeVisible();
});

test('a refused shot says why and keeps what was typed', async ({ page }) => {
  await setUp(page);
  await press(page, 'Start session');
  const alert = page.getByRole('alert');

  await saveShot(page, '100');
  await expect(alert).toHaveText('Pick a club from your bag.');
  await press(page, '7 iron');
  await press(page, 'Save shot');
  await expect(alert).toHaveText('Pick a swing length.');
  await press(page, 'Full');
  await saveShot(page, '');
  await expect(alert).toHaveText('Enter carry, total or both.');
  for (const wrong of ['0', '99.5', '-3', '1e3']) {
    await saveShot(page, wrong);
    await expect(alert).toHaveText('Distances are whole numbers above 0.');
    await expect(carry(page)).toHaveValue(wrong);
  }

  await saveShot(page, '100');
  await expect(alert).toBeHidden();
  await expect(shots(page)).toHaveCount(1);
});

test('the keypad go key saves a shot, and only the last five are listed', async ({ page }) => {
  await setUp(page);
  await press(page, 'Start session');
  await press(page, '7 iron');
  await press(page, 'Full');

  for (const value of ['101', '102', '103', '104', '105', '106']) {
    await carry(page).fill(value);
    await carry(page).press('Enter');
    await expect(carry(page)).toHaveValue('');
  }

  await expect(shots(page)).toHaveCount(5);
  await expect(shots(page).first()).toContainText('106');
});

test('recording works in German and yards', async ({ page }) => {
  await setUp(page, { language: 'Deutsch', unit: 'Yards', clubs: ['Eisen 7'], finish: 'Einrichtung abschließen' });
  await press(page, 'Session starten');
  await press(page, 'Eisen 7');
  await press(page, 'Voll');

  await page.getByRole('textbox', { name: 'Carry (yd)' }).fill('140');
  await press(page, 'Schlag speichern');

  await expect(shots(page)).toHaveText([/Eisen 7 · Voll · Carry 140 yd/]);
  await shots(page).getByRole('button', { name: 'Löschen' }).click();
  await expect(dialog(page)).toContainText('Diesen Schlag löschen?');
  await dialog(page).getByRole('button', { name: 'Abbrechen' }).click();
  await press(page, 'Start');
  await expect(page.getByText(/Session offen seit/)).toBeVisible();
});
