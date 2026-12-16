import { test, expect } from '@playwright/test';

async function paste(field, text) {
    await field.evaluate((input, text) => {
        const clipboardData = new DataTransfer();
        clipboardData.setData('text/plain', text);
        input.dispatchEvent(new ClipboardEvent('paste', { clipboardData, bubbles: true, cancelable: true }));
    }, text);
}

test('jump fields share Hebrew keys with search, but positions accept digits only', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('alephEfes:session', JSON.stringify({
        version: 2, text: Array(150).fill('אב').concat('בראשית').join('\n'),
        mode: 'aleph-one', preferences: { view: 'lines' },
    })));
    await page.goto('/?lang=he');
    const jump = page.getByRole('searchbox', { name: 'מילה או מספר שורה', exact: true });
    await jump.pressSequentially('crtah,qw+9');
    await expect(jump).toHaveValue('בראשית');
    await jump.press('Enter');
    await expect(page.locator('[data-source-line="151"]')).toBeInViewport();
    await jump.fill('15');
    await jump.press('Home');
    await jump.press('t');
    await expect(jump).toHaveValue('15');
    await jump.press('Control+a');
    await paste(jump, 'בְּרֵאשִׁית abc123');
    await expect(jump).toHaveValue('בראשית');
    await jump.evaluate(input => input.setSelectionRange(1, 5));
    await jump.dispatchEvent('keydown', { key: 'е', code: 'KeyT' });
    await expect(jump).toHaveValue('באת');
    expect(await jump.evaluate(input => input.selectionStart)).toBe(2);
    await jump.press('Backspace');
    await expect(jump).toHaveValue('בת');
    await jump.fill('');
    await paste(jump, 'abcЖ😀');
    await expect(jump).toHaveValue('');
    await page.getByRole('button', { name: 'הצג או הסתר פירוט ערכים ראשוניים' }).click();
    const number = page.getByRole('searchbox', { name: 'מספר שורה', exact: true });
    await expect(number).toHaveAttribute('inputmode', 'numeric');
    await number.pressSequentially('a1e.5-0');
    await expect(number).toHaveValue('150');
    await number.press('Control+a');
    await paste(number, '12א3!ABC');
    await expect(number).toHaveValue('123');
    await number.press('Enter');
    await expect(page.locator('.app-prime-summary tbody td:first-child').filter({ hasText: /^123$/ }).first()).toBeInViewport();
    const search = page.locator('#tanakh-search');
    await search.fill('');
    await search.dispatchEvent('keydown', { key: 'ف', code: 'KeyT' });
    await expect(search).toHaveValue('א');
    await page.getByRole('button', { name: 'קבוצות', exact: true }).click();
    const groups = page.locator('.workspace-search-field[type="text"]').last();
    await groups.pressSequentially('20+11');
    await expect(groups).toHaveValue('20+11');
    await groups.fill('');
    await groups.dispatchEvent('keydown', { key: 'и', code: 'KeyC' });
    await expect(groups).toHaveValue('ב');
});

test('the document editor uses the same layout and keeps pasted text separate from typed keys', async ({ page }) => {
    await page.goto('/?lang=he');
    const editor = page.locator('.app-textarea');
    await editor.fill('');
    await editor.pressSequentially('crtah,qw');
    await expect(editor).toHaveValue('בראשית');
    await editor.press('Control+a');
    await paste(editor, 'אֲבִי abc\nגַּד');
    await expect(editor).toHaveValue('אבי \nגד');
    await editor.evaluate(input => input.setSelectionRange(1, 3));
    await editor.dispatchEvent('keydown', { key: 'и', code: 'KeyC' });
    await expect(editor).toHaveValue('אב \nגד');
    await editor.press('Control+Enter');
    await expect(page.locator('.app-analysis-results')).toHaveAttribute('aria-busy', 'false');
});

test('a superseded calculation releases its busy worker and retains the next idle one', async ({ page }) => {
    await page.addInitScript(() => {
        const NativeWorker = window.Worker;
        window.jobs = [];
        window.Worker = class extends NativeWorker {
            postMessage(job) {
                this.job = { text: job.text, stopped: false };
                window.jobs.push(this.job);
                if (job.text !== 'גד') super.postMessage(job);
            }
            terminate() {
                if (this.job) this.job.stopped = true;
                super.terminate();
            }
        };
    });
    await page.goto('/?lang=he');
    const input = page.locator('.app-textarea');
    const ready = page.locator('.app-analysis-results[aria-busy="false"]');
    await input.fill('גד');
    await expect.poll(() => page.evaluate(() => window.jobs.at(-1)?.text)).toBe('גד');
    await input.fill('אב');
    await expect(ready).toBeVisible();
    await input.fill('שלום');
    await expect.poll(() => page.evaluate(() => window.jobs.at(-1)?.text)).toBe('שלום');
    await expect(ready).toBeVisible();
    expect(await page.evaluate(() => window.jobs.slice(-3))).toEqual([
        { text: 'גד', stopped: true }, { text: 'אב', stopped: false }, { text: 'שלום', stopped: false },
    ]);
});
