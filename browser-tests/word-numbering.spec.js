import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import { computeCoreResults } from '../src/core/analysisCore.js';

const text = 'אב ה אב־מם ם\nגד\n\nה אב';
async function open(page, mode = 'aleph-zero', extra = {}) {
    await page.addInitScript((record) => {
        if (!localStorage.getItem('alephEfes:session')) localStorage.setItem('alephEfes:session', JSON.stringify(record));
    }, { version: 2, text, mode, preferences: { view: 'lines' }, ...extra });
    await page.goto('/');
    await expect(page.locator('.app-analysis-results')).toHaveAttribute('aria-busy', 'false');
    await page.getByRole('button', { name: 'פתח הכל', exact: true }).click();
}
const numbers = (line) => line.locator('.research-detail-position');
const choice = (page, start) => page.getByRole('group', { name: 'תחילת מספור המילים' }).getByRole('button', { name: `מ-${start}`, exact: true });
const summaryLetters = (page) => page.locator('.app-stats-grid > div').filter({ has: page.getByText('אותיות', { exact: true }) }).locator('.app-stat-value');

for (const width of [320, 390, 1280]) test(`folded lines and text statistics fit a compact layout at ${width}px`, async ({ page }, testInfo) => {
    await page.setViewportSize({ width, height: 850 });
    await open(page, 'aleph-zero', { text: 'עת ללדת\nועת למות\nעת לטעת' });
    await page.getByRole('button', { name: 'קפל הכל', exact: true }).click();
    const lines = page.locator('.app-line-disclosure');
    await expect(lines.first()).toHaveAttribute('aria-expanded', 'false');
    const first = await lines.nth(0).boundingBox();
    const second = await lines.nth(1).boundingBox();
    expect(second.y - first.y).toBeLessThan(width < 600 ? 145 : 95);
    await expect(page.locator('.app-line-card').first().locator('.app-line-total')).toHaveCount(4);
    await lines.first().scrollIntoViewIfNeeded();
    await page.screenshot({ path: testInfo.outputPath('folded-lines.png') });
    const passage = page.locator('.app-line-text').first();
    await passage.click();
    await expect(lines.first()).toHaveAttribute('aria-expanded', 'true');
    await page.locator('.app-line-totals').first().click();
    await expect(lines.first()).toHaveAttribute('aria-expanded', 'false');
    await lines.first().press('Space');
    await expect(page.locator('.app-line-card').first().locator('tbody tr')).toHaveCount(2);
    await page.getByRole('button', { name: 'נתוני הטקסט', exact: true }).click();
    const grid = page.locator('.app-stats-grid');
    await expect(grid.locator('.app-stat-value')).toHaveCount(7);
    // Allow system fonts to wrap differently. Measure the surplus height in each
    // row after its tallest metric has been given room for its label and value.
    const rowSlack = await grid.evaluate((element, desktop) => {
        if (desktop) {
            const cells = [...element.children];
            const contentHeight = [0, 1, 2].reduce((sum, index) =>
                sum + Math.max(...cells.map(cell => cell.children[index]?.getBoundingClientRect().height || 0)), 0);
            return [element.getBoundingClientRect().height - contentHeight];
        }
        const rows = new Map();
        for (const cell of element.children) {
            const bounds = cell.getBoundingClientRect();
            const [label, value, secondary] = Array.from(cell.children, child => child.getBoundingClientRect().height);
            const inlineValue = getComputedStyle(cell).display === 'grid';
            const content = (inlineValue ? Math.max(label, value) : label + value) + (secondary || 0);
            rows.set(bounds.top, Math.min(rows.get(bounds.top) ?? Infinity, bounds.height - content));
        }
        return [...rows.values()];
    }, width >= 1024);
    expect(rowSlack).toHaveLength(width < 600 ? 4 : 1);
    for (const slack of rowSlack) expect(slack).toBeLessThan(18);
    if (width >= 1024) {
        const valuePositions = await grid.locator('.app-stat-value').evaluateAll(values => values.map(value => value.getBoundingClientRect().top));
        expect(Math.max(...valuePositions) - Math.min(...valuePositions)).toBeLessThan(1);
    }
    expect(await grid.evaluate(el => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
    await page.locator('.app-stats-panel').screenshot({ path: testInfo.outputPath('stats.png') });
});

for (const [width, lang] of [[375, 'he'], [1280, 'en']]) test(`read a full folded passage and collapse from word 511 at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    const passage = [...Array(510).fill('אב'), 'אחרית'].join(' ');
    await page.goto('/?lang=' + lang);
    await page.locator('.app-textarea').fill('אור אור\n' + passage + '\nשלום');
    await page.getByRole('button', { name: lang === 'he' ? 'פירוט' : 'Details', exact: true }).click();
    const cards = page.locator('.app-line-card');
    const card = cards.nth(1), header = card.locator('.app-line-disclosure');
    if (await header.getAttribute('aria-expanded') === 'true') await header.click();
    const paragraph = card.locator('.app-line-text');
    await expect(paragraph).toHaveText(passage);
    await expect(header).toHaveAccessibleDescription(lang === 'he' ? '511 מילים, 1025 אותיות' : '511 words, 1025 letters');
    const readable = await paragraph.evaluate(p => {
        const last = document.createRange();
        last.setStart(p.firstChild, p.textContent.lastIndexOf('אחרית'));
        last.setEnd(p.firstChild, p.textContent.length);
        const box = p.getBoundingClientRect(), word = last.getBoundingClientRect();
        return word.top > box.top + 20 && word.bottom <= box.bottom + 1 && word.left >= box.left - 1 && word.right <= box.right + 1;
    });
    expect(readable).toBe(true);
    const neighbor = cards.first().locator('.app-line-disclosure');
    if (await neighbor.getAttribute('aria-expanded') === 'false') await neighbor.click();
    await header.click();
    await expect(card.locator('tbody tr')).toHaveCount(511);
    const footer = card.getByRole('button', { name: lang === 'he' ? 'קפל שורה 2' : 'Collapse line 2', exact: true });
    await footer.focus();
    await footer.press('Enter');
    await expect(header).toHaveAttribute('aria-expanded', 'false');
    await expect(header).toBeFocused();
    await expect(header).toBeInViewport();
    expect(await header.evaluate(el => {
        const r = el.getBoundingClientRect();
        return el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
    })).toBe(true);
    await expect(card.locator('tbody')).toHaveCount(0);
    await expect(cards.first().locator('.app-line-disclosure')).toHaveAttribute('aria-expanded', 'true');
});

for (const mode of ['aleph-zero', 'aleph-one']) test(`line letter counts use every canonical occurrence before filtering (${mode})`, async ({ page }) => {
    const passage = 'אָב ה אב־מם ם ך\nא\n\nבית שן';
    await open(page, mode, { text: passage });
    const counts = page.locator('.app-line-counts');
    await page.getByRole('button', { name: 'נתוני הטקסט', exact: true }).click();
    await expect(summaryLetters(page)).toHaveText('15');
    await expect(counts).toHaveText(['6 מילים, 9 אותיות', 'מילה אחת, אות אחת', '2 מילים, 5 אותיות']);
    // A standalone א is one letter even when its numerical value is zero.
    await expect(counts.nth(1)).toBeVisible();
    await choice(page, 0).click();
    await page.getByRole('button', { name: 'קפל הכל', exact: true }).click();
    await expect(counts).toHaveText(['6 מילים, 9 אותיות', 'מילה אחת, אות אחת', '2 מילים, 5 אותיות']);
    await page.getByRole('button', { name: 'פתח הכל', exact: true }).click();
    await page.getByRole('button', { name: 'עשרות', exact: true }).click();
    const dr = computeCoreResults(passage, mode).wordDataMap.get('ה').dr;
    await page.getByRole('button', { name: `ש"ד ${dr}`, exact: true }).click();
    await expect(counts.first()).toHaveText('6 מילים, 9 אותיות');
    await expect(summaryLetters(page)).toHaveText('15');
    await expect(page.locator('.app-line-card').first().locator('tbody tr')).toHaveCount(1);
    await page.getByRole('textbox', { name: 'טקסט לניתוח', exact: true }).fill('א־ב');
    await expect(page.locator('.app-analysis-results')).toHaveAttribute('aria-busy', 'false');
    await expect(counts).toHaveText(['2 מילים, 2 אותיות']);
    await expect(summaryLetters(page)).toHaveText('2');
});

for (const mode of ['aleph-zero', 'aleph-one']) test(`Tanakh letter counts agree across book, section, range and analysis (${mode})`, async ({ page }) => {
    await open(page, mode);
    const sections = JSON.parse(fs.readFileSync('public/corpus/books/genesis.json', 'utf8')).sections;
    const letters = (items) => items.map((section) => (section.calculationText.match(/[א-ת]/g) || []).length);
    const sum = (items) => letters(items).reduce((total, count) => total + count, 0);
    await page.getByRole('button', { name: 'פתח תנ״ך', exact: true }).click();
    const count = page.locator('.tanakh-letter-count dd');
    await expect(count).toHaveText(sum(sections).toLocaleString('he-IL'));
    await page.getByRole('button', { name: 'פרשיה אחת', exact: true }).click();
    await page.locator('#tanakh-section').selectOption('2');
    await expect(count).toHaveText(sum(sections.slice(1, 2)).toLocaleString('he-IL'));
    await page.getByRole('button', { name: 'טווח פרשיות', exact: true }).click();
    await page.locator('#tanakh-range-end').selectOption('3');
    await expect(count).toHaveText(sum(sections.slice(1, 3)).toLocaleString('he-IL'));
    await page.locator('.tanakh-actions').getByRole('button', { name: /^נתח/ }).click();
    await expect(page.locator('.app-analysis-results')).toHaveAttribute('aria-busy', 'false');
    await page.getByRole('button', { name: 'נתוני הטקסט', exact: true }).click();
    await expect(summaryLetters(page)).toHaveText(String(sum(sections.slice(1, 3))));
    await expect(page.locator('.app-line-counts')).toHaveText(sections.slice(1, 3).map(section => `${section.wordCount} מילים, ${letters([section])[0]} אותיות`));
});

for (const mode of ['aleph-zero', 'aleph-one']) test(`line word numbering preserves original occurrences and mode (${mode})`, async ({ page }) => {
    await open(page, mode);
    const lines = page.locator('.app-line-card');
    await expect(numbers(lines.nth(0))).toHaveText(['1', '2', '3', '4', '5']);
    await expect(numbers(lines.nth(1))).toHaveCount(0);
    await expect(numbers(lines.nth(2))).toHaveText(['1', '2']);
    const totals = await page.locator('.app-line-totals').allTextContents();
    await choice(page, 0).focus(); await page.keyboard.press('Enter');
    await expect(choice(page, 0)).toHaveAttribute('aria-pressed', 'true');
    await expect(numbers(lines.nth(0))).toHaveText(['0', '1', '2', '3', '4']);
    await expect(numbers(lines.nth(2))).toHaveText(['0', '1']);
    expect(await page.locator('.app-line-totals').allTextContents()).toEqual(totals);
    await expect(page.getByRole('button', { name: mode === 'aleph-zero' ? 'א=0' : 'א=1', exact: true })).toHaveAttribute('aria-pressed', 'true');

    // The third token is the second occurrence of אב; the inspector retains its canonical one-based position.
    const trigger = lines.nth(0).getByRole('button', { name: 'בדוק מילה אב', exact: true }).nth(1);
    await trigger.click();
    await expect(page.getByRole('dialog').locator('.research-position')).toContainText('מילה 3 מתוך 5');
    await page.keyboard.press('Escape'); await expect(trigger).toBeFocused();
    await page.getByRole('button', { name: 'מילים', exact: true }).click();
    await expect(page.locator('.app-word-table .research-detail-position')).toHaveCount(0);
    await page.getByRole('button', { name: 'שורות', exact: true }).click();
    await expect(choice(page, 0)).toHaveAttribute('aria-pressed', 'true');
    await page.reload();
    await expect(page.locator('.app-analysis-results')).toHaveAttribute('aria-busy', 'false');
    await expect(choice(page, 0)).toHaveAttribute('aria-pressed', 'true');
    await page.getByRole('button', { name: 'פתח הכל', exact: true }).click();
    await expect(numbers(lines.nth(0))).toHaveText(['0', '1', '2', '3', '4']);

    await page.locator('.app-stats-toggle').click();
    const dr = computeCoreResults(text, mode).wordDataMap.get('ה').dr;
    await page.getByRole('button', { name: `ש"ד ${dr}`, exact: true }).click();
    await expect(numbers(lines.first())).toHaveText(['1']);
    await expect(numbers(lines.last())).toHaveText(['0']);
    await choice(page, 1).click();
    await expect(numbers(lines.first())).toHaveText(['2']);
    await expect(numbers(lines.last())).toHaveText(['1']);
});

test('MAM section numbering uses every original token and keeps research source positions', async ({ page }) => {
    const section = JSON.parse(fs.readFileSync('public/corpus/books/genesis.json', 'utf8')).sections[0];
    await open(page, 'aleph-one', { text: section.calculationText, corpusSelection: { bookSlug: 'genesis', bookName: 'בראשית', scope: 'section', startSectionOrdinal: 1, endSectionOrdinal: 1, sectionCount: 1 } });
    const line = page.locator('.app-line-card').first();
    const count = computeCoreResults(section.calculationText, 'aleph-one').totalWordCount;
    await expect(numbers(line)).toHaveText(Array.from({ length: count }, (_, index) => String(index + 1)));
    await choice(page, 0).click();
    await expect(numbers(line)).toHaveText(Array.from({ length: count }, (_, index) => String(index)));
    await line.getByRole('button', { name: 'בדוק מילה בראשית', exact: true }).click();
    await expect(page.getByRole('dialog').locator('.research-position')).toContainText(`מילה 1 מתוך ${count}`);
    await expect(page.getByRole('dialog').locator('.research-unit-source')).toContainText('genesis-0001');
});

for (const theme of ['light', 'dark']) for (const size of [{ width: 320, height: 740 }, { width: 390, height: 844 }, { width: 844, height: 390 }, { width: 1440, height: 1000 }]) {
    test(`word numbering layout: ${theme} ${size.width}`, async ({ page }, testInfo) => {
        await page.setViewportSize(size); await page.emulateMedia({ colorScheme: theme });
        await page.addInitScript((theme) => localStorage.setItem('alephThemeMode', theme), theme);
        await open(page);
        await page.getByRole('button', { name: 'נתוני הטקסט', exact: true }).click();
        await expect(summaryLetters(page)).toHaveText('13');
        await page.locator('.app-stats-panel').screenshot({ path: testInfo.outputPath('letter-summary.png') });
        await choice(page, 0).click();
        await page.locator('.research-detail-controls').evaluate((element) => scrollTo({ top: element.getBoundingClientRect().top + scrollY - 85, behavior: 'instant' }));
        await page.screenshot({ path: testInfo.outputPath('word-numbering.png') });
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
        expect(await page.locator('.research-detail-word').evaluateAll((words) => words.every((element) => {
            const boxes = [...element.children].map((child) => child.getBoundingClientRect());
            return boxes.every((box, index) => boxes.slice(index + 1).every((other) => Math.min(box.right, other.right) <= Math.max(box.left, other.left)));
        }))).toBe(true);
        await page.evaluate(() => document.documentElement.style.fontSize = '24px');
        await choice(page, 0).scrollIntoViewIfNeeded();
        await page.screenshot({ path: testInfo.outputPath('word-numbering-enlarged.png') });
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
    });
}
