import { expect, test } from '@playwright/test';

test('a phone on local HTTP can verify and open the bundled Tanakh', async ({ page }) => {
    await page.addInitScript(() => Object.defineProperty(window.crypto, 'subtle', { value: undefined }));
    await page.route('**/corpus/manifest.json', route => route.fulfill({ json: {} }), { times: 1 });
    await page.goto('/?lang=en');
    await page.getByRole('button', { name: 'Open Tanakh', exact: true }).click();
    await expect(page.getByRole('alert')).toContainText('differs from the verified corpus');
    await page.getByRole('button', { name: 'Try again' }).click();
    await page.getByRole('button', { name: 'One section', exact: true }).click();
    await page.getByRole('button', { name: 'Analyze this section', exact: true }).click();
    await expect(page.locator('.app-textarea')).toHaveValue(/^בראשית ברא /);
});

test('a named song opens with a numeric reference and enters analysis only on request', async ({ page }) => {
    await page.addInitScript(() => {
        const NativeWorker = window.Worker;
        window.Worker = class extends NativeWorker {
            postMessage(message) {
                if (message.text?.includes('\n')) {
                    window.finishSongAnalysis = () => super.postMessage(message);
                } else super.postMessage(message);
            }
        };
    });
    await page.goto('/?lang=he');
    const editor = page.locator('.app-textarea');
    await editor.fill('אב');
    await page.getByRole('searchbox').fill('שירת הים');
    await page.getByRole('button', { name: /שירת הים · שמות 15:1–19 · פתח את השירה/ }).click();
    const heading = page.getByRole('heading', { name: 'שירת הים · שמות 15:1–19' });
    await expect(heading).toBeFocused();
    await expect(page.locator('.tanakh-song-unit')).toHaveCount(44);
    await expect(editor).toHaveValue('אב');
    await page.getByRole('button', { name: 'נתח את השירה' }).click();
    expect((await editor.inputValue()).split('\n')).toHaveLength(44);
    await expect(page.locator('.app-source-badge-row')).toContainText('שירת הים · שמות 15:1–19');
    await page.locator('.app-language-switch').click();
    const picker = page.getByRole('combobox', { name: 'Collections' });
    await picker.fill('deborah');
    await page.waitForFunction(() => typeof window.finishSongAnalysis === 'function');
    await page.evaluate(() => window.finishSongAnalysis());
    await expect(page.locator('.app-analysis-results')).toHaveAttribute('aria-busy', 'false');
    await expect(picker).toBeFocused();
    await page.getByRole('option', { name: 'Song of Deborah' }).click();
    await expect(page.getByRole('heading', { name: 'Song of Deborah · Judges 5:1–31' })).toBeFocused();
    await expect(page.locator('.tanakh-song-unit')).toHaveCount(87);
    expect((await editor.inputValue()).split('\n')).toHaveLength(44);
});

test('the reading picker opens the 22 stanzas of Psalm 119 and the shared section 114–115', async ({ page }) => {
    await page.goto('/?lang=he');
    await page.getByRole('button', { name: 'פתח תנ״ך', exact: true }).click();
    const picker = page.getByRole('combobox', { name: 'איגודים' });
    await expect(page.locator('.tanakh-browse-controls').getByRole('combobox')).toHaveAccessibleName('איגודים');
    await picker.fill('28 העתים');
    await picker.press('Enter');
    await expect(page.locator('.tanakh-song-heading')).toContainText('28 העתים');
    await picker.fill('119');
    await picker.press('Enter');
    await expect(page.getByRole('heading', { name: 'מזמור 119 · תהלים 119:1–176' })).toBeFocused();
    await expect(page.locator('.tanakh-song-unit')).toHaveCount(22);
    expect((await page.locator('.tanakh-song-unit').first().innerText()).split('\n')).toHaveLength(8);
    await page.getByRole('button', { name: 'נתח את הבחירה מתהלים' }).click();
    expect((await page.locator('.app-textarea').inputValue()).split('\n')).toHaveLength(22);
    await picker.fill('115');
    await picker.press('Enter');
    await expect(page.locator('.tanakh-song-heading')).toContainText('114:1–115:18');
    await expect(page.locator('.tanakh-song-unit')).toHaveCount(1);
});

test('a hit inside Haazinu links to the full song', async ({ page }) => {
    await page.goto('/?lang=en');
    await page.getByRole('searchbox').fill('האזינו השמים');
    await page.locator('.tanakh-search-results button').filter({ hasText: 'Deuteronomy' }).first().click();
    await expect(page.locator('.tanakh-preview mark').first()).toBeFocused();
    await page.getByRole('button', { name: /Open full song.*Deuteronomy 32:1–43/ }).click();
    await expect(page.locator('.tanakh-song-unit')).toHaveCount(68);
    await expect(page.getByRole('heading', { name: 'Haazinu · Deuteronomy 32:1–43' })).toBeFocused();
});

