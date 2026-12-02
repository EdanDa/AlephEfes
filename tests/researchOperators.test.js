import test from 'node:test';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { compileFormula, evaluateFormula } from '../src/core/operatorFormula.js';
import { eveNamingExample, operatorCatalog } from '../src/core/operatorCatalog.js';
import { makeResearchUnit } from '../src/core/researchModel.js';
import { hitParts, wordAnnotations } from '../src/core/researchOperators.js';
import census from '../src/core/researchOperatorCensus.json' with { type: 'json' };

const corpus = file => JSON.parse(readFileSync(`public/corpus/${file}`, 'utf8'));
function run(unit, formula, domain = 'word', word = '', options = {}) {
    return evaluateFormula(unit, { domain, word }, compileFormula(formula, domain), options);
}

test('authored arithmetic, parentheses, comparisons, logic, spelling and independent operands', () => {
    const unit = makeResearchUnit('ג א ג', 'aleph-one');
    const positions = formula => run(unit, formula).hits.map(h => h.position);
    assert.deepEqual(positions('(U + 2 * pos) % 4 = 1 and pos > 2'), [3]);
    assert.deepEqual(positions('U - pos = 0 or (len + 1) * 3 <= W'), [3]);
    assert.deepEqual(positions('form = "ג" and freq = 2 and occ != 2'), [1]);
    assert.deepEqual(positions('sumU / 7 = 1 and -pos < -2'), [3]);
    assert.deepEqual(positions('U / 0 != W'), []);
    assert.deepEqual(positions('(U % 0 + 3) >= 0'), []);
    for (const source of ['U + W', 'missing = 3', 'b.pos = 1', 'U = "א"', '1 < pos < 3', 'U = W)', 'U +', 'U > 0 xyz', '1 === 1', 'constructor = U']) {
        assert.throws(() => compileFormula(source), undefined, source);
    }
});

test('pair measurements identify the two real words and exclude the odd middle self-pair', () => {
    const unit = makeResearchUnit('ג ב א ב ג', 'aleph-zero');
    const pairs = (formula, domain) => run(unit, formula, domain).hits.map(h => [h.position, h.endPosition]);
    assert.deepEqual(pairs('form = b.form and gap > 1', 'mirror'), [[1, 5], [2, 4]]);
    assert.deepEqual(pairs('U = b.U + 1', 'adjacent'), [[1, 2], [2, 3]]);
    assert.deepEqual(pairs('gap = 2 * U', 'repeat'), [[1, 5], [2, 4]]);
    assert.deepEqual(run(unit, 'form = b.form', 'repeat', 'ב').eligible, 1);
});

test('whole-unit rules count occurrences independently and retain their actual word positions', () => {
    const unit = makeResearchUnit('ב אב', 'aleph-one');
    const result = run(unit, 'count(U = W) = 1 and count(U = L) = 1', 'unit');
    assert.equal(result.eligible, 1);
    assert.equal(result.cases, 1);
    assert.deepEqual(result.hits[0].positions, [1, 2]);
    assert.equal(run(unit, 'U = W and U = L').cases, 0);
    assert.equal(run(unit, 'count(form = "ת") = 0', 'unit').cases, 1);
    for (const source of ['U = W', 'gap = W', 'count(U) > 0', 'count(count(U = W) > 0) > 0', 'count(b.U = W) > 0']) {
        assert.throws(() => compileFormula(source, 'unit'), undefined, source);
    }
    assert.throws(() => compileFormula('count(U = W) > 0', 'word'));
});

test('exact shuffled-order expectations agree with direct enumeration for custom formulas', () => {
    const units = ['ב ב א', 'ב א ב', 'א ב ב'].map(text => makeResearchUnit(text, 'aleph-one'));
    for (const [domain, formula] of [['word', 'U + pos > W and pos % 2 != 0'], ['repeat', 'gap * 2 = U']]) {
        const rows = units.map(u => run(u, formula, domain, 'ב', { limit: 1, compareOrder: true }));
        const mean = rows.reduce((n, row) => n + row.cases, 0) / rows.length;
        for (const row of rows) assert.ok(Math.abs(row.expected - mean) < 1e-10);
    }
});

