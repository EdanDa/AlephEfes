import { test, expect } from '@playwright/test';

const button = (scope, name) => scope.getByRole('button', { name, exact: true });

test('Inspect every pair or a match and switch the mapping without renumbering', async ({page}) => {
    await page.setViewportSize({width:360,height:800});
    await page.goto('/?research=1&section=numbers-0060&lang=he&compare=why');
    const pane = page.locator('.atlas-pairs');
    const rows = pane.locator('.pair-result');
    await expect(rows).toHaveCount(2);
    await expect(pane.locator('.pair-hit')).toHaveText(['אות ראשונה מהסוף · 76','אות אחרונה מהסוף · 72']);
    await rows.last().getByRole('button').click();
    await expect(page.locator('.pair-context strong')).toHaveText('למה יגרע');
    await button(pane,'כל המקרים (145)').click();
    await expect(rows).toHaveCount(145);
    await button(pane,'התאמות בסכום (2)').click();
    await pane.locator('select').last().selectOption('-1');
    await expect(pane.getByRole('status')).toBeVisible();
    await pane.locator('select').last().selectOption('0');
    await pane.locator('select').first().selectOption('halves');
    await expect(rows).toHaveCount(1);
    await expect(rows.locator('strong')).toHaveText(['במדבר סיני','לעשות הפסח']);
    await rows.getByRole('button').last().click();
    await expect(page.locator('.pair-context strong')).toHaveText('לעשות הפסח');
    await button(pane,'גבולות זהים (18)').click();
    await expect(rows).toHaveCount(18);
    await button(pane,'כל המקרים (97)').click();
    await expect(rows).toHaveCount(97);
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.goto('/?research=1&section=chronicles-0469&lang=en&compare=halves&origin=2');
    await expect(rows).toHaveCount(1);
    await expect(rows.locator('strong')).toHaveText(['ויצא הרוח','והשיבהו אל']);
    await expect(pane.locator('summary')).toContainText('Comparing word pairs');
});

test('Map compares all units by unpointed letter count, including units with no cards', async ({page}) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto('/?research=1&lang=he');
    await button(page, 'מפת הפרשיות').click();
    const atlas = page.locator('.mam-atlas');
    await expect(atlas.locator('h2')).toHaveText('מפת הפרשיות');
    await atlas.locator('.atlas-books summary').click();
    await expect(atlas.locator('.atlas-books button')).toHaveCount(24);
    await atlas.locator('.atlas-books summary').click();
    await atlas.getByRole('spinbutton').fill('223');
    const peers = atlas.locator('.atlas-peers button');
    await expect(peers).toHaveCount(5);
    await peers.filter({hasText:'דברים 221'}).click();
    await expect(atlas.locator('article h3')).toHaveText('דברים 221');
    await expect(atlas.locator('.atlas-centres strong')).toHaveText(['ורצון שכני','ו']);
    await expect(atlas.locator('.is-target')).toHaveText(['תבואת','שמש']);
    await expect(atlas.locator('.atlas-proof')).toContainText('59 + 52 = 111');
    await atlas.locator('.atlas-examples summary').click();
    await expect(atlas.locator('.atlas-examples button')).toHaveCount(5);
    await atlas.locator('.atlas-examples summary').click();
    await expect(atlas.locator('mark')).toHaveText('ו');
    await button(atlas,'הצג את הפרשייה כולה').click();
    await expect(atlas.locator('blockquote')).toContainText('אלפי מנשה');
    await button(atlas, 'אותו מספר מילים').click();
    await expect(peers).toHaveCount(28);
    await peers.filter({hasText:'שופטים 9'}).click();
    await expect(atlas.locator('article h3')).toHaveText('שופטים 9');
    await button(atlas, 'לפרשייה הקודמת שבחרתי').click();
    await expect(atlas.locator('article h3')).toHaveText('דברים 221');
    await expect(atlas.locator('mark')).toHaveText('ו');
    await atlas.getByRole('spinbutton').fill('999999');
    await expect(atlas.locator('.atlas-peers p')).toBeVisible();
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test('Open a checked finding and retain the chosen section in the map', async ({page}) => {
    await page.setViewportSize({ width: 1280, height: 860 });
    await page.goto('/?research=1&lang=en');
    await button(page, 'Section map').click();
    const atlas = page.locator('.mam-atlas');
    await expect(atlas.locator('article h3')).toHaveText('Genesis 1');
    const target = atlas.locator('.atlas-cards button').first();
    const title = (await target.innerText()).replace(/^\d+\s*/, '');
    await target.click();
    await expect(page.locator('.mam-panel:not(.mam-atlas) h3')).toHaveText(title);
    await button(page, 'Section map').click();
    await expect(atlas.locator('article h3')).toHaveText('Genesis 1');
    await atlas.locator('.atlas-grid button').filter({hasNot:page.locator('.atlas-dot')}).first().click();
    await expect(atlas.locator('.atlas-cards p')).toBeVisible();
    await button(atlas, 'Open in section').click();
    await expect(page.locator('.tanakh-actions').first()).toBeVisible();
});

test('An atlas link resolves against the corpus and opens the requested section', async ({page}) => {
    await page.goto('/?research=1&section=deuteronomy-0221&lang=he');
    const atlas = page.locator('.mam-atlas');
    await expect(atlas.locator('.atlas-proof')).toContainText('תבואת שמש');
    await expect(atlas.getByRole('link')).toHaveAttribute('href','?research=1&section=deuteronomy-0221&lang=he');
    await atlas.locator('.atlas-examples summary').click();
    await atlas.locator('.atlas-examples button').filter({hasText:'תרי עשר 111'}).click();
    await expect(atlas.locator('.atlas-proof')).toContainText('שלחני אל');
    await expect(atlas.getByRole('link')).toHaveAttribute('href','?research=1&section=twelve-0111&lang=he');
});
