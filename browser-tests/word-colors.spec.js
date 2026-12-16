import { test, expect } from '@playwright/test';

for (const [width, theme] of [[390, 'light'], [1440, 'dark']]) {
    test(`word colors follow the distinct visible values of the selected word at ${width}px`, async ({ page }) => {
        await page.setViewportSize({ width, height: 920 });
        await page.emulateMedia({ colorScheme: theme });
        await page.goto('/?lang=he');
        await page.getByRole('button', { name: 'א=-1', exact: true }).click();
        await page.locator('.app-textarea').fill('יד אם כל ש אנכי ארם כסף קין נפש כשר את תא');
        const word = name => page.getByRole('button', { name: 'נעץ מילה ' + name, exact: true });
        const fills = name => word(name).locator('.layer-mark').evaluateAll(marks =>
            Object.fromEntries(marks.map(mark => [mark.dataset.layer, getComputedStyle(mark).fill])));
        await word('אם').click();
        const { U: first, T: second, H: repeated } = await fills('אם');
        expect(first).not.toBe('none');
        expect(second).not.toBe('none');
        expect(second).not.toBe(first);
        expect(repeated).toBe(second);
        expect(await fills('יד')).toEqual({ U: first, T: first, H: first });
        expect(await fills('כל')).toEqual({ U: second, T: second, H: second });
        expect(await fills('ש')).toEqual({ U: second, T: 'none', H: 'none' });
        await expect(word('יד')).toHaveAccessibleDescription(/10 .* = אם \(יחידות\)/);
        await word('כל').click();
        expect(await fills('כל')).toEqual({ U: first, T: first, H: first });
        expect(await fills('אם')).toEqual({ U: 'none', T: first, H: first });
        await word('את').click();
        const third = (await fills('את')).H;
        expect([first, second, 'none']).not.toContain(third);
        expect(await fills('תא')).toEqual({ U: first, T: second, H: third });
        expect(await fills('ארם')).toEqual({ U: 'none', T: second, H: second });
        await page.locator('.app-legend').getByRole('button', { name: 'עשרות', exact: true }).click();
        await page.locator('.workspace-virtual-groups').scrollIntoViewIfNeeded();
        await expect(word('תא').locator('.layer-mark')).toHaveCount(2);
        expect(await fills('תא')).toEqual({ U: first, H: second });
        expect(await fills('ארם')).toEqual({ U: 'none', H: 'none' });
    });

    test(`source marks and border reflect only matches on other cards at ${width}px`, async ({ page }) => {
        await page.setViewportSize({ width, height: 920 });
        await page.emulateMedia({ colorScheme: theme });
        await page.goto('/?lang=he');
        const button = name => page.getByRole('button', { name, exact: true });
        const word = name => button('נעץ מילה ' + name);
        const mark = (name, layer) => word(name).locator(`[data-layer="${layer}"]`);
        await button('א=-1').click();
        await page.locator('.app-textarea').fill('תמר שמש פרץ דברות חת');
        await page.locator('.workspace-virtual-groups').scrollIntoViewIfNeeded();
        await word('תמר').click();
        await expect(mark('תמר', 'H')).toHaveCSS('fill', 'none');
        for (const layer of ['U', 'T']) {
            const color = await mark('תמר', layer).evaluate(el => getComputedStyle(el).fill);
            expect(color).not.toBe('none');
            await expect(mark('שמש', layer)).toHaveCSS('fill', color);
            await expect(mark('פרץ', layer)).toHaveCSS('fill', color);
        }
        const second = await mark('תמר', 'T').evaluate(el => getComputedStyle(el).fill);
        await expect(mark('שמש', 'H')).toHaveCSS('fill', second);
        await expect(word('תמר')).toHaveCSS('border-top-color', 'rgb(0, 153, 51)');

        // Only the second value has a counterpart, in a different layer.
        await word('דברות').click();
        await expect(mark('דברות', 'U')).toHaveCSS('fill', 'none');
        await expect(mark('דברות', 'T')).toHaveCSS('fill', second);
        await expect(mark('דברות', 'H')).toHaveCSS('fill', 'none');
        await expect(mark('חת', 'H')).toHaveCSS('fill', second);

        await page.locator('.app-results-card .workspace-search-field').fill('תמר');
        await word('תמר').click();
        await expect(word('תמר')).toHaveAttribute('aria-pressed', 'true');
        await expect(word('תמר').locator('[fill="currentColor"]')).toHaveCount(0);
        await expect(word('תמר')).toHaveCSS('border-top-color', 'rgb(148, 163, 184)');
    });
}

test('frequency cards ignore matches outside the selected value list', async ({ page }) => {
    await page.goto('/?lang=he');
    const button = name => page.getByRole('button', { name, exact: true });
    await button('א=-1').click();
    await page.locator('.app-textarea').fill('יד אם כל ש');
    await button('שכיחות').click();
    await button('הצג מילים עם הערך 19').click();
    const selected = button('נעץ מילה אם');
    await selected.click();
    await expect(button('נעץ מילה יד')).toHaveCount(0);
    await expect(selected.locator('[data-layer="U"]')).toHaveCSS('fill', 'none');
    await expect(selected.locator('[data-layer="T"]')).toHaveAttribute('fill', 'currentColor');
    await expect(selected.locator('[data-layer="H"]')).toHaveAttribute('fill', 'currentColor');
});
