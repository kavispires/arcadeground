import { Gamepad2, Hand, Keyboard } from 'lucide-react';
import { CONTROL_SCHEMES, type ControlScheme, setControls, useControls } from './controls';
import { type Localized, useLanguage } from './i18n';

const TEXT: Localized<{ legend: string } & Record<ControlScheme, string>> = {
  en: { legend: 'Controls', keyboard: 'Keyboard', xbox: 'Xbox controller', touch: 'Touch screen' },
  pt: { legend: 'Controles', keyboard: 'Teclado', xbox: 'Controle de Xbox', touch: 'Tela de toque' },
};

const ICONS: Record<ControlScheme, typeof Keyboard> = { keyboard: Keyboard, xbox: Gamepad2, touch: Hand };

/** Picks whose instructions the games show (How to play, pause menus). Every input keeps working. */
export function ControlsPicker() {
  const active = useControls();
  const t = TEXT[useLanguage()];
  return (
    <fieldset className="flex items-center gap-1">
      <legend className="sr-only">{t.legend}</legend>
      {CONTROL_SCHEMES.map((scheme) => {
        const Icon = ICONS[scheme];
        const selected = scheme === active;
        return (
          <button
            key={scheme}
            type="button"
            aria-label={t[scheme]}
            aria-pressed={selected}
            title={t[scheme]}
            onClick={() => setControls(scheme)}
            className={`flex size-9 items-center justify-center rounded-md transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white ${
              selected ? 'bg-white/20 ring-2 ring-white' : 'opacity-50 hover:bg-white/10 hover:opacity-100'
            }`}
          >
            <Icon aria-hidden="true" className="size-5" />
          </button>
        );
      })}
    </fieldset>
  );
}
