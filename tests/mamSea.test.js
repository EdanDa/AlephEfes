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

test('temple readings link to the indicated spellings and letter starts', () => {
    const keys = 'SEA74 RIM10 HOUSE613 END75 RULE84 START68 POST35 POST161 TEN365'.split(' ');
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

const lengths = words => [words.length, words.join('').length];
const chr = i => units.get('chronicles-' + String(i).padStart(4, '0'));
const block = (i, j) => Array.from({ length: j-i+1 }, (_, x) => chr(i+x)).flat();

test('two rims align again at the circumference', () => {
    const a = at('kings-0052', 170, 189);
    const b = chr(399).slice(0, 20);
    assert.deepEqual(a.flatMap((t, i) => t === b[i] ? [] : [[i+1,t,b[i]]]),
        [[8,'עד','אל'], [10,'עגל','עגול'], [15,'וקוה','וקו']]);
    for (const w of [a,b]) {
        assert.deepEqual(lengths(w), [20,74]);
        assert.equal(sum([w[6]]), 74);
        assert.deepEqual([7,15,17].map(n => lengths(w.slice(0,n))[1]), [25,55,64]);
        assert.equal(w[15], 'שלשים');
        assert.deepEqual(vector(w.slice(-3)), [24,26,25]);
        assert.equal(sum(w.slice(-3)), chr(399).length);
    }
    assert.deepEqual([block(393,399),block(397,405),block(397,399),block(393,405)].map(lengths),
        [[364,1526],[365,1538],[116,479],[613,2585]]);
    assert.equal(block(393,405).slice(306,309).join(' '), 'יסב אתו סביב');
    assert.equal(block(393,405).slice(0,308).join('').length,1292);
    assert.equal(block(393,404).slice(297,299).join(' '),'שפתו עגול');
});

test('the Levite, pillar, altar and psalm readings preserve actual word and letter boundaries', () => {
    assert.equal(sum(chr(264).slice(82,85)), 121);
    assert.equal(sum(chr(264).slice(83,85)), 84);
    assert.deepEqual(vector(chr(264).slice(79,80)), [59]);
    for (const [w,n,first,last] of [[chr(393),68,282,285],[chr(396),8,32,35],[chr(397),15,61,67],
        [units.get('psalms-0231'),25,106,108],[units.get('kings-0052'),121,478,481]]) {
        assert.equal(lengths(w.slice(0,n-1))[1]+1,first);
        assert.equal(lengths(w.slice(0,n))[1],last);
    }
    const fours = computeCoreResults('ארבע', modeForOrigin(0)).grandTotals;
    assert.deepEqual([fours.tens, fours.hundreds], [161,161]);
    const altar = [...units.values()].flatMap(w => w.flatMap((x,i) => x==='ועשר'?[i+1]:[]));
    assert.equal(altar.length,11);
    assert.equal(altar.filter(x=>x===10).length,1);
    assert.equal(chr(398)[9],'ועשר');
});

test('full verses, excluding verse breaks inside a MAM section boundary', () => {
    const corpus = json('public/corpus/manifest.json');
    const { sections } = json('public/corpus/' + corpus.downloads.tokenLocationsJson);
    const split = new Set(), seen = new Set();
    for (const s of sections) for (const [,,v] of s.verseSpans) {
        if (seen.has(v)) split.add(v);
        seen.add(v);
    }
    const cache = new Map();
    const u = t => {
        if (!cache.has(t)) cache.set(t, sum([t]));
        return cache.get(t);
    };
    const hits=[], starts=[];
    let eligible=0, tails=0, middle=0;
    for (const {sectionId:id, verseSpans} of sections) {
        const unit = units.get(id);
        for (const [p,n,v] of verseSpans) {
            if (split.has(v)) continue;
            const w = at(id,p,p+n-1);
            const chars = w.join('').length;
            if (2*p===unit.length+1) {
                middle++;
                if (p===chars) starts.push(id);
            }
            if (n<=3) continue;
            eligible++;
            if (w.slice(-3).map(u).reduce((a,b)=>a+b)!==unit.length) continue;
            tails++;
            if (w.slice(0,-3).some(t=>u(t)===chars)) hits.push(id);
        }
    }
    assert.deepEqual([eligible,tails,hits.length,middle],[22665,92,7,120]);
    assert.deepEqual(starts.sort(),['chronicles-0393','psalms-0231']);
    const listed = catalog.items.find(c=>c.key==='END75').anchors.map(a=>a.id);
    assert.deepEqual(hits.sort(), listed.sort());
});

