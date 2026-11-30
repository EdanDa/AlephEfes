import { BilingualLabel } from '../i18n/LanguageContext.jsx';

export default function ResetButton({ label, onClick, disabled, onKeyDown }) {
    return <button type="button" className="app-reset" aria-label={label} title={label}
        onClick={onClick} disabled={disabled} onKeyDown={onKeyDown}>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor"
            strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M4 10a8 8 0 1 1 1.8 7.2M4 4v6h6" />
        </svg>
        <BilingualLabel message="אפס" />
    </button>;
}
