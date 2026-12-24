import type { Language } from '@shared/i18n';
import { FIGHTERS, getFighter } from '../engine/fighters';
import { getMove, type SpecialMoveId } from '../engine/moves';
import { stageName } from '../engine/progression';
import type { CombatantId, FighterId, StageId } from '../engine/types';

/**
 * Portuguese names for fighter content. English lives in the engine data (`moves.ts`, `fighters.ts`,
 * `progression.ts`); these tables are keyed by ID so adding a move, fighter or stage without a
 * Portuguese entry fails typecheck. Fighter, boss and dog names are proper names and never translate.
 */
const MOVE_NAMES_PT: Record<SpecialMoveId, string> = {
  kavis_sound_wave: 'Onda Sonora',
  kavis_stage_dive: 'Passinho',
  kavis_high_note: 'Nota Aguda',
  kavis_mic_cable: 'Fio do Microfone',
  flaviane_mug: 'Xícara Flaviane',
  flaviane_sexy_rush: 'Investida Sexy',
  flaviane_blown_kiss: 'Beijinho Soprado',
  flaviane_sexy_sip: 'Golinho Sexy',
  marcelo_dice_cannon: 'Canhão de Dados',
  marcelo_roll_for_initiative: 'Role a Iniciativa',
  marcelo_critical_hit: 'Acerto Crítico',
  marcelo_dice_geyser: 'Gêiser de Dados',
  mariana_bad_mood: 'Mau Humor',
  mariana_impatient_kick: 'Chute Impaciente',
  mariana_hellfire_upper: 'Porrada no Queixo',
  mariana_complaining_in_your_face: 'Reclamação Fatal',
  didigo_volt_bolt: 'Raio Volt',
  didigo_short_circuit: 'Curto-Circuito',
  didigo_thunder_pillar: 'Poste do Trovão',
  didigo_cemig_zap: 'Choque da Cemig',
  drica_pumpkin_hex: 'Feitiço de Abóbora',
  drica_witchcraft: 'Bruxaria Mágica',
  drica_gossip_circle: 'Roda de Fofoca',
  drica_broom_getaway: 'Fuga de Vassoura',
  astephanie_purple_whip: 'Chicotada',
  astephanie_void_step: 'Multitarefa',
  astephanie_prism_mirror: 'Espelho Prisma',
  astephanie_lorcana_attack: 'Ataque Lorcana',
  maris_ring_toss: 'Arremesso de Anel',
  maris_reformer_slide: 'Deslize do Pilates',
  maris_the_hundred: 'Vibração Pilatística',
  maris_jackknife: 'Canivete',
  bia_power_shot: 'Chute Potente',
  bia_hyper_sprint: 'Arrancada Turbo',
  bia_flying_header: 'Cabeçada Voadora',
  bia_lightning_dribble: 'Drible Relâmpago',
};

interface FighterText {
  archetype: string;
  powerName: string;
  victoryQuip: string;
}

const FIGHTER_TEXT_PT: Record<CombatantId, FighterText> = {
  kavis: { archetype: 'Completo', powerName: 'Groove da Selva', victoryQuip: 'Enraizado no ritmo, baby!' },
  flaviane: {
    archetype: 'Pressão',
    powerName: 'Caneca Sexy',
    victoryQuip: 'Hmm. Desceu que nem um cafezinho.',
  },
  marcelo: {
    archetype: 'Pesado / Agarrador',
    powerName: '20 Natural',
    victoryQuip: 'Ainda de pé. Literalmente inabalável.',
  },
  mariana: { archetype: 'Agressiva', powerName: 'Sem Paciência', victoryQuip: 'E NÃO ME FAÇA REPETIR!' },
  didigo: {
    archetype: 'Zoneador / Estrategista',
    powerName: 'Alta Voltagem',
    victoryQuip: 'Calculado até o último pixel.',
  },
  drica: {
    archetype: 'Trapaceira / Contra-ataque',
    powerName: 'Feitiço de Abóbora',
    victoryQuip: 'Enfeitiçante! Viu? Lutar é divertido! :D',
  },
  astephanie: {
    archetype: 'Imprevisível / Mística',
    powerName: 'Vazio Ametista',
    victoryQuip: 'Um pouquinho de roxo resolve tudo.',
  },
  maris: { archetype: 'Acrobata', powerName: 'Pilates Poderoso', victoryQuip: 'Inspira... e tá fora!' },
  bia: {
    archetype: 'Velocista',
    powerName: 'Artilheira Turbo',
    victoryQuip: 'Rápido demais? Eu tava só aquecendo!',
  },
  fusion: { archetype: 'Fusão', powerName: 'Convergência Óctupla', victoryQuip: 'Oito vozes. Uma vitória.' },
};

const HOME_STAGE_NAMES_PT: Record<FighterId, string> = {
  kavis: 'Bar de Karaokê Neon',
  flaviane: 'Café da Meia-Noite',
  marcelo: 'Sala de Jogos Acerto Crítico',
  mariana: 'Praia da Correnteza',
  didigo: 'Laboratório de Alta Voltagem',
  drica: 'Vale das Abóboras',
  astephanie: 'Loja de R$ 1,99',
  maris: 'Estúdio de Pilates ao Amanhecer',
  bia: 'Campinho Iluminado',
};

const STAGE_NAMES_PT: Record<Exclude<StageId, FighterId>, string> = {
  backyard: 'Churrasco no Quintal',
  rooftop: 'Fliperama na Cobertura',
  boardwalk: 'Calçadão ao Pôr do Sol',
  downtown: 'Rua do Centro',
  canopy: 'Groove na Copa das Árvores',
  harbor: 'Porto das Marés',
  ruins: 'Ruínas de Espinho-Negro',
  sanctum: 'Santuário de Ametista',
  cosmic: 'Mente Cósmica',
};

function isSpecialMove(id: string): id is SpecialMoveId {
  return id in MOVE_NAMES_PT;
}

export function moveName(id: string, language: Language): string {
  return language === 'pt' && isSpecialMove(id) ? MOVE_NAMES_PT[id] : getMove(id).name;
}

export function fighterText(id: CombatantId, language: Language): FighterText {
  if (language === 'pt') return FIGHTER_TEXT_PT[id];
  const { archetype, powerName, victoryQuip } = getFighter(id);
  return { archetype, powerName, victoryQuip };
}

export function stageLabel(id: StageId, language: Language): string {
  if (language === 'en') return stageName(id);
  if (id in HOME_STAGE_NAMES_PT) {
    const home = id as FighterId;
    return `${HOME_STAGE_NAMES_PT[home]} · ${FIGHTERS[home].name}`;
  }
  return STAGE_NAMES_PT[id as Exclude<StageId, FighterId>];
}
