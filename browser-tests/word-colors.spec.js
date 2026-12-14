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
}
