import test from 'node:test';
import assert from 'node:assert/strict';
import { hebrewKey, normalizeAnalysisText } from '../src/core/hebrewInput.js';
import { normalizeFieldInput } from '../src/core/searchInput.js';
import { computeCoreResults } from '../src/core/analysisCore.js';
import { buildFrequencyIndex, buildWordConnectionIndex, getConnectionValues } from '../src/core/wordConnections.js';
import { appReducer, initialState } from '../src/state/appReducer.js';

test('physical keys take priority across layouts and unassigned keys stay empty', () => {
    for (const key of ['t', 'T', 'е', 'ف', 'א']) assert.equal(hebrewKey({ code: 'KeyT', key }), 'א');
    assert.equal(hebrewKey({ code: 'Comma', key: 'б' }), 'ת');
    assert.equal(hebrewKey({ code: 'KeyQ', key: 'a' }), '');
    assert.equal(hebrewKey({ code: 'Unidentified', key: 'T' }), 'א');
    assert.equal(hebrewKey({ code: '', key: 'я' }), '');
    assert.equal(normalizeAnalysisText('שָׁלוֹם abc\r\nבש״ד'), 'שלום \nבשד');
});

test('jump targets accept one spelling or a position and ignore unsupported input', () => {
    assert.equal(normalizeFieldInput('wordOrNumber', 'crtah,1'), 'בראשית');
    assert.equal(normalizeFieldInput('wordOrNumber', '100אa!'), '100');
    assert.equal(normalizeFieldInput('wordOrNumber', '🙂Я😀'), '');
    assert.equal(normalizeFieldInput('wordOrNumber', '0'), '0');
    assert.equal(normalizeFieldInput('number', 'xא+1e2!'), '12');
    assert.equal(normalizeFieldInput('number', '40,000', true), '40000');
    assert.equal(normalizeFieldInput('wordOrNumber', 'בְּרֵאשִׁיתabc!12', true), 'בראשית');
    assert.equal(normalizeFieldInput('wordOrNumber', 'abc', true), '');
    assert.equal(normalizeFieldInput('phrase', 'בְּרֵאשִׁית־בָּרָא123abc', true), 'בראשית ברא');
    assert.equal(normalizeFieldInput('wordOrValue', '−12'), '-12');
    assert.equal(normalizeFieldInput('groups', '20+11 -2'), '20+11 -2');
});

test('frequency counts and shared values agree with visible cards across all layer filters', () => {
    const { allWords } = computeCoreResults('תמר שמש פרץ תמר יד אם כל נפש אור אש', 'aleph-minus-one');
    for (let mask = 0; mask < 16; mask++) {
        const filters = { U: !!(mask & 1), T: !!(mask & 2), H: !!(mask & 4), Prime: !!(mask & 8) };
        const reference = buildWordConnectionIndex(allWords, filters);
        const index = buildFrequencyIndex(allWords, filters, null);
        assert.equal(index.size, reference.wordsByVisibleValue.size);
        for (const [value, words] of index) {
            assert.deepEqual(words.map(w => w.word), reference.wordsByVisibleValue.get(value));
        }
        assert.deepEqual(getConnectionValues([...allWords, ...allWords], filters), reference.sharedValues);
        const dr = allWords[0].dr;
        assert.deepEqual(buildFrequencyIndex(allWords, filters, dr), buildFrequencyIndex(allWords.filter(w => w.dr === dr), filters));
    }
});

test('worker results keep the valid line array and repair only malformed rows', () => {
    const receive = lines => appReducer(initialState, { type: 'SET_CORE_RESULTS', payload: { lines } }).coreResults.lines;
    const rows = [{ words: [] }];
    assert.equal(receive(rows), rows);
    const mixed = receive([...rows, null, { words: 'bad' }]);
    assert.equal(mixed[0], rows[0]);
    assert.deepEqual(mixed.slice(1), [{ words: [] }, { words: [] }]);
});
