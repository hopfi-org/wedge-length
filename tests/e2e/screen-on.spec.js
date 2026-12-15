import { expect, test } from '@playwright/test';

const press = (page, name) => page.getByRole('button', { name, exact: true }).click();

async function simulateWakeLock(page) {
  await page.addInitScript(() => {
    const granted = [];
    const simulation = {
      mode: 'grant',
      held: () => granted.filter((lock) => !lock.released).length,
      granted: () => granted.length,
      releaseAll: () => granted.forEach((lock) => lock.release()),
      grantPending: null,
      refusePending: null,
    };
    const grant = () => {
      const lock = Object.assign(new EventTarget(), {
        released: false,
        async release() {
          if (lock.released) return;
          lock.released = true;
          lock.dispatchEvent(new Event('release'));
        },
      });
      granted.push(lock);
      return lock;
    };
    const wakeLock = {
      async request() {
        if (simulation.mode === 'refuse' || document.visibilityState === 'hidden') {
          throw new DOMException('refused', 'NotAllowedError');
        }
        if (simulation.mode === 'pend') {
          await new Promise((resolve, reject) => {
            simulation.grantPending = resolve;
            simulation.refusePending = () => reject(new DOMException('refused', 'NotAllowedError'));
          });
        }
        return grant();
      },
    };
    window.wakeLockSimulation = simulation;
    Object.defineProperty(navigator, 'wakeLock', { configurable: true, value: wakeLock });
  });
}

async function setUp(page) {
  await page.clock.install({ time: new Date('2026-03-01T10:00:00') });
  await page.goto('./');
  for (const name of ['English', 'Metres', '7 iron', 'Finish setup']) await press(page, name);
  await expect(page.getByRole('button', { name: 'Start session' })).toBeVisible();
}

async function startSession(page) {
  await press(page, 'Start session');
  await expect(page.getByRole('button', { name: 'Save shot' })).toBeVisible();
}

const locksHeld = (page) => page.evaluate(() => window.wakeLockSimulation.held());
const expectScreenKeptOn = (page) => expect.poll(() => locksHeld(page)).toBe(1);
const expectScreenMayTurnOff = (page) => expect.poll(() => locksHeld(page)).toBe(0);

test('the screen is kept on from starting a session, on every screen', async ({ page }) => {
  await simulateWakeLock(page);
  await setUp(page);
  await expectScreenMayTurnOff(page);

  await startSession(page);

  await expectScreenKeptOn(page);
  await press(page, 'Home');
  for (const name of ['Manage bag', 'Distance matrix', 'Sessions', 'Settings']) {
    await press(page, name);
    await expect(page.getByRole('button', { name: 'Back', exact: true })).toBeVisible();
    await expectScreenKeptOn(page);
    await press(page, 'Back');
  }
});

const emptySpot = { position: { x: 2, y: 2 } };
const tapAnywhere = (page) => page.locator('main').click(emptySpot);

const switchAway = (page) => changeVisibility(page, 'hidden');
const comeBack = (page) => changeVisibility(page, 'visible');

function changeVisibility(page, visibility) {
  return page.evaluate((state) => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, value: state });
    if (state === 'hidden') window.wakeLockSimulation?.releaseAll();
    document.dispatchEvent(new Event('visibilitychange', { bubbles: true }));
  }, visibility);
}

async function recordShot(page) {
  await press(page, '7 iron');
  await press(page, 'Full');
  await page.getByRole('textbox', { name: /^Carry/ }).fill('130');
  await press(page, 'Save shot');
  await expect(page.getByRole('listitem')).toHaveCount(1);
}

async function chooseBackup(page, backup) {
  const [chooser] = await Promise.all([page.waitForEvent('filechooser'), press(page, 'Import data')]);
  await chooser.setFiles({
    name: 'wedge-length.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(backup)),
  });
  await press(page, 'Replace data');
  await expect(page.getByRole('status')).toHaveText('Data imported.');
}

