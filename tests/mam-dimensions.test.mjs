import { readFileSync } from 'node:fs';
import { URL } from 'node:url';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dimensions, output } from '../scripts/mam-dimensions.mjs';
import { centreSpan } from '../src/core/mamCentreSpans.js';

test('Every section in the map follows the unpointed corpus in manifest order', () => {
    const data = dimensions();
    assert.deepEqual(JSON.parse(readFileSync(output, 'utf8')), data);
    assert.equal(data.counts.length, 4039);
    assert.equal(data.counts.filter(([n]) => n % 2 === 0).length, 2126);
    assert.deepEqual(data.spans.slice().sort(), ['deuteronomy-0221', 'kings-0016', 'proverbs-0019', 'samuel-0277', 'twelve-0111']);
    assert.deepEqual(data.counts.filter(([, n]) => n === 223).map(([n]) => n).sort((a,b) => a-b),
        [52, 54, 55, 56, 60]);
});

test('The middle of the blessing encloses two earlier words by letter position', () => {
    const book = JSON.parse(readFileSync(new URL('../public/corpus/books/deuteronomy.json', import.meta.url), 'utf8'));
    assert.deepEqual(centreSpan(book.sections[220].calculationText), {
        start: 52, end: 59, prefix: 111, target: 13, middle: 27,
        first: 'ורצון', second: 'שכני', pair: 'תבואת שמש',
    });
});
