import { expect, test } from '@playwright/test';

const press = (page, name) => page.getByRole('button', { name, exact: true }).click();
const saveButton = (page) => page.getByRole('button', { name: /^(Save shot|Schlag speichern)$/ });
const swings = ['quarter', 'half', 'three-quarter', 'full'];
const cell = (page, club, swing) =>
  page.getByRole('row', { name: new RegExp(`^${club}`) }).getByRole('cell').nth(swings.indexOf(swing));

async function setUp(page, { language = 'English', unit = 'Metres', clubs = ['7 iron', '52°'], finish = 'Finish setup' } = {}) {
  await page.clock.setFixedTime(new Date('2026-03-01T09:00:00'));
  await page.goto('./');
  for (const name of [language, unit, ...clubs, finish]) await press(page, name);
}

async function closedSession(page, day, shots) {
  await page.clock.setFixedTime(new Date(`${day}T10:00:00`));
  await press(page, 'Start session');
  await expect(saveButton(page)).toBeVisible();
  for (const [index, [club, swing, carry, total]] of shots.entries()) {
    await press(page, club);
    await press(page, swing);
    await page.getByRole('textbox', { name: /^Carry/ }).fill(carry);
    await page.getByRole('textbox', { name: /^Total/ }).fill(total);
    await press(page, 'Save shot');
    await expect(page.getByRole('listitem')).toHaveCount(index + 1);
  }
  await press(page, 'Close session');
  await expect(page.getByRole('button', { name: 'Start session' })).toBeVisible();
}

async function twoSessions(page) {
  await setUp(page);
  await closedSession(page, '2026-03-02', [['7 iron', 'Full', '130', '141'], ['7 iron', 'Full', '133', '']]);
  await closedSession(page, '2026-03-09', [['7 iron', 'Full', '120', '125'], ['52°', '½', '', '62']]);
  await press(page, 'Distance matrix');
}

const inCell = (page, club, swing) => expect.poll(async () => (await cell(page, club, swing).innerText()).split(/\n+/));

test('the matrix shows medians rounded down, counts and ranges, and marks empty cells', async ({ page }) => {
  await twoSessions(page);

  await expect(page.getByRole('columnheader')).toHaveText(['Club', '¼', '½', '¾', 'Full']);
  await expect(page.getByRole('rowheader')).toHaveText(['7 iron', '52°']);
  await inCell(page, '7 iron', 'full').toEqual(['C 130', '120–133', 'T 133', '125–141', '3×']);
  await inCell(page, '52°', 'half').toEqual(['C –', 'T 62', '62–62', '1×']);
  await inCell(page, '52°', 'full').toEqual(['–']);
  await expect(cell(page, '52°', 'full')).toHaveAccessibleName('No shots');
  await expect(page.getByText('Distances in m.')).toBeVisible();
});

test('the matrix can be filtered to one session or a date range', async ({ page }) => {
  await twoSessions(page);

  await press(page, 'One session');
  await inCell(page, '7 iron', 'full').toEqual(['C 120', '120–120', 'T 125', '125–125', '1×']);
  await page.getByRole('combobox', { name: 'Session' }).selectOption({ index: 1 });
  await inCell(page, '7 iron', 'full').toEqual(['C 131', '130–133', 'T 141', '141–141', '2×']);
  await inCell(page, '52°', 'half').toEqual(['–']);

  await press(page, 'Date range');
  await page.getByLabel('From').fill('2026-03-09');
  await inCell(page, '7 iron', 'full').toEqual(['C 120', '120–120', 'T 125', '125–125', '1×']);
  await page.getByLabel('From').fill('');
  await page.getByLabel('To').fill('2026-03-02');
  await inCell(page, '7 iron', 'full').toEqual(['C 131', '130–133', 'T 141', '141–141', '2×']);

  await press(page, 'All sessions');
  await inCell(page, '7 iron', 'full').toEqual(['C 130', '120–133', 'T 133', '125–141', '3×']);
});

test('the matrix is in German, and can be opened before any session', async ({ page }) => {
  await setUp(page, { language: 'Deutsch', unit: 'Yards', clubs: ['Eisen 7'], finish: 'Einrichtung abschließen' });
  await press(page, 'Weitenmatrix');

  await expect(page.getByRole('columnheader')).toHaveText(['Schläger', '¼', '½', '¾', 'Voll']);
  await expect(page.getByText('Weiten in yd.')).toBeVisible();
  await press(page, 'Eine Session');
  await expect(page.getByText('Noch keine Sessions.')).toBeVisible();
  await inCell(page, 'Eisen 7', 'full').toEqual(['–']);
});

test('the matrix fits the width of the phone', async ({ page }) => {
  await twoSessions(page);

  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);

  expect(overflow).toBeLessThanOrEqual(0);
});
