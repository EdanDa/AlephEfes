// One layout for physical keys, and for keyboards reporting only the typed character.
const letters = {
    e: 'ק', r: 'ר', t: 'א', y: 'ט', u: 'ו', i: 'ן', o: 'ם', p: 'פ',
    a: 'ש', s: 'ד', d: 'ג', f: 'כ', g: 'ע', h: 'י', j: 'ח', k: 'ל', l: 'ך',
    z: 'ז', x: 'ס', c: 'ב', v: 'ה', b: 'נ', n: 'מ', m: 'צ',
};
const punctuation = { ';': 'ף', ':': 'ף', ',': 'ת', '<': 'ת', '.': 'ץ', '>': 'ץ' };
const physicalKeys = new Map(Object.entries(letters).map(([key, letter]) => ['Key' + key.toUpperCase(), letter]));
physicalKeys.set('Semicolon', punctuation[';']);
physicalKeys.set('Comma', punctuation[',']);
physicalKeys.set('Period', punctuation['.']);

export function typedLetter(key) {
    return letters[key.toLowerCase()] || punctuation[key] || '';
}

export function hebrewKey({ key, code }) {
    if (/^[א-ת]$/.test(key)) return key;
    if (code && code !== 'Unidentified') return physicalKeys.get(code) || '';
    return key.length === 1 ? typedLetter(key) : '';
}

export const HEB_MARKS_RE = /[\u034F\u0591-\u05BD\u05BF-\u05C7\uFB1E]/g;

// Pasted/imported text already has its own spelling. Keep its line breaks and
// Hebrew abbreviations without translating foreign prose as keystrokes.
export function normalizeAnalysisText(value = '') {
    return value.normalize('NFKD').replace(HEB_MARKS_RE, '')
        .replace(/\r\n?/g, '\n')
        .replace(/([א-ת])["'׳״‘’“”]+(?=[א-ת])/g, '$1')
        .replace(/[^א-ת\n ]+/g, ' ')
        .replace(/ {2,}/g, ' ')
        .replace(/\n +/g, '\n');
}

export function forceHebrewInput(value = '') {
    return normalizeAnalysisText(value.replace(/[a-z]/gi, ch => letters[ch.toLowerCase()] || (ch.toLowerCase() === 'w' ? "'" : ' ')));
}
