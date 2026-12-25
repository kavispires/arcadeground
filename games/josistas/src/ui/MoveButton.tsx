import { useControls } from '@shared/controls';
import { Keycap, TouchButton, XboxButton } from '@shared/ui/controls';
import { COLLECT_BUTTON, MOVES } from '../engine/moves';
import type { FaceButton, InputDir, MoveId } from '../engine/types';
import { FACE_KEYS } from './controlBindings';

/**
 * A face button as the picked controller shows it: its keycap (I / J / K / L) on keyboard, the coloured
 * Xbox button otherwise (the on-screen touch buttons wear the same A / B / X / Y).
 */
export function FaceButtonGlyph({ button }: { button: FaceButton }) {
  const scheme = useControls();
  return scheme === 'keyboard' ? <Keycap>{FACE_KEYS[button]}</Keycap> : <XboxButton>{button}</XboxButton>;
}

/** Freeze rides the pass direction: the forward arrow (key or D-pad) plus ❄. */
function FreezeGlyph() {
  const scheme = useControls();
  return (
    <span className="inline-flex items-center gap-0.5">
      {scheme === 'xbox' ? <XboxButton>D-pad</XboxButton> : <Keycap>→</Keycap>}
      <span aria-hidden="true" className="text-sky-300">
        ❄
      </span>
    </span>
  );
}

/** The button a signature move is played on (nothing for the visual-only Glitch). */
export function MoveButtonGlyph({ move }: { move: MoveId }) {
  if (move === 'freeze') return <FreezeGlyph />;
  const button = MOVES[move].button;
  return button ? <FaceButtonGlyph button={button} /> : null;
}

/** A: the collect button, as the picked controller shows it. */
export function CollectGlyph() {
  return <FaceButtonGlyph button={COLLECT_BUTTON} />;
}

const ARROWS = { up: '↑', down: '↓', left: '←', right: '→' } as const;

/**
 * Directions as the picked controller plays them: arrow keycaps on keyboard, the D-pad then the arrows on
 * Xbox, the swipe label then the arrows on touch.
 */
export function DirectionGlyphs({ dirs, swipe }: { dirs: readonly InputDir[]; swipe: string }) {
  const scheme = useControls();
  const arrows = dirs.map((dir) => ARROWS[dir]);
  if (scheme === 'keyboard')
    return (
      <span className="inline-flex items-center gap-0.5">
        {arrows.map((arrow, index) => (
          <Keycap key={index}>{arrow}</Keycap>
        ))}
      </span>
    );
  return (
    <span className="inline-flex items-center gap-1">
      {scheme === 'xbox' ? <XboxButton>D-pad</XboxButton> : <TouchButton>{swipe}</TouchButton>}
      <span className="font-black text-white">{arrows.join('')}</span>
    </span>
  );
}
