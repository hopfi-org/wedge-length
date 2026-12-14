import { expect, test } from '@playwright/test';

const press = (page, name) => page.getByRole('button', { name, exact: true }).click();
const clubChoices = (page) => page.getByRole('group', { name: 'Club' }).getByRole('button');

async function setUp(page, { language = 'English', unit = 'Metres', clubs = ['7 iron', '52°'], finish = 'Finish setup' } = {}) {
  await page.goto('./');
  for (const name of [language, unit, ...clubs, finish]) await press(page, name);
}

async function shotWithSevenIron(page) {
  await press(page, 'Start session');
  await press(page, '7 iron');
  await press(page, 'Full');
  await page.getByRole('textbox', { name: /^Carry/ }).fill('130');
  await press(page, 'Save shot');
  await expect(page.getByRole('listitem')).toHaveCount(1);
}

test('a retired club leaves shot entry but keeps its shots', async ({ page }) => {
  await setUp(page);
  await shotWithSevenIron(page);
  await press(page, 'Home');

  await press(page, 'Manage bag');
  await press(page, 'Retire 7 iron');
  await expect(page.getByRole('button', { name: 'Put back 7 iron' })).toBeVisible();
  await press(page, 'Back');
  await press(page, 'Continue session');

  await expect(clubChoices(page)).toHaveText(['52°']);
  await expect(page.getByRole('listitem')).toContainText('7 iron · Full · Carry 130 m');

  await press(page, 'Full');
  await page.getByRole('textbox', { name: /^Carry/ }).fill('90');
  await press(page, 'Save shot');
  await expect(page.getByRole('alert')).toHaveText('Pick a club from your bag.');
});

test('the matrix hides retired clubs until the toggle shows them', async ({ page }) => {
  await setUp(page);
  await shotWithSevenIron(page);
  await press(page, 'Home');
  await press(page, 'Manage bag');
  await press(page, 'Retire 7 iron');
  await press(page, 'Back');
  await press(page, 'Distance matrix');

  await expect(page.getByRole('rowheader')).toHaveText(['52°']);

  await press(page, 'Show retired clubs');
  await expect(page.getByRole('rowheader')).toHaveText(['7 iron retired', '52°'], { useInnerText: true });
  await expect(page.getByRole('row', { name: /^7 iron/ })).toContainText('C 130');

  await press(page, 'One session');
  await expect(page.getByRole('rowheader')).toHaveText(['7 iron retired', '52°'], { useInnerText: true });

  await press(page, 'Show retired clubs');
  await expect(page.getByRole('rowheader')).toHaveText(['52°']);
});

test('a retired club can be put back into shot entry, and stays retired across a reload', async ({ page }) => {
  await setUp(page);
  await press(page, 'Manage bag');
  await press(page, 'Retire 7 iron');
  await expect(page.getByRole('button', { name: 'Put back 7 iron' })).toBeVisible();

  await page.reload();
  await press(page, 'Manage bag');
  await press(page, 'Put back 7 iron');
  await expect(page.getByRole('button', { name: 'Retire 7 iron' })).toBeVisible();
  await press(page, 'Back');
  await press(page, 'Start session');

  await expect(clubChoices(page)).toHaveText(['7 iron', '52°']);
});

test('clubs can be added after setup, with an optional name', async ({ page }) => {
  await setUp(page);
  await press(page, 'Manage bag');
  const add = page.getByRole('button', { name: 'Add to bag' });
  await expect(add).toBeDisabled();

  await press(page, 'PW');
  await add.click();
  await expect(page.getByRole('button', { name: 'Retire PW' })).toBeVisible();

  await press(page, '52°');
  await page.getByRole('textbox', { name: 'Name (optional)' }).fill('new');
  await add.click();
  await expect(page.getByRole('button', { name: 'Retire 52° · new' })).toBeVisible();
  await expect(page.getByRole('textbox', { name: 'Name (optional)' })).toHaveValue('');

  await press(page, 'Back');
  await expect(page.getByRole('listitem')).toHaveText(['7 iron', 'PW', '52° · new', '52°']);
});

test('the last club cannot be retired, in German', async ({ page }) => {
  await setUp(page, { language: 'Deutsch', unit: 'Meter', clubs: ['Eisen 7'], finish: 'Einrichtung abschließen' });
  await press(page, 'Schläger verwalten');

  await press(page, 'Eisen 7 ausmustern');

  await expect(page.getByRole('alert')).toHaveText('Der letzte Schläger bleibt in der Tasche.');
  await expect(page.getByRole('button', { name: 'Eisen 7 ausmustern' })).toBeVisible();
});

test('the bag screen fits a phone 320px wide with a long club name', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await setUp(page, { language: 'Deutsch', unit: 'Meter', clubs: ['Eisen 7'], finish: 'Einrichtung abschließen' });
  await press(page, 'Schläger verwalten');
  await press(page, 'PW');
  await page.getByRole('textbox', { name: 'Name (optional)' }).fill('Ersatzschlägerfürregenwetter');
  await press(page, 'In die Tasche');
  await expect(page.getByRole('listitem')).toHaveCount(2);

  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
});

test('the German retired label breaks only at its hyphen in the matrix 320px wide', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await setUp(page, { language: 'Deutsch', unit: 'Meter', finish: 'Einrichtung abschließen', clubs: ['Eisen 7', '52°'] });
  await press(page, 'Schläger verwalten');
  await press(page, 'Eisen 7 ausmustern');
  await press(page, 'Zurück');
  await press(page, 'Weitenmatrix');
  await press(page, 'Ausgemusterte zeigen');

  const label = page.getByRole('rowheader').locator('small');
  await expect(label).toHaveText(/^aus\u00ADgemustert$/);
  const linesOfSecondPart = await label.evaluate((element) => {
    const tops = [...element.textContent].map((character, index) => {
      const range = document.createRange();
      range.setStart(element.firstChild, index);
      range.setEnd(element.firstChild, index + 1);
      return Math.round(range.getBoundingClientRect().top);
    });
    return new Set(tops.slice(element.textContent.indexOf('emustert'))).size;
  });
  expect(linesOfSecondPart).toBe(1);
});
