import { test, expect } from '@playwright/test';
import fs from 'node:fs';
const genesis = JSON.parse(fs.readFileSync('public/corpus/books/genesis.json', 'utf8'));
const section = genesis.sections[74];

test('one foldable text overview shares display filters across analysis views', async ({ page }) => {
    await page.goto('/?lang=en');
    const filters = page.getByRole('group', { name: 'Display filters' });
    await expect(filters).toHaveCount(0);
    await page.locator('.app-textarea').fill('אור שלום');
    const tens = filters.getByRole('button', { name: 'Tens', exact: true });
    await tens.click();
    for (const view of ['Frequency', 'Details', 'Groups']) {
        await page.getByRole('button', { name: view, exact: true }).click();
        await expect(page.locator('.app-overview-bar .app-display-filters')).toHaveCount(1);
        await expect(tens).toHaveAttribute('aria-pressed', 'false');
    }
    const disclosure = page.locator('.app-stats-toggle');
    await expect(disclosure).toHaveAttribute('aria-expanded', 'false');
    await expect(page.locator('.app-overview-counts bdi')).toHaveText(['1', '2', '7']);
    const counts = await page.locator('.app-overview-counts').boundingBox();
    await page.mouse.click(counts.x + counts.width / 2, counts.y + counts.height / 2);
    await expect(page.locator('.app-stat-value')).toHaveCount(7);
    const root = page.locator('.app-dr-item button:enabled').first();
    await root.click();
    await disclosure.click();
    await expect(page.getByRole('heading', { name: 'Digital roots', exact: true })).toBeVisible();
    await root.click();
    await disclosure.click();
    await expect(root).toHaveAttribute('aria-pressed', 'false');
    await page.getByRole('button', { name: 'Research', exact: true }).click();
    await page.getByRole('button', { name: 'Independent analysis', exact: true }).click();
    await expect(filters).toHaveCount(0);
    await expect(page.getByRole('heading', { name: 'Digital roots', exact: true })).toBeVisible();
});

test('phone sharing menu dismisses on an outside click and Escape', async ({ page }) => {
    await page.route(url => url.pathname === '/', route => route.request().method() === 'HEAD'
        ? route.fulfill({ status: 200, headers: { 'X-Aleph-Efes-Desktop': '1' } }) : route.continue());
    await page.route('**/_desktop/wifi', route => route.fulfill({ json: { addresses: [], url: null } }));
    await page.goto('/?lang=en');
    const menu = page.locator('.app-phone-access');
    const trigger = menu.locator('summary');
    await trigger.click();
    await menu.locator('strong').click();
    await expect(menu).toHaveAttribute('open', '');
    await page.locator('.app-textarea').click();
    await expect(menu).not.toHaveAttribute('open', '');
    await expect(page.locator('.app-textarea')).toBeFocused();
    await trigger.click();
    await trigger.press('Escape');
    await expect(menu).not.toHaveAttribute('open', '');
    await expect(trigger).toBeFocused();
});

test('leaving the tab saves an edit that is still waiting for analysis', async ({ page }) => {
    await page.goto('/');
    const editor = page.locator('.app-textarea');
    await editor.evaluate(el => {
        el.focus();
        Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set.call(el, 'אור');
        el.dispatchEvent(new Event('input', { bubbles: true }));
        window.dispatchEvent(new PageTransitionEvent('pagehide'));
    });
    await page.reload();
    await expect(editor).toHaveValue('אור');
});

test('the font button cycles four readable sizes and remembers the chosen size', async ({ page }) => {
    await page.goto('/?lang=he');
    const size = page.getByRole('button', { name: 'גודל גופן', exact: true });
    const editor = page.getByRole('textbox', { name: 'טקסט לניתוח', exact: true });
    await expect(editor).toHaveAttribute('placeholder', /גררו.*קובץ טקסט.*מהתנ״ך/);
    await expect(editor).toHaveCSS('font-size', '16px');
    await size.focus();
    for (const pixels of [20, 24, 28, 16]) {
        await page.keyboard.press('Enter');
        await expect(size).toHaveCSS('font-size', pixels + 'px');
        await expect(editor).toHaveCSS('font-size', pixels + 'px');
        await expect(size).toBeFocused();
        if (pixels === 28) {
            await page.reload();
            await expect(editor).toHaveCSS('font-size', '28px');
            await size.focus();
        }
    }
});

