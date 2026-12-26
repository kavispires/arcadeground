import { isDebugMode } from '@shared/debug';
import { DemoBadge, useDemoExit } from '@shared/demo';
import { HubLink } from '@shared/HubLink';
import { getLanguage } from '@shared/i18n';
import { SettingsModal } from '@shared/ui/kit';
import { useGamepadMenu } from '@shared/useGamepadMenu';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { SoundEngine } from './audio/sound';
import { musicRate, type TrackId } from './audio/soundtrack';
import {
  campaignFighters,
  campaignUnlocks,
  firstArenaStage,
  newUnlocks,
  STAGE_COUNT,
  stageConfig,
  stageDef,
} from './engine/campaign';
import type { FriendId, GameEvent, GameMode, HudSnapshot, MatchConfig } from './engine/types';
import { type CampaignSave, useSaveStore } from './state/useSaveStore';
import { CampaignMap, NameSelect, StageIntro } from './ui/Campaign';
import { CharacterSelect } from './ui/CharacterSelect';
import { DogCameoView } from './ui/DogCameo';
import { type Cameo, DogCameos } from './ui/dogCameos';
import { FusionReveal } from './ui/FusionReveal';
import { GameCanvas } from './ui/GameCanvas';
import { GameHud } from './ui/GameHud';
import { GameController, type Session } from './ui/gameController';
import { MatchSetup } from './ui/MatchSetup';
import { type CampaignOutcome, HowToPlay, PhaseOverlay, TitleScreen } from './ui/Menus';
import { buildMatchConfig, fitSetup } from './ui/matchConfig';
import { emptyStats, type MatchStats, tallyEvents } from './ui/matchStats';
import { PowerUpCallout, type PowerUpSplash, splashFor } from './ui/PowerUpCallout';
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

type MenuScreen = 'title' | 'map' | 'intro' | 'select' | 'setup' | 'sprites';

/** Unlocks as the result screen should see them: arenas count once their first stage is cleared. */
function announcedUnlocks(campaign: CampaignSave, cleared: number) {
  const arenas = campaign.playedArenas.filter((arena) => firstArenaStage(arena) <= cleared);
  return campaignUnlocks(campaign.playerId ?? 'kavis', cleared, arenas);
}

