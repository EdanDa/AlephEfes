import { t } from '../i18n/locale.js';
import { countCalculationLetters } from './analysisCore.js';

const VALID_SCOPES = new Set(['section', 'range', 'book']);

function clampOrdinal(value, sectionCount) {
    const ordinal = Number.isFinite(Number(value)) ? Math.trunc(Number(value)) : 1;
    return Math.min(Math.max(ordinal, 1), sectionCount);
}

// Preserve the extraordinary upper and lower dots as scribal marks on the ketiv.
export function ketivReadingText(section, verseLines = false) {
    if (!verseLines && !/[\u05c4\u05c5]/u.test(section.sourceText)) return section.calculationText;
    const verses = verseLines ? section.sourceText.split('׃') : [section.sourceText];
    return verses.map(verse => verse.normalize('NFKD')
        .replace(/[\u034f\u0591-\u05bd\u05bf\u05c1\u05c2\u05c7\ufb1e]/gu, '')
        .replace(/[^א-ת\u05c4\u05c5]+/gu, ' ').trim())
        .filter(Boolean).join('\n');
}

export function createTanakhSelection(sections, requestedScope = 'section', requestedStart = 1, requestedEnd = requestedStart) {
    if (!Array.isArray(sections) || sections.length === 0) return null;

    const scope = VALID_SCOPES.has(requestedScope) ? requestedScope : 'section';
    const startOrdinal = scope === 'book' ? 1 : clampOrdinal(requestedStart, sections.length);
    const endOrdinal = scope === 'book'
        ? sections.length
        : scope === 'section'
            ? startOrdinal
            : Math.max(startOrdinal, clampOrdinal(requestedEnd, sections.length));
    const selectedSections = sections.slice(startOrdinal - 1, endOrdinal);
    const firstSection = selectedSections[0];
    const lastSection = selectedSections[selectedSections.length - 1];
    const calculationText = selectedSections.map((section) => section.calculationText).join('\n');

    return {
        scope,
        startOrdinal,
        endOrdinal,
        sectionCount: selectedSections.length,
        sections: selectedSections,
        calculationText,
        sourceText: selectedSections.map((section) => section.sourceText).join('\n\n'),
        wordCount: selectedSections.reduce((sum, section) => sum + section.wordCount, 0),
        letterCount: countCalculationLetters(calculationText),
        locators: {
            start: firstSection.locators.start,
            end: lastSection.locators.end,
        },
        boundaryAfter: lastSection.boundaryAfter,
    };
}

export function tanakhSelectionLabel(selection) {
    if (!selection) return '';
    if (selection.scope === 'book') return t('הספר כולו');
    if (selection.sectionCount === 1) return t`פרשיה ${selection.startOrdinal}`;
    return t`פרשיות ${selection.startOrdinal}–${selection.endOrdinal}`;
}

export function tanakhActionLabel(selection) {
    if (!selection) return '';
    if (selection.scope === 'book') return t('נתח את הספר כולו');
    if (selection.sectionCount === 1) return t('נתח את הפרשיה');
    return t`נתח ${selection.sectionCount.toLocaleString('he-IL')} פרשיות`;
}
