import { t } from '../i18n/locale.js';
import useLanguage from '../i18n/LanguageContext.jsx';
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useAppState, useAppDispatch } from '../state/appStore';
import WordInspector from './WordInspector';

const ResearchContext = createContext(null);
const useResearch = () => useContext(ResearchContext);
export function InspectWord({ word, lineIndex, wordPosition, compact = false, children }) {
    const { inspect } = useResearch();
    const { isAnalysisStale } = useAppState();
    const style = children ? 'research-inspect-word' : compact ? 'research-inspect-compact' : '';
    return <button type="button" className={`research-inspect ${style}`} disabled={isAnalysisStale} title={t`בדוק מילה ${word}`} aria-label={t`בדוק מילה ${word}`} onClick={(event) => { event.stopPropagation(); inspect(word, { lineIndex, wordPosition }); }}>{children ?? (compact ? '⋯' : t('בדוק מילה'))}</button>;
}
export default function ResearchWorkspace({ children }) {
    useLanguage();
    const state = useAppState(), dispatch = useAppDispatch();
    const [request, setRequest] = useState(null);
    const inspect = useCallback((word, options = {}) => setRequest({ word, ...options }), []);
    const close = useCallback(() => setRequest(null), []);
    useEffect(() => { setRequest(null); }, [state.text, state.mode]);
    const value = useMemo(() => ({ inspect }), [inspect]);
    return <ResearchContext.Provider value={value}>{children}
        {request && !state.isAnalysisStale && <WordInspector request={request} state={state} dispatch={dispatch} onClose={close} />}
    </ResearchContext.Provider>;
}
