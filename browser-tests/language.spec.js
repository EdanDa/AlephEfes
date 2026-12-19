import { test, expect } from '@playwright/test';
import fs from 'node:fs';

const babel = JSON.parse(fs.readFileSync('public/corpus/books/genesis.json', 'utf8')).sections[31];

async function expectCenteredText(label, container) {
    const textCenter = await label.evaluate(element => {
        const range = document.createRange();
        range.selectNodeContents(element);
        const rect = range.getBoundingClientRect();
        return rect.left + rect.width / 2;
    });
    const box = await container.boundingBox();
    expect(Math.abs(textCenter - box.x - box.width / 2)).toBeLessThanOrEqual(2);
}

for (const width of [320, 1280]) {
    test(`reading labels stay centered and explain digital roots in both languages at ${width}px`, async ({ page }) => {
        await page.setViewportSize({ width, height: 900 });
        await page.goto('/?lang=he');
        await page.locator('.app-textarea').fill(babel.calculationText);
        await page.getByPlaceholder('חפש מילה או ערך, למשל 20+11', { exact: true }).scrollIntoViewIfNeeded();
        await expect(page.locator('.workspace-group-heading').first()).toBeVisible();
        for (const lang of ['he', 'en']) {
            if (lang === 'en') await page.locator('.app-language-switch').click();
            const tabs = page.locator('.app-view-tab');
            const middleTab = tabs.nth(1);
            for (const tab of await tabs.all()) {
                const offset = await tab.evaluate(button => {
                    const range = document.createRange();
                    range.selectNodeContents(button.querySelector('.bilingual-label > span'));
                    const text = range.getBoundingClientRect();
                    const icon = button.querySelector('svg').getBoundingClientRect();
                    const box = button.getBoundingClientRect();
                    return (Math.min(text.left, icon.left) + Math.max(text.right, icon.right) - box.left - box.right) / 2;
                });
                expect(Math.abs(offset)).toBeLessThanOrEqual(2);
            }
            await expect(page.locator('.app-legend-items > *')).toHaveCount(4);
            await expect(page.locator('.app-legend-items > button')).toHaveCount(4);
            const fontSize = page.getByRole('button', { name: lang === 'he' ? 'גודל גופן' : 'Font size', exact: true });
            await expect(fontSize).toHaveCSS('font-size', await page.locator('.app-textarea').evaluate(el => getComputedStyle(el).fontSize));
            await expect(page.locator('.app-subtitle')).toContainText(lang === 'he' ? 'טקסט עברי' : 'Hebrew text');

            const groupHeading = page.locator('.workspace-group-heading').first();
            await page.getByPlaceholder(lang === 'he' ? 'חפש מילה או ערך, למשל 20+11' : 'Search for a word or value, e.g. 20+11').scrollIntoViewIfNeeded();
            await expect(groupHeading).toBeVisible();
            await expectCenteredText(groupHeading, page.locator('.workspace-virtual-groups'));
            const title = page.locator('.app-results-card .app-dr-heading');
            await expectCenteredText(title.locator('.bilingual-label > span'), page.locator('.app-results-card'));
            await title.getByRole('button').focus();
            const tooltip = title.getByRole('tooltip');
            await expect(tooltip).toContainText(lang === 'he' ? 'השורש הספרתי נקרא ״שורש דיגיטלי״' : 'The digital root is the single digit');
            await expect(tooltip).toContainText('985');
            await page.keyboard.press('Escape');
            await expect(tooltip).toBeHidden();
            await middleTab.click();
            const disclosure = page.locator('.app-line-disclosure').first();
            if (await disclosure.getAttribute('aria-expanded') === 'false') await disclosure.click();
            await expect(disclosure).toHaveAccessibleName(lang === 'he' ? 'שורה 1' : 'Line 1');
            await expect(disclosure).toHaveAccessibleDescription(lang === 'he' ? /מילים, .* אותיות/ : /words, .* letters/);
            const lines = page.locator('.app-segmented-control button').first();
            await expectCenteredText(lines, lines);
            await page.getByRole('button', { name: lang === 'he' ? 'קבוצות' : 'Groups', exact: true }).click();
        }
    });
}

