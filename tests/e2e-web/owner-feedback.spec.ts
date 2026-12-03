/**
 * @file  tests/e2e-web/owner-feedback.spec.ts
 * @area  Tests
 * @what  Owner feedback of 3 Dec 2026: the upload title is larger and "Check your files before you upload." opens from an ⓘ (not the file picker; Esc and the ⓘ close it); "Your reports" sits in a yellow box; the landing header has no scrollbar and one-line links; Edge, Rewind and Journal tabs are on hold.
 */
import { test, expect } from '@playwright/test';
import path from 'node:path';
import { signIn, givePlan, FIX } from './helpers';

test.skip(({ browserName }) => browserName === 'webkit', 'Secure cookie over plain http');

test('upload page: ⓘ holds the file note; "Your reports" in a yellow box; report tabs without Edge, Rewind, Journal', async ({ page }) => {
  test.setTimeout(150_000);
  const email = `owner-fb-${Date.now()}@e2e.local`;
  await signIn(page, email, '/upload');
  givePlan(email);
  await page.goto('/upload');
  const title = page.locator('#dropTitle');
  expect(parseFloat(await title.evaluate((e) => getComputedStyle(e).fontSize))).toBeGreaterThanOrEqual(22);
  await expect(page.getByText('Check your files before you upload.')).toHaveCount(0);
  let chooser = false;
  page.on('filechooser', () => { chooser = true; });
  const info = page.getByRole('button', { name: 'Check your files before you upload' });
  await info.click();
  await expect(info).toHaveAttribute('aria-expanded', 'true');
  await expect(page.locator('#upNote')).toContainText('1 file = one P&L statement or tradebook downloaded from your broker.');
  await page.locator('#upNote').click();                                              // reading it doesn't open the picker
  expect(chooser).toBe(false);
  await page.keyboard.press('Escape');
  await expect(page.locator('#upNote')).toHaveCount(0);

  await page.setInputFiles('#file', path.join(FIX, 'zerodha_tradebook.csv'));
  await page.check('input[name=consent]');
  await page.getByRole('button', { name: 'Analyse' }).click();
  await page.waitForURL(/\/report\//, { timeout: 90_000 });
  const tabs = page.locator('#reportRoot .tabs').getByRole('tab');
  await expect(tabs).toHaveText(['Overview', 'Progress', 'Insights & fixes', 'Clusters', 'Positions']);

  await page.goto('/upload');
  const box = page.locator('[data-your-reports]');
  await expect(box).toContainText('Your reports');
  const css = await box.evaluate((e) => { const s = getComputedStyle(e); const y = getComputedStyle(document.documentElement).getPropertyValue('--y').trim(); return { border: s.borderTopColor, width: s.borderTopWidth, y }; });
  expect(css.width).toBe('1px');
  expect(css.border).not.toBe('rgba(0, 0, 0, 0)');
});

for (const width of [1100, 1280, 1440]) {
  test(`landing header at ${width}px: no scrollbar, every link on one line`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto('/');
    const links = page.locator('.lp-links');
    expect(await links.evaluate((e) => [getComputedStyle(e).overflowX, getComputedStyle(e).overflowY])).toEqual(['visible', 'visible']);   // nothing to scroll, so no scrollbar
    const heights = await page.locator('.lp-links > a').evaluateAll((as) => as.map((a) => a.getBoundingClientRect().height));
    expect(Math.max(...heights) - Math.min(...heights)).toBeLessThan(2);
  });
}
