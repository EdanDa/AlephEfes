import { analysisTokens } from './analysisCore.js';

// Group adjacent rows for measurement. A long passage should not force its
// neighbours' word tables into the DOM when "expand all" is active.
export function detailBlocks(count, byLine, indices) {
    const blocks = [];
    const limit = byLine ? 16 : 32;
    let start = 0;
    let words = 0;
    for (let i = 0; i < count; i++) {
        const size = byLine ? byLine[indices[i]].length : 0;
        if (i > start && (i - start >= limit || words + size > 128)) {
            blocks.push({ start, end: i });
            start = i;
            words = 0;
        }
        words += size;
    }
    if (count) blocks.push({ start, end: count });
    return blocks;
}

export function buildLineDetails(lines, isVisible) {
    const visibleWordsByLine = [];
    const visibleWordPositionsByLine = [];
    const lineIndices = [];
    let hasMultiWordLines = false;

    lines.forEach(({ words }, lineIndex) => {
        if (words.length > 1) hasMultiWordLines = true;
        // Keep all source indices for exports, even when a line is filtered out.
        let visible = words;
        if (!words.every(isVisible)) {
            const positions = [];
            visible = words.filter((word, index) => {
                if (!isVisible(word)) return false;
                positions.push(index + 1);
                return true;
            });
            visibleWordPositionsByLine[lineIndex] = positions;
        }
        visibleWordsByLine.push(visible);
        if (visible.length) lineIndices.push(lineIndex);
    });
    return { visibleWordsByLine, visibleWordPositionsByLine, lineIndices, hasMultiWordLines };
}

const layerKeys = { יחידות: 'U', עשרות: 'T', מאות: 'H' };

const matchesWord = (word, query, wholeWord) => wholeWord ? word === query : word.includes(query);

export function matchingLines(lines, indices, query, wholeWord) {
    if (!query) return indices;
    return indices.filter(i => lines[i].words.some(({ word }) => matchesWord(word, query, wholeWord)));
}

export function highlightLine(text, query, wholeWord, mark) {
    if (!query) return text;
    const parts = [];
    let cursor = 0;
    for (const { start, end, word } of analysisTokens(text)) {
        if (!matchesWord(word, query, wholeWord)) continue;
        if (cursor < start) parts.push(text.slice(cursor, start));
        parts.push(mark(text.slice(start, end), start));
        cursor = end;
    }
    if (cursor < text.length) parts.push(text.slice(cursor));
    return parts;
}

export function hasVisiblePrimeLayer(prime, filters) {
    return prime.layers.some(layer => filters[layerKeys[layer]]);
}
