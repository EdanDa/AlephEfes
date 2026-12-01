import { test, expect } from '@playwright/test';
import { BASE_LETTER_VALUES, buildLetterTable, LAYER_COLORS } from '../src/core/analysisCore.js';

for (const [width, lang] of [[320, 'he'], [1280, 'en']]) {
    test(`the interactive letter boundaries agree with both reference tables at ${width}px`, async ({ page }, testInfo) => {
        await page.setViewportSize({ width, height: 850 });
        await page.goto('/?lang=' + lang);
        await page.locator('.app-textarea').fill('אור');
        await page.locator('.app-mode-toggle button').nth(1).click();
        const toggle = page.locator('.app-value-table-action button');
        await toggle.press('Enter');
        const frame = page.frameLocator('.app-letter-diagram');
        const cells = frame.locator('button[data-cell]');
        await expect(cells).toHaveCount(22);
        const tables = page.locator('.app-value-tables details');
        for (let index = 0; index < 2; index++) {
            const details = tables.nth(index);
            await details.locator('summary').click();
            await expect(details.locator('tbody tr')).toHaveCount(22);
            const expected = buildLetterTable(index === 0 ? 'aleph-zero' : 'aleph-one');
            for (const [row, letter] of Object.keys(BASE_LETTER_VALUES).entries()) {
                const values = expected.get(letter);
                await expect(details.locator('tbody tr').nth(row).locator('td')).toHaveText([values.u, values.t, values.h].map(String));
            }
        }
        await expect(tables.locator('table:visible')).toHaveCount(2);
        for (const details of await tables.all()) await details.locator('summary').click();
        await cells.nth(19).click();
        await expect(frame.locator('.reading bdi[dir=ltr]')).toHaveText(['19 → 20', '100 → 110', '100 → 200']);
        await cells.nth(19).press('ArrowRight');
        await expect(cells.nth(20)).toBeFocused();
        await cells.nth(20).press('End');
        await expect(frame.locator('.reading bdi[dir=ltr]')).toHaveText(['21 → 22', '120 → 130', '300 → 400']);
        await cells.nth(10).click();
        await expect(frame.locator('.reading strong')).toHaveText('כ / ך');
        await page.locator('.app-top-tools .app-text-size-control').click();
        await expect(frame.locator('html')).toHaveCSS('font-size', '18px');
        await page.locator('.app-theme-toggle').click();
        const dark = await page.locator('.app-shell').getAttribute('data-theme') === 'dark';
        expect(await frame.locator('section').evaluate(el => getComputedStyle(el).getPropertyValue('--u'))).toBe(dark ? LAYER_COLORS.U.strokeDark : LAYER_COLORS.U.strokeLight);
        await page.locator('.app-language-switch').click();
        await expect(frame.locator('html')).toHaveAttribute('lang', lang === 'he' ? 'en' : 'he');
        await expect(cells.nth(10)).toHaveAttribute('aria-pressed', 'true');
        await page.screenshot({ path: testInfo.outputPath('letter-boundaries.png'), scale: 'css' });
        await toggle.press('Enter');
        await expect(page.locator('.app-textarea')).toHaveValue('אור');
        await expect(page.locator('.app-mode-toggle button').nth(1)).toHaveAttribute('aria-pressed', 'true');
    });
}

test('font size scales the whole workspace proportionally and persists without exposing a reading caret', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/?lang=en');
    const input = page.locator('.app-textarea');
    await input.fill('בראשית ברא');
    await page.getByRole('button', { name: 'Details', exact: true }).click();
    const selectors = ['.app-title', '.app-textarea', '.app-view-tab-label', '.app-line-text', '.app-line-counts'];
    const sizes = () => page.evaluate(list => list.map(s => parseFloat(getComputedStyle(document.querySelector(s)).fontSize)), selectors);
    await expect(page.locator('.app-line-text').first()).toBeVisible();
    const initial = await sizes();
    const control = page.locator('.app-top-tools .app-text-size-control');
    for (const scale of [1.125, 1.25, 1.5, 1.75, 1]) {
        await control.click();
        const next = await sizes();
        next.forEach((size, index) => expect(size).toBeCloseTo(initial[index] * scale, 1));
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
    }
    await control.click();
    await page.reload();
    await expect(page.locator('html')).toHaveCSS('font-size', '18px');
    await page.locator('.app-line-text').first().click();
    await expect(page.locator('.app-line-text')).toHaveCSS('caret-color', 'rgba(0, 0, 0, 0)');
    await expect(input).not.toHaveCSS('caret-color', 'rgba(0, 0, 0, 0)');
    await page.keyboard.press('ArrowRight');
    await expect(page.locator('.app-line-text')).not.toHaveCSS('caret-color', 'rgba(0, 0, 0, 0)');
    await input.press('End');
    await page.keyboard.insertText(' אור');
    await expect(input).toHaveValue('בראשית ברא אור');
});
