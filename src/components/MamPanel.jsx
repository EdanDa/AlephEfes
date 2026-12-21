import { useEffect, useMemo, useRef, useState } from 'react';
import { loadVerifiedCorpusFile } from '../core/corpusData.js';
import { loadMamFindings } from '../core/mamLink.js';
import { matchesMamSection } from '../core/mamMap.js';
import { buildLetterTable } from '../core/analysisCore.js';
import { modeForOrigin, modeLabel } from '../core/analysisModes.js';
import useLanguage from '../i18n/LanguageContext.jsx';
import { t } from '../i18n/locale.js';
import './mamPanel.css';

const collections = [
    ['findings', 'ממצאים'],
    ['CMW', 'מרכז ומניין מילים'],
    ['CML', 'מרכז ומניין אותיות'],
    ['VYR', 'מופעי וירא'],
    ['RP', 'הפניות הדדיות'],
];
const tables = [-2, -1, 0, 1, 2].map(d => {
    const mode = modeForOrigin(d);
    return [modeLabel(mode), buildLetterTable(mode)];
});
const pairIndex = key => /^RP[0-4]\d{5,}$/.test(key) ? Number(key[2]) : null;
const category = key => pairIndex(key) !== null ? 'RP' : key?.match(/^(CMW|CML|VYR)\d{2}$/)?.[1] ?? 'findings';
const address = a => t(a.book.name) + ' ' + a.ordinal;
const empty = { pair: 2, term: '', book: '', start: '', end: '', across: false, key: '', section: '', n: 0, kind: 'findings' };

function initialFilters(hit) {
    if (hit?.mamKey) return { ...empty, key: hit.mamKey, pair: pairIndex(hit.mamKey) ?? 2, section: hit.sectionId, n: hit.position, kind: category(hit.mamKey) };
    if (hit?.bookSlug) return { ...empty, book: hit.bookSlug, start: hit.ordinal, end: hit.endOrdinal };
    return empty;
}

function Measures({ point, kind, compare, setCompare, pair, partner }) {
    const origin = partner?.n ?? (kind === 'CMW' ? point.length : kind === 'CML' ? point.letters : null);
    const rendered = tables.filter((_, i) => compare || i === pair);
    return <div className="mam-measure">
        <div className="mam-metric-head">
            <strong dir="rtl" lang="he">{point.word}</strong>
            <button type="button" aria-expanded={compare} onClick={() => setCompare(!compare)}>
                {compare ? (partner ? t('חזרה למיפוי הנבחר') : t('הצג רק א=0')) : t('השוואת חמישה מיפויים')}
            </button>
        </div>
        <table>
            <thead><tr><th>{t('מיפוי')}</th><th>{t('יחידות')}</th><th>{t('עשרות')}</th><th>{t('מאות')}</th></tr></thead>
            <tbody>{rendered.map(([label, table]) => <tr key={label}>
                <th scope="row"><bdi dir="ltr">א=<bdi dir="ltr">{label.slice(2)}</bdi></bdi></th>
                {['u', 't', 'h'].map(layer => {
                    const sum = [...point.word].reduce((s, ch) => s + table.get(ch)[layer], 0);
                    return <td key={layer} className={origin === sum && label === tables[pair][0] && (!partner || layer === 't') ? 'mam-equal' : ''}>{sum}</td>;
                })}
            </tr>)}</tbody>
        </table>
    </div>;
}

