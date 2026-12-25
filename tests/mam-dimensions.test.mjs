import { readFileSync } from 'node:fs';
import { URL } from 'node:url';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dimensions, output } from '../scripts/mam-dimensions.mjs';
import { centreSpan } from '../src/core/mamCentreSpans.js';
import { pairComparisons } from '../src/core/mamPairs.js';

test('Whole-word endings, double measures and permutation distances use one-based positions', () => {
    const { counts, tails, widths, orders, ends } = JSON.parse(readFileSync(output, 'utf8'));
    assert.deepEqual([-2,-1,0,1,2].map(n => ends[n].length), [15,10,16,9,9]);
    const both = Object.values(ends).flat().filter(row => row[4] === counts[row[0]][0]);
    assert.deepEqual(both.map(r => r.slice(1)), [[44,'יום','נקם',69,'TH']]);
    assert.deepEqual([2,3,4,5,6].map(k => tails.filter(r => r[1] === k).length), [4,270,587,125,2]);
    assert.equal(new Set(tails.map(r => r[2])).size,938);
    for (const [index, n, text] of tails) {
        assert.ok(counts[index][0] >= n);
        assert.equal(text.split(' ').length,n);
        assert.equal(text.replaceAll(' ','').length,15);
    }
    assert.equal(widths.length,89);
    assert.equal(widths.filter(r => r[2].some(x => x[2] === 'TH')).length,35);
    const reverse = widths.flatMap(([index,u,th]) => th.flatMap(([i,word]) =>
        u.filter(([j]) => i !== j).map(([j]) => [word, counts[index][0]+1-i, counts[index][0]+1-j].join('/'))));
    assert.equal(reverse.length,160);
    assert.deepEqual(reverse.filter((k,i) => reverse.indexOf(k) !== i), ['יעקב/12/7']);
    assert.deepEqual([-2,-1,0,1,2].map(n => orders[n].length),[157,150,251,234,195]);
    assert.equal(orders[0].filter(([,i,x,j,y]) => i === 1 && x === 'והיה' && j === 45 && y === 'יהוה').length,2);
});

test('Pair comparisons preserve the two orientations and all adjacent cases', () => {
    const data = JSON.parse(readFileSync(output, 'utf8'));
    const byId = new Map();
    const corpus = file => JSON.parse(readFileSync(new URL('../public/corpus/' + file, import.meta.url), 'utf8'));
    for (const book of corpus('manifest.json').divisions.flatMap(d => d.books)) {
        for (const {id, calculationText} of corpus(book.file).sections) {
            byId.set(id, { words: calculationText.split(' ').length, letters: calculationText.replaceAll(' ', '').length });
        }
    }
    const hits = kind => [-2,-1,0,1,2].map(n => pairComparisons(data, byId, kind, n).filter(row => row.matches));
    const why = hits('why');
    assert.equal(data.why.length, 145);
    assert.deepEqual(why.map(a => a.length), [0,0,2,2,1]);
    assert.deepEqual(why[2].map(({entries:[p], first, last, sum}) => [p.id, p.first, p.right, first, last, sum]),
        [['numbers-0060',94,'נגרע',76,73,76],['numbers-0124',58,'יגרע',75,72,72]]);
    assert.equal(data.adjacent, 4015);
    assert.equal(data.halves.length, 97);
    assert.equal(pairComparisons(data,byId,'halves',0).filter(row => row.aligned).length,18);
    const halves = hits('halves');
    assert.deepEqual(halves.map(a => a.length), [0,0,1,0,1]);
    assert.deepEqual(halves[2][0].entries.map(p => [p.id,p.start,p.split,p.end]),
        [['numbers-0060',219,223,227],['numbers-0061',219,223,227]]);
    assert.equal(halves[2][0].sum,113);
    assert.equal(halves[4][0].entries[0].id,'chronicles-0469');
    assert.equal(halves[4][0].aligned,false);
});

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
