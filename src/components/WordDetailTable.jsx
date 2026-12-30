import { memo } from 'react';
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

function LetterSum({ word, table, layers, filters }) {
    // The prime filter can hide a different set of values on each row.
    const layer = layers.find(item => isValueVisible(item.id, word[item.prime], filters));
    if (!layer) return <td role="cell" />;
    const label = t(layer.label);
    return (
        <td role="cell" className="detail-sum-cell">
            <div className="detail-sum">
                <span role="img" aria-label={label} title={label}><LayerMark layer={layer.id} filled /></span>
                <bdi dir="ltr" className="app-letter-sum selectable">
                    {getLetterDetails(word.word, table, layer.id).map(({ value }, i) =>
                        <span key={i}>{i > 0 && '+'}{value < 0 ? `(${value})` : value}</span>
                    )}
                </bdi>
            </div>
        </td>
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
                {showSums && <LetterSum word={word} table={letterTable} layers={visibleLayers} filters={filters} />}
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
