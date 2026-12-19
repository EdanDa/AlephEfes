import { MAX_LETTER_VALUE, appendLinePrimes, getDigitalRoot, splitAnalysisLines } from './analysisCore.js';

// Each row stores U, T, H and the three prime flags plus the highest layer.
// Only these newly allocated arrays are transferred. Cached words stay usable.
const WIDTH = 4;
const layers = ['U', 'T', 'H'];
const flags = (u, t, h, layer) =>
    Number(u) | (Number(t) << 1) | (Number(h) << 2) | (layers.indexOf(layer) << 3);

export function packResults(results, comparison = false) {
    const { allWords, lines, totalLetterCount, totalWordCount, grandTotals } = results;
    // Only individual words and line totals enter these arrays. Large documents
    // can still use 32 bits. For every origin, units <= tens <= hundreds.
    const wide = totalLetterCount * MAX_LETTER_VALUE > 0x7fffffff && (
        allWords.some(word => word.units < -0x80000000 || word.hundreds > 0x7fffffff) ||
        (!comparison && lines.some(({ totals }) => totals.units < -0x80000000 || totals.hundreds > 0x7fffffff))
    );
    const Column = wide ? Float64Array : Int32Array;
    const words = new Column(allWords.length * WIDTH);
    const ids = new Map();
    for (let i = 0; i < allWords.length; i++) {
        const word = allWords[i];
        ids.set(word.word, i);
        const k = i * WIDTH;
        words[k] = word.units;
        words[k + 1] = word.tens;
        words[k + 2] = word.hundreds;
        words[k + 3] = flags(word.isPrimeU, word.isPrimeT, word.isPrimeH, word.maxLayer);
    }
    // A calculated spelling contains Hebrew letters only, so LF is unambiguous.
    const spellings = Array.from(ids.keys()).join('\n');
    const dictionary = { spellings, words, grandTotals };
    if (comparison) return { packet: dictionary, transfer: [words.buffer] };

    const Id = ids.size <= 256 ? Uint8Array : ids.size <= 65536 ? Uint16Array : Uint32Array;
    const occurrences = new Id(totalWordCount);
    const ends = new Uint32Array(lines.length);
    let extra = 0;
    for (const line of lines) if (line.words.length !== 1) extra++;
    const totals = new Column(extra * WIDTH);
    let cursor = 0;
    let k = 0;
    for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        for (const word of line.words) occurrences[cursor++] = ids.get(word.word);
        ends[i] = cursor;
        // A one-word line can reuse the word's values and flags.
        if (line.words.length === 1) continue;
        totals[k++] = line.totals.units;
        totals[k++] = line.totals.tens;
        totals[k++] = line.totals.hundreds;
        totals[k++] = flags(line.isPrimeTotals.U, line.isPrimeTotals.T, line.isPrimeTotals.H, line.lineMaxLayer);
    }
    return {
        packet: { ...dictionary, occurrences, ends, totals },
        transfer: [words.buffer, occurrences.buffer, ends.buffer, totals.buffer],
    };
}

function check(condition) {
    if (!condition) throw new Error('Invalid analysis packet');
}

// Restore the public result shape in short batches. The editor still owns the
// exact source, including whitespace and marks that are absent from spellings.
export async function unpackResults(packet, text, comparison = false, cancelled = () => false) {
    const { spellings, words, grandTotals, occurrences, ends, totals } = packet;
    check(typeof spellings === 'string' && (words instanceof Int32Array || words instanceof Float64Array));
    check(grandTotals?.isPrime && Number.isFinite(grandTotals.units));
    const forms = spellings ? spellings.split('\n') : [];
    check(words.length === forms.length * WIDTH);
    const allWords = new Array(forms.length);
    const wordDataMap = new Map();
    const drDistribution = new Uint32Array(10);
    let deadline = performance.now() + 8;
    async function yieldForInput() {
        await new Promise(resolve => setTimeout(resolve, 0));
        deadline = performance.now() + 8;
    }
    for (let i = 0; i < forms.length; i++) {
        if (i % 2048 === 0 && performance.now() >= deadline) {
            await yieldForInput();
            if (cancelled()) return null;
        }
        const k = i * WIDTH;
        const bits = words[k + 3];
        const maxLayer = layers[bits >> 3];
        check(forms[i] && maxLayer);
        const word = {
            word: forms[i], units: words[k], tens: words[k + 1], hundreds: words[k + 2],
            dr: getDigitalRoot(words[k]), isPrimeU: !!(bits & 1), isPrimeT: !!(bits & 2),
            isPrimeH: !!(bits & 4), maxLayer,
        };
        allWords[i] = word;
        wordDataMap.set(word.word, word);
        drDistribution[word.dr]++;
    }
    check(wordDataMap.size === allWords.length);
    if (comparison) return { grandTotals, wordDataMap };

    const source = splitAnalysisLines(text);
    check(ends instanceof Uint32Array && ends.length === source.length);
    check(occurrences instanceof Uint8Array || occurrences instanceof Uint16Array || occurrences instanceof Uint32Array);
    check(totals instanceof words.constructor);
    const lines = new Array(source.length);
    const wordCounts = new Map();
    const primeSummary = [];
    let cursor = 0;
    let k = 0;
    let totalLetterCount = 0;
    for (let i = 0; i < source.length; i++) {
        const end = ends[i];
        check(end >= cursor && end <= occurrences.length);
        const row = new Array(end - cursor);
        let letterCount = 0;
        for (let j = 0; cursor < end; cursor++, j++) {
            if (cursor % 2048 === 0 && performance.now() >= deadline) {
                await yieldForInput();
                if (cancelled()) return null;
            }
            const word = allWords[occurrences[cursor]];
            check(word);
            row[j] = word;
            letterCount += word.word.length;
            wordCounts.set(word.word, (wordCounts.get(word.word) || 0) + 1);
        }
        const single = row.length === 1 ? row[0] : null;
        const units = single ? single.units : totals[k++];
        const tens = single ? single.tens : totals[k++];
        const hundreds = single ? single.hundreds : totals[k++];
        const bits = single ? 0 : totals[k++];
        const line = {
            lineText: source[i], words: row, letterCount, totals: { units, tens, hundreds },
            totalsDR: getDigitalRoot(units),
            isPrimeTotals: single
                ? { U: single.isPrimeU, T: single.isPrimeT, H: single.isPrimeH }
                : { U: !!(bits & 1), T: !!(bits & 2), H: !!(bits & 4) },
            lineMaxLayer: single ? single.maxLayer : layers[bits >> 3],
        };
        check(line.lineMaxLayer);
        lines[i] = line;
        appendLinePrimes(primeSummary, i + 1, line);
        totalLetterCount += letterCount;
    }
    check(k === totals.length && cursor === occurrences.length && wordCounts.size === allWords.length);
    return { lines, grandTotals, primeSummary, allWords, wordDataMap, drDistribution,
        totalWordCount: cursor, totalLetterCount, wordCounts };
}
