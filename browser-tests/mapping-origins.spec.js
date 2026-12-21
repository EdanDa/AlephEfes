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
        await page.locator('.mapping-expand').click();
        const slider = page.locator('#alphabet-origin');
        await expect(slider).toHaveValue('-2');
        await slider.press('Home');
        await expect(page.locator('h1')).toHaveText('א=-22');
        await expect(slider).toHaveValue('-22');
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
