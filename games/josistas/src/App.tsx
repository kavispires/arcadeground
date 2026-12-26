import { useControls } from '@shared/controls';
import { isDebugMode } from '@shared/debug';
import { DemoBadge, useDemoExit } from '@shared/demo';
import { HubLink } from '@shared/HubLink';
import { getLanguage } from '@shared/i18n';
import { CalloutBurst } from '@shared/ui/CalloutBurst';
import { SettingsModal } from '@shared/ui/kit';
import { useGamepadMenu } from '@shared/useGamepadMenu';
import { RotateCw } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { SoundEngine } from './audio/soundEngine';
import type { ThemeId } from './audio/soundtrack';
import { type Briefing, stageBriefing } from './engine/briefing';
import {
  type CardId,
  CUPS,
  type CupRun,
  clearRunStage,
  cupDef,
  isCupId,
  isCupUnlocked,
  isRunComplete,
  runStage,
  startCup,
  trophyFor,
} from './engine/cups';
import { BOSS_ID } from './engine/josistas';
import { tableSeats } from './engine/roster';
import { type StageDef, stageDef } from './engine/stages';
import { TUTORIAL_INTRO, TUTORIAL_STAGE, type TutorialStep } from './engine/tutorial';
import type { GameEvent, JosistaId, MatchResult, MoveId } from './engine/types';
import { MOVE_NAMES } from './i18n/content';
import { josistasText } from './i18n/text';
import { BALL_HEX } from './renderer/ballColours';
import { useSaveStore } from './state/useSaveStore';
import { BriefingCard } from './ui/Briefing';
import { CalibrationModal } from './ui/CalibrationModal';
import { ChooseStarter } from './ui/ChooseStarter';
import { CupSelect } from './ui/CupSelect';
import { DogReferee, DogReferees, type RefereeCall } from './ui/DogReferee';
import { FUSION_REVEAL_MS, FusionReveal } from './ui/FusionReveal';
import { GameCanvas } from './ui/GameCanvas';
import { GameController, type Session } from './ui/gameController';
import { Hud } from './ui/Hud';
import {
  type CupResult,
  CupTrophyOverlay,
  GameplaySettings,
  HowToPlay,
  PauseOverlay,
  RecruitModal,
  type ResultExtras,
  ResultOverlay,
  TitleScreen,
  VictoryOverlay,
} from './ui/Menus';
import { CollectGlyph, MoveButtonGlyph } from './ui/MoveButton';
import { SpriteInspector } from './ui/SpriteInspector';
import { SquadSelect } from './ui/SquadSelect';
import { TouchDpad, TouchFaceButtons } from './ui/TouchControls';
import { CoachCard } from './ui/Tutorial';

type Screen = 'title' | 'map' | 'squad' | 'sprites';

interface Ended {
  result: MatchResult;
  extras: ResultExtras;
  recruited: JosistaId | null;
  victory: boolean;
  /** Set when the stage was played as part of a cup run. */
  cup: CupResult | null;
}

interface Callout {
  key: number;
  text: string;
  color: string;
  /** NEW MOVE!: the move whose button glyph leads the burst. */
  move?: MoveId;
  /** The stage-1 colour tip: the collect button's glyph leads the burst. */
  collect?: boolean;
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
  if (event.type === 'collect_fumble')
    return event.absorbed ? { text: t.blocked, color: '#f87171' } : { text: t.bonk, color: '#94a3b8' };
  if (event.type === 'colour_collected' && !event.complete) {
    const name = josistasText[getLanguage()].colourNames[event.colour];
    return { text: t.collected(name), color: BALL_HEX[event.colour] };
  }
  if (event.type === 'colour_lost') return { text: t.lost, color: '#94a3b8' };
  return null;
}

/**
 * The banner callouts: NEW MOVE! the first time a signature move shows up in a match (a few beats ahead
 * of it), COMPLETE! on the third colour, and the stage-1 tip on its first colour ball.
 */
