import { expect, test } from '@playwright/test';

for (const [lang, width] of [['he', 320], ['en', 1280]]) {
    test('shifted origins, slider and fixed modes stay synchronized in ' + lang, async ({ page }) => {
        await page.setViewportSize({width, height: 860});
        await page.goto('/?lang=' + lang);
        await page.locator('.app-textarea').fill('א ת');
        const fixed = page.locator('.app-mode-toggle button');
        await expect(fixed).toHaveText(['א=2', 'א=1', 'א=0', 'א=-1', 'א=-2']);
        await fixed.last().click();
        await expect(page.locator('.mapping-expand')).toHaveText('±22');
        const widthBefore = (await page.locator('.mapping-expand').boundingBox()).width;
        await page.locator('.mapping-expand').click();
        const slider = page.locator('#alphabet-origin');
        await expect(slider).toHaveValue('-2');
        await slider.press('Home');
        await expect(page.locator('h1')).toHaveText('א=-22');
        await expect(slider).toHaveValue('-22');
        const margins = await page.locator('.mapping-expand bdo').evaluate(label => {
            const text = label.getBoundingClientRect();
            const button = label.parentElement.getBoundingClientRect();
            return [text.left - button.left, button.right - text.right];
        });
        expect(Math.min(...margins)).toBeGreaterThanOrEqual(5);
        expect(margins[0]).toBeCloseTo(margins[1], 0);
        expect((await page.locator('.mapping-expand').boundingBox()).width).toBe(widthBefore);
        await expect(page.locator('.mapping-slider button').first()).toBeDisabled();
        await expect(page.locator('.app-mode-toggle [aria-pressed=true]')).toHaveCount(0);
        await slider.press('ArrowRight');
        await expect(page.locator('h1')).toHaveText('א=-21');
        await slider.press('End');
        await expect(slider).toBeFocused();
        await expect(page.locator('h1')).toHaveText('א=22');
        await expect(slider).toHaveValue('22');
        await expect(page.locator('.mapping-slider button').last()).toBeDisabled();
        const frame = page.frameLocator('.app-letter-diagram');
        await frame.locator('button[data-cell]').first().press('End');
        await expect(frame.locator('.metric-range [data-active]')).toHaveText(['43', '340', '2500']);
        await expect(page.locator('.app-analysis-results')).toHaveAttribute('aria-busy', 'false');
        await page.reload();
        await expect(page.locator('.mapping-expand')).toHaveText('א=22');
        await expect(page.locator('.app-textarea')).toHaveValue('א ת');
        await page.locator('.mapping-expand').click();
        await page.locator('.mapping-slider button').first().click();
        await expect(slider).toHaveValue('21');
        await fixed.first().click();
        await expect(slider).toHaveValue('2');
        await expect(fixed.first()).toHaveAttribute('aria-pressed', 'true');
        await expect(page.locator('h1')).toHaveText('א=2');
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
    });
}

test('negative frequencies and the shared track label stay readable at the lower limit', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 760 });
    await page.addInitScript(() => localStorage.setItem('alephEfes:session', JSON.stringify({
        version: 2, text: 'א', mode: 'aleph-minus-22',
        preferences: { view: 'hot-words', textSize: 'xxl', isValueTableOpen: true },
    })));
    await page.goto('/?lang=he');
    const value = page.locator('.app-frequency-table-row').first().locator('bdi');
    await expect(value).toHaveText('-22');
    await expect(value).toHaveCSS('direction', 'ltr');
    const frame = page.frameLocator('.app-letter-diagram');
    await frame.locator('button[data-cell]').first().press('End');
    const label = frame.locator('.track-id');
    await expect(label).toHaveText('U/T/H');
    expect(await label.evaluate(el => el.getBBox().x)).toBeGreaterThanOrEqual(0);
});

test('large text on mobile keeps a four-digit word value on one line', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.addInitScript(() => localStorage.setItem('alephEfes:session', JSON.stringify({
        version: 2, text: 'בראשית ברא', mode: 'aleph-22',
        preferences: { view: 'lines', textSize: 'xxl' },
    })));
    await page.goto('/?lang=he');
    const line = page.locator('.app-line-disclosure').first();
    await expect(line).toBeVisible();
    if (await line.getAttribute('aria-expanded') === 'false') await line.click();
    const value = page.locator('.detail-metric .detail-number').filter({ hasText: /^9400$/ });
    await expect(value).toBeVisible();
    expect(await value.evaluate(el => {
        const range = document.createRange();
        range.selectNodeContents(el);
        return range.getClientRects().length;
    })).toBe(1);
});
