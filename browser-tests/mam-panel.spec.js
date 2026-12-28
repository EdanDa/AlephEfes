import { readFileSync } from 'node:fs';
import { test, expect } from '@playwright/test';

// The initial list contains edited readings. Generated indexes open in separate tabs.
const edition = JSON.parse(readFileSync(new URL('../src/data/mamFindings.json', import.meta.url), 'utf8'));
const readingCount = edition.items.filter(({ key }) => !/^(?:RP[0-4]\d{5,}|(?:CMW|CML|VYR)\d{2})$/.test(key)).length;

const button = (parent, name) => parent.getByRole('button', { name, exact: true });

test('Research opens on the findings and preserves the calculator and the selected result', async ({ page }) => {
    await page.goto('/?lang=he');
    await page.locator('.app-textarea').fill('אור');
    await button(page, 'מחקר').click();
    const panel = page.locator('.mam-panel');
    await expect(panel).toBeVisible();
    await expect(panel.locator('input[type=file]')).toHaveCount(0);
    const readings = panel.locator('.mam-list button');
    await expect(readings).toHaveCount(readingCount);
    await expect(readings.filter({ hasText: 'במים מציינת את שני המרכזים' })).toHaveCount(1);
    await panel.getByRole('searchbox').fill('בית לדוד ובית עבד אדם');
    await expect(panel.locator('h3')).toHaveText('בית לדוד ובית עבד אדם');
    await button(panel, 'שמואל 226').click();
    await button(panel, '156 · בית').click();
    await expect(panel.locator('.mam-coordinate')).toContainText('156 מתוך 310');
    await expect(panel.locator('td')).toHaveText(['31', '130', '310']);
    await button(panel, 'השוואת חמישה מיפויים').click();
    await expect(panel.locator('tbody tr')).toHaveCount(5);
    await expect(panel.locator('a')).toHaveAttribute('href', '?mam=HOUSE310.samuel-0226.156');
    await button(panel, 'פתח בפרשייה').click();
    await expect(page.locator('mark:focus')).toHaveText('בית');
    await button(page, 'חזרה לממצא').click();
    await expect(panel.getByRole('searchbox')).toHaveValue('בית לדוד ובית עבד אדם');
    await expect(page.locator('.app-textarea')).toHaveValue('אור');
    await button(page, 'ניתוח עצמאי').click();
    await expect(panel).toBeHidden();
    await button(page, 'ממצאי הפרשיות').click();
    await expect(panel.locator('blockquote mark')).toHaveText('בית');
});

test('a checked deep link opens the requested word, with working related links', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto('/?mam=MID48.psalms-0230.25');
    const panel = page.locator('.mam-panel');
    await expect(panel.locator('blockquote mark')).toHaveText('שלום');
    await expect(panel.locator('a')).toHaveAttribute('href', '?mam=MID48.psalms-0230.25');
    await panel.locator('.mam-related button').filter({ hasText: 'אשרי וצדקך' }).click();
    await expect(panel.locator('h3')).toContainText('אשרי וצדקך');
    await button(panel, 'חזרה לממצא').click();
    await expect(panel.locator('blockquote mark')).toHaveText('שלום');
    await expect(page.locator('.tanakh-actions')).toHaveCount(0);
});

test('all indexes can be filtered by book and section on a phone', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto('/?research=1&lang=en');
    const panel = page.locator('.mam-panel');
    for (const [i, n] of [[1,71],[2,57],[3,166]]) {
        await panel.locator('.mam-collections button').nth(i).click();
        await expect(panel.locator('.mam-summary')).toContainText(String(n));
    }
    await expect(panel.locator('.mam-list button')).toHaveCount(20);
    await panel.locator('select').selectOption('genesis');
    await expect(panel.locator('.mam-summary')).toContainText('51');
    await panel.locator('input[type=number]').fill('64');
    await expect(panel.locator('.mam-summary')).toContainText('3 ');
    await panel.locator('.mam-evidence .mam-choices button').last().click();
    await expect(panel.locator('.mam-coordinate')).toContainText('171 from end');
    await expect(panel.locator('.mam-coordinate')).toContainText('1831');
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
    await panel.locator('input[type=number]').fill('99');
    await expect(panel.locator('.mam-empty')).toBeVisible();
    await button(panel.locator('.mam-empty'), 'All findings').click();
    await expect(panel.locator('article')).toBeVisible();
});

