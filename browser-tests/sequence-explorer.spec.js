import { expect, test } from '@playwright/test';
import { readFile } from 'node:fs/promises';

const button = (scope, name) => scope.getByRole('button', { name, exact: true });

async function openSequence(page, width) {
    await page.setViewportSize({ width, height: 960 });
    await page.goto('/?lang=he');
    await button(page, 'פתח תנ״ך').click();
    await button(page, 'פרשיה אחת').click();
    await page.locator('.tanakh-sequence-toggle').click();
    const panel = page.locator('.seq-panel');
    await expect(panel.locator('.seq-path')).toContainText('האור');
    return panel;
}

test('MAM sections, reference values and paths stay independent of the main calculator', async ({ page }) => {
    const panel = await openSequence(page, 1400);
    const records = panel.locator('.seq-record');
    await expect(records).toHaveCount(52);
    await expect(panel.locator('.seq-record [data-coordinate]')).toHaveCount(52 * 9);
    await expect(panel.locator('.seq-path .seq-end')).toContainText('117');
    await expect(panel.locator('.seq-path u')).toHaveText('ר');
    await button(panel, 'ערכים משותפים').click();
    await panel.locator('[data-position="24"] [data-coordinate="U0"]').click();
    await expect(panel.locator('.seq-forms')).toContainText('אור');
    await button(panel, 'ערכים ומיקומים').click();
    await button(panel, '1').click();
    await expect(panel.locator('.seq-next')).not.toContainText('דפוס אור');
    await button(panel, '0').click();
    await panel.locator('.seq-from .seq-name').click();
    await expect(panel.locator('.seq-pager strong')).toHaveText('אור');
    await button(panel, 'המילה הבאה').click();
    await button(panel, 'המילה הבאה').click();
    await expect(panel.locator('.seq-path')).toContainText('ויבדל');
    await button(page, 'טווח פרשיות').click();
    await page.locator('#tanakh-range-end').selectOption('7');
    await expect(panel.locator('header')).toContainText('469');
    const download = page.waitForEvent('download');
    await button(panel, 'ייצוא הרצף והקשרים · JSON').click();
    const data = JSON.parse(await readFile(await (await download).path(), 'utf8'));
    expect(data.words).toHaveLength(469);
    expect(data.words[24].values).toEqual([27, 117, 207, 24, 105, 105, 21, 93, 93]);
    expect(data.links.filter(l => l.lightPattern)).toHaveLength(1);
    expect(data.links.some(l => l.from.section !== l.to.section)).toBe(true);
    await button(page, 'כל הספר').click();
    await expect(panel.locator('header')).toContainText('20612');
    expect(await records.count()).toBeLessThan(100);
    await expect(panel.locator('.seq-path')).toContainText('האור');
    await expect(page.locator('.app-textarea')).toHaveValue('');
});

for (const width of [320, 1280]) test('selection and RTL arrows stay fixed at ' + width, async ({ page }) => {
    const panel = await openSequence(page, width);
    await page.locator('#tanakh-section').selectOption('4');
    await expect(panel.locator('header')).toContainText('פרשיה 4');
    await panel.locator('[data-position="10"] .seq-name').click();
    const arrows = panel.locator('.seq-pager button');
    await arrows.first().scrollIntoViewIfNeeded();
    const geometry = () => arrows.evaluateAll(nodes => nodes.map(n => {
        const { x, y } = n.getBoundingClientRect();
        return [x, y + scrollY];
    }));
    const before = await geometry();
    expect(before[0][0]).toBeGreaterThan(before[1][0]);
    await expect(panel.locator('.seq-pager strong')).toHaveText('הלילה');
    await arrows.last().click();
    await expect(panel.locator('.seq-pager strong')).toHaveText('והיו');
    expect(await geometry()).toEqual(before);
    await arrows.first().click();
    await expect(panel.locator('.seq-pager strong')).toHaveText('הלילה');
    await button(panel, 'קריאה ברצף').click();
    await expect(panel.locator('.seq-reader .seq-current')).toContainText('הלילה');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
});

test('line filter maps physical keys, preserves complete rows and exports original positions', async ({ page }) => {
    await page.goto('/?lang=he');
    await page.locator('.app-textarea').fill('ויהי אור\nהאור\nאור כי טוב\nיהי');
    await button(page, 'פירוט').click();
    const filter = page.locator('.detail-line-filter input[type=search]');
    await filter.pressSequentially('tur1-');
    await expect(filter).toHaveValue('אור');
    const lines = page.locator('.app-line-text');
    await expect(lines).toHaveText(['ויהי אור', 'אור כי טוב']);
    await page.locator('.app-detail-summary summary button').click();
    const download = page.waitForEvent('download');
    await button(page.locator('.app-detail-summary'), 'ייצא JSON').click();
    const data = JSON.parse(await readFile(await (await download).path(), 'utf8'));
    expect(data.lines.map(line => line.lineNumber)).toEqual([1, 3]);
    expect(data.lines[1].words.map(w => w.word)).toEqual(['אור', 'כי', 'טוב']);
    await page.locator('.detail-line-filter').getByRole('checkbox', { name: 'מילה שלמה', exact: true }).uncheck();
    await expect(lines).toHaveCount(3);
    await filter.press('Escape');
    await expect(lines).toHaveCount(4);
    await filter.dispatchEvent('keydown', { key: 'ф', code: 'KeyA', bubbles: true, cancelable: true });
    await expect(filter).toHaveValue('ש');
    await expect(lines).toHaveCount(0);
    await button(page, 'נקה סינון').click();
    await expect(lines).toHaveCount(4);
});