for (const [width, lang, theme] of [[320, 'en', 'light'], [390, 'he', 'dark'], [1440, 'he', 'dark']]) {
    test(`editor reading order and shared word values at ${width}px`, async ({ page }, testInfo) => {
        await page.setViewportSize({ width, height: 850 });
        await page.emulateMedia({ colorScheme: theme });
        await page.goto('/?lang=' + lang);
        const editor = page.locator('.app-card:has(.app-textarea)');
        const middle = box => box.x + box.width / 2;
        const source = await editor.locator('.app-source-controls button').boundingBox();
        const search = await editor.getByRole('searchbox').boundingBox();
        expect(source.x).toBeGreaterThanOrEqual(search.x + search.width);
        expect(Math.abs(source.y + source.height / 2 - search.y - search.height / 2)).toBeLessThan(2);
        const mode = await editor.locator('.app-mode-toggle').boundingBox();
        expect(mode.width).toBeGreaterThan(source.width);
        expect(mode.height).toBeCloseTo(source.height, 0);
        const segments = await editor.locator('.app-mode-toggle button').evaluateAll(buttons => buttons.map(el => el.getBoundingClientRect().width));
        expect(segments).toHaveLength(5);
        for (const width of segments) {
            expect(width).toBeGreaterThanOrEqual(44);
            expect(width).toBeCloseTo(segments[0], 0);
        }
        const field = await editor.locator('.app-textarea').boundingBox();
        expect(mode.x).toBeCloseTo(field.x, 0);
        expect(mode.y + mode.height).toBeLessThanOrEqual(field.y);
        const reset = editor.getByRole('button', { name: lang === 'he' ? 'אפס טקסט' : 'Reset text', exact: true });
        await expect(reset).toBeHidden();
        await expect(page.locator('.app-top-tools .app-text-size-control')).toBeVisible();
        await page.locator('.app-textarea').fill('אור גשג שגג');
        const populatedMode = await editor.locator('.app-mode-toggle').boundingBox();
        expect(populatedMode.width).toBeCloseTo(mode.width, 0);
        expect(populatedMode.height).toBeCloseTo(source.height, 0);
        const clearBox = await reset.boundingBox();
        expect(populatedMode.x).toBeCloseTo(field.x, 0);
        if (width <= 390) {
            expect(clearBox.y).toBeGreaterThanOrEqual(populatedMode.y + populatedMode.height);
        } else {
            expect(clearBox.x).toBeGreaterThanOrEqual(populatedMode.x + populatedMode.width);
            expect(Math.abs(clearBox.y + clearBox.height / 2 - populatedMode.y - populatedMode.height / 2)).toBeLessThan(2);
        }
        expect(clearBox.x + clearBox.width).toBeCloseTo(field.x + field.width, 0);
        await expect(reset).toBeEnabled();
        expect((await reset.boundingBox()).y).toBeLessThan((await page.locator('.app-textarea').boundingBox()).y);
        await page.screenshot({ path: testInfo.outputPath('editor.png'), scale: 'css' });
        const legend = page.locator('.app-display-filters');
        expect(await editor.locator('.app-display-filters').count()).toBe(0);
        const overview = page.locator('.app-stats-panel');
        await expect(overview.locator('.app-display-filters')).toHaveCount(1);
        const toolbar = await overview.boundingBox();
        const filterBox = await legend.boundingBox();
        expect(filterBox.x).toBeGreaterThanOrEqual(toolbar.x);
        expect(filterBox.x + filterBox.width).toBeLessThanOrEqual(toolbar.x + toolbar.width + 1);
        const word = page.locator('.app-word-card').filter({ has: page.getByText('אור', { exact: true }) });
        const shared = word.locator('.word-value-group').filter({ has: page.getByText('105', { exact: true }) });
        await expect(shared.locator('.layer-mark')).toHaveCount(2);
        await word.scrollIntoViewIfNeeded();
        for (const id of ['U', 'T', 'H']) {
            const color = await legend.locator(`[data-layer="${id}"]`).evaluate(el => getComputedStyle(el).color);
            await expect(word.locator(`[data-layer="${id}"]`)).toHaveCSS('color', color);
        }
        const number = await shared.locator('bdi').boundingBox();
        const marks = await shared.locator('.word-layer-marks').boundingBox();
        expect(Math.abs(middle(number) - middle(marks))).toBeLessThan(1);
        expect(number.y + number.height).toBeLessThanOrEqual(marks.y + 1);
        await word.click();
        await expect(word.locator('[data-layer="U"]')).toHaveAttribute('fill', 'currentColor');
        // 105 occurs in two layers of אור, but neither other card has that value.
        await expect(shared.locator('[fill="none"]')).toHaveCount(2);
        await page.screenshot({ path: testInfo.outputPath('groups.png'), scale: 'css' });
        await legend.getByRole('button', { name: lang === 'he' ? 'עשרות' : 'Tens', exact: true }).click();
        await expect(shared.locator('.layer-mark')).toHaveCount(1);
        await expect(shared.locator('[data-layer="H"]')).toHaveCSS('fill', 'none');
        await reset.click();
        await expect(page.locator('.app-textarea')).toHaveValue('');
    });
}

