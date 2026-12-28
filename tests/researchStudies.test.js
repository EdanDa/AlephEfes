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

test('the fulfillment of the command for light occupies the two middle places', () => {
    const day = words('genesis', 1);
    assert.equal(day.length, 52);
    assert.deepEqual(day.slice(23, 27), ['יהי', 'אור', 'ויהי', 'אור']);
    assert.deepEqual(day.slice(day.length / 2 - 1, day.length / 2 + 1), ['ויהי', 'אור']);
});

test('all twelve offering sections delimit the eight central incense pairs', () => {
    const middleDays = [];
    const lengths = [];
    for (let day = 1; day <= 12; day++) {
        const tokens = words('numbers', 43 + day);
        lengths.push(tokens.length);
        assert.equal(occurrences(tokens, ['מלאה', 'קטרת']), 1);
        if (tokens.length % 2 === 0 && tokens.slice(tokens.length / 2 - 1, tokens.length / 2 + 1).join(' ') === 'מלאה קטרת') middleDays.push(day);
    }
    assert.deepEqual(lengths, [69, 68, 66, 66, 66, 66, 66, 66, 66, 66, 68, 68]);
    assert.deepEqual(middleDays, [3, 4, 5, 6, 7, 8, 9, 10]);
    assert.equal(values('קטרת', 'aleph-zero')[0], 66);
});

const minusOne = 'aleph-minus-one';
const sum = (w, mode) => w.reduce((a, t) => values(t, mode).map((x, i) => x + a[i]), [0, 0, 0]);
test('the two openings of the Decalogue share both centers and the three totals', () => {
    const a = words('exodus', 98), b = words('deuteronomy', 11);
    for (const [w, n, first] of [[a, 226, 112], [b, 227, 111]]) {
        assert.deepEqual([w.length, w.join('').length, w[29], w.slice(0, 29).join('').length + 1], [59, n, 'במים', first]);
        assert.deepEqual(sum(w, minusOne), [2073, 6447, 7617]);
    }
    assert.equal(values('במים', minusOne)[0], 30);
    assert.deepEqual(a.flatMap((w, i) => w === b[i] ? [] : [i + 1]), [21, 46, 49, 59]);
});

test('the first 54 words in Ezra balance the five changes at the end of Chronicles', () => {
    const a = [...words('chronicles', 551), ...words('chronicles', 552)], b = words('ezra-nehemiah', 1).slice(0, 54);
    for (const [w, u] of [[a, 1995], [b, 1991]]) {
        assert.equal(w[53], 'ויעל');
        assert.equal(sum(w, 'aleph-zero')[0], u);
        assert.equal(sum(w, minusOne)[0], 1795);
        assert.deepEqual(values(w[50], 'aleph-zero'), [22, 22, 22]);
    }
    const changes = a.flatMap((t, i) => t === b[i] ? [] : [[i + 1, values(b[i], minusOne)[0] - values(t, minusOne)[0]]]);
    assert.deepEqual(changes, [[9, 11], [10, -4], [15, -4], [27, -4], [51, 1]]);
    for (let mask = 1; mask < 31; mask++) {
        assert.notEqual(changes.reduce((v, [, d], i) => v + ((mask & (1 << i)) ? d : 0), 0), 0);
    }
});

test('the middle and last words measure the Song section in distinct scales', () => {
    const found = [];
    for (const sections of books.values()) for (const s of sections) {
        const w = s.calculationText.split(' ');
        if (!values(w.at(-1), 'aleph-zero').includes(w.length)) continue;
        const center = w.slice(Math.floor((w.length - 1) / 2), Math.floor(w.length / 2) + 1);
        if (center.some(t => values(t, 'aleph-zero').includes(w.join('').length))) found.push(s.id);
    }
    assert.deepEqual(found, ['song-of-songs-0004']);
    assert.equal(values('חמדתי', 'aleph-zero')[2], 349);
    assert.equal(values('שתחפץ', 'aleph-zero')[0], 81);
    for (const [i, length] of [[4, 81], [8, 66], [17, 76]]) {
        const w = words('song-of-songs', i);
        assert.equal(w.length, length);
        assert.equal(w.at(-1), 'שתחפץ');
    }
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
