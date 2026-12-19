import HebrewInput from './HebrewInput.jsx';
import { adjacentModes, modeLabel, referenceModes } from '../core/analysisModes.js';
import { useMemo, useState } from 'react';
import { useCoreResultsEngine } from '../hooks/useCoreResultsEngine.js';
import { t } from '../i18n/locale.js';

const pageSize = 20;
const layers = [['יחידות', 'units'], ['עשרות', 'tens'], ['מאות', 'hundreds'], ['ש"ד', 'dr']];

function ComparisonRows({ label, readings }) {
    return <tbody>
        <tr><th colSpan={5} scope="rowgroup">{label}</th></tr>
        {Object.keys(readings).map(mode => <tr key={mode}>
            <th scope="row"><bdo dir="ltr">{modeLabel(mode)}</bdo></th>
            {layers.map(([, key]) => <td key={key}><bdi dir="ltr">{readings[mode][key]}</bdi></td>)}
        </tr>)}
    </tbody>;
}

export default function MappingComparison({ state }) {
    const [first, setFirst] = useState(null);
    const [second, setSecond] = useState(null);
    const [filter, setFilter] = useState('');
    const [page, setPage] = useState(0);
    const modes = referenceModes.includes(state.mode) ? referenceModes : adjacentModes(state.mode);
    const [a, b] = modes.filter(mode => mode !== state.mode);
    const left = useCoreResultsEngine({ deferredText: state.text, mode: a, onResults: setFirst, comparison: true });
    const right = useCoreResultsEngine({ deferredText: state.text, mode: b, onResults: setSecond, comparison: true });
    const failed = [left, right].find(job => job.error);
    const active = state.coreResults;
    const words = useMemo(() => (active?.allWords ?? []).filter(row => row.word.includes(filter.trim())), [active, filter]);
    const last = Math.max(0, Math.ceil(words.length / pageSize) - 1);
    const current = Math.min(page, last);
    if (!state.text.trim()) return <p>{t('הזינו טקסט או בחרו קטע מהתנ״ך להשוואה.')}</p>;
    if (failed) return <p role="alert">{t('החישוב נכשל.')} <button onClick={failed.retry}>{t('נסה שוב')}</button></p>;
    if (left.isPending || right.isPending || state.isAnalysisStale || !first || !second || !active) return <p role="status">{t('מחשב את ההשוואה…')}</p>;
    const results = { [state.mode]: active, [a]: first, [b]: second };
    const readings = select => Object.fromEntries(modes.map(mode => [mode, select(results[mode])]));
    return <div className="mapping-comparison">
        <HebrewInput kind="word" aria-label={t('סינון לפי כתיב')} placeholder={t('סינון לפי כתיב')} value={filter}
            onValueChange={value => { setFilter(value); setPage(0); }} />
        <table aria-label={t('השוואת שיטות')}>
            <thead><tr><th scope="col">{t('מצב חישוב')}</th>
                {layers.map(([label]) => <th key={label} scope="col">{t(label)}</th>)}
            </tr></thead>
            <ComparisonRows label={t('סכומי הטקסט')} readings={readings(result => result.grandTotals)} />
            {words.slice(current * pageSize, (current + 1) * pageSize).map(({ word }) =>
                <ComparisonRows key={word} label={<bdi lang="he">{word}</bdi>} readings={readings(result => result.wordDataMap.get(word))} />)}
        </table>
        {!words.length && <p>{t('לא נמצאו תוצאות')}</p>}
        {last > 0 && <div className="research-actions">
            <button disabled={!current} onClick={() => setPage(current - 1)}>{t('הקודם')}</button>
            <bdi>{current + 1} / {last + 1}</bdi>
            <button disabled={current === last} onClick={() => setPage(current + 1)}>{t('הבא')}</button>
        </div>}
    </div>;
}
