import { isDebugMode } from '@shared/debug';
import { HubLink } from '@shared/HubLink';
import { getLanguage } from '@shared/i18n';
import { CalloutBurst } from '@shared/ui/CalloutBurst';
import { SettingsModal } from '@shared/ui/kit';
import { useGamepadMenu } from '@shared/useGamepadMenu';
import { RotateCw } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { SoundEngine } from './audio/soundEngine';
import type { ThemeId } from './audio/soundtrack';
import { BOSS_ID } from './engine/josistas';
import { tableSeats } from './engine/roster';
import { STAGE_COUNT, type StageDef, stageDef } from './engine/stages';
import type { GameEvent, JosistaId, MatchResult } from './engine/types';
import { MOVE_NAMES } from './i18n/content';
import { josistasText } from './i18n/text';
import { useSaveStore } from './state/useSaveStore';
import { CalibrationModal } from './ui/CalibrationModal';
import { ChooseStarter } from './ui/ChooseStarter';
import { DogReferee, DogReferees, type RefereeCall } from './ui/DogReferee';
import { GameCanvas } from './ui/GameCanvas';
import { GameController, type Session } from './ui/gameController';
import { Hud } from './ui/Hud';
import { LeagueMap } from './ui/LeagueMap';
import {
  GameplaySettings,
  HowToPlay,
  PauseOverlay,
  RecruitModal,
  type ResultExtras,
  ResultOverlay,
  TitleScreen,
  VictoryOverlay,
} from './ui/Menus';
import { SpriteInspector } from './ui/SpriteInspector';
import { SquadSelect } from './ui/SquadSelect';
import { TouchControls } from './ui/TouchControls';

type Screen = 'title' | 'map' | 'squad' | 'sprites';

interface Ended {
  result: MatchResult;
  extras: ResultExtras;
  recruited: JosistaId | null;
  victory: boolean;
}

interface Callout {
  key: number;
  text: string;
  color: string;
}

const JUDGMENT_COLORS = { perfect: '#eab308', good: '#38bdf8', miss: '#64748b' } as const;

function calloutFor(event: GameEvent): Omit<Callout, 'key'> | null {
  const t = josistasText[getLanguage()].hud;
  if (event.type === 'judged') {
    if (event.saved === 'frost') return { text: t.frost, color: '#67e8f9' };
    if (event.saved === 'd20') return { text: t.d20(event.roll ?? 0), color: '#a78bfa' };
    return { text: t[event.judgment], color: JUDGMENT_COLORS[event.judgment] };
  }
  if (event.type === 'hold_blocked') return { text: t.blocked, color: '#f87171' };
  if (event.type === 'fumble') return { text: t.fumble, color: '#ef4444' };
  return null;
}

/** NEW MOVE! the first time a signature move shows up in a match (a few beats ahead of it). */
function moveCalloutFor(event: GameEvent): Omit<Callout, 'key'> | null {
  if (event.type !== 'cue' || event.cue.type !== 'new_move') return null;
  const language = getLanguage();
  return { text: josistasText[language].hud.newMove(MOVE_NAMES[language][event.cue.move]), color: '#14b8a6' };
}

