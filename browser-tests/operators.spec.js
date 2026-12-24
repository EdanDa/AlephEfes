import { test, expect } from '@playwright/test';
import fs from 'node:fs';
async function open(page, { text = 'אב אב ה', mode = 'aleph-zero', selection = null, url = '/' } = {}) {
    await page.addInitScript((record) => localStorage.setItem('alephEfes:session', JSON.stringify(record)), { version: 2, text, mode, corpusSelection: selection });
    await page.goto(url); await expect(page.locator('.app-analysis-results')).toHaveAttribute('aria-busy', 'false');
}
for (const language of ['he', 'en']) test(`Esther research findings and their selected occurrence (${language})`, async ({ page }) => {
    const section = JSON.parse(fs.readFileSync('public/corpus/books/esther.json', 'utf8')).sections[32];
    const selection = { bookSlug: 'esther', bookName: 'אסתר', scope: 'section', startSectionOrdinal: 33, endSectionOrdinal: 33, sectionCount: 1 };
    await open(page, { text: section.calculationText, selection, url: `/?lang=${language}` });
    const hebrew = language === 'he';
    const title = hebrew ? 'מחקר' : 'Research';
    await page.getByRole('button', { name: title, exact: true }).click();
    await page.getByRole('button', { name: hebrew ? 'ניתוח עצמאי' : 'Independent analysis', exact: true }).click();
    const explorer = page.getByRole('region', { name: title, exact: true });
    await explorer.getByRole('textbox', { name: hebrew ? 'נוסחת האופרטור' : 'Operator formula', exact: true }).fill('U = W');
    await explorer.getByRole('combobox', { name: hebrew ? 'תחום החיפוש' : 'Search scope', exact: true }).selectOption(hebrew ? 'corpus' : 'passage');
    await explorer.getByLabel(hebrew ? 'כתיב מדויק (רשות)' : 'Exact spelling (optional)').fill('נפשם');
    await explorer.getByRole('button', { name: hebrew ? 'חפש התאמות' : 'Find matches' }).click();
    await expect(explorer.getByRole('status')).toContainText(hebrew ? '1 מתוך 4039' : '1 of 1', { timeout: 30_000 });
    if (hebrew) await expect(explorer).toContainText('לפני בדיקת הנוסחה: 36');
    await explorer.locator('.operator-results button').click();
    await expect(explorer.locator('.research-current')).toContainText('נפשם');
    await explorer.getByRole('button', { name: hebrew ? 'חזרה לתוצאות' : 'Back to results' }).click();
    await expect(explorer.locator('.operator-results button')).toHaveCount(1);
});
test('compound queries, mirrored pairs, saved results and an empty search', async ({ page }) => {
    await open(page, { text: 'ג א ג', mode: 'aleph-one', url: '/?lang=en' });
    const launch = page.getByRole('button', { name: 'Research', exact: true });
    await launch.click();
    await page.getByRole('button', { name: 'Independent analysis', exact: true }).click();
    const view = page.getByRole('region', { name: 'Research', exact: true });
    const select = (name) => view.getByRole('combobox', { name, exact: true });
    const find = view.getByRole('button', { name: 'Find matches' });
    await select('Search scope').selectOption('passage');
    await select('Evaluate for').selectOption('mirror');
    const formula = view.getByRole('textbox', { name: 'Operator formula' });
    await formula.fill('form = b.form');
    await find.click();
    await view.locator('.operator-results button').click();
    await expect(view.locator('.research-current')).toHaveCount(2);
    await view.getByRole('button', { name: 'Back to results' }).click();
    await select('Evaluate for').selectOption('word');
    await formula.fill('(U + 2 * pos) % 4 = 1 and pos > 2');
    await find.click();
    await expect(view.getByRole('status')).toContainText('Matches: 1.');
    await expect(view.locator('.operator-results')).toContainText('Word 3');
    await page.getByRole('button', { name: 'Groups', exact: true }).click(); await launch.click();
    await expect(view.locator('.operator-results')).toContainText('Word 3');
    await formula.fill('pos = W + 1');
    await find.click();
    await expect(view.getByRole('status')).toContainText('Matches: 0. Matching units: 0 of 1');
});
test('failed book searches can be retried and changing the scope discards a pending search', async ({ page }) => {
    await open(page, { text: 'ג א ג', mode: 'aleph-one', url: '/?lang=en' });
    await page.getByRole('button', { name: 'Research', exact: true }).click();
    await page.getByRole('button', { name: 'Independent analysis', exact: true }).click();
    const view = page.getByRole('region', { name: 'Research', exact: true });
    const scope = view.getByRole('combobox', { name: 'Search scope' });
    await view.getByRole('textbox', { name: 'Operator formula' }).fill('U = W');
    await scope.selectOption('esther');
    await page.route('**/corpus/books/esther.json', route => route.abort(), { times: 1 });
    const find = view.getByRole('button', { name: 'Find matches' });
    await find.click();
    await expect(view.getByRole('alert')).toBeVisible();
    await expect(view.locator('.operator-results')).toHaveCount(0);
    let release;
    const pause = new Promise(resolve => { release = resolve; });
    await page.route('**/corpus/books/esther.json', async route => { await pause; await route.continue(); }, { times: 1 });
    const request = page.waitForRequest('**/corpus/books/esther.json');
    await find.click(); await request;
    await scope.selectOption('passage');
    await find.click();
    await expect(view.getByRole('status')).toContainText('1 of 1 searched');
    release();
    await scope.selectOption('esther'); await find.click();
    await expect(view.getByRole('status')).toContainText('of 34 searched');
});
test('Research opens with a blank formula and can reload a user-saved definition', async ({ page }) => {
    await page.goto('/?lang=en');
    const tab = page.getByRole('button', { name: 'Research', exact: true });
    await tab.click();
    await page.getByRole('button', { name: 'Independent analysis', exact: true }).click();
    const panel = page.getByRole('region', { name: 'Research', exact: true });
    const formula = panel.getByRole('textbox', { name: 'Operator formula' });
    await expect(formula).toHaveValue('');
    await panel.getByRole('combobox', { name: 'Insert a measure' }).selectOption('U');
    await expect(formula).toHaveValue('U ');
    await panel.getByRole('button', { name: 'Find matches' }).click();
    await expect(panel.getByRole('alert')).toContainText('comparison');
    const custom = '(U + pos) % 7 = 2 or form = "נפשם"';
    await formula.fill(custom);
    await panel.getByText('My operators', { exact: true }).click();
    await panel.getByLabel('Name this definition').fill('My test');
    await panel.getByRole('button', { name: 'Save definition' }).click();
    await expect(panel).toContainText('Operator saved');
    await page.reload();
    await expect(tab).toHaveAttribute('aria-pressed', 'true');
    await page.getByRole('button', { name: 'Independent analysis', exact: true }).click();
    await panel.getByText('My operators', { exact: true }).click();
    await panel.getByRole('combobox', { name: 'Load a saved definition' }).selectOption('My test');
    await expect(formula).toHaveValue(custom);
});
test('catalog rules can be edited and whole-unit results count the unit once', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 740 });
    await open(page, { text: 'ב אא', mode: 'aleph-one', url: '/?lang=en' });
    await page.getByRole('button', { name: 'Research', exact: true }).click();
    await page.getByRole('button', { name: 'Independent analysis', exact: true }).click();
    const panel = page.getByRole('region', { name: 'Research' });
    const rules = panel.getByRole('combobox', { name: 'Choose a rule' });
    await rules.click();
    const choices = panel.getByRole('listbox', { name: 'Choose a rule' });
    await expect(choices.getByRole('option')).toHaveCount(26);
    await rules.fill('distance between');
    await rules.press('Enter');
    await expect(panel.getByLabel('Evaluate for')).toHaveValue('repeat');
    await rules.fill('unit has a match');
    await choices.getByRole('option').click();
    await expect(panel.getByLabel('Evaluate for')).toHaveValue('unit');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
    const formula = panel.getByLabel('Operator formula');
    await expect(formula).toHaveValue(/count\(U = W/);
    await formula.fill('count(U = W) = 2');
    await expect(rules).toHaveValue('Custom formula');
    await panel.getByLabel('Search scope').selectOption('passage');
    await panel.getByRole('button', { name: 'Find matches' }).click();
    await expect(panel.getByRole('status')).toContainText('Matches: 1. Matching units: 1 of 1');
    await panel.locator('.operator-results button').click();
    await expect(panel.locator('.research-current')).toHaveCount(2);
    await panel.getByText('Occurrences by condition', { exact: true }).click();
    await expect(panel.locator('.research-evidence')).toContainText('Condition 1');
    await expect(panel.locator('.research-current .research-word-note')).toHaveText([/Condition 1.*U=2/, /Condition 1.*U=2/]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
});

