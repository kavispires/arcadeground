import type { Language } from '@shared/i18n';
import { CalloutBurst } from '@shared/ui/CalloutBurst';
import type { GameEvent, PowerUpType } from '../engine/types';
import { curseText, powerUpText } from '../i18n/content';
import { CARD_RECTS, STAGE_HEIGHT, STAGE_WIDTH } from '../renderer/layout';
import { POWERUP_COLORS } from '../renderer/procedural';
import { PowerUpIcon } from './SpriteFrame';

export interface PowerUpSplash {
  key: number;
  icon: PowerUpType;
  text: string;
  color: string;
}

const CURSE_COLOR = '#a855f7';

/**
 * The splash for what the player just got in this batch of events (the last one wins): a power-up's
 * name, or the curse a Skull gave them.
 */
export function splashFor(
  events: readonly GameEvent[],
  language: Language,
): Omit<PowerUpSplash, 'key'> | null {
  let got: Omit<PowerUpSplash, 'key'> | null = null;
  for (const event of events) {
    if (event.type === 'powerup_collected' && event.bomberId === 'p1' && event.powerUp !== 'skull_curse') {
      got = {
        icon: event.powerUp,
        text: powerUpText(event.powerUp, language).name,
        color: POWERUP_COLORS[event.powerUp],
      };
    } else if (
      (event.type === 'curse_applied' && event.bomberId === 'p1') ||
      (event.type === 'curse_transferred' && event.toId === 'p1')
    ) {
      got = { icon: 'skull_curse', text: curseText(event.curse, language).name, color: CURSE_COLOR };
    }
  }
  return got;
}

const pct = (value: number, of: number) => `${((value / of) * 100).toFixed(1)}%`;
const card = CARD_RECTS.p1;
/** Pops out of the 1P card's right edge, level with its stat rows, so it reads as a change to them. */
const ANCHOR = {
  left: pct(card.x + card.w, STAGE_WIDTH),
  top: pct(card.y + card.h * 0.45, STAGE_HEIGHT),
};

export function PowerUpCallout({
  splash,
  paused,
  onDone,
}: {
  splash: PowerUpSplash;
  paused: boolean;
  onDone: () => void;
}) {
  return (
    <div className="pointer-events-none absolute inset-0 select-none" data-paused={paused}>
      <CalloutBurst
        text={splash.text}
        side="left"
        color={splash.color}
        icon={<PowerUpIcon type={splash.icon} size={48} className="size-[1.4em]! shrink-0" />}
        // Longer than the shared 1.2 s so there is time to read the icon and name.
        style={{ ...ANCHOR, animationDuration: '1.8s' }}
        textClassName="text-[clamp(15px,2.4vw,24px)]"
        onDone={onDone}
      />
    </div>
  );
}
