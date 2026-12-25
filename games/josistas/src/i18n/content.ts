import type { Language, Localized } from '@shared/i18n';
import { type CardId, cupDef } from '../engine/cups';
import { JOSISTAS } from '../engine/josistas';
import { MOVES, VARIANTS } from '../engine/moves';
import { type StageDef, stageDef } from '../engine/stages';
import type { BossFoul, JosistaId, MoveId, RemixStyle, VariantId, VerseModifier } from '../engine/types';

/**
 * Game content in both languages. English lives with the data (`engine/josistas.ts`, `engine/stages.ts`);
 * Portuguese is keyed by id here. Josista names are proper names and never translate; lyrics are always
 * Portuguese.
 */
export interface JosistaText {
  role: string;
  perkName: string;
  perkDescription: string;
  captainBoost: string;
}

const PT_JOSISTAS: Record<JosistaId, JosistaText> = {
  bia: {
    role: 'Andamento',
    perkName: 'Apito da Árbitra',
    perkDescription:
      'Suaviza mudanças extremas de andamento (-10% nos picos rápidos, +10% nas quedas lentas) com uma contagem de apito mais clara.',
    captainBoost: 'Suaviza os extremos em 15%.',
  },
  drica: {
    role: 'Leitura',
    perkName: 'Lanterna Guia',
    perkDescription:
      'Mantém um anel de batida e uma seta fantasma visíveis na Boca Fechada e nos apagões; ilumina a bola colorida que vem e deixa pegá-la até 1 batida depois que ela sai da sua mão.',
    captainBoost: 'Também destaca as pausas do Deixa ficar em dourado; pegar fica aberto por 2 batidas.',
  },
  flaviane: {
    role: 'Precisão',
    perkName: 'Cafeína Constante',
    perkDescription: 'Amplia a janela Perfeito em +15 ms.',
    captainBoost: '+22 ms.',
  },
  didigo: {
    role: 'Segurança',
    perkName: 'Protetor de Surto',
    perkDescription:
      'Mantém 50% do combo após um erro; bloqueia 1 toque acidental no Deixa ficar ou 1 bonk ao pegar cor.',
    captainBoost: '2 bloqueios de toque acidental (divididos com os bonks ao pegar cor).',
  },
  kavis: {
    role: 'Pontos / Empolgação',
    perkName: 'Sequência Overdrive',
    perkDescription: 'Cada sequência de 10 batidas soma +15% ao multiplicador (até +60%), com raios.',
    captainBoost: 'Até +90%.',
  },
  marcelo: {
    role: 'Segurança / Sorte',
    perkName: 'Salvamento Crítico',
    perkDescription:
      'Rola um d20 visível a cada erro: 15–20 (30%) vira Bom; um 20 ainda dá uma explosão de empolgação.',
    captainBoost: 'Salva com 12–20 (45%).',
  },
  maris: {
    role: 'Segurança',
    perkName: 'Almofada de Gelo',
    perkDescription: 'Transforma o seu primeiro erro da partida em Bom (congela a bola no meio da trombada).',
    captainBoost: '2 salvamentos por partida.',
  },
  astephanie: {
    role: 'Caos',
    perkName: 'Bússola do Vazio',
    perkDescription: 'Dá +2 batidas de aviso neon antes de cada inversão.',
    captainBoost: '+3 batidas e um leve tom nas bordas da tela.',
  },
  mariana: {
    role: 'Pontos / Empolgação',
    perkName: 'Pancada Agressiva',
    perkDescription: 'Acertos Perfeitos no Bota! e no Zá! valem 2× pontos, com um anel de fogo.',
    captainBoost: '2,5× pontos.',
  },
  kafladidristemarmaris: {
    role: 'Chefão / Secreto',
    perkName: 'Curinga',
    perkDescription: 'Copia a habilidade de um colega aleatório a cada estrofe!',
    captainBoost: 'Copia já com o Bônus de Capitão.',
  },
};

export function josistaText(id: JosistaId, language: Language): JosistaText {
  if (language === 'pt') return PT_JOSISTAS[id];
  const j = JOSISTAS[id];
  return {
    role: j.role,
    perkName: j.perkName,
    perkDescription: j.perkDescription,
    captainBoost: j.captainBoostDescription,
  };
}

const PT_STAGES: Record<number, { name: string; twist: string }> = {
  1: { name: 'Pontapé da Padaria', twist: 'Abertura tranquila; a torcida vibra no zá!' },
  2: { name: 'Arraiá à Luz de Lampião', twist: 'Primeiro ritardando e as luzes baixam de leve' },
  3: { name: 'Aberto do Quiosque da Praia', twist: 'Balanço leve e uma estrofe de Boca Fechada' },
  4: { name: 'Torneio da Lan House', twist: 'Quedas bruscas ("lag de buffer") e picos' },
  5: { name: 'Baile do Viaduto', twist: 'Uma subida suave do balanço ao sprint' },
  6: {
    name: 'Noite dos Dados na Taverna',
    twist: 'Rolagens de d20 escolhem os movimentos; a segunda também escolhe Lento, Rápido ou Inverso',
  },
  7: { name: 'Clássico de Inverno da Serra', twist: 'Uma estrofe ultralenta que testa o controle' },
  8: { name: 'Semifinal Neon na Contramão', twist: 'Inverso: a direção vira depois de cada zá!' },
  9: { name: 'Playoff do Freio de Mão', twist: 'Velocidade alucinante com freadas repentinas' },
  10: { name: 'Grande Final da LNEJ', twist: 'Partida contra um rival misterioso' },
};