function Evidence({ anchor, point, card, kind, map, choosePoint, onOpen, language }) {
    const [compare, setCompare] = useState(false);
    const [status, setStatus] = useState('');
    const active = useRef(null);
    useEffect(() => {
        setStatus('');
        return () => { active.current = null; };
    }, [point]);

    async function open() {
        const { id, ordinal, book } = anchor;
        active.current = point;
        setStatus('loading');
        try {
            const section = (await loadVerifiedCorpusFile(book.file)).sections[ordinal - 1];
            if (active.current !== point) return;
            if (section?.id !== id || !matchesMamSection(map, section)) {
                setStatus('mismatch');
                return;
            }
            setStatus('');
            onOpen({ bookSlug: book.slug, ordinal, endOrdinal: ordinal, mamKey: card.key,
                sectionId: id, position: point.n, endPosition: point.n, published: true });
        } catch {
            if (active.current === point) setStatus('error');
        }
    }

    const link = '?mam=' + card.key + '.' + anchor.id + '.' + point.n + (language === 'en' ? '&lang=en' : '');
    return <div className="mam-evidence">
        <div className="mam-metric-head">
            <strong>{address(anchor)}</strong>
            <span>{t('{0} מילים · {1} אותיות', point.length, point.letters)}</span>
        </div>
        {anchor.passages.length > 1 && <div className="mam-choices" dir="rtl" lang="he">
            {anchor.passages.map(p => <button type="button" key={p.n} aria-pressed={p === point}
                onClick={() => choosePoint(anchor, p)}>{p.n} · {p.word}</button>)}
        </div>}
        <blockquote dir="rtl" lang="he">
            {point.before} <mark>{point.word}</mark> {point.after}
        </blockquote>
        <div className="mam-coordinate">
            <span>{t('מילה {0} מתוך {1}', point.n, point.length)}</span>
            <span>{t('{0} מהסוף', point.back)}</span>
            <span>{t('אותיות {0}–{1}', '\u2066' + point.first, (point.first + point.word.length - 1) + '\u2069')}</span>
        </div>
        <Measures {...{ point, kind, compare, setCompare }} pair={pairIndex(card.key) ?? 2}
            partner={kind === 'RP' ? anchor.passages.find(p => p !== point) : null} />
        <div className="mam-actions">
            <button type="button" className="mam-primary" onClick={open} disabled={status === 'loading'}>
                {t('פתח בפרשייה')}
            </button>
            <a href={link} target="_blank" rel="noopener noreferrer">{t('קישור לממצא')} ↗</a>
        </div>
        {status === 'mismatch' && <p role="alert">{t('מיקום המילה אינו תואם לכתיב בפרשייה.')}</p>}
        {status === 'error' && <p role="alert">{t('טעינת הפרשייה נכשלה. אפשר לנסות שוב.')}</p>}
    </div>;
}

