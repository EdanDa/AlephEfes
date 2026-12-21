import { useEffect, useMemo, useRef, useState } from 'react';
import { loadVerifiedCorpusFile } from '../core/corpusData.js';
import { matchesMamSection, parseMamFindings, selectionFindings } from '../core/mamMap.js';
import useMamFile from '../hooks/useMamFile.js';
import useLanguage, { BilingualLabel } from '../i18n/LanguageContext.jsx';
import { t } from '../i18n/locale.js';
import './mamPanel.css';

function useBundledFindings(manifest, enabled) {
    const [result, setResult] = useState(null);
    const current = result?.manifest === manifest ? result : null;
    useEffect(() => {
        if (!enabled || current) return;
        let cancelled = false;
        import('../data/mamFindings.json').then(({ default: data }) => {
            if (!cancelled) setResult({ manifest, map: parseMamFindings(data, manifest) });
        }).catch(() => {
            if (!cancelled) setResult({ manifest, error: true });
        });
        return () => { cancelled = true; };
    }, [manifest, enabled, current]);
    return { map: current?.map, error: current?.error, retry: () => setResult(null) };
}

function PassageRows({ card, onOpen, selection, map }) {
    const pending = useRef(null);
    const [error, setError] = useState('');
    useEffect(() => () => { pending.current = null; }, [map]);

    async function open({ book, ordinal, id }, n) {
        const target = { published: map.published, bookSlug: book.slug, ordinal, endOrdinal: ordinal, mamKey: card.key,
            sectionId: id, position: n, endPosition: n };
        pending.current = target;
        setError('');
        // The selected chapters are already checked. Verify a distant anchor
        // against its own book before asking the reader to highlight it.
        if (!selection.has(id)) {
            try {
                const data = await loadVerifiedCorpusFile(book.file);
                if (pending.current !== target) return;
                const section = data.sections[ordinal - 1];
                if (section?.id !== id || !matchesMamSection(map, section)) {
                    setError(t('מיקום המילה אינו תואם לכתיב בפרשייה.'));
                    return;
                }
            } catch {
                if (pending.current === target) setError(t('טעינת הפרשייה נכשלה. אפשר לנסות שוב.'));
                return;
            }
        }
        onOpen(target);
    }

    return <div className="mam-passages">
        {[...card.anchors].sort((a, b) => Number(selection.has(b.id)) - Number(selection.has(a.id))).map(anchor => {
            const { id, book, ordinal, passages } = anchor;
            const here = selection.has(id);
            return <div key={id} className={here ? 'mam-here' : ''}>
                <div className="mam-heading">
                    <button type="button" onClick={() => open(anchor, passages[0].n)}>
                        <bdi>{t(book.name)} {ordinal}</bdi>
                    </button>
                    {here && <small>{t('בבחירה הנוכחית')}</small>}
                </div>
                {passages.map(({ n, word, before, after, back, first }) => <button type="button"
                    className="mam-quote" key={n} onClick={() => open(anchor, n)}
                    aria-label={t`הצג את ${word} במילה ${n} · ${t(book.name)} ${ordinal}`}>
                    <small><bdi>{t`מילה ${n}`}</bdi>
                        {back && <span className="mam-address"><bdi>{t`${back} מהסוף`}</bdi>
                            <bdi>{t`אות ${first}`}</bdi></span>}
                    </small>
                    <span>{before} <mark>{word}</mark> {after}</span>
                </button>)}
            </div>;
        })}
        {error && <p role="alert">{error}</p>}
    </div>;
}

