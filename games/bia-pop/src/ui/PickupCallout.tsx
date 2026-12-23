import type { Language } from '@shared/i18n';
import { CalloutBurst } from '@shared/ui/CalloutBurst';
import { LOGICAL_WIDTH } from '../engine/constants';
import type { GameEvent } from '../engine/types';
import { PRIZE_HELP, type Prize, STAR_NAME } from '../i18n/content';

export interface Callout {
  key: number;
  text: string;
  color: string;
  side: 'left' | 'right';
}

const PRIZE_COLORS: Record<Prize, string> = {
  single: '#38bdf8',
  double: '#38bdf8',
  grapple: '#a78bfa',
  machine_gun: '#f97316',
  shield: '#22d3ee',
  hourglass: '#f59e0b',
  clock: '#7dd3fc',
  dynamite: '#ef4444',
  fruit: '#84cc16',
  extra_life: '#22c55e',
};

const STAR_COLOR = '#facc15';

/**
 * The splash for what Bia just got in this batch of events (the last one wins), placed on the
 * half of the arena away from her so it never covers her.
 */
export function calloutFor(
  events: readonly GameEvent[],
  playerX: number,
  language: Language,
): Omit<Callout, 'key'> | null {
  let got: { text: string; color: string } | null = null;
  for (const event of events) {
    if (event.type === 'pickup') {
      got = { text: PRIZE_HELP[language][event.pickup][0], color: PRIZE_COLORS[event.pickup] };
    } else if (event.type === 'freeze') {
      got = { text: PRIZE_HELP[language].clock[0], color: PRIZE_COLORS.clock };
    } else if (event.type === 'star') {
      got = { text: STAR_NAME[language], color: STAR_COLOR };
    }
  }
  if (!got) return null;
  return { ...got, side: playerX < LOGICAL_WIDTH / 2 ? 'right' : 'left' };
}

export function PickupCallout({
  callout,
  paused,
  onDone,
}: {
  callout: Callout;
  paused: boolean;
  onDone: () => void;
}) {
  const left = callout.side === 'left';
  return (
    <div className="pointer-events-none absolute inset-0 select-none" data-paused={paused}>
      <CalloutBurst
        text={callout.text}
        side={callout.side}
        color={callout.color}
        className={left ? 'top-[14%] left-[4%]' : 'top-[14%] right-[4%]'}
        textClassName="text-[clamp(14px,2.4vw,24px)]"
        onDone={onDone}
      />
    </div>
  );
}
