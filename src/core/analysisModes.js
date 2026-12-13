// Letter values and the origin of displayed word positions are independent.
export const MINUS_MODE = 'aleph-minus-one';
export const modeStarts = Object.freeze({ 'aleph-zero': 0, 'aleph-one': 1, [MINUS_MODE]: -1 });
export const analysisModes = Object.freeze(Object.keys(modeStarts));
// A right-to-left switch starts with the highest origin on the right.
export const rtlModeOrder = Object.freeze([...analysisModes].sort((a, b) => modeStarts[b] - modeStarts[a]));
export const modeLabel = mode => 'א=' + modeStarts[mode];
export const isAnalysisMode = mode => Object.hasOwn(modeStarts, mode);
