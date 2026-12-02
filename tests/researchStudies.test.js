import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { computeCoreResults } from '../src/core/analysisCore.js';
import { researchStudies } from '../src/core/researchStudies.js';

const read = file => JSON.parse(readFileSync(new URL('../public/corpus/' + file, import.meta.url), 'utf8'));
const books = new Map(read('manifest.json').divisions.flatMap(d => d.books).map(book => [book.slug, read(book.file).sections]));
const words = (book, ordinal) => books.get(book)[ordinal - 1].calculationText.split(' ');
const counts = (book, ordinal) => words(book, ordinal).length;
const positions = (tokens, word) => tokens.flatMap((w, i) => w === word ? [i + 1] : []);
const occurrences = (tokens, phrase) => tokens.filter((_, i) => phrase.every((w, j) => tokens[i + j] === w)).length;
const values = (word, mode) => {
    const { units, tens, hundreds } = computeCoreResults(word, mode).grandTotals;
    return [units, tens, hundreds];
};

test('each study excerpt has valid word positions and the printed verse reference for those words', () => {
    const { sections, verseLocators } = read('aleph-efes-tanakh-token-locations.json');
    const spans = new Map(sections.map(section => [section.sectionId, section.verseSpans]));
    for (const study of researchStudies) for (const row of study.excerpts) {
        const section = books.get(row.book)[row.section - 1];
        assert.ok(row.from >= 1 && row.to >= row.from && row.to <= section.wordCount, study.id);
        assert.ok(row.highlight.every(n => n >= row.from && n <= row.to), study.id);
        const [a, b] = [row.from, row.to].map(pos => {
            const span = spans.get(section.id).find(([start, count]) => start <= pos && pos < start + count);
            return verseLocators[span[2]];
        });
        const end = a.chapter === b.chapter ? b.verse : b.chapter + ':' + b.verse;
        assert.equal(row.reference, a.chapter + ':' + a.verse + (a === b ? '' : '–' + end), section.id);
    }
});

test('creation week and the distribution of ordered endpoints of all within-book seven-section windows', () => {
    const pairs = new Map();
    let windows = 0;
    for (const sections of books.values()) {
        const lengths = sections.map(s => s.calculationText.split(' ').length);
        for (let i = 0; i + 6 < lengths.length; i++) {
            const key = [lengths[i], lengths[i + 6]].join(',');
            pairs.set(key, (pairs.get(key) || 0) + 1);
            windows++;
        }
    }
    assert.equal(windows, 3899);
    assert.equal(pairs.size, 3057);
    const singletons = [...pairs.values()].filter(count => count === 1).length;
    assert.equal(singletons, 2796);
    assert.equal((100 * singletons / windows).toFixed(1), '71.7');
    for (const [mode, frequency] of [['aleph-zero', 1], ['aleph-one', 0]]) {
        const endpoints = ['שמש', 'ירח'].map(word => values(word, mode)[0]);
        assert.equal(pairs.get(endpoints.join(',')) || 0, frequency);
        if (mode === 'aleph-zero') assert.deepEqual(endpoints, [counts('genesis', 1), counts('genesis', 7)]);
    }
    const day = words('genesis', 4);
    assert.deepEqual(positions(day, 'לממשלת'), [35, 40]);
    assert.equal(day.length, 69);
    assert.equal(values('לממשלת', 'aleph-zero')[0], 52 + 35);
});

test('Ruth ties the repeated words at the gate to the dimensions and final name of the genealogy', () => {
    const story = words('ruth', 1), line = words('ruth', 2);
    assert.equal(occurrences(story, 'להקים שם המת על נחלתו'.split(' ')), 2);
    assert.deepEqual(positions(story, 'הגאל'), [966, 1048, 1085]);
    assert.equal(line.at(-1), 'דוד');
    assert.equal(story.at(-1), line.at(-1));
    assert.equal(line.length, 39);
    assert.equal(line.join('').length, 154);
    assert.equal(values('הגאל', 'aleph-one')[1], line.length);
    assert.equal(values('להקים', 'aleph-zero')[1], line.join('').length - 1);
    assert.equal(values('המת', 'aleph-zero')[1], line.join('').length);
});

test('persons and shekels, and every exact occurrence of ויבדל', () => {
    const vessels = [], separations = [];
    for (const [book, sections] of books) for (const s of sections) {
        const tokens = s.calculationText.split(' ');
        for (let n = occurrences(tokens, ['שבעים', 'שקל']); n > 0; n--) vessels.push([book, s.ordinal]);
        for (const position of positions(tokens, 'ויבדל')) separations.push([book, s.ordinal, position, tokens.length]);
    }
    assert.deepEqual(vessels, Array.from({ length: 12 }, (_, i) => ['numbers', i + 44]));
    assert.deepEqual(words('exodus', 1).slice(28, 30), ['שבעים', 'נפש']);
    for (const mode of ['aleph-zero', 'aleph-one']) assert.deepEqual(values('נפש', mode), values('שקל', mode));
    assert.deepEqual(separations, [['genesis', 1, 34, 52], ['genesis', 2, 16, 38], ['chronicles', 261, 5, 29], ['chronicles', 304, 1, 52]]);
    assert.deepEqual(values('ויבדל', 'aleph-zero'), [29, 38, 38]);
    assert.deepEqual(values('ויבדל', 'aleph-one'), [34, 52, 52]);
});

test('Terah and Abram ages and the written number phrases for Sarah and Esther', () => {
    const family = words('genesis', 41), journey = words('genesis', 42);
    assert.deepEqual(family.slice(2, 4), ['שבעים', 'שנה']);
    assert.equal(positions(family, 'תרח').length, 7);
    assert.equal(family[69], 'הרן');
    assert.deepEqual(journey.slice(42, 46), ['חמש', 'שנים', 'ושבעים', 'שנה']);
    assert.equal(journey[74], 'ויעבר');
    const life = words('genesis', 55);
    const years = [life[3], life[5], life[7]];
    const provinces = ['שבע', 'ועשרים', 'ומאה'];
    assert.equal(years.join(' '), 'מאה ועשרים ושבע');
    assert.equal([...years.join('')].sort().join(''), [...provinces.join('')].sort().join(''));
    const hits = books.get('esther').flatMap(s => occurrences(s.calculationText.split(' '), [...provinces, 'מדינה']) ? [s.ordinal] : []);
    assert.deepEqual(hits, [1, 19, 33]);
    assert.equal(life[33], 'חת');
    assert.equal(values('חת', 'aleph-zero')[1], 127);
});