test('an unlisted word position cannot be provided by URL', async ({ page }) => {
    await page.goto('/?mam=URIAH125.samuel-0247.29');
    await expect(page.locator('.app-textarea')).toBeVisible();
    await expect(page.locator('.mam-panel')).toHaveCount(0);
});

test('the reader can narrow research to one section without replacing the input', async ({ page }) => {
    await page.goto('/?lang=en');
    await page.locator('.app-textarea').fill('דוד');
    await button(page, 'Open Tanakh').click();
    await button(page, 'One section').click();
    await expect(page.locator('.tanakh-workspace .mam-panel')).toHaveCount(0);
    await button(page, 'View findings in Research').click();
    const panel = page.locator('.mam-panel');
    await expect(panel.locator('select')).toHaveValue('genesis');
    await expect(panel.getByRole('spinbutton')).toHaveValue('1');
    await expect(panel.locator('article')).toBeVisible();
    await expect(page.locator('.app-textarea')).toHaveValue('דוד');
    await expect(page.locator('.tanakh-workspace')).toHaveCount(0);
});

test('retry a failed edition load without reloading the page or losing input', async ({ page }) => {
    await page.route('**/assets/mamFindings-*.json', route => route.abort(), { times: 1 });
    await page.goto('/?lang=en');
    await page.locator('.app-textarea').fill('שלום');
    await button(page, 'Research').click();
    const alert = page.locator('.research-home [role=alert]');
    await expect(alert).toBeVisible();
    await alert.locator('button').click();
    await expect(page.locator('.mam-study')).toBeVisible();
    await expect(page.locator('.app-textarea')).toHaveValue('שלום');
});

test('following a link from an existing research session never flashes another reading', async ({ page }) => {
    await page.goto('/?research=1');
    await expect(page.locator('.mam-study')).toBeVisible();
    let resume;
    const paused = new Promise(done => { resume = done; });
    await page.route('**/corpus/books/chronicles.json', async route => {
        await paused;
        await route.continue();
    });
    const request = page.waitForRequest('**/corpus/books/chronicles.json');
    await page.goto('/?mam=KING137.chronicles-0470.137');
    await request;
    try {
        await expect(page.locator('.mam-study')).toHaveCount(0);
    } finally {
        resume();
    }
    await expect(page.locator('.mam-study mark')).toHaveText('יהושפט');
});

test('follow a reciprocal pair, compare five origins and return from the text', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto('/?mam=RP2039049.leviticus-0090.49&lang=he');
    const panel = page.locator('.mam-panel');
    const status = panel.locator('.mam-summary');
    await expect(status).toContainText('333');
    await expect(panel.locator('.mam-equal')).toHaveText('138');
    await button(panel,'138 · אני').click();
    await expect(panel.locator('mark')).toHaveText('אני');
    await expect(panel.locator('.mam-equal')).toHaveText('49');
    await button(panel,'פתח בפרשייה').click();
    await expect(page.locator('.tanakh-preview mark')).toHaveText('אני');
    await button(page,'חזרה לממצא').click();
    await expect(panel.locator('mark')).toHaveText('אני');
    await expect(panel.locator('.mam-equal')).toHaveText('49');
    const mode = panel.getByRole('combobox',{ name:'מיפוי להפניות הדדיות' });
    for (const [index,n] of [480,403,333,252,212].entries()) {
        await mode.selectOption(String(index));
        await expect(status).toContainText(String(n));
        await expect(panel.locator('.mam-equal')).toHaveCount(1);
        await expect(panel.locator('.mam-measure tbody tr')).toHaveCount(1);
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    }
    await button(panel,'השוואת חמישה מיפויים').click();
    await expect(panel.locator('.mam-measure tbody tr')).toHaveCount(5);
    await button(panel,'חזרה למיפוי הנבחר').click();
    await expect(panel.locator('.mam-measure tbody tr')).toHaveCount(1);
});
