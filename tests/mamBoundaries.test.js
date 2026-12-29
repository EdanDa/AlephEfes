import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { computeCoreResults } from '../src/core/analysisCore.js';
import { modeForOrigin } from '../src/core/analysisModes.js';

const json = path => JSON.parse(readFileSync(new URL('../' + path, import.meta.url), 'utf8'));
const catalog = json('src/data/mamFindings.json');
const books = json('public/corpus/manifest.json').divisions.flatMap(d => d.books)
    .map(b => json('public/corpus/' + b.file).sections);
const units = new Map(books.flat().map(s => [s.id, s.calculationText.split(' ')]));
const at = (id, first, last) => units.get(id).slice(first - 1, last);
const sum = (words, start = 0) => computeCoreResults(words.join(' '), modeForOrigin(start)).grandTotals.units;
const vector = (words, start = 0) => words.map(word => sum([word], start));

test('the boundary readings link to the indicated spellings and letter starts', () => {
    const keys = 'CALL8 TAIL205 UNTIL521 VERB290 SEE500 SIX149 RUN9 CAMP78 CHAIN42 BOY204 COVER552 WINGS480 CUBITS20 MIRROR149'.split(' ');
    const entries = new Map(catalog.items.map(item => [item.key, item]));
    for (const key of keys) {
        const item = entries.get(key);
        assert.ok(item?.anchors.length > 0);
        for (const linked of item.links) assert.ok(entries.get(linked).links.includes(key));
        for (const { id, passages } of item.anchors) for (const p of passages) {
            assert.equal(p.word, units.get(id)[p.n - 1]);
            assert.equal(p.first, at(id, 1, p.n - 1).join('').length + 1);
        }
    }
});

test('all doubled addresses, their first ki boundary, and the two unequal continuations', () => {
    const calls = [];
    for (const [id, words] of units) {
        words.forEach((w, i) => {
            if (w !== 'ויאמר' || words[i+1] !== words[i+2] ||
                words.slice(i+3, i+6).join(' ') !== 'ויאמר הנני ויאמר') return;
            const cut = words.indexOf('כי', i+6);
            assert.ok(cut > i+6);
            const segment = words.slice(i, cut);
            calls.push([id, i+1, segment.length, segment.join('').length, sum(segment), sum(segment, -1)]);
            if (segment[6] !== 'אל') return;
            assert.deepEqual(vector(segment.slice(0, 8)), [45,36,36,45,39,45,11,59]);
            const tail = segment.slice(8);
            assert.equal(sum(tail), 205);
            assert.equal(tail.join('').length, id === 'genesis-0053' ? 22 : 18);
        });
    }
    assert.deepEqual(calls.sort(), [
        ['exodus-0005', 59, 13, 49, 521, 472],
        ['genesis-0053', 178, 15, 57, 521, 464],
        ['genesis-0078', 638, 14, 58, 522, 464],
    ]);
    for (const [id, start] of [['twelve-0125',49],['chronicles-0473',33]]) {
        const section = units.get(id);
        const phrase = section.slice(start-1, section.indexOf('כי', start));
        assert.equal(phrase[0], 'אל');
        assert.equal(sum([phrase[1]], 1), 59);
        assert.equal(sum(phrase.slice(2), 1), 218);
        assert.equal(sum(phrase, 1), 290);
    }
});

