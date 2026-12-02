import { t } from '../i18n/locale.js';
import { eveNamingExample, operatorCatalog } from './operatorCatalog.js';
import { domains, wordMeasures, unitMeasures, pairMeasures } from './operatorFormula.js';

export function scopeLabel(query) {
    if (query.scope === 'corpus') return t('כל המקרא');
    if (query.scope === 'passage') return t('הטקסט לניתוח');
    return query.bookName ? t(query.bookName) : query.scope;
}

export function queryDescription(query) {
    return [t(domains[query.domain]), scopeLabel(query), query.word].filter(Boolean).join(' · ');
}

const layerNames = { U: 'יחידות', T: 'עשרות', H: 'מאות' };

const presets = new Map([...operatorCatalog, eveNamingExample].map(rule => [rule.domain + ':' + rule.formula, rule]));
export const presetFor = query => presets.get(query.domain + ':' + query.formula);
const measures = { ...wordMeasures, ...unitMeasures, ...pairMeasures };
const dimensions = { W: '{0} מילים ביחידה', L: '{0} אותיות ביחידה', prevW: '{0} מילים ביחידה הקודמת', nextW: '{0} מילים ביחידה הבאה' };

export function countedMatches(count, distinct = false) {
    if (distinct) return count === 1 ? t('כתיב אחד') : t('{0} כתיבים', count);
    return count === 1 ? t('מופע אחד') : t('{0} מופעים', count);
}

export function hitParts(hit, query) {
    const fields = new Map(hit.values);
    const values = [];
    const preset = presetFor(query);
    if (hit.domain === 'unit') {
        const parts = hit.evidence.map(({ count, sample, distinct }, i) => {
            const title = conditionTitle(preset, i, fields.get('prevW'));
            const target = preset?.id === 'bothDimensions' ? ' = ' + fields.get(i === 0 ? 'W' : 'L') : '';
            const excerpt = sample.length ? ' · ' + sample.join(', ') + (count > sample.length ? '…' : '') : '';
            return title + target + ' · ' + countedMatches(count, distinct) + excerpt;
        });
        if (parts.length) return parts;
        if (!fields.size) return [t('יחידה תואמת')];
        return [...fields].map(([key, value]) => t(measures[key]) + ' = ' + value);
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
    const words = hit.endPosition ? [hit.word, hit.endWord].join(' / ') : hit.word;
    const location = hit.endPosition ? t`מילים ${hit.position} ו־${hit.endPosition}` : t`מילה ${hit.position}`;
    return [`״${words}״`, location, ...values];
}

export function conditionTitle(rule, index, prevW) {
    return rule?.witnessLabels?.[index] ? t(rule.witnessLabels[index], prevW) : t('תנאי {0}', index + 1);
}

export function ruleName(query) {
    const rule = presetFor(query);
    return rule ? t(rule.shortName || rule.label) : query.savedName || t('הגדרה חופשית');
}

// Explanations use the same evaluated values and positions as the passage highlights.
export function wordAnnotations(hit, query, unit) {
    const rule = presetFor(query);
    const notes = new Map();
    function add(pos, text) {
        if (!pos || !text) return;
        const existing = notes.get(pos) || [];
        if (!existing.includes(text)) notes.set(pos, [...existing, text]);
    }
    const values = new Map(hit.values);
    for (const [i, evidence] of (hit.evidence || []).entries()) {
        const title = conditionTitle(rule, i, unit.previousWordCount);
        for (const [j, pos] of evidence.positions.entries()) {
            const readings = evidence.readings[j];
            const target = rule?.id === 'bothDimensions' ? [unit.wordCount, unit.letterCount][i] : null;
            const details = target !== null
                ? readings.filter(([key, value]) => layerNames[key] && value === target).map(([key]) => t(layerNames[key])).join('/') + ' = ' + target
                : !rule ? readings.map(([key, value]) => key + '=' + (value ?? '—')).join(' · ') : '';
            add(pos, [title, details].filter(Boolean).join(' · '));
        }
    }
    if (hit.domain === 'unit') return notes;
    if (hit.endPosition) {
        for (const [pos, prefix, title] of [[hit.position, '', 'המילה הראשונה בזוג'], [hit.endPosition, 'b.', 'המילה השנייה בזוג']]) {
            const readings = [...values].filter(([key]) => key.startsWith('b.') === Boolean(prefix) &&
                Object.hasOwn(wordMeasures, key.slice(prefix.length)) && key.slice(prefix.length) !== 'form');
            add(pos, [t(title), ...readings.map(([key, value]) => key.slice(prefix.length) + '=' + value)].join(' · '));
        }
    } else if (rule?.id === 'sameWordBothDimensions') {
        for (const [key, label] of [['W', 'מספר המילים'], ['L', 'מספר האותיות']]) {
            const equal = Object.keys(layerNames).filter(layer => values.get(layer) === values.get(key));
            add(hit.position, t(label) + ' · ' + equal.map(layer => t(layerNames[layer])).join('/') + ' = ' + values.get(key));
        }
    } else if (rule?.id === 'repeatLattice') {
        add(hit.position - values.get('prevGap'), t('המופע הקודם'));
        add(hit.position, t('המופע האמצעי') + ' · ' + values.get('prevGap'));
        add(hit.position + values.get('nextGap'), t('המופע הבא'));
    } else if (rule?.id === 'centerSeam') {
        add(hit.position, t('לפני הרווח המרכזי'));
        add(hit.position + 1, t('אחרי הרווח המרכזי'));
    } else {
        const parts = hitParts(hit, query).slice(2);
        add(hit.position, [ruleName(query), ...parts].join(' · '));
        if (rule?.id === 'prefixMeasuresWords') add(1, t('תחילת הסכום'));
        if (rule?.id === 'suffixMeasuresWords') add(unit.wordCount, t('סוף הסכום'));
    }
    return notes;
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