test('Research opens in the original document without another UI bundle', async ({ page }) => {
    await open(page, { url: '/?lang=en' });
    await page.evaluate(() => { window.researchDocumentMarker = 'original'; });
    await page.route('**/assets/*.js', route => route.abort());
    await page.getByRole('button', { name: 'Research', exact: true }).click();
    await page.getByRole('button', { name: 'Independent analysis', exact: true }).click();
    await expect(page.getByLabel('Operator formula')).toBeVisible();
    expect(await page.evaluate(() => window.researchDocumentMarker)).toBe('original');
});

test('Genesis results show each witness and open the chosen occurrence', async ({ page }) => {
    await open(page, { url: '/?lang=en' });
    await page.getByRole('button', { name: 'Research', exact: true }).click();
    await page.getByRole('button', { name: 'Independent analysis', exact: true }).click();
    const region = page.getByRole('region', { name: 'Research' });
    await region.getByLabel('Search scope').selectOption('genesis');
    await region.getByLabel('Operator formula').fill('U = W or T = W or H = W');
    await region.getByRole('button', { name: 'Find matches' }).click();
    const section = region.locator('.operator-results li').filter({ has: page.getByRole('button', { name: /חמישי.*Word 57/ }) }).first();
    await expect(section).toContainText('Matching word occurrences: 2');
    await expect(section.getByRole('button')).toHaveCount(2);
    await expect(section).toContainText('השמים');
    await section.getByRole('button', { name: /חמישי/ }).click();
    await expect(region.locator('.research-current')).toContainText('חמישי');
    await expect(region).toContainText('2 / 2');
});

