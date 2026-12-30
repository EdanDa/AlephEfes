import { HEB_MARKS_RE, forceHebrewInput } from './hebrewInput.js';
import { isAnalysisMode, MAX_ORIGIN, MINUS_MODE, modeStarts } from './analysisModes.js';

const BASE_LETTER_VALUES = Object.freeze({
    'א': 1, 'ב': 2, 'ג': 3, 'ד': 4, 'ה': 5, 'ו': 6, 'ז': 7, 'ח': 8, 'ט': 9, 'י': 10,
    'כ': 11, 'ל': 12, 'מ': 13, 'נ': 14, 'ס': 15, 'ע': 16, 'פ': 17, 'צ': 18, 'ק': 19,
    'ר': 20, 'ש': 21, 'ת': 22,
});

const HEB_FINALS = Object.freeze({ 'ך': 'כ', 'ם': 'מ', 'ן': 'נ', 'ף': 'פ', 'ץ': 'צ' });
const ANALYSIS_TOKEN = /[^\s־–—-]+/gu;
const HEB_LETTER_RE = /[\u05D0-\u05EA\u05DA\u05DD\u05DF\u05E3\u05E5]/g;
const LAYER_COLORS = Object.freeze({
    U: {
        light: 'hsl(210, 70%, 85%)',
        dark: 'hsl(210, 30%, 25%)',
        dot: 'hsl(210, 100%, 40%)',
        strokeLight: '#0284c7',
        strokeDark: '#38bdf8',
    },
    T: {
        light: 'hsl(140, 60%, 85%)',
        dark: 'hsl(140, 30%, 22%)',
        dot: 'hsl(140, 100%, 30%)',
        strokeLight: '#059669',
        strokeDark: '#34d399',
    },
    H: {
        light: 'hsl(280, 65%, 88%)',
        dark: 'hsl(280, 25%, 28%)',
        dot: 'hsl(280, 100%, 45%)',
        strokeLight: '#9333ea',
        strokeDark: '#c084fc',
    },
});

const LAYER_PRIORITY = Object.freeze(['H', 'T', 'U']);
const COLOR_PALETTE = Object.freeze({
    red: { light: 'text-red-700', hexLight: '#b91c1c', dark: 'dark:text-red-400', name: 'אדום', bg: 'bg-red-500' },
    yellow: { light: 'text-yellow-800', hexLight: '#854d0e', dark: 'dark:text-yellow-300', name: 'צהוב', bg: 'bg-yellow-400' },
    emerald: { light: 'text-emerald-700', hexLight: '#047857', dark: 'dark:text-emerald-400', name: 'אזמרגד', bg: 'bg-emerald-500' },
    sky: { light: 'text-sky-700', hexLight: '#0369a1', dark: 'dark:text-sky-400', name: 'שמיים', bg: 'bg-sky-500' },
    pink: { light: 'text-pink-700', hexLight: '#be185d', dark: 'dark:text-pink-400', name: 'ורוד', bg: 'bg-pink-500' },
    purple: { light: 'text-purple-700', hexLight: '#7e22ce', dark: 'dark:text-purple-400', name: 'סגול', bg: 'bg-purple-500' },
    orange: { light: 'text-orange-700', hexLight: '#c2410c', dark: 'dark:text-orange-400', name: 'כתום', bg: 'bg-orange-500' },
});
const PRIME_COLOR_HEX = Object.freeze({
    yellow: '#EAB308',
    red: '#EF4444',
    emerald: '#10B981',
    sky: '#0EA5E9',
    pink: '#EC4899',
    purple: '#A855F7',
    orange: '#F97316',
});
const DEFAULT_DR_ORDER = Object.freeze([1, 2, 3, 4, 5, 6, 7, 8, 9]);
const MAX_WORD_CACHE_SIZE = 50_000;
const MAX_LETTER_DETAILS_CACHE_SIZE = 100_000;

const MAX_SIEVE_SIZE = 20_000_000;
let sieveArr = new Uint8Array(256);
sieveArr[0] = 0;
sieveArr[1] = 0;
for (let i = 2; i < 256; i += 1) sieveArr[i] = 1;
for (let p = 2; p * p < 256; p += 1) {
    if (!sieveArr[p]) continue;
    for (let i = p * p; i < 256; i += p) sieveArr[i] = 0;
}

function growSieveTo(limit) {
    if (limit < sieveArr.length) return;
    if (limit > MAX_SIEVE_SIZE) return;
    const target = Math.min(Math.max(limit, (sieveArr.length - 1) * 2), MAX_SIEVE_SIZE);
    const oldLen = sieveArr.length;
    const next = new Uint8Array(target + 1);
    next.set(sieveArr);
    next.fill(1, Math.max(2, oldLen));
    const sqrtTarget = Math.sqrt(target);
    for (let p = 2; p <= sqrtTarget; p += 1) {
        if (next[p] === 0) continue;
        let start = p * p;
        if (start < oldLen) start = Math.ceil(oldLen / p) * p;
        for (let i = start; i <= target; i += p) next[i] = 0;
    }
    sieveArr = next;
}

