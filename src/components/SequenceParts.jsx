import { useLayoutEffect, useRef, useState } from 'react';
import { coordinateSlots, coordinates, origins } from '../core/sequenceAnalysis.js';
import { t } from '../i18n/locale.js';

const shapes = ['▲', '■', '●'];
const layers = ['יחידות', 'עשרות', 'מאות'];

export function usePanelWidth() {
    const ref = useRef(null);
    const [width, setWidth] = useState(0);
    useLayoutEffect(() => {
        const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
        observer.observe(ref.current);
        return () => observer.disconnect();
    }, []);
    return [ref, width];
}

export function Choices({ label, choices, value, onChange }) {
    return <div className="seq-choices" role="group" aria-label={t(label)}>
        {choices.map(([id, title]) => <button type="button" key={id} aria-pressed={id === value}
            onClick={() => onChange(id)}>{t(title)}</button>)}
    </div>;
}

export function ModeHeading({ overview = false }) {
    return <div className={'seq-nine seq-heading' + (overview ? ' seq-overview' : '')} dir="rtl">
        <div className="seq-name">{overview && <small>#</small>}<b>{t('כתיב')}</b>
            {overview && <small className="seq-letters">{t('אותיות')}</small>}</div>
        {origins.map(origin => <div key={origin}>
            <bdo dir="ltr">א={origin}</bdo>
            <div className="seq-triplet">{layers.map((layer, i) =>
                <span key={i} title={t(layer)} aria-label={t(layer)}>{shapes[i]} <bdi>{'UTH'[i]}</bdi></span>)}</div>
        </div>)}
    </div>;
}

export function Triplets({ render }) {
    return origins.map((origin, group) => <div key={origin} className="seq-triplet">
        {[0, 1, 2].map(i => render(group * 3 + i))}
    </div>);
}

export function LinkKey() {
    return <div className="seq-key">
        <span><i className="seq-solid" />{t('באותו מיפוי')}</span>
        <span><i className="seq-dash" />{t('בין מיפויים')}</span>
    </div>;
}

export function MarkedWord({ word, letter }) {
    return <bdi dir="rtl" lang="he">{letter < 0 ? word : <>
        {word.slice(0, letter)}<u>{word[letter]}</u>{word.slice(letter + 1)}
    </>}</bdi>;
}

function Fact({ form, value, label, kind }) {
    const slots = coordinateSlots(form.values, value);
    return <div className={'seq-fact ' + (slots.length ? kind : '')}>
        <span>{t(label)} <bdi dir="ltr">{kind === 'seq-step' && value > 0 ? '+' : ''}{value}</bdi></span>
        <small title={slots.map(i => coordinates[i]).join(', ')}>{slots.length ? origins.map((origin, k) => {
            const marks = layers.map((_, i) => slots.includes(3 * k + i) ? shapes[i] : '').join('');
            return marks && <span key={origin}><bdo dir="ltr">א={origin}</bdo> {marks}</span>;
        }) : '—'}</small>
    </div>;
}

export function LetterPath({ from, to, distance, base, select }) {
    const letter = from.first + distance - to.first;
    return <div className="seq-path" dir="rtl">
        <button type="button" onClick={() => select(from, distance)} className="seq-path-word">{from.form.word}</button>
        <Fact form={from.form} value={from.i + base} label="מיקום מילה" kind="seq-pos" />
        <Fact form={from.form} value={from.first + base} label="אות פתיחה" kind="seq-start" />
        <Fact form={from.form} value={distance} label="מרחק באותיות" kind="seq-step" />
        <Fact form={from.form} value={from.first + distance + base} kind="seq-end"
            label={from.first + distance === to.last ? 'אות סיום' : 'אות יעד'} />
        <button type="button" className="seq-path-word" onClick={() => select(to)}>
            <MarkedWord word={to.form.word} letter={letter} />
            {to.form.word === 'ה' + from.form.word && <small>ה + {from.form.word}</small>}
        </button>
    </div>;
}
