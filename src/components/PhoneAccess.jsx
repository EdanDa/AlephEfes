import { useEffect, useRef, useState } from 'react';
import { t } from '../i18n/locale.js';

// One live connection per browser origin, including when several tabs are open.
// Closing the last tab releases it without relying on background timer frequency.
export function watchDesktopTabs() {
    let owner;
    function release() {
        owner?.abort();
        owner = null;
    }
    function acquire() {
        if (owner) return;
        owner = new AbortController();
        const { signal } = owner;
        const hold = () => new Promise(resolve => {
            if (signal.aborted) return resolve();
            const events = new EventSource('/_desktop/events');
            signal.addEventListener('abort', () => { events.close(); resolve(); }, { once: true });
        });
        if (navigator.locks) navigator.locks.request('aleph-efes-desktop', { signal }, hold)
            .catch(error => { if (error.name !== 'AbortError') hold(); });
        else hold();
    }
    acquire();
    window.addEventListener('pagehide', release);
    window.addEventListener('pageshow', acquire);
    return () => {
        release();
        window.removeEventListener('pagehide', release);
        window.removeEventListener('pageshow', acquire);
    };
}

export default function PhoneAccess() {
    const [available, setAvailable] = useState(false);
    const [state, setState] = useState(null);
    const [address, setAddress] = useState('');
    const [busy, setBusy] = useState(false);
    const [failed, setFailed] = useState(false);
    const menu = useRef(null);
    useEffect(() => {
        let cancelled = false, stop;
        fetch('/', { method: 'HEAD' }).then(response => {
            if (cancelled || response.headers.get('X-Aleph-Efes-Desktop') !== '1') return;
            stop = watchDesktopTabs();
            setAvailable(true);
        }).catch(() => {});
        return () => { cancelled = true; stop?.(); };
    }, []);

    useEffect(() => {
        if (!available) return;
        const dismissOutside = event => {
            if (menu.current?.open && !menu.current.contains(event.target)) menu.current.open = false;
        };
        document.addEventListener('pointerdown', dismissOutside);
        document.addEventListener('focusin', dismissOutside);
        return () => {
            document.removeEventListener('pointerdown', dismissOutside);
            document.removeEventListener('focusin', dismissOutside);
        };
    }, [available]);

    async function update(change = false) {
        setBusy(true);
        setFailed(false);
        try {
            const response = await fetch('/_desktop/wifi', change ? {
                method: 'POST', headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ address: state.url ? null : address }),
            } : {});
            if (!response.ok) throw new Error();
            const result = await response.json();
            setState(result);
            setAddress(previous => result.addresses.includes(previous) ? previous : result.addresses[0] || '');
        } catch { setFailed(true); }
        finally { setBusy(false); }
    }
    if (!available) return null;
    return <details ref={menu} className="app-phone-access" onToggle={event => { if (event.currentTarget.open) update(); }}
        onKeyDown={event => { if (event.key === 'Escape') { event.currentTarget.open = false; event.currentTarget.querySelector('summary').focus(); } }}>
        <summary title={t('גישה מהטלפון')} aria-label={t('גישה מהטלפון')}>
            <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><rect x="6" y="2" width="12" height="20" rx="3"/><path d="M10 18h4"/></svg>
        </summary>
        <div className="app-phone-options">
            <strong>{t('גישה מהטלפון')}</strong>
            {state && <>
                {!state.url && state.addresses.length > 0 && <p>{t('פתחו את המחשבון בטלפון המחובר לאותה רשת אלחוטית.')}</p>}
                {state.addresses.length > 1 && !state.url && <select aria-label={t('רשת מקומית')} value={address} onChange={e => setAddress(e.target.value)}>
                    {state.addresses.map(ip => <option key={ip}>{ip}</option>)}
                </select>}
                {state.url && <p>{t('פתחו בטלפון המחובר לאותה רשת:')} <bdi dir="ltr">{state.url}</bdi></p>}
                {(!state.url && !state.addresses.length) && <p>{t('חברו את המחשב והטלפון לאותה רשת אלחוטית.')}</p>}
                <button type="button" disabled={busy || (!state.url && !address)} onClick={() => update(true)}>
                    {state.url ? t('הפסקת השיתוף') : t('שיתוף ברשת המקומית')}
                </button>
            </>}
            {failed && <p role="alert">{t('לא ניתן לגשת לרשת. סגרו ופתחו את התפריט כדי לנסות שוב.')}</p>}
        </div>
    </details>;
}
