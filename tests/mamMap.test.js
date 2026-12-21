import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { matchesMamSection, parseMamFindings, selectionFindings } from '../src/core/mamMap.js';

const load = path => JSON.parse(readFileSync(new URL('../' + path, import.meta.url), 'utf8'));
const manifest = load('public/corpus/manifest.json');
const genesis = load('public/corpus/books/genesis.json').sections;
const focus = genesis[46];
const edition = () => ({
    edition: 'mam-findings-1',
    revision: manifest.contentHash,
    items: [{
        key: 'A', title: 'אני', body: 'מילה 14', links: [],
        anchors: [{ id: focus.id, passages: [{ n: 14, word: 'אני', before: 'ויאמר אליו', after: 'אל שדי' }] }],
    }],
});

test('a sparse edition distinguishes an empty selection from a stale anchor', () => {
    const data = edition();
    const map = parseMamFindings(data, manifest);
    assert.deepEqual(selectionFindings(map, { sections: genesis.slice(0, 4) }), []);
    assert.deepEqual(selectionFindings(map, { sections: genesis }), ['A']);
    assert.equal(matchesMamSection(map, focus), true);
    for (const replacement of ['אני אל א', 'א אל שדי']) {
        const changed = { ...focus, calculationText: focus.calculationText.replace('אני אל שדי', replacement) };
        assert.equal(selectionFindings(map, { sections: [changed] }), null);
    }
    assert.equal(matchesMamSection(map, undefined), false);
    const empty = parseMamFindings({ ...data, items: [] }, manifest);
    assert.deepEqual(selectionFindings(empty, { sections: [focus] }), []);
});

test('reject incompatible editions, ambiguous keys, invalid positions and missing links', () => {
    for (const change of [
        d => { d.revision = 'old'; },
        d => { d.edition = 'mam-reader-1'; },
        d => { d.items.push(d.items[0]); },
        d => { d.items[0].anchors[0].id = 'genesis-9999'; },
        d => { d.items[0].anchors[0].passages[0].n = 0; },
        d => { d.items[0].links = ['absent']; },
    ]) {
        const data = edition();
        change(data);
        assert.throws(() => parseMamFindings(data, manifest));
    }
});

test('all bundled passages agree with the verified corpus and show only ketiv', () => {
    const data = load('src/data/mamFindings.json');
    const map = parseMamFindings(data, manifest);
    assert.ok(map.cards.size > 0);
    for (const group of manifest.divisions) {
        for (const book of group.books) {
            const { sections } = load('public/corpus/' + book.file);
            for (const section of sections) {
                assert.ok(matchesMamSection(map, section), section.id);
            }
        }
    }
    for (const { title, body } of map.cards.values()) {
        assert.doesNotMatch(title + body, /[\u0591-\u05bd\u05bf\u05c1\u05c2\u05c7]/u);
    }
});

test('published edition contains the complete exact spelling index and only public fields', () => {
    const data = load('src/data/mamFindings.json');
    const expected = [];
    for (const book of manifest.divisions.flatMap(group => group.books)) {
        for (const section of load('public/corpus/' + book.file).sections) {
            section.calculationText.split(' ').forEach((word, i, words) => {
                if (word === 'וירא') expected.push([section.id, i + 1, words.length - i,
                    words.slice(0, i).join('').length + 1, word].join(':'));
            });
        }
    }
    const found = [];
    for (const item of data.items) {
        assert.deepEqual(Object.keys(item).sort(), ['anchors', 'body', 'key', 'links', 'title']);
        assert.doesNotMatch(item.body + item.title, /שיחות|עידן|המחקר|ניקוד|השערה|סיב [0-9]|https?:|[A-Z]:\\/u);
        for (const a of item.anchors) {
            assert.deepEqual(Object.keys(a).sort(), ['id', 'passages']);
            for (const p of a.passages) {
                const index = /^VYR[0-9]+$/.test(item.key);
                const fields = ['after', 'before', 'n', 'word'];
                if (index) {
                    fields.push('first', 'back');
                    found.push([a.id, p.n, p.back, p.first, p.word].join(':'));
                }
                assert.deepEqual(Object.keys(p).sort(), fields.sort());
            }
        }
    }
    assert.equal(expected.length, 166);
    assert.deepEqual(found.sort(), expected.sort());
});
