import { useMemo, useState } from 'react';
import { coordinates, measures, measureSequence, relatedForms } from '../core/sequenceAnalysis.js';
import { t } from '../i18n/locale.js';
import VirtualizedList from './VirtualizedList.jsx';
import { LetterPath, LinkKey, MarkedWord, ModeHeading, Triplets } from './SequenceParts.jsx';

function describe(item, base) {
    return t`פרשיה ${item.unit.ordinal} · מילה ${item.i + base} · אותיות ${item.first + base}–${item.last + base}`;
}

function Pager({ sequence, item, select, base, axis, setAxis }) {
    const step = delta => {
        const next = sequence.words[item.i + delta];
        if (next) select(next);
    };
    const arrow = (delta, label, path) => <button type="button" aria-label={t(label)}
        disabled={!sequence.words[item.i + delta]} onClick={() => step(delta)}>
        <svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16">
            <path d={path} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
    </button>;
    return <div className="seq-toolbar seq-pick" dir="rtl">
        <div className="seq-pager" onKeyDown={e => {
            if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
                e.preventDefault();
                step(e.key === 'ArrowLeft' ? 1 : -1);
            }
        }}>
            {arrow(-1, 'המילה הקודמת', 'M5 2 L11 8 L5 14')}
            <strong lang="he" aria-live="polite">{item.form.word}</strong>
            {arrow(1, 'המילה הבאה', 'M11 2 L5 8 L11 14')}
        </div>
        <div className="seq-where">
            <div>{t`פרשיה ${item.unit.ordinal} · מילה ${item.i - item.unit.from + base} · ברצף ${item.i + base}`}</div>
            <div>{t('אותיות')} <bdi dir="ltr">{item.first + base}–{item.last + base}</bdi> · {t`${item.form.positions.length} מופעים`}</div>
        </div>
        <label>{t('מדידה')} <select value={axis} onChange={e => setAxis(e.target.value)}>
            {Object.entries(measures).map(([id, [name]]) => <option key={id} value={id}>{t(name)}</option>)}
        </select></label>
    </div>;
}

function ReadingValues({ row, colors, type }) {
    return <Triplets render={i => {
        const { same, cross } = row.slots[i];
        const a = type !== 'cross' && same.length > 0, b = type !== 'same' && cross.length > 0;
        const value = row.form.values[i];
        const matches = [...(a ? same : []), ...(b ? cross : [])].map(j => coordinates[j]);
        return <span key={i} dir="ltr" style={a || b ? { '--ink': colors.get(value) } : undefined}
            title={[coordinates[i], ...matches].join(' = ')}
            className={(a ? 'seq-same ' : '') + (b ? 'seq-cross ' : '') + (a || b ? 'seq-hit' : '')}>{value}</span>;
    }} />;
}

function Wires({ row, type, colors }) {
    const same = type === 'same';
    const x = i => 100 - (i + .5) * 100 / 9;
    const paths = [];
    // Let equal layers fan into one shared edge, instead of drawing a mesh.
    const edges = new Map();
    row.slots.forEach((slot, j) => {
        for (const i of slot[type]) {
            const v = row.form.values[j], key = [v, Math.floor(i / 3), Math.floor(j / 3)].join('/');
            if (!edges.has(key)) edges.set(key, { from: new Set(), to: new Set(), v });
            const edge = edges.get(key);
            edge.from.add(x(i));
            edge.to.add(x(j));
        }
    });
    for (const { from, to, v } of edges.values()) {
        const [top, bottom] = same ? [to, from] : [from, to];
        const mean = xs => [...xs].reduce((a, b) => a + b, 0) / xs.size;
        const part = (a, b, c, d) => paths.push(<path key={paths.length} fill="none" stroke={colors.get(v)}
            strokeWidth="2" strokeDasharray={same ? undefined : '5 3'} vectorEffect="non-scaling-stroke"
            d={`M${a} ${b} C${a} ${(b+d)/2} ${c} ${(b+d)/2} ${c} ${d}`} />);
        const y = top.size > 1 ? 13 : 0, z = bottom.size > 1 ? 27 : 40;
        if (y) for (const a of top) part(a, 0, mean(top), y);
        part(mean(top), y, mean(bottom), z);
        if (z < 40) for (const b of bottom) part(mean(bottom), z, b, 40);
    }
    return <div className="seq-wires"><small>{t(same ? 'באותו מיפוי' : 'בין מיפויים')}</small>
        <svg aria-hidden="true" viewBox="0 0 100 40" preserveAspectRatio="none">{paths}</svg>
    </div>;
}