test('the digital-root explanation clears the sticky navigation', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto('/?lang=he');
    await page.locator('.app-textarea').fill(babel.calculationText);
    await page.locator('.app-stats-toggle').click();
    const heading = page.locator('.app-distribution-card .app-dr-heading');
    await heading.evaluate(node => window.scrollTo({ top: scrollY + node.getBoundingClientRect().top - 90, behavior: 'instant' }));
    await heading.getByRole('button').focus();
    const tip = await heading.getByRole('tooltip').boundingBox();
    const dock = await page.locator('.app-view-tabs').boundingBox();
    expect(tip.y).toBeGreaterThanOrEqual(dock.y + dock.height);
    expect(tip.y + tip.height).toBeLessThanOrEqual(900);
});

for (const width of [320, 390, 940, 990, 1280]) {
    test(`translated result controls keep their positions in every view at ${width}px`, async ({ page }) => {
        await page.setViewportSize({ width, height: 900 });
        await page.addInitScript(text => localStorage.setItem('alephEfes:session', JSON.stringify({
            version: 2, mode: 'aleph-zero', text, preferences: { view: new URLSearchParams(location.search).get('view') },
            corpusSelection: { bookSlug: 'genesis', bookName: 'בראשית', scope: 'section', startSectionOrdinal: 32, endSectionOrdinal: 32, sectionCount: 1 },
        })), babel.calculationText);
        for (const [view, words] of [['lines', false], ['lines', true], ['clusters', false], ['hot-words', false], ['hot-words', true]]) {
            await page.goto('/?lang=he&view=' + view);
            await expect(page.locator('.workspace-export-menu')).toBeVisible();
            if (words) {
                await page.locator('.app-segmented-control').getByRole('button', { name: 'מילים', exact: true }).click();
                await page.locator('.app-language-switch').scrollIntoViewIfNeeded();
            }
            const controls = page.locator([
                '.app-header-copy', '.app-source-controls > *', '.app-legend button', '.app-input-toolbar button',
                '.app-text-size-control', '.app-textarea', '.app-stats-toggle', '.app-view-tab',
                '.app-results-header summary button', '.app-segmented-control button', '.research-numbering-options button',
                '.research-detail-controls > button', '.app-frequency-table-header button', '.app-word-frequency-row:first-child button', '.app-results-card input',
            ].join(', '));
            const bounds = () => controls.evaluateAll(elements => elements.map(element => {
                const { left, top, width, height } = element.getBoundingClientRect();
                return [left, top, width, height];
            }));
            const before = await bounds();
            await page.locator('.app-language-switch').click();
            await expect(page.locator('html')).toHaveAttribute('lang', 'en');
            await expect(page.locator('.app-view-tab-label')).toHaveText(['Frequency', 'Details', 'Groups', 'Research']);
            const after = await bounds();
            expect(after.length).toBe(before.length);
            for (const [i, rect] of before.entries()) {
                const name = await controls.nth(i).evaluate(el => el.getAttribute('aria-label') || el.textContent || el.tagName);
                expect(Math.max(...rect.map((v, j) => Math.abs(v - after[i][j]))), view + ' ' + name).toBeLessThanOrEqual(2);
            }
            expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
        }
    });
}

test('the source badge reserves the taller translation across phone wrapping widths', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.addInitScript(() => localStorage.setItem('alephEfes:session', JSON.stringify({
        version: 2, mode: 'aleph-zero', text: 'אב',
        corpusSelection: { bookSlug: 'genesis', bookName: 'בראשית', scope: 'section', startSectionOrdinal: 32, endSectionOrdinal: 32, sectionCount: 1 },
    })));
    await page.goto('/?lang=he');
    const badge = page.locator('.app-source-badge-row > span');
    const heights = () => badge.evaluate(el => {
        const sizes = [];
        for (let width = 120; width <= 200; width += 4) {
            el.style.flex = '0 0 ' + width + 'px';
            sizes.push(el.getBoundingClientRect().height);
        }
        el.style.removeProperty('flex');
        return sizes;
    });
    await expect(badge).toHaveText('MAM · בראשית · פרשיה 32');
    const gapBelowInput = await badge.evaluate(el => el.getBoundingClientRect().top
        - el.closest('[role="search"]').querySelector('input').getBoundingClientRect().bottom);
    expect(gapBelowInput).toBeGreaterThanOrEqual(0);
    const hebrew = await heights();
    expect(new Set(hebrew).size).toBeGreaterThan(1);
    await page.locator('.app-language-switch').click();
    await expect(badge).toHaveText('MAM · Genesis · Section 32');
    expect(await heights()).toEqual(hebrew);
});