test.describe('desktop trackpad scrolling', () => {
    test.use({ isMobile: false, hasTouch: false, viewport: { width: 1280, height: 800 } });
    // Start each axis in a new page so Chromium does not latch both gestures to the first axis.
    test.beforeEach(async ({ page }) => {
        await page.goto('/');
        await page.locator('.app-textarea').fill(section.calculationText);
        const card = page.locator('.workspace-word-grid').first();
        await card.scrollIntoViewIfNeeded();
        await page.mouse.move(400, 460);
    });
    test('sideways wheel gestures leave the document on its horizontal axis', async ({ page }) => {
        for (const delta of [650, -650]) {
            await page.mouse.wheel(delta, 0);
            await page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))));
            expect(await page.evaluate(() => [scrollX, visualViewport.pageLeft])).toEqual([0, 0]);
        }
        await expect(page.locator('html')).toHaveCSS('overscroll-behavior-x', 'none');
        expect(await page.evaluate(() => document.scrollingElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
    });
    test('a vertical wheel gesture scrolls the document', async ({ page }) => {
        const top = await page.evaluate(() => scrollY);
        await page.mouse.wheel(0, -240);
        await expect.poll(() => page.evaluate(() => scrollY)).toBeLessThan(top);
    });
});
for (const theme of ['light', 'dark']) for (const width of [320, 390, 1440]) test(`long corpus layout: ${theme} ${width}`, async ({ page }, testInfo) => {
    await page.setViewportSize({ width, height: width === 1440 ? 1000 : 844 });
    await page.addInitScript(({ theme, text }) => {
        localStorage.setItem('alephThemeMode', theme);
        localStorage.setItem('alephEfes:session', JSON.stringify({ version: 2, text, mode: 'aleph-zero', corpusSelection: { bookSlug: 'genesis', bookName: 'בראשית', scope: 'section', startSectionOrdinal: 75, endSectionOrdinal: 75, sectionCount: 1 } }));
    }, { theme, text: section.calculationText });
    await page.goto('/'); await expect(page.locator('.app-analysis-results')).toHaveAttribute('aria-busy', 'false');
    await page.getByPlaceholder('חפש מילה או ערך, למשל 20+11', { exact: true }).fill('הישמעאלים');
    const card = page.getByRole('button', { name: 'נעץ מילה הישמעאלים', exact: true });
    await card.scrollIntoViewIfNeeded();
    await expect.poll(() => card.locator('.research-word-title').evaluate((element) => element.scrollWidth <= element.clientWidth + 1)).toBe(true);
    expect(await card.locator('.research-word-title').evaluate((element) => { const range = document.createRange(); range.selectNodeContents(element); return range.getClientRects().length; })).toBe(1);
    expect(await card.evaluate((element) => element.scrollHeight <= element.clientHeight + 1)).toBe(true);
    await page.screenshot({ path: testInfo.outputPath('long-word-card.png') });
    await page.evaluate(() => document.documentElement.style.fontSize = '24px');
    await expect.poll(() => card.locator('.research-word-title').evaluate((element) => element.scrollWidth <= element.clientWidth + 1)).toBe(true);
    await expect.poll(() => card.evaluate((element) => element.scrollHeight <= element.clientHeight + 1)).toBe(true);
    await card.scrollIntoViewIfNeeded();
    expect(await page.locator('.app-view-tab-label').evaluateAll((labels) => labels.every((element) => element.scrollWidth <= element.clientWidth + 1))).toBe(true);
    await page.screenshot({ path: testInfo.outputPath('long-word-enlarged.png') });
    await page.evaluate(() => document.documentElement.style.fontSize = '16px');

    await page.getByRole('button', { name: 'פירוט', exact: true }).click();
    await page.getByRole('button', { name: 'מילים', exact: true }).click();
    const rows = page.locator('.research-detail-table tbody tr');
    await rows.first().scrollIntoViewIfNeeded();
    expect((await rows.nth(1).boundingBox()).height).toBeLessThan(width < 704 ? 112 : 80);
    await page.screenshot({ path: testInfo.outputPath('compact-detail-rows.png') });
    await page.getByRole('button', { name: 'בדוק מילה אשתו', exact: true }).click();
    const inspector = page.getByRole('dialog', { name: 'בדיקת מילה · אשתו', exact: true });
    await inspector.getByRole('button', { name: 'חפש בכל המקרא', exact: true }).click();
    await inspector.getByLabel('יחידת MAM', { exact: true }).selectOption('genesis-0092');
    await expect(inspector.locator('.research-unit-source')).toContainText('genesis-0092');
    await inspector.getByLabel('מספור מילים', { exact: true }).check();
    await inspector.getByLabel('מספור אותיות', { exact: true }).check();
    const tail = inspector.locator('[data-word-position="479"]'); await tail.scrollIntoViewIfNeeded();
    expect(await tail.locator('.research-letter').evaluateAll((letters) => letters.map((element) => element.lastChild.textContent).join(''))).toBe('במצרים');
    const sizes = await inspector.locator('[data-letter-position] small').evaluateAll((elements) => elements.map((element) => { const box = element.getBoundingClientRect(); return { x: box.x, right: box.right, y: box.y, h: box.height }; }));
    const collisions = sizes.some((box, index) => sizes.slice(index + 1).some((other) => Math.abs(box.y - other.y) < 1 && Math.min(box.right, other.right) - Math.max(box.x, other.x) > 0.5));
    expect(collisions).toBe(false);
    expect(await inspector.evaluate((element) => element.scrollWidth <= element.clientWidth + 1)).toBe(true);
    await page.screenshot({ path: testInfo.outputPath('four-digit-letter-positions.png') });

});

