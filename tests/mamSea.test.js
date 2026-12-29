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
    const keys = 'SEA74 RIM10 HOUSE613 END75 RULE84 START68 POST35 POST161 TEN365 TWIN278 NAME552 LEV84 FOUND59 GIVEN107 BOOK449'.split(' ');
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

test('the promise, 84th words, and equal blocks are counted from explicit boundaries', () => {
    const w = block(407,408);
    assert.deepEqual(lengths(w), [274,1103]);
    assert.equal(w.join('')[551],'ל');
    assert.deepEqual(w.slice(136,138), ['שמי','שם']);
    assert.deepEqual(w.slice(149,151), ['שמי','שם']);
    assert.equal(w[127],'לא');
    assert.equal(w.slice(0,127).join('').length, 551);
    assert.deepEqual(chr(408).slice(50,61), at('kings-0058',52,62));
    assert.deepEqual(lengths(chr(408).slice(61,74)),[13,53]);
    const levites = [...units.values()].filter(u => u.includes('ללוים'));
    const positions = levites.filter(u => u.length >= 84);
    assert.deepEqual([levites.length,positions.length],[24,14]);
    assert.deepEqual(positions.filter(u=>u.length>=85 && sum(u.slice(83,85))===84), [chr(264)]);
    for (const [left,right,p,q] of [[420,422,44,76],[423,424,41,73]]) {
        const side = block(left,right);
        assert.equal(side.length,254);
        assert.deepEqual([side[p-1],side[q-1]], ['את','שלמה']);
        assert.equal(side.slice(0,p-1).join('').length,157);
        assert.deepEqual(lengths(side.slice(p-1,q-1)),[32,120]);
    }
    for (const [a,b] of [[117,130],[131,141]]) {
        assert.equal(block(a,b).length,41);
        assert.equal(block(a,b)[7],'בן');
        assert.equal(block(a,b).slice(0,7).join('').length,32);
    }
    assert.equal(computeCoreResults('שלמה',modeForOrigin(0)).grandTotals.hundreds,254);
    assert.equal(computeCoreResults('בן',modeForOrigin(0)).grandTotals.hundreds,41);
});

test('both discovery verses and the report to the king', () => {
    for (const [id,a,b,n] of [['kings-0195',76,94,77],['chronicles-0536',51,67,67],['samuel-0127',28,56,95]]) {
        const w = at(id,a,b);
        const half = (w.length-1)/2;
        const left = w.slice(0,half).join('').length;
        assert.equal(w[half],'מצאתי');
        assert.equal(w.join('').length,n);
        assert.ok(left<n/2 && left+w[half].length>n/2);
    }
    const found = [...units.values()].flatMap(w=>w.flatMap((t,i)=>t==='מצאתי'?[i+1]:[]));
    assert.equal(found.length,39);
    assert.equal(found.filter(n=>n===59).length,1);
    assert.equal(chr(536)[58],'מצאתי');
    const w = chr(536);
    assert.deepEqual(lengths(w),[214,846]);
    assert.equal(w.slice(0,102).join('').length,420);
    assert.equal(w[102],'הסופר');
    assert.equal(sum(w.slice(101,103)),107);
    assert.equal(sum(at('kings-0195',120,121)),102);
    assert.equal(w.slice(106,108).join(' '),'נתן לי');
    for (const [id,a,b] of [['kings-0195',119,132],['genesis-0081',120,135]]) {
        const line = at(id,a,b);
        assert.equal(line.slice(line.length/2-1,line.length/2+1).join(' '),'נתן לי');
    }
    const totals = text=>computeCoreResults(text,modeForOrigin(0)).grandTotals;
    const phrase = totals('נתן לי');
    assert.deepEqual([phrase.units,phrase.tens,phrase.hundreds],[67,229,409]);
    assert.equal(totals('שפן הסופר').tens,449);
    assert.equal(totals('ספר נתן לי').tens,449);
    assert.equal(block(535,538).length,409);
});

