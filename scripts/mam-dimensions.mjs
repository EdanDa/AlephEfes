// Tiny public companion to the book files, in manifest and section order.
import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';
import { centreSpan } from '../src/core/mamCentreSpans.js';
import { buildLetterTable } from '../src/core/analysisCore.js';
import { modeForOrigin } from '../src/core/analysisModes.js';

const origins = [-2,-1,0,1,2];
const tables = origins.map(n => buildLetterTable(modeForOrigin(n)));
const cache = new Map();
function values(word) {
    if (!cache.has(word)) {
        const totals = tables.map(table => ['u','t','h'].map(axis =>
            [...word].reduce((sum, letter) => sum + table.get(letter)[axis], 0)));
        const bag = [...word].map(ch => tables[2].get(ch).u).sort((a,b) => a-b).join('.');
        cache.set(word, { totals, bag });
    }
    return cache.get(word);
}

// Only the section index is zero-based. All reported word positions count from 1.
function measure({ words, letters }, index, { tails, widths, orders, ends }) {
    const n = words.length;
    const u = [], th = [];
    const previous = new Map();
    let start = n, length = 0;
    while (start && length < 15) length += words[--start].length;
    if (length === 15) tails.push([index, n-start, words.slice(start).join(' ')]);
    words.forEach((word, i) => {
        const { totals, bag } = values(word);
        totals.forEach(([u,t,h],m) => {
            if (u !== n-i || (t !== i+1 && h !== i+1)) return;
            const next = words[i+1] ?? '';
            const sum = next ? u + values(next).totals[m][0] : null;
            ends[origins[m]].push([index,i+1,word,next,sum,(t === i+1 ? 'T' : '') + (h === i+1 ? 'H' : '')]);
        });
        if (totals[3][0] === n) u.push([i+1,word]);
        const layer = (totals[2][1] === letters ? 'T' : '') + (totals[2][2] === letters ? 'H' : '');
        if (layer) th.push([i+1,word,layer]);
        if (!previous.has(bag)) previous.set(bag, []);
        const earlier = previous.get(bag);
        for (const j of earlier) {
            if (words[j] === word) continue;
            totals.forEach((row, m) => {
                const axes = ['U','T','H'].filter((_, k) => 2 * row[k] === i-j).join('');
                if (axes) orders[origins[m]].push([index, j+1, words[j], i+1, word, axes]);
            });
        }
        earlier.push(i);
    });
    if (u.length && th.length) widths.push([index,u,th]);
}

const corpus = name => JSON.parse(readFileSync(new URL('../public/corpus/' + name, import.meta.url), 'utf8'));
export const output = new URL('../src/data/mamDimensions.json', import.meta.url);
// The two pairs end at the same letter offset. Only the first section is bisected.
function endingPair(section, end) {
    let pos = 0;
    for (let i = 0; i < section.words.length; i++) {
        pos += section.words[i].length;
        if (pos > end) break;
        if (pos === end && i > 0) return pair(section, i, pos);
    }
    return null;
}

function pair({ id, words }, i, end) {
    return { id, first: i, left: words[i-1], right: words[i], end };
}

export function dimensions() {
    const manifest = corpus('manifest.json');
    const counts = [];
    const spans = [];
    const why = [];
    const halves = [];
    const groups = () => Object.fromEntries(origins.map(n => [n, []]));
    const extra = { tails: [], widths: [], orders: groups(), ends: groups() };
    let adjacent = 0;
    for (const book of manifest.divisions.flatMap(d => d.books)) {
        const { sections } = corpus(book.file);
        assert.equal(sections.length, book.sections);
        let previous;
        sections.forEach(({ id, calculationText: text, wordCount }, index) => {
            assert.equal(id, book.slug + '-' + String(index + 1).padStart(4, '0'));
            assert.match(text, /^[א-ת]+(?: [א-ת]+)*$/u);
            assert.equal(wordCount, text.split(' ').length);
            counts.push([wordCount, text.length - wordCount + 1]);
            if (centreSpan(text)) spans.push(id);
            const current = { id, words: text.split(' '), letters: text.length - wordCount + 1 };
            measure(current, counts.length - 1, extra);
            let end = 0;
            current.words.forEach((word, i) => {
                end += word.length;
                if (current.words[i-1] === 'למה') why.push(pair(current, i, end));
            });
            if (previous) {
                adjacent++;
                const half = previous.letters / 2;
                if (Number.isInteger(half) && current.letters >= half) {
                    const a = endingPair(previous, half);
                    const b = a && endingPair(current, half);
                    if (b) halves.push([a, b]);
                }
            }
            previous = current;
        });
    }
    return { revision: manifest.contentHash, counts, spans, why, halves, adjacent, ...extra };
}
if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
    writeFileSync(output, JSON.stringify(dimensions()) + '\n');
}