const ezekiel = JSON.parse(fs.readFileSync('public/corpus/books/ezekiel.json', 'utf8')).sections[29];
test('Details shows the selected layer values in both Lines and Words', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/?lang=he');
    await page.locator('.app-textarea').fill('סבבני בכחש אפרים ובמרמה בית ישראל');
    await page.getByRole('button', { name: 'פירוט', exact: true }).click();
    const disclosure = page.locator('.app-line-disclosure').first();
    if (await disclosure.getAttribute('aria-expanded') !== 'true') await disclosure.click();
    for (const view of ['שורות', 'מילים']) {
        await page.locator('.app-segmented-control').getByRole('button', { name: view, exact: true }).click();
        const row = page.getByRole('row').filter({ has: page.getByRole('button', { name: 'בדוק מילה סבבני', exact: true }) });
        await expect(row.locator('.detail-metric bdi')).toHaveText(['38', '101♢', '101♢', '2']);
        await expect(row.getByRole('cell')).toHaveCount(5);
        const tens = page.locator('.app-legend').getByRole('button', { name: 'עשרות', exact: true });
        await tens.click();
        await expect(row.locator('.detail-metric bdi')).toHaveText(['38', '101♢', '2']);
        await expect(row.getByRole('cell')).toHaveCount(4);
        await tens.click();
    }
});

test('repeated prime totals show numbers on phones and neutral ditto marks on desktop', async ({ page }) => {
    await page.goto('/?lang=en');
    await page.locator('.app-textarea').fill('א ג');
    await page.getByRole('button', { name: 'Details', exact: true }).click();
    const totals = page.locator('.app-line-totals').first();
    const values = totals.locator('.detail-number:visible');
    await expect(values).toHaveText(['2 ♢', '2 ♢', '2 ♢', '2']);
    const prime = await values.first().evaluate(el => getComputedStyle(el).color);
    await expect(values.nth(1)).toHaveCSS('color', prime);
    await page.setViewportSize({ width: 1280, height: 900 });
    await expect(values).toHaveText(['2 ♢', '2']);
    const ditto = totals.locator('.detail-ditto:visible');
    await expect(ditto).toHaveText(['〃', '〃']);
    const neutral = await totals.evaluate(el => getComputedStyle(el).color);
    await expect(ditto.first()).toHaveCSS('color', neutral);
    await expect(ditto.last()).toHaveCSS('color', neutral);
});

