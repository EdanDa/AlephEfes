import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { auditCentres, summary } from '../scripts/audit-centres.mjs';

const read = name => JSON.parse(readFileSync(new URL('../' + name, import.meta.url), 'utf8'));
const edition = read('src/data/mamFindings.json');
const rows = auditCentres();

test('all five origin comparisons count distinct sections', () => {
    assert.deepEqual(summary(rows), [
        ['CMW',52,70,71,56,58], ['CML',46,38,57,32,28],
        ['triplet',4,3,5,2,3], ['seven',15,6,5,5,5], ['opening',0,0,1,0,0],
    ]);
    assert.deepEqual(rows.filter(r => r.rule === 'opening').map(r => [r.id,r.offset,r.position,r.word]),
        [['psalms-0239',0,20,'אל']]);
    const matches = rows.filter(r => r.rule === 'CMW');
    const both = matches.filter((r,i) => r.layers.includes('U') && matches.slice(i+1).some(other =>
        other.id === r.id && other.offset === r.offset && other.layers.includes('U')));
    assert.deepEqual(both.map(r => [r.id,r.offset,r.word]), [['psalms-0230',0,'צדקך']]);
    const lengths = new Map();
    for (const { word, target } of matches.filter(r => r.offset === 0)) {
        if (!lengths.has(word)) lengths.set(word, new Set());
        lengths.get(word).add(target);
    }
    assert.deepEqual(new Map([...lengths].filter(([, set]) => set.size > 1)),
        new Map([['בית',new Set([31,310])],['את',new Set([21,120])]]));
});

test('the reading indexes contain every qualifying central word once', () => {
    for (const rule of ['CMW','CML']) {
        const expected = rows.filter(r => !r.offset && r.rule === rule)
            .map(r => [r.id,r.position,r.word,r.target].join(':'));
        const actual = edition.items.filter(c => c.key.startsWith(rule)).flatMap(c => c.anchors.flatMap(a =>
            a.passages.map(p => [a.id,p.n,p.word,rule === 'CMW' ? p.length : p.letters].join(':'))));
        assert.deepEqual(actual.sort(), expected.sort());
    }
});

test('published comparisons keep both overlapping seven-word spans and every triplet', () => {
    for (const [rule, key] of [['seven','JOB837'], ['triplet','FLANK64']]) {
        const card = edition.items.find(c => c.key === key);
        const selected = rows.filter(r => !r.offset && r.rule === rule);
        assert.equal(selected.length, rule === 'seven' ? 6 : 5);
        for (const row of selected) {
            const evidence = card.anchors.find(a => a.id === row.id).passages;
            for (const pos of [row.position, row.position + row.width - 1]) {
                assert.ok(evidence.some(p => p.n === pos), row.id + ' at ' + pos);
            }
        }
    }
});
