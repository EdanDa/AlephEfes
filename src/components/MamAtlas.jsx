import { useEffect, useState } from 'react';
import { loadVerifiedCorpusFile, loadCorpusManifest } from '../core/corpusData.js';
import { loadMamFindings } from '../core/mamLink.js';
import { matchesMamSection } from '../core/mamMap.js';
import { centreSpan } from '../core/mamCentreSpans.js';
import MamPairs from './MamPairs.jsx';
import MamMeasures, { initialMeasure, measureLink, MeasureContext } from './MamMeasures.jsx';
import dimensions from '../data/mamDimensions.json';
import useLanguage from '../i18n/LanguageContext.jsx';
import { t } from '../i18n/locale.js';
import './mamAtlas.css';

const address = unit => t(unit.book.name) + ' ' + unit.ordinal;
const mid = n => [Math.floor((n - 1) / 2), Math.floor(n / 2)];
const range = ([a,b]) => a === b ? a+1 : (a+1) + '–' + (b+1);

async function loadIndex() {
    const [{ map, books }, manifest] = await Promise.all([loadMamFindings(), loadCorpusManifest()]);
    if (dimensions.revision !== manifest.contentHash || dimensions.counts.length !== map.byId.size) {
        throw new Error('Section index revision mismatch');
    }
    const units = Array.from(map.byId.values(), unit => {
        const [words, letters] = dimensions.counts[unit.index];
        return { ...unit, words, letters };
    });
    const groups = books.map(book => {
        const items = units.filter(u => u.book === book);
        return { book, items, linked: items.filter(u => u.keys.length).length };
    });
    return { map, groups, units, byId: new Map(units.map(u => [u.id, u])) };
}

function Text({ section, unit, span }) {
    const [full, setFull] = useState(false);
    const words = section.calculationText.split(' ');
    const [a,b] = mid(unit.words);
    const [c,d] = mid(unit.letters);
    const starts = [];
    let length = 0;
    for (const word of words) { starts.push(length); length += word.length; }
    const letterWord = p => words.findIndex((w, i) => starts[i] + w.length > p);
    const from = full ? 0 : Math.max(0, Math.min(a - 9, letterWord(c) - 9, span ? span.target - 2 : a));
    const to = full ? words.length : Math.min(words.length, Math.max(b, letterWord(d)) + 10);
    return <>
        <div className="atlas-centres">
            <div>{t('מרכז המילים')} <bdi dir="ltr">{range([a,b])}</bdi>
                <strong dir="rtl" lang="he">{words.slice(a,b+1).join(' ')}</strong></div>
            <div>{t('מרכז האותיות')} <bdi dir="ltr">{range([c,d])}</bdi>
                <strong dir="rtl" lang="he">{words.join('').slice(c,d+1)}</strong></div>
        </div>
        <blockquote lang="he" dir="rtl">{from > 0 && '… '}{words.slice(from, to).map((word, i) => {
            const p = starts[from + i];
            const target = span && (from+i === span.target-1 || from+i === span.target);
            return <span key={i+from}><span className={from+i >= a && from+i <= b ? 'is-word' : target ? 'is-target' : undefined}>
                {p + word.length <= c || p > d ? word : [...word].map((ch, j) => p+j >= c && p+j <= d ?
                    <mark key={j}>{ch}</mark> : ch)}
            </span>{' '}</span>;
        })}{to < words.length && '…'}</blockquote>
        {(a > 9 || b+10 < words.length) && <button type="button" aria-expanded={full} onClick={() => setFull(!full)}>
            {full ? t('החזר את התצוגה המקוצרת') : t('הצג את הפרשייה כולה')}
        </button>}
    </>;
}

