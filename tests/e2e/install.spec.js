import { expect, test } from '@playwright/test';

const press = (page, name) => page.getByRole('button', { name, exact: true }).click();
const installButton = (page) => page.getByRole('button', { name: 'Install app', exact: true });

async function setUp(page) {
  await page.goto('./');
  for (const name of ['English', 'Metres', '7 iron', 'Finish setup']) await press(page, name);
  await expect(page.getByRole('button', { name: 'Start session' })).toBeVisible();
}

const signalInstallable = (page) => page.evaluate(() => {
  const signal = new Event('beforeinstallprompt', { cancelable: true });
  signal.userChoice = new Promise((resolve) => {
    window.answerInstallDialog = (outcome) => resolve({ outcome });
  });
  window.installDialogsOpened = 0;
  signal.prompt = async () => {
    window.installDialogsOpened += 1;
  };
  window.dispatchEvent(signal);
  return { browserPromptSuppressed: signal.defaultPrevented };
});

const lastButton = (page) => page.getByRole('button').last();

test('the install button is the last one on the home screen once the browser signals', async ({ page }) => {
  await setUp(page);
  await expect(installButton(page)).toHaveCount(0);
  const startSession = await page.getByRole('button', { name: 'Start session' }).elementHandle();

  const { browserPromptSuppressed } = await signalInstallable(page);

  expect(browserPromptSuppressed).toBe(true);
  await expect(lastButton(page)).toHaveText('Install app');
  expect(await startSession.evaluate((node) => node.isConnected)).toBe(true);
});

test('in settings the install button stands above "Delete all data" and appears in place', async ({ page }) => {
  await setUp(page);
  await press(page, 'Settings');
  await expect(page.getByRole('button', { name: 'Delete all data' })).toBeVisible();
  await expect(installButton(page)).toHaveCount(0);
  const exportData = await page.getByRole('button', { name: 'Export data' }).elementHandle();

  await signalInstallable(page);

  await expect(installButton(page)).toBeVisible();
  const labels = await page.getByRole('button').allTextContents();
  expect(labels.indexOf('Delete all data') - labels.indexOf('Install app')).toBe(1);
  expect(await exportData.evaluate((node) => node.isConnected)).toBe(true);
});

test('the install button is shown in German', async ({ page }) => {
  await page.goto('./');
  for (const name of ['Deutsch', 'Meter', 'Eisen 7', 'Einrichtung abschließen']) await press(page, name);
  await expect(page.getByRole('button', { name: 'Session starten' })).toBeVisible();

  await signalInstallable(page);

  await expect(lastButton(page)).toHaveText('App installieren');
  await press(page, 'Einstellungen');
  await expect(page.getByRole('heading', { name: 'Einstellungen' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'App installieren', exact: true })).toBeVisible();
});

const dialogsOpened = (page) => page.evaluate(() => window.installDialogsOpened);
const answerDialog = (page, outcome) => page.evaluate((answer) => window.answerInstallDialog(answer), outcome);

for (const outcome of ['accepted', 'dismissed']) {
  test(`the button opens the install dialog and goes once it is ${outcome}, until the browser signals again`, async ({ page }) => {
    await setUp(page);
    await signalInstallable(page);

    await installButton(page).evaluate((install) => {
      install.click();
      install.click();
    });
    expect(await dialogsOpened(page)).toBe(1);
    await expect(installButton(page)).toBeVisible();
    await answerDialog(page, outcome);

    await expect(installButton(page)).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Start session' })).toBeEnabled();
    await press(page, 'Settings');
    await expect(page.getByRole('heading', { name: 'Settings' })).toBeVisible();
    await expect(installButton(page)).toHaveCount(0);

    await signalInstallable(page);
    await installButton(page).click();
    expect(await dialogsOpened(page)).toBe(1);
  });
}

for (const screen of ['Wedge Length', 'Settings']) {
  test(`installing through the browser menu removes the button from the screen "${screen}"`, async ({ page }) => {
    await setUp(page);
    if (screen === 'Settings') await press(page, 'Settings');
    await expect(page.getByRole('heading', { name: screen })).toBeVisible();
    await signalInstallable(page);
    await expect(installButton(page)).toBeVisible();

    await page.evaluate(() => window.dispatchEvent(new Event('appinstalled')));

    await expect(installButton(page)).toHaveCount(0);
  });
}

test('a signal that arrives before the first screen is drawn is kept', async ({ page }) => {
  await setUp(page);
  await page.addInitScript(() => {
    document.addEventListener('DOMContentLoaded', () => {
      window.screenDrawnBeforeSignal = document.querySelector('main').hasChildNodes();
      window.dispatchEvent(new Event('beforeinstallprompt', { cancelable: true }));
    });
  });

  await page.reload();

  await expect(lastButton(page)).toHaveText('Install app');
  expect(await page.evaluate(() => window.screenDrawnBeforeSignal)).toBe(false);
});

test('a signal during shot entry keeps what the golfer typed and shows no button there', async ({ page }) => {
  await setUp(page);
  await press(page, 'Start session');
  const carry = page.getByRole('textbox', { name: /^Carry/ });
  await carry.fill('130');

  await signalInstallable(page);

  await expect(carry).toBeFocused();
  await expect(carry).toHaveValue('130');
  await expect(installButton(page)).toHaveCount(0);
  await press(page, 'Home');
  await expect(lastButton(page)).toHaveText('Install app');
});

test('a screen drawn again while the dialog is open does not open it twice', async ({ page }) => {
  await setUp(page);
  await press(page, 'Settings');
  await signalInstallable(page);
  await installButton(page).click();

  await press(page, 'Deutsch');
  const redrawn = page.getByRole('button', { name: 'App installieren', exact: true });

  await expect(redrawn).toBeDisabled();
  await answerDialog(page, 'dismissed');
  await expect(redrawn).toHaveCount(0);
});

test('a new signal that arrives while the dialog is open outlives the answer', async ({ page }) => {
  await setUp(page);
  await signalInstallable(page);
  await installButton(page).click();
  const answerFirst = await page.evaluateHandle(() => window.answerInstallDialog);

  await signalInstallable(page);
  await answerFirst.evaluate((answer) => answer('dismissed'));

  await expect(installButton(page)).toBeEnabled();
});
