import { isDebugMode } from '@shared/debug';
import { DemoBadge, useDemoExit } from '@shared/demo';
import { HubLink } from '@shared/HubLink';
import { useLanguage, useTranslation } from '@shared/i18n';
import { useGamepadMenu } from '@shared/useGamepadMenu';
import { Pause } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { renderSong } from './audio/music';
import { SoundEngine } from './audio/sound';
import { brigadeiroRush, type SongId } from './audio/soundtrack';
import { ITEM_TYPES } from './engine/constants';
import {
  addRacePoints,
  cupField,
  isCcUnlocked,
  isRacerUnlocked,
  isTrackUnlocked,
  playableCc,
  type RaceOutcome,
  type Standing,
  type Trophy,
} from './engine/progression';
import { BOSS_ID, PLAYABLE_IDS, RACERS } from './engine/racers';
import { debugFireItem, humanKart, type RaceResult, raceResults } from './engine/simulation';
import { CUP_TRACKS, TRACK_IDS, TRACKS } from './engine/tracks';
import type { CupId, GameEvent, GameMode, HudSnapshot, ItemType, RaceConfig, RacerId } from './engine/types';
import { cupName, trackName } from './i18n/content';
import { tdKartText } from './i18n/text';
import { type RaceSetup, useSaveStore } from './state/useSaveStore';
import { ChooseRacer } from './ui/ChooseRacer';
import { CupSelect } from './ui/CupSelect';
import { FusionReveal } from './ui/FusionReveal';
import { GameCanvas } from './ui/GameCanvas';
import { GameController } from './ui/gameController';
import { CALLOUTS, type Callout, formatTime, Hud, Officials } from './ui/Hud';
import { HowToPlay, PauseOverlay, SettingsModal, Title } from './ui/Menus';
import { Banner, Podium, type ResultAction, ResultsOverlay } from './ui/Results';
import { SpriteInspector } from './ui/SpriteInspector';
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

type Screen = 'title' | 'setup' | 'sprites' | 'podium';

/** A Grand Prix in progress: the cup, the race index (0-2) and the standings before that race. */
type GpRun = { cup: CupId; race: number; standings: Standing[] };

/** `instantFusionSkip`: the boss fusion was already seen this visit, so it can be skipped right away. */
type Session = {
  id: number;
  config: RaceConfig;
  gp: GpRun | null;
  instantFusionSkip: boolean;
  /** Title-screen demo: the CPU drives the player's kart and nothing is recorded. */
  demo?: boolean;
};

/** What the results card shows once the race is over (recorded exactly once per session). */
type Finish = {
  sessionId: number;
  results: RaceResult[];
  outcome: RaceOutcome | null;
  standings: Standing[] | null;
  record: { lap: boolean; total: boolean } | null;
  lapTimes: number[];
  bossWon: boolean | null;
};

const GP_RACES = 3;

/** The item boxes' items from Settings (undefined = every item, the default table). */
function currentItems(enabledItems = useSaveStore.getState().enabledItems): RaceConfig['items'] {
  return enabledItems.length < ITEM_TYPES.length ? [...enabledItems] : undefined;
}

function raceConfig(mode: GameMode, setup: RaceSetup, player: RacerId, gp: GpRun | null): RaceConfig {
  const seed = Date.now();
  const { progress } = useSaveStore.getState();
  const cc = playableCc(progress, setup.cc);
  const items = currentItems();
  if (gp) {
    return {
      mode: 'grand_prix',
      trackId: CUP_TRACKS[gp.cup][gp.race],
      cc,
      playerRacer: player,
      cpuRacers: cupField(gp.cup, player),
      equalStats: false,
      seed,
      items,
    };
  }
  if (mode === 'boss_showdown') {
    if (setup.rainbow8) {
      return {
        mode: 'single_race',
        trackId: 'fliperama_prism',
        cc,
        playerRacer: player,
        cpuRacers: cupField('rainbow', player),
        equalStats: false,
        seed,
        items,
      };
    }
    return {
      mode,
      trackId: 'fliperama_prism',
      cc,
      playerRacer: player,
      cpuRacers: [],
      equalStats: false,
      seed,
      items,
    };
  }
  if (mode === 'time_trial') {
    return {
      mode,
      trackId: setup.trackId,
      cc,
      playerRacer: player,
      cpuRacers: [],
      equalStats: false,
      seed,
      items,
      mushrooms: 3,
    };
  }
  return {
    mode: 'single_race',
    trackId: setup.trackId,
    cc,
    playerRacer: player,
    cpuRacers: cupField(TRACKS[setup.trackId].cup, player),
    equalStats: setup.equalStats,
    seed,
    items,
  };
}

