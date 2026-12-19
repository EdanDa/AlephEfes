import { expect, test } from '@playwright/test';
import { readFile } from 'node:fs/promises';

test('Bet zero works in the worker, on the ruler and after a reload', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 820 });
    await page.goto('/?lang=he');
    const toggle = page.locator('.app-mode-toggle button');
    const input = page.locator('.app-textarea');
    await input.fill('אבא ב אב ת');
    await expect(toggle).toHaveText(['א=2', 'א=1', 'א=0', 'א=-1', 'א=-2']);
    await toggle.nth(3).click();
    await expect(page.locator('h1')).toHaveText('א=-1');
    const frame = page.frameLocator('.app-letter-diagram');
    await expect(frame.locator('.metric-range')).toHaveText(['-1 ← 0 ← 1', '-1 ← 0 ← 1', '-1 ← 0 ← 1']);
    await frame.locator('button[data-cell]').first().press('End');
    await expect(frame.locator('.metric-range')).toHaveText(['20 ← 21 ← 22', '110 ← 120 ← 130', '200 ← 300 ← 400']);
    await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('alephEfes:session'))?.mode)).toBe('aleph-minus-one');
    await page.reload();
    await expect(toggle.nth(3)).toHaveAttribute('aria-pressed', 'true');
    await expect(input).toHaveValue('אבא ב אב ת');
    const toolbar = await page.locator('.app-input-toolbar button:visible').evaluateAll(items => items.map(el => el.getBoundingClientRect().toJSON()));
    for (const [i, a] of toolbar.entries()) for (const b of toolbar.slice(i + 1)) {
        expect(a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top).toBe(true);
    }
    await page.getByRole('button', {name: 'פירוט', exact: true}).click();
    const row = page.locator('.app-line-disclosure').first();
    if (await row.getAttribute('aria-expanded') !== 'true') await row.click();
    await expect(page.locator('tbody .detail-number').first()).toHaveText('-2');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
});

test('Tanakh offers one full download containing all three mappings', async ({ page }) => {
    await page.goto('/?lang=he');
    await page.getByRole('button', {name: 'פתח תנ״ך'}).click();
    const menu = page.locator('.tanakh-downloads');
    await menu.locator('summary').click();
    const link = menu.getByRole('link');
    await expect(link).toHaveCount(1);
    await expect(link).toContainText('שלושת מיפויי הייחוס');
    const pending = page.waitForEvent('download');
    await link.click();
    const file = await pending;
    const download = JSON.parse(await readFile(await file.path(), 'utf8'));
    expect(Object.keys(download.analysisByMode)).toEqual(['aleph-zero', 'aleph-one', 'aleph-minus-one']);
    expect(download.analysisByMode['aleph-minus-one'].letterValues['ת']).toEqual({u: 20, t: 110, h: 200});
    expect(download.analysisShared.totalWordCount).toBe(305437);
});
