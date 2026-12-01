import { test, expect } from '@playwright/test';

// Move a real side control into the transparent horizontal band of the sticky
// navigation. Use screen coordinates: locator.click() can scroll an obstructed
// control away from the bar and hide the failure a user experiences.
async function alignWithNavigation(target) {
    await target.evaluate((element) => {
        const nav = document.querySelector('.app-view-nav');
        const rect = element.getBoundingClientRect();
        const middle = parseFloat(getComputedStyle(nav).top) + nav.getBoundingClientRect().height / 2;
        scrollTo({ top: scrollY + rect.top + rect.height / 2 - middle, behavior: 'instant' });
    });
}
async function clickAtCenter(page, target) {
    const box = await target.boundingBox();
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
}

for (const language of ['he', 'en']) {
    test(`mobile tabs stay centered before and after scrolling in ${language}`, async ({ page }, testInfo) => {
        await page.emulateMedia({ colorScheme: language === 'he' ? 'dark' : 'light' });
        await page.goto('/?lang=' + language);
        const dock = page.locator('.app-view-tabs');
        const top = dock.locator('.app-nav-top');
        for (const width of [375, 320, 390, 430, 844]) {
            await page.setViewportSize({ width, height: width === 844 ? 390 : 780 });
            await expect(page.locator('.app-view-nav')).toHaveCSS('position', 'fixed');
            await expect(top).toBeDisabled();
            const box = await dock.boundingBox();
            const viewport = await page.evaluate(() => document.documentElement.clientWidth);
            expect(Math.abs(box.x - (viewport - box.x - box.width))).toBeLessThanOrEqual(1);
            if (width === 375) {
                const editor = await page.locator('.app-card').boundingBox();
                expect(Math.abs(editor.x - box.x)).toBeLessThanOrEqual(1);
                await page.screenshot({ path: testInfo.outputPath('phone-workspace.png') });
            }
            await page.locator('.app-textarea').fill('בראשית ברא אלהים\n'.repeat(30));
            await expect(page.locator('.app-stats-toggle')).toBeVisible();
            await page.evaluate(() => window.scrollTo(0, 600));
            await expect(top).toBeVisible();
            expect(await dock.boundingBox()).toEqual(box);
            const arrow = await top.boundingBox();
            expect(arrow.y).toBeGreaterThanOrEqual(box.y);
            expect(arrow.y + arrow.height).toBeLessThanOrEqual(box.y + box.height);
            const lastTab = await dock.locator('.app-view-tab').last().boundingBox();
            expect(arrow.x + arrow.width).toBeLessThanOrEqual(lastTab.x + 1);
            await top.tap();
            await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
            await expect(page.locator('.app-title')).toBeFocused();
            await page.locator('.app-textarea').fill('');
        }
    });
}

for (const action of ['tap', 'keyboard']) {
    test(`the # button opens and closes the values legend by ${action}`, async ({ page }) => {
        await page.goto('/?lang=he');
        const editor = page.locator('.app-textarea');
        await editor.fill('בראשית');
        const toggle = page.locator('.app-value-table-action button');
        const activate = () => action === 'tap' ? toggle.tap() : toggle.press('Enter');
        for (const open of [true, false, true, false]) {
            await activate();
            await expect(toggle).toHaveAttribute('aria-expanded', String(open));
            await expect(page.locator('.app-value-tables')).toHaveCount(open ? 1 : 0);
        }
        await expect(editor).toHaveValue('בראשית');
    });
}

test.describe('values legend with a mouse', () => {
    test.use({ isMobile: false, hasTouch: false, viewport: { width: 1280, height: 900 } });

    test('hover previews, first click pins, and second click dismisses until re-entry', async ({ page }) => {
        await page.goto('/?lang=en');
        const toggle = page.locator('.app-value-table-action button');
        const title = page.locator('.app-title');
        await toggle.hover();
        await expect(toggle).toHaveAttribute('aria-expanded', 'true');
        const editor = page.locator('.app-textarea');
        await expect(editor).toBeVisible();
        const frame = page.frameLocator('.app-letter-diagram');
        const letter = frame.locator('[data-cell="19"]');
        await title.hover();
        await page.waitForTimeout(600);
        await letter.hover();
        await expect(letter).toHaveAttribute('aria-pressed','true');
        await page.waitForTimeout(1550);
        await expect(frame.locator('.reading strong')).toHaveText('ר');
        await title.hover();
        await expect(toggle).toHaveAttribute('aria-expanded', 'false');
        await toggle.click();
        await title.hover();
        await expect(toggle).toHaveAttribute('aria-expanded', 'true');
        await editor.fill('אור');
        await editor.click();
        await expect(page.locator('.app-letter-diagram')).toBeVisible();
        await toggle.click();
        await expect(toggle).toHaveAttribute('aria-expanded', 'false');
        await toggle.hover({ position: { x: 14, y: 22 } });
        await expect(toggle).toHaveAttribute('aria-expanded', 'false');
        await title.hover();
        await toggle.hover();
        await expect(toggle).toHaveAttribute('aria-expanded', 'true');
    });
});