function isPrimeExpand(num) {
    if (num < 2) return false;
    if (num > MAX_SIEVE_SIZE) {
        if (num % 2 === 0) return false;
        const sqrt = Math.sqrt(num);
        for (let i = 3; i <= sqrt; i += 2) {
            if (num % i === 0) return false;
        }
        return true;
    }
    if (num >= sieveArr.length) growSieveTo(num);
    return sieveArr[num] === 1;
}

// A minus sign changes the total, but contributes no digit.
const getDigitalRoot = (n) => (n === 0 ? 0 : 1 + ((Math.abs(n) - 1) % 9));

function layersMatching(hovered, current) {
    if (!hovered || !current) return [];
    const matches = [];

    const hU = hovered.units;
    const hT = hovered.tens;
    const hH = hovered.hundreds;
    const cU = current.units;
    const cT = current.tens;
    const cH = current.hundreds;

    if (cU === hU || cU === hT || cU === hH) matches.push('U');
    if (cT === hU || cT === hT || cT === hH) matches.push('T');
    if (cH === hU || cH === hT || cH === hH) matches.push('H');

    return matches;
}

const strongestLayer = (matchLayers) => LAYER_PRIORITY.find((layer) => matchLayers.includes(layer)) || null;

const LAYERS_UTH = Object.freeze(['U', 'T', 'H']);

function availableLayers() {
    return LAYERS_UTH;
}

function topConnectionLayer(source, target) {
    if (!source || !target) return null;
    const hits = layersMatching(source, target);
    if (!hits.length) return null;

    const sU = source.units;
    const sT = source.tens;
    const sH = source.hundreds;
    const tU = target.units;
    const tT = target.tens;
    const tH = target.hundreds;

    const sourceLayers = [];
    if (sH === tU || sH === tT || sH === tH) sourceLayers.push('H');
    if (sT === tU || sT === tT || sT === tH) sourceLayers.push('T');
    if (sU === tU || sU === tT || sU === tH) sourceLayers.push('U');

    return strongestLayer(sourceLayers);
}

export function scaleValues(u) {
    const t = u <= 10 ? u : 10 * (u - 9);
    return { u, t, h: u <= 19 ? t : 100 * (u - 18) };
}

export const MAX_LETTER_VALUE = scaleValues(MAX_ORIGIN + Object.keys(BASE_LETTER_VALUES).length - 1).h;

function buildLetterTable(mode) {
    if (!isAnalysisMode(mode)) throw new RangeError('Invalid alphabet mapping');
    const table = new Map();
    const letters = Object.keys(BASE_LETTER_VALUES);
    for (const ch of letters) {
        const u = BASE_LETTER_VALUES[ch] - 1 + modeStarts[mode];
        table.set(ch, scaleValues(u));
    }
    for (const [finalForm, baseCh] of Object.entries(HEB_FINALS)) {
        const rec = table.get(baseCh);
        if (rec) table.set(finalForm, { ...rec });
    }
    return table;
}

// Evict in batches so a long list doesn't repeatedly scan the deleted prefix
// of a full Map to find its oldest key.
function trimCache(cache, limit) {
    if (cache.size <= limit) return;
    const target = Math.floor(limit * 0.9);
    for (const key of cache.keys()) {
        cache.delete(key);
        if (cache.size <= target) break;
    }
}

const letterDetailsCache = new Map();
function getLetterDetails(word, letterTable, layer = 'U') {
    const modeKey = letterTable.get('א')?.u;
    const key = `${modeKey}|${layer}|${word}`;
    const hit = letterDetailsCache.get(key);
    if (hit) return hit;

    const details = [];
    const field = layer.toLowerCase();
    for (const ch of word) {
        const rec = letterTable.get(ch);
        if (rec) details.push({ char: ch, value: rec[field] });
    }
    letterDetailsCache.set(key, details);
    trimCache(letterDetailsCache, MAX_LETTER_DETAILS_CACHE_SIZE);
    return details;
}

function cleanHebrewToken(raw) {
    if (/^[א-ת]+$/.test(raw)) return raw;
    const s = (raw.normalize ? raw.normalize('NFKD') : raw).replace(HEB_MARKS_RE, '');
    const letters = s.match(HEB_LETTER_RE);
    return letters ? letters.join('') : '';
}

