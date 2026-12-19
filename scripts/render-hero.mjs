// Render scripts/hero.html to public/icons/social-preview.png (1600x900) with Chromium.
import { chromium } from '@playwright/test';
import { existsSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const exe = process.env.PLAYWRIGHT_CHROMIUM_PATH || (existsSync('/usr/bin/chromium-headless-shell') ? '/usr/bin/chromium-headless-shell' : undefined);
const browser = await chromium.launch(exe ? { executablePath: exe } : {});
try {
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
  await page.goto(pathToFileURL(join(root, 'scripts/hero.html')).href);
  await page.waitForTimeout(250);
  await page.screenshot({ path: join(root, 'public/icons/social-preview.png') });
  console.log('hero rendered: public/icons/social-preview.png');
} finally { await browser.close().catch(() => {}); }