function Detail({ map, unit, onOpen, onFinding, focus, measures }) {
    const [section, setSection] = useState(null);
    const [attempt, retry] = useState(0);
    const { book, ordinal, keys } = unit;
    useEffect(() => {
        let active = true;
        loadVerifiedCorpusFile(book.file).then(data => {
            const row = data.sections[ordinal - 1];
            if (row.id !== unit.id || !matchesMamSection(map, row) ||
                row.wordCount !== unit.words || row.calculationText.replaceAll(' ', '').length !== unit.letters ||
                Boolean(centreSpan(row.calculationText)) !== dimensions.spans.includes(unit.id)) {
                throw new Error('Section data mismatch');
            }
            if (active) setSection(row);
        }).catch(() => { if (active) setSection(false); });
        return () => { active = false; };
    }, [map, unit, book, ordinal, attempt]);
    if (section === false) return <div role="alert">{t('לא ניתן לטעון את הממצאים לגרסת המקרא הנוכחית.')}
        <button type="button" onClick={() => { setSection(null); retry(attempt + 1); }}>{t('נסה שוב')}</button></div>;
    if (!section) return <p role="status">{t('טוען את הפרשייה…')}</p>;
    const span = centreSpan(section.calculationText);
    const words = section.calculationText.split(' ');
    const start = focus?.first - 1;
    return <>
        {focus && <div className="pair-context" dir="rtl" lang="he">
            {words.slice(Math.max(0,start-6),start).join(' ')}{' '}
            <strong>{words.slice(start,start+2).join(' ')}</strong>{' '}
            {words.slice(start+2,start+8).join(' ')}
        </div>}
        <MeasureContext state={measures} unit={unit} words={words} />
        <div className="atlas-text">
            <Text section={section} unit={unit} span={span} />{' '}
            <button type="button" onClick={() => onOpen({ bookSlug: book.slug, ordinal, endOrdinal: ordinal })}>{t('פתח בפרשייה')}</button>
        </div>
        {span && <div className="atlas-proof">
            <h4>{t('מילות המרכז וגבולות צמד מוקדם יותר')}</h4>
            <div dir="rtl" lang="he">{span.first} = {span.end} · {span.second} = {span.start}</div>
            <div><strong dir="rtl" lang="he">{span.pair}</strong> · {t('מילים')} <bdi dir="ltr">{span.target}–{span.target+1}</bdi> · {t('אותיות')} <bdi dir="ltr">{span.start}–{span.end}</bdi></div>
            <p>{t('יחידות בא=0. המילה הראשונה במרכז נותנת את אות הסיום והשנייה את אות הפתיחה.')}</p>
            {span.prefix === span.start + span.end && <p><bdi dir="ltr">{span.end} + {span.start} = {span.prefix}</bdi> · {t('מספר האותיות לפני צמד המרכז')}</p>}
        </div>}
        <h4>{t('ממצאים בפרשייה ({0})', keys.length)}</h4>
        <div className="atlas-cards">{keys.length === 0 ? <p>{t('טרם צורף ממצא לפרשייה זו במהדורה הזאת.')}</p> :
            keys.map(key => {
                const card = map.cards.get(key);
                const point = card.anchors.find(a => a.id === unit.id).passages[0];
                return <button type="button" key={key} dir="rtl" lang="he" onClick={() =>
                    onFinding({ mamKey: key, sectionId: unit.id, position: point.n })}>
                    <bdi>{point.n}</bdi> {card.title}</button>;
            })}</div>
    </>;
}