export function stageText(id: number, language: Language): Pick<StageDef, 'name' | 'twist'> {
  if (language === 'pt' && PT_STAGES[id]) return PT_STAGES[id];
  const stage = stageDef(id);
  return { name: stage.name, twist: stage.twist };
}

const PT_CUPS: Record<CardId, string> = {
  municipal: 'Copa Municipal',
  state: 'Copa Estadual',
  national: 'Copa Nacional',
  final: 'Grande Final da LNEJ',
};

export function cupName(id: CardId, language: Language): string {
  return language === 'pt' ? PT_CUPS[id] : cupDef(id).name;
}

export const STYLE_NAMES: Localized<Record<RemixStyle, string>> = {
  en: {
    samba: 'Samba',
    folk_waltz: 'Folk waltz',
    bossa: 'Bossa nova',
    chip_pop: 'Chip pop',
    electro_funk: 'Electro funk',
    harpsichord: 'Harpsichord',
    music_box: 'Music box',
    synthwave: 'Synthwave',
    rock: 'Rock',
    medley: 'Medley',
  },
  pt: {
    samba: 'Samba',
    folk_waltz: 'Valsa caipira',
    bossa: 'Bossa nova',
    chip_pop: 'Chip pop',
    electro_funk: 'Eletrofunk',
    harpsichord: 'Cravo',
    music_box: 'Caixinha de música',
    synthwave: 'Synthwave',
    rock: 'Rock',
    medley: 'Pot-pourri',
  },
};

export const MODIFIER_NAMES: Localized<Record<VerseModifier, string>> = {
  en: {
    normal: 'Normal',
    boca_fechada: 'Boca Fechada (hum only)',
    reverse: 'Reverse',
    blackout: 'Blackout',
    rainbow_balls: 'Rainbow balls',
  },
  pt: {
    normal: 'Normal',
    boca_fechada: 'Boca Fechada (só cantarolando)',
    reverse: 'Inverso',
    blackout: 'Apagão',
    rainbow_balls: 'Bolas arco-íris',
  },
};

const mapValues = <K extends string, V, R>(record: Record<K, V>, fn: (value: V) => R): Record<K, R> =>
  Object.fromEntries(Object.entries(record).map(([key, value]) => [key, fn(value as V)])) as Record<K, R>;

/** Signature moves (English with the data in `engine/moves.ts`). Names never mention a host. */
export const MOVE_NAMES: Localized<Record<MoveId, string>> = {
  en: mapValues(MOVES, (move) => move.name),
  pt: {
    sip: 'Gole',
    glitch: 'Pane',
    across: 'Cruzada',
    freeze: 'Congela',
    slam: 'Pancada',
  },
};

export const MOVE_HELP: Localized<Record<MoveId, string>> = {
  en: mapValues(MOVES, (move) => move.help),
  pt: {
    sip: 'Aperte o botão do movimento no começo de uma nota longa ("Jó", "gá") e segure enquanto a bola sobe para um gole; solte exatamente no fim da nota. Soltar cedo ou tarde é erro.',
    glitch: 'As deixas travam e piscam por frases inteiras. Confie na música: o tempo nunca muda.',
    across:
      'Quando o botão do movimento aparecer, aperte-o em vez de passar: todas as bolas voam reto pela mesa, dois lugares adiante.',
    freeze:
      'Passe na batida ❄ e a bola congela no ar; passe de novo na próxima sílaba rápida para ela pousar. Como todo passe, o Inverso o troca.',
    slam: 'O botão do movimento no "bo" e de novo no "ta!": uma pancada dupla, a segunda mais forte (vale como ênfase).',
  },
};

export const VARIANT_NAMES: Localized<Record<VariantId, string>> = {
  en: mapValues(VARIANTS, (variant) => variant.name),
  pt: {
    tira_bota_twice: 'Tira-bota em dobro',
    boca_fechada: 'Boca Fechada',
    double_zigue: 'Zigue dobrado',
    double_time: 'Tempo dobrado',
    trap: 'Pegadinha',
  },
};

export const VARIANT_HELP: Localized<Record<VariantId, string>> = {
  en: mapValues(VARIANTS, (variant) => variant.help),
  pt: {
    tira_bota_twice: 'Cima, Baixo, Cima, Baixo no "Ti-ra, bo-ta!".',
    boca_fechada: 'A música só é cantarolada e as setas somem: siga a batida de ouvido.',
    double_zigue: 'As fintas do "zi-gue zi-gue" vêm duas vezes mais rápidas, em cada sílaba.',
    double_time: 'Passe em cada sílaba de "jo-ga-vam ca-xan".',
    trap: 'No "dei-xa o Zé Pe-rei-ra fi-car" um colega finge passar para você. Fique parado!',
  },
};

export const FOUL_NAMES: Localized<Record<BossFoul, string>> = {
  en: {
    bpm_spike: 'BPM SPIKE!',
    bpm_slowmo: 'SLOW-MO!',
    reverse_horn: 'REVERSE HORN!',
    blackout: 'LIGHTS OUT!',
    rainbow: 'RAINBOW SCRAMBLE!',
  },
  pt: {
    bpm_spike: 'PICO DE BPM!',
    bpm_slowmo: 'CÂMERA LENTA!',
    reverse_horn: 'BUZINA DO INVERSO!',
    blackout: 'APAGÃO!',
    rainbow: 'BAGUNÇA ARCO-ÍRIS!',
  },
};