export function App() {
  const save = useSaveStore();
  const { roster } = save;
  const debug = useMemo(() => isDebugMode(), []);
  const [screen, setScreen] = useState<Screen>('title');
  const [squadStage, setSquadStage] = useState<StageDef | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [paused, setPaused] = useState(false);
  const [ended, setEnded] = useState<Ended | null>(null);
  const [showRecruit, setShowRecruit] = useState(false);
  const [showVictory, setShowVictory] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showCalibration, setShowCalibration] = useState(false);
  const [showHowTo, setShowHowTo] = useState(false);
  const [callout, setCallout] = useState<Callout | null>(null);
  const [moveCallout, setMoveCallout] = useState<Callout | null>(null);
  const [referee, setReferee] = useState<RefereeCall | null>(null);
  const counter = useRef(0);
  const referees = useMemo(() => new DogReferees(), []);

  const sound = useMemo(() => new SoundEngine(), []);
  useEffect(() => () => sound.dispose(), [sound]);

  // The offset is read once per match; changing it mid-match would jump the clock.
  const controller = useMemo(
    () =>
      session
        ? new GameController(session, { offsetMs: useSaveStore.getState().audioOffsetMs, cheats: debug })
        : null,
    [session, debug],
  );

  useGamepadMenu(!session || paused || !!ended || showSettings || showCalibration || showHowTo);

  useEffect(() => {
    sound.setMuted(save.muted);
    sound.setMusicVolume(save.musicVolume / 100);
    sound.setEffectsVolume(save.effectsVolume / 100);
  }, [sound, save.muted, save.musicVolume, save.effectsVolume]);

  const theme: ThemeId | null = session
    ? showVictory
      ? 'victory'
      : null
    : screen === 'title'
      ? 'menu'
      : 'map';
  useEffect(() => {
    if (!session || ended) sound.setTheme(theme);
  }, [sound, theme, session, ended]);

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

  // Start the song (or the wall clock without audio) for each new match.
  useEffect(() => {
    if (!controller) return;
    controller.onPauseToggle = () => setPaused((p) => !p);
    sound.unlock();
    const stage = controller.match.stage;
    const playing = sound.startSong(controller.match.chart, {
      swing: stage?.swing,
      cheerOnZa: stage?.cheerOnZa,
    });
    controller.start(playing ? sound : null);
    return () => {
      controller.onPauseToggle = null;
      sound.stopSong();
      sound.pause(false);
    };
  }, [controller, sound]);

  // Pause freezes everything: the engine, the AudioContext (and its song clock) and CSS animations.
  useEffect(() => {
    if (!controller) return;
    controller.setPaused(paused);
    sound.pause(paused);
  }, [controller, sound, paused]);

  const launch = useCallback(
    (stage: StageDef | null) => {
      sound.unlock();
      counter.current += 1;
      setPaused(false);
      setEnded(null);
      setShowRecruit(false);
      setShowVictory(false);
      setCallout(null);
      setMoveCallout(null);
      setReferee(null);
      setSession({
        id: counter.current,
        stage,
        seats: tableSeats(useSaveStore.getState().roster),
        seed: `${Date.now()}-${counter.current}`,
      });
    },
    [sound],
  );

  const quit = (to: Screen) => {
    setSession(null);
    setEnded(null);
    setPaused(false);
    setScreen(to);
  };

  const openSquad = (stage: StageDef | null) => {
    setSquadStage(stage);
    setSession(null);
    setEnded(null);
    setScreen('squad');
  };

  const onEvents = useCallback(
    (events: GameEvent[]) => {
      for (const event of events) {
        const c = calloutFor(event);
        if (c) {
          counter.current += 1;
          setCallout({ ...c, key: counter.current });
        }
        const move = moveCalloutFor(event);
        if (move) {
          counter.current += 1;
          setMoveCallout({ ...move, key: counter.current });
        }
      }
      const call = referees.handle(events, performance.now());
      if (call) {
        setReferee(call);
        sound.bark(call.dog.barkPitch);
      }
      const end = events.find((e) => e.type === 'match_end');
      if (end?.type !== 'match_end') return;
      const { result } = end;
      const store = useSaveStore.getState();
      if (result.mode === 'endless') {
        const newBest = store.recordEndless(result);
        setEnded({ result, extras: { homeExhibition: false, newBest }, recruited: null, victory: false });
      } else if (result.stageId !== null) {
        const outcome = store.recordStage(result.stageId, result.grade);
        setEnded({
          result,
          extras: { homeExhibition: outcome.homeExhibition, newBest: false },
          recruited: outcome.recruited,
          victory: outcome.leagueWon,
        });
        setShowRecruit(!!outcome.recruited);
        setShowVictory(outcome.leagueWon && !outcome.recruited);
      }
      sound.whistle(true);
      if (result.cleared) sound.cheer();
    },
    [referees, sound],
  );

  const settingsModal = showSettings && !showCalibration && (
    <SettingsModal
      preferences={save}
      onToggleMute={() => {
        sound.unlock();
        save.toggleMute();
      }}
      onVolume={save.setVolume}
      onClose={() => setShowSettings(false)}
    >
      <GameplaySettings
        save={save}
        onPureEar={save.setPureEar}
        onTouchDpad={save.setTouchDpad}
        onCalibrate={() => setShowCalibration(true)}
      />
    </SettingsModal>
  );
  const calibration = showCalibration && (
    <CalibrationModal
      sound={sound}
      offsetMs={save.audioOffsetMs}
      onChange={save.setAudioOffset}
      onClose={() => setShowCalibration(false)}
    />
  );

  if (!roster.starterId) {
    return (
      <>
        <ChooseStarter
          onPick={(id) => {
            sound.unlock();
            save.chooseStarter(id);
            setScreen('title');
          }}
        />
        <HubLink />
      </>
    );
  }

  if (!session || !controller) {
    if (screen === 'sprites' && debug) return <SpriteInspector onClose={() => setScreen('title')} />;
    if (screen === 'map')
      return (
        <>
          <LeagueMap
            roster={roster}
            onPlay={(id) => openSquad(stageDef(id))}
            onBack={() => setScreen('title')}
          />
          <HubLink />
        </>
      );
    if (screen === 'squad')
      return (
        <SquadSelect
          roster={roster}
          stage={squadStage}
          onToggle={save.toggleActive}
          onCaptain={save.makeCaptain}
          onStart={() => launch(squadStage)}
          onBack={() => setScreen(squadStage ? 'map' : 'title')}
        />
      );
    return (
      <>
        <TitleScreen
          save={save}
          onLeague={() => setScreen('map')}
          onEndless={() => openSquad(null)}
          onHowTo={() => setShowHowTo(true)}
          onSettings={() => setShowSettings(true)}
          onReset={save.resetSave}
          onSprites={debug ? () => setScreen('sprites') : undefined}
          onPartyMode={debug ? save.setPartyMode : undefined}
        />
        {showHowTo && <HowToPlay onClose={() => setShowHowTo(false)} />}
        {settingsModal}
        {calibration}
        <HubLink />
      </>
    );
  }

  const stage = session.stage;
  const nextStage =
    ended?.result.cleared && stage && stage.id < STAGE_COUNT ? () => openSquad(stageDef(stage.id + 1)) : null;
  const bench = roster.unlockedIds.filter((id) => !session.seats.includes(id) && id !== BOSS_ID);
  const frozen = paused || showSettings || showCalibration;

  return (
    <main
      className="flex h-dvh flex-col items-center gap-2 overflow-hidden p-2 sm:p-4"
      data-paused={frozen}
      onPointerDown={() => sound.unlock()}
    >
      <GameCanvas
        controller={controller}
        sound={sound}
        bench={bench}
        pureEar={save.pureEarMode}
        onEvents={onEvents}
        header={
          <Hud
            controller={controller}
            muted={save.muted}
            onPause={() => setPaused(true)}
            onToggleMute={() => {
              sound.unlock();
              save.toggleMute();
            }}
          />
        }
      >
        {callout && (
          <CalloutBurst
            key={callout.key}
            text={callout.text}
            side="left"
            color={callout.color}
            className="pointer-events-none top-[48%] left-[58%]"
            textClassName="text-[clamp(12px,2vw,20px)]"
            onDone={() => setCallout(null)}
          />
        )}
        {moveCallout && (
          <CalloutBurst
            key={moveCallout.key}
            text={moveCallout.text}
            side="right"
            color={moveCallout.color}
            className="pointer-events-none top-[14%] left-[30%]"
            textClassName="text-[clamp(13px,2.4vw,24px)]"
            onDone={() => setMoveCallout(null)}
          />
        )}
        {referee && (
          <DogReferee key={referee.key} call={referee} paused={frozen} onDone={() => setReferee(null)} />
        )}
      </GameCanvas>
      {save.touchDpad && !ended && <TouchControls controller={controller} />}
      <p className="rotate-hint items-center gap-2 text-sm text-white/80">
        <RotateCw className="size-4" aria-hidden="true" /> {josistasText[getLanguage()].rotate}
      </p>
      {paused && !ended && !showSettings && !showCalibration && (
        <PauseOverlay
          onResume={() => setPaused(false)}
          onRestart={() => launch(stage)}
          onQuit={() => quit(stage ? 'map' : 'title')}
          onSettings={() => setShowSettings(true)}
        />
      )}
      {ended && !showRecruit && !showVictory && (
        <ResultOverlay
          result={ended.result}
          extras={ended.extras}
          onRetry={() => launch(stage)}
          onSquad={() => openSquad(stage)}
          onNext={nextStage}
          onMap={() => quit(stage ? 'map' : 'title')}
        />
      )}
      {ended?.recruited && showRecruit && (
        <RecruitModal
          id={ended.recruited}
          seated={roster.activeSquadIds.includes(ended.recruited)}
          captain={roster.captainId === ended.recruited}
          onMakeCaptain={() => ended.recruited && save.makeCaptain(ended.recruited)}
          onClose={() => {
            setShowRecruit(false);
            setShowVictory(ended.victory);
          }}
        />
      )}
      {showVictory && <VictoryOverlay onClose={() => setShowVictory(false)} />}
      {settingsModal}
      {calibration}
    </main>
  );
}