test('single-word variants show distinct counts, explanations, and the original written occurrence', async ({ page }) => {
    await page.goto('/?lang=en');
    await page.getByRole('searchbox').fill('פילגשים');
    const region = page.getByRole('search');
    await expect(region.getByRole('status')).toHaveText('Matches 1–2 of 2');
    await region.getByRole('button', { name: /Additional matches.*\(8\)/ }).click();
    await region.getByLabel('Spelling in the text').selectOption('ופלגשים');
    const group = region.locator('.tanakh-variants');
    await expect(group.locator('.tanakh-variant-reading')).toContainText('ו + פלגשים');
    await expect(group.locator('mark')).toHaveText(['ופלגשים']);
    await expect(group).not.toContainText(/OSHB|Open Scriptures|CC BY/);
    await group.locator('.tanakh-search-results button').click();
    const match = page.locator('.tanakh-preview mark');
    await expect(match).toBeFocused();
    expect((await match.innerText()).normalize('NFKD').replace(/[^א-ת]/gu, '')).toBe('ופלגשים');
    await expect(region.getByRole('status')).toHaveText('Matches 1–2 of 2');
    await page.getByRole('searchbox').fill('יום אחד ויאמר אלהים');
    await expect(region.locator('.tanakh-variants')).toHaveCount(0);
    await expect(region.locator('.tanakh-search-results mark')).toHaveText(['יום אחד', 'ויאמר אלהים']);
});

test('one localized credits link opens both local source licenses', async ({ page }) => {
    await page.goto('/?lang=he');
    for (const [lang, label] of [['he', 'מקורות ורישיונות'], ['en', 'Sources and licenses']]) {
        const credits = page.getByRole('contentinfo').getByRole('link', { name: label });
        const popup = page.waitForEvent('popup');
        await credits.click();
        const sources = await popup;
        await expect(sources.locator('html')).toHaveAttribute('lang', lang);
        await expect(sources.getByRole('heading', { name: label })).toBeVisible();
        await expect(sources.locator('main')).toContainText(lang === 'he' ? 'עידן-דוד עיון' : 'Edan-David Eyon');
        for (const name of ['Seth (Avi) Kadish', 'Erel Segal-Halevi', 'Benjamin Denckla']) {
            await expect(sources.locator('main')).toContainText(name);
        }
        await expect(sources.getByRole('link', { name: 'CC BY-SA 4.0' })).toBeVisible();
        await expect(sources.getByRole('link', { name: 'CC BY 4.0' })).toBeVisible();
        await sources.close();
        if (lang === 'he') await page.locator('.app-language-switch').click();
    }
});

test('the reader highlights dotted ketiv and exports the unpointed analysis with its license', async ({ page }) => {
    await page.goto('/?lang=en');
    await page.getByRole('searchbox').fill('וישקהו');
    await page.locator('.tanakh-search-results button').filter({ hasText: 'Genesis' }).first().click();
    await expect(page.locator('.tanakh-preview mark')).toHaveText('וׄיׄשׄקׄהׄוׄ');
    await expect(page.locator('.tanakh-preview')).not.toContainText(/[\u0591-\u05bd]/u);
    await page.getByRole('button', { name: 'Analyze this section' }).click();
    await expect(page.locator('.app-textarea')).toHaveValue(/וישקהו/);
    await page.locator('.app-detail-summary summary button').click();
    const download = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Export JSON' }).click();
    const stream = await (await download).createReadStream();
    const chunks = [];
    for await (const chunk of stream) chunks.push(chunk);
    const { metadata } = JSON.parse(Buffer.concat(chunks).toString('utf8'));
    expect(metadata.attribution.license).toBe('CC BY-SA 4.0');
    expect(metadata.attribution.credits).toMatch(/credits\/en\.html$/);
});

test('collections offer the reading catalog independently of research examples', async ({ page }) => {
    await page.goto('/?lang=en');
    await page.getByRole('button', { name: 'Open Tanakh', exact: true }).click();
    const picker = page.getByRole('combobox', { name: 'Collections' });
    await picker.click();
    const options = page.getByRole('listbox', { name: 'Collections' });
    await expect(options.getByRole('option', { name: 'Song of the Sea', exact: true })).toBeVisible();
    await expect(options.getByRole('option', { name: /Creation week|naming of Eve/i })).toHaveCount(0);
});

test('an open tab can open the reader after a deployment without reloading', async ({ page }) => {
    await page.goto('/?lang=en');
    await page.locator('.app-textarea').fill('אור');
    await page.evaluate(() => { window.readerDocumentMarker = 'original'; });
    // An older tab can lose access to its hashed UI assets after a new deployment.
    await page.route('**/assets/*.js', route => route.abort());
    await page.getByRole('button', { name: 'Open Tanakh', exact: true }).click();
    await expect(page.getByRole('button', { name: 'One section', exact: true })).toBeVisible({ timeout: 6000 });
    await expect(page.locator('.app-textarea')).toHaveValue('אור');
    expect(await page.evaluate(() => window.readerDocumentMarker)).toBe('original');
});
