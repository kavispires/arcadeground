import type { Localized } from '@shared/i18n';
import type { ReactNode } from 'react';

import type { Difficulty } from '../ui/CharacterSelect';
import type { DummyMode } from '../ui/gameController';

/**
 * Every player-facing string in TD Fight's UI. Fight callouts (FIGHT!, ROUND 1, K.O., N HIT COMBO, PARRY!)
 * and arena lettering stay English on purpose. Fighter and stage content lives in `content.ts`.
 */
const en = {
  title: {
    tagline: 'Friends · Fists · A fun afternoon',
    player: 'Player',
    roster: (count: number, all: boolean) => `Roster ${all ? '8 (all unlocked)' : count} / 8`,
    bossBeaten: (boss: string, clears: number) => `${boss} beaten ×${clears}`,
    bossUndefeated: (boss: string) => `${boss} undefeated`,
    arcade: 'Arcade',
    quickMatch: 'Quick Match vs CPU',
    practice: 'Practice',
    lockedModes: 'Recruit one more fighter in Arcade to unlock Quick Match and Practice.',
    howToPlay: 'How to play',
    sprites: 'Sprites',
    unlockAll: 'Unlock all fighters',
    eraseProgress: 'Erase progress?',
    confirmReset: 'Yes, reset',
    cancel: 'Cancel',
    changePlayer: 'Change player / reset save',
  },
  nameSelect: {
    heading: 'Who are you?',
    intro: 'You start with yourself. Beat your friends to recruit them.',
  },
  settings: {
    visuals: 'Visuals',
    blood: 'Exaggerated blood',
    bloodDescription: 'Adds graphic arcade-style sprays and floor splatters on landed hits.',
    gameplay: 'Gameplay',
    easySpecials: 'Easy specials',
    easySpecialsDescription:
      "Tap an attack button three times quickly to fire that button's special, no arrow motions needed. The motions still work.",
    easySpecialsExample: 'Example:',
    easySpecialsInsteadOf: (command: string) => `instead of ${command}`,
  },
  ladder: {
    finalMatch: 'Final match',
    matchOf: (match: number, total: number) => `Match ${match} of ${total}`,
    unknownRival: 'Unknown rival',
    switchFighter: 'Switch fighter (← →)',
    playAs: (name: string) => `Play as ${name}`,
    bossHint: 'Punches barely tickle. KICK IT!',
    fight: 'Fight!',
    quitRun: 'Quit run',
  },
  controls: {
    action: 'Action',
    keyboard: 'Keyboard',
    xbox: 'Xbox',
    moveJumpCrouch: 'Move · jump · crouch',
    touch: 'Touch screen',
    touchDpad: 'On-screen D-pad',
    lowPunch: 'Low punch',
    highPunch: 'High punch',
    lowKick: 'Low kick',
    highKick: 'High kick',
    block: 'Block (hold)',
    run: 'Run (hold + forward)',
    pause: 'Pause',
    mute: 'Mute',
  },
  moves: {
    heading: (name: string) => `${name}'s moves`,
    signatureCombo: 'Signature combo',
    tripleStrike: 'Triple Strike',
    uppercutSweep: 'Uppercut · Sweep',
    throw: 'Throw (close)',
    hint: 'Tap the arrows in order, then press the attack button. → is toward your opponent; ← is away.',
    easyHint: 'Easy specials are on: tap the attack button three times quickly.',
  },
  pause: {
    title: 'Paused',
    resume: 'Resume',
    restart: 'Restart',
    quit: 'Quit',
    menu: 'Pause menu',
    controlsTab: 'Controls',
    movesTab: 'Moves',
  },
  unlock: {
    joined: 'New fighter joined!',
    continue: 'Continue',
  },
  victory: {
    bossDown: (boss: string) => `${boss.toUpperCase()} IS DOWN!`,
    kicked: (name: string, boss: string) => `${name} kicked ${boss} into next week.`,
    rosterNote: (boss: string) =>
      `Every friend you beat stays on your roster. ${boss} is now in Quick Match.`,
    backToTitle: 'Back to title',
  },
  howTo: {
    title: 'How to play',
    menusMove: 'Menus: D-pad or left stick to move,',
    menusSelect: 'to select,',
    menusBack: 'to go back.',
    menusKeysMove: 'Menus:',
    menusKeysTo: 'to move,',
    menusKeysSelect: 'to select.',
    menusTouch: 'Menus: tap a button to pick it.',
    rules: (boss: string): ReactNode[] => [
      <>
        Each fighter has their own specials. Tap the two or three arrows in order, then press the attack
        button. → is toward your opponent; ← is away. See the list below or the <b>Moves</b> tab when paused.
      </>,
      'Standing block stops highs, mids and jump attacks; crouch-block stops lows. Blocked specials chip 15%.',
      <>
        <b>Down + HP</b> is the uppercut, <b>Down + HK</b> or <b>Back + LK</b> sweeps, <b>Forward + LP</b> up
        close throws.
      </>,
      <>
        Dial-a-combos: press the next button as a hit lands. Everyone has <b>HP, HP, HK</b> plus a 4-hit
        signature. Each link costs Run meter.
      </>,
      <>
        {boss} only fears <b>kicks</b>. Jump kicks deal extra; punches do nothing but clink. Kicks knock
        hearts loose: grab one to heal.
      </>,
    ],
    specials: 'Specials',
    combo: 'Combo:',
    gotIt: 'Got it',
  },
  matchEnd: {
    wins: (name: string) => `${name} wins!`,
    bossFalls: (boss: string) => `${boss.toUpperCase()} FALLS!`,
    opponentWins: (name: string) => `${name} wins`,
    victory: 'Victory!',
    nextMatch: 'Next match',
    rematch: 'Rematch',
    retryMatch: 'Retry match',
    quitRun: 'Quit run',
    menu: 'Menu',
    returnToSelect: 'Return to select',
    bossQuip: 'The head floats on, smug.',
  },
  fight: {
    bossPhase: (phase: number) => `Phase ${phase} · kicks only!`,
    cpuDemo: 'CPU vs CPU demo',
    pauseControls: 'Pause · controls',
    hitboxes: 'Hitboxes',
    specials: 'Specials:',
    dummy: 'Dummy:',
    dummyModes: {
      stand: 'Stand',
      crouch: 'Crouch',
      block: 'Block',
      crouch_block: 'Crouch block',
      cpu: 'CPU',
    } satisfies Record<DummyMode, string>,
    reset: 'Reset',
    pause: 'Pause (Esc)',
    exit: 'Exit',
    inputHistory: 'Input history',
    rotate: 'Rotate to landscape for the best fight.',
    arena: 'TD Fight arena',
    fusionTagline: 'Eight fighters. One challenger.',
    dogBarks: (dog: number) => `Dog ${dog} barks`,
  },
  select: {
    titles: {
      arcade: 'Arcade · choose your fighter',
      versus_ai: 'Quick Match vs CPU',
      practice: 'Practice',
    },
    stageGroups: { arenas: 'Arenas', home: 'Home stages', extra: 'Extra stages', boss: 'Boss' },
    stats: (hp: number, speed: string) => `HP ${hp} · Speed ${speed}`,
    lockedFighter: 'Locked fighter',
    player1: 'Player 1',
    you: 'You',
    cpuDemo: 'CPU (demo)',
    dummy: 'Dummy',
    opponent: 'Opponent (CPU)',
    stage: 'Stage',
    difficulty: 'CPU difficulty',
    difficulties: { easy: 'Easy', normal: 'Normal', hard: 'Hard' } satisfies Record<Difficulty, string>,
    startRun: 'Start run',
    watch: 'Watch!',
    fight: 'Fight!',
    back: 'Back',
  },
  touch: {
    upLeft: 'Up left',
    up: 'Up',
    upRight: 'Up right',
    left: 'Left',
    right: 'Right',
    downLeft: 'Down left',
    down: 'Down',
    downRight: 'Down right',
    pause: 'Pause',
    run: 'Run',
    block: 'Block',
    runPad: 'L RUN',
    blockPad: 'R BLOCK',
  },
};