function Findings({ map, selection, selected, initialKey, onOpen }) {
    const [scope, setScope] = useState('here');
    const [query, setQuery] = useState('');
    const [choice, setChoice] = useState(initialKey);
    const list = useRef(null);
    const localIds = useMemo(() => new Set(selection.sections.map(s => s.id)), [selection]);
    const all = useMemo(() => [...map.cards.keys()], [map]);
    const parallels = useMemo(() => all.filter(key => map.cards.get(key).anchors.length > 1), [map, all]);
    const spellings = useMemo(() => map.published ? all.filter(k => /^VYR[0-9]+$/.test(k)) : [], [map, all]);
    const source = scope === 'index' ? spellings : scope === 'here' ? selected : scope === 'parallel' ? parallels : all;
    const words = query.trim().split(/\s+/).filter(Boolean);
    const keys = words.length ? source.filter(k => words.every(w => map.cards.get(k).search.includes(w))) : source;
    const card = map.cards.get(keys.includes(choice) ? choice : keys[0]);
    const location = card?.anchors.find(a => localIds.has(a.id)) ?? card?.anchors[0];

    function changeScope(next) {
        setQuery('');
        setScope(next);
    }
    function follow(key) {
        if (!source.includes(key)) changeScope('all');
        else setQuery('');
        setChoice(key);
    }
    useEffect(() => {
        const button = list.current?.querySelector('[aria-pressed="true"]');
        if (button) list.current.scrollTop = button.offsetTop - list.current.clientHeight / 3;
    }, [card, scope, query]);

    return <>
        <div className="mam-actions mam-filters">
            <button type="button" aria-pressed={scope === 'here'} onClick={() => changeScope('here')}>{t`בבחירה (${selected.length})`}</button>
            <button type="button" aria-pressed={scope === 'parallel'} onClick={() => changeScope('parallel')}>{t`בכמה פרשיות (${parallels.length})`}</button>
            <button type="button" aria-pressed={scope === 'all'} onClick={() => changeScope('all')}>{t`כל המקרים (${all.length})`}</button>
            {!!spellings.length && <button type="button" aria-pressed={scope === 'index'}
                onClick={() => changeScope('index')}>{t('מופעי וירא לפי ספר')}</button>}
            <input type="search" dir="auto" value={query} onChange={event => setQuery(event.target.value)}
                aria-label={t('סינון המקרים')} placeholder={t('מילה, ספר או מספר')} />
            {words.length > 0 && <small role="status">{t`מציג ${keys.length} מתוך ${source.length}`}</small>}
        </div>
        {!card ? <p>{words.length ? t('לא נמצאו מקרים מתאימים.') : t('אין ממצאים המשויכים ישירות לבחירה הזאת.')}</p> :
            <div className="mam-findings">
                <div className="mam-list" ref={list} dir="rtl" lang="he">
                    {keys.map(k => {
                        const item = map.cards.get(k);
                        const a = scope === 'here' ? item.anchors.find(anchor => localIds.has(anchor.id)) : item.anchors[0];
                        return <button key={k} type="button" aria-pressed={k === card.key}
                            onClick={() => setChoice(k)}>
                            <small><bdi>{t(a.book.name)} {a.ordinal} · {t`מילה ${a.passages[0].n}`}</bdi></small>
                            {item.title}
                        </button>;
                    })}
                </div>
                <article dir="rtl" lang="he" key={card.key}>
                    <h3>{card.title}</h3>
                    <p>{card.body}</p>
                    {map.published && <a className="mam-permalink" target="_blank" rel="noopener noreferrer"
                        href={'?mam=' + card.key + '.' + location.id + '.' + location.passages[0].n}>
                        {t('קישור לממצא')} ↗
                    </a>}
                    <small>{t('מיקומי המילים בפרשייה נספרים מאחת. שלשות הערכים בסדר יחידות, עשרות ומאות.')}</small>
                    <PassageRows card={card} selection={localIds} onOpen={onOpen} map={map} />
                    {!!card.links.length && <details>
                        <summary>{t`מקרים קשורים (${card.links.length})`}</summary>
                        {card.links.map(k => <div className="mam-link" key={k}>
                            <button type="button" onClick={() => follow(k)}>{map.cards.get(k).title}</button>
                            <small>{map.cards.get(k).anchors.map(a => t(a.book.name) + ' ' + a.ordinal).join(' · ')}</small>
                        </div>)}
                    </details>}
                </article>
            </div>}
    </>;
}

