import { defineConfig } from '@playwright/test';

/**
 * E2E runs against the real dev server and the locally installed Chrome
 * (`channel: 'chrome'`), so no browser download is needed and the GPU/WebGL
 * stack is the same one a player would use. Headless SwiftShader would make the
 * frame-time numbers meaningless.
 */
export default defineConfig({
  testDir: './tests/e2e',
  timeout: 180_000,
  expect: { timeout: 25_000 },
  fullyParallel: false,
  workers: 1,
  reporter: [['list']],
  use: {
    baseURL: 'http://127.0.0.1:5173',
    channel: 'chrome',
    headless: false,
    viewport: { width: 1280, height: 800 },
    launchOptions: { args: ['--mute-audio', '--deny-permission-prompts'] },
  },
  webServer: {
    command: 'npm run dev',
    url: 'http://127.0.0.1:5173',
    reuseExistingServer: true,
    timeout: 120_000,
  },
});
