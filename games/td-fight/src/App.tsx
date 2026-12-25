import { isDebugMode } from '@shared/debug';
import { DemoBadge, useDemoExit } from '@shared/demo';
import { HubLink } from '@shared/HubLink';
import { useLanguage } from '@shared/i18n';
import { ButtonPrompt } from '@shared/ui/controls';
import { useGamepadMenu } from '@shared/useGamepadMenu';
import { Pause, RotateCcw, Smartphone } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { SoundEngine } from './audio/soundEngine';
import { ladderDifficulty } from './engine/ai';
import { BOSS_NAME } from './engine/boss';
import { FIGHTERS, getFighter, isFighterId } from './engine/fighters';
import { buildLadder, fighterUnlockOrder, GENERIC_STAGES, type LadderMatch } from './engine/progression';
import type { FighterId, GameEvent, GameMode, HudSnapshot, OpponentId } from './engine/types';
import { fighterText, moveName } from './i18n/content';
import { tdFightText } from './i18n/text';
import { availableFighters, useSaveStore } from './state/useSaveStore';
import { CharacterSelect, DIFFICULTY_LEVEL, type SelectResult } from './ui/CharacterSelect';
import { DogCameoView } from './ui/DogCameo';
import { type Cameo, DogCameos } from './ui/dogCameos';
import { FightHud, type SpecialCallout, SpecialCallouts } from './ui/FightHud';
import { GameCanvas } from './ui/GameCanvas';
import { type DummyMode, GameController, type HistoryEntry } from './ui/gameController';
import {
  ArcadeVictory,
  HowToPlay,
  LadderIntro,
  MatchEnd,
  NameSelect,
  PAUSE_BINDING,
  PauseMenu,
  SettingsModal,
  TitleScreen,
  UnlockModal,
} from './ui/Menus';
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

interface ArcadeRun {
  player: FighterId;
  ladder: LadderMatch[];
  index: number;
}

interface Session {
  id: number;
  mode: GameMode;
  p1: FighterId;
  p2: OpponentId;
  stageId: LadderMatch['stageId'];
  difficulty: number;
  seed: number;
  /** CPU vs CPU demo. */
  p1Cpu?: boolean;
  /** Started from the title's Demo button: any input (or the match ending) returns to the title. */
  demo?: boolean;
}

type Screen =
  | { kind: 'title' }
  | { kind: 'select'; mode: GameMode }
  | { kind: 'ladder' }
  | { kind: 'fight' }
  | { kind: 'victory' }
  | { kind: 'inspector' };

type Outcome = { kind: 'none' } | { kind: 'won' } | { kind: 'lost' } | { kind: 'unlock'; id: FighterId };

const DUMMY_MODES: DummyMode[] = ['stand', 'crouch', 'block', 'crouch_block', 'cpu'];

