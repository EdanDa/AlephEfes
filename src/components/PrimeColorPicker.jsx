import { t } from '../i18n/locale.js';
import React, { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { COLOR_PALETTE, PRIME_COLOR_HEX } from '../core/analysisCore.js';
import { useAnchoredPopup } from '../hooks/useAnchoredPopup.js';

export default forwardRef(function PrimeColorPicker({ color, onChange, anchor }, ref) {
    const panel = useRef(null), timer = useRef(null), pinned = useRef(false);
    const [open, setOpen] = useState(false);
    useAnchoredPopup(open, anchor, panel, setOpen);
    const colors = ['yellow', ...Object.keys(COLOR_PALETTE).filter((key) => key !== 'yellow')];
    const cancelClose = () => clearTimeout(timer.current);
    const close = (restoreFocus = false) => {
        cancelClose(); pinned.current = false; setOpen(false);
        if (restoreFocus) anchor.current?.focus({ preventScroll: true });
    };
    const show = (focus = false) => {
        cancelClose();
        pinned.current = focus;
        if (focus) anchor.current?.scrollIntoView({ block: 'nearest', behavior: 'instant' });
        setOpen(true);
        if (focus) requestAnimationFrame(() => panel.current?.querySelector('button')?.focus({ preventScroll: true }));
    };
    const leave = () => { if (!pinned.current) timer.current = setTimeout(() => close(), 500); };
    useImperativeHandle(ref, () => ({ show, leave }));
    useEffect(() => () => clearTimeout(timer.current), []);
    useEffect(() => {
        if (!open) return;
        const outside = (event) => { if (!anchor.current?.contains(event.target) && !panel.current?.contains(event.target)) close(); };
        const escape = (event) => { if (event.key === 'Escape') { event.preventDefault(); close(panel.current?.contains(document.activeElement)); } };
        document.addEventListener('pointerdown', outside);
        document.addEventListener('keydown', escape);
        return () => { document.removeEventListener('pointerdown', outside); document.removeEventListener('keydown', escape); };
    }, [open]);
    const keyboard = (event) => {
        const buttons = [...panel.current.querySelectorAll('button')], index = buttons.indexOf(document.activeElement);
        if (['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp', 'Home', 'End'].includes(event.key)) {
            event.preventDefault();
            const next = event.key === 'Home' ? 0 : event.key === 'End' ? buttons.length - 1 : (index + (['ArrowRight', 'ArrowDown'].includes(event.key) ? 1 : -1) + buttons.length) % buttons.length;
            buttons[next].focus();
        } else if (event.key === 'Tab' && (event.shiftKey ? index === 0 : index === buttons.length - 1)) { event.preventDefault(); close(true); }
    };
    return open ? createPortal(<div id="prime-color-flower" ref={panel} role="group" aria-label={t("צבעי הראשוניים")} className="app-color-picker" onMouseEnter={cancelClose} onMouseLeave={leave} onFocusCapture={() => { cancelClose(); pinned.current = true; }} onKeyDown={keyboard}>
            <div className="app-color-petals">{colors.map((key, index) => {
                const angle = 2 * Math.PI / (colors.length - 1) * (index - 1) - Math.PI / 2;
                return <button key={key} type="button" aria-label={t`צבע ${t(COLOR_PALETTE[key].name)}`} aria-pressed={color === key} className="app-color-petal" style={{ background: key === 'yellow' ? '#facc15' : PRIME_COLOR_HEX[key], top: `calc(50% + ${index ? 31 * Math.sin(angle) : 0}px)`, left: `calc(50% + ${index ? 31 * Math.cos(angle) : 0}px)` }} onClick={() => { onChange(key); close(true); }} />;
            })}</div>
        </div>, document.body) : null;
});