function countCalculationLetters(text) {
    return cleanHebrewToken(text).length;
}

function makeWordComputer(letterTable) {
    const cache = new Map();
    const touchCacheEntry = (key, value) => {
        cache.delete(key);
        cache.set(key, value);
    };

    const computer = (rawWord) => {
        const cleaned = cleanHebrewToken(rawWord);
        if (!cleaned) return null;
        const cached = cache.get(cleaned);
        if (cached !== undefined) {
            touchCacheEntry(cleaned, cached);
            return cached;
        }

        let units = 0;
        let tens = 0;
        let hundreds = 0;
        let builtWord = '';
        let maxU = -Infinity;

        for (const ch of cleaned) {
            const rec = letterTable.get(ch);
            if (!rec) continue;
            builtWord += ch;
            units += rec.u;
            tens += rec.t;
            hundreds += rec.h;
            if (rec.u > maxU) maxU = rec.u;
        }

        if (builtWord.length === 0) {
            touchCacheEntry(cleaned, null);
            trimCache(cache, MAX_WORD_CACHE_SIZE);
            return null;
        }

        const dr = getDigitalRoot(units);
        const maxLayer = maxU > 19 ? 'H' : maxU > 10 ? 'T' : 'U';
        const res = {
            word: builtWord,
            units,
            tens,
            hundreds,
            dr,
            isPrimeU: isPrimeExpand(units),
            isPrimeT: isPrimeExpand(tens),
            isPrimeH: isPrimeExpand(hundreds),
            maxLayer,
        };
        touchCacheEntry(cleaned, res);
        trimCache(cache, MAX_WORD_CACHE_SIZE);
        return res;
    };

    computer.clear = () => cache.clear();
    return computer;
}

// Retain only a few dictionaries when exploring different origins.
const recentComputers = new Map();
function computerFor(mode) {
    const compute = recentComputers.get(mode) ?? makeWordComputer(buildLetterTable(mode));
    recentComputers.delete(mode);
    recentComputers.set(mode, compute);
    if (recentComputers.size > 4) recentComputers.delete(recentComputers.keys().next().value);
    return compute;
}

export function splitAnalysisLines(text) {
    return text.split('\n').filter(line => line.trim().length);
}

// Keep the source text intact when displaying matches, including marks and maqaf.
export function* analysisTokens(text) {
    for (const match of text.matchAll(ANALYSIS_TOKEN)) {
        yield { start: match.index, end: match.index + match[0].length, word: cleanHebrewToken(match[0]) };
    }
}

// The layer totals are nondecreasing, including for negative origins.
// A prime repeated on two or three layers has a single entry in layer order.
export function appendLinePrimes(summary, line, { totals, isPrimeTotals }) {
    if (isPrimeTotals.U) summary.push({ line, value: totals.units, layers: ['יחידות'] });
    if (isPrimeTotals.T) {
        if (totals.tens === totals.units) summary[summary.length - 1].layers.push('עשרות');
        else summary.push({ line, value: totals.tens, layers: ['עשרות'] });
    }
    if (isPrimeTotals.H) {
        if (totals.hundreds === totals.tens) summary[summary.length - 1].layers.push('מאות');
        else summary.push({ line, value: totals.hundreds, layers: ['מאות'] });
    }
}

export function minusWordValues(form) {
    const word = computerFor(MINUS_MODE)(form);
    return { Um1: word.units, Tm1: word.tens, Hm1: word.hundreds };
}

export function dualWordValues(form) {
    const zero = computerFor('aleph-zero')(form);
    const one = computerFor('aleph-one')(form);
    return { U0: zero.units, T0: zero.tens, H0: zero.hundreds, U1: one.units, T1: one.tens, H1: one.hundreds };
}

function computeCoreResults(text, mode) {
    return analyzeDocument(text, mode, 'full');
}

// The receiver builds the display indexes once. Comparison rows only use
// the dictionary and grand totals, so they can also skip all line records.
export function computeTransferSource(text, mode, comparison) {
    const { lines, allWords, grandTotals, totalWordCount, totalLetterCount } =
        analyzeDocument(text, mode, comparison ? 'comparison' : 'transfer');
    return { lines, allWords, grandTotals, totalWordCount, totalLetterCount };
}