test('Esther spelling and frequency restriction finds the word at position 48', () => {
    const section = corpus('books/esther.json').sections[32];
    const unit = makeResearchUnit(section.calculationText, 'aleph-zero', { lineNumber: 1, id: 'manual-line-1' });
    const query = { formula: 'U = W and freq = 1', domain: 'word', scope: 'passage', mode: unit.mode, word: 'נפשם' };
    const { hits, cases } = run(unit, query.formula, query.domain, query.word);
    assert.equal(cases, 1); assert.equal(hits[0].position, 48);
    assert.equal(hits[0].word, 'נפשם');
});

test('equal layers count once per occurrence, including the two Genesis 5 witnesses', () => {
    const query = operatorCatalog[0];
    function matches(text, mode) {
        return run(makeResearchUnit(text, mode), query.formula);
    }
    const genesis = corpus('books/genesis.json');
    const second = matches(genesis.sections[1].calculationText, 'aleph-zero');
    assert.equal(second.cases, 3);
    assert.deepEqual(second.hits.map(hit => hit.word), ['ויבדל', 'מעל', 'בקר']);
    assert.match(hitParts(second.hits[0], query).join(' '), /עשרות \/ מאות = 38/);
    const fifth = matches(genesis.sections[4].calculationText, 'aleph-zero');
    assert.deepEqual(fifth.hits.map(hit => [hit.word, hit.position]), [['השמים', 15], ['חמישי', 57]]);
    const equal = matches('ב ב', 'aleph-one');
    assert.equal(equal.cases, 2);
    assert.match(hitParts(equal.hits[0], query).join(' '), /יחידות \/ עשרות \/ מאות = 2/);
});

test('every catalog formula reproduces the independent census in both alphabets', () => {
    const manifest = corpus('manifest.json');
    assert.equal(census.corpusHash, manifest.contentHash);
    for (const mode of Object.keys(census.modes)) {
        const definitions = [...operatorCatalog, eveNamingExample];
        assert.deepEqual(definitions.map(rule => rule.id).sort(), Object.keys(census.modes[mode]).sort());
        const plans = definitions.map(({id, domain, formula}) => ({ id, domain, compiled: compileFormula(formula, domain), cases: 0, units: 0, positions: createHash('sha256') }));
        let units = 0, words = 0;
        for (const { file, slug } of manifest.divisions.flatMap(d => d.books)) {
            const lemmas = corpus("lemmas/" + slug + ".json").sections;
            const sections = corpus(file).sections;
            for (const [i, source] of sections.entries()) {
                const unit = makeResearchUnit(source.calculationText, mode, { source, lemmas: lemmas[i], previousWordCount: sections[i - 1]?.wordCount, nextWordCount: sections[i + 1]?.wordCount }); units++; words += unit.wordCount;
                for (const plan of plans) {
                    const row = evaluateFormula(unit, plan, plan.compiled);
                    const witnesses = row.hits.map(hit => hit.domain === 'unit' ? hit.positions.slice().sort((a, b) => a - b)
                        : [hit.position, hit.endPosition].filter(value => value !== undefined));
                    witnesses.sort((a, b) => a[0] - b[0] || (a[1] ?? 0) - (b[1] ?? 0));
                    plan.positions.update(witnesses.map(positions => positions.join(',')).join(';') + '\n');
                    plan.cases += row.cases;
                    if (row.cases) plan.units++;
                }
            }
        }
        assert.deepEqual([units, words], [census.units, census.words]);
        for (const plan of plans) {
            const reference = census.modes[mode][plan.id];
            assert.equal(plan.positions.digest('hex'), reference.witnessPositionsHash, mode + ' ' + plan.id);
            assert.deepEqual([plan.cases, plan.units], [reference.cases, reference.units], plan.id);
        }
    }
});

test('pos0 and pos - 1 agree for both words and for the shuffled expectation', () => {
    const unit = makeResearchUnit('ב א א אב', 'aleph-zero');
    const result = formula => run(unit, formula, 'word', '', { compareOrder: true });
    const direct = result('U = pos0'), offset = result('U = pos - 1');
    assert.deepEqual(direct.hits.map(h => h.position), offset.hits.map(h => h.position));
    assert.equal(direct.expected, offset.expected);
    assert.equal(run(unit, 'b.pos0 = pos', 'adjacent').cases, 3);
    assert.equal(run(unit, 'pos0 = 0').hits[0].position, 1);
});

