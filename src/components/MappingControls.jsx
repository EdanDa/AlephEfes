import { useRef, useState } from 'react';
import { MAX_ORIGIN, MIN_ORIGIN, modeForOrigin, modeLabel, modeStarts, rtlModeOrder } from '../core/analysisModes.js';
import { t } from '../i18n/locale.js';
import './mappingControls.css';

export default function MappingControls({ mode, onChange }) {
    const [open, setOpen] = useState(false);
    const origin = modeStarts[mode];
    const custom = !rtlModeOrder.includes(mode);
    return <div className="mapping-controls" dir="ltr">
        <div className="app-mode-toggle" dir="rtl" role="group" aria-label={t('מצב חישוב')}>
            {rtlModeOrder.map(option => <button type="button" key={option} aria-pressed={mode === option}
                onClick={() => onChange(option)}><bdo dir="ltr">{modeLabel(option)}</bdo></button>)}
        </div>
        <button type="button" className="mapping-expand" aria-label={t('הזזת המיפוי')} title={t('הזזת המיפוי')}
            aria-expanded={open} aria-controls="mapping-range" data-custom={custom || undefined} onClick={() => setOpen(!open)}>
            <bdo dir="ltr">{custom ? modeLabel(mode) : `±${MAX_ORIGIN}`}</bdo>
        </button>
        {open && <OriginSlider origin={origin} onChange={onChange} />}
    </div>;
}

// Keep the thumb responsive while dragging over long texts. Commit on release.
function OriginSlider({ origin, onChange }) {
    const [draft, setDraft] = useState(null);
    const dragging = useRef(false);
    const preview = draft ?? origin;
    const commit = value => {
        dragging.current = false;
        setDraft(null);
        if (value !== origin) onChange(modeForOrigin(value));
    };
    return <div id="mapping-range">
        <label htmlFor="alphabet-origin">{t('הזזת המיפוי')}</label>
        <output htmlFor="alphabet-origin"><bdo dir="ltr">{modeLabel(modeForOrigin(preview))}</bdo></output>
        <div className="mapping-slider">
            <button type="button" disabled={origin === MIN_ORIGIN} aria-label={t('הקטן את ערך א באחד')} onClick={() => commit(origin - 1)}>−</button>
            <div><input id="alphabet-origin" type="range" min={MIN_ORIGIN} max={MAX_ORIGIN} step="1" value={preview}
                aria-valuetext={modeLabel(modeForOrigin(preview))}
                onPointerDown={() => { dragging.current = true; }}
                onChange={e => dragging.current ? setDraft(e.target.valueAsNumber) : commit(e.target.valueAsNumber)}
                onPointerUp={e => commit(e.currentTarget.valueAsNumber)}
                onPointerCancel={() => commit(origin)}
                onBlur={e => commit(e.currentTarget.valueAsNumber)} />
                <div className="mapping-limits" aria-hidden="true"><span>{MIN_ORIGIN}</span><span>0</span><span>+{MAX_ORIGIN}</span></div>
            </div>
            <button type="button" disabled={origin === MAX_ORIGIN} aria-label={t('הגדל את ערך א באחד')} onClick={() => commit(origin + 1)}>+</button>
        </div>
    </div>;
}
