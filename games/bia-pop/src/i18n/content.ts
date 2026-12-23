import type { Language } from '@shared/i18n';
import { STAGES } from '../engine/stages';
import type { PickupType, WeaponType } from '../engine/types';

type StageText = { name: string; hint: string };
export type Prize = PickupType | 'single';

/** Portuguese stage names and hints, keyed by stage code. */
export const STAGE_TEXT_PT: Record<string, StageText> = {
  '01': { name: 'Céu Aberto', hint: 'Estoure o gigante e continue estourando os pedaços.' },
  '02': { name: 'Pilar Flutuante', hint: 'Os balões também quicam nos blocos. Passe por baixo.' },
  '03': { name: 'Teto de Vidro', hint: 'Arpões quebram vidro. Alguns vidros escondem prêmios.' },
  '04': {
    name: 'Escadas Divididas',
    hint: 'Aperte para cima numa escada para subir. Dá para atirar subindo.',
  },
  '05': { name: 'Paredes Escondidas', hint: 'Alguns blocos são invisíveis até algo encostar neles.' },
  '06': { name: 'Tempestade Hexagonal', hint: 'Hexágonos ignoram a gravidade e ricocheteiam em linha reta.' },
  '07': { name: 'Lago Congelado', hint: 'O gelo escorrega. Comece a andar cedo e deslize.' },
  '08': { name: 'Armadilha de Dinamite', hint: 'A dinamite estilhaça tudo em balõezinhos. Fique esperta.' },
  '09': { name: 'Andaimes', hint: 'Plataformas, escadas e vidro. Aproveite o alto.' },
  '10': { name: 'Grande Final', hint: 'Tudo de uma vez. Boa sorte!' },
};

export function stageText(index: number, language: Language): StageText {
  const stage = STAGES[index];
  return language === 'pt' ? STAGE_TEXT_PT[stage.code] : { name: stage.name, hint: stage.hint };
}

const WEAPON_NAMES: Record<Language, Record<WeaponType, string>> = {
  en: { single: 'Harpoon', double: 'Double', grapple: 'Power Wire', machine_gun: 'Machine Gun' },
  pt: { single: 'Arpão', double: 'Duplo', grapple: 'Fio de Força', machine_gun: 'Metralhadora' },
};

export function weaponName(weapon: WeaponType, language: Language): string {
  return WEAPON_NAMES[language][weapon];
}

/** Callout for the golden star balloon, which pops the whole screen. */
export const STAR_NAME: Record<Language, string> = { en: 'Star', pt: 'Estrela' };

/** How to play's weapons and prizes list, in display order. */
export const PRIZE_ORDER: readonly Prize[] = [
  'single',
  'double',
  'grapple',
  'machine_gun',
  'shield',
  'hourglass',
  'clock',
  'dynamite',
  'fruit',
  'extra_life',
];

export const PRIZE_HELP: Record<Language, Record<Prize, [name: string, text: string]>> = {
  en: {
    single: ['Harpoon', 'One rope at a time. The whole rope pops balloons, not just the tip.'],
    double: ['Double harpoon', 'Two ropes on screen at once.'],
    grapple: ['Power wire', 'Sticks to the ceiling or a block for 3.5 s as a trap.'],
    machine_gun: ['Machine gun', 'Hold fire for rapid bullets. Bullets can’t break glass.'],
    shield: ['Shield', 'Absorbs one hit.'],
    hourglass: ['Hourglass', 'Balloons move at half speed for 8 s.'],
    clock: ['Clock', 'Freezes every balloon for 5 s. Frozen balloons can’t hurt Bia.'],
    dynamite: ['Dynamite', 'Shatters everything down to the smallest balloons.'],
    fruit: ['Fruit', 'Bonus points, worth more each time in a stage.'],
    extra_life: ['1-Up', 'An extra life.'],
  },
  pt: {
    single: ['Arpão', 'Uma corda por vez. A corda inteira estoura balões, não só a ponta.'],
    double: ['Arpão duplo', 'Duas cordas na tela ao mesmo tempo.'],
    grapple: ['Fio de força', 'Gruda no teto ou num bloco por 3,5 s, como uma armadilha.'],
    machine_gun: ['Metralhadora', 'Segure o tiro para rajadas. Balas não quebram vidro.'],
    shield: ['Escudo', 'Aguenta um golpe.'],
    hourglass: ['Ampulheta', 'Os balões andam na metade da velocidade por 8 s.'],
    clock: ['Relógio', 'Congela todos os balões por 5 s. Balões congelados não machucam a Bia.'],
    dynamite: ['Dinamite', 'Estilhaça tudo até os menores balões.'],
    fruit: ['Fruta', 'Pontos extras, valendo mais a cada vez na mesma fase.'],
    extra_life: ['1-Up', 'Uma vida extra.'],
  },
};