for (const [width, height] of [[320, 740], [390, 844], [820, 850], [1280, 800]]) {
    test(`the language switch keeps the reading workspace in place at ${width}px`, async ({ page }, testInfo) => {
        await page.setViewportSize({ width, height });
        await page.goto('/?lang=he');
        await page.getByRole('button', { name: 'פתח תנ״ך', exact: true }).click();
        await page.getByRole('button', { name: 'פרשיה אחת', exact: true }).click();
        await page.getByRole('button', { name: 'נתח את הפרשיה', exact: true }).click();
        await page.getByRole('button', { name: 'פירוט', exact: true }).click();
        const row = page.locator('.app-line-disclosure').first();
        if (await row.getAttribute('aria-expanded') !== 'true') await row.click();
        await expect(row).toHaveAttribute('aria-expanded', 'true');
        await page.locator('.app-stats-toggle').click();
        await page.locator('.app-language-switch').scrollIntoViewIfNeeded();
        const geometry = () => page.evaluate(() => Object.fromEntries([
            '.app-language-switch', '.app-header-copy', '.app-title', '.app-repository-link', '.app-value-table-action',
            '.app-theme-toggle', '.app-mode-toggle', '.app-input-toolbar .app-reset', '.app-text-size-control',
            '.app-source-controls button', '.app-input-toolbar', '.app-view-tabs', '.app-legend',
            '.tanakh-division-tabs', '.tanakh-scope-tabs', '.tanakh-section-navigation', '.tanakh-actions button',
            '.app-detail-summary .app-segmented-control', '.app-stats-grid', '.app-detail-summary summary button'
        ].map(selector => {
            const r = document.querySelector(selector).getBoundingClientRect();
            return [selector, [r.left, r.top + scrollY]];
        })));
        const modeOrder = () => page.locator('.app-mode-toggle button').evaluateAll(buttons =>
            buttons.sort((a, b) => a.getBoundingClientRect().left - b.getBoundingClientRect().left).map(b => b.textContent));
        expect(await modeOrder()).toEqual(['א=-2', 'א=-1', 'א=0', 'א=1', 'א=2']);
        const before = await geometry();
        await page.evaluate(() => { document.body.dataset.sameWorkspace = 'true'; });
        await page.locator('.app-language-switch').click();
        await expect(page.locator('html')).toHaveAttribute('lang', 'en');
        await expect(page.locator('body')).toHaveAttribute('data-same-workspace', 'true');
        await expect(page.getByRole('button', { name: 'One section', exact: true })).toBeVisible();
        await expect(page.locator('#text-size-state')).toContainText('Current size: 100%');
        await expect(page.getByRole('button', { name: 'Details', exact: true })).toHaveAttribute('aria-pressed', 'true');
        await expect(row).toHaveAttribute('aria-expanded', 'true');
        const after = await geometry();
        for (const key of Object.keys(before)) {
            expect(Math.abs(after[key][0] - before[key][0]), key + ' x').toBeLessThanOrEqual(2);
            expect(Math.abs(after[key][1] - before[key][1]), key + ' y').toBeLessThanOrEqual(2);
        }
        expect(await modeOrder()).toEqual(['א=-2', 'א=-1', 'א=0', 'א=1', 'א=2']);
        const toggle = page.locator('.app-mode-toggle button[aria-pressed="true"]');
        expect(await toggle.locator('bdo').getAttribute('dir')).toBe('ltr');
        await expect(toggle).toHaveText('א=0');
        const passage = page.locator('.app-line-card').first().locator('.app-line-text');
        await expect(passage).toHaveAttribute('dir', 'rtl');
        await expect(passage).toHaveCSS('word-break', 'normal');
        const table = page.locator('.research-detail-table').first();
        await expect(table.getByRole('columnheader', { name: 'Units', exact: true })).toHaveCount(1);
        const metrics = table.locator('tbody tr').first().locator('.detail-metric');
        expect((await metrics.nth(0).boundingBox()).x).toBeGreaterThan((await metrics.nth(1).boundingBox()).x);
        await expect(metrics.nth(0).locator('bdi')).toHaveText('70');
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
        await row.scrollIntoViewIfNeeded();
        await page.screenshot({ path: testInfo.outputPath('line-reading-en.png') });
        await page.locator('.app-language-switch').click();
        await expect(row).toHaveAttribute('aria-expanded', 'true');
        await expect(page.getByRole('button', { name: 'פרשיה אחת', exact: true })).toBeVisible();
    });
}

