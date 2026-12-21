import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { modeForOrigin } from '../src/core/analysisModes.js';
import { buildLetterTable } from '../src/core/analysisCore.js';

const read = file => JSON.parse(readFileSync(new URL('../' + file, import.meta.url),'utf8'));
const books = read('public/corpus/manifest.json').divisions.flatMap(d => d.books)
    .map(b => read('public/corpus/' + b.file).sections.map(s => [s.id, s.calculationText.split(' ')]));
const sections = new Map(books.flat());
const scale = d => {
    const table = buildLetterTable(modeForOrigin(d));
    return (word, layer) => [...word].reduce((sum, c) => sum + table.get(c)[layer],0);
};
const zero = scale(0);

test('reciprocal Tens positions are complete in each mapping with fixed one-based positions', () => {
    const cards = read('src/data/mamFindings.json').items.filter(c => /^RP[0-4]\d+$/.test(c.key));
    assert.equal(cards.length,1680);
    for (let d=-2; d<=2; d++) {
        const score = scale(d);
        const pairs = [];
        for (const [id,w] of sections) {
            const values = w.map(x => score(x,'t'));
            for (const [i,j] of values.entries()) {
                if (j > i+1 && values[j-1] === i+1) pairs.push([id,i+1,j]);
            }
        }
        const actual = cards.filter(c=>Number(c.key[2]) === d+2).map(c=>{
            assert.equal(c.anchors.length,1);
            const [{id,passages}] = c.anchors;
            return [id,...passages.map(p=>p.n)];
        });
        assert.equal(pairs.length,[480,403,333,252,212][d+2]);
        assert.deepEqual(actual.sort(),pairs.sort());
        if (d===0) {
            const between = pairs.filter(([id,i,j])=>{
                const words=sections.get(id), x=words[i-1], k=i+score(x,'u');
                return i<k && k<j && words[k-1]===x;
            });
            assert.deepEqual(between,[['daniel-0013',30,170],['leviticus-0090',49,138]]);
        }
    }
});

test('Jubilee, the four measurements, the two centres at Carmel and the parallel prophecies', () => {
    const get = id => sections.get(id);
    const law=get('leviticus-0090'), next=get('leviticus-0091');
    assert.equal(law.slice(0,49).join('').length,next.join('').length);
    assert.equal(next.join('').length,199);
    assert.equal(law.slice(0,38).join('').length,zero('לאחזתו','t'));
    assert.equal(law[48],law[87]);
    assert.equal(zero(law[48],'u'),88-49);
    assert.equal(scale(1)('אישאלאחזתו','u'),138-49);
    const water=get('ezekiel-0182');
    assert.deepEqual(water.flatMap((x,i)=>x==='וימד' && water[i+1]==='אלף'?[i+1]:[]),[178,185,191,196]);
    assert.equal(water[zero('מיאפסים','t')-1],'נחל');
    assert.equal(water.slice(0,35).join('').length+1,zero('וימדאלף','t'));
    assert.equal(get('proverbs-0021').slice(1843,1852).reduce((s,w)=>s+zero(w,'u'),0),water.length);
    assert.equal(water.filter(x=>x==='מאחזתו').length,2);
    const fire=get('kings-0108');
    assert.deepEqual(fire.slice(fire.length/2-1,fire.length/2+1),['אש','יהוה']);
    assert.equal(fire.join('').slice(1503,1505),'ים');
    assert.deepEqual(['האלהים','הבעל'].map(x=>fire.filter(w=>w===x).length),[7,7]);
    const a=get('kings-0118').concat(get('kings-0119').slice(0,75));
    const b=get('chronicles-0468').concat(get('chronicles-0469'));
    assert.equal(a.length,367);
    assert.equal(b.length,a.length);
    assert.deepEqual(a.slice(361),b.slice(361));
    assert.equal(a[365],'עליך');
});

