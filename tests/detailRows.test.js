import assert from 'node:assert/strict';
import test from 'node:test';
import { buildLineDetails, detailBlocks, hasVisiblePrimeLayer } from '../src/core/detailRows.js';

test('detail rows retain original indices, occurrences and empty export lines after filtering', () => {
    const lines = Array.from({ length: 204 }, (_, i) => ({ words: i % 2 ? ['אב', 'גד', 'אב'] : ['גד'] }));
    const result = buildLineDetails(lines, word => word === 'אב');
    assert.equal(result.lineIndices.length, 102);
    assert.deepEqual(result.lineIndices.slice(100), [201, 203]);
    assert.equal(result.visibleWordsByLine.length, lines.length);
    assert.deepEqual(result.visibleWordsByLine[200], []);
    assert.deepEqual(result.visibleWordsByLine[201], ['אב', 'אב']);
    assert.deepEqual(result.visibleWordPositionsByLine[201], [1, 3]);
    assert.deepEqual(buildLineDetails(lines, () => false).lineIndices, []);
});

test('long lines render independently even with every line expanded', () => {
    const lines = [400, 400, 1, 40000, 1].map(size => ({ words: Array(size).fill('אב') }));
    const result = buildLineDetails(lines, () => true);
    const blocks = detailBlocks(result.lineIndices.length, result.visibleWordsByLine, result.lineIndices);
    assert.deepEqual(blocks, result.lineIndices.map(start => ({ start, end: start + 1 })));
    assert.deepEqual(result.lineIndices, [0, 1, 2, 3, 4]);
    assert.equal(result.visibleWordsByLine[3], lines[3].words);
    assert.equal(result.hasMultiWordLines, true);
});

test('detail blocks cover large tables without skipping or duplicating any rows', () => {
    assert.deepEqual(detailBlocks(0), []);
    assert.deepEqual(detailBlocks(33), [{ start: 0, end: 32 }, { start: 32, end: 33 }]);
    const indices = Array.from({ length: 40_000 }, (_, i) => i * 2);
    const byLine = [];
    for (const i of indices) byLine[i] = ['אב'];
    const blocks = detailBlocks(indices.length, byLine, indices);
    assert.equal(blocks.length, 2500);
    assert.deepEqual(blocks.flatMap(({ start, end }) => indices.slice(start, end)), indices);
});

test('a shared prime total remains visible through any of its enabled layers', () => {
    const prime = { layers: ['עשרות', 'מאות'] };
    assert.equal(hasVisiblePrimeLayer(prime, { U: true }), false);
    assert.equal(hasVisiblePrimeLayer(prime, { H: true }), true);
    assert.equal(hasVisiblePrimeLayer(prime, { T: true }), true);
});
