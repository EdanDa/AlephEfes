import data from '../data/mamDimensions.json';
import { modeForOrigin, modeLabel } from '../core/analysisModes.js';
import { t } from '../i18n/locale.js';

const options = ['dimensions','either','tails','orders','ends'];
const lengths = [6,5,4,3,2];
const strict = data.widths.filter(row => row[2].some(x => x[2] === 'TH'));

export function initialMeasure() {
    const p = new URLSearchParams(window.location.search);
    const id = p.get('compare');
    const origin = Number(p.get('origin'));
    const count = Number(p.get('count'));
    return { kind: options.includes(id) ? id : 'dimensions', open: options.includes(id),
        origin: [-2,-1,0,1,2].includes(origin) ? origin : 0,
        count: lengths.includes(count) ? count : id === 'tails' && count === 0 && p.has('count') ? 0 : 6 };
}

export function measureLink({ kind, count, origin }) {
    return '&compare=' + kind + (kind === 'tails' ? '&count=' + count : kind === 'orders' || kind === 'ends' ? '&origin=' + origin : '');
}

function cases({ kind, count, origin }) {
    if (kind === 'ends') return data.ends[origin];
    if (kind === 'orders') return data.orders[origin];
    if (kind === 'tails') return count ? data.tails.filter(row => row[1] === count) : data.tails;
    return kind === 'dimensions' ? strict : data.widths;
}

function positions(row, kind, n) {
    if (kind === 'ends') return [[row[1],row[3] ? 2 : 1,'']];
    if (kind === 'tails') return [[n-row[1]+1, row[1], '']];
    if (kind === 'orders') return [[row[1],1,row[5]], [row[3],1,row[5]]];
    return [...row[1].map(([i]) => [i,1,'U₁']),
        ...row[2].filter(r => kind === 'either' || r[2] === 'TH').map(([i,,layer]) => [i,1,layer === 'TH' ? 'T₀ = H₀' : layer+'₀'])];
}

export function MeasureContext({ state, unit, words }) {
    if (!state.open) return null;
    const { kind } = state;
    const matches = cases(state).filter(row => row[0] === unit.index);
    if (!matches.length) return null;
    const n = words.length;
    return <div className="measure-context">
        {matches.map(row => <div key={row[1]+'-'+row[3]} className="pair-context">
            {kind === 'ends' && <div>
                <strong dir="rtl" lang="he">{row[2]}</strong>{' '}
                <bdi dir="ltr">{row[5].split('').join(' = ')} = {row[1]} · U = {n+1-row[1]}</bdi>
                {row[3] && <div>{t('סכום הצמד מול מניין המילים')}{' '}
                    <bdi dir="ltr">{row[4]} {row[4] === n ? '=' : '≠'} {n}</bdi></div>}
            </div>}
            {kind === 'orders' && <bdi dir="ltr">{row[3]} − {row[1]} = 2 × {(row[3]-row[1])/2}</bdi>}
            {positions(row,kind,n).map(([i,len,label]) => {
                const end = i - 1 + len;
                const result = kind === 'orders' ? (row[3]-row[1])/2 : label === 'U₁' ? n : unit.letters;
                return <div key={i+label}>
                        <small>{label && <bdi dir="ltr">{kind === 'orders' ? label.split('').join(' = ') : label} = {result} · </bdi>}
                        {t('מקום {0} מההתחלה, {1} מהסוף',i,n-i+1)}
                        {kind === 'tails' && <> · {t('אותיות')} <bdi dir="ltr">{unit.letters-14}–{unit.letters}</bdi></>}
                    </small>
                    <div dir="rtl" lang="he">{i>5 && '… '}{words.slice(Math.max(0,i-5),i-1).join(' ')}{' '}
                        <strong>{words.slice(i-1,end).join(' ')}</strong>{' '}
                        {words.slice(end,end+4).join(' ')}{end+4<n && ' …'}</div>
                </div>;
            })}
        </div>)}
    </div>;
}

