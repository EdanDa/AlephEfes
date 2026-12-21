import { useEffect, useSyncExternalStore } from 'react';
import { parseMamMap } from '../core/mamMap.js';

// The reader remounts for each search result. Keep the parsed map in tab memory.
// Only the user's read-only file handle can be remembered between visits.
const empty = { map: null, handle: null, error: null };
let state = empty;
let initialized = false;
let operation = 0;
let reading = false;
const subscribers = new Set();
function subscribe(listener) {
    subscribers.add(listener);
    return () => subscribers.delete(listener);
}
function snapshot() { return state; }
function update(fields) {
    state = { ...state, ...fields };
    subscribers.forEach(listener => listener());
}

function savedHandle(value = undefined) {
    return new Promise((resolve, reject) => {
        const open = indexedDB.open('aleph-efes-local-map', 1);
        open.onupgradeneeded = () => open.result.createObjectStore('files');
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
            const db = open.result;
            try {
                const tx = db.transaction('files', value === undefined ? 'readonly' : 'readwrite');
                const store = tx.objectStore('files');
                const request = value === undefined ? store.get('map')
                    : value === null ? store.delete('map') : store.put(value, 'map');
                tx.oncomplete = () => resolve(request.result);
                tx.onabort = () => reject(tx.error);
            } catch (error) {
                reject(error);
            } finally {
                db.close();
            }
        };
    });
}

async function readMap(manifest, handle, { file, remember = false, force = false } = {}) {
    if (!force && (reading || handle !== state.handle)) return;
    const id = ++operation;
    reading = true;
    try {
        const source = file || await handle.getFile();
        if (id !== operation) return;
        const { lastModified, size } = source;
        if (!force && !state.error && lastModified === state.lastModified && size === state.size) return;
        const html = await source.text();
        if (id !== operation) return;
        const map = parseMamMap(html, manifest);
        const replaceSaved = remember || (file && state.handle);
        update({ map, handle, lastModified, size, error: null, needsAccess: false,
            sessionOnly: handle === state.handle && !remember && state.sessionOnly });
        if (replaceSaved) {
            try {
                await savedHandle(handle);
            } catch {
                if (id === operation) update(handle ? { sessionOnly: true } : { error: 'forget' });
            }
        }
    } catch (error) {
        if (id !== operation) return;
        // A notebook rebuild may still be writing. Leave the last good snapshot in place.
        if (error.name === 'NotAllowedError' && handle === state.handle) update({ needsAccess: true });
        else update({ error: error.cause === 'edition' ? 'edition' : 'read' });
    } finally {
        if (id === operation) reading = false;
    }
}

async function restore() {
    if (initialized) return;
    initialized = true;
    const id = operation;
    const handle = await savedHandle().catch(() => null);
    if (!handle || id !== operation) return;
    const granted = !handle.queryPermission || await handle.queryPermission().catch(() => 'denied') === 'granted';
    if (id !== operation) return;
    update({ handle, needsAccess: !granted });
}

async function disconnect() {
    const id = ++operation;
    reading = false;
    const forget = state.handle || state.error === 'forget';
    state = empty;
    update({});
    if (!forget) return;
    try {
        await savedHandle(null);
    } catch {
        if (id === operation) update({ error: 'forget' });
    }
}

export default function useMamFile(manifest) {
    const current = useSyncExternalStore(subscribe, snapshot);
    const { handle, needsAccess } = current;
    useEffect(() => { void restore(); }, []);
    useEffect(() => {
        if (!handle || needsAccess) return;
        const check = () => {
            if (!document.hidden) void readMap(manifest, handle);
        };
        check();
        window.addEventListener('focus', check);
        document.addEventListener('visibilitychange', check);
        const timer = setInterval(check, 15000);
        return () => {
            window.removeEventListener('focus', check);
            document.removeEventListener('visibilitychange', check);
            clearInterval(timer);
        };
    }, [handle, needsAccess, manifest]);

    async function connect(input) {
        if (!window.showOpenFilePicker) return input.click();
        try {
            const [picked] = await window.showOpenFilePicker({
                types: [{ description: 'MAM.html', accept: { 'text/html': ['.html'] } }],
                multiple: false,
            });
            await readMap(manifest, picked, { remember: true, force: true });
        } catch (error) {
            if (error.name !== 'AbortError') input.click();
        }
    }

    async function refresh() {
        if (needsAccess && handle.requestPermission) {
            const permission = await handle.requestPermission().catch(() => 'denied');
            if (permission !== 'granted' || state.handle !== handle) return;
        }
        await readMap(manifest, handle, { force: true });
    }

    return { ...current, connect, disconnect, refresh,
        importFile: file => readMap(manifest, null, { file, force: true }) };
}