export function App() {
  const save = useSaveStore();
  const language = useLanguage();
  const text = tdFightText[language];
  const debugTools = isDebugMode();
  const unlockAllPartyMode = debugTools && save.unlockAllPartyMode;
  const rosterOrder = save.playerId ? fighterUnlockOrder(save.playerId, save.unlockedIds) : [];
  const unlocked = availableFighters({ unlockedIds: save.unlockedIds, unlockAllPartyMode });
  const available = rosterOrder.filter((id) => unlocked.includes(id));
  const sideModesUnlocked = available.length > 1;
  const [screen, setScreen] = useState<Screen>({ kind: 'title' });
  const [run, setRun] = useState<ArcadeRun | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [hud, setHud] = useState<HudSnapshot | null>(null);
  const [paused, setPaused] = useState(false);
  const [outcome, setOutcome] = useState<Outcome>({ kind: 'none' });
  const [showHowTo, setShowHowTo] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showHitboxes, setShowHitboxes] = useState(false);
  const [dummy, setDummy] = useState<DummyMode>('stand');
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const sessionCount = useRef(0);
  const calloutCount = useRef(0);
  const [cameo, setCameo] = useState<Cameo | null>(null);
  const [callouts, setCallouts] = useState<SpecialCallout[]>([]);

  const sound = useMemo(() => new SoundEngine(), []);
  useGamepadMenu(screen.kind !== 'fight' || paused || outcome.kind !== 'none', () => sound.ui('move'));
  const stageTrack = screen.kind === 'fight' && hud?.phase !== 'match_end' ? session?.stageId : undefined;
  const fusionReveal = stageTrack && session?.p2 === 'fusion' && (!hud || hud.fusionReveal);

  useEffect(() => {
    const unlock = (event: Event) => {
      if (event.isTrusted) sound.unlock();
    };
    // Every menu control clicks; primary buttons confirm and back buttons go back.
    const onClick = (event: MouseEvent) => {
      const button = (event.target as HTMLElement | null)?.closest('button');
      if (!button || button.disabled || button.dataset.sfx === 'off') return;
      sound.unlock();
      sound.ui(
        button.hasAttribute('data-pad-back')
          ? 'back'
          : button.hasAttribute('data-pad-default')
            ? 'confirm'
            : 'select',
      );
    };
    const onChange = (event: Event) => {
      if ((event.target as HTMLElement | null)?.matches('select, input')) sound.ui('select');
    };
    window.addEventListener('pointerdown', unlock);
    window.addEventListener('keydown', unlock);
    window.addEventListener('click', onClick);
    window.addEventListener('change', onChange);
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
      window.removeEventListener('click', onClick);
      window.removeEventListener('change', onChange);
      sound.stopMusic();
    };
  }, [sound]);

  useEffect(() => {
    sound.muted = save.muted;
    sound.setEffectsVolume(save.muted ? 0 : save.effectsVolume / 100);
    const update = () => {
      const volume =
        save.muted || document.hidden ? 0 : stageTrack ? (paused || fusionReveal ? 0.24 : 0.72) : 0.48;
      sound.setMusic(stageTrack ?? 'menu', volume * (save.musicVolume / 100));
    };
    update();
    document.addEventListener('visibilitychange', update);
    return () => document.removeEventListener('visibilitychange', update);
  }, [sound, save.muted, save.effectsVolume, save.musicVolume, stageTrack, paused, fusionReveal]);

  const controller = useMemo(
    () =>
      session
        ? new GameController({
            setup: {
              mode: session.mode,
              p1: session.p1,
              p2: session.p2,
              stageId: session.stageId,
              seed: session.seed,
            },
            difficulty: session.difficulty,
            cpuP1: session.p1Cpu,
            cheats: debugTools,
          })
        : null,
    [session, debugTools],
  );
  useEffect(() => {
    if (controller) controller.state.easySpecials = save.easySpecials;
  }, [controller, save.easySpecials]);
  const dogs = useMemo(() => (session ? new DogCameos() : null), [session]);
  const onFightEvents = useCallback(
    (events: GameEvent[]) => {
      const specials = events.filter((e) => e.type === 'special');
      if (specials.length) {
        setCallouts((current) => {
          let next = current;
          for (const e of specials) {
            // Projectile specials also report the spawn; keep the callout that is already showing.
            if (next.some((c) => c.slot === e.slot && c.moveId === e.moveId)) continue;
            next = [
              ...next.filter((c) => c.slot !== e.slot),
              { key: ++calloutCount.current, slot: e.slot, moveId: e.moveId },
            ];
          }
          return next;
        });
      }
      const next = dogs?.handle(events, performance.now());
      if (!next) return;
      setCameo(next);
      // Bark as the dog finishes popping in and the WOOF bubble appears.
      sound.bark(next.dog.barkPitch, 0.35);
    },
    [dogs, sound],
  );
  useEffect(() => {
    if (dogs) {
      setCameo(null);
      setCallouts([]);
    }
  }, [dogs]);

  // The practice dummy mode is applied live so changing it never restarts the match.
  if (controller) controller.dummy = dummy;

  const coarsePointer = useMediaQuery('(pointer: coarse)');
  const shortLandscape = useMediaQuery('(orientation: landscape) and (max-height: 520px)');
  const portrait = useMediaQuery('(orientation: portrait)');

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.target as HTMLElement | null)?.closest('input, textarea, select')) return;
      if (event.code === 'KeyM' && !event.metaKey && !event.ctrlKey) {
        sound.unlock();
        useSaveStore.getState().toggleMute();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [sound]);

  // Debug-only Practice shortcut: number keys perform the fighter's specials without the inputs.
  const specialHotkeys = debugTools && screen.kind === 'fight' && session?.mode === 'practice';
  useEffect(() => {
    if (!specialHotkeys || !session || !controller) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.repeat || event.metaKey || event.ctrlKey || event.altKey || controller.paused) return;
      if ((event.target as HTMLElement | null)?.closest('input, textarea, select, dialog[open]')) return;
      const match = /^(?:Digit|Numpad)([1-4])$/.exec(event.code);
      const special = match && FIGHTERS[session.p1].specials[Number(match[1]) - 1];
      if (!special) return;
      event.preventDefault();
      controller.performSpecial(special.moveId, special.motion, special.button);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [specialHotkeys, controller, session]);

  const startSession = useCallback(
    (next: Omit<Session, 'id' | 'seed'>) => {
      sound.unlock();
      if (next.p2 !== 'fusion') sound.ui('fight');
      sessionCount.current += 1;
      setHud(null);
      setPaused(false);
      setOutcome({ kind: 'none' });
      setHistory([]);
      setSession({
        ...next,
        id: sessionCount.current,
        seed: (Date.now() ^ (sessionCount.current * 2654435761)) >>> 0,
      });
      setScreen({ kind: 'fight' });
    },
    [sound],
  );

  const startLadderMatch = useCallback(
    (current: ArcadeRun) => {
      const match = current.ladder[current.index];
      startSession({
        mode: 'arcade',
        p1: current.player,
        p2: match.opponent,
        stageId: match.stageId,
        difficulty: ladderDifficulty(Math.min(current.index, 6)),
      });
    },
    [startSession],
  );

  const onSelect = (mode: GameMode, result: SelectResult) => {
    if (mode === 'arcade') {
      const ladder = buildLadder(result.p1, rosterOrder);
      setRun({ player: result.p1, ladder, index: 0 });
      setScreen({ kind: 'ladder' });
      return;
    }
    startSession({
      mode,
      p1: result.p1,
      p2: result.p2,
      stageId: result.stageId,
      difficulty: mode === 'practice' ? 0.5 : DIFFICULTY_LEVEL[result.difficulty],
      p1Cpu: mode === 'versus_ai' && result.p1Cpu,
    });
  };

  // Resolve the match once it ends: recruit unlocks, ladder progress and the boss clear.
  const resolvedFor = useRef(0);
  const demoEnd = useRef(0);
  useEffect(() => {
    if (!session || !controller || hud?.phase !== 'match_end' || resolvedFor.current === session.id) return;
    resolvedFor.current = session.id;
    if (session.demo) {
      demoEnd.current = window.setTimeout(() => {
        setSession(null);
        setScreen({ kind: 'title' });
      }, 3000);
      return;
    }
    const won = controller.state.matchWinner === 0;
    if (!won) {
      setOutcome({ kind: 'lost' });
      return;
    }
    if (session.mode === 'arcade' && isFighterId(session.p2)) {
      const isNew = useSaveStore.getState().unlock(session.p2);
      if (isNew) sound.unlockJingle();
      setOutcome(isNew ? { kind: 'unlock', id: session.p2 } : { kind: 'won' });
      return;
    }
    if (session.mode === 'arcade' && session.p2 === 'boss') useSaveStore.getState().defeatBoss();
    setOutcome({ kind: 'won' });
  }, [hud?.phase, session, controller, sound]);

  const practice = session?.mode === 'practice';
  useEffect(() => {
    if (!controller || !practice) return;
    const timer = window.setInterval(() => setHistory(controller.history), 80);
    return () => window.clearInterval(timer);
  }, [controller, practice]);

  const togglePause = useCallback(() => {
    if (showSettings) {
      setShowSettings(false);
      return;
    }
    if (!controller || controller.state.phase === 'match_end') return;
    if (controller.paused) {
      controller.resume();
      setPaused(false);
      sound.ui('resume');
    } else {
      controller.pause();
      setPaused(true);
      sound.ui('pause');
    }
  }, [controller, showSettings, sound]);

  const toTitle = () => {
    window.clearTimeout(demoEnd.current);
    setSession(null);
    setRun(null);
    setScreen({ kind: 'title' });
  };

  useDemoExit(!!session?.demo, toTitle);

  const startDemo = () => {
    const pick = <T,>(list: readonly T[]): T => list[Math.floor(Math.random() * list.length)];
    const p1 = pick(available);
    const rivals = available.filter((id) => id !== p1);
    startSession({
      mode: 'versus_ai',
      p1,
      p2: rivals.length ? pick(rivals) : p1,
      stageId: pick(GENERIC_STAGES).id,
      difficulty: DIFFICULTY_LEVEL.normal,
      p1Cpu: true,
      demo: true,
    });
  };

  const retry = () => {
    if (session) startSession({ ...session });
  };

  const nextLadder = () => {
    if (!run || !session) return;
    if (session.p2 === 'boss') {
      setSession(null);
      setScreen({ kind: 'victory' });
      return;
    }
    const next = { ...run, index: run.index + 1 };
    setRun(next);
    setSession(null);
    setScreen({ kind: 'ladder' });
  };

  const settings = showSettings && (
    <SettingsModal
      preferences={save}
      onToggleMute={() => {
        sound.unlock();
        save.toggleMute();
      }}
      onVolume={save.setVolume}
      onExaggeratedBlood={save.setExaggeratedBlood}
      onEasySpecials={save.setEasySpecials}
      onClose={() => setShowSettings(false)}
    />
  );

  if (!save.playerId) {
    return (
      <>
        <NameSelect
          onPick={(id) => {
            sound.unlock();
            save.choosePlayer(id);
          }}
        />
        <HubLink />
      </>
    );
  }

  if (screen.kind === 'inspector' && debugTools) {
    return (
      <>
        <SpriteInspector onClose={() => setScreen({ kind: 'title' })} />
        <HubLink />
      </>
    );
  }

  if (screen.kind === 'select') {
    return (
      <>
        <CharacterSelect
          mode={screen.mode}
          rosterOrder={rosterOrder}
          available={available}
          specialOpponentsAvailable={save.bossDefeated || unlockAllPartyMode}
          initialFighter={save.playerId}
          onStart={(result) => onSelect(screen.mode, result)}
          onBack={() => setScreen({ kind: 'title' })}
        />
        <HubLink />
      </>
    );
  }

  if (screen.kind === 'ladder' && run) {
    return (
      <>
        <LadderIntro
          player={run.player}
          ladder={run.ladder}
          index={run.index}
          available={available}
          onChangePlayer={(id) => {
            sound.ui('move');
            setRun({ ...run, player: id });
          }}
          onFight={() => startLadderMatch(run)}
          onQuit={toTitle}
        />
        <HubLink />
      </>
    );
  }

  if (screen.kind === 'victory' && run) {
    return (
      <>
        <ArcadeVictory player={run.player} onDone={toTitle} />
        <HubLink />
      </>
    );
  }

  if (screen.kind === 'fight' && session && controller) {
    const opponent = session.p2 === 'boss' ? null : getFighter(session.p2);
    const opponentName = opponent?.name ?? BOSS_NAME;
    const arcade = session.mode === 'arcade';
    const ended = hud?.phase === 'match_end';
    const overlayPads = coarsePointer && shortLandscape;
    return (
      <main
        className={`flex h-dvh flex-col items-center gap-2 overflow-hidden p-2 ${overlayPads ? 'pr-44! pl-40!' : ''}`}
        onPointerDown={() => sound.unlock()}
      >
        <GameCanvas
          key={session.id}
          controller={controller}
          sound={sound}
          showHitboxes={session.mode === 'practice' && showHitboxes}
          exaggeratedBlood={save.exaggeratedBlood}
          mirror={session.p1 === session.p2}
          onHud={setHud}
          onEvents={onFightEvents}
          onPauseKey={togglePause}
          hud={
            <>
              {hud && <FightHud hud={hud} />}
              {hud && !hud.fusionReveal && session.p1Cpu && (
                <div className="absolute inset-x-0 top-[30px] text-center text-[8px] font-black tracking-[0.25em] text-cyan-200 uppercase [text-shadow:0_1px_0_#000]">
                  {text.fight.cpuDemo}
                </div>
              )}
              {hud && !hud.fusionReveal && (
                <SpecialCallouts
                  callouts={callouts}
                  paused={paused}
                  onDone={(key) => setCallouts((current) => current.filter((c) => c.key !== key))}
                />
              )}
              {cameo && (
                <DogCameoView key={cameo.key} cameo={cameo} paused={paused} onDone={() => setCameo(null)} />
              )}
            </>
          }
        >
          {paused && !ended && (
            <PauseMenu
              fighterId={session.p1}
              onResume={togglePause}
              onRetry={retry}
              onQuit={arcade ? () => setScreen({ kind: 'ladder' }) : toTitle}
              onSettings={() => setShowSettings(true)}
            />
          )}
          {ended && outcome.kind === 'unlock' && (
            <UnlockModal id={outcome.id} onContinue={() => setOutcome({ kind: 'won' })} />
          )}
          {ended && !session.demo && outcome.kind === 'won' && (
            <MatchEnd
              won
              title={
                arcade && session.p2 === 'boss'
                  ? text.matchEnd.bossFalls(BOSS_NAME)
                  : text.matchEnd.wins(FIGHTERS[session.p1].name)
              }
              quip={fighterText(session.p1, language).victoryQuip}
              primaryLabel={
                arcade
                  ? session.p2 === 'boss'
                    ? text.matchEnd.victory
                    : text.matchEnd.nextMatch
                  : text.matchEnd.rematch
              }
              onPrimary={arcade ? nextLadder : retry}
              secondaryLabel={arcade ? text.matchEnd.quitRun : text.matchEnd.menu}
              onSecondary={toTitle}
            />
          )}
          {ended && !session.demo && outcome.kind === 'lost' && (
            <MatchEnd
              won={false}
              title={text.matchEnd.opponentWins(opponentName)}
              quip={
                session.p2 === 'boss' ? text.matchEnd.bossQuip : fighterText(session.p2, language).victoryQuip
              }
              primaryLabel={session.p1Cpu ? text.matchEnd.rematch : text.matchEnd.retryMatch}
              onPrimary={retry}
              secondaryLabel={arcade ? text.matchEnd.returnToSelect : text.matchEnd.menu}
              onSecondary={arcade ? () => setScreen({ kind: 'select', mode: 'arcade' }) : toTitle}
            />
          )}
        </GameCanvas>
        {paused && settings}

        {(!coarsePointer || session.p1Cpu) && session.mode !== 'practice' && !ended && !session.demo && (
          <button
            type="button"
            onClick={togglePause}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3 py-1 text-xs text-white/70 hover:bg-white/10 hover:text-white"
          >
            <Pause className="size-3.5" aria-hidden="true" />
            <ButtonPrompt binding={PAUSE_BINDING}>{text.fight.pauseControls}</ButtonPrompt>
          </button>
        )}

        {session.mode === 'practice' && (
          <div className="flex w-full max-w-4xl flex-wrap items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs text-white/80">
            <label className="flex items-center gap-1.5">
              <input
                type="checkbox"
                checked={showHitboxes}
                onChange={(event) => setShowHitboxes(event.target.checked)}
                className="accent-yellow-400"
              />
              {text.fight.hitboxes}
            </label>
            {debugTools && (
              <>
                <span className="text-white/40">|</span>
                <span>{text.fight.specials}</span>
                {FIGHTERS[session.p1].specials.map(({ moveId }, index) => (
                  <span key={moveId} className="inline-flex items-center gap-1">
                    <kbd className="rounded border border-white/30 bg-white/10 px-1 font-mono">
                      {index + 1}
                    </kbd>
                    {moveName(moveId, language)}
                  </span>
                ))}
              </>
            )}
            <span className="text-white/40">|</span>
            <span>{text.fight.dummy}</span>
            {DUMMY_MODES.map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setDummy(mode)}
                className={`rounded-md border px-2 py-0.5 ${dummy === mode ? 'border-yellow-300 bg-yellow-300/20 text-yellow-100' : 'border-white/15'}`}
              >
                {text.fight.dummyModes[mode]}
              </button>
            ))}
            <button
              type="button"
              onClick={retry}
              className="ml-auto inline-flex items-center gap-1 rounded-md border border-white/15 px-2 py-0.5"
            >
              <RotateCcw className="size-3" aria-hidden="true" /> {text.fight.reset}
            </button>
            <button
              type="button"
              onClick={togglePause}
              className="inline-flex items-center gap-1 rounded-md border border-white/15 px-2 py-0.5"
            >
              <Pause className="size-3" aria-hidden="true" /> {text.fight.pause}
            </button>
            <button type="button" onClick={toTitle} className="rounded-md border border-white/15 px-2 py-0.5">
              {text.fight.exit}
            </button>
            <div
              className="flex w-full gap-1 overflow-hidden font-mono"
              role="log"
              aria-label={text.fight.inputHistory}
            >
              {history.map((entry) => (
                <span key={entry.id} className="shrink-0 rounded bg-black/40 px-1.5 py-0.5">
                  {entry.dir}
                  {entry.buttons.length > 0 && (
                    <span className="text-yellow-300"> {entry.buttons.join('+')}</span>
                  )}
                </span>
              ))}
            </div>
          </div>
        )}

        {coarsePointer && portrait && (
          <div className="flex items-center gap-2 rounded-lg bg-amber-500/20 px-3 py-1.5 text-xs text-amber-100">
            <Smartphone className="size-4 rotate-90" aria-hidden="true" /> {text.fight.rotate}
          </div>
        )}
        {coarsePointer && !session.p1Cpu && (
          <TouchControls
            controller={controller}
            onPress={() => sound.unlock()}
            onPause={togglePause}
            overlay={overlayPads}
          />
        )}
        {session.demo && <DemoBadge />}
      </main>
    );
  }

  return (
    <>
      <TitleScreen
        save={{ ...save, unlockAllPartyMode }}
        onArcade={() => setScreen({ kind: 'select', mode: 'arcade' })}
        onQuickMatch={sideModesUnlocked ? () => setScreen({ kind: 'select', mode: 'versus_ai' }) : undefined}
        onPractice={sideModesUnlocked ? () => setScreen({ kind: 'select', mode: 'practice' }) : undefined}
        onInspector={debugTools ? () => setScreen({ kind: 'inspector' }) : undefined}
        onHowTo={() => setShowHowTo(true)}
        onDemo={startDemo}
        onSettings={() => setShowSettings(true)}
        onPartyMode={debugTools ? save.setPartyMode : undefined}
        onReset={() => {
          save.resetSave();
          toTitle();
        }}
      />
      {showHowTo && <HowToPlay onClose={() => setShowHowTo(false)} />}
      {settings}
      <HubLink />
    </>
  );
}
