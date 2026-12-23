export interface GameEntry {
  id: string;
  title: string;
  inspiredBy: string;
  tagline: string;
  tags: string[];
  accent: string;
}

/** Every folder in `games/` should have an entry here so it shows up on the hub. */
export const games: GameEntry[] = [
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
  {
    id: 'td-fight',
    title: 'TD Fight',
    inspiredBy: 'Street Fighter II & Mortal Kombat 3',
    tagline: 'Recruit your friends one KO at a time, then kick a giant floating head into next week.',
    tags: ['Fighting', 'Local 2P', 'Arcade ladder'],
    accent: '#facc15',
  },
];

export function gameUrl(id: string, base: string = import.meta.env.BASE_URL): string {
  return `${base}games/${id}/`;
}

/** The sibling collection of tabletop remakes. */
export const REPLAYGROUND_URL = 'https://www.kavispires.com/replayground/';
