import { defineConfig, devices } from '@playwright/test';

const url = 'http://127.0.0.1:8123/wedge-length/';

export default defineConfig({
  testDir: 'tests/e2e',
  forbidOnly: !!process.env.CI,
  use: { ...devices['Pixel 7'], baseURL: url, trace: 'retain-on-failure' },
  webServer: {
    command: 'npm start',
    env: { PORT: '8123' },
    url,
    reuseExistingServer: !process.env.CI,
  },
});
