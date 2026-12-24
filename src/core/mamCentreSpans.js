import { buildLetterTable } from './analysisCore.js';
import { modeForOrigin } from './analysisModes.js';

const zero = buildLetterTable(modeForOrigin(0));
const units = word => [...word].reduce((sum, ch) => sum + zero.get(ch).u, 0);

// Two complete words strictly before the middle pair, with inclusive 1-based endpoints.
// Hold orientation and mapping fixed. The prefix sum is an observation, not a filter.
export function centreSpan(text) {
    const words = text.split(' ');
    if (words.length % 2 || words.length < 6) return null;
    const i = words.length / 2 - 1;
    const end = units(words[i]);
    const start = units(words[i + 1]);
    if (start < 1 || end <= start) return null;
    let p = 1;
    for (let j = 0; j + 1 < i && p <= start; j++) {
        if (p === start && p + words[j].length + words[j + 1].length - 1 === end) {
            const prefix = words.slice(0, i).join('').length;
            return { start, end, prefix, target: j + 1, middle: i + 1,
                first: words[i], second: words[i + 1], pair: words[j] + ' ' + words[j + 1] };
        }
        p += words[j].length;
    }
    return null;
}