const backupWith = (sessions) => ({
  schemaVersion: 1,
  distanceUnit: 'metres',
  settings: { language: 'en', lastExportedAt: '2026-02-01T12:00:00.000Z' },
  clubs: [{ id: '6f1f1c3a-1111-4a57-9d55-000000000001', catalogueKey: 'pw', name: null, retired: false }],
  sessions,
});

const openSession = {
  id: '6f1f1c3a-2222-4a57-9d55-000000000002',
  startedAt: '2026-03-01T09:00:00.000Z',
  endedAt: null,
  shots: [],
};

test.describe('with a wake lock', () => {
  test.beforeEach(async ({ page }) => {
    await simulateWakeLock(page);
    await setUp(page);
  });

  test('a session left open keeps the screen on only after "continue"', async ({ page }) => {
    await startSession(page);
    await page.reload();
    await expect(page.getByRole('heading', { name: /Continue the session/ })).toBeVisible();

    await tapAnywhere(page);
    await expectScreenMayTurnOff(page);

    await press(page, 'Continue session');
    await expectScreenKeptOn(page);
  });

  test('closing the session lets the screen turn off, and later taps do not keep it on', async ({ page }) => {
    await startSession(page);
    await recordShot(page);
    await expectScreenKeptOn(page);

    await press(page, 'Close session');

    await expect(page.getByRole('button', { name: 'Start session' })).toBeVisible();
    await expectScreenMayTurnOff(page);
    await tapAnywhere(page);
    await expectScreenMayTurnOff(page);
  });

  test('deleting all data lets the screen turn off', async ({ page }) => {
    await startSession(page);
    await press(page, 'Home');
    await press(page, 'Settings');
    await expectScreenKeptOn(page);

    await press(page, 'Delete all data');
    await press(page, 'Continue without export');
    await page.getByRole('dialog').getByRole('button', { name: 'Delete all data' }).click();

    await expect(page.getByRole('heading', { name: 'Sprache / Language' })).toBeVisible();
    await expectScreenMayTurnOff(page);
  });

  test('deleting the open session from the history lets the screen turn off', async ({ page }) => {
    await startSession(page);
    await press(page, 'Home');
    await press(page, 'Sessions');
    await page.getByRole('button', { name: / · open · / }).click();
    await expectScreenKeptOn(page);

    await press(page, 'Delete session');
    await page.getByRole('dialog').getByRole('button', { name: 'Delete session' }).click();

    await expect(page.getByText('No sessions yet.')).toBeVisible();
    await expectScreenMayTurnOff(page);
  });

  test('an import lets the screen turn off unless a session is open afterwards', async ({ page }) => {
    await startSession(page);
    await press(page, 'Home');
    await press(page, 'Settings');

    await chooseBackup(page, backupWith([openSession]));
    await expectScreenKeptOn(page);

    await chooseBackup(page, backupWith([]));
    await expectScreenMayTurnOff(page);
  });

  test('an imported open session keeps the screen on only after "continue"', async ({ page }) => {
    await press(page, 'Settings');
    await chooseBackup(page, backupWith([openSession]));
    await press(page, 'Back');
    await expect(page.getByRole('button', { name: 'Continue session' })).toBeVisible();
    await expectScreenMayTurnOff(page);

    await press(page, 'Continue session');
    await expectScreenKeptOn(page);
  });

  test('returning during a session keeps the screen on again', async ({ page }) => {
    await startSession(page);
    await switchAway(page);
    await expectScreenMayTurnOff(page);
    await page.clock.fastForward('29:00');

    await comeBack(page);

    await expectScreenKeptOn(page);
  });

  test('returning more than 30 minutes after the last tap keeps the screen on only with the next tap', async ({ page }) => {
    await startSession(page);
    await switchAway(page);
    await page.clock.fastForward('31:00');

    await comeBack(page);
    await expectScreenMayTurnOff(page);

    await tapAnywhere(page);
    await expectScreenKeptOn(page);
  });

  test('returning without an open session does not keep the screen on', async ({ page }) => {
    await switchAway(page);
    await comeBack(page);

    await expectScreenMayTurnOff(page);
  });

  const inputs = { tap: tapAnywhere, key: (page) => page.keyboard.press('Shift') };
  for (const [name, input] of Object.entries(inputs)) {
    test(`30 minutes after the last ${name} the screen may turn off with the session still open, and the next ${name} keeps it on again`, async ({ page }) => {
      await startSession(page);
      await page.clock.fastForward('20:00');
      await input(page);
      await page.clock.fastForward('29:00');
      await expectScreenKeptOn(page);

      await page.clock.fastForward('01:01');

      await expectScreenMayTurnOff(page);
      await expect(page.getByRole('button', { name: 'Close session' })).toBeVisible();
      await input(page);
      await expectScreenKeptOn(page);
      await press(page, 'Home');
      await expect(page.getByRole('button', { name: 'Continue session' })).toBeVisible();
    });
  }

  test('if the browser releases the wake lock, the next tap requests it again', async ({ page }) => {
    await startSession(page);
    await expectScreenKeptOn(page);

    await page.evaluate(() => window.wakeLockSimulation.releaseAll());
    await expectScreenMayTurnOff(page);

    await tapAnywhere(page);
    await expectScreenKeptOn(page);
  });

  test('several taps while a request is pending hold only one lock', async ({ page }) => {
    await page.evaluate(() => { window.wakeLockSimulation.mode = 'pend'; });
    await startSession(page);
    await page.evaluate(() => { window.wakeLockSimulation.mode = 'grant'; });

    await tapAnywhere(page);
    await tapAnywhere(page);
    await page.evaluate(() => window.wakeLockSimulation.grantPending());

    await expectScreenKeptOn(page);
  });

  test('returning while a request is pending keeps the screen on even if that request is refused', async ({ page }) => {
    await page.evaluate(() => { window.wakeLockSimulation.mode = 'pend'; });
    await startSession(page);
    await page.evaluate(() => { window.wakeLockSimulation.mode = 'grant'; });

    await switchAway(page);
    await comeBack(page);
    await page.evaluate(() => window.wakeLockSimulation.refusePending());

    await expectScreenKeptOn(page);
  });

  test('a request granted only after the session was closed is released at once', async ({ page }) => {
    await page.evaluate(() => { window.wakeLockSimulation.mode = 'pend'; });
    await startSession(page);
    await press(page, 'Close session');
    await press(page, 'Delete session');
    await expect(page.getByRole('button', { name: 'Start session' })).toBeVisible();

    const locksGranted = await page.evaluate(async () => {
      window.wakeLockSimulation.grantPending();
      await new Promise((resolve) => { setTimeout(resolve); });
      return window.wakeLockSimulation.granted();
    });

    expect(locksGranted).toBe(1);
    await expectScreenMayTurnOff(page);
  });
});

const unavailable = {
  'is missing': () => Object.defineProperty(Navigator.prototype, 'wakeLock', { configurable: true, value: undefined }),
  'refuses': () => { window.wakeLockSimulation.mode = 'refuse'; },
};
for (const [reason, makeUnavailable] of Object.entries(unavailable)) {
  test(`a session works as before when the wake lock ${reason}`, async ({ page }) => {
    const uncaught = [];
    page.on('pageerror', (error) => uncaught.push(error));
    if (reason === 'refuses') await simulateWakeLock(page);
    await page.addInitScript(makeUnavailable);
    await setUp(page);

    await startSession(page);
    await recordShot(page);
    await switchAway(page);
    await comeBack(page);
    await page.clock.fastForward('31:00');
    await tapAnywhere(page);
    await press(page, 'Close session');

    await expect(page.getByRole('button', { name: 'Start session' })).toBeVisible();
    await expect(page.getByRole('alert')).toHaveCount(0);
    expect(uncaught).toEqual([]);
  });
}
