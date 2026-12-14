import { cp, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import { appRoot, startStaticServer } from '../support/static-server.js';

const tagline = 'Your practice log for irons and wedges.';

async function edit(file, search, replacement) {
  const content = await readFile(file, 'utf8');
  expect(content).toContain(search);
  await writeFile(file, content.replace(search, replacement));
}

test('the app opens with the network cut after the first load', async ({ page, context }) => {
  await page.goto('./');
  await page.evaluate(() => navigator.serviceWorker.ready);

  await context.setOffline(true);
  await page.reload();

  await expect(page.getByText(tagline)).toBeVisible();
});

test('a new version takes effect at the next start, not while the app is in use', async ({ context }) => {
  const root = await mkdtemp(join(tmpdir(), 'wedge-length-'));
  await cp(appRoot, root, { recursive: true });
  const server = await startStaticServer({ root });
  try {
    const page = await context.newPage();
    await page.goto(server.url);
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.reload();
    await page.evaluate(() => { window.neverReloaded = true; });

    await edit(join(root, 'i18n/en.js'), tagline, 'A newer tagline.');
    await edit(join(root, 'sw.js'), "const version = '", "const version = 'next-");
    await page.evaluate(async () => {
      const registration = await navigator.serviceWorker.ready;
      await registration.update();
    });
    await expect
      .poll(() => page.evaluate(async () => (await navigator.serviceWorker.ready).waiting?.state))
      .toBe('installed');

    await expect(page.getByText(tagline)).toBeVisible();
    expect(await page.evaluate(() => window.neverReloaded)).toBe(true);

    await page.close();
    await expect(async () => {
      const nextStart = await context.newPage();
      try {
        await nextStart.goto(server.url);
        await expect(nextStart.getByText('A newer tagline.')).toBeVisible({ timeout: 1000 });
      } finally {
        await nextStart.close();
      }
    }).toPass();
  } finally {
    await server.close();
    await rm(root, { recursive: true, force: true });
  }
});
