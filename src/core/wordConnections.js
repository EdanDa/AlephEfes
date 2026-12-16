const LAYER_FLAG = Object.freeze({ U: 1, T: 2, H: 4 });

function getWordLayerMasks(wordData) {
    let primeMask = 0;
    if (wordData.isPrimeU) primeMask |= LAYER_FLAG.U;
    if (wordData.isPrimeT) primeMask |= LAYER_FLAG.T;
    if (wordData.isPrimeH) primeMask |= LAYER_FLAG.H;

    return { availableMask: LAYER_FLAG.U | LAYER_FLAG.T | LAYER_FLAG.H, primeMask };
}

function getFilterMask(filters) {
    let mask = 0;
    if (filters.H) mask |= LAYER_FLAG.H;
    if (filters.T) mask |= LAYER_FLAG.T;
    if (filters.U) mask |= LAYER_FLAG.U;
    return mask;
}

export function getVisibleValuesForWord(wordData, filters) {
    const { availableMask, primeMask } = getWordLayerMasks(wordData);
    const filterMask = getFilterMask(filters);
    const visibleMask = filters.Prime ? (primeMask & filterMask) : (availableMask & filterMask);
    const out = [];

    if ((visibleMask & LAYER_FLAG.H) !== 0) out.push(wordData.hundreds);
    if ((visibleMask & LAYER_FLAG.T) !== 0) out.push(wordData.tens);
    if ((visibleMask & LAYER_FLAG.U) !== 0) out.push(wordData.units);

    return out;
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
    return buildWordConnectionIndex(words, filters).sharedValues;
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
