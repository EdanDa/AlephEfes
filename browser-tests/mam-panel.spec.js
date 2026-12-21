import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';

const read = file => JSON.parse(readFileSync('public/corpus/' + file, 'utf8'));
const manifest = read('manifest.json');
const genesis = read('books/genesis.json').sections;
const units = manifest.divisions.flatMap(d => d.books).flatMap(book =>
    Array.from({ length: book.sections }, (_, i) => ({
        id: book.slug + '-' + String(i + 1).padStart(4, '0'),
        text: book.slug === 'genesis' ? genesis[i].calculationText : 'א',
    })));

function fixture(title, mismatch = false) {
    const claim = { body: 'טקסט מקומי', method: 'שיטה', limit: 'סייג', credit: 'ייחוס' };
    const payload = {
        edition: 'mam-reader-1',
        units: mismatch ? [{ ...units[0], text: 'שונה' }, ...units.slice(1)] : units,
        claims: {
            A: { ...claim, key: 'A', title, units: [0, 1], points: { 0: [1], 1: [3] } },
            B: { ...claim, key: 'B', title: 'ממצא שני', units: [1], points: { 1: [1] } },
            C: { ...claim, key: 'C', title: 'מקרה נוסף', units: [2], points: { 2: [1] } },
        },
        edges: [['A', 'B', 'בדיקה', 'סיבה לקשר']],
    };
    return '<img src="/private-test"><script>window.fileRan=true</script><script type="application/json" id="data">' +
        JSON.stringify(payload) + '</script>';
}

async function openReader(page, lang = 'he') {
    await page.goto('/?lang=' + lang);
    await page.locator('#tanakh-search').fill('בראשית ברא');
    await page.locator('.tanakh-search-results button').first().click();
    await page.locator('.mam-panel > button').click();
}

for (const lang of ['he', 'en']) {
    test(`bundled MAM findings open the exact word in another section (${lang})`, async ({ page }) => {
        const he = lang === 'he';
        await page.addInitScript(() => {
            window.showOpenFilePicker = () => { throw new Error('No files required'); };
        });
        await openReader(page, lang);
        const panel = page.locator('.mam-panel');
        await expect(panel.locator('.mam-edition')).toContainText(he ? 'ממצאים לפי נוסח MAM' : 'Findings in the MAM text');
        await page.locator('#tanakh-section').selectOption('47');
        await expect(panel.locator('.mam-edition strong')).toContainText(he ? 'בראשית 47' : 'Genesis 47');
        await panel.getByRole('button', { name: he ? /^בכמה פרשיות/ : /^Across sections/ }).click();
        const filter = panel.getByRole('searchbox');
        await filter.fill('שמך 50');
        await panel.locator('.mam-list button').filter({ hasText: 'מול ״שמך״ במילה 14' }).click();
        const title = '״אני״ מול ״שמך״ במילה 14 ובאות 50';
        await expect(panel.locator('h3')).toHaveText(title);
        await expect(panel.locator('.mam-here')).toContainText(he ? 'בראשית 47' : 'Genesis 47');
        await expect(panel.locator('.mam-passages')).not.toContainText(/[\u0591-\u05bd\u05bf\u05c1\u05c2\u05c7]/u);
        await panel.getByRole('button', { name: he ? 'הצג את שמך במילה 14 · בראשית 68' : 'Show שמך at word 14 · Genesis 68' }).click();
        await expect(page.locator('#tanakh-section')).toHaveValue('68');
        await expect(page.locator('.tanakh-preview mark')).toHaveText('שמך');
        await expect(panel.locator('h3')).toHaveText(title);
        await expect(panel.locator('.mam-here')).toContainText(he ? 'בראשית 68' : 'Genesis 68');
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    });
}

