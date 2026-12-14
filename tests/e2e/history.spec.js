import { expect, test } from '@playwright/test';

const press = (page, name) => page.getByRole('button', { name, exact: true }).click();
const dialog = (page) => page.getByRole('dialog');
const rows = (page) => page.getByRole('listitem');
const sessionButtons = (page) => page.getByRole('listitem').getByRole('button');

async function setUp(page, { language = 'English', unit = 'Metres', clubs = ['7 iron', '52°'], finish = 'Finish setup' } = {}) {
  await page.clock.setFixedTime(new Date('2026-03-01T09:00:00'));
  await page.goto('./');
  for (const name of [language, unit, ...clubs, finish]) await press(page, name);
}

async function closedSession(page, day, shots) {
  await page.clock.setFixedTime(new Date(`${day}T10:00:00`));
  await press(page, 'Start session');
  await expect(page.getByRole('button', { name: 'Save shot' })).toBeVisible();
  for (const [index, [club, swing, carry]] of shots.entries()) {
    await page.clock.setFixedTime(new Date(`${day}T10:1${index}:00`));
    await press(page, club);
    await press(page, swing);
    await page.getByRole('textbox', { name: /^Carry/ }).fill(carry);
    await press(page, 'Save shot');
    await expect(rows(page)).toHaveCount(index + 1);
  }
  await page.clock.setFixedTime(new Date(`${day}T11:25:00`));
  await press(page, 'Close session');
  await expect(page.getByRole('button', { name: 'Start session' })).toBeVisible();
}

async function twoSessions(page) {
  await setUp(page);
  await closedSession(page, '2026-03-02', [['52°', 'Full', '95'], ['7 iron', 'Full', '130'], ['7 iron', '½', '90']]);
  await closedSession(page, '2026-03-09', [['7 iron', 'Full', '132']]);
  await press(page, 'Sessions');
}

test('sessions are listed newest first and show their shots by club and swing length', async ({ page }) => {
  await twoSessions(page);

  await expect(sessionButtons(page)).toHaveText([
    /Mar 9, 2026.*1 h 25 min.*1 shot$/,
    /Mar 2, 2026.*1 h 25 min.*3 shots$/,
  ]);
  await sessionButtons(page).nth(1).click();

  await expect(page.getByRole('heading', { level: 2 })).toHaveText(['7 iron · ½', '7 iron · Full', '52° · Full']);
  await expect(rows(page)).toHaveText([/Carry 90 m/, /Carry 130 m/, /Carry 95 m/]);
  await expect(page.getByRole('button', { name: 'Save shot' })).toHaveCount(0);
  await expect(page.getByRole('textbox')).toHaveCount(0);
});

test('a shot of a closed session can be edited, with the entry rules, and deleted', async ({ page }) => {
  await twoSessions(page);
  await sessionButtons(page).nth(1).click();

  await rows(page).nth(1).getByRole('button', { name: 'Edit' }).click();
  await page.getByRole('textbox', { name: /^Carry/ }).fill('');
  await press(page, 'Save changes');
  await expect(page.getByRole('alert')).toHaveText('Enter carry, total or both.');
  await press(page, '52°');
  await press(page, '¾');
  await page.getByRole('textbox', { name: /^Total/ }).fill('88');
  await press(page, 'Save changes');
  await expect(page.getByRole('heading', { level: 2 })).toHaveText(['7 iron · ½', '52° · ¾', '52° · Full']);
  await expect(rows(page).nth(1)).toContainText('Total 88 m');

  await rows(page).first().getByRole('button', { name: 'Delete' }).click();
  await dialog(page).getByRole('button', { name: 'Cancel' }).click();
  await expect(rows(page)).toHaveCount(3);
  await rows(page).first().getByRole('button', { name: 'Delete' }).click();
  await dialog(page).getByRole('button', { name: 'Delete' }).click();
  await expect(rows(page)).toHaveCount(2);

  await page.reload();
  await press(page, 'Sessions');
  await expect(sessionButtons(page).nth(1)).toHaveText(/2 shots$/);
});

test('a whole session can be deleted after confirmation', async ({ page }) => {
  await twoSessions(page);
  await sessionButtons(page).first().click();

  await press(page, 'Delete session');
  await expect(dialog(page)).toContainText('cannot be undone');
  await dialog(page).getByRole('button', { name: 'Cancel' }).click();
  await press(page, 'Delete session');
  await dialog(page).getByRole('button', { name: 'Delete session' }).click();

  await expect(sessionButtons(page)).toHaveText([/Mar 2, 2026/]);
  await page.reload();
  await press(page, 'Sessions');
  await expect(sessionButtons(page)).toHaveCount(1);
});

test('the history is in German, and marks an open session', async ({ page }) => {
  await setUp(page, { language: 'Deutsch', unit: 'Meter', clubs: ['Eisen 7'], finish: 'Einrichtung abschließen' });
  await press(page, 'Sessions');
  await expect(page.getByText('Noch keine Sessions.')).toBeVisible();
  await press(page, 'Zurück');
  await press(page, 'Session starten');
  await expect(page.getByRole('button', { name: 'Schlag speichern' })).toBeVisible();
  await press(page, 'Start');
  await press(page, 'Sessions');

  await expect(sessionButtons(page)).toHaveText([/01\.03\.2026.*offen.*0 Schläge$/]);
});

async function startAndFillForm(page) {
  await press(page, 'Start session');
  await press(page, '7 iron');
  await press(page, 'Full');
  await page.getByRole('textbox', { name: /^Carry/ }).fill('123');
  await press(page, 'Home');
  await press(page, 'Sessions');
  await sessionButtons(page).first().click();
}

test('what was typed for a deleted open session does not carry over to the next', async ({ page }) => {
  await setUp(page);
  await startAndFillForm(page);
  await press(page, 'Delete session');
  await dialog(page).getByRole('button', { name: 'Delete session' }).click();
  await press(page, 'Back');

  await press(page, 'Start session');

  await expect(page.getByRole('textbox', { name: /^Carry/ })).toHaveValue('');
  await expect(page.getByRole('button', { pressed: true })).toHaveCount(0);
});

test('a session that cannot be deleted says so', async ({ page }) => {
  await page.addInitScript(() => {
    IDBObjectStore.prototype.delete = () => {
      throw new DOMException('broken', 'UnknownError');
    };
  });
  await setUp(page);
  await startAndFillForm(page);

  await press(page, 'Delete session');
  await dialog(page).getByRole('button', { name: 'Delete session' }).click();

  await expect(page.getByRole('alert')).toHaveText('Saving failed. Please try again.');
  await expect(page.getByRole('button', { name: 'Delete session' })).toBeVisible();
});
