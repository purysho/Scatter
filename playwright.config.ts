import { defineConfig } from '@playwright/test';
export default defineConfig({
  testDir: 'tests',
  testMatch: 'e2e.spec.ts',
  timeout: 30000,
  use: {
    baseURL: 'http://127.0.0.1:4173', viewport: { width: 1280, height: 900 },
    // Prefer a system Chromium when present (sandbox/CI images); CI installs its own below otherwise.
    ...(process.env.PLAYWRIGHT_CHROMIUM_PATH ? { launchOptions: { executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH } } : {})
  },
  webServer: {
    command: 'node scripts/serve-dist.mjs',
    url: 'http://127.0.0.1:4173/Scatter/',
    reuseExistingServer: false,
    timeout: 20000
  }
});
