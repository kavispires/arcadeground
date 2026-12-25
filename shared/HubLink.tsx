import { useEffect } from 'react';
import { useControls } from './controls';
import { connectedGamepad, padPressed } from './gamepad';
import { useLanguage } from './i18n';
import { XboxButton } from './ui/controls';

const PAD_LB = 4;
const PAD_RB = 5;

/** True when this poll is the moment LB and RB become held together (not a combo already held). */
export function bumpersChord(pad: Gamepad | null, wasHeld: boolean): { fire: boolean; held: boolean } {
  const held = padPressed(pad, PAD_LB) && padPressed(pad, PAD_RB);
  return { fire: held && !wasHeld, held };
}

/**
 * Small fixed link back to the TD Fliperama hub, rendered on every game's home screens (title, name
 * select, setup menus). Holding LB + RB together on a gamepad follows it too. A chord already held when the
 * screen appears doesn't count, and the debug L R L R cheat (one bumper at a time) never forms the chord.
 */
export function HubLink() {
  const language = useLanguage();
  const controls = useControls();
  const href = import.meta.env.BASE_URL;

  useEffect(() => {
    let held = true;
    let raf = 0;
    const poll = () => {
      const chord = bumpersChord(connectedGamepad(), held);
      held = chord.held;
      if (chord.fire) {
        window.location.assign(import.meta.env.BASE_URL);
        return;
      }
      raf = requestAnimationFrame(poll);
    };
    raf = requestAnimationFrame(poll);
    return () => cancelAnimationFrame(raf);
  }, []);

  return (
    <a
      href={href}
      title={language === 'pt' ? 'Voltar ao TD Fliperama' : 'Back to TD Fliperama'}
      style={{
        position: 'fixed',
        left: 12,
        bottom: 12,
        zIndex: 2000,
        display: 'inline-flex',
        alignItems: 'center',
        gap: 6,
        padding: '6px 12px',
        borderRadius: 999,
        background: 'rgba(20, 17, 31, 0.85)',
        color: '#eeeaf6',
        border: '1px solid rgba(255, 255, 255, 0.2)',
        font: '500 13px/1.2 "Avenir Next", Avenir, "Segoe UI", sans-serif',
        textDecoration: 'none',
        backdropFilter: 'blur(4px)',
      }}
    >
      {controls === 'xbox' && (
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 2 }}>
          <XboxButton>LB</XboxButton>
          <span aria-hidden="true">+</span>
          <XboxButton>RB</XboxButton>
        </span>
      )}
      ← TD Fliperama
    </a>
  );
}
