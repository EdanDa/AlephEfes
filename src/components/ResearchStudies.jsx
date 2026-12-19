import { referenceModes, modeLabel } from '../core/analysisModes.js';
import { Fragment, useEffect, useState } from 'react';
import { computeCoreResults } from '../core/analysisCore.js';
import { loadResearchBook } from '../core/corpusResearch.js';
import { researchStudies } from '../core/researchStudies.js';
import { getLanguage, t } from '../i18n/locale.js';

function Evidence({ study }) {
    const [books, setBooks] = useState(null);
    const [failed, setFailed] = useState(false);
    const [attempt, setAttempt] = useState(0);
    useEffect(() => {
        let active = true;
        const slugs = [...new Set(study.excerpts.map(row => row.book))];
        Promise.all(slugs.map(slug => loadResearchBook(slug))).then(loaded => {
            if (active) setBooks(new Map(loaded.map(book => [book.book.slug, book])));
        }).catch(() => { if (active) setFailed(true); });
        return () => { active = false; };
    }, [study, attempt]);
    if (failed) return <p role="alert">{t('טעינת הקטעים נכשלה.')} <button type="button" onClick={() => {
        setFailed(false);
        setAttempt(attempt + 1);
    }}>{t('נסה שוב')}</button></p>;
    if (!books) return <p role="status">{t('טוען קטעים…')}</p>;
    return <ul className="study-witnesses">{study.excerpts.map(({ book, section, from, to, reference, highlight }) => {
        const loaded = books.get(book);
        const source = loaded.data.sections[section - 1];
        const words = source.calculationText.split(' ');
        const label = source.locators.start.subBook || loaded.book.name;
        return <li key={source.id + '-' + from}>
            <strong>{t(label)} <bdi dir="ltr">{reference}</bdi></strong>
            <span className="study-location">{t('פרשיה {0} · מילים {1}–{2} מתוך {3}', section, from, to, words.length)}</span>
            <blockquote dir="rtl" lang="he">{words.slice(from - 1, to).map((word, index) => <Fragment key={index}>{index > 0 && ' '}{highlight.includes(from + index) ? <mark>{word}</mark> : word}</Fragment>)}</blockquote>
        </li>;
    })}</ul>;
}

function Values({ forms }) {
    const words = forms.join(' ');
    const mappings = referenceModes.map(mode => computeCoreResults(words, mode).lines[0].words);
    return <table className="study-values"><caption>{t('ערכי הכתיב לפי הסדר: יחידות, עשרות, מאות')}</caption>
        <thead><tr><th scope="col">{t('כתיב')}</th>{referenceModes.map(mode => <th scope="col" key={mode}><bdo dir="ltr">{modeLabel(mode)}</bdo></th>)}</tr></thead>
        <tbody>{forms.map((word, index) => <tr key={word}><th scope="row" lang="he">{word}</th>{mappings.map((rows, mode) => {
            const { units, tens, hundreds } = rows[index];
            return <td key={mode}><bdi dir="ltr">{units} · {tens} · {hundreds}</bdi></td>;
        })}</tr>)}</tbody>
    </table>;
}

export default function ResearchStudies({ onEveRule }) {
    const [id, setId] = useState(researchStudies[0].id);
    const study = researchStudies.find(entry => entry.id === id);
    const locale = getLanguage() === 'en' ? 1 : 0;
    return <div className="research-studies">
        <label>{t('מקרה בוחן')}<select value={id} onChange={event => setId(event.target.value)}>
            {researchStudies.map(entry => <option key={entry.id} value={entry.id}>{entry.title[locale]}</option>)}
        </select></label>
        <p>{study.reading[locale]}</p>
        {study.forms.length > 0 && <Values forms={study.forms} />}
        <Evidence key={id} study={study} />
        {study.control && <details className="study-control"><summary>{t('בדיקת השוואה בכל המקרא')}</summary><p>{study.control[locale]}</p></details>}
        {id === 'eve' && <button type="button" onClick={onEveRule}>{t('פתיחת הנוסחה של מקרה חוה')}</button>}
    </div>;
}
