import test from 'node:test';
import assert from 'node:assert/strict';
import { buildLetterTable, computeCoreResults, getLetterDetails } from '../src/core/analysisCore.js';
import { MINUS_MODE, isAnalysisMode } from '../src/core/analysisModes.js';
import { normalizeSearchInput } from '../src/core/searchInput.js';
import { matchesSearchQuery } from '../src/core/searchQuery.js';

test('Bet zero shifts both layer boundaries and keeps the three caches separate', () => {
    const table = buildLetterTable(MINUS_MODE);
    for (const [letter, u, t, h] of [['א', -1, -1, -1], ['ב', 0, 0, 0], ['ג', 1, 1, 1],
        ['ל', 10, 10, 10], ['מ', 11, 20, 20], ['ש', 19, 100, 100], ['ת', 20, 110, 200]]) {
        assert.deepEqual(table.get(letter), { u, t, h });
    }
    assert.deepEqual(table.get('ם'), table.get('מ'));
    for (const [id, n] of [['aleph-one', 1], [MINUS_MODE, -1], ['aleph-zero', 0], [MINUS_MODE, -1]]) {
        assert.equal(getLetterDetails('אב', buildLetterTable(id))[0].value, n);
    }
    assert.equal(isAnalysisMode('constructor'), false);
});

test('negative values keep their sign in totals and search and use magnitude for roots', () => {
    const result = computeCoreResults('אבא ב אב ג', MINUS_MODE);
    assert.deepEqual(result.allWords.map(w => w.units), [-2, 0, -1, 1]);
    assert.deepEqual(result.allWords.map(w => w.dr), [2, 0, 1, 1]);
    assert.equal(result.drDistribution[1], 2);
    assert.equal(result.grandTotals.units, -2);
    assert.equal(result.grandTotals.dr, 2);
    assert.equal(result.allWords[0].isPrimeU, false);
    assert.equal(matchesSearchQuery(result.allWords[0], normalizeSearchInput('−2'), { U: true }), true);
    assert.equal(matchesSearchQuery(result.allWords[3], normalizeSearchInput('-1'), { U: true }), false);
});
