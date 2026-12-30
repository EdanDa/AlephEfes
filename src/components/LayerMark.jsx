import { LAYER_COLORS } from '../core/analysisCore.js';

export default function LayerMark({ layer, filled = false, colors = LAYER_COLORS[layer] }) {
    return <svg className="layer-mark" data-layer={layer} viewBox="0 0 16 16" aria-hidden="true"
        style={{ '--layer-light': colors.strokeLight, '--layer-dark': colors.strokeDark }}
        stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" fill={filled ? 'currentColor' : 'none'}>
        {layer === 'U' && <path d="M8 2 1.5 13.5h13Z" />}
        {layer === 'T' && <rect x="2.5" y="2.5" width="11" height="11" rx="1" />}
        {layer === 'H' && <circle cx="8" cy="8" r="5.75" />}
    </svg>;
}
