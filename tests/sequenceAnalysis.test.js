import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildSequence, scanSequence, exportSequence, measureSequence, sharedSlots, relatedForms } from '../src/core/sequenceAnalysis.js';
import { highlightLine, matchingLines } from '../src/core/detailRows.js';

const sections = JSON.parse(fs.readFileSync('public/corpus/books/genesis.json', 'utf8')).sections;

test('position base changes coincidences, never values, spellings or letter distances', async () => {
    const s = await buildSequence(sections.slice(0, 1));
    assert.deepEqual([s.words.length, s.length, s.forms.size], [52, 197, 39]);
    const zero = scanSequence(s, 0), one = scanSequence(s, 1);
    assert.deepEqual(zero.wordHits.map(w => w.i), [24, 40]);
    assert.deepEqual(zero.startHits.map(w => w.i), [24]);
    assert.equal(zero.links.length, 3);
    assert.equal(zero.parallels.length, 1);
    const link = zero.parallels[0];
    assert.deepEqual([link.from.form.word, link.from.i, link.from.first, link.distance, link.to.form.word, link.to.last],
        ['אור', 24, 93, 24, 'האור', 117]);
    assert.deepEqual(link.from.form.values, [27, 117, 207, 24, 105, 105, 21, 93, 93]);
    assert.equal(one.parallels.length, 0);
    assert.equal(s.words[26].form, link.from.form);
    assert.equal(zero.bySource.has(26), false);
    for (const base of [0, 1]) {
        const aim = measureSequence(s, link.from, 24, 'letters', base);
        assert.equal(aim.item.form.word[aim.letter], 'ר');
        assert.equal(aim.position, 117 + base);
        assert.equal(measureSequence(s, s.words[26], 24, 'letters', base).item.form.word, 'ויבדל');
        assert.equal(measureSequence(s, link.from, base, 'lastLetter', base).item, s.words.at(-1));
        assert.equal(measureSequence(s, link.from, base, 'word', base).item, s.words[0]);
        assert.equal(measureSequence(s, link.from, 1, 'count', base).item, link.from);
        assert.equal(measureSequence(s, link.from, -1, 'count', base), null);
        assert.equal(measureSequence(s, link.from, 999, 'letters', base), null);
    }
});

test('ranges join calculation letters without gaps and retain section identities in exports', async () => {
    const s = await buildSequence(sections.slice(1, 4));
    const scan = scanSequence(s, 0);
    const report = exportSequence(s, scan, { book: 'genesis' });
    assert.deepEqual(report.sections.map(u => u.firstLetter), [0, 148, 407]);
    assert.deepEqual(report.words.map(w => w.word), sections.slice(1, 4).flatMap(u => u.calculationText.split(' ')));
    assert.equal(report.words[38].sectionPosition, 0);
    const jump = report.links.find(l => l.from.word === 'ערב' && l.distance === 140);
    assert.equal(jump.from.section, 'genesis-0002');
    assert.equal(jump.to.section, 'genesis-0003');
    assert.equal(jump.to.lastLetter, 272);
    assert.equal(jump.to.word, 'עשב');
    assert.equal(jump.lightPattern, false);
    const short = await buildSequence(sections.slice(1, 2));
    assert(!scanSequence(short, 0).links.some(l => l.distance === 140));
    const week = await buildSequence(sections.slice(0, 7));
    const { links, words } = exportSequence(week, scanSequence(week, 0), {});
    assert.deepEqual(words[24].openingMatches, ['Tm1', 'Hm1']);
    assert.deepEqual(links[0].distanceCoordinates, ['U0']);
    assert.deepEqual(links[0].endCoordinates, ['T1']);
    assert.equal(links.filter(l => l.from.position === 24).length, 1);
});

test('shared values require another spelling, and compare every layer and mapping', async () => {
    const repeated = await buildSequence([{ calculationText: 'יד יד' }]);
    assert(sharedSlots(repeated.index, repeated.forms.get('יד')).every(f => !f.same && !f.cross));
    const s = await buildSequence(sections.slice(0, 7));
    const forms = [...s.forms.values()];
    for (const source of forms) {
        const flags = sharedSlots(s.index, source);
        const others = relatedForms(s, source);
        for (const [i, v] of source.values.entries()) {
            for (const type of ['same', 'cross']) {
                const expected = forms.some(f => f !== source && f.values.some((n,j) => v === n &&
                    ((Math.floor(i/3) === Math.floor(j/3)) === (type === 'same'))));
                assert.equal(flags[i][type], expected);
                assert.equal(others.some(row => row.slots.some(a => a[type].includes(i))), expected);
            }
        }
    }
});

test('line word search keeps source indices, including when combined with earlier filters', () => {
    const lines = ['אור אור', 'האור', 'יהי אור', 'ויהי'].map(text => ({ words: text.split(' ').map(word => ({ word })) }));
    const visible = [1, 2, 3];
    assert.deepEqual(matchingLines(lines, visible, 'אור', true), [2]);
    assert.deepEqual(matchingLines(lines, visible, 'אור', false), [1, 2]);
    assert.equal(matchingLines(lines, visible, '', true), visible);
    const text = 'יְהִי־אוֹר  האור אור';
    assert.equal(highlightLine(text, 'אור', true, raw => '[' + raw + ']').join(''), 'יְהִי־[אוֹר]  האור [אור]');
    assert.equal(highlightLine(text, 'אור', false, raw => '[' + raw + ']').join(''), 'יְהִי־[אוֹר]  [האור] [אור]');
});
