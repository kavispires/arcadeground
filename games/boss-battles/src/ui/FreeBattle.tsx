import { useTranslation } from '@shared/i18n';
import { MenuButton, Screen } from '@shared/ui/kit';
import { useState } from 'react';
import { CHARACTERS, FINAL_BOSS_ID, REGULAR_IDS } from '../engine/characters';
import type { CharacterId } from '../engine/types';
import { bossBattlesText } from '../i18n/text';
import { heroOrder, SwapHero } from './ChooseHero';
import { SheetCell } from './SheetCell';

/** Free Battle: any boss (the starter's own fight and the Chaos Castle included), then any playable hero. */
export function FreeBattle({
  heroIds,
  currentHero,
  onFight,
  onBack,
}: {
  heroIds: readonly CharacterId[];
  currentHero: CharacterId | null;
  onFight: (bossId: CharacterId, heroId: CharacterId) => void;
  onBack: () => void;
}) {
  const t = useTranslation(bossBattlesText).free;
  const [bossId, setBossId] = useState<CharacterId | null>(null);
  const bosses: CharacterId[] = [...heroOrder(REGULAR_IDS), FINAL_BOSS_ID];
  return (
    <Screen>
      <div className="text-center">
        <h2 className="font-display text-3xl font-black text-accent-bright">{t.heading}</h2>
        <p className="mt-1 text-white/70">{t.intro}</p>
      </div>
      <div className="grid w-full max-w-3xl grid-cols-3 gap-2 sm:grid-cols-5">
        {bosses.map((id, index) => {
          const c = CHARACTERS[id];
          return (
            <button
              key={id}
              type="button"
              data-pad-default={index === 0 ? '' : undefined}
              onClick={() => setBossId(id)}
              className="flex flex-col items-center gap-1 rounded-2xl border border-white/10 bg-white/5 p-2 text-white transition hover:-translate-y-0.5 hover:border-accent/70 hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-accent-bright"
            >
              <span
                className="block aspect-square w-full max-w-20 overflow-hidden rounded-xl"
                style={{ background: `linear-gradient(160deg, ${c.color}33, ${c.color}88)` }}
              >
                <SheetCell sheet={{ kind: 'boss', id }} frame="idle_1" className="size-full" />
              </span>
              <span className="font-display text-sm leading-tight font-black break-all">{c.name}</span>
            </button>
          );
        })}
      </div>
      <MenuButton back onClick={onBack}>
        {t.back}
      </MenuButton>
      {bossId && (
        <SwapHero
          heading={t.pickHero}
          ids={heroIds}
          current={currentHero}
          onPick={(hero) => onFight(bossId, hero)}
          onClose={() => setBossId(null)}
        />
      )}
    </Screen>
  );
}
