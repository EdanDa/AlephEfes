// The private offline map embeds one JSON payload. Never mount or execute its HTML.
const DATA_TAG = '<script type="application/json" id="data">';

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

export function parseMamMap(html, manifest) {
    const start = html.indexOf(DATA_TAG);
    const end = html.indexOf('</script>', start + DATA_TAG.length);
    check(start >= 0 && end > start);
    const { edition, units, claims, edges } = JSON.parse(html.slice(start + DATA_TAG.length, end));
    check(Array.isArray(units) && units.length === manifest.statistics.sections);
    check(claims && typeof claims === 'object' && !Array.isArray(claims) && Array.isArray(edges));

    // Old exports mix working hypotheses and findings in the same collection.
    if (edition !== 'mam-reader-1') throw new Error('Reader edition required', { cause: 'edition' });
    const byId = new Map();
    const sections = [];
    for (const book of manifest.divisions.flatMap(division => division.books)) {
        for (let ordinal = 1; ordinal <= book.sections; ordinal++) {
            const unit = units[sections.length];
            const id = book.slug + '-' + String(ordinal).padStart(4, '0');
            check(unit?.id === id && typeof unit.text === 'string' && unit.text.length > 0);
            const section = { id, book, ordinal, index: sections.length, text: unit.text, keys: [] };
            sections.push(section);
            byId.set(id, section);
        }
    }

    const cards = new Map();
    for (const [key, claim] of Object.entries(claims)) {
        check(claim.key === key && key && Array.isArray(claim.units) && claim.units.length && claim.points);
        check(['title', 'body'].every(field => typeof claim[field] === 'string' && claim[field].trim()));
        check(new Set(claim.units).size === claim.units.length);
        const anchors = claim.units.map(index => {
            check(Number.isInteger(index) && sections[index]);
            const section = sections[index];
            const words = section.text.split(' ');
            const points = claim.points[index];
            check(Array.isArray(points) && points.length && points.every((n, i) =>
                Number.isInteger(n) && n > (points[i - 1] ?? 0) && n <= words.length));
            section.keys.push(key);
            const passages = points.map(n => ({
                n, before: words.slice(Math.max(0, n - 5), n - 1).join(' '),
                word: words[n - 1], after: words.slice(n, n + 4).join(' '),
            }));
            return { id: section.id, book: section.book, ordinal: section.ordinal, index, passages };
        });
        const search = searchText(claim.title, claim.body, anchors);
        cards.set(key, { key, title: claim.title, body: claim.body, anchors, search, links: [] });
    }
    for (const [a, b] of edges) {
        check(cards.has(a) && cards.has(b));
        cards.get(a).links.push(b);
        cards.get(b).links.push(a);
    }
    for (const unit of sections) unit.keys.sort((a, b) =>
        claims[a].points[unit.index][0] - claims[b].points[unit.index][0] ||
        claims[a].title.localeCompare(claims[b].title, 'he'));
    for (const card of cards.values()) card.links.sort((a, b) =>
        cards.get(a).anchors[0].index - cards.get(b).anchors[0].index);
    return { byId, cards };
}

export function matchesMamSection(map, section) {
    const unit = map.byId.get(section?.id);
    if (!unit) return false;
    if (unit.text !== undefined) return unit.text === section.calculationText;
    if (!unit.checks.length) return true;
    const words = section.calculationText.split(' ');
    return unit.checks.every(({ n, word, before, after }) => {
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
