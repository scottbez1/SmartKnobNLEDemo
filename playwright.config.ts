import { defineConfig, devices } from '@playwright/test';

// Node's `process` without pulling in @types/node.
declare const process: { env: Record<string, string | undefined> };

/**
 * PW_CHANNEL=chrome runs the tests in the installed Google Chrome (as in CI,
 * where the runner image ships it). Otherwise Playwright's bundled browser.
 */
const channel = process.env.PW_CHANNEL || undefined;
const ci = !!process.env.CI;

export default defineConfig({
  testDir: 'tests/e2e',
  retries: ci ? 1 : 0,
  reporter: ci ? [['line'], ['html', { open: 'never' }]] : 'line',
  use: { baseURL: 'http://localhost:4174/', trace: 'off', channel },
  webServer: {
    // Listen on all IPv4 addresses: tests also open http://0.0.0.0 (an insecure origin).
    command: 'npx vite build && npx vite preview --host 0.0.0.0 --port 4174 --strictPort',
    url: 'http://localhost:4174/',
    reuseExistingServer: !ci,
    timeout: 120_000,
  },
  projects: [
    { name: 'desktop', use: { viewport: { width: 1280, height: 800 } } },
    { name: 'phone', use: { ...devices['Pixel 7'] } },
  ],
});