function Partner({ row, type, colors, sequence, base, pin, onPin, select }) {
    if (!row) return null;
    const { word, positions } = row.form;
    const n = Math.max(0, positions.indexOf(pin));
    const item = sequence.words[positions[n]];
    const wires = <Wires {...{ row, type, colors }} />;
    return <>
        {type === 'cross' && wires}
        <div className={'seq-nine seq-partner seq-' + type + '-row'}>
            <div className="seq-name">
                <button type="button" title={describe(item, base)} onClick={() => select(item)}>
                    <bdi lang="he">{word}</bdi> <small>{item.i + base}</small>
                </button>
                {positions.length > 1 && <button type="button" className="seq-occurrence" dir="ltr"
                    aria-label={t`המופע הבא של ${word}`} onClick={() => onPin(positions[(n + 1) % positions.length])}>
                    {n + 1}/{positions.length}
                </button>}
            </div>
            <ReadingValues {...{ row, colors, type }} />
        </div>
        {type === 'same' && wires}
    </>;
}

function best(rows, type, selected) {
    if (selected?.[type]) return selected;
    let best = null;
    for (const row of rows) if (row[type] > (best?.[type] || 0)) best = row;
    return best;
}

function groupsOfWords(sequence, capacity, byLetters) {
    const rows = [];
    let row, used = 0;
    for (const item of sequence.words) {
        const size = byLetters ? item.form.word.length + 2 : 1;
        if (!row || used + size > capacity || item.i === item.unit.from) {
            row = [];
            rows.push(row);
            used = 0;
        }
        row.push(item);
        used += size;
    }
    return rows;
}

function Passage({ sequence, item, base, goal, colors, select, width, miniature, reveal }) {
    const capacity = miniature ? Math.max(10, Math.floor((width - 65) / 15)) : Math.max(9, Math.floor((width - 75) / 12));
    const rows = useMemo(() => groupsOfWords(sequence, capacity, !miniature), [sequence, capacity, miniature]);
    const target = reveal ?? item.i;
    const height = miniature ? 23 : 44;
    const [over, setOver] = useState(null);
    return <div className={miniature ? 'seq-mini' : 'seq-reader'} dir="rtl">
        {miniature && <div className="seq-toolbar"><small>{t('פרשיות ומילים')}</small>
            <small>{(over || item).form.word} · {describe(over || item, base)}</small></div>}
        <VirtualizedList items={rows} getKey={row => row[0].i} itemHeight={height} className="seq-window"
            listHeight={Math.min(height * rows.length, miniature ? 230 : 308)}
            scrollToIndex={rows.findIndex(row => row[0].i <= target && row.at(-1).i >= target)}
            renderItem={row => <div className="seq-passage-row" style={{ height }}>
                <span title={t`פרשיה ${row[0].unit.ordinal}`}>{row[0].i === row[0].unit.from ? row[0].unit.ordinal : '·'}</span>
                {row.map(w => {
                    const chosen = w === item, end = w === goal?.item;
                    const matches = w.form === item.form ? [] : w.form.unique.filter(v => colors.has(v));
                    const shades = matches.map(v => colors.get(v));
                    const title = w.form.word + ' · ' + describe(w, base) + (matches.length ? ' · ' + matches.join(', ') : '');
                    const fill = shades.length > 1 ? 'linear-gradient(90deg,' + shades.map((c, i) =>
                        c + ' ' + (i * 100 / shades.length) + '% ' + ((i+1) * 100 / shades.length) + '%').join(',') + ')' : shades[0];
                    const attrs = {
                        className: [chosen ? 'seq-current' : item.form === w.form ? 'seq-repeat' : '', end ? 'seq-target' : ''].join(' '),
                        style: { '--stripe': fill }, title, 'aria-label': title,
                    };
                    if (miniature) return <input key={w.i} type="radio" name="seq-word" {...attrs}
                        onMouseEnter={() => setOver(w)} onMouseLeave={() => setOver(null)}
                        checked={chosen} onChange={() => select(w)} />;
                    return <button key={w.i} type="button" {...attrs} aria-pressed={chosen} onClick={() => select(w)}>
                        <MarkedWord word={w.form.word} letter={end ? goal.letter : -1} />
                    </button>;
                })}
            </div>} />
    </div>;
}

