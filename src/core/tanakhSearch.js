// The occurrence index stores one-based positions in the canonical ketiv text.
export function buildSpellingIndex({ sectionIds, occurrencesByWord, bookStarts, boundariesAfter }) {
    const sections = sectionIds.map(() => []);
    const letterCounts = new Uint32Array(sectionIds.length);
    for (const [word, occurrences] of Object.entries(occurrencesByWord)) {
        // Index keys are unpointed calculation words, including final letters.
        for (const [section, position] of occurrences) {
            sections[section][position - 1] = word;
            letterCounts[section] += word.length;
        }
    }
    const offsets = [0];
    for (const section of sections) offsets.push(offsets.at(-1) + section.length);
    const bookOffsets = bookStarts.map(([section, position]) => offsets[section] + position - 1);
    bookOffsets.push(offsets.at(-1));
    return { occurrencesByWord, tokens: sections.flat(), offsets, bookOffsets, sectionIds, boundariesAfter, letterCounts };
}

const countConditions = /(?:^| )(?:(או|וגם|ו) *(?:עם )?)?(לפחות|לכל היותר|עד|מעל|יותר מ|פחות מ|[<>]=?|[≤≥=])? *(\d+)(?: *(?:-|עד) *(\d+))? *(מילים|מלים|מילה|מלה|אותיות|אות)(?= |$)/gu;

function bounds(operator, n, end) {
    switch (operator) {
        case 'לפחות': case '>=': case '≥': return [n, Infinity];
        case 'מעל': case 'יותר מ': case '>': return [n + 1, Infinity];
        case 'לכל היותר': case 'עד': case '<=': case '≤': return [0, n];
        case 'פחות מ': case '<': return [0, n - 1];
        default: return [n, end ?? n];
    }
}

// Each group is a conjunction. A Hebrew "or" starts a new alternative.
// Text outside the counts is an exact phrase required in the same section.
export function parseSectionQuery(query) {
    if (!/\d/.test(query)) return null;
    const groups = [[]];
    let invalid = false;
    let expression = query.trim().replace(/\s+/gu, ' ')
        .replace(/^פרש(?:יות|ות|י?ה) +(?:(?:עם|בת|בנות|שיש בהן|שיש בה|בעלות|בעלת) +)?/u, '')
        .replace(/בין +(\d+) +ל *(\d+)/gu, '$1-$2')
        .replace(/(\d+) או (\d+) (מילים|מלים|אותיות)/gu, '$1 $3 או $2 $3');
    if (/^(?:מילים|מלים|אותיות) *[<>=≤≥]/u.test(expression)) {
        expression = expression.replace(/(מילים|מלים|אותיות) *([<>]=?|[≤≥=]) *(\d+)/gu, '$2$3 $1');
    }
    const phrase = expression
        .replace(countConditions, (_, join, operator, from, to, unit) => {
            if (join === 'או') groups.push([]);
            const n = Number(from), end = to == null ? undefined : Number(to);
            if (!Number.isSafeInteger(n) || (to && (operator || !Number.isSafeInteger(end) || n > end))) invalid = true;
            const [min, max] = bounds(operator, n, end);
            groups.at(-1).push({ field: unit.startsWith('אות') ? 'letterCount' : 'wordCount', min, max });
            return ' ';
        })
        .trim().replace(/ +/g, ' ')
        .replace(/^(?:ועם|עם|שיש בהן|שיש בה|המכילות|המכילה|שמכילות|שמכילה|ובהן|ובה) (?:את המילה |את הצירוף )?/u, '')
        .replace(/ (?:עם|בפרשיות עם)$/u, '');
    if (invalid || groups.some(group => !group.length) || /[^א-ת ]/u.test(phrase) || /^(?:או|ו|וגם|עם)$/u.test(phrase)) {
        return { invalid: true };
    }
    return { groups, words: phrase ? phrase.split(' ') : [] };
}

