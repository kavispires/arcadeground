import { ControlsPicker } from '@shared/ControlsPicker';
import { type Language, useLanguage } from '@shared/i18n';
import { LanguagePicker } from '@shared/LanguagePicker';
import { useGamepadMenu } from '@shared/useGamepadMenu';
import { ArrowRight, Gamepad2 } from 'lucide-react';
import { type GameEntry, games, gameUrl } from './games';
import { InstallButton } from './InstallButton';
import { hubText } from './i18n';

function GameCard({ game, language }: { game: GameEntry; language: Language }) {
  const t = hubText[language];
  return (
    <a
      href={gameUrl(game.id)}
      className="group relative flex flex-col gap-4 overflow-hidden rounded-2xl border border-white/10 bg-white/5 p-6 shadow-lg transition hover:-translate-y-1 hover:border-white/25 hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
      style={{ '--accent': game.accent } as React.CSSProperties}
    >
      <span aria-hidden="true" className="absolute inset-x-0 top-0 h-1 bg-(--accent)" />
      {game.poster && (
        <img
          src={`${import.meta.env.BASE_URL}${game.poster}`}
          alt=""
          width={1024}
          height={1024}
          loading="lazy"
          className="-mx-6 -mt-6 aspect-square w-[calc(100%+3rem)] max-w-none object-cover"
        />
      )}
      <div>
        <h2 className="text-2xl font-semibold tracking-tight">{game.title}</h2>
        <p className="mt-1 text-xs tracking-widest text-white/50 uppercase">
          {t.inspiredBy(game.inspiredBy)}
        </p>
      </div>
      <p className="flex-1 text-white/80">{game.tagline[language]}</p>
      <ul className="flex flex-wrap gap-2" aria-label={t.tags}>
        {game.tags[language].map((tag) => (
          <li key={tag} className="rounded-full bg-white/10 px-3 py-1 text-xs text-white/70">
            {tag}
          </li>
        ))}
      </ul>
      <span className="flex items-center gap-2 font-medium text-(--accent)">
        {t.play} <ArrowRight aria-hidden="true" className="size-4 transition group-hover:translate-x-1" />
      </span>
    </a>
  );
}

export function Hub() {
  const language = useLanguage();
  const t = hubText[language];
  useGamepadMenu(true);
  return (
    <main className="mx-auto flex min-h-dvh max-w-6xl flex-col gap-10 px-6 py-12 font-sans">
      <header className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Gamepad2 aria-hidden="true" className="size-10 text-cyan-300" />
            <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">TD Fliperama</h1>
          </div>
          <div className="flex items-center gap-3">
            <InstallButton />
            <ControlsPicker />
            <span aria-hidden="true" className="h-6 w-px bg-white/20" />
            <LanguagePicker />
          </div>
        </div>
        <p className="max-w-2xl text-lg text-white/70">{t.intro}</p>
      </header>
      <section aria-label={t.games} className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {games
          .filter((game) => !game.hidden)
          .map((game) => (
            <GameCard key={game.id} game={game} language={language} />
          ))}
      </section>
      <footer className="mt-auto flex flex-col gap-2 text-sm text-white/40">
        <p>{t.disclaimer}</p>
      </footer>
    </main>
  );
}