function analyzeDocument(text, mode, profile) {
    if (profile === 'full') letterDetailsCache.clear();

    const lines = splitAnalysisLines(text);
    const computeWord = computerFor(mode);
    const allWordsMap = new Map();
    const primeSummary = [];
    const calculatedLines = [];
    const wordCounts = new Map();
    const drDistribution = new Uint32Array(10);

    let grandU = 0;
    let grandT = 0;
    let grandH = 0;
    let totalWordCount = 0;
    let totalLetterCount = 0;

    for (let li = 0; li < lines.length; li += 1) {
        const words = lines[li].match(ANALYSIS_TOKEN) || [];
        let lineU = 0;
        let lineT = 0;
        let lineH = 0;
        let letterCount = 0;
        const calcWords = profile === 'comparison' ? null : [];
        let lineMaxLayer = 'U';

        for (const raw of words) {
            const wd = allWordsMap.get(raw) ?? computeWord(raw);
            if (!wd) continue;

            totalWordCount += 1;
            calcWords?.push(wd);
            letterCount += wd.word.length;
            lineU += wd.units;
            lineT += wd.tens;
            lineH += wd.hundreds;

            if (wd.maxLayer === 'H') lineMaxLayer = 'H';
            else if (wd.maxLayer === 'T' && lineMaxLayer !== 'H') lineMaxLayer = 'T';

            if (!allWordsMap.has(wd.word)) allWordsMap.set(wd.word, wd);
            if (profile === 'full') wordCounts.set(wd.word, (wordCounts.get(wd.word) || 0) + 1);
        }

        grandU += lineU;
        totalLetterCount += letterCount;
        grandT += lineT;
        grandH += lineH;
        if (!calcWords) continue;
        growSieveTo(Math.max(lineU, lineT, lineH));

        const isPrimeLineU = isPrimeExpand(lineU);
        const isPrimeLineT = isPrimeExpand(lineT);
        const isPrimeLineH = isPrimeExpand(lineH);

        const line = {
            lineText: lines[li],
            words: calcWords,
            letterCount,
            totals: { units: lineU, tens: lineT, hundreds: lineH },
            totalsDR: getDigitalRoot(lineU),
            isPrimeTotals: { U: isPrimeLineU, T: isPrimeLineT, H: isPrimeLineH },
            lineMaxLayer,
        };
        calculatedLines.push(line);
        if (profile === 'full') appendLinePrimes(primeSummary, li + 1, line);
    }

    if (profile === 'full') {
        for (const wordData of allWordsMap.values()) drDistribution[wordData.dr]++;
    }

    growSieveTo(Math.max(grandU, grandT, grandH));
    const grandTotals = {
        units: grandU,
        tens: grandT,
        hundreds: grandH,
        dr: getDigitalRoot(grandU),
        isPrime: {
            U: isPrimeExpand(grandU),
            T: isPrimeExpand(grandT),
            H: isPrimeExpand(grandH),
        },
    };

    return {
        lines: calculatedLines,
        grandTotals,
        primeSummary,
        allWords: Array.from(allWordsMap.values()),
        wordDataMap: allWordsMap,
        drDistribution,
        totalWordCount,
        totalLetterCount,
        wordCounts,
    };
}

function isValueVisible(layer, isPrime, filters) {
    if (!filters[layer]) return false;
    if (filters.Prime && !isPrime) return false;
    return true;
}

function getWordValues(wordData) {
    const { hundreds, tens, units, isPrimeH, isPrimeT, isPrimeU } = wordData;
    const out = [];
    out.push({ value: hundreds, isPrime: isPrimeH, layer: 'H' });
    out.push({ value: tens, isPrime: isPrimeT, layer: 'T' });
    out.push({ value: units, isPrime: isPrimeU, layer: 'U' });
    return out;
}

function getGroupedWordValues(wordData, filters) {
    const groups = [];
    const groupsByValue = new Map();

    getWordValues(wordData).forEach((valueData) => {
        if (!isValueVisible(valueData.layer, valueData.isPrime, filters)) return;

        let group = groupsByValue.get(valueData.value);
        if (!group) {
            group = { value: valueData.value, isPrime: false, layers: [] };
            groupsByValue.set(valueData.value, group);
            groups.push(group);
        }

        group.isPrime = group.isPrime || valueData.isPrime;
        group.layers.push({ layer: valueData.layer, isPrime: valueData.isPrime });
    });

    return groups;
}

function isWordVisible(word, filters) {
    return isValueVisible('U', word.isPrimeU, filters)
        || isValueVisible('T', word.isPrimeT, filters)
        || isValueVisible('H', word.isPrimeH, filters);
}

export {
    BASE_LETTER_VALUES,
    COLOR_PALETTE,
    DEFAULT_DR_ORDER,
    HEB_FINALS,
    LAYER_COLORS,
    PRIME_COLOR_HEX,
    availableLayers,
    buildLetterTable,
    computeCoreResults,
    countCalculationLetters,
    forceHebrewInput,
    getDigitalRoot,
    getLetterDetails,
    getWordValues,
    getGroupedWordValues,
    isValueVisible,
    isWordVisible,
    layersMatching,
    strongestLayer,
    topConnectionLayer,
};