test('a longer section opens the first remaining occurrence after the preview', async ({ page }) => {
    await open(page, { text: 'אב אב אב אב אב אב אב', url: '/?lang=en' });
    await page.getByRole('button', { name: 'Research', exact: true }).click();
    await page.getByRole('button', { name: 'Independent analysis', exact: true }).click();
    const region = page.getByRole('region', { name: 'Research' });
    await region.getByLabel('Search scope').selectOption('passage');
    await region.getByLabel('Operator formula').fill('pos > 0');
    await region.getByRole('button', { name: 'Find matches' }).click();
    await expect(region.locator('.operator-results')).toContainText('Matching word occurrences: 7');
    await region.getByRole('button', { name: 'More matches: 2' }).click();
    await expect(region.locator('.operator-hit')).toContainText('Word 6');
    await region.getByRole('button', { name: 'Next', exact: true }).click();
    await expect(region.locator('.operator-hit')).toContainText('Word 7');
});

test('comparison keeps the editor mapping and distinguishes Eve from living under א=1', async ({ page }) => {
    await open(page, { text: 'חוה חי', url: '/?lang=en' });
    await page.getByRole('button', { name: 'Research', exact: true }).click();
    await page.getByRole('button', { name: 'Independent analysis', exact: true }).click();
    const view = page.getByRole('region', { name: 'Research' });
    await view.getByRole('button', { name: 'Compare mappings' }).click();
    const table = view.getByRole('table', { name: 'Compare mappings' });
    for (const [label, values] of [['Text totals', [32, 37, 27]], ['חוה', [16, 19, 13]], ['חי', [16, 18, 14]]]) {
        const group = table.locator('tbody').filter({ has: page.getByText(label, { exact: true }) });
        const readings = group.getByRole('row');
        for (let i = 0; i < values.length; i++) await expect(readings.nth(i + 1).getByRole('cell').first()).toHaveText(String(values[i]));
    }
    await view.getByLabel('Filter by spelling').fill('חי');
    await expect(table.locator('tbody')).toHaveCount(2);
    await view.getByRole('button', { name: 'Research rules' }).click();
    await view.getByLabel('Operator formula').fill('U = 16');
    await view.getByLabel('Search scope').selectOption('passage');
    await view.getByLabel('Calculation mode').selectOption('all');
    await view.getByRole('button', { name: 'Find matches' }).click();
    const modes = view.getByRole('group', { name: 'Compare mappings' });
    await expect(modes.getByRole('button')).toHaveCount(3);
    await expect(modes.getByRole('button').first()).toContainText('Matches: 2');
    await modes.getByRole('button').last().click();
    await expect(view.getByRole('status')).toContainText('Matches: 0.');
    await expect(page.getByRole('button', { name: 'א=0', exact: true })).toHaveAttribute('aria-pressed', 'true');
});