function MapReader({ groups, units, byId, map, onOpen, onFinding, selection }) {
    const selected = units.find(u => u.book.slug === selection?.bookSlug && u.ordinal === selection.startSectionOrdinal);
    const [trail, setTrail] = useState(() => {
        const params = new URLSearchParams(window.location.search);
        const id = params.get('research') === '1' && params.get('section');
        return [units.find(u => u.id === id) ?? selected ?? units[0]];
    });
    const unit = trail[trail.length - 1];
    const [measure, setMeasure] = useState('letters');
    const [size, setSize] = useState('');
    const [measures, setMeasures] = useState(initialMeasure);
    const [pairs, setPairs] = useState(() => {
        const params = new URLSearchParams(window.location.search);
        const kind = params.get('compare');
        const n = Number(params.get('origin'));
        return { open: kind === 'why' || kind === 'halves', kind: kind === 'halves' ? kind : 'why',
            origin: [-2,-1,0,1,2].includes(n) ? n : 0, filter: 'matches', focus: null };
    });
    const group = groups.find(g => g.book === unit.book);
    const matches = size ? units.filter(u => u[measure] === Number(size)) : [];
    const choose = u => { if (u !== unit) setTrail(old => [...old.slice(-49), u]); };
    const compare = by => { setMeasure(by); setSize(String(unit[by])); };
    return <section className="mam-panel mam-atlas">
        <header className="mam-heading">
            <h2>{t('מפת הפרשיות')}</h2>
            <span>{t('{0} ספרים · {1} פרשיות', groups.length, units.length.toLocaleString('en-US'))}</span>
        </header>
        <div className="atlas-tools">
            <label>{t('בחירת ספר')} <select value={unit.book.slug} onChange={e => choose(groups.find(g => g.book.slug === e.target.value).items[0])}>
                {groups.map(({book}) => <option key={book.slug} value={book.slug}>{t(book.name)}</option>)}
            </select></label>
            <label>{t('בחירת פרשייה')} <select value={unit.ordinal} onChange={e => choose(group.items[Number(e.target.value)-1])}>
                {group.items.map(u => <option key={u.id} value={u.ordinal}>{u.ordinal}</option>)}
            </select></label>
            {selected && <button type="button" onClick={() => choose(selected)}>{t('הפרשייה הראשונה בבחירה הנוכחית')}</button>}
            {trail.length > 1 && <button type="button" onClick={() => setTrail(trail.slice(0,-1))}>{t('לפרשייה הקודמת שבחרתי')}</button>}
        </div>
        <details className="atlas-books">
            <summary>{t('הצג את כל הספרים')} · {t('פרשיות עם ממצא במהדורה זו')}</summary>
            <div>{groups.map(({book,items,linked}) => <button type="button" key={book.slug}
                aria-pressed={unit.book === book} onClick={() => choose(items[0])}>
                {t(book.name)} <bdi dir="ltr">{linked} / {items.length}</bdi>
                <span aria-hidden="true"><i style={{width: 100*linked/items.length+'%'}} /></span>
            </button>)}</div>
        </details>
        <details className="atlas-examples">
            <summary>{t('מילות המרכז וגבולות צמד מוקדם יותר')} ({dimensions.spans.length})</summary>
            <p>{t('בכל פרשייה עם מספר זוגי של מילים נבדק אם ערכי המרכז ביחידות בא=0 מציינים את הסוף וההתחלה של שתי מילים שלמות קודמות, בסדר הזה.')}</p>
            <div className="atlas-tools">{units.filter(u => dimensions.spans.includes(u.id)).map(u =>
                <button type="button" key={u.id} aria-pressed={u === unit} onClick={() => choose(u)}>{address(u)}</button>)}</div>
        </details>
        <MamPairs data={dimensions} byId={byId} current={pairs} setCurrent={next => {
            setPairs(next);
            if (next.open) setMeasures(s => ({ ...s, open:false }));
        }} choose={choose} />
        <MamMeasures units={units} unit={unit} state={measures} setState={next => {
            setMeasures(next);
            if (next.open) setPairs(s => ({ ...s, open:false, focus:null }));
        }} choose={choose} />
        <div className="atlas-layout">
            <aside>
                <h3>{t('השוואה בכל המקרא')}</h3>
                <div className="atlas-tools">
                    <select aria-label={t('השוואה בכל המקרא')} value={measure} onChange={e => setMeasure(e.target.value)}>
                        <option value="letters">{t('לפי מספר האותיות')}</option>
                        <option value="words">{t('לפי מספר המילים')}</option>
                    </select>
                    <input type="number" inputMode="numeric" min="1" value={size} aria-label={t('מניין מדויק')}
                        placeholder={String(unit[measure])} onChange={e => setSize(e.target.value)} />
                    <button type="button" onClick={() => compare('letters')}>{t('אותו מספר אותיות')}</button>
                    <button type="button" onClick={() => compare('words')}>{t('אותו מספר מילים')}</button>
                    {size && <button type="button" onClick={() => setSize('')}>{t('נקה סינון')}</button>}
                </div>
                {size && <>
                    <h4 aria-live="polite">{t('פרשיות תואמות ({0})', matches.length)}</h4>
                    <div className="atlas-peers">
                        {!matches.length && <p>{t('לא נמצאו פרשיות במידה הזאת.')}</p>}
                        {matches.map(u => <button type="button" key={u.id} aria-pressed={u === unit} onClick={() => choose(u)}>
                            <span>{address(u)}</span>
                            <small>{measure === 'letters' ? u.words + ' ' + t('מילים') : u.letters + ' ' + t('אותיות')}</small>
                        </button>)}
                    </div>
                </>}
                <h4>{t(unit.book.name)} · {group.items.length} {t('פרשיות')}</h4>
                <p><i className="atlas-dot" /> {t('פרשיות עם ממצא במהדורה זו')} ({group.linked})</p>
                <div className="atlas-grid">{group.items.map(u => <button type="button" key={u.id} aria-pressed={u === unit}
                    aria-label={address(u) + ' · ' + t('ממצאים בפרשייה ({0})',u.keys.length)} onClick={() => choose(u)}>
                    {u.ordinal}{u.keys.length > 0 && <i className="atlas-dot" />}
                </button>)}</div>
            </aside>
            <article>
                <header className="mam-heading" aria-live="polite">
                    <h3>{address(unit)}</h3>
                    <a href={'?research=1&section=' + unit.id + '&lang=' + (document.documentElement.lang === 'en' ? 'en' : 'he') +
                        (measures.open ? measureLink(measures) : pairs.open ? '&compare=' + pairs.kind + '&origin=' + pairs.origin : '')}>
                        {t('קישור לפרשייה במפה')}
                    </a>
                    <span>{unit.words} {t('מילים')} · {unit.letters} {t('אותיות')}</span>
                </header>
                <p>{t('המספור מתחיל ב־1. המידות לפי הכתיב לחישוב.')}</p>
                <Detail key={unit.id} map={map} unit={unit} onOpen={onOpen} onFinding={onFinding} measures={measures}
                    focus={pairs.focus?.id === unit.id ? pairs.focus : null} />
            </article>
        </div>
    </section>;
}

export default function MamAtlas(props) {
    useLanguage();
    const [data, setData] = useState(null);
    useEffect(() => {
        if (data) return;
        let active = true;
        loadIndex().then(next => { if (active) setData(next); })
            .catch(() => { if (active) setData({ error: true }); });
        return () => { active = false; };
    }, [data]);
    if (data?.error) return <div role="alert">{t('לא ניתן לטעון את הממצאים לגרסת המקרא הנוכחית.')}
        <button type="button" onClick={() => setData(null)}>{t('נסה שוב')}</button></div>;
    return data ? <MapReader {...data} {...props} /> : <p role="status">{t('טוען ממצאים…')}</p>;
}
