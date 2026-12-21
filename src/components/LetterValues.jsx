import { adjacentModes, modeLabel, modeStarts } from '../core/analysisModes.js';
import { Fragment, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { BASE_LETTER_VALUES, HEB_FINALS, LAYER_COLORS, buildLetterTable, scaleValues } from '../core/analysisCore.js';
import useLanguage, { BilingualLabel } from '../i18n/LanguageContext.jsx';
import { t } from '../i18n/locale.js';
import diagramStyles from './letterDiagram.css?inline';

const letters = Object.keys(BASE_LETTER_VALUES);
const finalForms = Object.fromEntries(Object.entries(HEB_FINALS).map(([final, letter]) => [letter, final]));
const layers = [['u', 'יחידות'], ['t', 'עשרות'], ['h', 'מאות']];
const sides = ['opening', 'middle', 'closing'];
const positions = ['מימין', 'במרכז', 'משמאל'];
const frameShell = '<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><script src="./reading-preferences.js" defer></script></head><body></body></html>';

function letterLabel(letter) {
    return finalForms[letter] ? letter + ' / ' + finalForms[letter] : letter;
}

function trackY(boundaries, n, index) {
    const values = layers.map(([key]) => boundaries[n][key]);
    const first = values.indexOf(values[index]);
    return 98 + first * 42 + (index - first) * 4;
}

function Marker({ x, y, side }) {
    return side === 'middle'
        ? <rect className="endpoint" x={x - 3.5} y={y - 3.5} width="7" height="7" transform={`rotate(45 ${x} ${y})`} />
        : <circle className="endpoint" cx={x} cy={y} r="3.6" />;
}

function BoundaryStrip({ width, left, right, selected, select, mode, origins, boundaries }) {
    const end = boundaries.length - 1;
    const step = (width - left - right) / end;
    const x = n => width - right - n * step;
    const height = trackY(boundaries, end, 2) + 12;
    const cellInsets = { left: (left + step / 2) / 16 + 'rem', right: (right + step / 2) / 16 + 'rem' };
    return <div className="strip" style={{ width: width / 16 + 'rem' }}>
        <svg viewBox={`0 0 ${width} ${height}`} aria-hidden="true">
            <rect className="highlight" x={x(selected + 2) - 10} y="62" width={2 * step + 20} height={trackY(boundaries, selected + 2, 2) - 54} rx="7" />
            <path className="ruler" d={`M ${x(0)} 66 H ${x(end)}`} />
            {boundaries.map((_, n) => <line key={n} className={sides[n - selected] ? 'guide selected' : 'guide'}
                x1={x(n)} x2={x(n)} y1="66" y2={trackY(boundaries, n, 2) + 4} />)}
            {layers.map(([key], layer) => {
                let path = `M ${x(0)} ${trackY(boundaries, 0, layer)}`;
                for (let n = 1; n <= end; n++) {
                    const mid = x(n) + step / 2;
                    path += ` C ${mid} ${trackY(boundaries, n - 1, layer)} ${mid} ${trackY(boundaries, n, layer)} ${x(n)} ${trackY(boundaries, n, layer)}`;
                }
                return <path key={key} className={'track ink-' + key} d={path} />;
            })}
            {boundaries.map((_, n) => {
                const side = sides[n - selected];
                const active = origins[n - selected] === mode;
                return <g key={n} data-side={side} data-active={active || undefined}>
                    <text className="boundary-id" x={x(n)} y="16">v<tspan dy="2" fontSize=".8em">{boundaries[n].u}</tspan></text>
                    {side && <Marker x={x(n)} y={66} side={side} />}
                    {layers.map(([key], layer) => {
                        const value = boundaries[n][key];
                        const same = layers.filter(([other]) => boundaries[n][other] === value);
                        const first = same[0][0] === key;
                        return <g key={key}>
                            <circle className={'vertex ink-' + key} cx={x(n)} cy={trackY(boundaries, n, layer)} r="2" />
                            {first && <>
                                <text x={x(n)} y={trackY(boundaries, n, layer) - 8}>{value}</text>
                                {side && <Marker x={x(n)} y={trackY(boundaries, n, layer) + (same.length - 1) * 2} side={side} />}
                                {n === end && <text className="track-id" x={x(n) - right} y={trackY(boundaries, n, layer) + 4}>{same.map(([k]) => k.toUpperCase()).join('/')}</text>}
                            </>}
                        </g>;
                    })}
                </g>;
            })}
        </svg>
        <div className="cells" dir="rtl" style={cellInsets}>
            {letters.map((letter, n) => <button key={letter} type="button" data-cell={n} aria-pressed={selected === n} tabIndex={selected === n ? 0 : -1}
                aria-label={letterLabel(letter)} onPointerMove={event => {
                    if (event.pointerType === 'mouse' && selected !== n) select(n);
                }} onClick={() => select(n)}>{letter}</button>)}
        </div>
    </div>;
}

function Diagram({ frame, dark, scale, language, mode }) {
    const origins = adjacentModes(mode);
    const boundaries = Array.from({ length: letters.length + 2 }, (_, i) => scaleValues(modeStarts[origins[0]] + i));
    const host = useRef(null);
    const scroller = useRef(null);
    const [selected, select] = useState(0);
    const [width, setWidth] = useState(0);
    const minCell = Math.max((boundaries.at(-1).h >= 1000 ? 42 : 30) * scale, matchMedia('(pointer: coarse)').matches ? 44 : 30);
    // The last boundary can share one label across all three tracks (U/T/H).
    const right = Math.ceil(18 * scale);
    const left = right + Math.ceil((boundaries.at(-1).h === boundaries.at(-1).t ? 36 : 18) * scale);
    const plotWidth = Math.max(width, left + right + (boundaries.length - 1) * minCell);
    useLayoutEffect(() => {
        const doc = frame.contentDocument;
        doc.documentElement.lang = language;
        doc.documentElement.dir = language === 'he' ? 'rtl' : 'ltr';
        doc.documentElement.style.setProperty('--reading-font', scale + 'rem');
        const measure = () => {
            const box = host.current.getBoundingClientRect();
            setWidth(Math.floor(box.width * 16 / parseFloat(getComputedStyle(doc.documentElement).fontSize)));
            frame.style.height = Math.ceil(box.height) + 'px';
        };
        measure();
        const observer = new ResizeObserver(measure);
        observer.observe(host.current);
        return () => observer.disconnect();
    }, [frame, scale, language]);
    // Keep all three positions of the chosen letter visible without scrolling the host page.
    function revealCell(button) {
        const viewport = scroller.current;
        const bounds = button.getBoundingClientRect();
        const visible = viewport.getBoundingClientRect();
        const index = Number(button.dataset.cell);
        if (index === 0 || index === letters.length - 1) {
            viewport.scrollLeft = index === 0 ? viewport.scrollWidth : 0;
            return;
        }
        const margin = bounds.width / 2 + 15;
        if (bounds.left < visible.left + margin) viewport.scrollLeft += bounds.left - visible.left - margin;
        else if (bounds.right > visible.right - margin) viewport.scrollLeft += bounds.right - visible.right + margin;
    }
    useLayoutEffect(() => {
        revealCell(scroller.current.querySelector('[aria-pressed="true"]'));
    }, [width, plotWidth, scale]);
    const colors = Object.fromEntries(layers.map(([key]) => ['--' + key, LAYER_COLORS[key.toUpperCase()][dark ? 'strokeDark' : 'strokeLight']]));
    function onKeyDown(event) {
        const cell = event.target.closest('button[data-cell]');
        if (!cell) return;
        const n = Number(cell.dataset.cell);
        const positions = { ArrowLeft: Math.min(21, n + 1), ArrowRight: Math.max(0, n - 1), Home: 0, End: 21 };
        if (!Object.hasOwn(positions, event.key)) return;
        event.preventDefault();
        select(positions[event.key]);
        const next = host.current.querySelector(`[data-cell="${positions[event.key]}"]`);
        next.focus({ preventScroll: true });
        revealCell(next);
    }
    return <>
        <style>{diagramStyles}</style>
        <section ref={host} data-theme={dark ? 'dark' : 'light'} style={colors}>
            <h3><BilingualLabel message="22 אותיות, 24 מיקומים" /></h3>
            <div className="keys">
                <div className="layer-keys">{layers.map(([k, label]) => <span key={k}><i className={'line-key ink-' + k} /><bdi>{k.toUpperCase()}</bdi> <BilingualLabel message={label} /></span>)}</div>
                <div className="side-keys" dir="rtl">
                    {origins.map((origin, index) => <span key={origin} dir={language === 'he' ? 'rtl' : 'ltr'} data-active={origin === mode || undefined}>
                        <i className={sides[index] + '-dot'} /><bdo dir="ltr">{modeLabel(origin)}</bdo>
                        <BilingualLabel message={positions[index]} />
                    </span>)}
                </div>
            </div>
            <div className="chart-viewport" dir="ltr" ref={scroller} onKeyDown={onKeyDown} onClick={event => {
                const cell = event.target.closest('button[data-cell]');
                if (cell) revealCell(cell);
            }}>
                <BoundaryStrip {...{ width: plotWidth, left, right, selected, select, mode, origins, boundaries }} />
            </div>
            {width > 0 && width < plotWidth && <p className="scroll-hint"><BilingualLabel message="גללו לצדדים כדי לראות את כל האותיות." /></p>}
            <div className="reading" aria-live="polite" aria-atomic="true">
                <strong dir="rtl">{letterLabel(letters[selected])}</strong>
                {layers.map(([k, label]) => <span key={k} dir="ltr"><i className={'line-key ink-' + k} />
                    <abbr title={t(label)}>{k.toUpperCase()}</abbr> <bdi className="metric-range" dir="rtl">{origins.map((origin, index) =>
                        <Fragment key={origin}>{index > 0 && ' ← '}<bdi dir="ltr" data-active={mode === origin || undefined}>{boundaries[selected + index][k]}</bdi></Fragment>
                    )}</bdi></span>)}
            </div>
        </section>
    </>;
}

export default function LetterValues({ dark, scale, mode }) {
    const language = useLanguage();
    const origins = adjacentModes(mode).reverse();
    const mappings = new Map(origins.map(origin => [origin, buildLetterTable(origin)]));
    const [frame, setFrame] = useState(null);
    return <>
        <h2 id="letter-reference-title" className="app-value-table-title">{t('ערכי האותיות')}</h2>
        <iframe className="app-letter-diagram" title={t('מפת גבולות האותיות')} srcDoc={frameShell} onLoad={event => setFrame(event.currentTarget)} />
        {frame?.contentDocument?.body && createPortal(<Diagram {...{ frame, dark, scale, language, mode }} />, frame.contentDocument.body)}
        <div className="app-value-tables">
            {origins.map(origin => <details key={origin}>
                <summary>{t('טבלת ערכים')} <bdo dir="ltr">{modeLabel(origin)}</bdo></summary>
                <table aria-label={t('טבלת ערכים') + ' ' + modeLabel(origin)}>
                    <thead><tr><th scope="col">{t('אות')}</th>{layers.map(([key, label]) => <th key={key} scope="col" aria-label={t(label)}><span className="value-layer-name">{t(label)}</span><abbr title={t(label)}>{key.toUpperCase()}</abbr></th>)}</tr></thead>
                    <tbody>{letters.map(letter => <tr key={letter}>
                        <th scope="row" dir="rtl">{letterLabel(letter)}</th>{layers.map(([key]) => <td key={key} dir="ltr">{mappings.get(origin).get(letter)[key]}</td>)}
                    </tr>)}</tbody>
                </table>
            </details>)}
        </div>
    </>;
}
