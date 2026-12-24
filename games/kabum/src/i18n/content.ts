import type { Language } from '@shared/i18n';
import { ARENAS } from '../engine/arenas';
import { CHARACTERS } from '../engine/characters';
import { CURSES, POWERUPS } from '../engine/powerups';
import type { ArenaTheme, CharacterId, CurseType, GameMode, PowerUpType } from '../engine/types';

/**
 * Portuguese tables for Kabum! content. English lives in the engine data (`powerups.ts`,
 * `characters.ts`, `arenas.ts`); these tables are keyed by ID type so adding content without a
 * Portuguese entry fails typecheck. Character names are proper names and never translate.
 */
interface NamedText {
  name: string;
  summary: string;
}

const POWERUPS_PT: Record<PowerUpType, NamedText> = {
  bomb_up: { name: 'Mais Bomba', summary: '+1 bomba ao mesmo tempo.' },
  fire_up: { name: 'Mais Fogo', summary: '+1 de alcance da explosão.' },
  full_fire: { name: 'Fogo Total', summary: 'Alcance máximo da explosão.' },
  speed_up: { name: 'Mais Velocidade', summary: '+0,35 casas/s.' },
  slow_down: { name: 'Lerdeza', summary: '-0,35 casas/s (armadilha).' },
  bomb_kick: { name: 'Chute', summary: 'Ande contra uma bomba para chutá-la; Ação a faz parar.' },
  power_glove: {
    name: 'Luva de Força',
    summary: 'Ação ergue a bomba; aperte de novo para jogá-la a 3 casas.',
  },
  boxing_glove: { name: 'Luva de Boxe', summary: 'Ação soca a bomba à sua frente a 3 casas.' },
  remote_control: {
    name: 'Controle Remoto',
    summary: 'As bombas esperam o Especial; a mais antiga explode primeiro.',
  },
  pierce_bomb: { name: 'Bomba Perfurante', summary: 'As chamas atravessam blocos quebráveis.' },
  line_bomb: { name: 'Bomba em Linha', summary: 'Especial sobre uma bomba enfileira todas as suas bombas.' },
  bomb_pass: { name: 'Passa-Bomba', summary: 'Ande por cima das bombas.' },
  wall_pass: { name: 'Passa-Parede', summary: 'Atravesse blocos quebráveis.' },
  heart_armor: { name: 'Coração', summary: 'Aguenta uma explosão (não acumula).' },
  invincible_vest: { name: 'Colete Invencível', summary: '6 s imune a explosões e Caveiras.' },
  skull_curse: {
    name: 'Caveira',
    summary: 'Uma maldição aleatória de 8 s; encoste em alguém para passá-la.',
  },
};

const CURSES_PT: Record<CurseType, NamedText> = {
  no_bomb: { name: 'Sem Bombas', summary: 'Bombas desativadas.' },
  auto_bomb: { name: 'Bomba Automática', summary: 'Solta bombas sem parar enquanto anda.' },
  hyper_speed: { name: 'Hipervelocidade', summary: 'Travado em 6,0 casas/s.' },
  snail: { name: 'Caracol', summary: 'Travado em 1,8 casas/s.' },
  mini_blast: { name: 'Mini Explosão', summary: 'Alcance forçado em 1.' },
  reverse: { name: 'Invertido', summary: 'Direcional invertido.' },
  short_fuse: { name: 'Pavio Curto', summary: 'Bombas explodem em 0,85 s.' },
  swap: { name: 'Troca', summary: 'Troca de lugar na hora com um rival aleatório.' },
};

interface PerkText {
  perkName: string;
  perkSummary: string;
  tradeOff: string;
}

