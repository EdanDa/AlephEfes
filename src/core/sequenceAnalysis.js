import { dualWordValues, minusWordValues } from './analysisCore.js';

// Display order is right to left. The keys match the corpus analysis schema.
export const origins = [1, 0, -1];
export const coordinates = ['U1', 'T1', 'H1', 'U0', 'T0', 'H0', 'Um1', 'Tm1', 'Hm1'];
export const mappingIndex = slot => Math.floor(slot / 3);
export const coordinateSlots = (values, value) => values.flatMap((v, i) => v === value ? [i] : []);

function makeForm(word, index) {
    const totals = { ...dualWordValues(word), ...minusWordValues(word) };
    const values = coordinates.map(key => totals[key]);
    const unique = [...new Set(values)];
    const form = { word, values, unique, positions: [] };
    for (const value of unique) {
        if (!index.has(value)) index.set(value, { forms: [], byMode: [0, 0, 0], count: 0 });
        const group = index.get(value);
        group.forms.push(form);
        // A spelling contributes once per origin even if U, T and H coincide.
        for (const mode of new Set(coordinateSlots(values, value).map(mappingIndex))) group.byMode[mode]++;
    }
    return form;
}

// Offsets are zero-based throughout, independent of the displayed position base.
function* sequenceChunks(sections) {
    const words = [], forms = new Map(), index = new Map(), units = [], ends = new Map();
    let length = 0;
    for (const section of sections) {
        const unit = { id: section.id, ordinal: section.ordinal, from: words.length, first: length };
        units.push(unit);
        for (const word of section.calculationText.match(/[א-ת]+/gu) || []) {
            if (!forms.has(word)) forms.set(word, makeForm(word, index));
            const form = forms.get(word);
            const item = { i: words.length, first: length, last: length + word.length - 1, unit, form };
            words.push(item);
            form.positions.push(item.i);
            for (const v of form.unique) index.get(v).count++;
            ends.set(item.last, item);
            length += word.length;
            if (words.length % 512 === 0) yield;
        }
    }
    return { words, forms, index, units, length, ends };
}

// Yield between batches on long selections. No full book has to be cloned
// across the worker boundary, and changing the range cancels unfinished work.
export async function buildSequence(sections, signal = null) {
    const chunks = sequenceChunks(sections);
    let started = performance.now();
    while (!signal?.aborted) {
        const part = chunks.next();
        if (part.done) return part.value;
        if (performance.now() - started >= 8) {
            await new Promise(resolve => setTimeout(resolve, 0));
            started = performance.now();
        }
    }
    return null;
}

// A distance is measured from the first letter, not by counting it as step one.
// A link needs two source values: the distance and the absolute destination.
export function scanSequence(sequence, base) {
    if (base !== 0 && base !== 1) throw new RangeError('Invalid position base');
    const links = [], bySource = new Map(), wordHits = [], startHits = [];
    for (const w of sequence.words) {
        const { unique, word } = w.form;
        const position = w.i + base;
        const startMatch = unique.includes(w.first + base);
        if (unique.includes(position)) wordHits.push(w);
        if (startMatch) startHits.push(w);
        for (const distance of unique) {
            const to = sequence.ends.get(w.first + distance);
            if (!to || to.i <= w.i || !unique.includes(to.last + base)) continue;
            const wordMatch = position === distance;
            const spelling = to.form.word === word ? 'same' : to.form.word === 'ה' + word ? 'prefixed-he' : 'other';
            const lightPattern = wordMatch && startMatch && spelling === 'prefixed-he';
            const link = { from: w, to, distance, wordMatch, startMatch, spelling, lightPattern };
            if (!bySource.has(w.i)) bySource.set(w.i, []);
            bySource.get(w.i).push(link);
            links.push(link);
        }
    }
    // Keep text order within each group. Exact structural parallels come first.
    links.sort((a, b) => Number(b.lightPattern) - Number(a.lightPattern) ||
        Number(b.wordMatch) - Number(a.wordMatch) || Number(b.startMatch) - Number(a.startMatch));
    return { base, links, bySource, wordHits, startHits, parallels: links.filter(l => l.lightPattern) };
}

