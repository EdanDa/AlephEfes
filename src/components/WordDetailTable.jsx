import { createContext, memo, useContext, useState } from 'react';
import { COLOR_PALETTE, getLetterDetails, isValueVisible } from '../core/analysisCore.js';
import useLanguage from '../i18n/LanguageContext.jsx';
import { t } from '../i18n/locale.js';
import { InspectWord } from './ResearchWorkspace.jsx';
import DetailStream from './DetailStream.jsx';
import LayerMark from './LayerMark.jsx';

const layers = [
    { id: 'U', label: 'יחידות', value: 'units', prime: 'isPrimeU' },
    { id: 'T', label: 'עשרות', value: 'tens', prime: 'isPrimeT' },
    { id: 'H', label: 'מאות', value: 'hundreds', prime: 'isPrimeH' },
];

const ValueCell = memo(function ValueCell({ word, layer, filters, primeColor }) {
    useLanguage();
    const value = word[layer.value];
    const prime = word[layer.prime];
    const visible = isValueVisible(layer.id, prime, filters);
    const color = COLOR_PALETTE[primeColor];
    return (
        <td role="cell" className={`detail-metric selectable ${prime ? color.light + ' ' + color.dark : ''}`}>
            <span className="detail-metric-label" aria-hidden="true">{t(layer.label)}</span>
            {visible && <bdi className="detail-number" dir="ltr">{value}{prime && <span className="detail-prime" title={t('ראשוני')}>♢</span>}</bdi>}
        </td>
    );
});

// Keep choices by source occurrence, even when virtual scrolling unmounts a row.
const SumLayers = createContext(null);

export function SumLayerProvider({ results, children }) {
    const [selection, setSelection] = useState(() => ({ results, choices: new Map() }));
    if (selection.results !== results) setSelection({ results, choices: new Map() });
    const select = (id, layer) => setSelection(previous => {
        const choices = new Map(previous.choices);
        if (layer) choices.set(id, layer);
        else choices.delete(id);
        return { results, choices };
    });
    return <SumLayers.Provider value={{ choices: selection.choices, select }}>{children}</SumLayers.Provider>;
}

function LetterSum({ word, table, filters, lineIndex, position }) {
    const { choices, select } = useContext(SumLayers);
    const id = lineIndex == null ? word.word : lineIndex + ':' + position;
    // The prime filter can hide a different set of values on each row.
    const visible = layers.filter(item => isValueVisible(item.id, word[item.prime], filters));
    if (!visible.length) return null;
    const index = Math.max(0, visible.findIndex(item => item.id === choices.get(id)));
    const layer = visible[index];
    const next = visible[(index + 1) % visible.length];
    const label = t('פירוק {0} לפי {1}. מעבר לשכבת {2}', word.word, t(layer.label), t(next.label));
    return (
        <div className="detail-sum" dir="rtl">
            {visible.length > 1
                ? <button type="button" className="detail-layer-switch" aria-label={label} title={label}
                    onClick={() => select(id, next === visible[0] ? null : next.id)}>
                    <LayerMark layer={layer.id} filled />
                </button>
                : <span className="detail-layer-switch" role="img" aria-label={t(layer.label)} title={t(layer.label)}>
                    <LayerMark layer={layer.id} filled />
                </span>}
            <bdi dir="ltr" className="app-letter-sum selectable">
                {getLetterDetails(word.word, table, layer.id).map(({ value }, i) =>
                    <span key={i}>{i > 0 && '+'}{value < 0 ? `(${value})` : value}</span>
                )}
            </bdi>
        </div>
    );
}

export function SingleWordDetail({ word, lineIndex, letterTable, filters, children }) {
    return (
        <div className="app-single-word">
            <span className="app-line-text research-detail-word selectable" dir="rtl" lang="he">
                <InspectWord word={word.word} lineIndex={lineIndex} wordPosition={1}>
                    <bdi dir="rtl" lang="he">{children}</bdi>
                </InspectWord>
            </span>
            {letterTable && <LetterSum word={word} table={letterTable} filters={filters} lineIndex={lineIndex} position={1} />}
        </div>
    );
}

export default function WordDetailTable({ words, letterTable, filters, primeColor, lineIndex, positions, numberingStart }) {
    useLanguage();
    const visibleLayers = layers.filter(layer => filters[layer.id]);
    const showSums = !!letterTable && visibleLayers.length > 0;
    const isLine = lineIndex != null;
    const renderTable = body => (
        <div className="detail-table-container">
            <table role="table" className={`research-detail-table ${isLine ? '' : 'app-word-table'}`} data-letter-sums={showSums || undefined}
                style={{ '--metric-span': 12 / (visibleLayers.length + 1) }}>
                <thead role="rowgroup"><tr role="row">
                    <th role="columnheader" scope="col" className="app-word-column">{t('מילה')}</th>
                    {showSums && <th role="columnheader" scope="col" className="app-sum-column">{t('פירוק לפי אותיות')}</th>}
                    {visibleLayers.map(layer => <th role="columnheader" scope="col" key={layer.id}>{t(layer.label)}</th>)}
                    <th role="columnheader" scope="col" aria-label={t('שורש דיגיטלי')}>{t('ש"ד')}</th>
                </tr></thead>
                {body}
            </table>
        </div>
    );
    const positionOf = index => positions?.[index] ?? index + 1;
    const renderRow = (word, index) => {
        const position = isLine ? positionOf(index) : undefined;
        const number = numberingStart == null ? null : position - 1 + numberingStart;
        return (
            <tr role="row" key={index} data-source-position={position ?? index + 1}>
                <td role="cell" className="detail-word-cell">
                    <span className="research-detail-word">
                        {number != null && <span className="research-detail-position" dir="ltr" aria-label={t`מיקום מילה בשורה: ${number}`}>{number}</span>}
                        <InspectWord word={word.word} lineIndex={lineIndex} wordPosition={position}>
                            <bdi dir="rtl" lang="he">{word.word}</bdi>
                        </InspectWord>
                    </span>
                </td>
                {showSums && <td role="cell" className="detail-sum-cell">
                    <LetterSum word={word} table={letterTable} filters={filters} lineIndex={lineIndex} position={position} />
                </td>}
                {visibleLayers.map(layer => <ValueCell key={layer.id} word={word} layer={layer} filters={filters} primeColor={primeColor} />)}
                <td role="cell" className="detail-metric detail-root">
                    <span className="detail-metric-label" aria-hidden="true" title={t('שורש דיגיטלי')}>{t('ש"ד')}</span>
                    <bdi dir="ltr">{word.dr}</bdi>
                </td>
            </tr>
        );
    };
    return <DetailStream items={words} table={renderTable} threshold={512}
        label="מילה או מיקום" locate={(word, i) => [positionOf(i) + (numberingStart ?? 1) - 1, word.word]}>
        {renderRow}
    </DetailStream>;
}
