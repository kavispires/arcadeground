import type { Localized } from '@shared/i18n';

export interface GameEntry {
  id: string;
  title: string;
  inspiredBy: string;
  tagline: Localized<string>;
  tags: Localized<string[]>;
  accent: string;
  /** Square key art under `public/`, relative to the site base. */
  poster?: string;
  /** Kept off the hub's selection page; the game still builds and plays at its own URL. */
  hidden?: boolean;
}

/**
 * Every folder in `games/` needs an entry here; it shows up on the hub unless `hidden`.
 * Keep entries in release order (append new games); the hub shuffles them on every visit.
 */
export const games: GameEntry[] = [
  {
    id: 'td-fight',
    title: 'TD Fight',
    inspiredBy: 'Street Fighter II',
    tagline: {
      en: 'A single-player fighting ladder: recruit your friends one KO at a time, then kick a giant floating head into next week.',
      pt: 'Uma escalada de luta para um jogador: recrute seus amigos um nocaute por vez e depois chute uma cabeça gigante flutuante pra bem longe.',
    },
    tags: {
      en: ['Fighting', 'Single player', 'Arcade ladder'],
      pt: ['Luta', 'Um jogador', 'Modo arcade'],
    },
    accent: '#ec4899',
    poster: 'td-fight/poster.jpg',
  },
  {
    id: 'bia-pop',
    title: 'Bia Pop!',
    inspiredBy: 'Super Pang',
    tagline: {
      en: 'Help Bia harpoon bouncing balloons into ever-smaller pieces across ten stages or an endless panic.',
      pt: 'Ajude a Bia a arpoar balões quicantes em pedaços cada vez menores ao longo de dez fases ou num pânico sem fim.',
    },
    tags: {
      en: ['Arcade', 'Action', 'Endless mode'],
      pt: ['Arcade', 'Ação', 'Modo infinito'],
    },
    accent: '#38bdf8',
    poster: 'bia-pop/poster.jpg',
  },
  {
    id: 'hotline-pizza',
    title: 'Hotline Pizza',
    inspiredBy: 'Pizza Frenzy',
    tagline: {
      en: 'Answer the phones, stack matching orders and race them to the right kitchen across twelve towns.',
      pt: 'Atenda os telefones, junte pedidos iguais e corra com eles para a cozinha certa em doze cidades.',
    },
    tags: {
      en: ['Arcade', 'Time management', 'Three modes'],
      pt: ['Arcade', 'Gerenciamento de tempo', 'Três modos'],
    },
    accent: '#e8553d',
    hidden: true,
  },
  {
    id: 'kabum',
    title: 'Kabum!',
    inspiredBy: 'Super Bomberman',
    tagline: {
      en: 'Drop bombs, chain blasts and grab power-ups to be the last friend standing, or rush for the most coins.',
      pt: 'Solte bombas, encadeie explosões e pegue itens para ser o último amigo de pé, ou corra atrás das moedas.',
    },
    tags: {
      en: ['Arcade', 'Battle', 'Single player'],
      pt: ['Arcade', 'Batalha', 'Um jogador'],
    },
    accent: '#f97316',
    poster: 'kabum/poster.jpg',
  },
  {
    id: 'josistas',
    title: 'Escravos de Jó National League',
    inspiredBy: 'the Brazilian circle game Escravos de Jó & Rhythm Heaven',
    tagline: {
      en: 'Pass, lift and zig-zag the balls around the table to the beat of the folk song, through ten tempo-twisting stages.',
      pt: 'Passe, tire, ponha e faça zigue-zigue-zá com as bolinhas no ritmo da cantiga, em dez fases de tempo maluco.',
    },
    tags: {
      en: ['Rhythm', 'Music', 'Single player'],
      pt: ['Ritmo', 'Música', 'Um jogador'],
    },
    accent: '#eab308',
    poster: 'josistas/poster.jpg',
  },
  {
    id: 'td-kart',
    title: 'TD Kart',
    inspiredBy: 'Super Mario Kart',
    tagline: {
      en: 'Race your friends on retro courses, drift for mini-turbos and recruit every rival on their home track.',
      pt: 'Corra contra seus amigos em pistas retrô, derrape para ganhar mini-turbos e recrute cada rival na pista dele.',
    },
    tags: {
      en: ['Racing', 'Retro', 'Single player'],
      pt: ['Corrida', 'Retrô', 'Um jogador'],
    },
    accent: '#22c55e',
    poster: 'td-kart/poster.jpg',
  },
  {
    id: 'boss-battles',
    title: 'Boss Battles',
    inspiredBy: 'Super Mario World',
    tagline: {
      en: 'Stomp, spin and shoot through three-phase boss fights against your friends, then storm the Chaos Castle.',
      pt: 'Pule, gire e atire em lutas de chefe de três fases contra seus amigos, e depois invada o Castelo do Caos.',
    },
    tags: {
      en: ['Platformer', 'Boss rush', 'Single player'],
      pt: ['Plataforma', 'Chefões', 'Um jogador'],
    },
    accent: '#8b5cf6',
    poster: 'boss-battles/poster.jpg',
  },
];

export function gameUrl(id: string, base: string = import.meta.env.BASE_URL): string {
  return `${base}games/${id}/`;
}
