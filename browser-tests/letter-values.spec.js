import { test, expect } from '@playwright/test';
import { BASE_LETTER_VALUES, buildLetterTable, LAYER_COLORS } from '../src/core/analysisCore.js';

for (const [width, lang] of [[320, 'he'], [1280, 'en']]) {
    test(`the interactive letter boundaries agree with all three reference tables at ${width}px`, async ({ page }, testInfo) => {
        await page.setViewportSize({ width, height: 850 });
        await page.goto('/?lang=' + lang);
        await page.locator('.app-textarea').fill('אור');
        await page.getByRole('button', { name: 'א=1', exact: true }).click();
        const toggle = page.locator('.app-value-table-action button');
        await expect(toggle).toHaveAttribute('aria-expanded', 'true');
        await expect(page.locator('.app-value-tables details')).toHaveCount(3);
        await expect(page.locator('.app-value-tables details[open]')).toHaveCount(0);
        const frame = page.frameLocator('.app-letter-diagram');
        const cells = frame.locator('button[data-cell]');
        await expect(cells).toHaveCount(22);
        const chart = frame.locator('.chart-viewport');
        await expect(chart.locator('svg')).toHaveCount(1);
        await expect(chart.locator('.boundary-id')).toHaveCount(24);
        await expect(chart.locator('[data-side]')).toHaveCount(3);
        await expect(chart.locator('[data-side="middle"] .boundary-id')).toHaveText('v0');
        await expect(frame.locator('.side-keys bdo')).toHaveText(['א=-1', 'א=0', 'א=1']);
        await expect(cells.first()).toHaveAttribute('aria-pressed', 'true');
        await expect(frame.locator('.side-keys span').first()).toContainText(lang === 'he' ? 'מימין' : 'on the right');
        const center = async node => { const box = await node.boundingBox(); return box.x + box.width / 2; };
        expect(await center(cells.first())).toBeGreaterThan(await center(cells.last()));
        const ends = chart.locator('[data-side] .endpoint');
        expect(await center(ends.first())).toBeGreaterThan(await center(ends.last()));
        if (width === 320) {
            await expect(frame.locator('.scroll-hint')).toBeVisible();
            expect(await chart.evaluate(el => el.scrollLeft + el.clientWidth >= el.scrollWidth - 2)).toBe(true);
            await cells.first().press('End');
            await expect(cells.last()).toBeFocused();
            expect(await chart.evaluate(el => el.scrollLeft)).toBe(0);
            await cells.last().press('Home');
            await expect(cells.first()).toBeFocused();
            await expect(frame.locator('.metric-range')).toHaveText(['-1 ← 0 ← 1', '-1 ← 0 ← 1', '-1 ← 0 ← 1']);
            expect(await chart.evaluate(el => el.scrollLeft + el.clientWidth >= el.scrollWidth - 2)).toBe(true);
            expect(await frame.locator('html').evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
            expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
        } else {
            await expect(frame.locator('.scroll-hint')).toHaveCount(0);
            expect(await chart.evaluate(el => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
        }
        const tables = page.locator('.app-value-tables details');
        await expect(tables.locator('summary bdo')).toHaveText(['א=1', 'א=0', 'א=-1']);
        for (let index = 0; index < 3; index++) {
            const details = tables.nth(index);
            await details.locator('summary').click();
            await expect(details.locator('tbody tr')).toHaveCount(22);
            const expected = buildLetterTable(['aleph-one', 'aleph-zero', 'aleph-minus-one'][index]);
            for (const [row, letter] of Object.keys(BASE_LETTER_VALUES).entries()) {
                const values = expected.get(letter);
                await expect(details.locator('tbody tr').nth(row).locator('td')).toHaveText([values.u, values.t, values.h].map(String));
            }
        }
        await expect(tables.locator('table:visible')).toHaveCount(3);
        for (const details of await tables.all()) await details.locator('summary').click();
        await cells.nth(19).click();
        await expect(frame.locator('.metric-range')).toHaveText(['18 ← 19 ← 20', '90 ← 100 ← 110', '90 ← 100 ← 200']);
        const rightValue = frame.locator('.metric-range').first().locator('bdi').first();
        expect(await center(rightValue)).toBeGreaterThan(await center(frame.locator('.metric-range').first().locator('bdi').last()));
        await cells.nth(19).press('ArrowLeft');
        await expect(cells.nth(20)).toBeFocused();
        await cells.nth(20).press('End');
        await expect(frame.locator('.metric-range')).toHaveText(['20 ← 21 ← 22', '110 ← 120 ← 130', '200 ← 300 ← 400']);
        await cells.nth(10).click();
        await expect(frame.locator('.reading strong')).toHaveText('כ / ך');
        await page.locator('.app-top-tools .app-text-size-control').click();
        await expect(frame.locator('html')).toHaveCSS('font-size', '16px');
        await expect(frame.locator('body')).toHaveCSS('font-size', '20px');
        await page.locator('.app-theme-toggle').click();
        const dark = await page.locator('.app-shell').getAttribute('data-theme') === 'dark';
        expect(await frame.locator('section').evaluate(el => getComputedStyle(el).getPropertyValue('--u'))).toBe(dark ? LAYER_COLORS.U.strokeDark : LAYER_COLORS.U.strokeLight);
        await page.locator('.app-language-switch').click();
        await expect(frame.locator('html')).toHaveAttribute('lang', lang === 'he' ? 'en' : 'he');
        await expect(cells.nth(10)).toHaveAttribute('aria-pressed', 'true');
        if (width === 320) {
            for (let i = 0; i < 2; i++) await page.locator('.app-top-tools .app-text-size-control').click();
            await expect(frame.locator('body')).toHaveCSS('font-size', '28px');
            await expect(chart.locator('.cells button').first()).toHaveCSS('height', '44px');
            expect(await chart.evaluate(el => {
                const selected = el.querySelector('[aria-pressed=true]').getBoundingClientRect();
                const visible = el.getBoundingClientRect();
                return selected.left >= visible.left && selected.right <= visible.right;
            })).toBe(true);
        }
        await page.screenshot({ path: testInfo.outputPath('letter-boundaries.png'), scale: 'css' });
        await toggle.press('Enter');
        await expect(page.locator('.app-textarea')).toHaveValue('אור');
        await expect(page.getByRole('button', { name: 'א=1', exact: true })).toHaveAttribute('aria-pressed', 'true');
    });
}

test('ruler labels reserve their space across languages at narrow wrapping widths', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/?lang=he');
    const frame = page.frameLocator('.app-letter-diagram');
    const keys = frame.locator('.keys');
    // Font metrics differ by platform. Sweep the wrap points instead of relying on one device.
    const heights = () => keys.evaluate(el => {
        const values = [];
        for (let width = 220; width <= 355; width += 3) {
            el.style.width = width + 'px';
            values.push(el.getBoundingClientRect().height);
        }
        el.style.removeProperty('width');
        return values;
    });
    const hebrew = await heights();
    expect(new Set(hebrew).size).toBeGreaterThan(1);
    await page.locator('.app-language-switch').click();
    await expect(frame.locator('html')).toHaveAttribute('lang', 'en');
    expect(await heights()).toEqual(hebrew);
});

test('font size scales reading text while the page, toolbar and editor keep their dimensions', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/?lang=en');
    const input = page.locator('.app-textarea');
    await input.fill('בראשית ברא');
    await page.getByRole('button', { name: 'Details', exact: true }).click();
    const selectors = ['.app-textarea', '.app-line-text', '.app-line-counts'];
    const sizes = () => page.evaluate(list => list.map(s => parseFloat(getComputedStyle(document.querySelector(s)).fontSize)), selectors);
    await expect(page.locator('.app-line-text').first()).toBeVisible();
    const initial = await sizes();
    const control = page.locator('.app-top-tools .app-text-size-control');
    const geometry = () => page.evaluate(() => ['.app-header','.app-view-tabs','.app-textarea','.app-theme-toggle svg','.app-value-table-action button'].map(s => {
        const el = document.querySelector(s), box = el.getBoundingClientRect();
        return [box.width, box.height, getComputedStyle(el).paddingInlineStart];
    }));
    const initialGeometry = await geometry();
    for (const scale of [1.25, 1.5, 1.75, 1]) {
        await control.click();
        const next = await sizes();
        next.forEach((size, index) => expect(size).toBeCloseTo(initial[index] * scale, 1));
        expect(await geometry()).toEqual(initialGeometry);
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
    }
    await control.click();
    await page.reload();
    await expect(page.locator('html')).toHaveCSS('font-size', '16px');
    await expect(input).toHaveCSS('font-size', '20px');
    await page.locator('.app-line-text').first().click();
    await expect(page.locator('.app-line-text')).toHaveCSS('caret-color', 'rgba(0, 0, 0, 0)');
    await expect(input).not.toHaveCSS('caret-color', 'rgba(0, 0, 0, 0)');
    await page.keyboard.press('ArrowRight');
    await expect(page.locator('.app-line-text')).not.toHaveCSS('caret-color', 'rgba(0, 0, 0, 0)');
    await input.press('End');
    await page.keyboard.insertText(' אור');
    await expect(input).toHaveValue('בראשית ברא אור');
});
