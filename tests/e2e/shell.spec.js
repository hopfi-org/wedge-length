import { expect, test } from '@playwright/test';

test('the start screen renders in English', async ({ page }) => {
  await page.goto('./');

  await expect(page.getByRole('heading', { name: 'Wedge Length' })).toBeVisible();
  await expect(page.getByText('Your practice log for irons and wedges.')).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
});

test('setup is not done on an empty IndexedDB store', async ({ page }) => {
  await page.goto('./');

  const setupDone = await page.evaluate(async () => {
    const { createPracticeLog } = await import('./core/practice-log.js');
    const { createIndexedDbStorage } = await import('./storage/indexeddb.js');
    const log = createPracticeLog({ storage: createIndexedDbStorage(), clock: () => new Date() });
    return (await log.currentState()).setupDone;
  });

  expect(setupDone).toBe(false);
});

for (const [scheme, background] of [['light', 'rgb(255, 255, 255)'], ['dark', 'rgb(0, 0, 0)']]) {
  test(`the ${scheme} theme follows the system setting`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: scheme });

    await page.goto('./');

    await expect(page.locator('body')).toHaveCSS('background-color', background);
  });
}

test('buttons are at least 48 px to touch', async ({ page }) => {
  await page.goto('./');

  const box = await page.evaluate(() => {
    const button = document.querySelector('main').appendChild(document.createElement('button'));
    const { width, height } = button.getBoundingClientRect();
    return { width, height };
  });

  expect(box.width).toBeGreaterThanOrEqual(48);
  expect(box.height).toBeGreaterThanOrEqual(48);
});

test('Chromium finds the app installable in portrait', async ({ page, context }) => {
  await page.goto('./');
  await page.evaluate(() => navigator.serviceWorker.ready);
  const session = await context.newCDPSession(page);

  const { installabilityErrors } = await session.send('Page.getInstallabilityErrors');
  const manifest = await session.send('Page.getAppManifest');

  expect(installabilityErrors.filter(({ errorId }) => errorId !== 'in-incognito')).toEqual([]);
  expect(manifest.errors).toEqual([]);
  expect(JSON.parse(manifest.data).orientation).toBe('portrait');
});