const PERKS_PT: Record<CharacterId, PerkText> = {
  kavis: {
    perkName: 'Faísca Rápida',
    perkSummary: 'Pavio mais curto que pega os rivais de surpresa.',
    tradeOff: 'Menos tempo para fugir.',
  },
  flaviane: {
    perkName: 'Passo de Vento',
    perkSummary: 'Ligeira; velocidade máxima 5,8 em vez de 5,4.',
    tradeOff: 'Começa com alcance 1.',
  },
  marcelo: {
    perkName: 'Chute Pesado',
    perkSummary: 'Começa com o Chute liberado.',
    tradeOff: 'O mais lento e com o pavio mais longo.',
  },
  mariana: {
    perkName: 'Explosão Pirotécnica',
    perkSummary: 'Começa com alcance 3 e o pavio mais curto.',
    tradeOff: 'No máximo 6 bombas; pavio no gatilho.',
  },
  didigo: {
    perkName: 'Carga Dupla',
    perkSummary: 'Começa com 2 bombas para armadilhas cedo.',
    tradeOff: 'Começa com alcance 1.',
  },
  drica: {
    perkName: 'Pé de Coelho',
    perkSummary: '+12% de chance de item nos blocos que ela quebra; ímã de moedas de 1,2 casa.',
    tradeOff: 'Atributos de combate padrão.',
  },
  astephanie: {
    perkName: 'Passo Fantasma',
    perkSummary: 'Começa com o Passa-Bomba liberado.',
    tradeOff: 'Pavio mais lento e alcance máximo 6.',
  },
  maris: {
    perkName: 'Frio Cortante',
    perkSummary: 'Suas chamas somem 30% mais rápido; Caveiras duram 35% menos nela.',
    tradeOff: 'No máximo 6 bombas.',
  },
  kafladidristemarmaris: {
    perkName: 'Teleporte',
    perkSummary: 'Tremeluz, some e reaparece em qualquer lugar; aguenta 3 explosões.',
    tradeOff: 'Sempre avisa antes de teleportar.',
  },
  bia: {
    perkName: 'Tênis Turbo',
    perkSummary: 'A mais rápida de todos: velocidade 4,5, máxima 6,0.',
    tradeOff: 'Mochila pequena: no máximo 5 bombas e alcance 5.',
  },
};

const ARENAS_PT: Record<ArenaTheme, NamedText> = {
  courtyard: { name: 'Pátio Clássico', summary: 'Grama e pedra, sem truques.' },
  factory: {
    name: 'Fábrica Neon',
    summary: 'Uma esteira em sentido horário arrasta jogadores, bombas e moedas.',
  },
  frost: { name: 'Praça Gelada', summary: 'Placas de gelo fazem jogadores e bombas chutadas deslizarem.' },
  temple: {
    name: 'Templo dos Portais',
    summary: 'Portais pareados teletransportam jogadores e bombas chutadas (recarga de 0,8 s).',
  },
};

const MODES: Record<Language, Record<GameMode, NamedText>> = {
  en: {
    battle: {
      name: 'Battle',
      summary: 'Last one standing wins the round. First to the trophy goal takes the match.',
    },
    coin_rush: {
      name: 'Coin Rush',
      summary: 'One timed round. Grab the most coins; getting blown up drops 40% of yours.',
    },
  },
  pt: {
    battle: {
      name: 'Batalha',
      summary: 'Quem sobrar vence a rodada. Quem chegar primeiro à meta de troféus leva a partida.',
    },
    coin_rush: {
      name: 'Corrida das Moedas',
      summary: 'Uma rodada cronometrada. Pegue mais moedas; explodir faz você perder 40% delas.',
    },
  },
};

export function powerUpText(id: PowerUpType, language: Language): NamedText {
  return language === 'pt' ? POWERUPS_PT[id] : { name: POWERUPS[id].name, summary: POWERUPS[id].summary };
}

export function curseText(id: CurseType, language: Language): NamedText {
  return language === 'pt' ? CURSES_PT[id] : { name: CURSES[id].name, summary: CURSES[id].summary };
}

export function perkText(id: CharacterId, language: Language): PerkText {
  if (language === 'pt') return PERKS_PT[id];
  const { perkName, perkSummary, tradeOff } = CHARACTERS[id];
  return { perkName, perkSummary, tradeOff };
}

export function arenaText(id: ArenaTheme, language: Language): NamedText {
  return language === 'pt' ? ARENAS_PT[id] : { name: ARENAS[id].name, summary: ARENAS[id].gimmick };
}

/** The Boxes Only layout: no pillars, every tile is a breakable box. */
const BOXES: Record<Language, NamedText> = {
  en: { name: 'Boxes Only', summary: 'No pillars: every tile is a breakable box.' },
  pt: { name: 'Só Caixas', summary: 'Sem pilares: todas as casas são caixas quebráveis.' },
};

export function boxesText(language: Language): NamedText {
  return BOXES[language];
}

/** Arena name with the layout suffix, e.g. "Classic Courtyard · Boxes Only". */
export function arenaLabel(id: ArenaTheme, boxes: boolean, language: Language): string {
  const name = arenaText(id, language).name;
  return boxes ? `${name} · ${BOXES[language].name}` : name;
}

export function modeText(mode: GameMode, language: Language): NamedText {
  return MODES[language][mode];
}