const pick = <T,>(list: readonly T[]): T => list[Math.floor(Math.random() * list.length)];

/** A single race on a random unlocked track with a random unlocked racer, driven by the CPU. */
function demoConfig(): RaceConfig {
  const { progress } = useSaveStore.getState();
  const trackId = pick(TRACK_IDS.filter((id) => isTrackUnlocked(progress, id)));
  const player = pick(PLAYABLE_IDS.filter((id) => isRacerUnlocked(progress, id)));
  return {
    mode: 'single_race',
    trackId,
    cc: playableCc(progress, '150cc'),
    playerRacer: player,
    cpuRacers: cupField(TRACKS[trackId].cup, player),
    equalStats: false,
    seed: Date.now(),
    items: currentItems(),
    autopilot: true,
  };
}

function songFor(config: RaceConfig | undefined): SongId {
  if (!config) return 'menu';
  if (config.mode === 'boss_showdown') return 'boss';
  return TRACKS[config.trackId].theme;
}

export function App() {
  const save = useSaveStore();
  const language = useLanguage();
  const text = useTranslation(tdKartText);
  const debug = useMemo(() => isDebugMode(), []);
  const [screen, setScreen] = useState<Screen>('title');
  const [mode, setMode] = useState<GameMode>('grand_prix');
  const [session, setSession] = useState<Session | null>(null);
  const [hud, setHud] = useState<HudSnapshot | null>(null);
  const [paused, setPaused] = useState(false);
  const [finish, setFinish] = useState<Finish | null>(null);
  const [callout, setCallout] = useState<Callout | null>(null);
  const [showGo, setShowGo] = useState(false);
  const [showHowTo, setShowHowTo] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [podium, setPodium] = useState<{
    cup: CupId;
    standings: Standing[];
    trophy: Trophy | null;
    unlocked200: boolean;
  } | null>(null);
  const sessionCount = useRef(0);
  const demoEnd = useRef(0);
  const fusionSeen = useRef(false);
  const calloutCount = useRef(0);
  const minimapRef = useRef<HTMLCanvasElement>(null);
  const progress = save.progress;
  const player = save.setup.racer ?? progress.starterId;

  const coarsePointer = useMediaQuery('(pointer: coarse)');
  const shortLandscape = useMediaQuery('(orientation: landscape) and (max-height: 520px)');

  // Keep the remembered course selectable (a new starter may not own the default one yet).
  const setupTrack = save.setup.trackId;
  const setSetup = save.setSetup;
  useEffect(() => {
    if (isTrackUnlocked(progress, setupTrack)) return;
    const open = TRACK_IDS.find((id) => isTrackUnlocked(progress, id));
    if (open) setSetup({ trackId: open });
  }, [progress, setupTrack, setSetup]);

  const sound = useMemo(() => new SoundEngine(), []);
  useEffect(() => () => sound.dispose(), [sound]);

  const controller = useMemo(
    () =>
      session
        ? new GameController(session.config, {
            cheats: debug,
            instantFusionSkip: session.instantFusionSkip,
          })
        : null,
    [session, debug],
  );

  useEffect(() => {
    if (!controller) return;
    controller.autoGas = save.autoGas && coarsePointer;
    controller.onPauseToggle = () => {
      if (controller.paused) {
        controller.resume();
        setPaused(false);
      } else if (controller.state.phase !== 'finished') {
        controller.pause();
        setPaused(true);
      }
    };
    controller.onMute = () => {
      sound.unlock();
      useSaveStore.getState().toggleMute();
    };
  }, [controller, save.autoGas, coarsePointer, sound]);

  // Items changed in Settings mid-race (pause menu) apply from the next item box on.
  const enabledItems = save.enabledItems;
  useEffect(() => {
    if (controller)
      controller.state.config = { ...controller.state.config, items: currentItems(enabledItems) };
  }, [controller, enabledItems]);

  // Debug mode only: the live race controller, for poking at state from the console or browser tests.
  useEffect(() => {
    if (!debug) return;
    const w = window as unknown as { __tdKartDebug?: unknown };
    w.__tdKartDebug = {
      controller,
      fire: (kartId: string, item: ItemType) => controller && debugFireItem(controller.state, kartId, item),
    };
    return () => {
      delete w.__tdKartDebug;
    };
  }, [debug, controller]);

  const raceOver = hud?.phase === 'finished';
  useGamepadMenu(!session || paused || showSettings || showHowTo || raceOver);

  // Render the Super Brigadeiro song during the countdown, before anyone can eat one.
  useEffect(() => {
    if (!session) return;
    const id = window.setTimeout(() => renderSong('brigadeiro'), 300);
    return () => window.clearTimeout(id);
  }, [session]);

  // The Rainbow Showdown's boss fusion plays over silence; the boss song starts with the countdown.
  const fusion = session?.config.mode === 'boss_showdown' && (!hud || hud.phase === 'fusion');
  const song: SongId =
    screen === 'podium' ? 'podium' : session && brigadeiroRush(hud) ? 'brigadeiro' : songFor(session?.config);
  useEffect(() => {
    sound.muted = save.muted;
    sound.setEffectsVolume(save.muted ? 0 : save.effectsVolume / 100);
    const update = () => {
      if (fusion) {
        sound.stopMusic();
        return;
      }
      const level = !session ? 0.5 : paused || raceOver ? 0.25 : 0.6;
      sound.setMusic(song, save.muted || document.hidden ? 0 : level * (save.musicVolume / 100));
    };
    update();
    document.addEventListener('visibilitychange', update);
    return () => document.removeEventListener('visibilitychange', update);
  }, [sound, save.muted, save.effectsVolume, save.musicVolume, song, session, paused, raceOver, fusion]);

  useEffect(() => {
    const unlock = () => sound.unlock();
    const onKey = (event: KeyboardEvent) => {
      if (session) return; // The race controller owns M during a race.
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
  }, [sound, session]);

  useEffect(() => {
    if (!showGo) return;
    const id = window.setTimeout(() => setShowGo(false), 1000);
    return () => window.clearTimeout(id);
  }, [showGo]);

  const launch = useCallback(
    (config: RaceConfig, gp: GpRun | null, demo = false) => {
      sound.unlock();
      sessionCount.current += 1;
      const boss = config.mode === 'boss_showdown';
      const instantFusionSkip = boss && fusionSeen.current;
      if (boss) fusionSeen.current = true;
      setHud(null);
      setPaused(false);
      setFinish(null);
      setCallout(null);
      setShowGo(false);
      setSession({
        id: sessionCount.current,
        // Retry / Race again / Restart replay a race's config: refresh the items so Settings changes apply.
        config: { ...config, items: currentItems(), seed: `${Date.now()}-${sessionCount.current}` },
        gp,
        instantFusionSkip,
        demo,
      });
    },
    [sound],
  );

  const startFromSetup = () => {
    if (!player) return;
    const { setup } = useSaveStore.getState();
    const gp = mode === 'grand_prix' ? { cup: setup.cup, race: 0, standings: [] } : null;
    launch(raceConfig(mode, setup, player, gp), gp);
  };

  const toTitle = () => {
    window.clearTimeout(demoEnd.current);
    setSession(null);
    setFinish(null);
    setPaused(false);
    setScreen('title');
  };

  useDemoExit(!!session?.demo, toTitle);

  const toSetup = () => {
    setSession(null);
    setFinish(null);
    setPaused(false);
    setScreen('setup');
  };

  const showCallout = (text: string, tone: Callout['tone']) => {
    calloutCount.current += 1;
    setCallout({ id: calloutCount.current, text, tone });
  };

  const recordFinish = (current: Session, ctrl: GameController) => {
    const { state } = ctrl;
    const results = raceResults(state);
    const human = humanKart(state);
    const rank = human?.rank ?? results.length;
    const store = useSaveStore.getState();
    let outcome: RaceOutcome | null = null;
    let standings: Standing[] | null = null;
    let record: Finish['record'] = null;
    let bossWon: boolean | null = null;
    const { config } = current;
    if (current.gp) {
      outcome = store.recordGpRace(config.trackId, config.playerRacer, rank);
      standings = addRacePoints(current.gp.standings, results);
    } else if (config.mode === 'time_trial' && human?.finishTimeMs) {
      record = store.recordTrial(
        config.trackId,
        config.cc,
        Math.min(...human.lapTimesMs),
        human.finishTimeMs,
      );
    } else if (config.mode === 'boss_showdown') {
      bossWon = rank === 1;
      if (bossWon) store.winBoss();
    }
    setFinish({
      sessionId: current.id,
      results,
      outcome,
      standings,
      record,
      lapTimes: human ? [...human.lapTimesMs] : [],
      bossWon,
    });
  };

  const onEvents = (events: GameEvent[]) => {
    if (!controller || !session) return;
    const humanId = humanKart(controller.state)?.id;
    for (const event of events) {
      if (event.type === 'go') {
        showCallout(CALLOUTS.go, 'go');
        setShowGo(true);
      } else if (event.type === 'lap' && event.kartId === humanId) {
        if (event.final) showCallout(CALLOUTS.finalLap, 'final');
        else showCallout(CALLOUTS.lap(event.lap, controller.state.laps), 'lap');
      } else if (event.type === 'finish' && event.kartId === humanId) {
        showCallout(CALLOUTS.finish, 'finish');
      } else if (event.type === 'race_end' && session.demo) {
        demoEnd.current = window.setTimeout(toTitle, 3000);
      } else if (event.type === 'race_end' && finish?.sessionId !== session.id) {
        recordFinish(session, controller);
      }
    }
  };

  const settings = showSettings && (
    <SettingsModal
      preferences={save}
      autoGas={save.autoGas}
      onToggleMute={() => {
        sound.unlock();
        save.toggleMute();
      }}
      onVolume={save.setVolume}
      onAutoGas={save.setAutoGas}
      enabledItems={save.enabledItems}
      onItem={save.setItemEnabled}
      onClose={() => setShowSettings(false)}
    />
  );

  if (!session || !controller) {
    if (!progress.starterId || !player) {
      return (
        <>
          <ChooseRacer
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
    if (screen === 'sprites' && debug) return <SpriteInspector onClose={() => setScreen('title')} />;
    if (screen === 'podium' && podium) {
      return (
        <Podium
          heading={text.podium.title(cupName(podium.cup, language))}
          standings={podium.standings}
          playerRacer={player}
          trophy={podium.trophy}
          unlocked200={podium.unlocked200}
          onContinue={() => {
            setPodium(null);
            setScreen('setup');
          }}
        />
      );
    }
    if (screen === 'setup') {
      return (
        <>
          <CupSelect
            mode={mode}
            setup={{ ...save.setup, racer: player }}
            progress={progress}
            onChange={save.setSetup}
            onMode={setMode}
            onStart={startFromSetup}
            onBack={() => setScreen('title')}
          />
          <HubLink />
        </>
      );
    }
    return (
      <>
        <Title
          progress={progress}
          autoGas={save.autoGas}
          debugTools={debug}
          onMode={(next) => {
            sound.unlock();
            setMode(next);
            setScreen('setup');
          }}
          onSettings={() => setShowSettings(true)}
          onHowTo={() => setShowHowTo(true)}
          onDemo={() => launch(demoConfig(), null, true)}
          onInspector={() => setScreen('sprites')}
          onUnlockAll={save.setUnlockAll}
          onReset={save.resetSave}
        />
        {showHowTo && <HowToPlay autoGas={save.autoGas} onClose={() => setShowHowTo(false)} />}
        {settings}
        <HubLink />
      </>
    );
  }

  const { config, gp } = session;
  const results = finish?.sessionId === session.id ? finish : null;
  const r = text.results;
  const boss = RACERS[BOSS_ID].name;

  let overlay = null;
  if (results && raceOver && !session.demo) {
    const actions: ResultAction[] = [];
    let heading = r.title;
    let subheading: string | undefined = trackName(config.trackId, language);
    let banner = null;
    let notes = null;
    if (gp && results.outcome && results.standings) {
      const standings = results.standings;
      heading = cupName(gp.cup, language);
      subheading = `${r.raceNumber(gp.race + 1, GP_RACES)} · ${trackName(config.trackId, language)}`;
      if (results.outcome.recruited) {
        const name = RACERS[results.outcome.recruited].name;
        banner = <Banner title={r.joined} line={r.joinedLine(name)} />;
      } else if (results.outcome.homeCleared) {
        banner = <Banner title={r.homeCleared} />;
      }
      notes = <p className="text-sm text-white/75">{results.outcome.advance ? r.advance : r.retryPrompt}</p>;
      if (results.outcome.advance) {
        if (gp.race + 1 < GP_RACES) {
          actions.push({
            label: r.nextRace,
            primary: true,
            onClick: () => {
              const next = { cup: gp.cup, race: gp.race + 1, standings };
              launch(raceConfig('grand_prix', save.setup, config.playerRacer, next), next);
            },
          });
        } else {
          actions.push({
            label: r.cupResults,
            primary: true,
            onClick: () => {
              const place = standings.findIndex((s) => s.racerId === config.playerRacer) + 1;
              const had200 = isCcUnlocked(useSaveStore.getState().progress, '200cc');
              const trophy = useSaveStore.getState().awardCupTrophy(gp.cup, config.cc, place);
              const unlocked200 = !had200 && isCcUnlocked(useSaveStore.getState().progress, '200cc');
              setPodium({ cup: gp.cup, standings, trophy, unlocked200 });
              setSession(null);
              setFinish(null);
              setScreen('podium');
            },
          });
        }
      } else {
        actions.push({ label: r.retry, primary: true, onClick: () => launch({ ...config }, gp) });
      }
      actions.push({ label: r.quit, back: true, onClick: toSetup });
    } else {
      if (config.mode === 'time_trial') {
        heading = r.trialTitle;
        const best = results.lapTimes.length ? Math.min(...results.lapTimes) : 0;
        const total = humanKart(controller.state)?.finishTimeMs ?? 0;
        if (results.record?.lap || results.record?.total) banner = <Banner title={r.newRecord} />;
        notes = (
          <dl className="grid grid-cols-[auto_auto] gap-x-4 text-sm">
            {results.lapTimes.map((ms, i) => (
              <div key={i} className="contents">
                <dt className="text-white/60">
                  {r.lapTimes} {i + 1}
                </dt>
                <dd className="font-mono tabular-nums">{formatTime(ms)}</dd>
              </div>
            ))}
            <dt className="text-white/60">{r.bestLap}</dt>
            <dd className="font-mono tabular-nums">{formatTime(best)}</dd>
            <dt className="text-white/60">{r.total}</dt>
            <dd className="font-mono tabular-nums">{formatTime(total)}</dd>
          </dl>
        );
      } else if (results.bossWon !== null) {
        banner = results.bossWon ? (
          <Banner title={r.bossWin(boss)} line={r.bossWinLine(boss)} />
        ) : (
          <p className="font-display text-xl font-black text-white/80">{r.bossLose(boss)}</p>
        );
      }
      actions.push({ label: r.raceAgain, primary: true, onClick: () => launch({ ...config }, null) });
      actions.push({ label: r.changeSetup, onClick: toSetup });
      actions.push({ label: r.quit, back: true, onClick: toTitle });
    }
    overlay = (
      <ResultsOverlay
        heading={heading}
        subheading={subheading}
        results={config.mode === 'time_trial' ? results.results.filter((x) => x.isHuman) : results.results}
        standings={results.standings ?? undefined}
        playerRacer={config.playerRacer}
        banner={banner}
        notes={notes}
        actions={actions}
      />
    );
  }

  return (
    <main
      className={`flex h-dvh flex-col items-center gap-2 overflow-hidden p-2 sm:p-4 ${
        coarsePointer && shortLandscape ? 'pr-44! pl-44!' : ''
      }`}
      data-paused={paused}
      onPointerDown={() => sound.unlock()}
    >
      <GameCanvas
        key={session.id}
        controller={controller}
        sound={sound}
        onHud={setHud}
        onEvents={onEvents}
        minimapRef={minimapRef}
      >
        <Officials hud={hud} showGo={showGo} paused={paused} />
        <Hud
          hud={hud}
          minimapRef={minimapRef}
          callout={callout}
          paused={paused}
          onCalloutDone={() => setCallout(null)}
        />
        {hud?.phase === 'fusion' && (
          <FusionReveal instantSkip={session.instantFusionSkip} onSkip={() => controller.skipFusion()} />
        )}
        {!raceOver && !session.demo && (
          <button
            type="button"
            aria-label={text.race.pauseButton}
            onClick={() => controller.togglePause()}
            className="absolute top-1 left-1/2 z-20 -translate-x-1/2 rounded-full bg-black/45 p-1.5 text-white/85 hover:bg-black/70 focus-visible:outline-2 focus-visible:outline-accent-bright"
          >
            <Pause className="size-4" aria-hidden="true" />
          </button>
        )}
      </GameCanvas>
      {coarsePointer && !raceOver && !session.demo && (
        <TouchControls
          controller={controller}
          autoGas={save.autoGas}
          onAutoGas={save.setAutoGas}
          onPress={() => sound.unlock()}
          overlay={shortLandscape}
        />
      )}
      {paused && !showSettings && (
        <PauseOverlay
          autoGas={save.autoGas}
          onResume={() => controller.togglePause()}
          onRestart={() => launch({ ...config }, gp)}
          onSettings={() => setShowSettings(true)}
          onQuit={gp ? toSetup : toTitle}
        />
      )}
      {overlay}
      {settings}
      {session.demo && <DemoBadge />}
    </main>
  );
}