export function App() {
  const save = useSaveStore();
  const [screen, setScreen] = useState<MenuScreen>('title');
  const [session, setSession] = useState<Session | null>(null);
  const [showHowTo, setShowHowTo] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [hud, setHud] = useState<HudSnapshot | null>(null);
  const [results, setResults] = useState<MatchStats>(emptyStats);
  const [newBest, setNewBest] = useState(false);
  const [cameo, setCameo] = useState<Cameo | null>(null);
  const [splash, setSplash] = useState<PowerUpSplash | null>(null);
  const splashCount = useRef(0);
  const [intro, setIntro] = useState<{ stage: number; seed: string; config: MatchConfig } | null>(null);
  /** The Campaign stage being played (null in free play). */
  const [campaignStage, setCampaignStage] = useState<number | null>(null);
  const [outcome, setOutcome] = useState<Pick<CampaignOutcome, 'won' | 'news'> | null>(null);
  const sessionCount = useRef(0);
  const stats = useRef<MatchStats>(emptyStats());
  const cameos = useMemo(() => new DogCameos(), []);
  const debug = useMemo(() => isDebugMode(), []);
  const player = save.campaign.playerId;
  const unlockAll = debug && save.campaign.unlockAll;
  const unlocks = useMemo(
    () => campaignUnlocks(player ?? 'kavis', save.campaign.cleared, save.campaign.playedArenas, unlockAll),
    [player, save.campaign.cleared, save.campaign.playedArenas, unlockAll],
  );
  const fighters = player ? campaignFighters(player, unlockAll ? STAGE_COUNT : save.campaign.cleared) : [];
  /** The last fighter picked, while still on offer; otherwise the starting character. */
  const fighterFor = (id: FriendId) => {
    const last = save.campaign.fighter;
    return last && fighters.includes(last) ? last : id;
  };

  const sound = useMemo(() => new SoundEngine(), []);
  useEffect(() => () => sound.dispose(), [sound]);

  const controller = useMemo(
    () => (session ? new GameController(session.config, { cheats: debug, demo: session.demo }) : null),
    [session, debug],
  );

  const phase = hud?.phase;
  useGamepadMenu(!session || showSettings || phase === 'paused' || phase === 'match_end');

  // A level's song starts from the top on GO! (not under the intro) and stops at the match end for the jingle.
  const [musicSession, setMusicSession] = useState<number | null>(null);
  if (session && phase === 'playing' && musicSession !== session.id) setMusicSession(session.id);
  const track: TrackId | null = !session
    ? 'menu'
    : musicSession !== session.id || phase === 'match_end'
      ? null
      : session.config.boss
        ? 'boss'
        : session.config.arena;
  const fusionReveal = hud?.fusionReveal === true;
  useEffect(() => {
    sound.muted = save.muted;
    sound.setEffectsVolume(save.muted ? 0 : save.effectsVolume / 100);
    const update = () => {
      const level = !session
        ? 0.48
        : phase === 'paused' || phase === 'match_end' || fusionReveal
          ? 0.24
          : 0.62;
      sound.setMusic(track, save.muted || document.hidden ? 0 : level * (save.musicVolume / 100));
    };
    update();
    document.addEventListener('visibilitychange', update);
    return () => document.removeEventListener('visibilitychange', update);
  }, [sound, save.muted, save.effectsVolume, save.musicVolume, track, session, phase, fusionReveal]);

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

  const launch = useCallback(
    (config: Session['config'], demo = false) => {
      sound.unlock();
      sessionCount.current += 1;
      stats.current = emptyStats();
      setResults(emptyStats());
      setHud(null);
      setNewBest(false);
      setOutcome(null);
      setCameo(null);
      setSplash(null);
      setSession({
        config: { ...config, seed: `${Date.now()}-${sessionCount.current}` },
        id: sessionCount.current,
        demo,
      });
    },
    [sound],
  );

  const freePlayer = unlocks.characters.includes(save.preferredCharacter)
    ? save.preferredCharacter
    : (player ?? save.preferredCharacter);

  const startFromSetup = () => {
    setCampaignStage(null);
    launch(buildMatchConfig(useSaveStore.getState().setup, freePlayer, '', unlocks));
  };

  const openStage = (stage: number) => {
    if (!player) return;
    setSession(null);
    const seed = `${Date.now()}`;
    setIntro({ stage, seed, config: stageConfig(stage, player, seed, fighterFor(player)) });
    setScreen('intro');
  };

  const playStage = () => {
    if (!intro) return;
    save.markArenaPlayed(stageDef(intro.stage).arena);
    setCampaignStage(intro.stage);
    launch(intro.config);
  };

  /** A one-trophy match on unlocked content with a random unlocked character, played by a CPU. */
  const startDemo = () => {
    setCampaignStage(null);
    const pick = <T,>(list: readonly T[]): T => list[Math.floor(Math.random() * list.length)];
    const setup = {
      ...save.setup,
      mode: unlocks.modes.length ? pick(unlocks.modes) : ('battle' as const),
      arena: pick(unlocks.arenas),
      layout: 'classic' as const,
      cpuCount: 3 as const,
      cpuPicks: [null, null, null],
      cpuDifficulty: 'normal' as const,
      trophiesToWin: 1 as const,
      roundSeconds: 90 as const,
      equalStats: false,
    };
    launch(buildMatchConfig(setup, pick(unlocks.characters), '', unlocks), true);
  };

  const demoEnd = useRef(0);
  const leaveDemo = useCallback(() => {
    window.clearTimeout(demoEnd.current);
    setSession(null);
    setScreen('title');
  }, []);
  useDemoExit(!!session?.demo, leaveDemo);

  const toMap = () => {
    setSession(null);
    setScreen('map');
  };

  const onEvents = useCallback(
    (events: GameEvent[]) => {
      if (!controller) return;
      tallyEvents(stats.current, events);
      const picked = splashFor(events, getLanguage());
      if (picked) {
        splashCount.current += 1;
        setSplash({ ...picked, key: splashCount.current });
      }
      const got = cameos.handle(events, performance.now());
      if (got) {
        setCameo(got);
        sound.bark(got.dog.barkPitch, 0.25);
      }
      for (const event of events) {
        if (event.type === 'match_end' && session?.demo) {
          demoEnd.current = window.setTimeout(leaveDemo, 3000);
        } else if (event.type === 'match_end') {
          const { state } = controller;
          const p1 = state.bombers.find((b) => b.id === 'p1');
          setResults(structuredClone(stats.current));
          setNewBest(
            useSaveStore.getState().recordMatch({
              mode: state.mode,
              arena: state.arena,
              won: event.winnerId === 'p1',
              coins: p1?.coins ?? 0,
            }),
          );
          if (campaignStage !== null) {
            const store = useSaveStore.getState();
            const won = event.winnerId === 'p1';
            const before = announcedUnlocks(store.campaign, store.campaign.cleared);
            if (won) store.clearStage(campaignStage);
            const { campaign } = useSaveStore.getState();
            setOutcome({ won, news: newUnlocks(before, announcedUnlocks(campaign, campaign.cleared)) });
          }
        }
      }
    },
    [controller, cameos, sound, campaignStage, session, leaveDemo],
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
    />
  );

  if (!session || !controller) {
    if (screen === 'sprites' && debug) return <SpriteInspector onClose={() => setScreen('title')} />;
    if (!player) {
      return (
        <>
          <NameSelect
            onPick={(id) => {
              sound.unlock();
              save.setPlayer(id);
              setScreen('title');
            }}
          />
          <HubLink />
        </>
      );
    }
    if (screen === 'map') {
      return (
        <CampaignMap
          player={player}
          cleared={save.campaign.cleared}
          unlockAll={unlockAll}
          onPlay={(stage) => {
            sound.unlock();
            openStage(stage);
          }}
          onBack={() => setScreen('title')}
        />
      );
    }
    if (screen === 'intro' && intro) {
      return (
        <StageIntro
          stage={intro.stage}
          config={intro.config}
          player={player}
          firstTime={intro.stage > save.campaign.cleared}
          fighters={fighters}
          onFighter={(id) => {
            save.setFighter(id);
            setIntro({ ...intro, config: stageConfig(intro.stage, player, intro.seed, id) });
          }}
          onPlay={playStage}
          onBack={() => setScreen('map')}
        />
      );
    }
    if (screen === 'select') {
      return (
        <CharacterSelect
          selected={freePlayer}
          unlocked={unlocks.characters}
          onSelect={save.setPreferredCharacter}
          onBack={() => setScreen('title')}
          onNext={() => setScreen('setup')}
        />
      );
    }
    if (screen === 'setup') {
      return (
        <MatchSetup
          setup={fitSetup(save.setup, unlocks)}
          unlocks={unlocks}
          human={freePlayer}
          onChange={save.setSetup}
          onBack={() => setScreen('select')}
          onStart={startFromSetup}
        />
      );
    }
    return (
      <>
        <TitleScreen
          save={save}
          player={player}
          modes={unlocks.modes}
          campaignComplete={save.campaign.cleared >= STAGE_COUNT}
          onCampaign={() => {
            sound.unlock();
            setScreen('map');
          }}
          onUnlockAll={debug ? save.setUnlockAll : undefined}
          onStart={(mode: GameMode) => {
            sound.unlock();
            save.setSetup({ ...save.setup, mode });
            setScreen('select');
          }}
          onHowTo={() => setShowHowTo(true)}
          onDemo={startDemo}
          onSettings={() => setShowSettings(true)}
          onReset={save.resetSave}
          onSprites={debug ? () => setScreen('sprites') : undefined}
        />
        {showHowTo && <HowToPlay onClose={() => setShowHowTo(false)} />}
        {settings}
        <HubLink />
      </>
    );
  }

  return (
    <main
      className={`flex h-dvh flex-col items-center gap-2 overflow-hidden p-2 sm:p-4 ${
        coarsePointer && shortLandscape ? 'pr-44! pl-44!' : ''
      }`}
      onPointerDown={() => sound.unlock()}
    >
      <GameCanvas
        key={session.id}
        controller={controller}
        sound={sound}
        onHud={setHud}
        onEvents={onEvents}
        header={
          hud && (
            <GameHud
              hud={hud}
              muted={save.muted}
              onToggleMute={() => {
                sound.unlock();
                save.toggleMute();
              }}
              onPause={() => controller.pause()}
            />
          )
        }
      >
        {fusionReveal && <FusionReveal paused={phase === 'paused'} />}
        {hud && !session.demo && !(campaignStage !== null && phase === 'match_end' && !outcome) && (
          <PhaseOverlay
            hud={hud}
            stats={results}
            newBest={newBest}
            campaign={
              campaignStage !== null && outcome
                ? {
                    stage: campaignStage,
                    ...outcome,
                    onNext:
                      outcome.won && campaignStage < STAGE_COUNT ? () => openStage(campaignStage + 1) : null,
                    onMap: toMap,
                  }
                : null
            }
            onResume={() => controller.resume()}
            onRestart={() => launch(session.config)}
            onSettings={() => setShowSettings(true)}
            onMenu={() => {
              if (campaignStage !== null) return toMap();
              setSession(null);
              setScreen('title');
            }}
            onNextRound={() => controller.continueRound()}
          />
        )}
        {splash && (
          <PowerUpCallout
            key={splash.key}
            splash={splash}
            paused={phase === 'paused'}
            onDone={() => setSplash(null)}
          />
        )}
        {cameo && (
          <DogCameoView
            key={cameo.key}
            cameo={cameo}
            paused={phase === 'paused'}
            onDone={() => setCameo(null)}
          />
        )}
      </GameCanvas>
      {coarsePointer && !session.demo && (
        <TouchControls
          controller={controller}
          hud={hud}
          onPress={() => sound.unlock()}
          overlay={shortLandscape}
        />
      )}
      {settings}
      {session.demo && <DemoBadge />}
    </main>
  );
}
