import { isDebugMode } from '@shared/debug';
import { DemoBadge, useDemoExit } from '@shared/demo';
import { HubLink } from '@shared/HubLink';
import { getLanguage } from '@shared/i18n';
import { SettingsModal } from '@shared/ui/kit';
import { useGamepadMenu } from '@shared/useGamepadMenu';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { SoundEngine } from './audio/soundEngine';
import { musicRate, stageTrack } from './audio/soundtrack';
import { GAME_SPEED_SCALE } from './engine/constants';
import { STAGES } from './engine/stages';
import type { GameEvent, GameMode, HudSnapshot } from './engine/types';
import { biaPopText } from './i18n/text';
import { useSaveStore } from './state/useSaveStore';
import { DogPraise, PRAISE_DOG, type Praise } from './ui/DogPraise';
import { GameCanvas } from './ui/GameCanvas';
import { GameHud } from './ui/GameHud';
import { GameController, type SessionOptions } from './ui/gameController';
import { HowToPlay, PhaseOverlay, SpeedSettings, TitleScreen } from './ui/Menus';
import { type Callout, calloutFor, PickupCallout } from './ui/PickupCallout';
import { TouchControls } from './ui/TouchControls';

function useMediaQuery(query: string): boolean {
  const [matches, setMatches] = useState(() => window.matchMedia(query).matches);
  useEffect(() => {
    const list = window.matchMedia(query);
    const update = () => setMatches(list.matches);
    list.addEventListener('change', update);
    update();
    return () => list.removeEventListener('change', update);
  }, [query]);
  return matches;
}

type Session = SessionOptions & { id: number };

