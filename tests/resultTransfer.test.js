import assert from 'node:assert/strict';
import test from 'node:test';
import { serialize } from 'node:v8';
import { computeCoreResults, computeTransferSource } from '../src/core/analysisCore.js';
import { analysisModes } from '../src/core/analysisModes.js';
import { packResults, unpackResults } from '../src/core/resultTransfer.js';

function transfer(results, comparison = false) {
    const { packet, transfer } = packResults(results, comparison);
    const received = structuredClone(packet, { transfer });
    assert.ok(transfer.every(buffer => buffer.byteLength === 0));
    return received;
}

for (const mode of analysisModes) {
    test('worker preserves source, repeated words and layer totals in ' + mode, async () => {
        for (const text of ['', '  \n\n', 'א\nאא\n ב \n  אב אב\n', '!!!\nבְּרֵאשִׁית־בָּרָא\n\n  א־ב   ג  \r\nשם\nשם', 'תמר שמש פרץ תמר\nאור יד נפש']) {
            const expected = computeCoreResults(text, mode);
            const actual = await unpackResults(transfer(computeTransferSource(text, mode, false)), text);
            assert.deepEqual(actual, expected);
            for (const line of actual.lines) {
                for (const word of line.words) assert.equal(word, actual.wordDataMap.get(word.word));
            }
            const comparison = computeTransferSource(text, mode, true);
            assert.deepEqual(comparison.lines, []);
            const compact = transfer(comparison, true);
            assert.equal(compact.occurrences, undefined);
            assert.deepEqual(await unpackResults(compact, text, true), {
                grandTotals: expected.grandTotals, wordDataMap: expected.wordDataMap,
            });
        }
    });
}

test('prime totals preserve layer grouping, ascending value and line order', async () => {
    const text = 'אב\nכל\nאת';
    const result = computeCoreResults(text, 'aleph-one');
    const restored = await unpackResults(transfer(result), text);
    assert.deepEqual(restored.primeSummary, [
        { line: 1, value: 3, layers: ['יחידות', 'עשרות', 'מאות'] },
        { line: 2, value: 23, layers: ['יחידות'] },
        { line: 3, value: 23, layers: ['יחידות'] },
        { line: 3, value: 131, layers: ['עשרות'] },
        { line: 3, value: 401, layers: ['מאות'] },
    ]);
});

function uniqueLines(count) {
    const letters = 'אבגדהוזחטיכלמנסעפצקרשת';
    return Array.from({ length: count }, (_, i) =>
        [3, 2, 1, 0].map(n => letters[Math.floor(i / 22 ** n) % 22]).join('')).join('\n');
}

test('word IDs grow at 256 and 65536, independent of occurrence count', () => {
    for (const [size, Type] of [[256, Uint8Array], [257, Uint16Array], [65536, Uint16Array], [65537, Uint32Array]]) {
        const text = uniqueLines(size);
        const { packet } = packResults(computeCoreResults(text, 'aleph-zero'));
        assert.ok(packet.occurrences instanceof Type);
        assert.equal(packet.occurrences.at(-1), size - 1);
    }
});

test('large data crosses the worker boundary compactly, without detaching cached values', async () => {
    for (const text of [uniqueLines(40_000), Array(400).fill('יד אב יד אב '.repeat(25)).join('\n')]) {
        const result = computeCoreResults(text, 'aleph-zero');
        const packet = transfer(computeTransferSource(text, 'aleph-zero', false));
        assert.ok(serialize(packet).length < serialize(result).length / 4);
        const restored = await unpackResults(packet, text);
        assert.deepEqual(restored, result);
        assert.equal(restored.totalWordCount, 40_000);
        assert.equal(result.drDistribution.length, 10);
    }
});

test('truncated or invalid worker results are rejected before committing', async () => {
    const text = 'אב גד\nתמר';
    const packet = transfer(computeCoreResults(text, 'aleph-one'));
    await assert.rejects(unpackResults({ ...packet, words: packet.words.slice(1) }, text));
    await assert.rejects(unpackResults({ ...packet, totals: packet.totals.slice(1) }, text));
    await assert.rejects(unpackResults(packet, 'אב גד'));
    packet.occurrences[1] = 9;
    await assert.rejects(unpackResults(packet, text));
});
