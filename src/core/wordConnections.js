import { isValueVisible } from './analysisCore.js';

export function getVisibleValuesForWord(word, filters) {
    const values = [];
    if (isValueVisible('H', word.isPrimeH, filters)) values.push(word.hundreds);
    if (isValueVisible('T', word.isPrimeT, filters)) values.push(word.tens);
    if (isValueVisible('U', word.isPrimeU, filters)) values.push(word.units);
    return values;
}

// allWords has one entry per spelling. Repeated layers must count only once.
export function buildFrequencyIndex(allWords, filters, selectedDR) {
    const index = new Map();
    for (const word of allWords) {
        if (selectedDR != null && word.dr !== selectedDR) continue;
        const values = getVisibleValuesForWord(word, filters);
        for (let i = 0; i < values.length; i++) {
            const value = values[i];
            if (values.indexOf(value) !== i) continue;
            if (!index.has(value)) index.set(value, []);
            index.get(value).push(word);
        }
    }
    return index;
}

export function buildWordConnectionIndex(words, filters) {
    const wordsByVisibleValue = new Map();
    const visibleValuesByWord = new Map();
    const sharedValues = new Set();

    words.forEach((wordData) => {
        // Repeated tokens and equal layers within a card count as one spelling.
        if (visibleValuesByWord.has(wordData.word)) return;
        const visibleValues = getVisibleValuesForWord(wordData, filters);
        visibleValuesByWord.set(wordData.word, visibleValues);

        new Set(visibleValues).forEach((value) => {
            if (!wordsByVisibleValue.has(value)) wordsByVisibleValue.set(value, []);
            const spellings = wordsByVisibleValue.get(value);
            spellings.push(wordData.word);
            if (spellings.length === 2) sharedValues.add(value);
        });
    });

    return { wordsByVisibleValue, visibleValuesByWord, sharedValues };
}

export function computeConnectedWordsSet(activeWord, visibleValuesByWord, wordsByVisibleValue) {
    if (!activeWord?.word || !visibleValuesByWord.has(activeWord.word)) return new Set();

    const connected = new Set();
    const activeValues = visibleValuesByWord.get(activeWord.word) || [];

    activeValues.forEach((value) => {
        const hitList = wordsByVisibleValue.get(value);
        if (!hitList) return;
        hitList.forEach((word) => {
            if (word !== activeWord.word) connected.add(word);
        });
    });

    return connected;
}

export function getConnectionValues(words, filters) {
    // The overview only needs the first spelling and whether another exists.
    const first = new Map();
    const shared = new Set();
    for (const word of words) {
        for (const value of getVisibleValuesForWord(word, filters)) {
            if (!first.has(value)) first.set(value, word.word);
            else if (first.get(value) !== word.word) shared.add(value);
        }
    }
    return shared;
}

export function getPinnedClusters(clusters, pinnedWord, filters) {
    if (!pinnedWord) return clusters;
    const index = buildWordConnectionIndex(clusters.flatMap(({ words }) => words), filters);
    if (!index.visibleValuesByWord.has(pinnedWord.word)) return [];
    const connected = computeConnectedWordsSet(pinnedWord, index.visibleValuesByWord, index.wordsByVisibleValue);
    connected.add(pinnedWord.word);
    return clusters.map((cluster) => ({ ...cluster, words: cluster.words.filter((word) => connected.has(word.word)) }))
        .filter(({ words }) => words.length > 0);
}
