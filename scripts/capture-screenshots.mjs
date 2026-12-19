// Capture genuine screenshots from the production build via Playwright (requires dist/).
import { chromium } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
import http from 'node:http';
import { spawn } from 'node:child_process';
await mkdir('public/screenshots', { recursive: true });
const server = spawn('node', ['scripts/serve-dist.mjs'], { stdio: 'inherit' });
await new Promise(r => setTimeout(r, 1200));
const exe = process.env.PLAYWRIGHT_CHROMIUM_PATH || (await import('node:fs')).existsSync('/usr/bin/chromium-headless-shell') ? (process.env.PLAYWRIGHT_CHROMIUM_PATH || '/usr/bin/chromium-headless-shell') : undefined;
const browser = await chromium.launch(exe ? { executablePath: exe } : {});
const killServer = () => { try { server.kill('SIGTERM'); } catch {} };
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  await page.goto('http://127.0.0.1:4173/Scatter/');
  await page.screenshot({ path: 'public/screenshots/authoring.jpg', type: 'jpeg', quality: 82 });
  await page.getByRole('button', { name: /Shuffle/i }).first().click();
  await page.waitForTimeout(400);
  await page.screenshot({ path: 'public/screenshots/scrambled.jpg', type: 'jpeg', quality: 82 });
  const order = ['The', 'firefighter', 'was', 'helping', 'the', 'driver.'];
  for (const w of order) await page.locator('button.tile', { hasText: new RegExp(`^${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`) }).first().click();
  await page.getByRole('button', { name: 'Check', exact: true }).click();
  await page.waitForTimeout(300);
  await page.screenshot({ path: 'public/screenshots/correct.jpg', type: 'jpeg', quality: 82 });
  await page.getByRole('button', { name: 'Projector mode' }).first().click();
  await page.waitForTimeout(300);
  await page.screenshot({ path: 'public/screenshots/projector.jpg', type: 'jpeg', quality: 82 });
  await page.getByRole('button', { name: 'Exit projector' }).first().click();
  await page.locator('select').first().selectOption('zh-Hans');
  await page.waitForTimeout(300);
  await page.screenshot({ path: 'public/screenshots/zh-hans.jpg', type: 'jpeg', quality: 82 });
  const mob = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await mob.goto('http://127.0.0.1:4173/Scatter/');
  await mob.screenshot({ path: 'public/screenshots/mobile.jpg', type: 'jpeg', quality: 82 });
  console.log('Screenshots written to public/screenshots/');
} finally { await browser.close().catch(() => {}); killServer(); setTimeout(() => process.exit(0), 300); }
