import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildLetterTable } from '../src/core/analysisCore.js';

const read = file => JSON.parse(readFileSync(new URL('../public/corpus/' + file, import.meta.url), 'utf8'));
const sections = new Map(read('manifest.json').divisions.flatMap(g => g.books).flatMap(book =>
    read(book.file).sections.map(s => [s.id, s.calculationText.split(' ')])));
const zero = buildLetterTable('aleph-zero');
const one = buildLetterTable('aleph-one');
function score(words, table = one, layer = 'u') {
    return [...words.join('')].reduce((sum, ch) => sum + table.get(ch)[layer], 0);
}

test('one inserted aleph gives 39 comparisons at 38 positions in 37 sections', () => {
    const pairs = new Set();
    for (const words of sections.values()) {
        for (let i = 1; i < words.length; i++) pairs.add(words[i-1] + ' ' + words[i]);
    }
    assert.equal(pairs.size, 196577);
    const variants = new Map();
    for (const long of pairs) {
        for (let i = 0; i < long.length; i++) {
            if (long[i] !== 'א') continue;
            const short = long.slice(0,i) + long.slice(i+1);
            if (!pairs.has(short)) continue;
            if (!variants.has(short)) variants.set(short, new Set());
            variants.get(short).add(long);
        }
    }
    const hits = [];
    for (const [id, words] of sections) {
        for (let j = 1; j + 1 < words.length; j++) {
            const pair = words.slice(j-1,j+1);
            const alternatives = variants.get(pair.join(' '));
            if (alternatives && score(pair) === j+1) hits.push([id, j+1, [...alternatives].sort()]);
        }
    }
    assert.equal(hits.length,38);
    assert.equal(new Set(hits.map(r => r[0])).size,37);
    assert.equal(hits.flatMap(r => r[2]).length,39);
    assert.deepEqual(hits.filter(r => r[2].length > 1), [['samuel-0156',76,['אכרת את','כראת את']]]);
    assert.equal(score(['בית','שן']),69);
    assert.equal(score(['בית','שאן']),70);
    assert.deepEqual(sections.get('samuel-0200').slice(67,70), ['בית','שן','ויבאו']);
    assert.deepEqual(sections.get('samuel-0318').slice(68,70), ['ותקח','רצפה']);
});

test('following the last two words of a triple in the same MAM section', () => {
    let triples = 0;
    let ends = 0;
    const byWord = [];
    const byLetter = [];
    for (const [id, words] of sections) {
        let first = 1;
        const starts = words.map(w => {
            const start = first;
            first += w.length;
            return start;
        });
        for (let i = 0; i+2 < words.length; i++) {
            triples++;
            if (score(words.slice(i,i+2)) !== i+2) continue;
            ends++;
            const triple = words.slice(i,i+3);
            const position = score(triple);
            const letter = score(triple,zero,'t');
            for (let j = i+2; j+1 < words.length; j++) {
                if (words[j] !== triple[1] || words[j+1] !== triple[2]) continue;
                if (j+1 === position) byWord.push([id,i+1,j+1]);
                if (starts[j] === letter) byLetter.push([id,i+1,j+1,letter]);
            }
        }
    }
    assert.equal(triples,297367);
    assert.equal(ends,1300);
    assert.deepEqual(byLetter,[['chronicles-0470',85,119,443]]);
    assert.deepEqual(byWord.sort(),[
        ['chronicles-0470',85,150], ['chronicles-0474',66,131],
        ['kings-0190',45,88], ['psalms-0016',88,111],
    ]);
    const chase = sections.get('chronicles-0470');
    const phrase = chase.slice(84,87);
    assert.deepEqual(phrase,['ויאמר','מלך','ישראל']);
    assert.equal(score(phrase,zero),137);
    assert.equal(chase[136],'יהושפט');
    assert.deepEqual(chase.slice(146,151),['כי','לא','היה','מלך','ישראל']);
    assert.deepEqual(sections.get('kings-0119').slice(158,161),phrase);
    assert.deepEqual(sections.get('kings-0119').slice(218,223),['כי','לא','מלך','ישראל','הוא']);
    assert.deepEqual(sections.get('kings-0130').slice(84,87),phrase);
});

test('the centre of the second part of Chronicles and the local address of Jehoshaphat', () => {
    const units = [...sections].filter(([id]) => id.startsWith('chronicles-') && id >= 'chronicles-0388');
    const words = units.flatMap(([, w]) => w);
    const letters = words.join('');
    assert.deepEqual([units.length,words.length,letters.length],[165,13315,54917]);
    assert.equal(words[6657],'הוא');
    assert.equal(words[6784],'יהושפט');
    assert.equal(letters[27458],'פ');
    assert.equal(words.slice(0,6784).join('').length,27454);
    assert.equal(units.slice(0,86).flatMap(([, w]) => w).length + 62,6785);
    const names = sections.get('chronicles-0474');
    assert.equal(names.slice(61,68).join(' '),'יהושפט מלך יהודה עם אחזיה מלך ישראל');
    assert.deepEqual([score([names[61]],zero),score([names[61]])],[62,68]);
    assert.equal(names.slice(129,132).join(' '),'יהושפט מלך ישראל');
    for (const id of ['chronicles-0172','samuel-0221']) {
        const section = sections.get(id);
        const text = section.join('');
        assert.equal(section.length,31);
        assert.equal(section[15],'בית');
        assert.equal(text.slice(text.length/2-1,text.length/2+1),'ית');
    }
});
