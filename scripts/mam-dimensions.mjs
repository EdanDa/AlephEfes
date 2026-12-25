// Tiny public companion to the book files, in manifest and section order.
import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';
import { centreSpan } from '../src/core/mamCentreSpans.js';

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
    return { revision: manifest.contentHash, counts, spans, why, halves, adjacent };
}
if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
    writeFileSync(output, JSON.stringify(dimensions()) + '\n');
}
