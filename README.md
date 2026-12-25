# TD Fliperama

Solo remakes of arcade and action games, rebuilt with Copilot just for fun. A hub page lists every game; each game is
its own page in a single Vite multi-page app. Card and tabletop remakes live in the sibling
[Replayground](https://www.kavispires.com/replayground/) project.

| Game                           | Folder                | Inspired by                                            |
| ------------------------------ | --------------------- | ------------------------------------------------------ |
| Bia Pop!                       | `games/bia-pop`       | Super Pang                                             |
| Boss Battles                   | `games/boss-battles`  | Super Mario World                                      |
| Hotline Pizza                  | `games/hotline-pizza` | Pizza Frenzy                                           |
| Escravos de Jó National League | `games/josistas`      | Escravos de Jó (Brazilian circle game) & Rhythm Heaven |
| Kabum!                         | `games/kabum`         | Super Bomberman                                        |
| TD Fight                       | `games/td-fight`      | Street Fighter II                                      |
| TD Kart                        | `games/td-kart`       | Super Mario Kart                                       |

## Stack

React 19 · TypeScript 6 (strict) · Vite 8 · Tailwind CSS 4 (plus plain CSS) · zustand · lucide-react · Biome ·
Vitest · Yarn 4. Games render with SVG or Canvas 2D; add rendering, physics or audio libraries per game as needed.

## Scripts

```sh
yarn dev                     # hub at http://localhost:5173/, games at /games/<id>/
yarn build                   # typecheck + build every page into dist/
yarn test                    # all vitest projects (one per game + hub)
yarn check                   # Biome lint + format check
yarn deploy                  # build and publish to GitHub Pages (https://fliperama.kavispires.com/)
yarn balance:hotline-pizza   # headless balance bot (REACTION=1.0 SEEDS=6 MODE=speed)
yarn templates:td-fight      # regenerate TD Fight's humanoid_template_4x4.png sprite template
yarn templates:bia-pop       # regenerate Bia's sprite-sheet template (and the poster placeholder if missing)
yarn templates:kabum       # regenerate Kabum!'s labeled sprite-sheet templates (and the poster placeholder if missing)
yarn templates:josistas     # regenerate Escravos de Jó National League's labeled #FF00FF sprite-sheet templates
yarn templates:td-kart      # regenerate TD Kart's labeled #FF00FF sprite-sheet templates and course floor guides
yarn templates:boss-battles # regenerate Boss Battles' labeled #FF00FF hero, boss and item/FX sheet templates
yarn midi:td-fight <dir>     # export a game's soundtrack as MIDI files (also midi:bia-pop, midi:kabum, midi:josistas, midi:td-kart, midi:boss-battles)
```

## Layout

```
index.html, src/      hub page and game registry (src/games.ts)
shared/               code shared by games: hub link, i18n, controller setting, menu kit (ui/), music engine, dogs
games/<id>/           one folder per game: index.html, src/, docs
public/<id>/          static assets for a game (served at <base><id>/...)
```

## Adding a game

1. Create `games/<id>/index.html` loading `./src/main.tsx`, and render `<HubLink />` from `shared/HubLink`.
2. Start the game's CSS with `@import "tailwindcss" source("./");`, then `@import` `shared/ui/theme.css` and set the
   game's `--color-accent*` tokens so the shared menu kit (`shared/ui/kit.tsx`) takes its colour.
3. Add an entry to `src/games.ts` with English and Portuguese taglines and tags (the hub test fails if a folder
   is missing from the registry).
4. If it has tests, add a project for it in `vite.config.ts`.
5. Read the player's language with `useLanguage()` from `shared/i18n` and keep UI text in English/Portuguese
   dictionaries (see TD Fight's `src/i18n/`).
6. Use a unique localStorage key. Games here share a browser origin with Replayground, so keys must be unique
   across both projects.
7. When the game appears on the hub (new, or no longer `hidden`), raise the minor version in `package.json`
   (`1.1.x` → `1.2.0`); see [Versioning](#versioning).

Pages are discovered automatically from `games/*/index.html` at build time.

## Versioning

`package.json`'s version is built into the site as `__APP_VERSION__` and shown in the hub footer, next to a
**Force refresh** button that unregisters the service worker, clears its caches and reloads, so a stale install
jumps straight to the latest deploy.

- **Patch:** a husky pre-commit hook (`scripts/bump-version.mjs`, installed by `yarn install`) bumps it on every
  commit, unless the commit already changes the version.
- **Minor:** one per game on the hub, so the hub test checks `minor === visible games - 1`. Set it by hand
  (`x.y.0`) in the commit that adds or unhides a game.

## Installable app

The site is a PWA (`vite-plugin-pwa` in `vite.config.ts`): one manifest covers the hub and every game page, and a
service worker precaches the build so installed games open offline. The hub's **Install app** button hands over
Chrome/Edge's install prompt and shows Share → Add to Home Screen steps on iPhone and iPad. Icons live in
`public/icons/` (`icon.svg` is the source; the PNGs are 192, 512 and the 180 px Apple touch icon). Every page's
`index.html` carries the Apple web-app tags, so a new game copies them from an existing one.
