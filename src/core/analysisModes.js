// The starting value is independent of the numbering used to display positions.
export const MINUS_MODE = 'aleph-minus-one';
export const MAX_ORIGIN = 22;
export const MIN_ORIGIN = -MAX_ORIGIN;

// Keep the published corpus schema and previously saved mode IDs stable.
export const referenceModes = Object.freeze(['aleph-zero', 'aleph-one', MINUS_MODE]);
const names = ['zero', 'one', 'two'];
export const analysisModes = Object.freeze(Array.from({ length: MAX_ORIGIN - MIN_ORIGIN + 1 }, (_, i) => {
    const value = i + MIN_ORIGIN;
    return 'aleph-' + (value < 0 ? 'minus-' : '') + (names[Math.abs(value)] ?? Math.abs(value));
}));
export const modeStarts = Object.freeze(Object.fromEntries(analysisModes.map((mode, i) => [mode, i + MIN_ORIGIN])));
export function modeForOrigin(value) {
    if (!Number.isInteger(value) || value < MIN_ORIGIN || value > MAX_ORIGIN) throw new RangeError('Invalid alphabet origin');
    return analysisModes[value - MIN_ORIGIN];
}
export const rtlModeOrder = Object.freeze([2, 1, 0, -1, -2].map(modeForOrigin));
// The letter ruler always shows three adjacent origins, including the active one.
export function adjacentModes(mode) {
    const start = Math.max(MIN_ORIGIN, Math.min(MAX_ORIGIN - 2, modeStarts[mode] - 1));
    const first = referenceModes.includes(mode) ? -1 : start;
    return [first, first + 1, first + 2].map(modeForOrigin);
}
export const modeLabel = mode => 'א=' + modeStarts[mode];
export const isAnalysisMode = mode => typeof mode === 'string' && Object.hasOwn(modeStarts, mode);
