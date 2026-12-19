import { useEffect, useMemo, useState } from 'react';
import { buildSequence, coordinates, exportSequence, scanSequence, sharedSlots } from '../core/sequenceAnalysis.js';
import { tanakhSelectionLabel } from '../core/tanakhSelection.js';
import { t } from '../i18n/locale.js';
import useLanguage from '../i18n/LanguageContext.jsx';
import { downloadJson } from '../utils/downloadJson.js';
import VirtualizedList from './VirtualizedList.jsx';
import { Choices, LetterPath, LinkKey, ModeHeading, Triplets, usePanelWidth } from './SequenceParts.jsx';
import SequenceDetail from './SequenceDetail.jsx';
import './sequenceExplorer.css';

function Record({ item, sequence, scan, shared, filter, onFilter, open, example, strict }) {
    const { form, i, unit } = item;
    const position = i + scan.base, first = item.first + scan.base, last = item.last + scan.base;
    const hits = shared ? sharedSlots(sequence.index, form) : [];
    const links = (scan.bySource.get(i) || []).filter(l => !strict || l.lightPattern);
    const isSource = item === example?.from;
    const rowClass = isSource ? ' seq-from' : item === example?.to ? ' seq-to' : '';
    const title = t`פרשיה ${unit.ordinal} · מילה ${position} · אותיות ${first}–${last}`;
    return <div className={'seq-nine seq-overview seq-record' + rowClass} data-position={position} dir="rtl">
        <button type="button" className="seq-name" title={title} aria-label={form.word + ' · ' + title}
            onClick={() => open(item, isSource ? example.distance : links[0]?.distance)}>
            <small>{position}</small><bdi lang="he">{form.word}</bdi>
            <small dir="ltr" className="seq-letters">{first}–{last}</small>
        </button>
        <Triplets render={k => {
            const v = form.values[k];
            const kinds = [];
            if (filter !== null) {
                if (filter === v) kinds.push('seq-chosen');
            } else if (shared) {
                if (hits[k].same) kinds.push('seq-same');
                if (hits[k].cross) kinds.push('seq-cross');
            } else if (!strict || links.length) {
                if (v === position) kinds.push('seq-pos');
                if (v === first) kinds.push('seq-start');
                if (links.some(link => link.distance === v)) kinds.push('seq-distance');
                if (links.some(link => link.to.last + scan.base === v)) kinds.push('seq-end');
            }
            return <button type="button" key={k} data-coordinate={coordinates[k]} aria-pressed={filter === v}
                aria-label={form.word + ' · ' + coordinates[k] + ' · ' + v} dir="ltr"
                className={kinds.join(' ')} onClick={() => onFilter(filter === v ? null : v)}>{v}</button>;
        }} />
    </div>;
}

function Overview({ sequence, scan, open, width }) {
    const [shared, setShared] = useState(false);
    const [filter, setFilter] = useState(null);
    const [cursor, setCursor] = useState(0);
    const [strict, setStrict] = useState(false);
    const events = strict ? scan.parallels : scan.links;
    const example = shared || filter !== null || !events.length ? null : events[cursor % events.length];
    const group = sequence.index.get(filter);
    const split = width >= 735 && sequence.words.length > 16;
    const rows = useMemo(() => split ? sequence.words.slice(0, Math.ceil(sequence.words.length / 2)) : sequence.words,
        [sequence, split]);
    const height = width < 735 ? 38 : 28;
    const rank = useMemo(() => shared ? [...sequence.index.entries()].filter(([, g]) => g.forms.length > 1)
        .sort(([a, x], [b, y]) => y.forms.length - x.forms.length || a - b).slice(0, 5) : [], [shared, sequence]);
    const renderRecord = item => <Record item={item} sequence={sequence} open={open} scan={scan} shared={shared}
        filter={filter} onFilter={setFilter} example={example} strict={strict} />;
    const targetIndex = group?.forms[0].positions[0] ?? example?.from.i;
    return <>
        <div className="seq-toolbar">
            <Choices label="סוג הקשרים" value={shared} onChange={value => { setShared(value); setFilter(null); }}
                choices={[[false, 'ערכים ומיקומים'], [true, 'ערכים משותפים']]} />
            {shared ? <LinkKey /> : <div className="seq-key">
                <span className="seq-pos">{t('מיקום מילה')} · {strict ? events.length : scan.wordHits.length}</span>
                <span className="seq-start">{t('אות פתיחה')} · {strict ? events.length : scan.startHits.length}</span>
                <span className="seq-end">{t('סיום במרחק תואם')} · {events.length}</span>
            </div>}
        </div>
        <div aria-live="polite" className="seq-example">
            {group ? <>
                <b>{filter} · {t`${group.forms.length} כתיבים`} · {t`${group.count} מופעים`}</b>
                <span className="seq-forms" dir="rtl" lang="he">{group.forms.map(form => form.word).join(' · ')}</span>
                <button type="button" onClick={() => setFilter(null)}>{t('כל הערכים')}</button>
            </> : shared ? <>
                <b>{t('לפי מספר כתיבים שונים')}</b>
                {rank.map(([value, g]) => <button type="button" key={value} onClick={() => setFilter(value)}>
                    {value} <small>({g.forms.length})</small>
                </button>)}
                {!rank.length && t('ללא התאמות')}
            </> : example ? <>
                <LetterPath {...example} base={scan.base} select={open} />
                <div className="seq-next">
                    {example.lightPattern && <strong>{t('דפוס אור')}</strong>}
                    {events.length > 1 && <button type="button" onClick={() => setCursor((cursor + 1) % events.length)}>
                        {t('קשר נוסף')} <bdi dir="ltr">{cursor % events.length + 1}/{events.length}</bdi>
                    </button>}
                </div>
            </> : <span>{t('אין התאמה בין מרחק באותיות למיקום סיום של מילה מאוחרת יותר.')}</span>}
        </div>
        {!shared && <div className="seq-info">
            <label><input type="checkbox" checked={strict} disabled={!scan.parallels.length}
                onChange={e => { setStrict(e.target.checked); setCursor(0); setFilter(null); }} />
                {t('דפוס אור בלבד')} ({scan.parallels.length})</label>
            <details><summary>{t('איך מזוהים הקשרים?')}</summary>
                <p>{t('מתחילים באות הראשונה של כל מילה ומתקדמים לפי כל ערך שלה. קו מסמן מרחק שמגיע לסוף מילה מאוחרת, ומעוין מסמן את מיקום הסיום אם גם הוא ערך של מילת המוצא.')}</p>
                <p>{t('בדפוס אור המרחק שווה גם למיקום המילה, מיקום אות הפתיחה הוא ערך שלה, וכתיב היעד הוא ה ואחריה הכתיב המקורי. ערכים זהים נספרים פעם אחת.')}</p>
            </details>
        </div>}
        <div className={'seq-sheet' + (split ? ' seq-split' : '')} dir="rtl">
            <div className="seq-panes"><ModeHeading overview />{split && <ModeHeading overview />}</div>
            <VirtualizedList key={String(split)} items={rows} getKey={w => w.i} itemHeight={height}
                listHeight={Math.min(height * rows.length, 728)} className="seq-window"
                scrollToIndex={targetIndex == null ? undefined : targetIndex % rows.length}
                renderItem={(item, i) => <div className="seq-panes" style={{ height }}>
                    {renderRecord(item)}
                    {split && sequence.words[rows.length + i] && renderRecord(sequence.words[rows.length + i])}
                </div>} />
        </div>
    </>;
}

