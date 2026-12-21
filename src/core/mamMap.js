function check(ok) {
    if (!ok) throw new Error('Invalid MAM map');
}

function searchText(title, body, anchors) {
    return [title, body, ...anchors.map(a => a.book.name + ' ' + a.ordinal),
        ...anchors.flatMap(a => a.passages.map(p => p.word))].join(' ');
}

// The bundled edition only carries excerpts. Section IDs and book names come
// from the same verified corpus that the reader uses for navigation.
export function parseMamFindings(data, manifest) {
    check(data?.edition === 'mam-findings-1' && Array.isArray(data.items));
    check(typeof manifest.contentHash === 'string' && data.revision === manifest.contentHash);
    const byId = new Map();
    for (const book of manifest.divisions.flatMap(d => d.books)) {
        for (let ordinal = 1; ordinal <= book.sections; ordinal++) {
            const id = book.slug + '-' + String(ordinal).padStart(4, '0');
            byId.set(id, { id, book, ordinal, index: byId.size, keys: [], checks: [] });
        }
    }
    const cards = new Map();
    for (const { key, title, body, anchors, links } of data.items) {
        check([key, title, body].every(s => typeof s === 'string' && s.trim()) && !cards.has(key));
        check(Array.isArray(anchors) && anchors.length && Array.isArray(links));
        const entries = anchors.map(({ id, passages }) => {
            const section = byId.get(id);
            check(section && !section.keys.includes(key) && Array.isArray(passages) && passages.length);
            for (const [i, p] of passages.entries()) {
                check(Number.isInteger(p.n) && p.n > (passages[i - 1]?.n ?? 0));
                check(typeof p.word === 'string' && /^[א-ת]+$/u.test(p.word));
                check(typeof p.before === 'string' && typeof p.after === 'string');
            }
            section.keys.push(key);
            section.checks.push(...passages);
            return { id, book: section.book, ordinal: section.ordinal, index: section.index, passages };
        });
        cards.set(key, { key, title, body, anchors: entries, links, search: searchText(title, body, entries) });
    }
    for (const card of cards.values()) {
        check(card.links.every(k => cards.has(k) && k !== card.key));
    }
    for (const unit of byId.values()) {
        const first = key => cards.get(key).anchors.find(a => a.id === unit.id).passages[0].n;
        unit.keys.sort((a, b) => first(a) - first(b) || cards.get(a).title.localeCompare(cards.get(b).title, 'he'));
    }
    return { byId, cards, published: true };
}

export function matchesMamSection(map, section) {
    const unit = map.byId.get(section?.id);
    if (!unit) return false;
    if (!unit.checks.length) return true;
    const words = section.calculationText.split(' ');
    return unit.checks.every(({ n, word, before, after, back, first, length, letters }) => {
        if (length !== undefined && (length !== words.length || letters !== section.calculationText.length - words.length + 1 ||
            back !== words.length - n + 1 || first !== words.slice(0, n - 1).join('').length + 1)) return false;
        if (words[n - 1] !== word) return false;
        const start = n - 1 - (before ? before.split(' ').length : 0);
        const end = n + (after ? after.split(' ').length : 0);
        return start >= 0 && words.slice(start, n - 1).join(' ') === before && words.slice(n, end).join(' ') === after;
    });
}

// A shared section ID alone is not enough to attach findings to a different ketiv.
export function selectionFindings(map, selection) {
    const keys = new Set();
    for (const section of selection.sections) {
        if (!matchesMamSection(map, section)) return null;
        for (const key of map.byId.get(section.id).keys) keys.add(key);
    }
    return [...keys];
}