function Reader({ map, books, hit, onOpen, selection }) {
    const language = useLanguage();
    const [filters, setFilters] = useState(() => initialFilters(hit));
    const [trail, setTrail] = useState([]);
    const list = useRef(null);
    const article = useRef(null);
    const heading = useRef(null);
    const { kind, term, book, start, end, across, pair } = filters;
    const selectedBook = books.find(b => b.slug === book);
    const results = useMemo(() => {
        const tokens = term.trim().toLowerCase().split(/\s+/).filter(Boolean);
        const entries = [];
        for (const c of map.cards.values()) {
            if (category(c.key) !== kind || (kind === 'RP' && pairIndex(c.key) !== pair) || (across && c.anchors.length < 2)) continue;
            const anchors = c.anchors.filter(a => !book || (a.book.slug === book &&
                (!start || (a.ordinal >= Number(start) && a.ordinal <= Number(end || start)))));
            if (!anchors.length) continue;
            const search = c.search.toLowerCase();
            if (!tokens.every(token => search.includes(token))) continue;
            const first = anchors.reduce((a, b) => a.index < b.index ? a : b);
            entries.push({ c, first, anchors });
        }
        return entries.sort((a,b) => a.first.index - b.first.index || a.first.passages[0].n - b.first.passages[0].n);
    }, [map, kind, book, start, end, across, term, pair]);
    const chosen = results.find(r => r.c.key === filters.key) ?? results[0];
    const card = chosen?.c;
    const anchor = card?.anchors.find(a => a.id === filters.section) ?? chosen?.first;
    const point = anchor?.passages.find(p => p.n === filters.n) ?? anchor?.passages[0];
    const count = results.reduce((s, r) => s + r.anchors.reduce((n, a) => n + (kind === 'VYR' ? a.passages.length : 1), 0), 0);

    useEffect(() => {
        const item = list.current?.querySelector('[aria-pressed="true"]');
        if (!item) return;
        const box = list.current;
        if (item.offsetTop < box.scrollTop || item.offsetTop + item.offsetHeight > box.scrollTop + box.clientHeight) {
            box.scrollTop = Math.max(0, item.offsetTop - box.clientHeight / 3);
        }
    }, [card, kind, book, start, end, term, across]);

    useEffect(() => {
        if (!hit?.mamKey) return;
        const frame = requestAnimationFrame(() => {
            if (window.innerWidth <= 760) article.current?.scrollIntoView({ block: 'start', behavior: 'instant' });
            else heading.current?.scrollIntoView({ block: 'start', behavior: 'instant' });
        });
        return () => cancelAnimationFrame(frame);
    }, [hit]);

    function reset(change) {
        setTrail([]);
        setFilters({ ...filters, section: '', key: '', n: 0, ...change });
        if (list.current) list.current.scrollTop = 0;
    }
    function reveal() {
        requestAnimationFrame(() => {
            const node = article.current;
            if (!node) return;
            const top = node.getBoundingClientRect().top;
            if (top < 0 || top > window.innerHeight * .48) node.scrollIntoView({ block: 'start' });
            node.focus({ preventScroll: true });
        });
    }
    function follow(key) {
        setTrail([...trail, { ...filters, key: card.key, section: anchor.id, n: point.n }]);
        const related = map.cards.get(key);
        const same = related.anchors.find(a => a.id === anchor.id);
        setFilters({ ...empty, key, kind: category(key), pair: pairIndex(key) ?? 2, section: same?.id ?? '', n: same ? point.n : 0 });
        reveal();
    }
    function choosePoint(a, p) {
        setFilters({ ...filters, key: card.key, section: a.id, n: p.n });
    }
    return <section className="mam-panel" aria-label={t('ממצאים לפי נוסח MAM')}>
        <div className="mam-heading" ref={heading}>
            <h2>{t('ממצאים לפי נוסח MAM')}</h2>
            {selection && <button type="button" onClick={() => reset({ ...empty, book: selection.bookSlug,
                start: selection.startSectionOrdinal, end: selection.endSectionOrdinal })}>{t('בבחירה הנוכחית')}</button>}
        </div>
        <div className="mam-collections">
            {collections.map(([k, name]) => <button key={k} type="button" aria-pressed={kind === k}
                onClick={() => reset({ kind: k, term: '', across: false })}>{t(name)}</button>)}
        </div>
        {kind === 'RP' && <p className="mam-pair-rule">{t('ערך כל מילה בעשרות הוא מיקום המילה האחרת באותה פרשייה. בחרו מילה בזוג כדי לראות אותה בהקשר. המספור מתחיל באחת.')}</p>}
        <div className="mam-filters">
            {kind === 'RP' && <select aria-label={t('מיפוי להפניות הדדיות')} value={pair} dir="ltr"
                onChange={e => reset({ pair: Number(e.target.value) })}>
                {tables.map(([label],i) => <option key={label} value={i}>{label}</option>)}
            </select>}
            <input type="search" aria-label={t('סינון המקרים')} placeholder={t('מילה, ספר או מספר')}
                value={term} onChange={e => reset({ term: e.target.value })} />
            <select aria-label={t('בחירת ספר')} value={book} onChange={e => reset({ book: e.target.value, start: '', end: '' })}>
                <option value="">{t('כל הספרים')}</option>
                {books.map(b => <option key={b.slug} value={b.slug}>{t(b.name)}</option>)}
            </select>
            {selectedBook && <input className="mam-section-number" type="number" min={1} max={selectedBook.sections}
                aria-label={t('מספר פרשייה')} placeholder={t('פרשייה')} value={start}
                onChange={e => reset({ start: e.target.value, end: '' })} />}
            {end && start !== end ? <span>{t('עד {0}', end)}</span> : null}
            {kind === 'findings' && <button type="button" aria-pressed={across} onClick={() => reset({ across: !across })}>
                {t('השוואות בין פרשיות')}
            </button>}
            {(term || book || across) && <button type="button" onClick={() => reset({ ...empty, kind, pair })}>{t('נקה סינון')}</button>}
        </div>
        <div className="mam-layout">
            <div className="mam-browser">
                <div className="mam-summary" role="status">{kind === 'findings' ? t('{0} ממצאים', results.length) :
                    kind === 'RP' ? t('{0} זוגות', results.length) : kind === 'VYR' ? t('{0} מופעים', count) : t('{0} פרשיות', count)}</div>
                <div className="mam-list" ref={list} dir="rtl" lang="he">
                    {results.map(({ c, first }) => <button type="button" key={c.key} aria-pressed={c === card}
                        onClick={() => { setFilters({ ...filters, key: c.key, section: first.id, n: 0 }); setTrail([]); reveal(); }}>
                        <small>{first.book.name} {first.ordinal}{c.anchors.length > 1 ? '  ·  +' + (c.anchors.length - 1) : ''}</small>
                        <span>{c.title}</span>
                    </button>)}
                </div>
            </div>
            {!card ? <div className="mam-empty"><p>{t('לא נמצאו מקרים מתאימים.')}</p>
                <button type="button" onClick={() => reset(empty)}>{t('לכל הממצאים')}</button></div> :
                <article className="mam-study" tabIndex={-1} ref={article}>
                    <button type="button" className="mam-back-list" onClick={() => {
                        heading.current?.scrollIntoView({ block: 'start' });
                        list.current?.querySelector('[aria-pressed=true]')?.focus({ preventScroll: true });
                    }}>{t('לרשימת הממצאים')} ↑</button>
                    {trail.length > 0 && <button type="button" onClick={() => {
                        setFilters(trail.at(-1)); setTrail(trail.slice(0, -1)); reveal();
                    }}>{t('חזרה לממצא')}</button>}
                    <h3 dir="rtl" lang="he">{card.title}</h3>
                    <p dir="rtl" lang="he">{card.body}</p>
                    {card.anchors.length > 1 && <div className="mam-choices" aria-label={t('פרשיות')}>
                        {card.anchors.map(a => <button key={a.id} type="button" aria-pressed={a === anchor}
                            onClick={() => choosePoint(a, a.passages[0])}>{address(a)}</button>)}
                    </div>}
                    <Evidence key={card.key} {...{ anchor, point, card, kind, map, choosePoint, onOpen, language }} />
                    <small>{t('המיקומים כאן נספרים מאחת בכל פרשייה. ההשוואה אינה משנה את המיפוי במחשבון.')}</small>
                    {card.links.length > 0 && <div className="mam-related">
                        <h4>{t('מקרים קשורים ({0})', card.links.length)}</h4>
                        {card.links.map(key => <button key={key} type="button" dir="rtl" lang="he"
                            onClick={() => follow(key)}>{map.cards.get(key).title}</button>)}
                    </div>}
                </article>}
        </div>
    </section>;
}

export default function MamPanel(props) {
    useLanguage();
    const [data, setData] = useState(null);
    useEffect(() => {
        if (data) return;
        let cancelled = false;
        loadMamFindings().then(result => {
            if (!cancelled) setData(result);
        }).catch(() => { if (!cancelled) setData({ error: true }); });
        return () => { cancelled = true; };
    }, [data]);
    if (data?.error) return <div role="alert">{t('לא ניתן לטעון את הממצאים לגרסת המקרא הנוכחית.')}
        <button type="button" onClick={() => setData(null)}>{t('נסה שוב')}</button></div>;
    return data ? <Reader {...data} {...props} /> : <p role="status">{t('טוען ממצאים…')}</p>;
}