export type TdFightText = typeof en;

export const tdFightText: Localized<TdFightText> = {
  en,
  pt: {
    title: {
      tagline: 'Amigos · Socos · Uma tarde divertida',
      player: 'Jogador',
      roster: (count, all) => `Equipe ${all ? '8 (todos liberados)' : count} / 8`,
      bossBeaten: (boss, clears) => `${boss} derrotada ×${clears}`,
      bossUndefeated: (boss) => `${boss} invicta`,
      arcade: 'Arcade',
      quickMatch: 'Partida rápida vs CPU',
      practice: 'Treino',
      lockedModes: 'Recrute mais um lutador no Arcade para liberar a Partida rápida e o Treino.',
      howToPlay: 'Como jogar',
      sprites: 'Sprites',
      unlockAll: 'Liberar todos os lutadores',
      eraseProgress: 'Apagar o progresso?',
      confirmReset: 'Sim, apagar',
      cancel: 'Cancelar',
      changePlayer: 'Trocar jogador / apagar progresso',
    },
    nameSelect: {
      heading: 'Quem é você?',
      intro: 'Você começa jogando com você mesmo. Vença seus amigos para recrutá-los.',
    },
    settings: {
      visuals: 'Visual',
      blood: 'Sangue exagerado',
      bloodDescription: 'Adiciona jatos de sangue no estilo arcade e manchas no chão quando um golpe acerta.',
      gameplay: 'Jogabilidade',
      easySpecials: 'Especiais fáceis',
      easySpecialsDescription:
        'Aperte um botão de ataque três vezes rápido para soltar o especial desse botão, sem precisar das setas. As setas continuam funcionando.',
      easySpecialsExample: 'Exemplo:',
      easySpecialsInsteadOf: (command) => `em vez de ${command}`,
    },
    ladder: {
      finalMatch: 'Luta final',
      matchOf: (match, total) => `Luta ${match} de ${total}`,
      unknownRival: 'Rival misterioso',
      switchFighter: 'Trocar lutador (← →)',
      playAs: (name) => `Jogar com ${name}`,
      bossHint: 'Socos mal fazem cócegas. CHUTA!',
      fight: 'Lutar!',
      quitRun: 'Desistir',
    },
    controls: {
      action: 'Ação',
      keyboard: 'Teclado',
      xbox: 'Xbox',
      moveJumpCrouch: 'Andar · pular · agachar',
      touch: 'Tela de toque',
      touchDpad: 'Direcional na tela',
      lowPunch: 'Soco fraco',
      highPunch: 'Soco forte',
      lowKick: 'Chute fraco',
      highKick: 'Chute forte',
      block: 'Defender (segurar)',
      run: 'Correr (segurar + frente)',
      pause: 'Pausar',
      mute: 'Silenciar',
    },
    moves: {
      heading: (name) => `Golpes de ${name}`,
      signatureCombo: 'Combo exclusivo',
      tripleStrike: 'Golpe triplo',
      uppercutSweep: 'Gancho · Rasteira',
      throw: 'Arremesso (de perto)',
      hint: 'Toque as setas em ordem e depois aperte o botão de ataque. → é na direção do oponente; ← é para longe.',
      easyHint: 'Especiais fáceis ligados: aperte o botão de ataque três vezes rápido.',
    },
    pause: {
      title: 'Pausado',
      resume: 'Continuar',
      restart: 'Reiniciar',
      quit: 'Sair',
      menu: 'Menu de pausa',
      controlsTab: 'Controles',
      movesTab: 'Golpes',
    },
    unlock: {
      joined: 'Novo lutador na equipe!',
      continue: 'Continuar',
    },
    victory: {
      bossDown: (boss) => `${boss.toUpperCase()} CAIU!`,
      kicked: (name, boss) => `${name} chutou ${boss} pra bem longe.`,
      rosterNote: (boss) =>
        `Todo amigo que você vence fica na sua equipe. ${boss} agora aparece na Partida rápida.`,
      backToTitle: 'Voltar ao início',
    },
    howTo: {
      title: 'Como jogar',
      menusMove: 'Menus: direcional ou analógico esquerdo para navegar,',
      menusSelect: 'para escolher,',
      menusBack: 'para voltar.',
      menusKeysMove: 'Menus:',
      menusKeysTo: 'para navegar,',
      menusKeysSelect: 'para escolher.',
      menusTouch: 'Menus: toque num botão para escolher.',
      rules: (boss) => [
        <>
          Cada lutador tem seus próprios especiais. Toque as duas ou três setas em ordem e depois aperte o
          botão de ataque. → é na direção do oponente; ← é para longe. Veja a lista abaixo ou a aba{' '}
          <b>Golpes</b> na pausa.
        </>,
        'Defender em pé bloqueia golpes altos, médios e no pulo; defender agachado bloqueia os baixos. Especiais defendidos ainda tiram 15%.',
        <>
          <b>Baixo + HP</b> é o gancho, <b>Baixo + HK</b> ou <b>Trás + LK</b> dá rasteira e <b>Frente + LP</b>{' '}
          de perto arremessa.
        </>,
        <>
          Combos em sequência: aperte o próximo botão quando o golpe acertar. Todos têm <b>HP, HP, HK</b> e um
          combo exclusivo de 4 golpes. Cada elo gasta barra de corrida.
        </>,
        <>
          {boss} só tem medo de <b>chutes</b>. Chutes no pulo tiram mais; socos não tiram vida, só fazem
          “clink”. Chutes derrubam corações: pegue um para se curar.
        </>,
      ],
      specials: 'Especiais',
      combo: 'Combo:',
      gotIt: 'Entendi',
    },
    matchEnd: {
      wins: (name) => `${name} venceu!`,
      bossFalls: (boss) => `${boss.toUpperCase()} CAIU!`,
      opponentWins: (name) => `${name} venceu`,
      victory: 'Vitória!',
      nextMatch: 'Próxima luta',
      rematch: 'Revanche',
      retryMatch: 'Tentar de novo',
      quitRun: 'Desistir',
      menu: 'Menu',
      returnToSelect: 'Voltar à seleção',
      bossQuip: 'A cabeça segue flutuando, toda convencida.',
    },
    fight: {
      bossPhase: (phase: number) => `Fase ${phase} · somente bicudos!`,
      cpuDemo: 'Demo CPU vs CPU',
      pauseControls: 'Pausa · controles',
      hitboxes: 'Hitboxes',
      specials: 'Especiais:',
      dummy: 'Boneco:',
      dummyModes: {
        stand: 'Em pé',
        crouch: 'Agachado',
        block: 'Defendendo',
        crouch_block: 'Defesa agachada',
        cpu: 'CPU',
      },
      reset: 'Reiniciar',
      pause: 'Pausar (Esc)',
      exit: 'Sair',
      inputHistory: 'Histórico de comandos',
      rotate: 'Gire o aparelho na horizontal para lutar melhor.',
      arena: 'Arena do TD Fight',
      fusionTagline: 'Oito lutadores. Um desafiante.',
      dogBarks: (dog) => `Cachorro ${dog} late`,
    },
    select: {
      titles: {
        arcade: 'Arcade · escolha seu lutador',
        versus_ai: 'Partida rápida vs CPU',
        practice: 'Treino',
      },
      stageGroups: { arenas: 'Arenas', home: 'Casas dos lutadores', extra: 'Fases extras', boss: 'Chefe' },
      stats: (hp, speed) => `HP ${hp} · Velocidade ${speed}`,
      lockedFighter: 'Lutador bloqueado',
      player1: 'Jogador 1',
      you: 'Você',
      cpuDemo: 'CPU (demo)',
      dummy: 'Boneco',
      opponent: 'Oponente (CPU)',
      stage: 'Fase',
      difficulty: 'Dificuldade da CPU',
      difficulties: { easy: 'Fácil', normal: 'Normal', hard: 'Difícil' },
      startRun: 'Começar',
      watch: 'Assistir!',
      fight: 'Lutar!',
      back: 'Voltar',
    },
    touch: {
      upLeft: 'Cima e esquerda',
      up: 'Cima',
      upRight: 'Cima e direita',
      left: 'Esquerda',
      right: 'Direita',
      downLeft: 'Baixo e esquerda',
      down: 'Baixo',
      downRight: 'Baixo e direita',
      pause: 'Pausar',
      run: 'Correr',
      block: 'Defender',
      runPad: 'L CORRER',
      blockPad: 'R DEFESA',
    },
  },
};
