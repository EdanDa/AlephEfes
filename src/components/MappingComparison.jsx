import { useMemo, useState } from 'react';
import { useCoreResultsEngine } from '../hooks/useCoreResultsEngine.js';
import { t } from '../i18n/locale.js';

const pageSize = 20;
const layers = [['יחידות', 'units'], ['עשרות', 'tens'], ['מאות', 'hundreds'], ['ש"ד', 'dr']];

function ComparisonRows({ label, zero, one }) {
    return <tbody>
        <tr><th colSpan={5} scope="rowgroup">{label}</th></tr>
        {[zero, one].map((values, index) => <tr key={index}>
            <th scope="row"><bdo dir="ltr">א={index}</bdo></th>
            {layers.map(([, key]) => <td key={key}><bdi>{values[key]}</bdi></td>)}
        </tr>)}
    </tbody>;
}

export default function MappingComparison({ state }) {
    const [other, setOther] = useState(null);
    const [filter, setFilter] = useState('');
    const [page, setPage] = useState(0);
    const mode = state.mode === 'aleph-zero' ? 'aleph-one' : 'aleph-zero';
    const { isPending, error, retry } = useCoreResultsEngine({ deferredText: state.text, mode, onResults: setOther });
    const active = state.coreResults;
    const words = useMemo(() => (active?.allWords ?? []).filter(row => row.word.includes(filter.trim())), [active, filter]);
    const last = Math.max(0, Math.ceil(words.length / pageSize) - 1);
    const current = Math.min(page, last);
    if (!state.text.trim()) return <p>{t('הזינו טקסט או בחרו קטע מהתנ״ך להשוואה.')}</p>;
    if (error) return <p role="alert">{t('החישוב נכשל.')} <button onClick={retry}>{t('נסה שוב')}</button></p>;
    if (isPending || state.isAnalysisStale || !other || !active) return <p role="status">{t('מחשב את ההשוואה…')}</p>;
    const [zero, one] = state.mode === 'aleph-zero' ? [active, other] : [other, active];
    return <div className="mapping-comparison">
        <input dir="rtl" aria-label={t('סינון לפי כתיב')} placeholder={t('סינון לפי כתיב')} value={filter}
            onChange={event => { setFilter(event.target.value); setPage(0); }} />
        <table aria-label={t('השוואת שיטות')}>
            <thead><tr><th scope="col">{t('מצב חישוב')}</th>
                {layers.map(([label]) => <th key={label} scope="col">{t(label)}</th>)}
            </tr></thead>
            <ComparisonRows label={t('סכומי הטקסט')} zero={zero.grandTotals} one={one.grandTotals} />
            {words.slice(current * pageSize, (current + 1) * pageSize).map(({ word }) =>
                <ComparisonRows key={word} label={<bdi lang="he">{word}</bdi>} zero={zero.wordDataMap.get(word)} one={one.wordDataMap.get(word)} />)}
        </table>
        {!words.length && <p>{t('לא נמצאו תוצאות')}</p>}
        {last > 0 && <div className="research-actions">
            <button disabled={!current} onClick={() => setPage(current - 1)}>{t('הקודם')}</button>
            <bdi>{current + 1} / {last + 1}</bdi>
            <button disabled={current === last} onClick={() => setPage(current + 1)}>{t('הבא')}</button>
        </div>}
    </div>;
}