for (const [width, lang, theme] of [[375, 'he', 'dark'], [320, 'en', 'light']]) {
    test(`read each Ezekiel word and its values at ${width}px`, async ({ page }, testInfo) => {
        await page.setViewportSize({ width, height: 800 });
        await page.addInitScript(({ text, theme }) => {
            localStorage.setItem('alephThemeMode', theme);
            localStorage.setItem('alephEfes:session', JSON.stringify({
                version: 2, text, mode: 'aleph-zero', preferences: { view: 'lines', wordNumberingStart: 0 },
            }));
        }, { text: ezekiel.calculationText, theme });
        await page.goto('/?lang=' + lang);
        const line = page.locator('.app-line-card').first();
        const toggle = line.locator('.app-line-disclosure');
        if (await toggle.getAttribute('aria-expanded') !== 'true') await toggle.click();
        const table = line.getByRole('table');
        const row = table.locator('tbody tr').first();
        await expect(table.getByRole('columnheader')).toHaveCount(5);
        await expect(row.getByRole('cell')).toHaveCount(5);
        await expect(row).not.toContainText('+');
        await expect(row.locator('.detail-metric bdi:visible')).toHaveText(['45', '144', '144', '9']);
        await expect(table.locator('tbody tr')).toHaveCount(138);
        for (const fontSize of ['16px', '24px']) {
            await page.evaluate(size => document.documentElement.style.fontSize = size, fontSize);
            expect(await table.evaluate(element => {
                const container = element.parentElement;
                return container.scrollWidth <= container.clientWidth + 1 && [...element.querySelectorAll('td')].every(cell =>
                    cell.scrollWidth <= cell.clientWidth + 1);
            })).toBe(true);
            if (fontSize === '16px') {
                await row.evaluate(node => node.closest('table').scrollIntoView({ block: 'start', behavior: 'instant' }));
                await page.screenshot({ path: testInfo.outputPath('ezekiel-phone.png'), scale: 'css' });
                if (width === 375) {
                    await page.evaluate(() => window.scrollBy({ top: 210, behavior: 'instant' }));
                    expect(Math.abs((await table.getByRole('columnheader').first().boundingBox()).y)).toBeLessThanOrEqual(1);
                }
            }
        }
        await row.getByRole('button', { name: /ויאמר/ }).click();
        await expect(page.getByRole('dialog')).toContainText('ויאמר');
    });
}

test.describe('digital roots on touchscreens', () => {
    test.use({ hasTouch: true, viewport: { width: 360, height: 800 } });
    test('a second tap dismisses the explanation with the overview folded', async ({ page }) => {
        await page.goto('/');
        await page.locator('.app-textarea').fill('אב אור');
        const title = page.getByRole('button', { name: 'שורשים דיגיטליים', exact: true });
        await title.tap();
        await expect(page.locator('#distribution-dr-definition')).toBeVisible();
        await title.tap();
        await expect(page.locator('#distribution-dr-definition')).toBeHidden();
    });
});

test('the legacy middle font size restores and the same glyph is visible at both widths', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('alephEfes:session', JSON.stringify({
        version: 2, text: 'אב', mode: 'aleph-zero', preferences: { textSize: 'md' },
    })));
    await page.goto('/?lang=en');
    const sample = page.getByRole('button', { name: 'Font size', exact: true }).locator('.app-size-sample');
    for (const width of [390, 1280]) {
        await page.setViewportSize({ width, height: 844 });
        await expect(sample).toBeVisible();
        await expect(sample).toHaveText('Aa');
        await expect(page.locator('.app-textarea')).toHaveCSS('font-size', '20px');
    }
});

test('the summary owns the prime breakdown and one-word details use the line header to fold', async ({ page }) => {
    await page.goto('/?lang=en');
    await page.locator('.app-textarea').fill('רביעי');
    await page.getByRole('button', { name: 'Details', exact: true }).click();
    const summary = page.locator('.app-detail-summary');
    const primes = summary.getByRole('button', { name: 'Show or hide prime-value details' });
    const table = summary.getByRole('table');
    if (await primes.getAttribute('aria-expanded') === 'true') await primes.click();
    await primes.click();
    await expect(table).toContainText('179');
    await primes.click();
    await expect(table).toHaveCount(0);
    const line = page.locator('.app-line-card');
    await line.locator('.app-line-disclosure').click();
    await expect(line.getByRole('table')).toBeVisible();
    await expect(line.locator('.app-line-collapse')).toHaveCount(0);
    await line.locator('.app-line-disclosure').click();
    await expect(line.getByRole('table')).toHaveCount(0);
});