function moveCalloutFor(event: GameEvent, firstColourTip: boolean): Omit<Callout, 'key'> | null {
  const language = getLanguage();
  const t = josistasText[language].hud;
  if (event.type === 'colour_collected' && event.complete) return { text: t.complete, color: '#facc15' };
  if (event.type === 'colour_spawn' && firstColourTip)
    return { text: t.collectTip, color: BALL_HEX[event.colour], collect: true };
  if (event.type !== 'cue' || event.cue.type !== 'new_move') return null;
  const { move } = event.cue;
  return { text: josistasText[language].hud.newMove(MOVE_NAMES[language][move]), color: '#14b8a6', move };
}

/** Advances the cup run with a League result (a clear moves on; a complete run earns its trophy). */
function cupResult(run: CupRun | null, result: MatchResult): CupResult | null {
  if (!run || result.stageId !== runStage(run)) return null;
  const { stages } = cupDef(run.cup);
  const next = result.cleared ? clearRunStage(run, result.accuracy) : run;
  const complete = isRunComplete(next) && isCupId(run.cup);
  return {
    id: run.cup,
    run: next,
    stageNumber: stages.indexOf(result.stageId) + 1,
    total: stages.length,
    trophy: complete ? trophyFor(next.accuracies) : null,
    average: next.accuracies.reduce((sum, a) => sum + a, 0) / Math.max(1, next.accuracies.length),
    newBest: false,
  };
}

