import { test, expect } from '@playwright/test';

for (const damage of [false, true]) {
    test('worker transfer ' + (damage ? 'falls back on a truncated result' : 'sends each spelling once'), async ({ page }) => {
        await page.addInitScript(damage => {
            localStorage.setItem('alephEfes:session', JSON.stringify({
                version: 2, mode: 'aleph-minus-one', text: 'א אב א\nתמר\nאב', preferences: { view: 'lines' },
            }));
            const NativeWorker = window.Worker;
            window.Worker = class extends NativeWorker {
                constructor(...args) {
                    super(...args);
                    this.addEventListener('message', ({ data }) => {
                        if (!data?.packet) return;
                        const { packet } = data;
                        window.received = {
                            spellings: packet.spellings, occurrences: [...packet.occurrences],
                            ends: [...packet.ends], width: packet.occurrences.BYTES_PER_ELEMENT,
                            lines: 'lines' in packet, wordMap: 'wordDataMap' in packet,
                        };
                        if (damage) packet.ends = packet.ends.slice(1);
                    });
                }
            };
        }, damage);
        await page.goto('/?lang=he');
        await expect(page.locator('.app-line-card')).toHaveCount(3);
        expect(await page.evaluate(() => window.received)).toEqual({
            spellings: 'א\nאב\nתמר', occurrences: [0, 1, 0, 2, 1],
            ends: [3, 4, 5], width: 1, lines: false, wordMap: false,
        });
        await page.locator('.app-line-disclosure').first().click();
        const rows = page.locator('.app-line-card').first().locator('tbody tr');
        await expect(rows).toHaveCount(3);
        await expect(rows.locator('.research-detail-position')).toHaveText(['1', '2', '3']);
        await expect(rows.first().locator('.detail-number').first()).toHaveText('-1');
        await expect(page.locator('.app-analysis-results')).toHaveAttribute('aria-busy', 'false');
    });
}
