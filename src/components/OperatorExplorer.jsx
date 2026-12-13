import { analysisModes, modeLabel } from '../core/analysisModes.js';
import { useEffect, useMemo, useRef, useState } from 'react';
import { loadCorpusManifest } from '../core/corpusData.js';
import { searchOperators } from '../core/operatorSearch.js';
import { candidateCount, countedMatches, conditionTitle, ruleName, wordAnnotations, hitParts, presetFor, groupCount, queryDescription, resultCounts, shuffleSummary } from '../core/researchOperators.js';
import { locatorText, researchUnitLabel } from '../core/researchModel.js';
import { normalizeTanakhSearchInput, normalizeTypedTanakhSearchInput } from '../core/searchInput.js';
import { t } from '../i18n/locale.js';
import { compileFormula, evaluateFormula } from '../core/operatorFormula.js';
import ResearchStudies from './ResearchStudies';
import { eveNamingExample } from '../core/operatorCatalog.js';
import FormulaEditor from './FormulaEditor';
import MappingComparison from './MappingComparison';
import { UnitPassage } from './WordInspector';

const pageSize = 15;

function HitDescription({ hit, query }) {
    return <span className={hit.domain === 'unit' ? 'operator-hit operator-unit-hit' : 'operator-hit'}>{hitParts(hit, query).map((part, index) =>
        <bdi key={index}>{part}</bdi>)}</span>;
}

function QueryHeading({ query }) {
    return <p className="research-query-heading"><strong>{ruleName(query)}</strong>
        <span>{queryDescription(query)} · <bdo dir="ltr">{modeLabel(query.mode)}</bdo></span>
    </p>;
}

function ResultUnit({ group, result, onBack, initialIndex }) {
    const unit = useMemo(() => group.getUnit(), [group]);
    const [index, setIndex] = useState(initialIndex);
    const hits = useMemo(() => evaluateFormula(unit, result.query, compileFormula(result.query.formula, result.query.domain)).hits, [unit, result.query]);
    const hit = hits[index];
    const rule = presetFor(result.query);
    const fields = new Map(hit.values);
    const notes = wordAnnotations(hit, result.query, unit);
    let positions = hit.positions;
    let range;
    if (rule?.id === 'repeatLattice') positions = [hit.position - fields.get('prevGap'), hit.position, hit.position + fields.get('nextGap')];
    if (rule?.id === 'centerSeam') positions = [hit.position, hit.position + 1];
    if (rule?.id === 'prefixMeasuresWords') range = [1, hit.position];
    if (rule?.id === 'suffixMeasuresWords') range = [hit.position, unit.wordCount];
    return <>
        <header className="research-match-header">
            <h3>{researchUnitLabel(unit)}</h3>
            <button className="research-back" type="button" onClick={onBack}>{t('חזרה לתוצאות')}</button>
        </header>
        {unit.source && <p>{locatorText(unit.source.locators.start)} – {locatorText(unit.source.locators.end)}</p>}
        <QueryHeading query={result.query} />
        {hit.evidence?.length ? <>
            {unit.previousSection && fields.has('prevW') && <details>
                <summary>{t('פרשיה {0} בספר · {1} מילים', unit.previousSection.ordinal, unit.previousWordCount)}</summary>
                <p dir="rtl" lang="he">{unit.previousSection.calculationText}</p>
            </details>}
            <details className="research-evidence-details"><summary>{t('מופעים לפי תנאי')}</summary>
                <ul className="research-evidence">{hit.evidence.map(({ label, distinct, positions, count }, i) => <li key={i}>
                    <strong>{conditionTitle(rule, i, unit.previousWordCount)}</strong>
                    <span className="research-condition-count">{countedMatches(count, distinct)}</span>
                    {!rule && <code dir="ltr">{label}</code>}
                    <div>{positions.length ? positions.map(pos => <bdi key={pos}>{unit.tokens[pos - 1].word} ({pos}) </bdi>) : '—'}</div>
                </li>)}</ul>
            </details>
        </> : <p><HitDescription hit={hit} query={result.query} /></p>}
        {hits.length > 1 && <div className="research-actions">
            <button disabled={!index} onClick={() => setIndex(index - 1)}>{t('הקודם')}</button>
            <span>{index + 1} / {hits.length}</span>
            <button disabled={index + 1 === hits.length} onClick={() => setIndex(index + 1)}>{t('הבא')}</button>
        </div>}
        <UnitPassage unit={unit} position={hit.position} endPosition={hit.endPosition} positions={positions} range={range} annotations={notes} showWords scrollOnOpen />
    </>;
}

