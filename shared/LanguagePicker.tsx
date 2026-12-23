import { LANGUAGES, type Language, setLanguage, useLanguage } from './i18n';

const LABELS: Record<Language, string> = { en: 'English', pt: 'Português (Brasil)' };

function UsFlag() {
  return (
    <svg viewBox="0 0 38 20" aria-hidden="true" className="h-5 w-[38px]">
      <rect width="38" height="20" fill="#b22234" />
      {[1, 3, 5, 7, 9, 11].map((stripe) => (
        <rect key={stripe} y={(stripe * 20) / 13} width="38" height={20 / 13} fill="#fff" />
      ))}
      <rect width="15.2" height={(7 * 20) / 13} fill="#3c3b6e" />
      {[0, 1, 2].flatMap((row) =>
        [0, 1, 2, 3].map((col) => (
          <circle
            key={`${row}-${col}`}
            cx={2.2 + col * 3.6 + (row % 2) * 1.8}
            cy={2 + row * 3.6}
            r="0.75"
            fill="#fff"
          />
        )),
      )}
    </svg>
  );
}

function BrFlag() {
  return (
    <svg viewBox="0 0 28 20" aria-hidden="true" className="h-5 w-7">
      <rect width="28" height="20" fill="#009c3b" />
      <polygon points="14,2 26,10 14,18 2,10" fill="#ffdf00" />
      <circle cx="14" cy="10" r="4.6" fill="#002776" />
      <path d="M9.6 9.1 Q14 7.6 18.4 11" stroke="#fff" strokeWidth="0.9" fill="none" />
    </svg>
  );
}

const FLAGS: Record<Language, () => React.JSX.Element> = { en: UsFlag, pt: BrFlag };

/** Flag buttons that switch the whole platform's language. */
export function LanguagePicker() {
  const active = useLanguage();
  return (
    <fieldset className="flex items-center gap-2">
      <legend className="sr-only">{active === 'pt' ? 'Idioma' : 'Language'}</legend>
      {LANGUAGES.map((language) => {
        const Flag = FLAGS[language];
        const selected = language === active;
        return (
          <button
            key={language}
            type="button"
            lang={language === 'pt' ? 'pt-BR' : 'en'}
            aria-label={LABELS[language]}
            aria-pressed={selected}
            title={LABELS[language]}
            onClick={() => setLanguage(language)}
            className={`flex items-center overflow-hidden rounded-md p-1 transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white ${
              selected ? 'bg-white/20 ring-2 ring-white' : 'opacity-50 hover:bg-white/10 hover:opacity-100'
            }`}
          >
            <Flag />
          </button>
        );
      })}
    </fieldset>
  );
}
