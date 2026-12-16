import { useMemo } from 'react';
import { hasVisiblePrimeLayer } from '../core/detailRows.js';
import { t } from '../i18n/locale.js';
import useLanguage from '../i18n/LanguageContext.jsx';
import DetailStream from './DetailStream.jsx';

export default function PrimeDetails({ summary, filters, isDarkMode }) {
    useLanguage();
    const matches = useMemo(() => summary.filter(prime => hasVisiblePrimeLayer(prime, filters)), [summary, filters]);
    const table = body => (
        <div className="overflow-x-auto max-w-lg mx-auto">
            <table className="min-w-full">
                <thead className={isDarkMode ? 'bg-gray-700' : 'bg-gradient-to-l from-slate-100 to-emerald-100'}>
                    <tr>{['שורה', 'ערך ראשוני', 'שכבה'].map(label =>
                        <th key={label} scope="col" className="px-4 py-3 text-center">{t(label)}</th>)}</tr>
                </thead>
                {body}
            </table>
        </div>
    );
    return <DetailStream items={matches} table={table} kind="number" label="מספר שורה" locate={prime => [prime.line, '']}>
        {prime => <tr key={prime.line + '-' + prime.value} className={isDarkMode ? 'border-b border-gray-700 hover:bg-gray-700' : 'border-b border-gray-200 hover:bg-emerald-50'}>
            <td className="px-4 py-3 text-center">{prime.line}</td>
            <td className="px-4 py-3 text-center font-bold text-emerald-600 tabular-nums">{prime.value}</td>
            <td className="px-4 py-3 text-center">{prime.layers.map(layer => t(layer)).join(', ')}</td>
        </tr>}
    </DetailStream>;
}
