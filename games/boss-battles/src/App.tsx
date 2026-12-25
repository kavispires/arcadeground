import { isDebugMode } from '@shared/debug';
import { DemoBadge, useDemoExit } from '@shared/demo';
import { HubLink } from '@shared/HubLink';
import { useLanguage, useTranslation } from '@shared/i18n';
import { SettingsModal } from '@shared/ui/kit';
import { useGamepadMenu } from '@shared/useGamepadMenu';
import { Pause, Smartphone } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { SoundEngine } from './audio/soundEngine';
import { battleSong, type SongId } from './audio/soundtrack';
import { CHARACTERS, FINAL_BOSS_ID, REGULAR_IDS } from './engine/characters';
import {
  type ClearOutcome,
  FINAL_NODE,
  isNodeUnlocked,
  nextNode,
  nodeBoss,
  playableIds,
} from './engine/overworld';
import { freshSeed } from './engine/prng';
import type { BattleConfig, CharacterId, GameEvent, HudSnapshot } from './engine/types';
import { bossBattlesText } from './i18n/text';
import { useSaveStore } from './state/useSaveStore';
import { type Banner, BannerCallout, BattleHud, PowerUpSplash, type PowerUpSplashData } from './ui/BattleHud';
import { ChooseHero, SwapHero } from './ui/ChooseHero';
import { FreeBattle } from './ui/FreeBattle';
import { GameCanvas } from './ui/GameCanvas';
import { GameController } from './ui/gameController';
import {
  DefeatOverlay,
  FreeWinOverlay,
  GameComplete,
  HowToPlay,
  PauseOverlay,
  RecruitOverlay,
  Title,
} from './ui/Menus';
import { OverworldView } from './ui/OverworldView';
import { SpriteInspector } from './ui/SpriteInspector';
import { StorySlides } from './ui/Story';
import { type Story, storyAfterBattle, storyBeforeBattle } from './ui/storyline';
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

/** Free Battle's rank-curve slot: the middle of the eight map fights. */
const FREE_BATTLE_SLOT = 5;

type ScreenId = 'title' | 'overworld' | 'free' | 'sprites';

/** `free`: a Free Battle (nothing is saved); `demo`: the autopilot plays (nothing is saved). */
type Session = { id: number; config: BattleConfig; demo?: boolean; free?: boolean };

/** What the end-of-fight card shows (recorded exactly once per session). */
type Result =
  | { sessionId: number; kind: 'won'; outcome: ClearOutcome; time: number; score: number }
  | { sessionId: number; kind: 'free_won'; time: number; score: number }
  | { sessionId: number; kind: 'lost' };

