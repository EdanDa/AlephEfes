import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { countCalculationLetters } from '../src/core/analysisCore.js';
import { normalizeFieldInput } from '../src/core/searchInput.js';
import { buildSpellingIndex, parseSectionQuery, findSectionMatches } from '../src/core/tanakhSearch.js';

const directory = new URL('../public/corpus/', import.meta.url);
const read = name => JSON.parse(readFileSync(new URL(name, directory), 'utf8'));
const index = buildSpellingIndex(read('aleph-efes-tanakh-word-occurrences.json'));
const search = raw => findSectionMatches(index, parseSectionQuery(normalizeFieldInput('tanakh', raw, true)));
const ids = raw => search(raw).map(hit => index.sectionIds[hit.section]);

test('section counts agree with the calculation text and word counts in every book', () => {
    const books = readdirSync(new URL('books/', directory)).filter(name => name.endsWith('.json'));
    const sections = new Map(books.flatMap(name => read('books/' + name).sections.map(section => [section.id, section])));
    assert.equal(sections.size, index.sectionIds.length);
    index.sectionIds.forEach((id, i) => {
        const section = sections.get(id);
        assert.equal(index.letterCounts[i], countCalculationLetters(section.calculationText), id);
        assert.equal(index.offsets[i + 1] - index.offsets[i], section.wordCount, id);
    });
});

test('exact section lengths, conjunctions, alternatives and ranges use the same index', () => {
    const words = ids('פרשיות עם 52 מילים');
    const letters = ids('פרשיות עם 144 אותיות');
    assert.equal(words.length, 18);
    assert.equal(letters.length, 5);
    assert.deepEqual(ids('52 מילים ו־197 אותיות'), ['genesis-0001', 'isaiah-0138']);
    assert.deepEqual(ids('פרשיות עם 144 אותיות ו35 מלים'), ['genesis-0007', 'judges-0132']);
    assert.deepEqual(ids('מילים=35 אותיות=144'), ['genesis-0007', 'judges-0132']);
    assert.deepEqual(ids('35 מילים >=144 אותיות <=144 אותיות'), ['genesis-0007', 'judges-0132']);
    assert.deepEqual(ids('פרשיות עם 35 מילים ועם 144 אותיות'), ['genesis-0007', 'judges-0132']);
    assert.deepEqual(ids('52 מילים 144 אותיות'), []);
    assert.deepEqual(new Set(ids('52 מילים או 144 אותיות')), new Set([...words, ...letters]));
    assert.deepEqual(ids('בין 51 ל־53 מילים'), ids('51–53 מילים'));
    assert.deepEqual(ids('מעל 51 מילים ופחות מ־53 מילים'), words);
    assert.deepEqual(ids('לפחות 144 אותיות ועד 144 אותיות'), letters);
    assert.deepEqual(ids('35 או 42 מילים'), ids('35 מילים או 42 מילים'));
    assert.deepEqual(ids('1 מילה'), ids('פחות מ־2 מילים'));
});

test('phrases in a section query stay within one section and each result appears once', () => {
    assert.deepEqual(ids('52 מילים עם בראשית ברא'), ['genesis-0001']);
    assert.deepEqual(ids('בראשית ברא 197 אותיות'), ['genesis-0001']);
    assert.deepEqual(ids('פרשיות עם 52 מילים שיש בהן בְּרֵאשִׁית'), ['genesis-0001']);
    const matches = search('52 מילים עם אלהים').filter(hit => hit.section === 0);
    assert.deepEqual(matches.map(hit => hit.position), [3]);
    assert.deepEqual(ids('52 מילים עם יום אחד ויאמר אלהים'), []);
    assert.equal(parseSectionQuery('יום אחד ויאמר אלהים'), null);
    for (const query of ['52', '52 מי', '20 11', '55-50 מילים', '144 אותיות ו 52']) {
        assert.equal(parseSectionQuery(query).invalid, true);
    }
});

test('only corpus queries allow counts alongside a Hebrew phrase', () => {
    assert.equal(normalizeFieldInput('tanakh', '52 nhkho'), '52 מילים');
    assert.equal(normalizeFieldInput('tanakh', '52 מילים, 197 אותיות'), '52 מילים 197 אותיות');
    assert.equal(normalizeFieldInput('tanakh', 'עַל־פְּנֵי 52 מילים', true), 'על פני 52 מילים');
    assert.equal(normalizeFieldInput('phrase', 'עַל־פְּנֵי52', true), 'על פני');
});
