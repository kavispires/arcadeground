import clsx from 'clsx';

export interface DogDef {
  id: string;
  name: string;
  /** Placeholder coat color until a photo is dropped into `shared/assets/dogs/<id>.png`. */
  coat: string;
  /** Bark pitch in Hz; small dogs yip higher. */
  barkPitch: number;
}

/** The group's four dogs, shared by every game's cameos. */
export const DOGS: readonly DogDef[] = [
  { id: 'dog-1', name: 'Dog 1', coat: '#c08a4f', barkPitch: 520 },
  { id: 'dog-2', name: 'Dog 2', coat: '#3f3a36', barkPitch: 340 },
  { id: 'dog-3', name: 'Dog 3', coat: '#f1e2c4', barkPitch: 760 },
  { id: 'dog-4', name: 'Dog 4', coat: '#8b5a3c', barkPitch: 430 },
];

const DOG_URLS = import.meta.glob('./assets/dogs/*.png', {
  eager: true,
  query: '?url',
  import: 'default',
}) as Record<string, string>;

/** Every dog photo, for a game's loading screen (cameos pop in mid-play, too late to fetch then). */
export const DOG_IMAGE_URLS: readonly string[] = Object.values(DOG_URLS);

export function dogImageUrl(id: string): string | undefined {
  return DOG_URLS[`./assets/dogs/${id}.png`];
}

/** The dog's photo (facing right unless `flip`), or a drawn placeholder until the photo exists. */
export function DogPicture({ dog, flip }: { dog: DogDef; flip?: boolean }) {
  const url = dogImageUrl(dog.id);
  if (url)
    return (
      <img
        src={url}
        alt=""
        draggable={false}
        className={clsx('size-full object-contain object-bottom', flip && '-scale-x-100')}
      />
    );
  return (
    <svg
      viewBox="0 0 100 100"
      className={clsx('size-full', flip && '-scale-x-100')}
      aria-hidden="true"
      focusable="false"
    >
      <path d="M22 100 Q20 64 44 60 L70 60 Q88 64 86 100 Z" fill={dog.coat} stroke="#111" strokeWidth="3" />
      <ellipse cx="52" cy="44" rx="26" ry="23" fill={dog.coat} stroke="#111" strokeWidth="3" />
      <path d="M30 30 Q18 32 20 56 Q30 50 34 40 Z" fill={dog.coat} stroke="#111" strokeWidth="3" />
      <path d="M74 30 Q88 32 86 56 Q76 50 70 40 Z" fill={dog.coat} stroke="#111" strokeWidth="3" />
      <ellipse cx="66" cy="54" rx="12" ry="9" fill="#f5efe6" stroke="#111" strokeWidth="2.5" />
      <ellipse cx="73" cy="50" rx="4.5" ry="3.5" fill="#111" />
      <circle cx="38" cy="40" r="3.5" fill="#111" />
      <circle cx="56" cy="40" r="3.5" fill="#111" />
      <path d="M60 60 Q66 68 72 60" fill="#e5484d" stroke="#111" strokeWidth="2" />
    </svg>
  );
}