test('local map reads inert JSON only, scopes findings by section and follows links', async ({ page }) => {
    await page.addInitScript(() => { window.showOpenFilePicker = undefined; });
    const requests = [];
    page.on('request', request => requests.push(request.url()));
    await openReader(page);
    const panel = page.locator('.mam-panel');
    const choose = html => panel.locator('input[type=file]').setInputFiles({
        name: 'MAM.html', mimeType: 'text/html', buffer: Buffer.from(html),
    });
    await choose('<html>wrong file</html>');
    await expect(panel.getByRole('alert')).toBeVisible();
    await choose(fixture('טיוטה').replace('mam-reader-1', 'old'));
    await expect(panel.getByRole('alert')).toContainText('מהדורת ממצאים');
    await expect(panel.locator('.mam-edition')).toContainText('ממצאים לפי נוסח MAM');
    await expect(panel.locator('article').filter({ hasText: 'טיוטה' })).toHaveCount(0);
    await choose(fixture('ממצא ראשון', true));
    await expect(panel.getByRole('alert')).toContainText('כתיב');
    await expect(panel.locator('article')).toHaveCount(0);
    await choose(fixture('ממצא ראשון'));
    await expect(panel.locator('.mam-list button')).toHaveCount(1);
    await expect(panel.locator('h3')).toHaveText('ממצא ראשון');
    await expect(panel.locator('mark')).toHaveText(['בראשית', 'יהי']);
    await expect(panel.locator('article')).not.toContainText(/שיטה|ייחוס|סיבה לקשר/);
    await panel.getByRole('button', { name: 'בכמה פרשיות (1)' }).click();
    await expect(panel.locator('.mam-list button')).toHaveCount(1);
    await panel.getByRole('button', { name: 'כל המקרים (3)' }).click();
    const filter = panel.getByRole('searchbox');
    await filter.fill('מקרה נוסף');
    await expect(panel.locator('h3')).toHaveText('מקרה נוסף');
    await filter.fill('לאנמצא');
    await expect(panel.locator('article')).toHaveCount(0);
    await panel.locator('.mam-filters button').first().click();
    await panel.locator('summary').last().click();
    await expect(panel.locator('.mam-link')).toContainText('ממצא שני');
    await panel.locator('.mam-link button').click();
    await expect(panel.locator('.mam-list button')).toHaveCount(3);
    await expect(panel.locator('h3')).toHaveText('ממצא שני');
    await panel.getByRole('button', { name: 'בראשית 2', exact: true }).click();
    await expect(page.locator('#tanakh-section')).toHaveValue('2');
    await expect(panel.locator('.mam-list button')).toHaveCount(2);
    await expect(panel.locator('h3')).toHaveText('ממצא שני');
    expect(await page.evaluate(() => window.fileRan)).toBeUndefined();
    expect(requests.some(url => url.includes('private-test') || url.includes('MAM.html'))).toBe(false);
    await page.getByRole('button', { name: 'טווח פרשיות', exact: true }).click();
    await page.locator('#tanakh-range-start').selectOption('1');
    await expect(panel.locator('.mam-list button')).toHaveCount(2);
    await expect(panel.locator('button[aria-controls="mam-local"]')).toContainText('(2)');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

test('a remembered file refreshes on focus, tolerates partial writes and can be disconnected', async ({ page }) => {
    await page.addInitScript(() => {
        window.showOpenFilePicker = async () => [await (await navigator.storage.getDirectory()).getFileHandle('MAM.html')];
    });
    await openReader(page);
    const panel = page.locator('.mam-panel');
    const write = value => page.evaluate(async html => {
        const handle = await (await navigator.storage.getDirectory()).getFileHandle('MAM.html', { create: true });
        const output = await handle.createWritable();
        await output.write(html);
        await output.close();
        window.dispatchEvent(new Event('focus'));
    }, value);
    await write(fixture('לפני'));
    await panel.getByText('חבר את MAM.html').click();
    await expect(panel.locator('h3')).toHaveText('לפני');
    await write('<html>');
    await expect(panel.getByRole('alert')).toContainText('האחרונה');
    await expect(panel.locator('h3')).toHaveText('לפני');
    await write(fixture('אחרי עדכון'));
    await expect(panel.locator('h3')).toHaveText('אחרי עדכון');
    await expect(panel.getByRole('alert')).toHaveCount(0);
    await openReader(page);
    await expect(panel.locator('h3')).toHaveText('אחרי עדכון');
    await panel.getByText('קובץ המפה').click();
    await panel.getByText('נתק מפה').click();
    await expect(panel.locator('.mam-edition')).toContainText('ממצאים לפי נוסח MAM');
    await expect(panel.locator('article').filter({ hasText: 'אחרי עדכון' })).toHaveCount(0);
    await openReader(page);
    await expect(panel.getByText('חבר את MAM.html')).toBeVisible();
    await expect(panel.locator('.mam-edition')).toContainText('ממצאים לפי נוסח MAM');
    await expect(panel.locator('article').filter({ hasText: 'אחרי עדכון' })).toHaveCount(0);
});

test('shared finding opens the checked word and all occurrences stay available by book', async ({ page }) => {
    await page.goto('/?mam=URIAH125.samuel-0247.36');
    const panel = page.locator('.mam-panel');
    await expect(page.locator('.tanakh-preview mark')).toHaveText('אשת');
    await expect(panel.locator('h3')).toContainText('אשת אוריה החתי מול אשת אוריה לדוד');
    await expect(panel.locator('.mam-permalink')).toHaveAttribute('href', '?mam=URIAH125.samuel-0247.36');
    await page.getByRole('button', { name: 'חזרה לממצא' }).click();
    await panel.getByRole('button', { name: 'מופעי וירא לפי ספר' }).click();
    await expect(panel.locator('.mam-list button')).toHaveCount(20);
    await panel.locator('.mam-list button').filter({ hasText: 'וירא · בראשית' }).click();
    await expect(panel.locator('.mam-quote')).toHaveCount(51);
    await panel.getByRole('button', { name: 'הצג את וירא במילה 426 · בראשית 64' }).click();
    await expect(page.locator('.tanakh-preview mark')).toHaveText('וירא');
    await expect(panel.locator('.mam-here .mam-quote')).toHaveCount(3);
    await expect(panel.locator('.mam-here .mam-quote').last()).toContainText('171 מהסוף');
    await expect(panel.locator('.mam-here .mam-quote').last()).toContainText('אות 1831');
    await expect(panel.locator('h3')).toContainText('51 מופעים');
    await expect(page.locator('body')).toHaveJSProperty('scrollWidth', await page.evaluate(() => innerWidth));
});

test('a link outside its published anchor cannot open a section', async ({ page }) => {
    await page.goto('/?mam=URIAH125.samuel-0247.29');
    await page.waitForLoadState('networkidle');
    await expect(page.locator('.mam-panel')).toHaveCount(0);
});

test('a wrapped findings label holds its height across languages', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 740 });
    await page.goto('/?lang=he');
    await page.getByRole('button', { name: 'פתח תנ״ך', exact: true }).click();
    const toggle = page.locator('.mam-toggle');
    await expect(toggle).toBeVisible();
    // Exercise the wrap threshold even when local fonts differ from the CI image.
    await page.addStyleTag({ content: '.mam-toggle { font-family: Arial, sans-serif !important; font-size: 16px !important; }' });
    const heights = () => toggle.evaluate(button => {
        const sizes = [];
        for (let width = 160; width <= 265; width += 5) {
            button.style.width = width + 'px';
            sizes.push(button.getBoundingClientRect().height);
        }
        button.style.removeProperty('width');
        return sizes;
    });
    const before = await heights();
    await page.locator('.app-language-switch').click();
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(toggle).toContainText('Textual findings');
    expect(await heights()).toEqual(before);
});
