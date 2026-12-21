// Run with Node.js from the repository root. No web server or application imports.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';

const read = path => JSON.parse(readFileSync(new URL('../public/corpus/' + path, import.meta.url), 'utf8'));
const alphabet = 'אבגדהוזחטיכלמנסעפצקרשת';
const finals = new Map([['ך','כ'], ['ם','מ'], ['ן','נ'], ['ף','פ'], ['ץ','צ']]);

function score(text, offset) {
    const sums = [0,0,0];
    for (const ch of text) {
        const i = alphabet.indexOf(finals.get(ch) ?? ch);
        if (i < 0) throw new Error('Unexpected character in calculationText');
        const u = i + offset;
        const t = u + 9 * Math.max(u - 10, 0);
        sums[0] += u;
        sums[1] += t;
        sums[2] += t + 90 * Math.max(u - 19, 0);
    }
    return sums;
}

export function auditCentres() {
    const manifest = read('manifest.json');
    const results = [];
    for (const book of manifest.divisions.flatMap(d => d.books)) {
        for (const { id, calculationText } of read(book.file).sections) {
            const words = calculationText.split(' ');
            const n = words.length;
            const letters = words.join('').length;
            const left = Math.floor((n - 1) / 2);
            const right = Math.floor(n / 2);
            for (let offset = -2; offset <= 2; offset++) {
                function record(rule, start, width, target, allowed = 'UTH') {
                    const word = words.slice(start, start + width).join('');
                    const scores = score(word, offset);
                    const layers = [...allowed].filter(l => scores['UTH'.indexOf(l)] === target).join('');
                    if (layers) results.push({ id, offset, rule, position: start + 1, width, word, target, layers });
                }
                for (let j = left; j <= right; j++) {
                    record('CMW', j, 1, n);
                    record('CML', j, 1, letters);
                }
                if (n % 2) {
                    if (n >= 3) record('triplet', left - 1, 3, left - 1, 'U');
                    if (score(words[0], offset)[1] === n) record('opening', left, 1, left + 1, 'T');
                }
                for (let j = Math.max(0, left - 6); j <= right && j + 7 <= n; j++) {
                    record('seven', j, 7, letters, 'T');
                }
            }
        }
    }
    return results;
}

export function summary(rows) {
    return ['CMW','CML','triplet','seven','opening'].map(rule => [rule, ...[-2,-1,0,1,2].map(d =>
        new Set(rows.filter(r => r.rule === rule && r.offset === d).map(r => r.id)).size
    )]);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
    const rows = auditCentres();
    if (process.argv.includes('--json')) console.log(JSON.stringify(rows, null, 2));
    else {
        console.log('rule\t-2\t-1\t0\t1\t2');
        for (const row of summary(rows)) console.log(row.join('\t'));
    }
}