function Workspace({ sequence, selection, book, manifest, base, onBase }) {
    const [panel, width] = usePanelWidth();
    const [view, setView] = useState('all');
    const scan = useMemo(() => scanSequence(sequence, base), [sequence, base]);
    const [position, setPosition] = useState(() => scan.links[0]?.from.i ?? 0);
    const [slot, setSlot] = useState(() => scan.links.length ?
        scan.links[0].from.form.values.indexOf(scan.links[0].distance) : 3);
    const [axis, setAxis] = useState('letters');
    const open = (item, distance) => {
        setPosition(item.i);
        const index = item.form.values.indexOf(distance ?? item.i + base);
        setSlot(index < 0 ? 3 : index);
        setAxis('letters');
        setView('map');
    };
    const download = () => {
        const source = { corpusId: manifest.corpusId, contentHash: manifest.contentHash, book: book.slug,
            start: selection.startOrdinal, end: selection.endOrdinal, license: 'CC-BY-SA-4.0', edition: 'MAM · Wikisource' };
        downloadJson(exportSequence(sequence, scan, source),
            `aleph-efes-sequence-${book.slug}-${source.start}-${source.end}-base${base}`);
    };
    return <section className="seq-panel" ref={panel} aria-label={t('קשרים ברצף')}>
        <header className="seq-toolbar">
            <div><h3>{t(book.name)} · MAM · {tanakhSelectionLabel(selection)}</h3>
                <small>{t`${sequence.words.length} מילים · ${sequence.length} אותיות`} · {t`${sequence.forms.size} כתיבים`}</small>
            </div>
            <Choices label="תצוגת הרצף" value={view} onChange={setView}
                choices={[[ 'all', 'כל המילים'], ['map', 'מפת קשרים'], ['read', 'קריאה ברצף']]} />
            <div className="seq-base"><span>{t('מספור מ־')}</span>
                <Choices label="מספור מילים ואותיות ברצף" choices={[[0, '0'], [1, '1']]} value={base} onChange={onBase} />
            </div>
        </header>
        {view === 'all' ? <Overview key={base} sequence={sequence} scan={scan} width={width} open={open} />
            : <SequenceDetail {...{ sequence, base, position, setPosition, slot, setSlot, axis, setAxis, view, width }} />}
        <footer className="seq-toolbar">
            <small>{t('כתיב החישוב · מספור מתחילת הבחירה')} · MAM · CC BY-SA 4.0</small>
            <button type="button" onClick={download}>{t('ייצוא הרצף והקשרים · JSON')}</button>
        </footer>
    </section>;
}

export default function SequenceExplorer(props) {
    useLanguage();
    const { selection } = props;
    const [loaded, setLoaded] = useState(null);
    useEffect(() => {
        const controller = new AbortController();
        buildSequence(selection.sections, controller.signal).then(sequence => {
            if (!controller.signal.aborted) setLoaded({ selection, sequence });
        });
        return () => controller.abort();
    }, [selection]);
    if (loaded?.selection !== selection) return <p role="status">{t('טוען קטעים…')}</p>;
    if (!loaded.sequence.words.length) return <p>{t('ללא התאמות')}</p>;
    return <Workspace {...props} sequence={loaded.sequence} />;
}
