// Tiny public companion to the book files, in manifest and section order.
import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';
import { centreSpan } from '../src/core/mamCentreSpans.js';

const corpus = name => JSON.parse(readFileSync(new URL('../public/corpus/' + name, import.meta.url), 'utf8'));
export const output = new URL('../src/data/mamDimensions.json', import.meta.url);
export function dimensions() {
    const manifest = corpus('manifest.json');
    const counts = [];
    const spans = [];
    for (const book of manifest.divisions.flatMap(d => d.books)) {
        const { sections } = corpus(book.file);
        assert.equal(sections.length, book.sections);
        sections.forEach(({ id, calculationText: text, wordCount }, index) => {
            assert.equal(id, book.slug + '-' + String(index + 1).padStart(4, '0'));
            assert.match(text, /^[א-ת]+(?: [א-ת]+)*$/u);
            assert.equal(wordCount, text.split(' ').length);
            counts.push([wordCount, text.length - wordCount + 1]);
            if (centreSpan(text)) spans.push(id);
        });
    }
    return { revision: manifest.contentHash, counts, spans };
}
if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
    writeFileSync(output, JSON.stringify(dimensions()) + '\n');
}