test('narrow large-text totals and labels fit their cards, with four equal navigation targets', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 760 });
    await page.goto('/?lang=he');
    await page.locator('.app-textarea').fill(('בראשית ברא אלהים את השמים ואת הארץ ').repeat(150));
    await page.getByRole('button', { name: 'פירוט', exact: true }).click();
    const size = page.locator('.app-text-size-control');
    for (let i = 0; i < 4 && !(await page.locator('#text-size-state').textContent()).startsWith('גודל נוכחי: 175%'); i++) await size.click();
    await expect(page.locator('#text-size-state')).toHaveText(/^גודל נוכחי: 175%/);
    const stats = page.locator('.app-stats-toggle');
    if (await stats.getAttribute('aria-expanded') === 'false') await stats.click();
    await expect(page.locator('.app-stat-value').first()).toBeVisible();
    await expect(page.locator('.summary-number')).toHaveCount(4);
    const fits = await page.locator('.summary-number, .app-stat-label').evaluateAll(labels => labels.every(label => {
        const range = document.createRange();
        range.selectNodeContents(label);
        const card = label.parentElement.getBoundingClientRect();
        return [...range.getClientRects()].every(rect => rect.width === 0 || (rect.left >= card.left - 1 && rect.right <= card.right + 1));
    }));
    expect(fits).toBe(true);
    const widths = await page.locator('.app-view-tab').evaluateAll(tabs => tabs.map(tab => tab.getBoundingClientRect().width));
    expect(Math.max(...widths) - Math.min(...widths)).toBeLessThan(1);
    const title = await page.locator('.app-title').boundingBox();
    const language = await page.locator('.app-top-tools .app-language-switch').boundingBox();
    expect(title.y + title.height).toBeLessThan(language.y);
});

for (const [width, lang] of [[390, 'he'], [1280, 'he'], [1100, 'en']]) {
    test(`mixed-length lines and corpus search at ${width}px in ${lang}`, async ({ page }, testInfo) => {
        await page.setViewportSize({ width, height: 850 });
        await page.goto('/?lang=' + lang);
        const input = page.locator('.app-textarea');
        await input.fill('בני אדם\nאנוש\nבני אלהים\nאלהים');
        const search = page.getByRole('searchbox');
        const editorOffset = () => input.evaluate(node => node.getBoundingClientRect().top
            - node.closest('.app-writing-workspace').getBoundingClientRect().top);
        await expect(page.locator('.app-writing-workspace')).toHaveCSS('padding-inline-start', '0px');
        const beforeSearch = await editorOffset();
        const field = await input.boundingBox();
        const source = await search.boundingBox();
        if (width >= 1024) expect(field.x).toBeGreaterThan(source.x + source.width);
        else expect(source.y).toBeGreaterThan(field.y + field.height);
        await search.fill('בני האלהים');
        await expect(page.locator('.tanakh-search-results mark')).toHaveText(Array(4).fill('בני האלהים'));
        expect(await editorOffset()).toBeCloseTo(beforeSearch, 0);
        await page.locator('.app-writing-workspace').screenshot({ path: testInfo.outputPath('workspace.png') });
        await page.getByRole('button', { name: lang === 'he' ? 'פירוט' : 'Details', exact: true }).click();
        const cards = page.locator('.app-line-card');
        await expect(cards).toHaveCount(4);
        const totals = await cards.locator('.app-line-totals').evaluateAll(nodes => nodes.map(node => {
            const box = node.getBoundingClientRect();
            return [box.left, box.width, box.top - node.closest('.app-line-card').getBoundingClientRect().top];
        }));
        expect(totals).toEqual(Array(4).fill(totals[0]));
        const toggle = cards.first().locator('.app-line-disclosure');
        if (await toggle.getAttribute('aria-expanded') === 'true') await toggle.click();
        await cards.first().locator('.app-line-text').click();
        await expect(toggle).toHaveAttribute('aria-expanded', 'true');
        await expect(cards.first().locator('tbody tr')).toHaveCount(2);
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    });
}
