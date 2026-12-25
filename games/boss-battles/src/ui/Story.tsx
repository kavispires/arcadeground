import { connectedGamepad, PAD_START, padPressed } from '@shared/gamepad';
import { useTranslation } from '@shared/i18n';
import { MenuButton, Overlay, PauseMenu } from '@shared/ui/kit';
import clsx from 'clsx';
import { ArrowLeft, LogOut, Swords, Users } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { CHARACTERS } from '../engine/characters';
import type { CharacterId } from '../engine/types';
import { bossBattlesText } from '../i18n/text';
import { SheetCell } from './SheetCell';
import type { Story } from './storyline';

const PAD_VIEW = 8;

/**
 * Story slides between fights: Next steps through them, Skip (or Back) jumps to the end. Before a fight the
 * last slide also offers Swap Hero, Back (stay on the map) and Quit (to the title), and on any of its slides
 * the pause button (Start / P) opens a small menu with the same choices; the controller's View button swaps
 * directly.
 * `hidden` keeps the slide index while the swap picker is open.
 */
export function StorySlides({
  story,
  onDone,
  onBack,
  onQuit,
  hero,
  hidden,
}: {
  story: Story;
  onDone: () => void;
  /** Before a fight: leaves the slides without fighting. */
  onBack?: () => void;
  /** Before a fight: leaves the slides and the map for the title screen. */
  onQuit?: () => void;
  hero?: { id: CharacterId; onSwap: () => void };
  hidden?: boolean;
}) {
  const text = useTranslation(bossBattlesText);
  const t = text.story;
  const [index, setIndex] = useState(0);
  const [menu, setMenu] = useState(false);
  const slide = story.slides[index];
  const last = index === story.slides.length - 1;
  const crowd = slide.portraits.length > 3;
  const beforeFight = story.ending === 'fight' && !hidden;
  const actions = useRef({ swap: hero?.onSwap, toggleMenu: () => setMenu((m) => !m) });
  actions.current.swap = hero?.onSwap;

  useEffect(() => {
    if (!beforeFight) return;
    const held = new Set(['view', 'start']);
    let raf = 0;
    const press = (name: string, down: boolean, fn: () => void) => {
      if (!down) held.delete(name);
      else if (!held.has(name)) {
        held.add(name);
        fn();
      }
    };
    const poll = () => {
      const pad = connectedGamepad();
      press('view', padPressed(pad, PAD_VIEW), () => actions.current.swap?.());
      press('start', padPressed(pad, PAD_START), () => actions.current.toggleMenu());
      raf = requestAnimationFrame(poll);
    };
    raf = requestAnimationFrame(poll);
    const onKey = (event: KeyboardEvent) => {
      if (event.code !== 'KeyP' || event.repeat || event.metaKey || event.ctrlKey || event.altKey) return;
      event.preventDefault();
      actions.current.toggleMenu();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('keydown', onKey);
    };
  }, [beforeFight]);

  const swapButton = hero && (
    <MenuButton onClick={hero.onSwap}>
      <span className="inline-flex items-center gap-2 whitespace-nowrap">
        <Users className="size-4" aria-hidden="true" /> {text.overworld.swapHero}
        <span className="text-white/60">· {CHARACTERS[hero.id].name}</span>
      </span>
    </MenuButton>
  );
  const backButton = onBack && (
    <MenuButton back={!menu} onClick={onBack}>
      <span className="inline-flex items-center gap-2">
        <ArrowLeft className="size-4" aria-hidden="true" /> {text.pause.backToMap}
      </span>
    </MenuButton>
  );

  const quitButton = onQuit && (
    <MenuButton onClick={onQuit}>
      <span className="inline-flex items-center gap-2">
        <LogOut className="size-4" aria-hidden="true" /> {t.quit}
      </span>
    </MenuButton>
  );

  if (hidden) return null;
  if (menu && beforeFight) {
    return (
      <PauseMenu
        onResume={() => setMenu(false)}
        onQuit={onQuit ?? onBack ?? (() => setMenu(false))}
        actions={[
          ...(hero
            ? [
                {
                  label: `${text.overworld.swapHero} · ${CHARACTERS[hero.id].name}`,
                  icon: <Users className="size-4" aria-hidden="true" />,
                  onClick: hero.onSwap,
                },
              ]
            : []),
          ...(onBack && onQuit
            ? [
                {
                  label: text.pause.backToMap,
                  icon: <ArrowLeft className="size-4" aria-hidden="true" />,
                  onClick: onBack,
                },
              ]
            : []),
        ]}
      />
    );
  }
  return (
    <Overlay wide>
      <div key={index} className="bb-pop flex w-full flex-col items-center gap-3">
        <p className="text-xs font-semibold tracking-[0.25em] text-white/50 uppercase">
          {t.label(index + 1, story.slides.length)}
        </p>
        <div className={clsx('flex flex-wrap items-end justify-center', crowd ? 'gap-1' : 'gap-3')}>
          {slide.portraits.map(({ id, corrupted }) => (
            <SheetCell
              key={id}
              sheet={{ kind: corrupted ? 'boss' : 'hero', id }}
              frame="portrait"
              label={CHARACTERS[id].name}
              className={clsx(
                crowd ? 'size-14 sm:size-16' : 'size-28 sm:size-36',
                corrupted ? 'bb-corrupted' : 'bb-freed',
              )}
            />
          ))}
        </div>
        <h2 className="font-display text-3xl font-black text-accent-bright">{slide.title}</h2>
        <p className="max-w-lg text-lg text-white/90">{slide.text}</p>
      </div>
      <div className="grid w-full max-w-sm gap-2">
        <MenuButton
          primary
          autoFocus
          key={`next-${index}`}
          onClick={() => (last ? onDone() : setIndex(index + 1))}
        >
          {last ? (
            story.ending === 'fight' ? (
              <span className="inline-flex items-center gap-2">
                <Swords className="size-5" aria-hidden="true" /> {t.fight}
              </span>
            ) : (
              t.continue
            )
          ) : (
            t.next
          )}
        </MenuButton>
        {last && beforeFight && swapButton}
        {!last && (
          <MenuButton back onClick={onDone}>
            {t.skip}
          </MenuButton>
        )}
        {last && beforeFight && backButton}
        {last && beforeFight && quitButton}
      </div>
    </Overlay>
  );
}