function result(row,kind,unit) {
    if (kind === 'ends') return <><strong lang="he" dir="rtl">{row[2]} {row[3]}</strong>
        <bdi dir="ltr">{row[1]} / {unit.words+1-row[1]}{row[4] === unit.words ? ' · ✓' : ''}</bdi></>;
    if (kind === 'tails') return <><strong lang="he" dir="rtl">{row[2]}</strong><bdi dir="ltr">{unit.words-row[1]+1}–{unit.words}</bdi></>;
    if (kind === 'orders') return <><strong lang="he" dir="rtl">{row[2]} · {row[4]}</strong>
        <bdi dir="ltr">{row[1]} → {row[3]} · {row[5]}</bdi></>;
    const words = group => [...new Set(group.map(r => r[1]))].join(', ');
    return <><strong lang="he" dir="rtl">{words(row[1])} · {words(row[2].filter(r => kind === 'either' || r[2] === 'TH'))}</strong>
        <bdi dir="ltr">{unit.words} / {unit.letters}</bdi></>;
}

export default function MamMeasures({ state, setState, units, unit, choose }) {
    const { kind, origin, count, open } = state;
    const rows = cases(state);
    const update = patch => setState({ ...state, ...patch });
    return <details className="atlas-measures" open={open} onToggle={e => {
        if (e.currentTarget.open !== open) update({ open: e.currentTarget.open });
    }}>
        <summary>{t('שתי מידות, חתימות ותמורות אותיות')}</summary>
        {open && <>
            <div className="atlas-tools">
                <label>{t('מה למדוד')} <select value={kind} onChange={e => update({kind:e.target.value})}>
                    <option value="dimensions">{t('מילים ואותיות בשתי השכבות')} ({strict.length})</option>
                    <option value="either">{t('מילים ואותיות בשכבה אחת לפחות')} ({data.widths.length})</option>
                    <option value="tails">{t('חתימות של 15 אותיות')} ({data.tails.length})</option>
                    <option value="orders">{t('מרחק בין תמורות')}</option>
                    <option value="ends">{t('מקום משני הקצוות')}</option>
                </select></label>
                {kind === 'tails' && <label>{t('מילים בחתימה')} <select value={count} onChange={e => update({count:Number(e.target.value)})}>
                    <option value="0">{t('כל המקרים ({0})',data.tails.length)}</option>
                    {lengths.map(n => <option key={n} value={n}>{n} ({data.tails.filter(row => row[1]===n).length})</option>)}
                </select></label>}
                {(kind === 'orders' || kind === 'ends') && <label>{t('מיפוי הצמד')} <select dir="ltr" value={origin} onChange={e => update({origin:Number(e.target.value)})}>
                    {[-2,-1,0,1,2].map(n => <option key={n} value={n}>{modeLabel(modeForOrigin(n))}</option>)}
                </select></label>}
            </div>
            <p>{kind === 'ends' ? t('במילה הראשונה, עשרות או מאות נותנות את המקום מההתחלה ויחידות את המקום מהסוף. שני המקומות נספרים מ־1. ✓ מסמן שסכום הצמד ביחידות שווה גם למניין המילים בפרשייה.') :
                kind === 'tails' ? t('15 האותיות האחרונות הן מילים שלמות. המספרים מציינים את טווח המילים.') :
                kind === 'orders' ? t('שני כתיבים שונים באותה פרשייה עם אותו מלאי אותיות לאחר איחוד סופיות. הפרש המיקומים שווה לכפל הערך באחת השכבות לפחות. כל זוג נספר פעם אחת.') :
                kind === 'dimensions' ? t('מניין המילים שווה לערך ביחידות בא=1. למניין האותיות נדרש כתיב שנותן אותו גם בעשרות וגם במאות בא=0. שתי המדידות יכולות להיעשות במילים שונות.') :
                t('מניין המילים שווה לערך ביחידות בא=1. למניין האותיות מספיקה התאמה בעשרות או במאות בא=0. המילים יכולות להיות שונות.')}</p>
            <p role="status">{t('נמצאו {0} מקרים. בחירה תציג את המילים בהקשרן.',rows.length)}</p>
            <div className="measure-list" key={measureLink(state)}>
                {rows.map((row,i) => {
                    const item = units[row[0]];
                    return <button type="button" key={i} aria-pressed={unit===item} onClick={() => choose(item)}>
                        <span>{t(item.book.name)} {item.ordinal}</span>{result(row,kind,item)}
                    </button>;
                })}
            </div>
        </>}
    </details>;
}