export default function OperatorExplorer({ open, state }) {
    const [query, setQuery] = useState(() => ({ formula: '', domain: 'word', scope: 'corpus', mode: state.mode, word: '' }));
    const [books, setBooks] = useState([]), [bookError, setBookError] = useState(false), [retry, setRetry] = useState(0);
    const [result, setResult] = useState(null), [group, setGroup] = useState(null), [page, setPage] = useState(0);
    const [busy, setBusy] = useState(false), [error, setError] = useState('');
    const [screen, setScreen] = useState('rules');
    const [comparisons, setComparisons] = useState(null);
    const running = useRef(null);
    useEffect(() => {
        if (!open || books.length) return;
        let active = true;
        setBookError(false);
        loadCorpusManifest().then((manifest) => {
            if (active) setBooks(manifest.divisions.flatMap((division) => division.books));
        }).catch(() => { if (active) setBookError(true); });
        return () => { active = false; };
    }, [open, books.length, retry]);
    useEffect(() => () => running.current?.abort(), []);
    useEffect(() => {
        if (query.scope !== 'passage') return;
        running.current?.abort();
        setBusy(false); setResult(null); setComparisons(null); setGroup(null);
    }, [state.text, state.corpusSelection, query.scope]);

    useEffect(() => { update({ mode: state.mode }); }, [state.mode]);

    function update(changes) {
        running.current?.abort();
        setQuery((current) => ({ ...current, ...(changes.formula !== undefined || changes.domain !== undefined ? { savedName: '' } : {}), ...changes }));
        setBusy(false); setResult(null); setComparisons(null); setError(''); setGroup(null); setPage(0);
    }
    function validate(checkSource = false) {
        try {
            const compiled = compileFormula(query.formula, query.domain);
            if (checkSource && compiled.fields.includes('section') && query.scope === 'passage' && !state.corpusSelection) {
                throw new Error(t('לבדיקה לפי מספר פרשיה בחרו מקור מקראי.'));
            }
            return true;
        } catch (failure) { setError(failure.message); return false; }
    }
    async function search(event) {
        event.preventDefault();
        if (!validate(true)) return;
        running.current?.abort();
        const controller = new AbortController();
        running.current = controller;
        setBusy(true); setResult(null); setComparisons(null); setError(''); setGroup(null); setPage(0);
        try {
            const request = { ...query, word: query.domain === 'unit' ? '' : query.word.trim(), bookName: books.find((book) => book.slug === query.scope)?.name };
            const found = [];
            const modes = query.mode === 'all' ? analysisModes : query.mode === 'both' ? ['aleph-zero', 'aleph-one'] : [query.mode];
            for (const mode of modes) {
                found.push(await searchOperators({ ...request, mode }, state.text, state.corpusSelection, controller.signal));
                if (controller.signal.aborted) return;
            }
            setResult(found[0]);
            if (found.length > 1) setComparisons(found);
        } catch (failure) {
            if (!controller.signal.aborted) setError(failure.message);
        } finally {
            if (!controller.signal.aborted) setBusy(false);
        }
    }
    if (!open) return null;

    return <section className="research-panel app-results-card" aria-label={t('מחקר')}>
            <div className="research-screen-selector" role="group" aria-label={t('מחקר')}>
                <button type="button" aria-pressed={screen === 'rules'} onClick={() => setScreen('rules')}>{t('כללי בדיקה')}</button>
                <button type="button" aria-pressed={screen === 'studies'} onClick={() => setScreen('studies')}>{t('מקרי בוחן')}</button>
                <button type="button" aria-pressed={screen === 'compare'} onClick={() => setScreen('compare')}>{t('השוואת שיטות')}</button>
            </div>
            {screen === 'studies' ? <ResearchStudies onEveRule={() => {
                const { formula, domain, scope } = eveNamingExample;
                update({ formula, domain, scope, mode: 'aleph-zero', word: '' });
                setScreen('rules');
            }} /> : screen === 'compare' ? <MappingComparison state={state} /> : <>
            {group ? <ResultUnit key={group.row.id} group={group.row} initialIndex={group.index} result={result} onBack={() => setGroup(null)} /> : <>
                <form className="operator-form" onSubmit={search}>
                    <FormulaEditor query={query} update={update} validate={validate} />
                    <label>{t('תחום החיפוש')}<select value={query.scope} onChange={(e) => update({ scope: e.target.value })}>
                        <option value="corpus">{t('כל המקרא')}</option>
                        <option value="passage">{t('הטקסט לניתוח')}</option>
                        <optgroup label={t('ספר')}>{books.map((book) => <option key={book.slug} value={book.slug}>{t(book.name)}</option>)}</optgroup>
                    </select></label>
                    <label>{t('מצב חישוב')}<select value={query.mode} onChange={e => update({ mode: e.target.value })}>
                        {analysisModes.map(mode => <option key={mode} value={mode} dir="ltr">{modeLabel(mode)}</option>)}
                        <option value="both" dir="ltr">א=0 / א=1</option>
                        <option value="all">{t('שלושת המיפויים')}</option>
                    </select></label>
                    {query.domain !== 'unit' && <label>{t('כתיב מדויק (רשות)')}<input dir="rtl" lang="he" value={query.word} pattern="[א-ת]+ *" autoComplete="off"
                        onChange={(e) => update({ word: normalizeTypedTanakhSearchInput(e.target.value) })}
                        onPaste={(event) => {
                            event.preventDefault();
                            const input = event.currentTarget;
                            update({ word: normalizeTanakhSearchInput(input.value.slice(0, input.selectionStart) + event.clipboardData.getData('text/plain') + input.value.slice(input.selectionEnd)) });
                        }} /></label>}
                    <button type="submit" disabled={!query.formula.trim() || busy || (query.scope === 'passage' && !state.text.trim())}>{t('חפש התאמות')}</button>
                </form>
                {bookError && <p role="alert">{t('טעינת רשימת הספרים נכשלה.')} <button onClick={() => setRetry(retry + 1)}>{t('נסה שוב')}</button></p>}
                {busy && <p role="status">{t('בודק את היחידות…')}</p>}
                {error && <p role="alert">{error}</p>}
                {result && <>
                    <h3>{t('תוצאות החיפוש')}</h3>
                    {comparisons && <div className="research-screen-selector" role="group" aria-label={t('השוואת שיטות')}>
                        {comparisons.map(item => <button key={item.query.mode} type="button" aria-pressed={item === result}
                            onClick={() => { setResult(item); setPage(0); }}>
                            <bdo dir="ltr">{modeLabel(item.query.mode)}</bdo> · {t('{0} התאמות', item.cases)}
                        </button>)}
                    </div>}
                    <QueryHeading query={result.query} />
                    <p role="status">{resultCounts(result)}</p>
                    <details className="research-count-details"><summary>{t('פרטי הספירה')}</summary>
                        <p>{candidateCount(result)}</p>
                        {result.expected !== null && <p>{shuffleSummary(result.expected)}</p>}
                    </details>
                    <ul className="operator-results">{result.groups.slice(page * pageSize, (page + 1) * pageSize).map((row) =>
                        <li key={row.id}>
                            <header><strong>{researchUnitLabel(row)}</strong>
                                <span>{groupCount(result.query.domain, row.cases)}</span>
                                {row.source && <span className="operator-section-source">
                                    {t('טווח הפרשיה')} <bdi>{locatorText(row.source.locators.start)}</bdi> – <bdi>{locatorText(row.source.locators.end)}</bdi>
                                </span>}
                            </header>
                            {row.hits.map((hit, index) => <button type="button" key={index}
                                onClick={() => setGroup({ row, index })}><HitDescription hit={hit} query={result.query} /></button>)}
                            {row.cases > row.hits.length && <button type="button"
                                onClick={() => setGroup({ row, index: row.hits.length })}>
                                {t('התאמות נוספות: {0}', row.cases - row.hits.length)}
                            </button>}
                        </li>)}</ul>
                    {result.groups.length > pageSize && <div className="research-actions">
                        <button disabled={!page} onClick={() => setPage(page - 1)}>{t('הקודם')}</button>
                        <span>{page + 1} / {Math.ceil(result.groups.length / pageSize)}</span>
                        <button disabled={(page + 1) * pageSize >= result.groups.length} onClick={() => setPage(page + 1)}>{t('הבא')}</button>
                    </div>}
                </>}
            </>}
            </>}
        </section>;
}
