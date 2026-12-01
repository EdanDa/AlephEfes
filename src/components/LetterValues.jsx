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

// Wrap at the transitions between shared and distinct layer values.
function stripRanges(capacity) {
    if (capacity >= 22) return [[0, 22]];
    if (capacity >= 12) return [[0, 10], [10, 22]];
    return [[0, 10], [10, 19], [19, 22]].flatMap(([start, end]) => {
        const count = Math.ceil((end - start) / capacity);
        const cut = index => start + Math.round(index * (end - start) / count);
        return Array.from({ length: count }, (_, i) => [cut(i), cut(i + 1)]);
    });
}

function trackY(n, index) {
    const values = layers.map(([key]) => boundaries[n][key]);
    const first = values.indexOf(values[index]);
    return 110 + first * 40 + (index - first) * 4;
}

function BoundaryStrip({ start, end, step, width, selected, select }) {
    const indices = Array.from({ length: end - start + 1 }, (_, index) => start + index);
    const x = n => 18 + (n - start) * step;
    const height = trackY(end, 2) + 12;
    return <div className="strip" dir="ltr">
        <svg viewBox={`0 0 ${width} ${height}`} aria-hidden="true">
            {selected >= start && selected < end && <rect className="highlight" x={x(selected)} y="20" width={step} height={trackY(selected + 1, 2) - 13} rx="4" />}
            <path className="ruler" d={`M ${x(start)} 70 H ${x(end)}`} />
            {indices.map(n => <line key={n} className="guide" x1={x(n)} x2={x(n)} y1="22" y2={trackY(n, 2) + 4} />)}
            {layers.map(([key], layer) => {
                let path = `M ${x(start)} ${trackY(start, layer)}`;
                for (let n = start + 1; n <= end; n++) {
                    const mid = x(n) - step / 2;
                    path += ` C ${mid} ${trackY(n - 1, layer)} ${mid} ${trackY(n, layer)} ${x(n)} ${trackY(n, layer)}`;
                }
                return <path key={key} className={'track ink-' + key} d={path} />;
            })}
            {indices.map(n => {
                const side = n === selected ? 'opening' : n === selected + 1 ? 'closing' : undefined;
                return <g key={n} data-side={side}>
                    <text className="boundary-id" x={x(n)} y="15">v<tspan dy="2" fontSize="10">{n}</tspan></text>
                    {side && <circle className="endpoint" cx={x(n)} cy="70" r="3.6" />}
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
        <div className="cells" style={{ left: 18 / width * 100 + '%', width: (end - start) * step / width * 100 + '%', gridTemplateColumns: `repeat(${end - start}, 1fr)` }}>
            {indices.slice(0, -1).map(n => <button key={n} type="button" data-cell={n} aria-pressed={selected === n}
                aria-label={letterLabel(letters[n])} onClick={() => select(n)}>{letters[n]}</button>)}
        </div>
    </div>;
}

function Diagram({ frame, dark, scale, language }) {
    const host = useRef(null);
    const [selected, select] = useState(letters.indexOf('ר'));
    const [width, setWidth] = useState(0);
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
    const ranges = stripRanges(Math.max(1, Math.floor((width - 68) / (matchMedia('(pointer: coarse)').matches ? 46 : 36))));
    const step = (width - 68) / Math.max(...ranges.map(([a, b]) => b - a));
    const colors = Object.fromEntries(layers.map(([key]) => ['--' + key, LAYER_COLORS[key.toUpperCase()][dark ? 'strokeDark' : 'strokeLight']]));
    function onKeyDown(event) {
        const cell = event.target.closest('button[data-cell]');
        if (!cell) return;
        const n = Number(cell.dataset.cell);
        const positions = { ArrowLeft: Math.max(0, n - 1), ArrowRight: Math.min(21, n + 1), Home: 0, End: 21 };
        if (!Object.hasOwn(positions, event.key)) return;
        event.preventDefault();
        select(positions[event.key]);
        host.current.querySelector(`[data-cell="${positions[event.key]}"]`).focus();
    }
    return <>
        <style>{diagramStyles}</style>
        <section ref={host} data-theme={dark ? 'dark' : 'light'} style={colors}>
            <h3>{t('22 תאים, 23 גבולות')}</h3>
            <p>{t('בחרו אות. הגבול השמאלי מציג את ערכיה בשיטת א=0, והימני בשיטת א=1.')}</p>
            <div className="reading" aria-live="polite" aria-atomic="true">
                <strong dir="rtl">{letterLabel(letters[selected])}</strong>
                {layers.map(([k, label]) => <span key={k}><i className={'ink-' + k} />{t(label)} <bdi>{k.toUpperCase()}</bdi> <bdi dir="ltr">{boundaries[selected][k]} → {boundaries[selected + 1][k]}</bdi></span>)}
            </div>
            <div onKeyDown={onKeyDown}>
                {width > 68 && ranges.map(([start, end]) => <BoundaryStrip key={start} {...{ start, end, width, step, selected, select }} />)}
            </div>
        </section>
    </>;
}

export default function LetterValues({ dark, scale }) {
    const language = useLanguage();
    const [frame, setFrame] = useState(null);
    return <>
        <h2 className="app-value-table-title">{t('ערכי האותיות')}</h2>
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
        <iframe className="app-letter-diagram" title={t('מפת גבולות האותיות')} srcDoc={frameShell} onLoad={event => setFrame(event.currentTarget)} />
        {frame?.contentDocument?.body && createPortal(<Diagram {...{ frame, dark, scale, language }} />, frame.contentDocument.body)}
    </>;
}
