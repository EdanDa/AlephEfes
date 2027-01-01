import { typedLetter } from './hebrewInput.js';

const HEBREW_SEARCH_CHAR_RE = /^[א-ת]$/;
const DIGIT_RE = /^\d$/;

const mapCharToHebrewForSearch = ch => {
    if (ch === '−') return '-';
    return /^[א-ת0-9 +-]$/.test(ch) ? ch : typedLetter(ch);
};

function normalizeSearchToken(token = '') {
    let normalized = '';
    let mode = null;

    for (const ch of token) {
        if (ch === '-' && (!normalized || normalized.endsWith('+'))) {
            normalized += ch;
            mode = 'numeric';
            continue;
        }
        if (DIGIT_RE.test(ch)) {
            if (mode === 'hebrew') continue;
            normalized += ch;
            mode = 'numeric';
            continue;
        }

        if (ch === '+') {
            if (mode !== 'numeric') continue;
            if (!/\d$/.test(normalized)) continue;
            if (normalized.endsWith('+')) continue;
            normalized += ch;
            continue;
        }

        if (HEBREW_SEARCH_CHAR_RE.test(ch)) {
            if (mode === 'numeric') {
                if (normalized.endsWith('+')) {
                    normalized = normalized.slice(0, -1);
                }
                continue;
            }
            normalized += ch;
            mode = 'hebrew';
        }
    }

    return normalized;
}

export function normalizeSearchInput(value = '') {
    const mappedValue = Array.from(value)
        .map(mapCharToHebrewForSearch)
        .join('');

    return mappedValue
        .split(/\s+/)
        .map(normalizeSearchToken)
        .filter(Boolean)
        .join(' ');
}

// Keep the last space so a second word can be typed into the controlled input.
export function normalizeTanakhSearchInput(value) {
    return value.normalize('NFKD').replace(/[\s־׃׀–—-]+/gu, ' ')
        .replace(/[^א-ת ]/gu, '').replace(/ +/gu, ' ').trimStart();
}

export function normalizeTypedTanakhSearchInput(value) {
    return normalizeTanakhSearchInput(value.replace(/[a-z;:,.<>]/gi, mapCharToHebrewForSearch));
}

// Only the corpus search accepts counts alongside a Hebrew phrase.
function normalizeCorpusQuery(value, pasted) {
    const text = pasted
        ? value.replace(/[a-z0-9]+/gi, s => /[a-z]/i.test(s) ? '' : s).replace(/[,;:]/g, ' ')
        : value.replace(/(מילים|מלים|מילה|אותיות|אות),/g, '$1 ').replace(/[a-z;:,.]/gi, mapCharToHebrewForSearch);
    return text.normalize('NFKD').replace(/[־–—−]/gu, '-')
        .replace(/(\d) *- *(?=\d)/g, '$1-')
        .replace(/(?<!\d)-|[\s׃׀+]+/gu, ' ')
        .replace(/[^א-ת0-9 <>=≤≥-]/gu, '').replace(/ +/g, ' ').trimStart();
}

// The first valid character selects a single word or an unsigned position.
// A value on the network can also be negative. Only groups support sums.
export function normalizeFieldInput(kind, value, pasted = false) {
    if (kind === 'number') return value.replace(/[^0-9]/g, '');
    if (kind === 'tanakh') return normalizeCorpusQuery(value, pasted);
    if (kind === 'phrase') return pasted ? normalizeTanakhSearchInput(value) : normalizeTypedTanakhSearchInput(value);
    if (kind === 'groups') {
        const query = pasted ? value.normalize('NFKD').replace(/[^א-ת0-9 +−-]/g, '') : value;
        return normalizeSearchInput(query);
    }
    const text = pasted ? value : value.replace(/[a-z;:,.<>]/gi, typedLetter);
    const clean = text.normalize('NFKD').replace(/−/g, '-').replace(/[^א-ת0-9-]/g, '');
    const signed = kind === 'wordOrValue' && clean.startsWith('-');
    if (kind === 'word' || (!signed && !/^\d/.test(clean))) return clean.replace(/[^א-ת]/g, '');
    return (signed ? '-' : '') + clean.replace(/\D/g, '');
}
