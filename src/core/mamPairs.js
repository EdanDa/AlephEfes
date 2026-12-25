import { buildLetterTable } from './analysisCore.js';
import { modeForOrigin } from './analysisModes.js';

// Positions always count from 1. Changing the mapping affects the sum alone.
export function pairComparisons(data, byId, kind, origin) {
    const table = buildLetterTable(modeForOrigin(origin));
    const value = word => [...word].reduce((n,ch) => n + table.get(ch).u, 0);
    const locate = p => ({
        ...p, unit: byId.get(p.id), start: p.end - p.right.length - p.left.length + 1,
        split: p.end - p.right.length, a: value(p.left), b: value(p.right),
    });
    if (kind === 'why') return data.why.map(p => {
        const row = locate(p);
        const first = row.unit.letters - row.split;
        const last = row.unit.letters - row.end + 1;
        const sum = row.a + row.b;
        return { entries: [row], first, last, sum, matches: first === sum || last === sum };
    });
    return data.halves.map(([left, right]) => {
        const a = locate(left), b = locate(right);
        const sum = b.a + b.b;
        return { entries: [a,b], sum, matches: sum === a.unit.words,
            aligned: a.start === b.start && a.split === b.split };
    });
}
