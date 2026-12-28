import { test, expect } from '@playwright/test';

for (const [lang, width] of [['he', 360], ['en', 1100]]) {
    test('read and verify contextual research studies in ' + lang, async ({ page }) => {
        const he = lang === 'he';
        await page.setViewportSize({ width, height: 850 });
        await page.goto('/?lang=' + lang);
        await page.getByRole('button', { name: he ? 'מחקר' : 'Research', exact: true }).click();
        await page.getByRole('button', { name: he ? 'ניתוח עצמאי' : 'Independent analysis', exact: true }).click();
        await page.getByRole('button', { name: he ? 'מקרי בוחן' : 'Case studies', exact: true }).click();
        const study = page.getByRole('combobox', { name: he ? 'מקרה בוחן' : 'Case study', exact: true });
        await expect(study.locator('option')).toHaveCount(12);
        const passages = page.locator('.study-witnesses li');
        await expect(passages).toHaveCount(3);
        await expect(passages.nth(1).locator('mark')).toHaveText(['לממשלת', 'לממשלת']);
        await page.locator('.study-control summary').click();
        await expect(page.locator('.study-control p')).toContainText('2,796');
        for (const [id, marks] of [
            ['first-light', ['ויהי', 'אור']], ['incense', ['מלאה', 'קטרת']], ['tablets', ['וכל', 'במים']],
            ['cyrus', ['בפי', 'ירמיהו', 'כורש']], ['desire', ['חמדתי']],
        ]) {
            await study.selectOption(id);
            await expect(passages.first().locator('mark')).toHaveText(marks);
            expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
        }
        await study.selectOption('ruth');
        await expect(passages.first().locator('mark')).toHaveText(['להקים', 'המת', 'הגאל']);
        await expect(passages.last()).toContainText('דוד');
        await expect(page.locator('.study-values tbody tr').first()).toContainText('39');
        for (const [id, length] of [['souls', 3], ['separation', 4], ['terah', 4], ['sarah', 5], ['eve', 2]]) {
            await study.selectOption(id);
            await expect(passages).toHaveCount(length);
        }
        await expect(passages.last().locator('mark')).toHaveText(['אשתו', 'חוה', 'חי']);
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
        await page.getByRole('button', { name: he ? 'פתיחת הנוסחה של מקרה חוה' : 'Open the Eve formula' }).click();
        await expect(page.getByLabel(he ? 'נוסחת האופרטור' : 'Operator formula')).toHaveValue(/lemmaOcc = prevW/);
        await expect(page.getByLabel(he ? 'תחום החיפוש' : 'Search scope')).toHaveValue('genesis');
    });
}
