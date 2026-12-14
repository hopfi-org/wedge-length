import { expect, test } from '@playwright/test';

const press = (page, name) => page.getByRole('button', { name, exact: true }).click();

const backup = {
  schemaVersion: 1,
  distanceUnit: 'metres',
  settings: { language: 'de', lastExportedAt: '2026-02-01T12:00:00.000Z' },
  clubs: [{ id: '6f1f1c3a-1111-4a57-9d55-000000000001', catalogueKey: 'pw', name: 'Old', retired: false }],
  sessions: [{
    id: '6f1f1c3a-2222-4a57-9d55-000000000002',
    startedAt: '2026-01-31T10:00:00.000Z',
    endedAt: '2026-01-31T11:00:00.000Z',
    shots: [{
      id: '6f1f1c3a-3333-4a57-9d55-000000000003',
      clubId: '6f1f1c3a-1111-4a57-9d55-000000000001',
      swingLength: 'full',
      carry: 101,
      total: 108,
      recordedAt: '2026-01-31T10:05:00.000Z',
    }],
  }],
};

async function setUp(page, names = ['English', 'Metres', '7 iron', 'Finish setup']) {
  await page.clock.setFixedTime(new Date('2026-03-01T10:00:00Z'));
  await page.goto('./');
  for (const name of names) await press(page, name);
}

async function chooseFile(page, buttonName, content) {
  const [chooser] = await Promise.all([page.waitForEvent('filechooser'), press(page, buttonName)]);
  await chooser.setFiles({
    name: 'wedge-length.json',
    mimeType: 'application/json',
    buffer: Buffer.from(typeof content === 'string' ? content : JSON.stringify(content)),
  });
}

test('a backup imported into a fresh installation replaces all data, sessions included', async ({ page }) => {
  await setUp(page);
  await press(page, 'Start session');
  await press(page, '7 iron');
  await press(page, 'Full');
  await page.getByRole('textbox', { name: /^Carry/ }).fill('130');
  await press(page, 'Save shot');
  await expect(page.getByRole('listitem')).toHaveCount(1);
  await press(page, 'Home');
  await press(page, 'Settings');

  await chooseFile(page, 'Import data', backup);
  await expect(page.getByRole('dialog')).toContainText('replaces all current data');
  await press(page, 'Replace data');

  await expect(page.getByRole('status')).toHaveText('Daten importiert.');
  await expect(page.getByText('Letzter Export: 01.02.2026')).toBeVisible();
  await page.reload();
  await expect(page.getByRole('listitem')).toHaveText(['PW · Old']);
  await press(page, 'Sessions');
  await expect(page.getByRole('listitem')).toHaveCount(1);
  await press(page, 'Zurück');
  await press(page, 'Weitenmatrix');
  await expect(page.getByRole('cell').filter({ hasText: 'C 101' })).toContainText('T 108');
});

test('nothing is replaced until the import is confirmed, and the same file can be chosen again', async ({ page }) => {
  await setUp(page);
  await press(page, 'Settings');

  await chooseFile(page, 'Import data', backup);
  await press(page, 'Cancel');

  await expect(page.getByRole('heading', { name: 'Settings' })).toBeVisible();
  await expect(page.getByText('Last export: never')).toBeVisible();
  await chooseFile(page, 'Import data', backup);
  await press(page, 'Replace data');
  await expect(page.getByRole('status')).toBeVisible();
});

const rejections = [
  ['another distance unit', { ...backup, distanceUnit: 'yards' }, 'another distance unit'],
  ['a newer app version', { ...backup, schemaVersion: 2 }, 'newer version of the app'],
  ['invalid content', '{"schemaVersion":1', 'not a complete Wedge Length export'],
];

for (const [reason, content, message] of rejections) {
  test(`an import with ${reason} is rejected and the data stays unchanged`, async ({ page }) => {
    await setUp(page);
    await press(page, 'Settings');

    await chooseFile(page, 'Import data', content);
    await press(page, 'Replace data');

    await expect(page.getByRole('alert')).toContainText(message);
    await expect(page.getByRole('status')).toHaveCount(0);
    await page.reload();
    await expect(page.getByRole('listitem')).toHaveText(['7 iron']);
    await press(page, 'Settings');
    await expect(page.getByText('Last export: never')).toBeVisible();
  });
}

test('the import warning and a rejection are shown in German', async ({ page }) => {
  await setUp(page, ['Deutsch', 'Yards', 'Eisen 7', 'Einrichtung abschließen']);
  await press(page, 'Einstellungen');

  await chooseFile(page, 'Daten importieren', backup);
  await expect(page.getByRole('dialog')).toContainText('ersetzt alle jetzigen Daten');
  await press(page, 'Daten ersetzen');

  await expect(page.getByRole('alert')).toContainText('andere Einheit');
});