test('the grouped language switch and the Hebrew reading order survive an English interface', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('alephEfes:session', JSON.stringify({
        version: 2, text: 'בראשית ברא אלהים את השמים', mode: 'aleph-zero',
        corpusSelection: null, preferences: {},
    })));
    await page.goto('/?lang=en');
    const globe = page.getByRole('link', { name: 'עברית', exact: true });
    await expect(globe).toHaveText('🌐');
    for (const width of [390, 1100]) {
        await page.setViewportSize({ width, height: 800 });
        const tools = page.locator('.app-top-tools');
        await expect(tools.getByRole('link', { name: 'עברית' })).toBeVisible();
        const title = await page.locator('.app-title').boundingBox();
        const bar = await tools.boundingBox();
        if (width < 701) expect(title.y + title.height).toBeLessThan(bar.y);
        else {
            expect(title.x).toBeGreaterThan(bar.x + bar.width);
            expect(Math.abs(title.y + title.height / 2 - bar.y - bar.height / 2)).toBeLessThan(3);
        }
    }
    await expect(page.getByRole('heading', { name: 'א=0', exact: true })).toBeVisible();
    await page.getByPlaceholder('Search for a word or value, e.g. 20+11', { exact: true }).fill('בראשית');
    await page.getByRole('button', { name: 'Inspect word בראשית', exact: true }).first().click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toContainText('1 occurrence of בראשית in this unit');
    const passage = dialog.locator('.research-passage');
    await expect(passage).toHaveAttribute('dir', 'rtl');
    const first = passage.locator('[data-word-position="1"]');
    const second = passage.locator('[data-word-position="2"]');
    const rect1 = await first.boundingBox();
    const rect2 = await second.boundingBox();
    expect(rect1.x).toBeGreaterThan(rect2.x);
    await dialog.getByRole('checkbox', { name: 'Letter numbers' }).check();
    const letter1 = await first.locator('[data-letter-position="1"]').boundingBox();
    const letter2 = await first.locator('[data-letter-position="2"]').boundingBox();
    expect(letter1.x).toBeGreaterThan(letter2.x);
});

test('switching language preserves the Hebrew text, mapping and source', async ({ page }) => {
    await page.goto('/?lang=en');
    await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
    await page.getByRole('button', { name: 'Open Tanakh', exact: true }).click();
    await page.getByRole('button', { name: 'One section', exact: true }).click();
    await page.getByRole('button', { name: 'Analyze this section', exact: true }).click();
    const input = page.getByRole('textbox', { name: 'Text to analyze', exact: true });
    await expect(input).toHaveValue(/^בראשית ברא /);
    const text = await input.inputValue();
    await page.getByRole('button', { name: 'א=1', exact: true }).click();
    await page.getByRole('link', { name: 'עברית', exact: true }).click();
    await expect(page.locator('html')).toHaveAttribute('lang', 'he');
    await expect(page.getByRole('textbox', { name: 'טקסט לניתוח', exact: true })).toHaveValue(text);
    await expect(page.getByRole('heading', { name: 'א=1', exact: true })).toBeVisible();
    await expect(page.getByText(/MAM · בראשית · פרשיה 1/)).toBeVisible();
    await page.getByRole('link', { name: 'English', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'א=1', exact: true })).toBeVisible();
    await expect(page.getByText(/MAM · Genesis · Section 1/)).toBeVisible();
});
