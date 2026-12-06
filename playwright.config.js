// End-to-end tests drive the built page in the Chrome that is already installed (no browser download).
// Nothing is fetched from the network: tests/e2e/site.js serves the built page, the sample data and d3 from disk.
const { defineConfig } = require('@playwright/test');

module.exports = defineConfig({
  testDir: 'tests/e2e',
  globalSetup: require.resolve('./tests/e2e/build.js'),
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['list']] : 'list',
  use: {
    channel: 'chrome',
    launchOptions: { args: ['--no-sandbox'] },
    viewport: { width: 1200, height: 900 },
    locale: 'zh-TW',
    trace: 'retain-on-failure',
  },
});
