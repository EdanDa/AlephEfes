import { expect, test } from '@playwright/test';

async function open(page, text, lang = 'he') {
    await page.addInitScript(text => {
        localStorage.setItem('alephThemeMode', 'dark');
        localStorage.setItem('alephEfes:session', JSON.stringify({
            version: 2, text, mode: 'aleph-zero', preferences: { view: 'lines' },
        }));
    }, text);
    await page.goto('/?lang=' + lang);
    await expect(page.locator('.app-analysis-results')).toHaveAttribute('aria-busy', 'false');
    return page.getByRole('checkbox', { name: lang === 'he' ? 'פירוק לפי אותיות' : 'Letter breakdown' });
}

for (const width of [1280, 320]) test(`single words keep their totals and cycle inline at ${width}px`, async ({ page }, info) => {
    await page.setViewportSize({ width, height: 840 });
    const toggle = await open(page, 'וישמן\nישרון');
    const cards = page.locator('.app-line-card');
    const first = cards.first(), second = cards.last();
    await expect(cards).toHaveCount(2);
    await expect(page.locator('.research-detail-controls, .app-line-disclosure, .app-letter-sum')).toHaveCount(0);
    await expect(cards.locator('.app-line-text')).toHaveText(['וישמן', 'ישרון']);
    const totals = cards.locator('.app-line-totals');
    const initial = await totals.allTextContents();
    const height = (await first.boundingBox()).height;
    const left = (await totals.first().boundingBox()).x;
    await toggle.check();
    const control = first.locator('button.detail-layer-switch');
    const formula = first.locator('.app-letter-sum');
    await expect(formula).toHaveText('5+9+20+12+13');
    await expect(control).toHaveAccessibleName(/וישמן.*יחידות.*עשרות/);
    await expect(cards.locator('table')).toHaveCount(0);
    const x = (await control.boundingBox()).x;
    await first.screenshot({ path: info.outputPath('inline.png'), scale: 'css' });
    await control.click();
    await expect(formula).toHaveText('5+9+110+30+40');
    await expect(control.locator('svg')).toHaveAttribute('data-layer', 'T');
    await control.press('Enter');
    await expect(formula).toHaveText('5+9+200+30+40');
    await expect(control.locator('svg')).toHaveAttribute('data-layer', 'H');
    await expect(second.locator('.layer-mark')).toHaveAttribute('data-layer', 'U');
    expect((await control.boundingBox()).x).toBeCloseTo(x, 0);
    expect(await totals.allTextContents()).toEqual(initial);
    if (width > 1000) {
        expect((await first.boundingBox()).height).toBeCloseTo(height, 0);
        for (const total of await totals.all()) expect((await total.boundingBox()).x).toBeCloseTo(left, 0);
    }
    expect(await cards.evaluateAll(els => els.every(el => el.scrollWidth <= el.clientWidth + 1))).toBe(true);
    await control.press('Space');
    await expect(formula).toHaveText('5+9+20+12+13');
    await toggle.uncheck();
    await expect(cards.locator('.app-letter-sum')).toHaveCount(0);
    await second.getByRole('button', { name: 'בדוק מילה ישרון' }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog.locator('.research-unit-source')).toContainText('שורה 2');
    await expect(dialog.locator('.research-position')).toContainText('מילה 1 מתוך 1');
});

test('only multi-word lines expand and each original occurrence keeps its own layer', async ({ page }) => {
    const toggle = await open(page, 'אור\nוישמן וישמן\nישרון');
    await toggle.check();
    const bulk = page.locator('.research-detail-controls > button');
    await bulk.click();
    await expect(bulk).toContainText('קפל הכל');
    const rows = page.locator('.app-line-card tbody tr');
    await expect(rows).toHaveCount(2);
    await rows.last().locator('button.detail-layer-switch').click();
    await expect(rows.first().locator('.layer-mark')).toHaveAttribute('data-layer', 'U');
    await expect(rows.last().locator('.layer-mark')).toHaveAttribute('data-layer', 'T');
    await bulk.click();
    await bulk.click();
    await expect(rows.last().locator('.layer-mark')).toHaveAttribute('data-layer', 'T');
    const filter = page.getByRole('searchbox', { name: 'סינון שורות לפי מילה' });
    await filter.fill('ישרון');
    await expect(page.locator('.app-single-word mark')).toHaveText('ישרון');
    await expect(page.locator('.research-detail-controls')).toHaveCount(0);
    await filter.press('Escape');
    await expect(rows.last().locator('.layer-mark')).toHaveAttribute('data-layer', 'T');
    await expect(bulk).toContainText('קפל הכל');
});

test('breakdowns skip hidden layers and offer no action with only one visible value', async ({ page }) => {
    const toggle = await open(page, 'וישמן\nישרון');
    await toggle.check();
    const filter = name => page.locator('.app-legend').getByRole('button', { name, exact: true }).click();
    const first = page.locator('.app-line-card').first();
    const control = first.locator('button.detail-layer-switch');
    await filter('עשרות');
    await control.click();
    await expect(first.locator('.layer-mark')).toHaveAttribute('data-layer', 'H');
    await control.click();
    await expect(first.locator('.layer-mark')).toHaveAttribute('data-layer', 'U');
    await page.locator('.app-legend-items').getByRole('button', { name: /ראשוני/ }).click();
    await expect(first.locator('.app-letter-sum')).toHaveText('5+9+20+12+13');
    await expect(control).toHaveCount(0);
    await expect(first.getByRole('img', { name: 'יחידות' })).toBeVisible();
});

test('the unique word table also has an accessible layer switch', async ({ page }) => {
    const toggle = await open(page, 'וישמן וישמן', 'en');
    await toggle.check();
    await page.locator('.app-segmented-control').getByRole('button', { name: 'Words', exact: true }).click();
    const table = page.locator('.app-word-table');
    await table.getByRole('button', { name: /וישמן.*Units.*Tens/i }).click();
    await expect(table.locator('.app-letter-sum')).toHaveText('5+9+110+30+40');
});
