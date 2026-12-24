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

/** Every folder in `games/` needs an entry here; it shows up on the hub unless `hidden`. */
export const games: GameEntry[] = [
  {
    id: 'td-fight',
    title: 'TD Fight',
    inspiredBy: 'Street Fighter II & Mortal Kombat 3',
    tagline: {
      en: 'A single-player fighting ladder: recruit your friends one KO at a time, then kick a giant floating head into next week.',
      pt: 'Uma escalada de luta para um jogador: recrute seus amigos um nocaute por vez e depois chute uma cabeça gigante flutuante pra bem longe.',
    },
    tags: {
      en: ['Fighting', 'Single player', 'Arcade ladder'],
      pt: ['Luta', 'Um jogador', 'Modo arcade'],
    },
    accent: '#facc15',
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
    hidden: true,
  },
];

export function gameUrl(id: string, base: string = import.meta.env.BASE_URL): string {
  return `${base}games/${id}/`;
}
