import { test, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';

async function openDetails(page, text, language = 'he') {
    await page.addInitScript(text => localStorage.setItem('alephEfes:session', JSON.stringify({
        version: 2, text, mode: 'aleph-one', preferences: { view: 'lines' },
    })), text);
    await page.goto('/?lang=' + language);
    await page.locator('.detail-line-filter').scrollIntoViewIfNeeded();
    await expect(page.locator('.app-line-card').first()).toBeVisible();
    await expect(page.locator('.app-analysis-results')).toHaveAttribute('aria-busy', 'false');
}

async function jumpTo(input, value) {
    await input.fill(String(value));
    await input.press('Enter');
}

test('40,000 lines stay bounded through inline breakdowns, direct navigation, prime totals and word view', async ({ page }) => {
    test.setTimeout(90_000);
    const letters = 'אבגדהוזחטיכלמנסעפצקרשת';
    const words = Array.from({ length: 40_000 }, (_, i) =>
        [3, 2, 1, 0].map(n => letters[Math.floor(i / 22 ** n) % 22]).join(''));
    await openDetails(page, words.join('\n'));
    const cards = page.locator('.app-line-card');
    const jump = page.getByRole('searchbox', { name: 'מילה או מספר שורה' });
    expect(await cards.count()).toBeLessThan(150);
    await expect(cards.first().locator('.app-line-text')).toHaveText(words[0]);
    const filter = page.getByRole('searchbox', { name: 'סינון שורות לפי מילה' });
    await filter.fill(words.at(-1));
    await expect(cards).toHaveCount(1);
    await expect(cards).toHaveAttribute('data-source-line', '40000');
    await expect(cards.locator('mark')).toHaveText(words.at(-1));
    await filter.press('Escape');
    await jumpTo(jump, 19901);
    const middle = page.locator('[data-source-line="19901"]');
    await expect(middle).toBeInViewport();
    await expect(middle.locator('.app-line-text')).toHaveText(words[19900]);
    await expect(page.locator('.research-detail-controls, .app-line-disclosure')).toHaveCount(0);
    const sums = page.getByRole('checkbox', { name: 'פירוק לפי אותיות', exact: true });
    await sums.check();
    await jumpTo(jump, 19901);
    await middle.locator('button.detail-layer-switch').click();
    await expect(middle.locator('.layer-mark')).toHaveAttribute('data-layer', 'T');
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    const last = page.locator('[data-source-line="40000"]');
    await expect(last).toBeInViewport();
    await jumpTo(jump, words[19900]);
    await expect(middle.locator('.research-detail-word')).toBeInViewport();
    await expect(middle.locator('.layer-mark')).toHaveAttribute('data-layer', 'T');
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await expect(last.locator('.research-detail-word')).toBeInViewport();
    await expect(last.locator('.research-detail-word')).toHaveText(words.at(-1));
    await expect(last.locator('.app-letter-sum')).toBeVisible();
    expect(await cards.locator('.app-letter-sum').count()).toBeLessThan(150);
    await sums.uncheck();
    await expect(cards.locator('.app-letter-sum')).toHaveCount(0);
    await expect(cards.locator('tbody tr')).toHaveCount(0);

    const menu = page.locator('.workspace-export-menu').first();
    await menu.locator('summary button').click();
    const download = page.waitForEvent('download');
    await menu.getByRole('button', { name: 'ייצא CSV', exact: true }).click();
    const csv = await readFile(await (await download).path(), 'utf8');
    const rows = csv.trimEnd().split(/\r?\n/);
    expect(rows).toHaveLength(40_001);
    expect(rows[1]).toContain(words[0]);
    expect(rows.at(-1)).toContain(words.at(-1));

    await page.getByRole('button', { name: 'הצג או הסתר פירוט ערכים ראשוניים' }).click();
    const prime = page.locator('.app-prime-summary');
    await expect(prime.locator('tbody tr').first()).toBeVisible();
    expect(await prime.locator('tbody tr').count()).toBeLessThan(250);
    await jumpTo(prime.getByRole('searchbox'), 19900);
    await expect(prime.locator('tbody tr td:first-child').filter({ hasText: /^19900$/ }).first()).toBeInViewport();
    await page.getByRole('button', { name: 'מילים', exact: true }).click();
    const wordRows = page.locator('.app-word-table tbody tr');
    await jumpTo(page.getByRole('searchbox', { name: 'מילה או מיקום' }), words.at(-1));
    await expect(wordRows.last()).toBeInViewport();
    expect(await wordRows.count()).toBeLessThan(250);
    await expect(wordRows.last().locator('.research-detail-word')).toHaveText(words.at(-1));
});

test('long inline tables preserve positions across scrolling, filters and replacement input', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 800 });
    await openDetails(page, Array(550).fill('אב גד').join(' '));
    await page.locator('.app-line-disclosure').click();
    const positions = page.locator('.research-detail-position');
    const jump = page.getByRole('searchbox', { name: 'מילה או מיקום' });
    await jumpTo(jump, 1100);
    await expect(positions.last()).toBeInViewport();
    await expect(positions.last()).toHaveText('1100');
    expect(await positions.count()).toBeLessThan(250);
    await page.getByRole('button', { name: 'ש"ד 3', exact: true }).click();
    await jumpTo(jump, 201);
    const position = page.locator('[data-source-position="201"] .research-detail-position');
    await expect(position).toBeInViewport();
    await expect(position).toHaveText('201');
    await page.locator('.research-numbering-options button').last().click();
    await jumpTo(jump, 200);
    await expect(position).toBeInViewport();
    await expect(position).toHaveText('200');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.locator('.app-textarea').fill('תמר');
    await expect(page.locator('.app-line-text')).toHaveText('תמר');
    await expect(page.locator('.detail-jump')).toHaveCount(0);
});

test('filtered line jumps retain the original line numbers and English navigation', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.route('https://cdn.tailwindcss.com**', route => route.abort());
    await openDetails(page, Array(121).fill('אב\nגד').join('\n'), 'en');
    const jump = page.getByRole('searchbox', { name: 'Word or line number' });
    await jumpTo(jump, 242);
    await expect(page.locator('[data-source-line="242"]')).toBeInViewport();
    await page.locator('.app-dr-item button[aria-label$=" 7"]').click();
    await jumpTo(jump, 201);
    await expect(page.locator('.detail-jump [role="status"]')).toHaveText('No match found');
    await jumpTo(jump, 202);
    await expect(page.locator('[data-source-line="202"]')).toBeInViewport();
    await expect(page.locator('[data-source-line="201"]')).toHaveCount(0);
});
