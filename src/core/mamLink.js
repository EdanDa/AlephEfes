import editionUrl from '../data/mamFindings.json?url';
import { loadCorpusManifest, loadVerifiedCorpusFile } from './corpusData.js';
import { matchesMamSection, parseMamFindings } from './mamMap.js';

// Keep the edition separate from executable code. Failed loads can be retried
// without reloading the calculator or losing unsaved work in the tools.
let pending;
export function loadMamFindings() {
    if (!pending) {
        pending = Promise.all([loadCorpusManifest(), fetch(editionUrl).then(response => {
            if (!response.ok) throw new Error('Cannot load MAM findings');
            return response.json();
        })]).then(([manifest, data]) => ({
            map: parseMamFindings(data, manifest),
            books: manifest.divisions.flatMap(d => d.books),
        })).catch(error => {
            pending = null;
            throw error;
        });
    }
    return pending;
}

// Resolve the address against the published edition. A URL cannot supply a file path,
// a local finding, free text, or an unchecked section position.
export async function resolveMamLink(address) {
    if (!/^[A-Z0-9]+\.[a-z-]+-\d{4}\.\d{1,6}$/.test(address)) return null;
    const [mamKey, sectionId, pos] = address.split('.');
    const { map } = await loadMamFindings();
    const target = map.cards.get(mamKey)?.anchors.find(a => a.id === sectionId);
    const position = Number(pos);
    if (!target?.passages.some(p => p.n === position)) return null;
    const { book, ordinal } = target;
    const section = (await loadVerifiedCorpusFile(book.file)).sections[ordinal - 1];
    if (section?.id !== sectionId || !matchesMamSection(map, section)) return null;
    return { mamKey, sectionId, position, endPosition: position, bookSlug: book.slug, ordinal, endOrdinal: ordinal, published: true };
}