test('the pinned reference survives reloading and shares the workspace navigation without the CDN', async ({ page }) => {
    await page.route('https://cdn.tailwindcss.com**', route => route.abort());
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.setViewportSize({ width: 375, height: 480 });
    await page.goto('/?lang=en');
    await page.locator('.app-value-table-action button').press('Enter');
    await expect(page.locator('.app-value-tables')).toBeVisible();
    await page.reload();
    await expect(page.locator('.app-value-tables')).toBeVisible();
    await expect(page.locator('.app-textarea')).toBeVisible();
    await page.evaluate(() => window.scrollTo(0, 600));
    const button = page.locator('.app-nav-top');
    await expect(button).toBeInViewport();
    await button.press('Enter');
    await expect(page.locator('.app-title')).toBeFocused();
    expect(await page.evaluate(() => scrollY)).toBe(0);
    await page.keyboard.press('Tab');
    await expect(page.locator('.app-language-switch')).toBeFocused();
});

const desktopCases = ['light', 'dark'].flatMap(theme => [1280, 1440, 1920].map(width => ({ theme, width })));
desktopCases.push({ theme: 'dark', width: 1280, blockCdn: true });
for (const { theme, width, blockCdn } of desktopCases) {
    test(`sticky navigation leaves side controls clickable: ${theme} ${width}${blockCdn ? ' without the CDN' : ''}`, async ({ page }, testInfo) => {
        if (blockCdn) await page.route('https://cdn.tailwindcss.com**', route => route.abort());
        await page.setViewportSize({ width, height: 900 });
        await page.addInitScript((theme) => {
            localStorage.setItem('alephThemeMode', theme);
            localStorage.setItem('alephEfes:session', JSON.stringify({ version: 2, text: Array(12).fill('אב ה אב\nגד גד ה\nמם ם').join('\n'), mode: 'aleph-one', preferences: { view: 'lines' } }));
        }, theme);
        await page.goto('/');
        await expect(page.locator('.app-analysis-results')).toHaveAttribute('aria-busy', 'false');
        await expect(page.locator('.app-view-nav')).toHaveCSS('position', 'sticky');
        await page.getByRole('button', { name: 'פתח הכל', exact: true }).click();
        const choice = page.getByRole('button', { name: 'מ-0', exact: true });
        await alignWithNavigation(choice);
        const nav = await page.locator('.app-view-nav').boundingBox();
        const pill = await page.locator('.app-view-tabs').boundingBox();
        const target = await choice.boundingBox();
        const x = target.x + target.width / 2, y = target.y + target.height / 2;
        expect(y).toBeGreaterThanOrEqual(nav.y);
        expect(y).toBeLessThanOrEqual(nav.y + nav.height);
        expect(x).toBeGreaterThan(pill.x + pill.width);
        await page.screenshot({ path: testInfo.outputPath('sticky-side-controls.png') });
        await clickAtCenter(page, choice);
        await expect(choice).toHaveAttribute('aria-pressed', 'true', { timeout: 2_000 });

        const collapse = page.getByRole('button', { name: 'קפל הכל', exact: true });
        await alignWithNavigation(collapse);
        await clickAtCenter(page, collapse);
        await expect(page.locator('.app-line-card tbody')).toHaveCount(0, { timeout: 2_000 });
        const expand = page.getByRole('button', { name: 'פתח הכל', exact: true });
        await alignWithNavigation(expand);
        await clickAtCenter(page, expand);
        await expect(page.locator('.app-line-card tbody')).toHaveCount(36);

        // The opaque navigation itself must still receive pointer and keyboard input.
        await page.getByRole('button', { name: 'קבוצות', exact: true }).click();
        await expect(page.getByRole('button', { name: 'קבוצות', exact: true })).toHaveAttribute('aria-pressed', 'true');
        await page.getByRole('button', { name: 'פירוט', exact: true }).focus();
        await page.keyboard.press('Enter');
        await expect(page.getByRole('button', { name: 'פירוט', exact: true })).toHaveAttribute('aria-pressed', 'true');
    });
}
