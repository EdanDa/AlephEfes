import { expect, test } from '@playwright/test';

async function openLine(page, text, mode, lang = 'he') {
    await page.addInitScript(({ text, mode }) => {
        if (localStorage.getItem('alephEfes:session')) return;
        localStorage.setItem('alephThemeMode', 'dark');
        localStorage.setItem('alephEfes:session', JSON.stringify({
            version: 2, text, mode, preferences: { view: 'lines', wordNumberingStart: 0 },
        }));
    }, { text, mode });
    await page.goto('/?lang=' + lang);
    const disclosure = page.locator('.app-line-disclosure').first();
    if (await disclosure.getAttribute('aria-expanded') !== 'true') await disclosure.click();
    return page.getByRole('checkbox', { name: lang === 'he' ? 'פירוק לפי אותיות' : 'Letter breakdown' });
}

test('letter sums are optional, signed, and shared across Details views and reloads', async ({ page }, info) => {
    await page.setViewportSize({ width: 1280, height: 850 });
    const toggle = await openLine(page, 'וירא כנען יצחק כרבים', 'aleph-minus-18');
    const sums = page.locator('.app-letter-sum');
    await expect(toggle).not.toBeChecked();
    await expect(sums).toHaveCount(0);
    await toggle.check();
    await expect(sums).toHaveCount(4);
    await expect(sums.first()).toHaveText('(-13)+(-9)+1+(-18)');
    await expect(sums.first()).toHaveCSS('direction', 'ltr');
    await expect(page.locator('.detail-metric .detail-number').first()).toHaveText('-39');
    await page.locator('.app-line-card').first().screenshot({ path: info.outputPath('signed.png'), scale: 'css' });
    await page.locator('.app-segmented-control').getByRole('button', { name: 'מילים', exact: true }).click();
    await expect(toggle).toBeChecked();
    await expect(sums).toHaveCount(4);
    await page.reload();
    await expect(toggle).toBeChecked();
    await toggle.uncheck();
    await expect(sums).toHaveCount(0);
    await page.reload();
    await expect(toggle).not.toBeChecked();
});

test('a breakdown follows the first visible layer, including the prime filter', async ({ page }) => {
    const toggle = await openLine(page, 'אור סבבני', 'aleph-one');
    const filter = name => page.locator('.app-legend').getByRole('button', { name, exact: true }).click();
    const check = async (id, sum) => {
        const cell = page.locator('.detail-sum').first();
        await expect(cell.locator('.layer-mark')).toHaveAttribute('data-layer', id);
        await expect(cell.locator('.app-letter-sum')).toHaveText(sum);
    };
    await toggle.check();
    await check('U', '1+6+20');
    await filter('יחידות');
    await check('T', '1+6+110');
    await filter('עשרות');
    await check('H', '1+6+200');
    await filter('עשרות');
    await filter('יחידות');
    await page.locator('.app-mode-toggle').getByRole('button', { name: 'א=0', exact: true }).click();
    await expect(page.locator('.app-analysis-results')).toHaveAttribute('aria-busy', 'false');
    const line = page.locator('.app-line-disclosure').first();
    if (await line.getAttribute('aria-expanded') !== 'true') await line.click();
    await page.locator('.app-legend-items').getByRole('button', { name: /ראשוני/ }).click();
    await check('T', '50+1+1+40+9');
});

test('a long line renders only nearby sums and keeps signed terms intact on a phone', async ({ page }, info) => {
    await page.setViewportSize({ width: 320, height: 790 });
    const toggle = await openLine(page, 'וירא כנען יצחק כרבים '.repeat(10_000), 'aleph-minus-18', 'en');
    await toggle.check();
    const table = page.locator('.research-detail-table').first();
    const scrollToTable = () => table.evaluate(el => el.scrollIntoView({ block: 'start', behavior: 'instant' }));
    await scrollToTable();
    const sums = page.locator('.app-letter-sum');
    await expect(sums.first()).toHaveText('(-13)+(-9)+1+(-18)');
    expect(await sums.count()).toBeLessThan(500);
    await page.screenshot({ path: info.outputPath('phone.png'), scale: 'css' });
    for (const size of ['16px', '24px']) {
        await page.evaluate(value => { document.documentElement.style.fontSize = value; }, size);
        await scrollToTable();
        await expect(sums.first()).toBeVisible();
        expect(await table.evaluate(table =>
            table.scrollWidth <= table.parentElement.clientWidth + 1 &&
            [...table.querySelectorAll('td,.app-letter-sum')].every(el => el.scrollWidth <= el.clientWidth + 1)
        )).toBe(true);
    }
    await page.evaluate(() => { document.documentElement.style.fontSize = '16px'; });
    const jump = page.locator('.app-line-card .detail-jump input').first();
    await jump.fill('39999');
    await jump.press('Enter');
    const last = table.locator('tr[data-source-position="40000"]');
    await expect(last).toBeInViewport();
    await expect(last.locator('.app-letter-sum')).toHaveText('(-8)+1+(-17)+(-9)+(-6)');
    expect(await sums.count()).toBeLessThan(500);
    await toggle.uncheck();
    await scrollToTable();
    await expect(table.locator('tbody tr').first()).toBeVisible();
    await expect(sums).toHaveCount(0);
});
