import { isAnalysisMode } from '../core/analysisModes.js';
import { TEXT_SIZES } from './textSizes.js';

export const SESSION_KEY = 'alephEfes:session';

function validSelection(selection) {
    if (!selection || typeof selection.bookSlug !== 'string' || typeof selection.bookName !== 'string') return null;
    if (!['book', 'range', 'section'].includes(selection.scope)) return null;
    const { startSectionOrdinal: start, endSectionOrdinal: end, sectionCount } = selection;
    if (!Number.isInteger(start) || !Number.isInteger(end) || start < 1 || end < start || sectionCount !== end - start + 1) return null;
    return selection;
}

export function restoreSession(defaults, storage) {
    try {
        const source = storage ?? globalThis.localStorage;
        const saved = source?.getItem(SESSION_KEY);
        if (saved) {
            const record = JSON.parse(saved);
            if ([1, 2].includes(record.version) && typeof record.text === 'string' && isAnalysisMode(record.mode)) {
                const preferences = restorePreferences(record);
                return { ...defaults, ...preferences,
                    text: record.text, mode: record.mode, corpusSelection: validSelection(record.corpusSelection) };
            }
        }
    } catch {
        // A malformed or inaccessible session must not prevent the app from opening.
    }
    try {
        const text = (storage ?? globalThis.localStorage)?.getItem('alephCodeText');
        return typeof text === 'string' ? { ...defaults, text } : defaults;
    } catch {
        return defaults;
    }
}

export function saveSession(state, storage) {
    try {
        const target = storage ?? globalThis.localStorage;
        target?.setItem(SESSION_KEY, JSON.stringify({
            version: 2,
            preferences: restorePreferences({ preferences: state }),
            text: state.text,
            mode: state.mode,
            corpusSelection: state.corpusSelection,
        }));
        target?.removeItem?.('alephCodeText');
    } catch {
        // Storage can be blocked or full; calculations remain usable in memory.
    }
}

function restorePreferences(record) {
    const p = record.preferences || {};
    const result = {};
    if (['clusters', 'lines', 'hot-words', 'research'].includes(p.view)) result.view = p.view;
    if (p.view === 'graph') result.view = 'hot-words';
    if (p.view === 'network') result.view = 'clusters';
    if (p.textSize === 'md') result.textSize = 'lg';
    else if (Object.hasOwn(TEXT_SIZES, p.textSize)) result.textSize = p.textSize;
    if (typeof p.isValueTableOpen === 'boolean') result.isValueTableOpen = p.isValueTableOpen;
    if (p.wordNumberingStart === 0 || p.wordNumberingStart === 1) result.wordNumberingStart = p.wordNumberingStart;
    if (typeof p.showLetterSums === 'boolean') result.showLetterSums = p.showLetterSums;
    if (p.filters && ['U', 'T', 'H', 'Prime'].every((key) => typeof p.filters[key] === 'boolean')) result.filters = Object.fromEntries(['U', 'T', 'H', 'Prime'].map((key) => [key, p.filters[key]]));
    return result;
}