export function App() {
  const store = useSaveStore();
  const { save } = store;
  useLanguage();
  const text = useTranslation(bossBattlesText);
  const debug = useMemo(() => isDebugMode(), []);
  const [screen, setScreen] = useState<ScreenId>('title');
  const [session, setSession] = useState<Session | null>(null);
  const [hud, setHud] = useState<HudSnapshot | null>(null);
  const [paused, setPaused] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const [banner, setBanner] = useState<Banner | null>(null);
  const [powerUp, setPowerUp] = useState<PowerUpSplashData | null>(null);
  const [showHowTo, setShowHowTo] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showSwap, setShowSwap] = useState(false);
  const [showComplete, setShowComplete] = useState(false);
  const [story, setStory] = useState<{ story: Story; then: () => void; node?: number } | null>(null);
  const sessionCount = useRef(0);
  const bannerCount = useRef(0);

  const coarsePointer = useMediaQuery('(pointer: coarse)');
  const shortLandscape = useMediaQuery('(orientation: landscape) and (max-height: 520px)');
  const portrait = useMediaQuery('(orientation: portrait)');

  const sound = useMemo(() => new SoundEngine(), []);
  useEffect(() => () => sound.dispose(), [sound]);

  const controller = useMemo(
    () => (session ? new GameController(session.config, { cheats: debug, demo: session.demo }) : null),
    [session, debug],
  );

  useEffect(() => {
    if (debug && controller) (window as { __bossBattles?: unknown }).__bossBattles = { controller };
  }, [debug, controller]);

  useEffect(() => {
    if (!controller) return;
    controller.onPauseToggle = () => {
      if (controller.paused) {
        controller.resume();
        setPaused(false);
      } else if (!controller.over) {
        controller.pause();
        setPaused(true);
      }
    };
    controller.onMute = () => {
      sound.unlock();
      useSaveStore.getState().toggleMute();
    };
  }, [controller, sound]);

  const heroId: CharacterId | null = save.activeHeroId ?? save.starterId;
  const fightOver = hud?.phase === 'won' || hud?.phase === 'lost';
  const knockout = hud?.phase === 'boss_down';
  const resultReady = !!session && result?.sessionId === session.id && fightOver;
  const overlayOpen = showSettings || showHowTo || showSwap || showComplete || !!story;

  const onOverworld = !session && screen === 'overworld' && !!save.starterId;
  useGamepadMenu(!session ? !onOverworld || overlayOpen : paused || resultReady || overlayOpen);

  const isFinalFight = session?.config.bossId === FINAL_BOSS_ID;
  const song: SongId = session
    ? hud?.phase === 'won'
      ? 'victory'
      : battleSong(isFinalFight)
    : showComplete
      ? 'victory'
      : screen === 'overworld'
        ? 'overworld'
        : 'menu';
  useEffect(() => {
    sound.muted = store.muted;
    sound.setEffectsVolume(store.muted ? 0 : store.effectsVolume / 100);
    const update = () => {
      const level = !session ? 0.5 : paused || fightOver || knockout ? 0.25 : 0.6;
      sound.setMusic(song, store.muted || document.hidden ? 0 : level * (store.musicVolume / 100));
    };
    update();
    document.addEventListener('visibilitychange', update);
    return () => document.removeEventListener('visibilitychange', update);
  }, [
    sound,
    store.muted,
    store.effectsVolume,
    store.musicVolume,
    song,
    session,
    paused,
    fightOver,
    knockout,
  ]);

  useEffect(() => {
    const unlock = () => sound.unlock();
    const onKey = (event: KeyboardEvent) => {
      if (session) return; // The fight controller owns M during a battle.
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

  const showBanner = useCallback((value: string, tone: Banner['tone']) => {
    bannerCount.current += 1;
    setBanner({ id: bannerCount.current, text: value, tone });
  }, []);

  const launch = useCallback(
    (node: number, startPhase?: 1 | 4) => {
      const state = useSaveStore.getState();
      const bossId = nodeBoss(state.save, node);
      const hero = state.save.activeHeroId ?? state.save.starterId;
      if (!bossId || !hero || !isNodeUnlocked(state.save, node)) return;
      sound.unlock();
      sessionCount.current += 1;
      setHud(null);
      setPaused(false);
      setResult(null);
      setPowerUp(null);
      setShowSwap(false);
      showBanner(text.banners.vs(CHARACTERS[bossId].name), 'vs');
      setSession({
        id: sessionCount.current,
        config: { heroId: hero, bossId, slot: node + 1, seed: freshSeed(), startPhase },
      });
    },
    [sound, showBanner, text],
  );

  const demoEnd = useRef(0);
  const leaveDemo = useCallback(() => {
    window.clearTimeout(demoEnd.current);
    setSession(null);
    setResult(null);
    setPaused(false);
    setBanner(null);
    setPowerUp(null);
    setScreen('title');
  }, []);
  useDemoExit(!!session?.demo, leaveDemo);

  /** The autopilot fights a boss already reached on the map with a random hero; nothing is saved. */
  const startDemo = () => {
    const state = useSaveStore.getState().save;
    const pick = <T,>(list: readonly T[]): T => list[Math.floor(Math.random() * list.length)];
    const nodes = Array.from({ length: FINAL_NODE + 1 }, (_, i) => i).filter((i) => isNodeUnlocked(state, i));
    const node = pick(nodes.length ? nodes : [0]);
    const bossId = nodeBoss(state, node);
    if (!bossId) return;
    const heroes = playableIds(state).filter((id) => id !== bossId);
    const hero = pick(heroes.length ? heroes : REGULAR_IDS.filter((id) => id !== bossId));
    sound.unlock();
    sessionCount.current += 1;
    setHud(null);
    setPaused(false);
    setResult(null);
    setPowerUp(null);
    showBanner(text.banners.vs(CHARACTERS[bossId].name), 'vs');
    setSession({
      id: sessionCount.current,
      config: { heroId: hero, bossId, slot: node + 1, seed: freshSeed() },
      demo: true,
    });
  };

  /** Free Battle uses the middle of the rank curve (the castle keeps its baseline); no story slides. */
  const launchFree = (bossId: CharacterId, hero: CharacterId) => {
    sound.unlock();
    sessionCount.current += 1;
    setHud(null);
    setPaused(false);
    setResult(null);
    setPowerUp(null);
    showBanner(text.banners.vs(CHARACTERS[bossId].name), 'vs');
    setSession({
      id: sessionCount.current,
      config: {
        heroId: hero,
        bossId,
        slot: bossId === FINAL_BOSS_ID ? 9 : FREE_BATTLE_SLOT,
        seed: freshSeed(),
      },
      free: true,
    });
  };

  const toFree = () => {
    setSession(null);
    setResult(null);
    setPaused(false);
    setBanner(null);
    setPowerUp(null);
    setScreen('free');
  };

  /** Plays story slides (if there are any), then continues. */
  const playStory = (next: Story | null, then: () => void) => {
    if (next) setStory({ story: next, then });
    else then();
  };

  /** Backs out of a fight's slides to the map; what was read still counts as seen. */
  const cancelStory = () => {
    if (!story) return;
    useSaveStore.getState().markStorySeen(story.story.keys);
    setStory(null);
  };

  const finishStory = () => {
    if (!story) return;
    useSaveStore.getState().markStorySeen(story.story.keys);
    setStory(null);
    story.then();
  };

  /** The slides before the fight at `node`, told with the current hero. */
  const storyBefore = (node: number) => {
    const state = useSaveStore.getState();
    const bossId = nodeBoss(state.save, node);
    const hero = state.save.activeHeroId ?? state.save.starterId;
    if (!bossId || !hero || !isNodeUnlocked(state.save, node)) return undefined;
    return storyBeforeBattle(
      text.story,
      state.storySeen,
      { id: hero, name: CHARACTERS[hero].name },
      bossId,
      CHARACTERS[bossId].name,
      state.save.bossOrder,
    );
  };

  /** Every battle, retries included, opens with its story slides. */
  const fight = (node: number, startPhase?: 1 | 4) => {
    const before = storyBefore(node);
    if (before === undefined) return;
    sound.unlock();
    const then = () => launch(node, startPhase);
    if (before) setStory({ story: before, then, node });
    else then();
  };

  const toOverworld = () => {
    setSession(null);
    setResult(null);
    setPaused(false);
    setBanner(null);
    setPowerUp(null);
    setScreen('overworld');
  };

  const onEvents = (events: GameEvent[]) => {
    if (!controller || !session) return;
    const b = text.banners;
    const isFinal = session.config.bossId === FINAL_BOSS_ID;
    for (const e of events) {
      if (session.demo && (e.type === 'victory' || e.type === 'defeat')) {
        window.clearTimeout(demoEnd.current);
        demoEnd.current = window.setTimeout(leaveDemo, 3000);
        continue;
      }
      switch (e.type) {
        case 'fight':
          showBanner(b.fight, 'fight');
          break;
        case 'phase_shift':
          showBanner((isFinal ? b.finalPhase : b.phase)[e.phase - 1] ?? '', 'phase');
          break;
        case 'power_up':
          if (e.kind !== 'coin') {
            bannerCount.current += 1;
            setPowerUp({ id: bannerCount.current, kind: e.kind, heroId: session.config.heroId });
          }
          break;
        case 'checkpoint':
          if (!session.demo && !session.free) useSaveStore.getState().setCheckpoint(true);
          showBanner(b.checkpoint, 'good');
          break;
        case 'barrier_drop':
          showBanner(b.axe, 'good');
          break;
        case 'boss_defeated':
          showBanner(b.defeated, 'good');
          break;
        case 'ko':
          showBanner(b.ko, 'bad');
          break;
        case 'victory':
          if (session.free) {
            const { state } = controller;
            setResult({ sessionId: session.id, kind: 'free_won', time: state.time, score: state.score });
          } else if (result?.sessionId !== session.id) {
            const outcome = useSaveStore.getState().recordClear(session.config.bossId, e.noHit);
            const { state } = controller;
            setResult({ sessionId: session.id, kind: 'won', outcome, time: state.time, score: state.score });
          }
          break;
        case 'defeat':
          if (result?.sessionId !== session.id) setResult({ sessionId: session.id, kind: 'lost' });
          break;
        default:
          break;
      }
    }
  };

  const settings = showSettings && (
    <SettingsModal
      preferences={store}
      onToggleMute={() => {
        sound.unlock();
        store.toggleMute();
      }}
      onVolume={store.setVolume}
      onClose={() => setShowSettings(false)}
    />
  );

  if (!session || !controller) {
    if (!save.starterId || !heroId) {
      return (
        <>
          <ChooseHero
            onPick={(id) => {
              sound.unlock();
              store.chooseStarter(id);
              setScreen('title');
            }}
          />
          <HubLink />
        </>
      );
    }
    if (screen === 'sprites' && debug) return <SpriteInspector onClose={() => setScreen('title')} />;
    if (screen === 'free') {
      return (
        <>
          <FreeBattle
            heroIds={playableIds(save)}
            currentHero={heroId}
            onFight={launchFree}
            onBack={() => setScreen('title')}
          />
          <HubLink />
        </>
      );
    }
    if (screen === 'overworld') {
      return (
        <>
          <OverworldView
            save={save}
            node={store.node}
            heroId={heroId}
            active={!overlayOpen}
            onNode={store.setNode}
            onFight={fight}
            onSwap={() => setShowSwap(true)}
            onTitle={() => setScreen('title')}
            onHop={() => sound.blip()}
          />
          {story && (
            <StorySlides
              story={story.story}
              onDone={finishStory}
              onBack={cancelStory}
              onQuit={() => {
                cancelStory();
                setScreen('title');
              }}
              hero={heroId ? { id: heroId, onSwap: () => setShowSwap(true) } : undefined}
              hidden={showSwap}
            />
          )}
          {showSwap && (
            <SwapHero
              ids={playableIds(save)}
              current={heroId}
              onPick={(id) => {
                store.setActiveHero(id);
                setShowSwap(false);
                // Swapped from the pre-fight slides: retell them with the new hero (same slides, same page).
                const retold = story?.node === undefined ? null : storyBefore(story.node);
                if (story && retold) setStory({ ...story, story: retold });
              }}
              onClose={() => setShowSwap(false)}
            />
          )}
          {showComplete && (
            <GameComplete stars={save.noHitBossIds.length} onContinue={() => setShowComplete(false)} />
          )}
          {settings}
        </>
      );
    }
    return (
      <>
        <Title
          save={save}
          debugTools={debug}
          onPlay={() => {
            sound.unlock();
            setScreen('overworld');
          }}
          onDemo={startDemo}
          onFree={() => {
            sound.unlock();
            setScreen('free');
          }}
          onSettings={() => setShowSettings(true)}
          onHowTo={() => setShowHowTo(true)}
          onInspector={() => setScreen('sprites')}
          onUnlockAll={store.setUnlockAll}
          onReset={() => {
            store.resetSave();
            setScreen('title');
          }}
        />
        {showHowTo && <HowToPlay onClose={() => setShowHowTo(false)} />}
        {settings}
        <HubLink />
      </>
    );
  }

  const { config } = session;
  const finished = resultReady ? result : null;
  let overlay = null;
  const retry = () => {
    if (session.free) launchFree(config.bossId, config.heroId);
    else {
      toOverworld();
      fight(config.slot - 1, config.startPhase);
    }
  };
  if (finished?.kind === 'free_won') {
    overlay = (
      <FreeWinOverlay
        bossId={config.bossId}
        time={finished.time}
        score={finished.score}
        onAgain={retry}
        onBack={toFree}
      />
    );
  } else if (finished?.kind === 'won') {
    overlay = (
      <RecruitOverlay
        bossId={config.bossId}
        outcome={finished.outcome}
        time={finished.time}
        score={finished.score}
        onContinue={() => {
          const state = useSaveStore.getState();
          const { gameComplete } = finished.outcome;
          state.setNode(gameComplete ? FINAL_NODE : nextNode(state.save));
          toOverworld();
          const roster = [state.save.starterId, ...state.save.bossOrder].filter(
            (id): id is CharacterId => !!id,
          );
          const after = storyAfterBattle(
            text.story,
            state.storySeen,
            config.bossId,
            CHARACTERS[config.bossId].name,
            roster,
          );
          playStory(after, () => {
            if (gameComplete) setShowComplete(true);
          });
        }}
      />
    );
  } else if (finished?.kind === 'lost') {
    const node = config.slot - 1;
    overlay = (
      <DefeatOverlay
        bossId={config.bossId}
        canRetryPhase4={!session.free && config.bossId === FINAL_BOSS_ID && save.finalBossCheckpointPhase4}
        onRetry={
          session.free
            ? retry
            : () => {
                toOverworld();
                fight(node);
              }
        }
        onRetryPhase4={() => {
          toOverworld();
          fight(node, 4);
        }}
        onQuit={session.free ? toFree : toOverworld}
        quitLabel={session.free ? text.free.another : undefined}
      />
    );
  }

  return (
    <main
      className={`flex h-dvh flex-col items-center gap-2 overflow-hidden p-2 sm:p-4 ${
        coarsePointer && shortLandscape ? 'pr-48! pl-48!' : ''
      }`}
      data-paused={paused}
      onPointerDown={() => sound.unlock()}
    >
      {coarsePointer && portrait && (
        <p className="flex items-center gap-2 rounded-full bg-black/50 px-3 py-1 text-xs text-white/80">
          <Smartphone className="size-4 rotate-90" aria-hidden="true" /> {text.touch.rotate}
        </p>
      )}
      <GameCanvas key={session.id} controller={controller} sound={sound} onHud={setHud} onEvents={onEvents}>
        <BattleHud hud={hud} />
        <BannerCallout banner={banner} onDone={() => setBanner(null)} />
        {!fightOver && <PowerUpSplash splash={powerUp} onDone={() => setPowerUp(null)} />}
        {!fightOver && !session.demo && (
          <button
            type="button"
            aria-label={text.hud.pause}
            onClick={() => controller.togglePause()}
            className="absolute top-1 left-1/2 z-20 -translate-x-1/2 rounded-full bg-black/45 p-1.5 text-white/85 hover:bg-black/70 focus-visible:outline-2 focus-visible:outline-accent-bright"
          >
            <Pause className="size-4" aria-hidden="true" />
          </button>
        )}
      </GameCanvas>
      {coarsePointer && !fightOver && !session.demo && (
        <TouchControls controller={controller} onPress={() => sound.unlock()} overlay={shortLandscape} />
      )}
      {paused && !showSettings && (
        <PauseOverlay
          onResume={() => controller.togglePause()}
          onRetry={retry}
          onSettings={() => setShowSettings(true)}
          onQuit={session.free ? toFree : toOverworld}
          quitLabel={session.free ? text.free.another : undefined}
        />
      )}
      {overlay}
      {settings}
      {session.demo && <DemoBadge />}
    </main>
  );
}