export function App() {
  const save = useSaveStore();
  const [session, setSession] = useState<Session | null>(null);
  const [showHowTo, setShowHowTo] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [praise, setPraise] = useState<Praise | null>(null);
  const [callout, setCallout] = useState<Callout | null>(null);
  const [hud, setHud] = useState<HudSnapshot | null>(null);
  const [stageBonus, setStageBonus] = useState(0);
  const [newRecord, setNewRecord] = useState(false);
  const sessionCount = useRef(0);

  const sound = useMemo(() => new SoundEngine(), []);
  useEffect(() => () => sound.dispose(), [sound]);

  const debug = useMemo(() => isDebugMode(), []);
  const controller = useMemo(
    () => (session ? new GameController({ ...session, cheats: debug }) : null),
    [session, debug],
  );

  useEffect(() => {
    if (controller) controller.speed = GAME_SPEED_SCALE[save.speed];
  }, [controller, save.speed]);

  const phase = hud?.phase;
  useGamepadMenu(
    !session || showSettings || phase === 'paused' || phase === 'game_over' || phase === 'victory',
  );
  const track = !session
    ? 'menu'
    : session.mode === 'panic'
      ? 'panic'
      : stageTrack(hud?.stageIndex ?? session.stageIndex);
  useEffect(() => {
    sound.muted = save.muted;
    sound.setEffectsVolume(save.muted ? 0 : save.effectsVolume / 100);
    const update = () => {
      const level = !session
        ? 0.48
        : phase === 'paused' || phase === 'game_over' || phase === 'victory'
          ? 0.24
          : 0.72;
      sound.setMusic(track, save.muted || document.hidden ? 0 : level * (save.musicVolume / 100));
    };
    update();
    document.addEventListener('visibilitychange', update);
    return () => document.removeEventListener('visibilitychange', update);
  }, [sound, save.muted, save.effectsVolume, save.musicVolume, track, session, phase]);

  const rate = session ? musicRate(hud) : 1;
  useEffect(() => {
    sound.setMusicRate(rate);
  }, [sound, rate]);

  useEffect(() => {
    const unlock = () => sound.unlock();
    const onKey = (event: KeyboardEvent) => {
      if ((event.target as HTMLElement | null)?.closest('input, textarea, select')) return;
      if (event.code === 'KeyM' && !event.metaKey && !event.ctrlKey && !event.altKey) {
        sound.unlock();
        useSaveStore.getState().toggleMute();
      }
    };
    window.addEventListener('pointerdown', unlock);
    window.addEventListener('keydown', unlock);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
      window.removeEventListener('keydown', onKey);
    };
  }, [sound]);

  const coarsePointer = useMediaQuery('(pointer: coarse)');
  const shortLandscape = useMediaQuery('(orientation: landscape) and (max-height: 520px)');

  const start = useCallback(
    (mode: GameMode, stageIndex: number, demo = false) => {
      sound.unlock();
      sessionCount.current += 1;
      setHud(null);
      setNewRecord(false);
      setPraise(null);
      setCallout(null);
      setSession({
        mode,
        stageIndex,
        seed: `${Date.now()}-${sessionCount.current}`,
        id: sessionCount.current,
        demo,
      });
    },
    [sound],
  );

  const demoEnd = useRef(0);
  const leaveDemo = useCallback(() => {
    window.clearTimeout(demoEnd.current);
    setSession(null);
  }, []);
  useDemoExit(!!session?.demo, leaveDemo);
  /** Tour from a random stage already reached, or Panic. */
  const startDemo = () => {
    const panic = Math.random() < 0.25;
    start(panic ? 'panic' : 'tour', panic ? 0 : Math.floor(Math.random() * (save.furthestStage + 1)), true);
  };

  const onEvents = useCallback(
    (events: GameEvent[]) => {
      if (!controller) return;
      const { state } = controller;
      const store = useSaveStore.getState();
      const got = calloutFor(events, state.player.x, getLanguage());
      if (got) setCallout((last) => ({ ...got, key: (last?.key ?? 0) + 1 }));
      for (const event of events) {
        if (session?.demo) {
          if (event.type === 'stage_clear') sound.bark(PRAISE_DOG.barkPitch, 0.35);
          if (event.type === 'game_over' || event.type === 'victory')
            demoEnd.current = window.setTimeout(leaveDemo, 3000);
          continue;
        }
        if (event.type === 'stage_clear') {
          setStageBonus(event.bonus);
          setPraise((last) => ({
            key: (last?.key ?? 0) + 1,
            line: Math.floor(Math.random() * biaPopText.en.dog.praise.length),
          }));
          sound.bark(PRAISE_DOG.barkPitch, 0.35);
          store.reachStage(Math.min(STAGES.length - 1, state.stageIndex + 1));
        } else if (event.type === 'game_over' || event.type === 'victory') {
          if (event.type === 'victory') store.completeTour();
          setNewRecord(store.recordRun(state.mode, state.score, state.panic.level));
        }
      }
    },
    [controller, sound, session, leaveDemo],
  );

  const settings = showSettings && (
    <SettingsModal
      preferences={save}
      onToggleMute={() => {
        sound.unlock();
        save.toggleMute();
      }}
      onVolume={save.setVolume}
      onClose={() => setShowSettings(false)}
    >
      <SpeedSettings speed={save.speed} onSpeed={save.setSpeed} />
    </SettingsModal>
  );

  if (!session || !controller) {
    return (
      <>
        <TitleScreen
          save={save}
          onStart={start}
          onHowTo={() => setShowHowTo(true)}
          onDemo={startDemo}
          onSettings={() => setShowSettings(true)}
          onReset={save.resetSave}
          onSkin={save.setSkin}
        />
        {showHowTo && <HowToPlay onClose={() => setShowHowTo(false)} />}
        {settings}
        <HubLink />
      </>
    );
  }

  /** A Tour game over continues from that stage with a fresh score; a victory starts over from stage 1. */
  const retry = () => {
    if (session.mode === 'panic' || hud?.phase === 'victory') start(session.mode, 0);
    else if (hud?.phase === 'game_over') start('tour', controller.state.stageIndex);
    else start('tour', session.stageIndex);
  };

  return (
    <main
      className={`flex h-dvh flex-col items-center gap-2 overflow-hidden p-2 sm:p-4 ${
        coarsePointer && shortLandscape ? 'pr-32! pl-52!' : ''
      }`}
      onPointerDown={() => sound.unlock()}
    >
      <GameCanvas
        key={session.id}
        controller={controller}
        sound={sound}
        skin={save.skin}
        onHud={setHud}
        onEvents={onEvents}
        header={
          hud && (
            <GameHud
              hud={hud}
              muted={save.muted}
              onToggleMute={save.toggleMute}
              onPause={() => controller.pause()}
            />
          )
        }
      >
        {hud && !(session.demo && (hud.phase === 'game_over' || hud.phase === 'victory')) && (
          <PhaseOverlay
            hud={hud}
            stageBonus={stageBonus}
            newRecord={newRecord}
            onResume={() => controller.resume()}
            onRetry={retry}
            onSettings={() => setShowSettings(true)}
            onMenu={() => setSession(null)}
          />
        )}
        {callout && (
          <PickupCallout
            key={callout.key}
            callout={callout}
            paused={hud?.phase === 'paused'}
            onDone={() => setCallout(null)}
          />
        )}
        {praise && (
          <DogPraise
            key={praise.key}
            praise={praise}
            paused={hud?.phase === 'paused'}
            onDone={() => setPraise(null)}
          />
        )}
      </GameCanvas>
      {coarsePointer && !session.demo && (
        <TouchControls controller={controller} onPress={() => sound.unlock()} overlay={shortLandscape} />
      )}
      {settings}
      {session.demo && <DemoBadge />}
    </main>
  );
}