export default function MamPanel({ manifest, selection, initialKey, published, onOpen }) {
    const language = useLanguage();
    const file = useMamFile(manifest);
    const input = useRef(null);
    const [showFile, setShowFile] = useState(false);
    const [open, setOpen] = useState(Boolean(initialKey));
    const { handle, needsAccess } = file;
    const privateMap = published && !showFile ? null : file.map;
    const builtin = useBundledFindings(manifest, open && !privateMap);
    const map = privateMap || builtin.map;
    const selected = useMemo(() => map && selectionFindings(map, selection), [map, selection]);
    const book = map?.byId.get(selection.sections[0].id)?.book;
    const range = selection.startOrdinal === selection.endOrdinal ? selection.startOrdinal :
        selection.startOrdinal + '–' + selection.endOrdinal;
    return <div className="mam-panel">
        <button type="button" className="mam-toggle" aria-controls="mam-local" aria-expanded={open}
            onClick={() => setOpen(!open)}>
            <span className="mam-toggle-label">
                <BilingualLabel message="ממצאים בטקסט · MAM" />
                {selected && <small><BilingualLabel message="בבחירה ({0})" values={[selected.length]} /></small>}
            </span>
            <span aria-hidden="true">{open ? '−' : '+'}</span>
        </button>
        <div id="mam-local" hidden={!open}>
            {map && <div className="mam-edition">
                <strong>{book && <bdi>{t(book.name)} <bdi dir="ltr">{range}</bdi></bdi>}</strong>
                <small>{privateMap ? t('מפה מקומית') : t('ממצאים לפי נוסח MAM')}</small>
            </div>}
            {open && !map && (builtin.error ? <div className="mam-actions" role="alert">
                {t('לא ניתן לטעון את הממצאים לגרסת המקרא הנוכחית.')}
                <button type="button" onClick={builtin.retry}>{t('נסה שוב')}</button>
            </div> : <p role="status">{t('טוען ממצאים…')}</p>)}
            {map && !selected && <p role="alert">{t('כתיב הפרשיות במפה שונה מהכתיב שנבחר. הממצאים הוסתרו.')}</p>}
            {open && selected && <Findings key={Boolean(privateMap) + ':' + selection.sections[0].id + ':' + selection.endOrdinal}
                map={map} selection={selection} selected={selected} initialKey={initialKey} onOpen={onOpen} />}
            <div className="mam-source">
            <input type="file" accept=".html,text/html" hidden ref={input} onChange={event => {
                const picked = event.target.files[0];
                if (picked) file.importFile(picked);
                event.target.value = '';
            }} />
            {privateMap && !needsAccess && <button type="button" className="mam-file-toggle"
                aria-expanded={showFile} onClick={() => setShowFile(!showFile)}>{t('קובץ המפה')}</button>}
            <div className="mam-actions" hidden={!!privateMap && !needsAccess && !showFile}>
                <button type="button" onClick={() => file.connect(input.current)}>
                    {privateMap || handle ? t('בחר קובץ אחר') : t('חבר את MAM.html')}
                </button>
                {handle && <button type="button" onClick={file.refresh}>
                    {needsAccess ? t('אשר קריאה מחדש') : t('בדוק עדכונים')}
                </button>}
                {(handle || privateMap || file.error === 'forget') && <button type="button" onClick={file.disconnect}>{t('נתק מפה')}</button>}
                {privateMap ? <small>{t`עודכן בקובץ ${new Date(file.lastModified).toLocaleString(language)}`}</small> :
                    <small>{t('אפשר להציג מפה מקומית במקום הממצאים המובנים. הקובץ נשאר במכשיר.')}</small>}
            </div>
            {needsAccess && <p role="status">{t('הדפדפן מבקש אישור כדי לקרוא שוב את המפה.')}</p>}
            {privateMap && showFile && !needsAccess && <small>{handle ? t('המפה מתעדכנת אוטומטית כשהתנ״ך פתוח.') :
                t('כדי לעדכן את המפה בדפדפן זה יש לבחור שוב בקובץ.')}</small>}
            {file.sessionOnly && <p>{t('הקישור זמין בלשונית זו בלבד.')}</p>}
            {file.error && <p role="alert">{file.error === 'forget' ? t('לא ניתן למחוק את הקישור השמור. נסו לנתק שוב.') :
                file.error === 'edition' ? t('בקובץ הזה אין מהדורת ממצאים ערוכה. בחרו את קובץ MAM.html העדכני.') :
                privateMap ? t('העדכון נכשל. מוצגת הגרסה התקינה האחרונה.') : t('לא ניתן לקרוא את מפת המחקר. בדקו שבחרתם בקובץ MAM.html תקין.')}</p>}
            </div>
        </div>
    </div>;
}
