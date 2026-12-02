import { passageTitle, passageAction, songNumbers } from '../core/tanakhSongs.js';
import { t, translateLabel } from '../i18n/locale.js';
import useLanguage from '../i18n/LanguageContext.jsx';

export default function SongLabel({ song, openAction = false }) {
    const lang = useLanguage();
    const numbers = songNumbers(song);
    const label = <>{passageTitle(song)} · {t(song.book)} <bdi dir="ltr">{numbers}</bdi></>;
    if (!openAction) return label;
    const alternate = lang === 'he' ? 'en' : 'he';
    const alternateLabel = [passageAction(song, false, alternate), passageTitle(song, alternate),
        translateLabel(song.book, alternate) + ' ' + numbers].join(' · ');
    return <span className="bilingual-label" data-alternate={alternateLabel}>
        <span>{passageAction(song, false)} · {label}</span>
    </span>;
}
