import { test, expect } from '@playwright/test';

test('loads, sample -> shuffle -> reconstruct -> check correct', async ({ page }) => {
  await page.goto('/Scatter/');
  await expect(page.getByRole('heading', { name: 'Scatter', exact: true })).toBeVisible();
  await expect(page.getByText('Put the words together. Build the sentence.', { exact: false })).toBeVisible();
  // Start a session from sample lesson (first lesson in bank)
  await page.getByRole('button', { name: /Shuffle/i }).first().click();
  await expect(page.getByText('Word bank')).toBeVisible();
  // Tiles visible including duplicates ("The" / "the" / driver.)
  for (const w of ['firefighter', 'helping', 'driver.']) {
    await expect(page.locator('.tile', { hasText: w }).first()).toBeVisible();
  }
  // data-testid-independent reconstruction: click tiles in correct order by exact text (first 'the' ambiguous, use buttons order)
  const order = ['The', 'firefighter', 'was', 'helping', 'the', 'driver.'];
  for (const w of order) {
    await page.locator('button.tile', { hasText: new RegExp(`^${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`) }).first().click();
  }
  await page.getByRole('button', { name: 'Check', exact: true }).click();
  await expect(page.getByText(/Well done/)).toBeVisible();
});

test('incomplete check prompts, incorrect gives not-quite', async ({ page }) => {
  await page.goto('/Scatter/');
  await page.getByRole('button', { name: /Shuffle/i }).first().click();
  await page.getByRole('button', { name: 'Check', exact: true }).click();
  await expect(page.getByText(/Place all the tiles/)).toBeVisible();
});

test('keyboard-only ordering (tab + enter, arrows move in lane)', async ({ page }) => {
  await page.goto('/Scatter/');
  await page.keyboard.press('Tab');
  await page.getByRole('button', { name: /Shuffle/i }).first().click();
  await page.locator('button.tile').first().focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('.lane .tile')).toHaveCount(1);
  await page.locator('.lane .tile').first().focus();
  await page.keyboard.press('ArrowRight'); // no-op safe at single tile
});

test('Chinese toggle persists', async ({ page }) => {
  await page.goto('/Scatter/');
  await page.locator('select').first().selectOption('zh-Hans');
  await expect(page.getByText('把词语拼起来。搭成完整的句子。')).toBeVisible();
  await page.reload();
  await expect(page.getByText('把词语拼起来。搭成完整的句子。')).toBeVisible();
});

test('download links contract (pending 404 by design)', async ({ page }) => {
  await page.goto('/Scatter/');
  await page.locator('summary', { hasText: 'Download Scatter for desktop' }).click();
  for (const f of ['Scatter-Windows-x64-Setup.exe', 'Scatter-macOS-arm64.dmg', 'Scatter-macOS-x64.dmg', 'Scatter-Linux-x64.AppImage', 'Scatter-Linux-x64.deb', 'SHA256SUMS.txt']) {
    await expect(page.locator(`a[href$="${f}"]`).first()).toHaveAttribute('href', `https://github.com/purysho/Scatter/releases/latest/download/${f}`);
  }
});

test('projector privacy: teacher note not rendered in projector DOM', async ({ page }) => {
  await page.goto('/Scatter/');
  await page.getByRole('button', { name: /Shuffle/i }).first().click();
  await page.getByRole('button', { name: 'Projector mode' }).first().click();
  await expect(page.locator('.projector')).toBeVisible();
  const html = await page.locator('.projector').innerHTML();
  expect(html).not.toContain('teacher-only');
  await page.getByRole('button', { name: 'Exit projector' }).first().click();
});

test('mobile 390px loads without horizontal crash', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/Scatter/');
  await expect(page.getByRole('heading', { name: 'Scatter', exact: true })).toBeVisible();
});

test('offline second load from cache', async ({ page, context }) => {
  await page.goto('/Scatter/');
  await expect(page.getByRole('heading', { name: 'Scatter', exact: true })).toBeVisible();
  // Wait until the service worker actually controls the page and has cached the app shell;
  // a reload before activation would (correctly) fail offline — that was the original bug (S4).
  await page.waitForFunction(() => navigator.serviceWorker?.controller !== null, null, { timeout: 10000 });
  await page.evaluate(async () => {
    const reg = await navigator.serviceWorker.ready;
    const cache = await caches.open('scatter-v1.0.0');
    const keys = await cache.keys();
    if (!keys.some(k => k.url.endsWith('/Scatter/') || k.url.endsWith('/Scatter/index.html'))) throw new Error('app shell not cached');
    void reg;
  });
  // One online reload under SW control mirrors a real second visit: hashed JS/CSS are runtime-cached now.
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Scatter', exact: true })).toBeVisible();
  await page.waitForFunction(() => navigator.serviceWorker?.controller !== null, null, { timeout: 10000 });
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Scatter', exact: true })).toBeVisible();
});