// Compare distinct spellings. An occurrence of the same spelling, or a repeated
// layer in that spelling, cannot turn on a match by itself.
export function sharedSlots(index, form) {
    return form.values.map((v, i) => {
        const group = index.get(v), mode = mappingIndex(i);
        const same = group.byMode[mode] > 1;
        const cross = group.byMode.some((count, k) => k !== mode &&
            count > Number(form.values.slice(k * 3, k * 3 + 3).includes(v)));
        return { same, cross };
    });
}

export function relatedForms(sequence, source) {
    const candidates = new Set();
    for (const v of source.unique) for (const form of sequence.index.get(v).forms) {
        if (form !== source) candidates.add(form);
    }
    const result = [];
    for (const form of candidates) {
        const same = new Set(), cross = new Set();
        const slots = form.values.map((value, dest) => {
            const matches = coordinateSlots(source.values, value);
            const local = matches.filter(i => mappingIndex(i) === mappingIndex(dest));
            const other = matches.filter(i => mappingIndex(i) !== mappingIndex(dest));
            if (local.length) same.add(value);
            if (other.length) cross.add(value);
            return { same: local, cross: other };
        });
        result.push({ form, slots, same: same.size, cross: cross.size, count: new Set([...same, ...cross]).size });
    }
    return result.sort((a, b) => b.count - a.count || a.form.positions[0] - b.form.positions[0]);
}

export const measures = {
    letters: ['מרחק באותיות', true, 1], lettersBack: ['מרחק באותיות לאחור', true, -1],
    distance: ['מרחק במילים', false, 1], back: ['מרחק במילים לאחור', false, -1],
    count: ['מניין מילים כולל הבחירה', false, 1, 1], chars: ['מניין אותיות כולל הבחירה', true, 1, 1],
    word: ['מיקום מילה', false, 0], letter: ['מיקום אות', true, 0],
    lastWord: ['מיקום מילה מהסוף', false, 0, -1], lastLetter: ['מיקום אות מהסוף', true, 0, -1],
};

export function measureSequence(sequence, from, value, axis, base) {
    const [, letter, direction, kind] = measures[axis];
    const length = letter ? sequence.length : sequence.words.length;
    const origin = letter ? from.first : from.i;
    const offset = direction ? origin + Number(direction) * (value - Number(kind === 1))
        : kind === -1 ? length - 1 - (value - base) : value - base;
    if (offset < 0 || offset >= length || (kind === 1 && value < 1)) return null;
    if (!letter) return { item: sequence.words[offset], position: offset + base, letter: -1 };
    let lo = 0, hi = sequence.words.length - 1;
    while (lo < hi) {
        const mid = (lo + hi) >>> 1;
        if (sequence.words[mid].last < offset) lo = mid + 1;
        else hi = mid;
    }
    const item = sequence.words[lo];
    return { item, position: offset + base, letter: offset - item.first };
}

export function exportSequence(sequence, scan, source) {
    const { base } = scan;
    const keys = (w, value) => coordinateSlots(w.form.values, value).map(i => coordinates[i]);
    const location = w => ({
        word: w.form.word, section: w.unit.id, position: w.i + base, sectionPosition: w.i - w.unit.from + base,
        firstLetter: w.first + base, lastLetter: w.last + base,
    });
    return {
        schema: 'aleph-efes-sequence/v1', source, origins, coordinates, positionBase: base,
        numbering: 'Continuous over selected MAM calculationText, Hebrew letters only, inclusive endpoints.',
        rule: 'Advance by a source value from its first letter to a later word ending at a source value.',
        lightPattern: 'Distance equals source word position, opening letter position is a source value, destination spelling is ה + source.',
        sections: sequence.units.map(u => ({ id: u.id, ordinal: u.ordinal, firstWord: u.from + base, firstLetter: u.first + base })),
        words: sequence.words.map(w => ({ ...location(w), values: w.form.values,
            wordMatches: keys(w, w.i + base), openingMatches: keys(w, w.first + base) })),
        links: scan.links.map(({ from, to, distance, ...flags }) => ({
            from: location(from), to: location(to), distance, ...flags,
            distanceCoordinates: keys(from, distance), endCoordinates: keys(from, to.last + base),
        })),
    };
}
