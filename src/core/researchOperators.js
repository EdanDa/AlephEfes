import { t } from '../i18n/locale.js';
import { operatorCatalog } from './operatorCatalog.js';
import { domains, wordMeasures, unitMeasures, pairMeasures } from './operatorFormula.js';

export function scopeLabel(query) {
    if (query.scope === 'corpus') return t('כל המקרא');
    if (query.scope === 'passage') return t('הטקסט לניתוח');
    return t(query.bookName);
}

export function queryDescription(query) {
    return [query.formula, t(domains[query.domain]), scopeLabel(query), query.mode === 'aleph-zero' ? 'א=0' : 'א=1', query.word].filter(Boolean).join(' · ');
}

const layerNames = { U: 'יחידות', T: 'עשרות', H: 'מאות' };

const presets = new Map(operatorCatalog.map(rule => [rule.domain + ':' + rule.formula, rule]));
export const presetFor = query => presets.get(query.domain + ':' + query.formula);
const measures = { ...wordMeasures, ...unitMeasures, ...pairMeasures };
const dimensions = { W: '{0} מילים ביחידה', L: '{0} אותיות ביחידה', prevW: '{0} מילים ביחידה הקודמת', nextW: '{0} מילים ביחידה הבאה' };

export function hitParts(hit, query) {
    const fields = new Map(hit.values);
    const values = [];
    const preset = presetFor(query);
    if (preset?.witnessLabels && hit.domain === 'unit') {
        const length = fields.get('prevW');
        return [t(dimensions.prevW, length), ...preset.witnessLabels.map(label => t(label, length))];
    }
    const target = /^U = (\w+) or T = \1 or H = \1$/.exec(query.formula)?.[1];
    if (target && fields.has(target)) {
        const value = fields.get(target);
        const layers = Object.keys(layerNames).filter(key => fields.get(key) === value);
        values.push(dimensions[target] ? t(dimensions[target], value) : t(measures[target]) + ' = ' + value,
            layers.map(key => t(layerNames[key])).join(' / ') + ' = ' + value);
    } else {
        for (const [key, value] of fields) {
            const parts = /^(b\.)?([UTH])$/.exec(key);
            if (parts) {
                const prefix = parts[1] || '';
                const equal = Object.keys(layerNames).filter(k => fields.has(prefix + k) && fields.get(prefix + k) === value);
                if (parts[2] !== equal[0]) continue;
                const labels = equal.map(k => preset ? t(layerNames[k]) : prefix + k).join('/');
                values.push((preset && prefix ? t('המילה השנייה בזוג') + ' · ' : '') + labels + '=' + value);
            } else {
                const label = preset && measures[key] ? t(measures[key]) : key;
                values.push(label + '=' + (value == null || Number.isNaN(value) ? '—' : value));
            }
        }
    }
    if (hit.domain === 'unit') return [t('יחידה שלמה'), ...values];
    const words = hit.endPosition ? [hit.word, hit.endWord].join(' / ') : hit.word;
    const location = hit.endPosition ? t`מילים ${hit.position} ו־${hit.endPosition}` : t`מילה ${hit.position}`;
    return [`״${words}״`, location, ...values];
}

export function groupCount(domain, count) {
    if (domain === 'word') return t('מופעי מילים תואמים: {0}', count);
    if (domain === 'unit') return t('יחידה תואמת');
    return t('זוגות מילים תואמים: {0}', count);
}

export function resultCounts(result) {
    return t`${result.cases} התאמות ב־${result.groups.length} מתוך ${result.units} יחידות שנבדקו (${result.words} מילים).`;
}

export function candidateCount(result) {
    if (result.query.domain === 'unit') return t`יחידות מועמדות לפני בדיקת הנוסחה: ${result.eligible}.`;
    return result.query.domain !== 'word'
        ? t`זוגות מועמדים לפני בדיקת הנוסחה: ${result.eligible}.`
        : t`מופעי מילים מועמדים לפני בדיקת הנוסחה: ${result.eligible}.`;
}

export function shuffleSummary(expected) {
    return t`תוחלת ההתאמות בערבוב אקראי של המילים בתוך כל יחידה: ${expected.toFixed(2)}. הערבוב שומר על המילים ועל מספר החזרות של כל כתיב.`;
}