test('an equally spaced repeat highlights all three witnesses in the passage', async ({ page }) => {
    await open(page, { text: 'א ב א ג א', url: '/?lang=en' });
    await page.getByRole('button', { name: 'Research', exact: true }).click();
    await page.getByRole('button', { name: 'Independent analysis', exact: true }).click();
    const view = page.getByRole('region', { name: 'Research' });
    await view.getByLabel('Operator formula').fill('prevGap = nextGap');
    await view.getByLabel('Search scope').selectOption('passage');
    await view.getByRole('button', { name: 'Find matches' }).click();
    await view.locator('.operator-results button').click();
    await expect(view.locator('.research-current')).toHaveCount(3);
    expect(await view.locator('.research-current').evaluateAll(tokens => tokens.map(token => token.dataset.wordPosition))).toEqual(['1', '3', '5']);
});

test('the Eve worked example counts inflections and shows its three Genesis witnesses', async ({ page }) => {
    await open(page, { url: '/?lang=en' });
    await page.getByRole('button', { name: 'Research', exact: true }).click();
    await page.getByRole('button', { name: 'Independent analysis', exact: true }).click();
    const view = page.getByRole('region', { name: 'Research' });
    await view.getByRole('combobox', { name: 'Choose a rule' }).fill('naming of Eve');
    await expect(view.getByRole('listbox', { name: 'Choose a rule' }).getByRole('option')).toHaveCount(0);
    await view.getByRole('combobox', { name: 'Choose a rule' }).press('Escape');
    await view.getByText('Worked example', { exact: true }).click();
    await view.getByRole('button', { name: 'The naming of Eve', exact: true }).click();
    await expect(view.getByLabel('Search scope')).toHaveValue('genesis');
    await view.getByLabel('Calculation mode').selectOption('both');
    await view.getByRole('button', { name: 'Find matches' }).click();
    const modes = view.getByRole('group', { name: 'Compare mappings' });
    await expect(modes.getByRole('button').first()).toContainText('Matches: 1');
    await expect(modes.getByRole('button').last()).toContainText('Matches: 0');
    await view.locator('.operator-results button').click();
    await view.getByText('Occurrences by condition', { exact: true }).click();
    await expect(view.locator('.research-evidence li')).toHaveText([
        /Occurrence 16 of אשה.*אשתו \(52\)/, /חוה with Units value 16.*חוה \(53\)/, /חי with Units value 16.*חי \(59\)/,
    ]);
    await view.getByText('Section 9 in the book · 16 words', { exact: true }).click();
    await expect(view.locator('details[open]').filter({ hasText: 'Section 9 in the book' })).toContainText('אל האשה אמר הרבה ארבה');
    await view.getByRole('button', { name: 'Back to results' }).click();
    await view.getByLabel('Search scope').selectOption('passage');
    await view.getByRole('button', { name: 'Find matches' }).click();
    await expect(view.getByRole('alert')).toContainText('choose a book');
});

for (const [lang, width] of [['he', 390], ['en', 1100]]) {
    test('word and letter evidence stays attached to the right words in ' + lang, async ({ page }) => {
        const hebrew = lang === 'he';
        await page.setViewportSize({ width, height: 820 });
        await open(page, { text: 'ב אב', mode: 'aleph-one', url: '/?lang=' + lang });
        await page.getByRole('button', { name: hebrew ? 'מחקר' : 'Research', exact: true }).click();
        await page.getByRole('button', { name: hebrew ? 'ניתוח עצמאי' : 'Independent analysis', exact: true }).click();
        const panel = page.getByRole('region', { name: hebrew ? 'מחקר' : 'Research' });
        const title = hebrew ? 'ספירת מילים ואותיות' : 'Word and letter counts';
        await panel.getByRole('combobox', { name: hebrew ? 'בחירת כלל' : 'Choose a rule' }).fill(title);
        await panel.getByRole('option', { name: title, exact: true }).click();
        await panel.getByLabel(hebrew ? 'תחום החיפוש' : 'Search scope').selectOption('passage');
        await panel.getByRole('button', { name: hebrew ? 'חפש התאמות' : 'Find matches' }).click();
        const row = panel.locator('.operator-results button');
        await expect(row).toContainText('אב');
        await expect(row).not.toContainText('count(');
        await row.click();
        const notes = panel.locator('.research-word-note');
        await expect(notes).toHaveText(hebrew ? [/מספר המילים.*יחידות.*2/, /מספר האותיות.*יחידות.*3/]
            : [/Word count.*Units.*2/, /Letter count.*Units.*3/]);
        await panel.screenshot({ path: test.info().outputPath('match-details.png') });
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
    });
}