export function App() {
  const save = useSaveStore();
  const { roster } = save;
  const debug = useMemo(() => isDebugMode(), []);
  const touchScheme = useControls() === 'touch';
  const [screen, setScreen] = useState<Screen>('title');
  const [squadStage, setSquadStage] = useState<StageDef | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [paused, setPaused] = useState(false);
  const [ended, setEnded] = useState<Ended | null>(null);
  const [showRecruit, setShowRecruit] = useState(false);
  const [showVictory, setShowVictory] = useState(false);
  const [showTrophy, setShowTrophy] = useState(false);
  // The cup being played (null for the Grand Final and Endless); a ref so the event handler reads it fresh.
  const [run, setRunState] = useState<CupRun | null>(null);
  const runRef = useRef<CupRun | null>(null);
  const setRun = useCallback((next: CupRun | null) => {
    runRef.current = next;
    setRunState(next);
  }, []);
  const [showSettings, setShowSettings] = useState(false);
  const [showCalibration, setShowCalibration] = useState(false);
  const [showHowTo, setShowHowTo] = useState(false);
  const [callout, setCallout] = useState<Callout | null>(null);
  const [moveCallout, setMoveCallout] = useState<Callout | null>(null);
  const [referee, setReferee] = useState<RefereeCall | null>(null);
  // The pre-stage briefing (before the count-in) and the pause menu's look at it again.
  const [briefing, setBriefing] = useState<Briefing | null>(null);
  const [reviewBriefing, setReviewBriefingState] = useState(false);
  // The Grand Final opens with the eight friends fusing into the boss, before its briefing and count-in.
  const [fusion, setFusion] = useState(false);
  // Tutorial coach cards, first one showing: the intro pair before the count-in, the rest freeze the song.
  const [coach, setCoachState] = useState<TutorialStep[]>([]);
  const coachRef = useRef<TutorialStep[]>([]);
  const setCoach = useCallback((next: TutorialStep[] | ((queue: TutorialStep[]) => TutorialStep[])) => {
    coachRef.current = typeof next === 'function' ? next(coachRef.current) : next;
    setCoachState(coachRef.current);
  }, []);
  const coachIntro = coach.length > 0 && TUTORIAL_INTRO.includes(coach[0]);
  const coachHold = coach.length > 0 && !coachIntro;
  const reviewRef = useRef(false);
  const setReviewBriefing = useCallback((on: boolean) => {
    reviewRef.current = on;
    setReviewBriefingState(on);
  }, []);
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

  // Debug only: exposes the live match controller so browser checks can drive a stage.
  useEffect(() => {
    if (!debug) return;
    (window as { __josistas?: unknown }).__josistas = { controller };
  }, [debug, controller]);

  useGamepadMenu(
    !session ||
      (!!briefing && !fusion) ||
      coach.length > 0 ||
      paused ||
      !!ended ||
      showSettings ||
      showCalibration ||
      showHowTo,
  );

  useEffect(() => {
    sound.setMuted(save.muted);
    sound.setMusicVolume(save.musicVolume / 100);
    sound.setEffectsVolume(save.effectsVolume / 100);
  }, [sound, save.muted, save.musicVolume, save.effectsVolume]);

  const theme: ThemeId | null = session
    ? showVictory || showTrophy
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

  // Start the song (or the wall clock without audio) for each new match, once its briefing is dismissed.
  const briefingUp = !!briefing || fusion || coachIntro;
  useEffect(() => {
    if (!controller || briefingUp) return;
    // Pause / Start while the briefing is open from the pause menu goes back to the menu.
    controller.onPauseToggle = () => {
      if (coachRef.current.length > 0) return;
      if (reviewRef.current) setReviewBriefing(false);
      else setPaused((p) => !p);
    };
    controller.onTutorialStop = (step) => setCoach((queue) => [...queue, step]);
    sound.unlock();
    const stage = controller.match.stage;
    const playing = sound.startSong(controller.match.chart, {
      swing: stage?.swing,
      cheerOnZa: stage?.cheerOnZa,
    });
    controller.start(playing ? sound : null);
    return () => {
      controller.onPauseToggle = null;
      controller.onTutorialStop = null;
      sound.stopSong();
      sound.pause(false);
    };
  }, [controller, sound, briefingUp, setReviewBriefing, setCoach]);

  useEffect(() => {
    if (!fusion) return;
    sound.unlock();
    sound.fusion();
    const timer = window.setTimeout(() => setFusion(false), FUSION_REVEAL_MS);
    return () => window.clearTimeout(timer);
  }, [fusion, sound]);

  // Pause freezes everything: the engine, the AudioContext (and its song clock) and CSS animations.
  useEffect(() => {
    if (!controller) return;
    controller.setPaused(paused || coachHold);
    sound.pause(paused || coachHold);
  }, [controller, sound, paused, coachHold]);

  const launch = useCallback(
    (stage: StageDef | null) => {
      sound.unlock();
      counter.current += 1;
      setPaused(false);
      setEnded(null);
      setShowRecruit(false);
      setShowVictory(false);
      setShowTrophy(false);
      setCallout(null);
      setMoveCallout(null);
      setReferee(null);
      setReviewBriefing(false);
      const briefed = useSaveStore.getState().briefedStages;
      setBriefing(stage && !stage.tutorial && !briefed.includes(stage.id) ? stageBriefing(stage.id) : null);
      setFusion(!!stage?.boss);
      setCoach(stage?.tutorial ? [...TUTORIAL_INTRO] : []);
      setSession({
        id: counter.current,
        stage,
        seats: tableSeats(useSaveStore.getState().roster),
        seed: `${Date.now()}-${counter.current}`,
      });
    },
    [sound, setReviewBriefing, setCoach],
  );

  const demoEnd = useRef(0);
  const leaveDemo = useCallback(() => {
    window.clearTimeout(demoEnd.current);
    setSession(null);
    setEnded(null);
    setPaused(false);
    setCallout(null);
    setMoveCallout(null);
    setReferee(null);
    setScreen('title');
  }, []);
  useDemoExit(!!session?.demo, leaveDemo);

  /** The autopilot plays a League stage from a cup already open with the current squad; nothing is saved. */
  const startDemo = () => {
    const state = useSaveStore.getState();
    const { clearedStages } = state.roster;
    const pool = CUPS.filter((cup) => isCupUnlocked(clearedStages, state.cupTrophies, cup.id)).flatMap(
      (cup) => cup.stages,
    );
    const stageId = pool[Math.floor(Math.random() * pool.length)] ?? 1;
    sound.unlock();
    counter.current += 1;
    setPaused(false);
    setEnded(null);
    setCallout(null);
    setMoveCallout(null);
    setReferee(null);
    setBriefing(null);
    setFusion(false);
    setCoach([]);
    setReviewBriefing(false);
    setSession({
      id: counter.current,
      stage: stageDef(stageId),
      seats: tableSeats(state.roster),
      seed: `${Date.now()}-${counter.current}`,
      demo: true,
    });
  };

  const quit = (to: Screen) => {
    setBriefing(null);
    setFusion(false);
    setCoach([]);
    setReviewBriefing(false);
    setRun(null);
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

  const openTutorial = () => {
    setRun(null);
    setScreen('map');
    launch(TUTORIAL_STAGE);
  };

  const openCup = (cup: CardId) => {
    const next = cup === 'final' ? null : startCup(cup);
    setRun(next);
    openSquad(stageDef(next ? runStage(next) : cupDef(cup).stages[0]));
  };

  const onEvents = useCallback(
    (events: GameEvent[]) => {
      for (const event of events) {
        const c = calloutFor(event);
        if (c) {
          counter.current += 1;
          setCallout({ ...c, key: counter.current });
        }
        const match = controller?.match;
        if (match?.stage?.tutorial && !session?.demo) {
          const step =
            event.type === 'colour_spawn' && match.colours?.spawned === 1
              ? 'colour'
              : event.type === 'colour_collected' && event.complete
                ? 'complete'
                : null;
          if (step) {
            controller?.setPaused(true);
            setCoach((queue) => [...queue, step]);
          }
        }
        const firstColourTip = match?.stage?.id === 1 && match.colours?.spawned === 1;
        const move = moveCalloutFor(event, firstColourTip);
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
      setCoach([]);
      if (session?.demo) {
        sound.whistle(true);
        if (result.cleared) sound.cheer();
        window.clearTimeout(demoEnd.current);
        demoEnd.current = window.setTimeout(leaveDemo, 3000);
        return;
      }
      const store = useSaveStore.getState();
      if (result.mode === 'endless') {
        const newBest = store.recordEndless(result);
        setEnded({
          result,
          extras: { homeExhibition: false, newBest },
          recruited: null,
          victory: false,
          cup: null,
        });
      } else if (session?.stage?.tutorial) {
        if (result.cleared) store.completeTutorial();
        setEnded({
          result,
          extras: { homeExhibition: false, newBest: false },
          recruited: null,
          victory: false,
          cup: null,
        });
      } else if (result.stageId !== null) {
        const outcome = store.recordStage(result.stageId, result.grade);
        const cup = cupResult(runRef.current, result);
        if (cup) setRun(cup.run);
        if (cup?.trophy && isCupId(cup.id)) cup.newBest = store.recordCup(cup.id, cup.trophy);
        setEnded({
          result,
          extras: { homeExhibition: outcome.homeExhibition, newBest: false },
          recruited: outcome.recruited,
          victory: outcome.leagueWon,
          cup,
        });
        setShowRecruit(!!outcome.recruited);
        setShowVictory(outcome.leagueWon && !outcome.recruited);
        setShowTrophy(!!cup?.trophy && !outcome.recruited);
      }
      sound.whistle(true);
      if (result.cleared) sound.cheer();
    },
    [referees, sound, setRun, controller, session, leaveDemo, setCoach],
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
          <CupSelect
            roster={roster}
            trophies={save.cupTrophies}
            unlockAll={save.unlockAllPartyMode}
            onPlay={openCup}
            tutorialDone={save.tutorialDone}
            onTutorial={openTutorial}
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
          run={run}
          onToggle={save.toggleActive}
          onCaptain={save.makeCaptain}
          onStart={() => launch(squadStage)}
          onBack={() => quit(squadStage ? 'map' : 'title')}
        />
      );
    return (
      <>
        <TitleScreen
          save={save}
          onLeague={() => setScreen('map')}
          onEndless={() => openSquad(null)}
          onDemo={startDemo}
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
  const cupDone = !!ended?.cup?.run && isRunComplete(ended.cup.run);
  const nextStage =
    run && ended?.cup && ended.result.cleared && !cupDone ? () => launch(stageDef(runStage(run))) : null;
  const bench = roster.unlockedIds.filter((id) => !session.seats.includes(id) && id !== BOSS_ID);
  const frozen = paused || showSettings || showCalibration || coachHold;

  return (
    <main
      className="flex h-dvh flex-col items-center gap-2 overflow-hidden p-2 sm:p-4"
      data-paused={frozen}
      onPointerDown={() => sound.unlock()}
    >
      <div className="flex min-h-0 w-full flex-1 items-stretch justify-center gap-2">
        {save.touchDpad && !ended && !session.demo && <TouchDpad controller={controller} />}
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
              onPause={() => {
                if (controller.running) setPaused(true);
              }}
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
              className={
                moveCallout.collect
                  ? 'pointer-events-none top-[14%] left-[12%]'
                  : 'pointer-events-none top-[14%] left-[30%]'
              }
              textClassName={
                moveCallout.collect ? 'text-[clamp(10px,1.7vw,22px)]' : 'text-[clamp(13px,2.4vw,24px)]'
              }
              icon={
                (moveCallout.move || moveCallout.collect) && (
                  <span className="inline-flex not-italic [-webkit-text-stroke:0]">
                    {moveCallout.move ? <MoveButtonGlyph move={moveCallout.move} /> : <CollectGlyph />}
                  </span>
                )
              }
              onDone={() => setMoveCallout(null)}
            />
          )}
          {referee && (
            <DogReferee key={referee.key} call={referee} paused={frozen} onDone={() => setReferee(null)} />
          )}
        </GameCanvas>
        {(touchScheme || save.touchDpad) && !ended && !session.demo && (
          <TouchFaceButtons controller={controller} />
        )}
      </div>
      <p className="rotate-hint items-center gap-2 text-sm text-white/80">
        <RotateCw className="size-4" aria-hidden="true" /> {josistasText[getLanguage()].rotate}
      </p>
      {fusion && <FusionReveal />}
      {coach[0] && !paused && !ended && !showSettings && !showCalibration && (
        <CoachCard key={coach[0]} step={coach[0]} onDone={() => setCoach((queue) => queue.slice(1))} />
      )}
      {briefing && !fusion && (
        <BriefingCard
          briefing={briefing}
          onDone={() => {
            useSaveStore.getState().markBriefed(briefing.stageId);
            setBriefing(null);
          }}
        />
      )}
      {paused && !ended && !showSettings && !showCalibration && stage && reviewBriefing && (
        <BriefingCard briefing={stageBriefing(stage.id)} review onDone={() => setReviewBriefing(false)} />
      )}
      {paused && !ended && !showSettings && !showCalibration && !reviewBriefing && (
        <PauseOverlay
          onResume={() => setPaused(false)}
          onRestart={() => launch(stage)}
          onQuit={() => quit(stage ? 'map' : 'title')}
          onSettings={() => setShowSettings(true)}
          onBriefing={stage && !stage.tutorial ? () => setReviewBriefing(true) : undefined}
        />
      )}
      {ended && !showRecruit && !showVictory && !showTrophy && (
        <ResultOverlay
          result={ended.result}
          extras={ended.extras}
          cup={ended.cup}
          onRetry={ended.cup && ended.result.cleared ? null : () => launch(stage)}
          onSquad={cupDone || stage?.tutorial ? null : () => openSquad(run ? stageDef(runStage(run)) : stage)}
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
            setShowTrophy(!!ended.cup?.trophy);
          }}
        />
      )}
      {showVictory && <VictoryOverlay onClose={() => setShowVictory(false)} />}
      {showTrophy && ended?.cup?.trophy && (
        <CupTrophyOverlay cup={ended.cup} onClose={() => setShowTrophy(false)} />
      )}
      {settingsModal}
      {calibration}
      {session.demo && <DemoBadge />}
    </main>
  );
}
