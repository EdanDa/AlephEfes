import { computeTransferSource } from '../core/analysisCore';
import { isAnalysisMode } from '../core/analysisModes.js';
import { packResults } from '../core/resultTransfer.js';

self.onmessage = (event) => {
    const { requestId, text, mode, comparison = false } = event.data || {};
    if (typeof text !== 'string' || !isAnalysisMode(mode)) return;

    try {
        const results = computeTransferSource(text, mode, comparison);
        const { packet, transfer } = packResults(results, comparison);
        self.postMessage({ requestId, packet }, transfer);
    } catch (error) {
        self.postMessage({
            requestId,
            error: error instanceof Error ? error.message : String(error),
        });
    }
};
