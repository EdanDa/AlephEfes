import test from 'node:test';
import assert from 'node:assert/strict';
import { computeCoreResults } from '../src/core/analysisCore.js';
import { getVisibleValuesForWord, buildWordConnectionIndex, computeConnectedWordsSet, getConnectionValues } from '../src/core/wordConnections.js';

const wordA = {
    word: 'אב',
    units: 5,
    tens: 14,
    hundreds: 14,
    isPrimeU: true,
    isPrimeT: false,
    isPrimeH: false,
};

const wordB = {
    word: 'גד',
    units: 14,
    tens: 14,
    hundreds: 104,
    isPrimeU: false,
    isPrimeT: false,
    isPrimeH: true,
};

const wordC = {
    word: 'הו',
    units: 20,
    tens: 20,
    hundreds: 20,
    isPrimeU: true,
    isPrimeT: false,
    isPrimeH: false,
};

test('getVisibleValuesForWord respects layer and Prime filters', () => {
    assert.deepEqual(getVisibleValuesForWord(wordA, { U: true, T: true, H: true, Prime: false }), [14, 14, 5]);
    assert.deepEqual(getVisibleValuesForWord(wordA, { U: true, T: true, H: true, Prime: true }), [5]);
    assert.deepEqual(getVisibleValuesForWord(wordB, { U: false, T: false, H: true, Prime: true }), [104]);
    assert.deepEqual(getVisibleValuesForWord(wordB, { U: false, T: true, H: false, Prime: false }), [14]);
});

test('buildWordConnectionIndex builds lookup maps for visible values', () => {
    const { wordsByVisibleValue, visibleValuesByWord } = buildWordConnectionIndex([wordA, wordB, wordC], { U: true, T: true, H: true, Prime: false });

    assert.deepEqual(visibleValuesByWord.get('אב'), [14, 14, 5]);
    assert.deepEqual(visibleValuesByWord.get('גד'), [104, 14, 14]);
    assert.deepEqual(visibleValuesByWord.get('הו'), [20, 20, 20]);

    assert.deepEqual(wordsByVisibleValue.get(14), ['אב', 'גד']);
    assert.deepEqual(wordsByVisibleValue.get(5), ['אב']);
});

test('shared values require another spelling within the current scope and visible layers', () => {
    const filters = { U: true, T: true, H: true, Prime: false };
    const { allWords } = computeCoreResults('תמר שמש פרץ תמר', 'aleph-minus-one');
    const [tamar, sun] = allWords;
    const shared = (words, overrides) => buildWordConnectionIndex(words, { ...filters, ...overrides }).sharedValues;
    assert.deepEqual(shared(allWords), new Set([49, 220]));
    assert.deepEqual(shared(allWords, { T: false }), new Set([49, 220]));
    assert.deepEqual(shared([tamar, sun], { T: false }), new Set([49]));
    assert.deepEqual(shared([tamar, sun], { Prime: true }), new Set());
    assert.deepEqual(shared([sun, sun]), new Set());
    assert.deepEqual(shared([tamar]), new Set());
});

test('computeConnectedWordsSet returns words sharing visible values with active word', () => {
    const { wordsByVisibleValue, visibleValuesByWord } = buildWordConnectionIndex([wordA, wordB, wordC], { U: true, T: true, H: true, Prime: false });
    const connected = computeConnectedWordsSet(wordA, visibleValuesByWord, wordsByVisibleValue);

    assert.equal(connected.has('גד'), true);
    assert.equal(connected.has('הו'), false);
    assert.equal(connected.has('אב'), false);
});

test('getConnectionValues counts sharing across distinct words only', () => {
    const repeatedWord = {
        word: 'עח',
        units: 78,
        tens: 51,
        hundreds: 78,
        isPrimeU: false,
        isPrimeT: false,
        isPrimeH: false,
    };
    const uniqueWord = {
        word: 'יחיד',
        units: 12,
        tens: 30,
        hundreds: 300,
        isPrimeU: false,
        isPrimeT: false,
        isPrimeH: false,
    };

    const connectionValues = getConnectionValues([repeatedWord, uniqueWord], { U: true, T: true, H: true, Prime: false });
    assert.equal(connectionValues.has(78), false);
    assert.equal(connectionValues.has(51), false);
    assert.equal(connectionValues.has(12), false);

    const sharedAcrossWords = getConnectionValues([repeatedWord, { ...uniqueWord, units: 78 }], { U: true, T: true, H: true, Prime: false });
    assert.equal(sharedAcrossWords.has(78), true);
});
