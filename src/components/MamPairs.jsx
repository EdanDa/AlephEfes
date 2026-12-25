import { useMemo, useState } from 'react';
import { pairComparisons } from '../core/mamPairs.js';
import { modeForOrigin, modeLabel } from '../core/analysisModes.js';
import { t } from '../i18n/locale.js';

function Pair({ entry, active, select }) {
    const { unit, left, right, first, start, split, end } = entry;
    return <button type="button" aria-pressed={active} onClick={() => select(entry)}>
        <span>{t(unit.book.name)} {unit.ordinal}</span>
        <strong dir="rtl" lang="he">{left} {right}</strong>
        <span>{t('מילים')} <bdi dir="ltr">{first}–{first+1}</bdi></span>
        <span>{t('אותיות')} <bdi dir="ltr">{start}–{split} | {split+1}–{end}</bdi></span>
    </button>;
}

export default function MamPairs({ data, byId, current, setCurrent, choose }) {
    const { kind, origin, filter, focus } = current;
    const why = kind === 'why';
    const rows = useMemo(() => pairComparisons(data, byId, kind, origin), [data, byId, kind, origin]);
    const matches = rows.filter(row => row.matches);
    const aligned = rows.filter(row => row.aligned);
    const shown = filter === 'all' ? rows : filter === 'aligned' ? aligned : matches;
    const change = options => setCurrent({ ...current, focus: null, ...options });
    const select = entry => {
        change({ focus: entry });
        choose(entry.unit);
    };
    return <details className="atlas-pairs" open={current.open}
        onToggle={e => {
            const open = e.currentTarget.open;
            if (open !== current.open) change({ open });
        }}>
        <summary>{t('השוואת צמדים · שאלות ״למה״ ופרשיות סמוכות')}</summary>
        <div className="atlas-tools">
            <label>{t('מה להשוות')} <select value={kind} onChange={e => change({ kind: e.target.value, filter: 'matches' })}>
                <option value="why">{t('״למה״ והמילה הבאה')}</option>
                <option value="halves">{t('מחצית האותיות בפרשייה הראשונה')}</option>
            </select></label>
            <label>{t('מיפוי הצמד')} <select dir="ltr" value={origin} onChange={e => change({ origin: Number(e.target.value) })}>
                {[-2,-1,0,1,2].map(n => <option key={n} value={n}>{modeLabel(modeForOrigin(n))}</option>)}
            </select></label>
        </div>
        <p>{why ? t('בכל מופע של ״למה״ נבדק אם סכום שתי המילים ביחידות שווה למיקום האות הראשונה או האחרונה של המילה השנייה מהסוף.') :
            t('מתוך {0} זוגות סמוכים באותו ספר נלקחו רק אלה שבהם שני צמדים מסתיימים בדיוק במחצית מספר האותיות של הפרשייה הראשונה. סכום הצמד השני ביחידות מושווה למספר המילים בראשונה.', data.adjacent.toLocaleString('en-US'))}</p>
        <p>{t('סופרים מ־1. בחרו צמד כדי לקרוא אותו בהקשרו במפה.')}</p>
        <div className="atlas-tools">
            <button type="button" aria-pressed={filter === 'matches'} onClick={() => change({ filter: 'matches' })}>{t('התאמות בסכום ({0})', matches.length)}</button>
            {!why && <button type="button" aria-pressed={filter === 'aligned'} onClick={() => change({ filter: 'aligned' })}>{t('גבולות זהים ({0})', aligned.length)}</button>}
            <button type="button" aria-pressed={filter === 'all'} onClick={() => change({ filter: 'all' })}>{t('כל המקרים ({0})', rows.length)}</button>
        </div>
        <div className="pair-results" key={[kind,origin,filter].join('-')}>
            {!shown.length && <p role="status">{t('אין התאמות במיפוי הזה.')}</p>}
            {shown.map(({ entries, first, last, sum, matches: hit }) => {
                const p = entries[0], q = entries.at(-1);
                return <div className="pair-result" key={p.id + '-' + p.first}>
                    {entries.map(entry => <Pair key={entry.id} entry={entry} select={select}
                        active={focus?.id === entry.id && focus.first === entry.first} />)}
                    <div className="pair-values">
                        <bdi dir="ltr">U = {q.a} + {q.b} = {sum}</bdi>
                        {why ? <>
                            <span className={first === sum ? 'pair-hit' : ''}>{t('אות ראשונה מהסוף')} · {first}</span>
                            <span className={last === sum ? 'pair-hit' : ''}>{t('אות אחרונה מהסוף')} · {last}</span>
                        </> : <span className={hit ? 'pair-hit' : ''}>{t('מילים בפרשייה הראשונה')} · {p.unit.words}</span>}
                    </div>
                </div>;
            })}
        </div>
    </details>;
}
