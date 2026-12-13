import { analysisModes, MINUS_MODE, modeLabel } from '../core/analysisModes.js';
import { useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { BASE_LETTER_VALUES, HEB_FINALS, LAYER_COLORS, buildLetterTable } from '../core/analysisCore.js';
import useLanguage, { BilingualLabel } from '../i18n/LanguageContext.jsx';
import { t } from '../i18n/locale.js';
import diagramStyles from './letterDiagram.css?inline';

const letters = Object.keys(BASE_LETTER_VALUES);
const mappings = analysisModes.map(buildLetterTable);
const finalForms = Object.fromEntries(Object.entries(HEB_FINALS).map(([final, letter]) => [letter, final]));
const layers = [['u', 'יחידות'], ['t', 'עשרות'], ['h', 'מאות']];
// Each letter spans two adjacent origins. Keep the active mapping in the pair.
const pairs = [[0, 1], [2, 0]].map(([right, left]) => ({
    right: modeLabel(analysisModes[right]), left: modeLabel(analysisModes[left]),
    boundaries: [mappings[right].get(letters[0]), ...letters.map(letter => mappings[left].get(letter))],
}));
const frameShell = '<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><script src="./reading-preferences.js" defer></script></head><body></body></html>';

function letterLabel(letter) {
    return finalForms[letter] ? letter + ' / ' + finalForms[letter] : letter;
}

function trackY(boundaries, n, index) {
    const values = layers.map(([key]) => boundaries[n][key]);
    const first = values.indexOf(values[index]);
    return 98 + first * 42 + (index - first) * 4;
}

function BoundaryStrip({ width, selected, select, boundaries }) {
    const y = (n, index) => trackY(boundaries, n, index);
    const end = letters.length;
    const step = (width - 56) / end;
    const x = n => width - 18 - n * step;
    const height = y(end, 2) + 12;
    return <div className="strip" style={{ width: width / 16 + 'rem' }}>
        <svg viewBox={`0 0 ${width} ${height}`} aria-hidden="true">
            <rect className="highlight" x={x(selected + 1)} y="18" width={step} height={y(selected + 1, 2) - 12} rx="4" />
            <path className="ruler" d={`M ${x(0)} 66 H ${x(end)}`} />
            {boundaries.map((_, n) => <line key={n} className={n === selected || n === selected + 1 ? 'guide selected' : 'guide'}
                x1={x(n)} x2={x(n)} y1="20" y2={y(n, 2) + 4} />)}
            {layers.map(([key], layer) => {
                let path = `M ${x(0)} ${y(0, layer)}`;
                for (let n = 1; n <= end; n++) {
                    const mid = x(n) + step / 2;
                    path += ` C ${mid} ${y(n - 1, layer)} ${mid} ${y(n, layer)} ${x(n)} ${y(n, layer)}`;
                }
                return <path key={key} className={'track ink-' + key} d={path} />;
            })}
            {boundaries.map((_, n) => {
                const side = n === selected ? 'opening' : n === selected + 1 ? 'closing' : undefined;
                return <g key={n} data-side={side}>
                    <text className="boundary-id" x={x(n)} y="18">v<tspan dy="2" fontSize=".8em">{n}</tspan></text>
                    {side && <circle className="endpoint" cx={x(n)} cy="66" r="3.6" />}
                    {layers.map(([key], layer) => {
                        const value = boundaries[n][key];
                        const same = layers.filter(([other]) => boundaries[n][other] === value);
                        const first = same[0][0] === key;
                        return <g key={key}>
                            <circle className={'vertex ink-' + key} cx={x(n)} cy={y(n, layer)} r="2" />
                            {first && <>
                                <text x={x(n)} y={y(n, layer) - 8}>{value}</text>
                                {side && <circle className="endpoint" cx={x(n)} cy={y(n, layer) + (same.length - 1) * 2} r="3.5" />}
                                {n === end && <text className="track-id" x={x(n) - 22} y={y(n, layer) + 4}>{same.map(([k]) => k.toUpperCase()).join('/')}</text>}
                            </>}
                        </g>;
                    })}
                </g>;
            })}
        </svg>
        <div className="cells" dir="rtl">
            {letters.map((letter, n) => <button key={letter} type="button" data-cell={n} aria-pressed={selected === n} tabIndex={selected === n ? 0 : -1}
                aria-label={letterLabel(letter)} onPointerMove={event => {
                    if (event.pointerType === 'mouse' && selected !== n) select(n);
                }} onClick={() => select(n)}>{letter}</button>)}
        </div>
    </div>;
}

function Diagram({ frame, dark, scale, language, mode }) {
    const { right, left, boundaries } = pairs[mode === MINUS_MODE ? 1 : 0];
    const host = useRef(null);
    const scroller = useRef(null);
    const [selected, select] = useState(0);
    const [width, setWidth] = useState(0);
    const minCell = Math.max(30 * scale, matchMedia('(pointer: coarse)').matches ? 44 : 30);
    const plotWidth = Math.max(width, 56 + letters.length * minCell);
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
    // Keep both boundaries of the chosen cell visible without scrolling the host page.
    function revealCell(button) {
        const viewport = scroller.current;
        const bounds = button.getBoundingClientRect();
        const visible = viewport.getBoundingClientRect();
        const index = Number(button.dataset.cell);
        if (index === 0 || index === letters.length - 1) {
            viewport.scrollLeft = index === 0 ? viewport.scrollWidth : 0;
            return;
        }
        const margin = 18;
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
            <h3><BilingualLabel message="22 תאים, 23 גבולות" /></h3>
            <div className="keys">
                <div className="layer-keys">{layers.map(([k, label]) => <span key={k}><i className={'line-key ink-' + k} /><bdi>{k.toUpperCase()}</bdi> <BilingualLabel message={label} /></span>)}</div>
                <div className="side-keys">
                    <span><i className="open-dot" /><bdo dir="ltr">{right}</bdo> <BilingualLabel message="מימין" /></span>
                    <span><i className="closed-dot" /><bdo dir="ltr">{left}</bdo> <BilingualLabel message="משמאל" /></span>
                </div>
            </div>
            <div className="chart-viewport" dir="ltr" ref={scroller} onKeyDown={onKeyDown} onClick={event => {
                const cell = event.target.closest('button[data-cell]');
                if (cell) revealCell(cell);
            }}>
                <BoundaryStrip {...{ width: plotWidth, selected, select, boundaries }} />
            </div>
            {width > 0 && width < plotWidth && <p className="scroll-hint"><BilingualLabel message="גללו לצדדים כדי לראות את כל האותיות." /></p>}
            <div className="reading" aria-live="polite" aria-atomic="true">
                <strong dir="rtl">{letterLabel(letters[selected])}</strong>
                {layers.map(([k, label]) => <span key={k} dir="ltr"><i className={'line-key ink-' + k} />
                    <abbr title={t(label)}>{k.toUpperCase()}</abbr> <bdi className="metric-range" dir="rtl"><bdi dir="ltr">{boundaries[selected][k]}</bdi> ← <bdi dir="ltr">{boundaries[selected + 1][k]}</bdi></bdi></span>)}
            </div>
        </section>
    </>;
}

export default function LetterValues({ dark, scale, mode }) {
    const language = useLanguage();
    const [frame, setFrame] = useState(null);
    return <>
        <h2 id="letter-reference-title" className="app-value-table-title">{t('ערכי האותיות')}</h2>
        <iframe className="app-letter-diagram" title={t('מפת גבולות האותיות')} srcDoc={frameShell} onLoad={event => setFrame(event.currentTarget)} />
        {frame?.contentDocument?.body && createPortal(<Diagram {...{ frame, dark, scale, language, mode }} />, frame.contentDocument.body)}
        <div className="app-value-tables">
            {mappings.map((table, index) => <details key={index}>
                <summary>{t('טבלת ערכים')} <bdo dir="ltr">{modeLabel(analysisModes[index])}</bdo></summary>
                <table aria-label={t('טבלת ערכים') + ' ' + modeLabel(analysisModes[index])}>
                    <thead><tr><th scope="col">{t('אות')}</th>{layers.map(([key, label]) => <th key={key} scope="col" aria-label={t(label)}><span className="value-layer-name">{t(label)}</span><abbr title={t(label)}>{key.toUpperCase()}</abbr></th>)}</tr></thead>
                    <tbody>{letters.map(letter => <tr key={letter}>
                        <th scope="row" dir="rtl">{letterLabel(letter)}</th>{layers.map(([key]) => <td key={key} dir="ltr">{table.get(letter)[key]}</td>)}
                    </tr>)}</tbody>
                </table>
            </details>)}
        </div>
    </>;
}