export default function SequenceDetail({ sequence, position, setPosition, base, view, slot, setSlot, axis, setAxis, width }) {
    const item = sequence.words[position], { form } = item;
    const rows = useMemo(() => relatedForms(sequence, form), [sequence, form]);
    const [pins, setPins] = useState({});
    const [reveal, setReveal] = useState(null);
    const colors = useMemo(() => new Map(form.unique.filter(v => sequence.index.get(v).forms.length > 1)
        .sort((a,b) => a-b).map((v, i) => [v, 'var(--seq-' + i + ')'])), [form, sequence]);
    const goals = form.values.map(value => measureSequence(sequence, item, value, axis, base));
    const goal = goals[slot], value = form.values[slot], reading = view === 'read';
    const select = w => {
        setPins({});
        setReveal(null);
        setPosition(w.i);
    };
    const pin = i => {
        const row = rows.find(r => r.form === sequence.words[i].form);
        setPins(prev => ({ same: row.same ? i : prev.same, cross: row.cross ? i : prev.cross }));
        setReveal(i);
    };
    const partner = type => {
        const selected = rows.find(r => r.form === sequence.words[pins[type]]?.form);
        return <Partner type={type} row={best(rows, type, selected)} pin={pins[type]} onPin={pin}
            {...{ colors, sequence, base, select }} />;
    };
    const height = width < 600 ? 71 : 44;
    const selectedRows = Object.values(pins).map(i => sequence.words[i]?.form);
    return <div className="seq-detail" dir="rtl">
        <Pager {...{ sequence, item, select, base, axis, setAxis }} />
        <ModeHeading />
        {!reading && partner('same')}
        <div className="seq-nine seq-source">
            <strong className="seq-name" lang="he">{form.word}</strong>
            <Triplets render={i => <button key={i} type="button" data-coordinate={coordinates[i]} dir="ltr"
                title={coordinates[i]} aria-pressed={slot === i} onClick={() => setSlot(i)}
                className={colors.has(form.values[i]) ? 'seq-hit' : ''}
                style={{ '--ink': colors.get(form.values[i]) }}>{form.values[i]}</button>} />
        </div>
        {!reading && partner('cross')}
        {reading && <div className="seq-nine seq-goals">
            <small className="seq-name">{t('יעדי המדידה')}</small>
            <Triplets render={i => <small key={i} className={slot === i ? 'seq-end' : ''} lang="he">{goals[i]?.item.form.word || '—'}</small>} />
        </div>}
        <div className="seq-example" aria-live="polite">
            {goal && axis === 'letters' ? <LetterPath from={item} to={goal.item} distance={value} base={base} select={select} /> : <>
                <bdi dir="ltr">{coordinates[slot]} = {value}</bdi>
                <span>{t(measures[axis][0])}</span>
                {goal ? <button type="button" onClick={() => select(goal.item)}>
                    <MarkedWord word={goal.item.form.word} letter={goal.letter} /> · {goal.position}
                </button> : <span>{t('מחוץ לתחום הבחירה')}</span>}
            </>}
        </div>
        {reading && <Passage {...{ sequence, item, base, goal, colors, select, width, reveal }} />}
        <div className="seq-toolbar"><b>{t`${rows.length} כתיבים`} · {t`${rows.reduce((s,row) => s + row.form.positions.length, 0)} מופעים`}</b>
            <LinkKey /></div>
        {rows.length ? <VirtualizedList items={rows} itemHeight={height} listHeight={Math.min(rows.length * height, reading ? 165 : 264)}
            key={form.word} className="seq-window" getKey={row => row.form.word} renderItem={row =>
                <button type="button" className="seq-nine seq-related" style={{ height }}
                    aria-pressed={selectedRows.includes(row.form)} onClick={() => {
                        const positions = row.form.positions;
                        pin(positions[(positions.indexOf(reveal) + 1) % positions.length]);
                    }}>
                    <span className="seq-name"><bdi lang="he">{row.form.word}</bdi>
                        {row.form.positions.length > 1 && <small dir="ltr">×{row.form.positions.length}</small>}</span>
                    <ReadingValues row={row} colors={colors} />
                </button>} /> : <p>{t('ללא התאמות')}</p>}
        <Passage miniature {...{ sequence, item, base, goal, colors, select, width, reveal }} />
    </div>;
}
