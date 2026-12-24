import { useLanguage, useTranslation } from '@shared/i18n';
import { MenuButton, Screen } from '@shared/ui/kit';
import clsx from 'clsx';
import { ArrowLeft, ArrowRight, Lock } from 'lucide-react';
import { CHARACTER_IDS, CHARACTERS } from '../engine/characters';
import type { FriendId } from '../engine/types';
import { perkText, powerUpText } from '../i18n/content';
import { kabumText } from '../i18n/text';
import { Portrait, PowerUpIcon, SpriteFrame } from './SpriteFrame';

interface Props {
  selected: FriendId;
  /** Friends recruited in the Campaign; the rest show as locked. */
  unlocked: readonly FriendId[];
  onSelect: (id: FriendId) => void;
  onNext: () => void;
  onBack: () => void;
}

/** Bars span roughly the cast's range for each stat. */
function StatBar({
  label,
  value,
  fraction,
  color,
}: {
  label: string;
  value: string;
  fraction: number;
  color: string;
}) {
  return (
    <div className="grid grid-cols-[5.5rem_1fr_2.5rem] items-center gap-2 text-xs">
      <span className="text-white/60">{label}</span>
      <span className="h-2 overflow-hidden rounded-full bg-white/10">
        <span
          className="block h-full rounded-full"
          style={{ width: `${Math.round(Math.max(0.08, Math.min(1, fraction)) * 100)}%`, background: color }}
        />
      </span>
      <span className="text-right font-mono text-white/85">{value}</span>
    </div>
  );
}

export function CharacterSelect({ selected, unlocked, onSelect, onNext, onBack }: Props) {
  const t = useTranslation(kabumText).select;
  const language = useLanguage();
  const spec = CHARACTERS[selected];
  const perk = perkText(selected, language);
  const decimal = (value: number, digits: number) =>
    value.toLocaleString(language === 'pt' ? 'pt-BR' : 'en-US', {
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
    });
  return (
    <Screen className="justify-center">
      <h2 className="font-display text-3xl font-black text-accent-bright italic sm:text-4xl">{t.title}</h2>
      <div className="grid w-full max-w-3xl gap-4 md:grid-cols-[1fr_1.1fr]">
        <div className="grid grid-cols-3 gap-2 self-start">
          {CHARACTER_IDS.map((id) =>
            !unlocked.includes(id) ? (
              <span
                key={id}
                role="img"
                aria-label={t.locked}
                className="flex aspect-[4/5] flex-col items-center justify-center gap-1 rounded-xl border-2 border-white/10 bg-black/30 text-white/40"
              >
                <span className="font-display text-3xl font-black">?</span>
                <Lock className="size-3.5" aria-hidden="true" />
              </span>
            ) : (
              <button
                key={id}
                type="button"
                aria-pressed={id === selected}
                aria-label={CHARACTERS[id].name}
                // biome-ignore lint/a11y/noAutofocus: keyboard and pad players start on their last pick
                autoFocus={id === selected}
                onClick={() => onSelect(id)}
                onDoubleClick={onNext}
                className={clsx(
                  'flex flex-col items-center gap-0.5 rounded-xl border-2 p-1 pb-0.5 focus-visible:outline-2 focus-visible:outline-accent-bright',
                  id === selected ? 'bg-white/15' : 'border-white/10 bg-white/5 hover:bg-white/10',
                )}
                style={id === selected ? { borderColor: CHARACTERS[id].color } : undefined}
              >
                <Portrait id={id} size={56} className="rounded-lg bg-black/30" />
                <span className="font-display w-full truncate text-center text-xs font-black uppercase italic">
                  {CHARACTERS[id].name}
                </span>
              </button>
            ),
          )}
        </div>
        <section
          aria-live="polite"
          className="flex flex-col gap-2 rounded-2xl border border-white/10 bg-ink-soft/80 p-4"
        >
          <div className="flex items-center gap-3">
            <SpriteFrame
              sheet={{ kind: 'character', id: selected }}
              frame="victory"
              size={88}
              className="shrink-0 rounded-xl bg-black/30"
              label={t.portrait(spec.name)}
            />
            <div className="min-w-0">
              <p className="font-display text-3xl font-black italic" style={{ color: spec.color }}>
                {spec.name}
              </p>
              <p className="font-display text-base font-bold text-accent-bright">{perk.perkName}</p>
            </div>
          </div>
          <p className="text-sm text-white/85">{perk.perkSummary}</p>
          <p className="text-xs text-white/60">
            <b className="text-white/80">{t.tradeOff}:</b> {perk.tradeOff}
          </p>
          {spec.startingPowers.length > 0 && (
            <ul className="flex flex-wrap gap-1.5">
              {spec.startingPowers.map((power) => (
                <li
                  key={power}
                  className="flex items-center gap-1 rounded-lg bg-black/30 py-0.5 pr-2 pl-0.5 text-xs"
                  title={powerUpText(power, language).summary}
                >
                  <PowerUpIcon type={power} size={20} />
                  {powerUpText(power, language).name}
                </li>
              ))}
            </ul>
          )}
          <div className="mt-1 flex flex-col gap-1.5">
            <StatBar
              label={t.speed}
              value={decimal(spec.baseSpeed, 1)}
              fraction={(spec.baseSpeed - 3) / 1.4}
              color={spec.color}
            />
            <StatBar
              label={t.fuse}
              value={t.fuseValue(spec.fuseSec.toFixed(2))}
              fraction={(spec.fuseSec - 1.4) / 1.2}
              color={spec.color}
            />
            <StatBar
              label={t.bombs}
              value={`${spec.startBombs}/${spec.maxBombs}`}
              fraction={spec.startBombs / 3}
              color={spec.color}
            />
            <StatBar
              label={t.range}
              value={`${spec.startRange}/${spec.maxRange}`}
              fraction={spec.startRange / 3}
              color={spec.color}
            />
          </div>
        </section>
      </div>
      <div className="flex gap-3">
        <MenuButton back onClick={onBack}>
          <span className="inline-flex items-center gap-2">
            <ArrowLeft className="size-4" aria-hidden="true" /> {t.back}
          </span>
        </MenuButton>
        <MenuButton primary onClick={onNext}>
          <span className="inline-flex items-center gap-2">
            {t.next} <ArrowRight className="size-4" aria-hidden="true" />
          </span>
        </MenuButton>
      </div>
    </Screen>
  );
}
