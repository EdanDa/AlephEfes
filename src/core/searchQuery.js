function getVisibleNumericValues(wordData, filters) {
    const values = [];

    if (filters.U) values.push(wordData.units);
    if (filters.T) values.push(wordData.tens);
    if (filters.H) values.push(wordData.hundreds);

    return values;
}

function parseSearchGroups(searchTerm = '') {
    return searchTerm
        .trim()
        .split(/\s+/)
        .filter(Boolean)
        .map((group) => group.split('+').map((part) => part.trim()));
}

function compileGroup(terms, filters) {
    if (terms.includes('')) return () => false;
    const targets = terms.map(term => /^-?\d+$/.test(term) ? Number(term) : term);
    return word => {
        let values;
        return targets.every(target => {
            if (typeof target === 'string') return word.word === target;
            values ??= getVisibleNumericValues(word, filters);
            return values.includes(target);
        });
    };
}

function groupMatchesWord(wordData, groupTerms, filters) {
    return compileGroup(groupTerms, filters)(wordData);
}

export function createSearchMatcher(searchTerm, filters) {
    const groups = parseSearchGroups(searchTerm).map(terms => compileGroup(terms, filters));
    return word => groups.length === 0 || groups.some(matches => matches(word));
}

function matchesSearchQuery(wordData, searchTerm, filters) {
    return createSearchMatcher(searchTerm, filters)(wordData);
}

export { getVisibleNumericValues, parseSearchGroups, groupMatchesWord, matchesSearchQuery };