export function findSectionMatches(index, query) {
    if (query.invalid) return [];
    const { offsets, letterCounts } = index;
    const firstMatch = new Map();
    if (query.words.length) {
        for (const hit of findSpellingMatches(index, query.words)) {
            if (hit.section === hit.endSection && !firstMatch.has(hit.section)) firstMatch.set(hit.section, hit);
        }
    }
    const hits = [];
    for (let section = 0; section < letterCounts.length; section++) {
        const match = firstMatch.get(section);
        if (query.words.length && !match) continue;
        const counts = { wordCount: offsets[section + 1] - offsets[section], letterCount: letterCounts[section] };
        if (!query.groups.some(group => group.every(({ field, min, max }) => counts[field] >= min && counts[field] <= max))) continue;
        const location = match ?? { section, endSection: section, start: offsets[section], end: offsets[section + 1] };
        hits.push({ ...location, ...counts });
    }
    return hits;
}

// Both offset tables end with the exclusive end of the corpus.
function containingInterval(offsets, position) {
    let low = 0, high = offsets.length - 1;
    while (low + 1 < high) {
        const mid = Math.floor((low + high) / 2);
        if (offsets[mid] <= position) low = mid;
        else high = mid;
    }
    return low;
}

export function findSpellingMatches({ occurrencesByWord, tokens, offsets, bookOffsets }, words) {
    const hits = [];
    for (const [section, position] of occurrencesByWord[words[0]] || []) {
        const start = offsets[section] + position - 1;
        const end = start + words.length;
        const book = containingInterval(bookOffsets, start);
        if (end > bookOffsets[book + 1] || !words.every((word, i) => tokens[start + i] === word)) continue;
        const endSection = end <= offsets[section + 1] ? section : containingInterval(offsets, end - 1);
        hits.push({ section, endSection, position, endPosition: end - offsets[endSection], start, end, book });
    }
    return hits;
}

export function matchesSectionFilter(index, hit, filter) {
    const crossed = hit.endSection - hit.section;
    switch (filter) {
        case 'all': return true;
        case 'within': return crossed === 0;
        case 'whole': return crossed === 0 && hit.position === 1 && hit.end === index.offsets[hit.section + 1];
        case 'across': return crossed > 0;
        default:
            if (filter.startsWith('count:')) return crossed === Number(filter.slice(6));
            return index.boundariesAfter.slice(hit.section, hit.endSection).some(boundary => boundary.normalizedType === filter);
    }
}

export function variantSpellings(families, query) {
    const bySpelling = new Map();
    for (const { forms, lemma, morph } of families) {
        const queryBases = new Set(forms.filter(([word, base]) => word === query || base === query).map(([, base]) => base));
        if (!queryBases.size) continue;
        for (const [spelling, base, offsets] of forms) {
            if (spelling === query) continue;
            if (!bySpelling.has(spelling)) bySpelling.set(spelling, { spelling, positions: [], readings: [] });
            const group = bySpelling.get(spelling);
            for (const offset of offsets) group.positions.push(offset);
            for (const queryBase of queryBases) group.readings.push({ queryBase, base, lemma, morph });
        }
    }
    for (const group of bySpelling.values()) group.positions.sort((a, b) => a - b);
    return [...bySpelling.values()].sort((a, b) => a.spelling.localeCompare(b.spelling, 'he'));
}

export function hitAtWord(index, start) {
    const section = containingInterval(index.offsets, start);
    const position = start - index.offsets[section] + 1;
    return { start, end: start + 1, section, endSection: section, position, endPosition: position,
        book: containingInterval(index.bookOffsets, start) };
}

// Locate the selected words without changing the source's niqqud, cantillation or maqaf.
export function sourceMatchRange(source, position, length) {
    let ordinal = 0, start = 0;
    for (const token of source.matchAll(/[א-ת][א-ת\p{M}]*/gu)) {
        ordinal++;
        if (ordinal === position) start = token.index;
        if (ordinal === position + length - 1) return [start, token.index + token[0].length];
    }
    return null;
}
