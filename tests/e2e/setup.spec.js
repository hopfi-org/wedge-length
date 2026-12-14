import { expect, test } from '@playwright/test';

const languages = [
  {
    button: 'English', code: 'en', metres: 'Metres', yards: 'Yards',
    warning: 'can never be changed', bag: 'Your bag', iron: '7 iron',
    name: 'Name for 52° (optional)', finish: 'Finish setup', empty: 'Add at least one club.',
    settings: 'Settings', unit: 'Distance unit',
  },
  {
    button: 'Deutsch', code: 'de', metres: 'Meter', yards: 'Yards',
    warning: 'nie mehr geändert werden', bag: 'Deine Schläger', iron: 'Eisen 7',
    name: 'Name für 52° (optional)', finish: 'Einrichtung abschließen', empty: 'Füge mindestens einen Schläger hinzu.',
    settings: 'Einstellungen', unit: 'Einheit',
  },
];

const bagEntries = (page) => page.getByRole('listitem');

async function setUp(page, { language = languages[0], unit = language.metres } = {}) {
  await page.goto('./');
  await page.getByRole('button', { name: language.button }).click();
  await page.getByRole('button', { name: unit }).click();
  await page.getByRole('button', { name: language.iron, exact: true }).click();
  await page.getByRole('button', { name: language.finish }).click();
  await expect(page.getByRole('button', { name: language.settings })).toBeVisible();
}

for (const text of languages) {
  test(`the whole setup in ${text.button} survives a reload`, async ({ page }) => {
    await page.goto('./');
    await page.getByRole('button', { name: text.button }).click();
    await expect(page.getByText(text.warning)).toBeVisible();
    await page.getByRole('button', { name: text.metres }).click();

    await page.getByRole('button', { name: '52°', exact: true }).click();
    await page.getByRole('button', { name: '52°', exact: true }).click();
    await page.getByRole('button', { name: text.iron, exact: true }).click();
    await page.getByRole('textbox', { name: text.name }).first().fill('Old');
    await page.getByRole('button', { name: text.finish }).click();

    await expect(bagEntries(page)).toHaveText([text.iron, '52° · Old', '52°']);
    await page.reload();
    await expect(bagEntries(page)).toHaveText([text.iron, '52° · Old', '52°']);
    await expect(page.locator('html')).toHaveAttribute('lang', text.code);

    await page.getByRole('button', { name: text.settings }).click();
    await expect(page.getByText(`${text.unit}: ${text.metres}`)).toBeVisible();
    await expect(page.getByRole('button', { name: text.yards })).toHaveCount(0);
  });

  test(`setup cannot finish with an empty bag, in ${text.button}`, async ({ page }) => {
    await page.goto('./');
    await page.getByRole('button', { name: text.button }).click();
    await page.getByRole('button', { name: text.yards }).click();
    await page.getByRole('button', { name: text.iron, exact: true }).click();
    await page.getByRole('button', { name: new RegExp(`${text.iron}.*(Remove|entfernen)|(Remove).*${text.iron}`) }).click();

    await page.getByRole('button', { name: text.finish }).click();

    await expect(page.getByRole('alert')).toHaveText(text.empty);
    await page.reload();
    await expect(page.getByRole('button', { name: text.button })).toBeVisible();
  });
}

test('the unit can still be corrected before setup is finished', async ({ page }) => {
  await page.goto('./');
  await page.getByRole('button', { name: 'English' }).click();
  await page.getByRole('button', { name: 'Metres' }).click();
  await page.getByRole('button', { name: 'Back' }).click();
  await page.getByRole('button', { name: 'Yards' }).click();
  await page.getByRole('button', { name: '7 iron', exact: true }).click();
  await page.getByRole('button', { name: 'Finish setup' }).click();

  await page.getByRole('button', { name: 'Settings' }).click();

  await expect(page.getByText('Distance unit: Yards')).toBeVisible();
});

test('settings switches every visible text to the other language, and keeps it', async ({ page }) => {
  await setUp(page);
  await page.getByRole('button', { name: 'Settings' }).click();

  await page.getByRole('button', { name: 'Deutsch' }).click();

  await expect(page.getByRole('heading', { name: 'Einstellungen' })).toBeVisible();
  await expect(page.getByText('Einheit: Meter')).toBeVisible();
  await expect(page.locator('main')).not.toContainText(/Settings|Back|Distance|Metres|Language/);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Deine Schläger' })).toBeVisible();
  await expect(bagEntries(page)).toHaveText(['Eisen 7']);
});

test('persistent storage is requested on first start', async ({ page }) => {
  await page.addInitScript(() => {
    navigator.storage.persist = async () => {
      sessionStorage.setItem('persistRequests', Number(sessionStorage.getItem('persistRequests')) + 1);
      return true;
    };
  });
  const requests = () => page.evaluate(() => sessionStorage.getItem('persistRequests'));

  await setUp(page);
  expect(await requests()).toBe('1');

  await page.reload();
  await expect(page.getByRole('heading', { name: 'Your bag' })).toBeVisible();
  expect(await requests()).toBe('1');
});

test('a setup that cannot be saved says so and saves nothing', async ({ page }) => {
  await page.addInitScript(() => {
    const put = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (...args) {
      if (this.name === 'clubs') throw new DOMException('full', 'QuotaExceededError');
      return put.apply(this, args);
    };
  });
  await page.goto('./');
  await page.getByRole('button', { name: 'English' }).click();
  await page.getByRole('button', { name: 'Metres' }).click();
  await page.getByRole('button', { name: '7 iron', exact: true }).click();

  await page.getByRole('button', { name: 'Finish setup' }).click();

  await expect(page.getByRole('alert')).toHaveText('Saving failed. Please try again.');
  await expect(page.getByRole('button', { name: 'Finish setup' })).toBeEnabled();
  await page.reload();
  await expect(page.getByRole('button', { name: 'English' })).toBeVisible();
});
