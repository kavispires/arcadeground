import { useTranslation } from '@shared/i18n';
import { Logo, Screen } from '@shared/ui/kit';
import { JOSISTAS, PLAYABLE_IDS } from '../engine/josistas';
import type { JosistaId } from '../engine/types';
import { josistasText } from '../i18n/text';

/** First launch: "Who are you?" The pick starts alone as Captain. */
export function ChooseStarter({ onPick }: { onPick: (id: JosistaId) => void }) {
  const text = useTranslation(josistasText);
  const t = text.choose;
  return (
    <Screen>
      <Logo small>{text.gameTitle}</Logo>
      <div className="text-center">
        <h2 className="font-display text-3xl font-black text-white">{t.heading}</h2>
        <p className="mt-1 text-white/70">{t.intro}</p>
      </div>
      <div className="grid w-full max-w-2xl grid-cols-3 gap-3">
        {[...PLAYABLE_IDS]
          .sort((a, b) =>
            JOSISTAS[a].name.localeCompare(JOSISTAS[b].name, undefined, { sensitivity: 'base' }),
          )
          .map((id, index) => (
            <button
              key={id}
              type="button"
              onClick={() => onPick(id)}
              data-pad-default={index === 0 ? '' : undefined}
              className="rounded-2xl border border-white/10 bg-white/5 px-3 py-5 font-display text-xl font-black text-white transition hover:-translate-y-1 hover:border-accent-bright/70 hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-accent-bright"
            >
              {JOSISTAS[id].name}
            </button>
          ))}
      </div>
    </Screen>
  );
}
