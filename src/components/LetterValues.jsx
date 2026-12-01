import { useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { BASE_LETTER_VALUES, HEB_FINALS, LAYER_COLORS, buildLetterTable } from '../core/analysisCore.js';
import useLanguage from '../i18n/LanguageContext.jsx';
import { t } from '../i18n/locale.js';
import diagramStyles from './letterDiagram.css?inline';

const letters = Object.keys(BASE_LETTER_VALUES);
const mappings = [buildLetterTable('aleph-zero'), buildLetterTable('aleph-one')];
const finalForms = Object.fromEntries(Object.entries(HEB_FINALS).map(([final, letter]) => [letter, final]));
const layers = [['u', 'יחידות'], ['t', 'עשרות'], ['h', 'מאות']];
const boundaries = [mappings[0].get(letters[0]), ...letters.map(letter => mappings[1].get(letter))];
const frameShell = '<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><script src="./reading-preferences.js" defer></script></head><body></body></html>';

function letterLabel(letter) {
    return finalForms[letter] ? letter + ' / ' + finalForms[letter] : letter;
}

function trackY(n, index) {
    const values = layers.map(([key]) => boundaries[n][key]);
    const first = values.indexOf(values[index]);
    return 98 + first * 42 + (index - first) * 4;
}

function BoundaryStrip({ width, selected, select }) {
    const end = letters.length;
    const step = (width - 56) / end;
    const x = n => 18 + n * step;
    const height = trackY(end, 2) + 12;
    return <div className="strip" style={{ width: width / 16 + 'rem' }}>
        <svg viewBox={`0 0 ${width} ${height}`} aria-hidden="true">
            <rect className="highlight" x={x(selected)} y="18" width={step} height={trackY(selected + 1, 2) - 12} rx="4" />
            <path className="ruler" d={`M ${x(0)} 66 H ${x(end)}`} />
            {boundaries.map((_, n) => <line key={n} className={n === selected || n === selected + 1 ? 'guide selected' : 'guide'}
                x1={x(n)} x2={x(n)} y1="20" y2={trackY(n, 2) + 4} />)}
            {layers.map(([key], layer) => {
                let path = `M ${x(0)} ${trackY(0, layer)}`;
                for (let n = 1; n <= end; n++) {
                    const mid = x(n) - step / 2;
                    path += ` C ${mid} ${trackY(n - 1, layer)} ${mid} ${trackY(n, layer)} ${x(n)} ${trackY(n, layer)}`;
                }
                return <path key={key} className={'track ink-' + key} d={path} />;
            })}
            {boundaries.map((_, n) => {
                const side = n === selected ? 'opening' : n === selected + 1 ? 'closing' : undefined;
                return <g key={n} data-side={side}>
                    <text className="boundary-id" x={x(n)} y="15">v<tspan dy="2" fontSize="10">{n}</tspan></text>
                    {side && <circle className="endpoint" cx={x(n)} cy="66" r="3.6" />}
                    {layers.map(([key], layer) => {
                        const value = boundaries[n][key];
                        const same = layers.filter(([other]) => boundaries[n][other] === value);
                        const first = same[0][0] === key;
                        return <g key={key}>
                            <circle className={'vertex ink-' + key} cx={x(n)} cy={trackY(n, layer)} r="2" />
                            {first && <>
                                <text x={x(n)} y={trackY(n, layer) - 8}>{value}</text>
                                {side && <circle className="endpoint" cx={x(n)} cy={trackY(n, layer) + (same.length - 1) * 2} r="3.5" />}
                                {n === end && <text className="track-id" x={x(n) + 9} y={trackY(n, layer) + 4}>{same.map(([k]) => k.toUpperCase()).join('/')}</text>}
                            </>}
                        </g>;
                    })}
                </g>;
            })}
        </svg>
        <div className="cells">
            {letters.map((letter, n) => <button key={letter} type="button" data-cell={n} aria-pressed={selected === n} tabIndex={selected === n ? 0 : -1}
                aria-label={letterLabel(letter)} onClick={() => select(n)}>{letter}</button>)}
        </div>
    </div>;
}

function Diagram({ frame, dark, scale, language }) {
    const host = useRef(null);
    const scroller = useRef(null);
    const [selected, select] = useState(letters.length - 1);
    const [width, setWidth] = useState(0);
    const minCell = width < 56 + letters.length * 30 || matchMedia('(pointer: coarse)').matches ? 44 : 30;
    const plotWidth = Math.max(width, 56 + letters.length * minCell);
    useLayoutEffect(() => {
        const doc = frame.contentDocument;
        doc.documentElement.lang = language;
        doc.documentElement.dir = language === 'he' ? 'rtl' : 'ltr';
        doc.documentElement.style.fontSize = scale * 100 + '%';
        const measure = () => {
            const box = host.current.getBoundingClientRect();
            setWidth(Math.floor(box.width * 16 / parseFloat(getComputedStyle(host.current).fontSize)));
            frame.style.height = Math.ceil(box.height) + 'px';
        };
        measure();
        const observer = new ResizeObserver(measure);
        observer.observe(host.current);
        return () => observer.disconnect();
    }, [frame, scale, language]);
    // Keep both boundaries of the chosen cell visible without scrolling the host page.
    useLayoutEffect(() => {
        const viewport = scroller.current;
        const button = viewport.querySelector('[aria-pressed="true"]');
        const bounds = button.getBoundingClientRect();
        const visible = viewport.getBoundingClientRect();
        if (selected === 0 || selected === letters.length - 1) {
            viewport.scrollLeft = selected === 0 ? 0 : viewport.scrollWidth;
            return;
        }
        const margin = 18 * scale;
        if (bounds.left < visible.left + margin) viewport.scrollLeft += bounds.left - visible.left - margin;
        else if (bounds.right > visible.right - margin) viewport.scrollLeft += bounds.right - visible.right + margin;
    }, [selected, width, scale, plotWidth]);
    const colors = Object.fromEntries(layers.map(([key]) => ['--' + key, LAYER_COLORS[key.toUpperCase()][dark ? 'strokeDark' : 'strokeLight']]));
    function onKeyDown(event) {
        const cell = event.target.closest('button[data-cell]');
        if (!cell) return;
        const n = Number(cell.dataset.cell);
        const positions = { ArrowLeft: Math.max(0, n - 1), ArrowRight: Math.min(21, n + 1), Home: 0, End: 21 };
        if (!Object.hasOwn(positions, event.key)) return;
        event.preventDefault();
        select(positions[event.key]);
        host.current.querySelector(`[data-cell="${positions[event.key]}"]`).focus({ preventScroll: true });
    }
    return <>
        <style>{diagramStyles}</style>
        <section ref={host} data-theme={dark ? 'dark' : 'light'} style={colors}>
            <h3>{t('22 תאים, 23 גבולות')}</h3>
            <div className="keys">
                <div className="layer-keys">{layers.map(([k, label]) => <span key={k}><i className={'line-key ink-' + k} /><bdi>{k.toUpperCase()}</bdi> {t(label)}</span>)}</div>
                <div className="side-keys">
                    <span><i className="open-dot" /><bdo dir="ltr">א=0</bdo> {t('משמאל')}</span>
                    <span><i className="closed-dot" /><bdo dir="ltr">א=1</bdo> {t('מימין')}</span>
                </div>
            </div>
            <div className="chart-viewport" dir="ltr" ref={scroller} onKeyDown={onKeyDown}>
                <BoundaryStrip {...{ width: plotWidth, selected, select }} />
            </div>
            {width > 0 && width < plotWidth && <p className="scroll-hint">{t('גללו לצדדים כדי לראות את כל האותיות.')}</p>}
            <div className="reading" aria-live="polite" aria-atomic="true">
                <strong dir="rtl">{letterLabel(letters[selected])}</strong>
                {layers.map(([k, label]) => <span key={k} dir="ltr"><i className={'line-key ink-' + k} />
                    <abbr title={t(label)}>{k.toUpperCase()}</abbr> <bdi dir="ltr">{boundaries[selected][k]} → {boundaries[selected + 1][k]}</bdi></span>)}
            </div>
        </section>
    </>;
}

export default function LetterValues({ dark, scale }) {
    const language = useLanguage();
    const [frame, setFrame] = useState(null);
    return <>
        <h2 className="app-value-table-title">{t('ערכי האותיות')}</h2>
        <iframe className="app-letter-diagram" title={t('מפת גבולות האותיות')} srcDoc={frameShell} onLoad={event => setFrame(event.currentTarget)} />
        {frame?.contentDocument?.body && createPortal(<Diagram {...{ frame, dark, scale, language }} />, frame.contentDocument.body)}
        <div className="app-value-tables">
            {mappings.map((table, index) => <details key={index}>
                <summary>{t('טבלת ערכים')} <bdo dir="ltr">{'א=' + index}</bdo></summary>
                <table aria-label={t('טבלת ערכים') + ' א=' + index}>
                    <thead><tr><th scope="col">{t('אות')}</th>{layers.map(([key, label]) => <th key={key} scope="col" aria-label={t(label)}><span className="value-layer-name">{t(label)}</span><abbr title={t(label)}>{key.toUpperCase()}</abbr></th>)}</tr></thead>
                    <tbody>{letters.map(letter => <tr key={letter}>
                        <th scope="row" dir="rtl">{letterLabel(letter)}</th>{layers.map(([key]) => <td key={key}>{table.get(letter)[key]}</td>)}
                    </tr>)}</tbody>
                </table>
            </details>)}
        </div>
    </>;
}
