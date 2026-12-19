import test from 'node:test';
import assert from 'node:assert/strict';
import { buildLetterTable, computeCoreResults, MAX_LETTER_VALUE } from '../src/core/analysisCore.js';
import { adjacentModes, analysisModes, isAnalysisMode, modeForOrigin, modeStarts, referenceModes, rtlModeOrder } from '../src/core/analysisModes.js';
import { packResults } from '../src/core/resultTransfer.js';

test('the five shortcuts and every integer origin use the same three decimal scales', () => {
    assert.deepEqual(rtlModeOrder.map(mode => modeStarts[mode]), [2, 1, 0, -1, -2]);
    assert.deepEqual(referenceModes, ['aleph-zero', 'aleph-one', 'aleph-minus-one']);
    assert.equal(new Set(analysisModes).size, 41);
    for (let start = -20; start <= 20; start++) {
        const mode = modeForOrigin(start);
        assert.equal(isAnalysisMode(mode), true);
        assert.equal(modeStarts[mode], start);
        const around = adjacentModes(mode);
        assert.ok(around.includes(mode));
        assert.equal(around.length, 3);
        assert.equal(modeStarts[around[2]] - modeStarts[around[0]], 2);
        const table = buildLetterTable(mode);
        for (const [i, letter] of [...'אבגדהוזחטיכלמנסעפצקרשת'].entries()) {
            const u = start + i;
            const t = u + 9 * Math.max(u - 10, 0);
            assert.deepEqual(table.get(letter), { u, t, h: t + 90 * Math.max(u - 19, 0) });
        }
        assert.deepEqual(table.get('ץ'), table.get('צ'));
        assert.equal(computeCoreResults('את', mode).grandTotals.units, 2 * start + 21);
    }
    for (const invalid of [-21, 21, 1.2, Infinity, NaN, '0']) assert.throws(() => modeForOrigin(invalid), RangeError);
    for (const invalid of [null, ['aleph-one'], 'aleph-21', 'aleph-minus-21', 'constructor']) assert.equal(isAnalysisMode(invalid), false);
});

test('shifted Hundreds can exceed signed 32-bit totals in worker packets', () => {
    assert.equal(MAX_LETTER_VALUE, 2300);
    const result = computeCoreResults('ת', modeForOrigin(20));
    const size = Math.floor(0x7fffffff / MAX_LETTER_VALUE) + 1;
    result.totalLetterCount = size;
    assert.ok(packResults(result).packet.words instanceof Int32Array);
    const big = size * MAX_LETTER_VALUE;
    result.lines[0] = { ...result.lines[0], words: [result.allWords[0], result.allWords[0]],
        totals: { units: 0, tens: 0, hundreds: big } };
    result.totalWordCount = 2;
    assert.equal(packResults(result).packet.totals[2], big);
    result.allWords[0] = { ...result.allWords[0], hundreds: big };
    assert.equal(packResults(result, true).packet.words[2], big);
    result.allWords[0] = { ...result.allWords[0], units: -big };
    assert.equal(packResults(result, true).packet.words[0], -big);
});