test('the two inspection phrases, the two sixth days and the three maximal runs', () => {
    const see = [], sixth = [], runs = [];
    for (const book of books) {
        let prev = null, length = 0;
        for (const { id } of book) {
            const w = units.get(id);
            if (w[148] === 'הששי') sixth.push(id);
            w.forEach((word, i) => {
                if (word === 'וירא' && w[i+2] === 'את' && w[i+3] === 'כל') {
                    assert.deepEqual(vector(w.slice(i, i+4)), [33,36,21,21]);
                    see.push([id, i+1, w.length, w.slice(0,i).join('').length+1, w.slice(0,w.indexOf('והנה', i)).join('').length]);
                }
            });
            const end = w.length >= 5 ? w.slice(-5).join(' ') : null;
            length = end && end === prev ? length+1 : 1;
            if (length === 7) runs.push([end, length]);
            if (length > 7) runs.at(-1)[1] = length;
            prev = end;
        }
    }
    assert.deepEqual(see, [['genesis-0006',135,149,500,518],['exodus-0198',134,149,484,500]]);
    assert.deepEqual(sixth, ['genesis-0006', 'exodus-0090']);
    assert.equal(units.get('exodus-0090').length, 231);
    assert.equal(computeCoreResults('שבת', 'aleph-zero').grandTotals.tens, 231);
    assert.deepEqual(units.get('exodus-0090').flatMap((w,i) => w === 'שבת' ? [i+1] : []), [169,207,219]);
    assert.deepEqual(runs, [['כאשר צוה יהוה את משה',7],['כאשר צוה יהוה את משה',7],['ועל מחלקתו עשרים וארבעה אלף',9]]);
});

test('the repeated names are compared at every displayed position', () => {
    for (const i of [182,216]) assert.deepEqual(vector(at('numbers-0152',i,i+6)), [39,24,55,48,35,55,39]);
    for (const [id,i] of [['chronicles-0064',34],['chronicles-0064',70],['chronicles-0093',45],['chronicles-0100',44]]) {
        assert.deepEqual(vector(at(id,i,i+7),2), [54,61,42,25,42,49,42,25]);
    }
});

test('hearing, atonement, and the two descriptions of the wings', () => {
    const calc = word => {
        const t = computeCoreResults(word, 'aleph-zero').grandTotals;
        return [t.units, t.tens, t.hundreds];
    };
    const spans = new Map(json('public/corpus/aleph-efes-tanakh-token-locations.json').sections.map(s => [s.sectionId,s.verseSpans]));
    assert.equal(spans.get('genesis-0051').find(([n]) => n === 205)[3], 1);
    assert.equal(at('genesis-0051',205,210).join(' '), 'וישמע אלהים את קול הנער ויקרא');
    for (const word of at('genesis-0051',209,210)) assert.deepEqual(calc(word),[51,204,204]);
    assert.equal(calc('ישמעאל')[1],229);
    assert.equal(at('genesis-0051',229,229)[0],'הנער');
    for (const [id,x,y,profile,starts] of [
        ['leviticus-0053','בעדו','ובעד',[24,69,69],[97,158,272,399]],
        ['kings-0051','כנף','הכרוב',[39,120,120],[133,138]]
    ]) {
        const w = units.get(id);
        assert.deepEqual(w.flatMap((v,i) => v===x && w[i+1]===y ? [i+1] : []), starts);
        assert.deepEqual(calc(x), profile);
        assert.deepEqual(calc(y), profile);
        assert.equal((calc(x)[1]+calc(y)[1])*starts.length,w.length);
    }
    const center = s => s.slice(Math.floor((s.length-1)/2), Math.floor(s.length/2)+1);
    const lev = units.get('leviticus-0053'), chr = units.get('chronicles-0394');
    assert.deepEqual(center(lev),['כל','קהל']);
    assert.equal(at('leviticus-0053',1,276).join('').length,(lev.join('').length+1)/2);
    assert.equal(at('kings-0049',2,6).join(' '),'בשמונים שנה וארבע מאות שנה');
    assert.equal(at('kings-0051',131,140).join(' '),'וחמש אמות כנף הכרוב האחת וחמש אמות כנף הכרוב השנית');
    assert.equal(chr.length,88);
    assert.equal(chr.join('').length,375);
    assert.equal(at('chronicles-0394',1,44).join('').length,188);
    assert.deepEqual(center(chr),['אמות','עשרים']);
    assert.equal(spans.get('chronicles-0394').find(([n]) => n===41)[1],20);
    assert.deepEqual(chr.flatMap((v,i) => v === 'חמש' ? [i+1] : []),[49,56,65,72]);
    for (const n of [195,201]) {
        const w = units.get('exodus-0'+n);
        assert.equal(w.length,35);
        assert.equal(w.slice(-5).join(' '),'כאשר צוה יהוה את משה');
    }
    for (const id of ['exodus-0198','genesis-0007']) assert.deepEqual(center(units.get(id)),['אשר']);
});
