import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { detailBlocks } from '../core/detailRows.js';
import HebrewInput from './HebrewInput.jsx';
import useLanguage from '../i18n/LanguageContext.jsx';
import { t } from '../i18n/locale.js';
import './detailStream.css';

// The browser lays out the document in normal flow. Each offscreen block keeps
// its last measured height, including changes to expanded rows and wrapped text.
function Block({ block, registry, table, children }) {
    const ref = useRef(null);
    const [live, setLive] = useState(block.start === 0);
    useLayoutEffect(() => {
        const node = ref.current;
        registry.set(node, { block, setLive });
        return () => { registry.delete(node); };
    }, [block, registry]);
    const size = live ? undefined : { height: block.height ?? (block.end - block.start) * (table ? 54 : 110) };
    if (table) return <tbody ref={ref} role={live ? 'rowgroup' : 'presentation'} aria-hidden={!live || undefined}
        className={live ? undefined : 'detail-table-spacer'} style={size}>{live && children()}</tbody>;
    return <div ref={ref} className="detail-line-block" style={size}>{live && children()}</div>;
}

function Jump({ items, label, locate, reveal, kind }) {
    const [query, setQuery] = useState('');
    const [message, setMessage] = useState('');
    const last = useRef(-1);
    const submit = event => {
        event.preventDefault();
        if (!query) return;
        const number = /^\d+$/.test(query) ? Number(query) : null;
        for (let n = 1; n <= items.length; n++) {
            const index = (last.current + n) % items.length;
            const [position, text] = locate(items[index], index);
            if (number === null ? text.includes(query) : number === position) {
                last.current = index;
                setMessage('');
                reveal(index);
                return;
            }
        }
        setMessage(t('לא נמצאה התאמה'));
    };
    return <form className="detail-jump" onSubmit={submit}>
        <HebrewInput kind={kind} type="search" aria-label={t(label)} placeholder={t(label)}
            value={query} onValueChange={value => { setQuery(value); last.current = -1; setMessage(''); }} />
        <button type="submit">{t('עבור')}</button>
        {message && <span role="status">{message}</span>}
    </form>;
}

function WindowedDetails({ items, byLine, table, label, locate, children, kind = 'wordOrNumber' }) {
    const blocks = useMemo(() => detailBlocks(items.length, byLine, items), [items, byLine]);
    const registry = useMemo(() => new Map(), []);
    useLayoutEffect(() => {
        const observer = new IntersectionObserver(entries => {
            const changes = [];
            let anchor;
            for (const entry of entries) {
                const node = entry.target;
                const handle = registry.get(node);
                if (!handle) continue;
                handle.near = entry.isIntersecting;
                if (entry.isIntersecting === node.hasChildNodes() || node.contains(document.activeElement)) continue;
                if (entry.isIntersecting && entry.boundingClientRect.bottom <= 0 &&
                    (!anchor || entry.boundingClientRect.bottom > anchor.boundingClientRect.bottom)) anchor = entry;
                if (!entry.isIntersecting) handle.block.height = node.getBoundingClientRect().height;
                changes.push(handle);
            }
            if (!changes.length) return;
            // Keep the same text under the pointer when scrolling back into an
            // estimated region, including when dragging straight to the end.
            const atEnd = document.documentElement.scrollHeight - innerHeight - scrollY < 2;
            const before = anchor?.target.getBoundingClientRect().bottom;
            flushSync(() => changes.forEach(handle => handle.setLive(handle.near)));
            if (atEnd) window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' });
            else if (anchor) {
                const delta = anchor.target.getBoundingClientRect().bottom - before;
                if (Math.abs(delta) >= 1) window.scrollBy({ top: delta, behavior: 'instant' });
            }
        }, { rootMargin: '900px 0px' });
        const blur = event => {
            const handle = registry.get(event.currentTarget);
            if (!handle || handle.near !== false || event.currentTarget.contains(event.relatedTarget)) return;
            handle.block.height = event.currentTarget.getBoundingClientRect().height;
            handle.setLive(false);
        };
        const nodes = [...registry.keys()];
        for (const node of nodes) {
            node.addEventListener('focusout', blur);
            observer.observe(node);
        }
        return () => {
            observer.disconnect();
            for (const node of nodes) node.removeEventListener('focusout', blur);
        };
    }, [registry, blocks]);
    const reveal = index => {
        for (const [node, { block, setLive }] of registry) {
            if (index < block.start || index >= block.end) continue;
            flushSync(() => setLive(true));
            const item = node.children[index - block.start];
            item.scrollIntoView({ block: 'start', behavior: 'instant' });
            item.querySelector('button')?.focus({ preventScroll: true });
            break;
        }
    };
    const content = blocks.map(block =>
        <Block key={block.start} registry={registry} block={block} table={table}>
            {() => items.slice(block.start, block.end).map((item, i) => children(item, block.start + i))}
        </Block>);
    return <div className="detail-stream">
        <Jump items={items} label={label} locate={locate} reveal={reveal} kind={kind} />
        {table ? table(content) : content}
    </div>;
}

export default function DetailStream({ threshold = 100, ...props }) {
    useLanguage();
    const { items, table, children, byLine } = props;
    const heavy = byLine && items.length > 1 && items.length <= threshold &&
        items.reduce((sum, i) => sum + byLine[i].length, 0) > 800;
    if ((items.length > threshold || heavy) && typeof IntersectionObserver !== 'undefined') {
        return <WindowedDetails {...props} />;
    }
    const content = items.map(children);
    return table ? table(<tbody role="rowgroup">{content}</tbody>) : content;
}
