import { useCallback, useEffect, useRef, useState } from 'react';
import { computeCoreResults } from '../core/analysisCore';
import { unpackResults } from '../core/resultTransfer.js';

const WORKER_REPLY_TIMEOUT_MS = 10_000;

export function useCoreResultsEngine({ deferredText, mode, onResults, comparison = false }) {
    const [jobState, setJobState] = useState(null);
    const [attempt, setAttempt] = useState(0);
    const [engineStats, setEngineStats] = useState({
        workerAvailable: false, fallbackCount: 0, workerSuccessCount: 0,
        workerErrorCount: 0, lastDurationMs: 0,
    });
    const versionRef = useRef(0);
    const workerRef = useRef(null);
    const retry = useCallback(() => setAttempt(value => value + 1), []);

    // Reuse idle workers. A busy worker cannot read a cancellation message
    // while computing, so a superseded job must release the worker itself.
    useEffect(() => () => {
        workerRef.current?.terminate();
        workerRef.current = null;
    }, []);

    useEffect(() => {
        const requestId = ++versionRef.current;
        const startedAt = performance.now();
        let cancelled = false;
        let finished = false;
        let worker;
        let replyTimer;
        let fallbackTimer;

        function detach() {
            clearTimeout(replyTimer);
            worker?.removeEventListener('message', handleMessage);
            worker?.removeEventListener('error', fallback);
            worker?.removeEventListener('messageerror', fallback);
        }

        function discard() {
            detach();
            if (worker && workerRef.current === worker) {
                worker.terminate();
                workerRef.current = null;
            }
            worker = null;
        }

        function finish(results, error = null) {
            if (cancelled || finished) return;
            finished = true;
            detach();
            if (!error) onResults(results);
            setJobState({ text: deferredText, mode, comparison, attempt, error });
            setEngineStats(prev => ({
                ...prev,
                workerAvailable: Boolean(workerRef.current),
                workerSuccessCount: prev.workerSuccessCount + (worker ? 1 : 0),
                lastDurationMs: Math.round(performance.now() - startedAt),
            }));
        }

        function fallback(event) {
            event?.preventDefault?.();
            if (cancelled || finished || fallbackTimer != null) return;
            discard();
            setEngineStats(prev => ({
                ...prev, workerAvailable: false, fallbackCount: prev.fallbackCount + 1,
                workerErrorCount: prev.workerErrorCount + 1,
            }));
            // Paint the pending state before running on the main thread.
            fallbackTimer = setTimeout(() => {
                if (cancelled) return;
                try {
                    finish(computeCoreResults(deferredText, mode));
                } catch (error) {
                    finish(null, error instanceof Error ? error.message : String(error));
                }
            }, 0);
        }

        async function handleMessage(event) {
            const message = event.data;
            if (cancelled || finished || !worker || message?.requestId !== requestId) return;
            detach();
            if (message.error || !message.packet) { fallback(); return; }
            let results;
            try {
                results = await unpackResults(message.packet, deferredText, comparison, () => cancelled);
            } catch {
                fallback();
                return;
            }
            if (!cancelled) finish(results);
        }

        const hasText = Boolean(deferredText.trim());
        // The editor already debounces draft changes. Queue the committed text
        // once, without another length-dependent delay on load or mode change.
        const timer = setTimeout(() => {
            if (!hasText) { finish(null); return; }
            try {
                worker = workerRef.current ?? new Worker(new URL('../workers/coreResults.worker.js', import.meta.url), { type: 'module' });
                workerRef.current = worker;
                worker.addEventListener('message', handleMessage);
                worker.addEventListener('error', fallback);
                worker.addEventListener('messageerror', fallback);
                replyTimer = setTimeout(fallback, WORKER_REPLY_TIMEOUT_MS);
                worker.postMessage({ requestId, text: deferredText, mode, comparison });
            } catch {
                fallback();
            }
        }, 0);

        return () => {
            cancelled = true;
            clearTimeout(timer);
            clearTimeout(fallbackTimer);
            if (!finished) discard();
        };
    }, [deferredText, mode, attempt, onResults, comparison]);

    const matches = jobState?.text === deferredText && jobState?.mode === mode &&
        jobState?.comparison === comparison && jobState?.attempt === attempt;
    return {
        isPending: !matches && Boolean(deferredText.trim()),
        error: matches ? jobState.error : null,
        retry,
        engineStats,
    };
}