test('all equal adjacent runs of sections and the three measures of the shared word', () => {
    const tables=[-2,-1,0,1,2].map(scale);
    const both=[];
    let count=0;
    for (const book of books) {
        // Extend the shorter side away from each possible boundary.
        const words=book.flatMap(b=>b[1]);
        let mid=0;
        for(let cut=1;cut<book.length;cut++) {
            mid+=book[cut-1][1].length;
            let l=cut, r=cut, left=0, right=0;
            while (true) {
                if (left===right && left>0) {
                    count++;
                    const a=words.slice(mid-left,mid), b=words.slice(mid,mid+right);
                    const shared=new Set(b);
                    for(const name of new Set(a)) if(shared.has(name)) {
                        tables.forEach((score,ix)=>{
                            if(score(name,'h')!==left) return;
                            for(const block of [a,b]) {
                                const first=score(name,'u'), last=left-score(name,'t');
                                if(first!==last && block[first-1]===name && block[last-1]===name)
                                    both.push([book[l][0],book[cut][0],book[r-1][0],block===b,ix-2,name,first,last,left]);
                            }
                        });
                    }
                }
                if(left<=right) {
                    if(!l) break;
                    left+=book[--l][1].length;
                } else {
                    if(r===book.length) break;
                    right+=book[r++][1].length;
                }
            }
        }
    }
    assert.equal(count,7405);
    assert.deepEqual(both,[['chronicles-0420','chronicles-0423','chronicles-0424',true,0,'שלמה',47,90,254]]);
    assert.equal(sections.get('chronicles-0424')[163],'שלמה');
});

test('Solomon and the queen in both accounts, with independent word and letter positions', () => {
    const k = sections.get('kings-0067');
    const c = sections.get('chronicles-0424');
    for (const [words, shift] of [[k, 5], [c, 0]]) {
        assert.equal(words.slice(4, 6).join(' '), 'שמע שלמה');
        assert.equal(words.slice(51 + shift, 53 + shift).join(' '), 'חכמת שלמה');
        assert.equal(words.slice(6, 10).join('').length, 16);
        assert.equal(words.join('').slice(37, 43), 'בחידות');
        assert.equal(words.slice(90 + shift, 109 + shift).join(''), words.join('').slice(354, 427));
        assert.equal(words.slice(99 + shift, 104 + shift).join('').length, 19);
    }
    assert.equal(zero('שמע', 'u'), 53 - 6);
    assert.equal(zero('שלמה', 'u'), 53 - 6);
    assert.equal(zero(c.slice(6, 10).join(''), 'u'), c.length - 53);
    assert.equal(zero('שלמה', 't'), c.length - 53);
    assert.equal(k.join('').slice(385, 404), 'החציהוספתחכמהוטובאל');
    assert.equal(c.join('').slice(385, 404), 'חצימרביתחכמתךיספתעל');
});

test('all cross-book runs of at least five shared words that start at the same letter but different words', () => {
    // Join matching five-word windows. Only the first window in a longer match starts a run.
    const seen = new Map();
    const runs = [];
    for (const [book, units] of books.entries()) {
        for (const [id, words] of units) {
            let letter = 1;
            for (let i = 0; i + 5 <= words.length; letter += words[i++].length) {
                const key = letter + ' ' + words.slice(i, i + 5).join(' ');
                const prior = seen.get(key) ?? [];
                for (const [other, oldId, j] of prior) {
                    if (other === book || i === j) continue;
                    const earlier = sections.get(oldId);
                    if (i && j && words[i - 1] === earlier[j - 1]) continue;
                    let n = 5;
                    while (i + n < words.length && words[i + n] === earlier[j + n]) n++;
                    runs.push({ id, oldId, i, j, n, letter });
                }
                prior.push([book, id, i]);
                seen.set(key, prior);
            }
        }
    }
    assert.equal(runs.length, 10);
    assert.equal(new Set(runs.map(r => r.id + '/' + r.oldId)).size, 9);
    assert.equal(Math.max(...runs.map(r => r.n)), 9);
    assert.deepEqual(runs.filter(r => r.id === 'chronicles-0424' && r.oldId === 'kings-0067')
        .map(r => [r.i + 1, r.j + 1, r.letter, r.n]), [[91, 96, 355, 9], [105, 110, 405, 5]]);
    const endpoints = new Set();
    for (const { id, oldId, i, j, n } of runs) {
        for (const [slug, p] of [[id, i], [oldId, j]]) {
            endpoints.add(slug + '.' + (p + 1));
            endpoints.add(slug + '.' + (p + n));
        }
    }
    const card = read('src/data/mamFindings.json').items.find(c => c.key === 'ALIGN355');
    assert.deepEqual(new Set(card.anchors.flatMap(a => a.passages.map(p => a.id + '.' + p.n))), endpoints);
});