test('Genesis 3:16 supplies the preceding-unit target for the naming passage', () => {
    const sections = corpus('books/genesis.json').sections;
    const formula = operatorCatalog.find(rule => rule.id === 'previousWordCount').formula;
    const preceding = sections[8].calculationText.split(' ').length;
    assert.equal(preceding, 16);
    for (const [mode, expected] of [['aleph-zero', [53, 59]], ['aleph-one', []]]) {
        const unit = makeResearchUnit(sections[9].calculationText, mode, { previousWordCount: preceding });
        const relevant = run(unit, formula).hits.filter(hit => ['חוה', 'חי'].includes(hit.word));
        assert.deepEqual(relevant.map(hit => hit.position), expected);
        assert.equal(unit.tokens[51].word, 'אשתו');
    }
});

test('the Eve rule follows inflected אשה occurrences from the start of Genesis', () => {
    const { sections } = corpus('books/genesis.json');
    const annotations = corpus('lemmas/genesis.json').sections;
    const named = eveNamingExample;
    const previousWordCount = sections[8].wordCount;
    assert.equal(previousWordCount, 16);
    assert.deepEqual(annotations[8][1], ['802', 14]);
    const passage = mode => makeResearchUnit(sections[9].calculationText, mode, {
        previousWordCount, lemmas: annotations[9],
    });
    const unit = passage('aleph-zero');
    assert.deepEqual(run(unit, 'lemma = "802"').hits.map(hit =>
        [hit.word, annotations[9][hit.position - 1][1]]), [['אשתך', 15], ['אשתו', 16], ['ולאשתו', 17]]);
    const hit = run(unit, named.formula, named.domain).hits[0];
    assert.deepEqual(hit.evidence.map(group => group.positions), [[52], [53], [59]]);
    assert.deepEqual(hit.positions.map(pos => unit.tokens[pos - 1].word), ['אשתו', 'חוה', 'חי']);
    assert.equal(run(passage('aleph-one'), named.formula, named.domain).cases, 0);
});

test('distinct spelling counts and missing annotations do not create extra witnesses', () => {
    const rule = operatorCatalog.find(rule => rule.id === 'lemmaOccurrenceAndValues');
    const unit = makeResearchUnit('חוה חוה', 'aleph-zero', { previousWordCount: 16, lemmas: [['2332', 16], null] });
    assert.equal(run(unit, 'count(U = prevW) = 2', 'unit').cases, 1);
    assert.equal(run(unit, rule.formula, rule.domain).cases, 0);
    assert.equal(run(unit, 'lemma != "802"').cases, 1);
    const first = makeResearchUnit('חוה חי', 'aleph-zero', { lemmas: [['2332', 1], ['2416 a', 1]] });
    assert.equal(run(first, rule.formula, rule.domain).cases, 0);
});

test('unit results name the two counts and attach each to its own matching word and layers', () => {
    const unit = makeResearchUnit('ב אב', 'aleph-one');
    const rule = operatorCatalog.find(item => item.id === 'bothDimensions');
    const [preview] = run(unit, rule.formula, rule.domain, '', { limit: 5 }).hits;
    assert.deepEqual(hitParts(preview, rule), ['מספר המילים = 2 · מופע אחד · ב', 'מספר האותיות = 3 · מופע אחד · אב']);
    const hit = run(unit, rule.formula, rule.domain).hits[0];
    const notes = wordAnnotations(hit, rule, unit);
    assert.match(notes.get(1)[0], /מספר המילים.*יחידות.*2/);
    assert.match(notes.get(2)[0], /מספר האותיות.*יחידות.*3/);
    const shared = makeResearchUnit('ב ב', 'aleph-one');
    const both = run(shared, rule.formula, rule.domain).hits[0];
    assert.equal(wordAnnotations(both, rule, shared).get(1).length, 2);
});
