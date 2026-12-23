export interface GameEntry {
  id: string;
  title: string;
  inspiredBy: string;
  tagline: string;
  tags: string[];
  accent: string;
  /** Square key art under `public/`, relative to the site base. */
  poster?: string;
}

/** Every folder in `games/` should have an entry here so it shows up on the hub. */
export const games: GameEntry[] = [
  {
    id: 'td-fight',
    title: 'TD Fight',
    inspiredBy: 'Street Fighter II & Mortal Kombat 3',
    tagline:
      'A single-player fighting ladder: recruit your friends one KO at a time, then kick a giant floating head into next week.',
    tags: ['Fighting', 'Single player', 'Arcade ladder'],
    accent: '#facc15',
    poster: 'td-fight/poster.jpg',
  },
  {
    id: 'pop-rush',
    title: 'Pop Rush',
    inspiredBy: 'Super Pang',
    tagline: 'Harpoon bouncing balloons into ever-smaller pieces across ten stages or an endless panic.',
    tags: ['Arcade', 'Action', 'Endless mode'],
    accent: '#ff4d8d',
  },
  {
    id: 'hotline-pizza',
    title: 'Hotline Pizza',
    inspiredBy: 'Pizza Frenzy',
    tagline:
      'Answer the phones, stack matching orders and race them to the right kitchen across twelve towns.',
    tags: ['Arcade', 'Time management', 'Three modes'],
    accent: '#e8553d',
  },
];

export function gameUrl(id: string, base: string = import.meta.env.BASE_URL): string {
  return `${base}games/${id}/`;
}

/** The sibling collection of tabletop remakes. */
export const REPLAYGROUND_URL = 'https://www.kavispires.com/replayground/';
