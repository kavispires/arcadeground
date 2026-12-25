# TD Fliperama Copilot instructions

TD Fliperama is a hub of solo arcade remakes starring the owner's real friends, built for fun. TD Fight (`games/td-fight/`) is the **reference game**: when building or updating another game, follow the patterns below the way TD Fight implements them.

## App boundaries

- Keep TD Fliperama a single Vite multi-page app. Each game owns its HTML entry, UI, rules, state, and assets under `games/<id>/`; the hub lives in `src/`. Games never import from each other.
- **Shared code:** When a second page needs the same behavior, move the reusable part into `shared/` and import it via `@shared/`. Shared modules stay independent of the hub and games.
- **Game entry changes:** Follow [Adding a game](../README.md#adding-a-game) when adding or renaming a game. Keep its folder, hub entry, and Vitest project in sync. Distinguish the remake's title from its source game's attribution in `src/games.ts`.
- **Links and assets:** Use `import.meta.env.BASE_URL` for runtime links and public asset URLs so they keep working if the site base ever changes (it is `/` on https://fliperama.kavispires.com/). Use `gameUrl` from `src/games.ts` for hub links to games.
- **Dependencies:** Add rendering, physics, or audio libraries to the root `package.json` when a game needs them, and keep them out of games that don't use them.

## Game architecture

- **Headless engine.** Keep rules in `src/engine/` as a pure, seeded, fixed-timestep simulation with no React, DOM, canvas, or audio imports. The UI feeds it input frames and drains its typed events.
- **Events drive presentation.** Visual effects, sounds, music, HUD callouts, and cameos react to drained engine events and never change game state. Optional cosmetics (such as TD Fight's blood) toggle and clear live without affecting a match's outcome.
- **Layers.** Put canvas drawing in `src/renderer/`, sound and music in `src/audio/`, persisted state in `src/state/` (Zustand), and React screens and input adapters in `src/ui/`. Use React state for transient UI.
- **Single source of truth for content.** Characters, moves, stages, and display names live in the game's data modules (TD Fight: `fighters.ts`, `moves.ts`, `progression.ts`, `BOSS_NAME`). Rename or retune content there and let menus, help, and HUD derive from it; add the Portuguese name alongside (see Languages).
- **Bots and simulations:** Preserve seeded reproducibility, and base bot decisions only on information visible to the player. Re-run a game's balance bot after changing its timing or economy.

## Friends, art, and audio

- **Friend content is the owner's.** Names, personalities, powers, and pets come from the user. Ask before inventing or changing anything about a real person, and keep humor affectionate.
- **Drop-in art.** Load art from `games/<id>/assets/` with `import.meta.glob`, so adding a PNG needs no code change, and render a placeholder when an image is missing. Each asset folder carries a short README with the exact file name, size, transparency, and facing direction (see `shared/assets/dogs/README.md`).
- **Preload behind a loading screen.** Every image a game draws or shows (sprite sheets, posters, dog photos) is fetched before the title appears, so no art pops in mid-game. Export each loader's glob URLs as a list, wrap `<App />` in `GamePreloader` (`@shared/ui/GamePreloader`) with all of them in `main.tsx`, and mirror its static placeholder inside `#root` in the game's `index.html`. Loaders fetch through `loadImage` / `loadedImage` from `@shared/preload`, so a preloaded image is used synchronously on the first frame; a failed file never blocks the game, its placeholder art stands in.
- **Original audio only.** Synthesize sound effects and music with Web Audio, keeping effects and music on separate gains that honor mute and both volume settings. Use original compositions that evoke a style rather than quoting existing songs. Songs are `Theme` tables rendered by `shared/music/` (score generator, `MusicPlayer`, MIDI encoder); each game keeps its own `THEMES` in `src/audio/soundtrack.ts` and a `yarn midi:<id>` export script.
- **The group's dogs** live in `shared/dogs.tsx` with photos in `shared/assets/dogs/`; any game can bring one on screen with `DogPicture`.

## Controls, menus, and accessibility

- **Every input, everywhere.** Gameplay and menus work with keyboard, a standard gamepad (Xbox layout), and touch, and fights stay playable on phones in landscape.
- **Back to the hub.** Every game's home screens (title, name select, setup menus) render `HubLink` from `@shared/HubLink`, the "← TD Fliperama" link. Holding **LB + RB together** on a gamepad follows it too, and the link shows the LB + RB glyphs while the Xbox controller is picked. Keep the link off gameplay screens so the bumpers stay free for play.
- **Demo mode.** Every game's title has a **Demo** button where the CPU plays the player's slot (TD Kart's `autopilot`, a CPU input in the player slot, or a game-specific autopilot that only uses what a player could see). Use `@shared/demo`: `useDemoExit` returns to the title on any key, tap or pad button (after a short grace period), `DemoBadge` shows the banner, and the button label is `DEMO_TEXT`. Demos never write saves, records or unlocks.
- **Controller-friendly menus.** Mark modal scopes with `data-pad-modal`, the default action with `data-pad-default`, and the back action with `data-pad-back` so `useGamepadMenu` can navigate them.
- **Buttons are glyphs.** Every button the UI names is drawn by `shared/ui/controls.tsx`, the same in every game: keycaps for keys, real-looking Xbox buttons (coloured A/B/X/Y, bumper and trigger pills, Menu/View icons, stick and D-pad) and the game's on-screen touch labels. Each game declares one `Binding` per action and feeds it to the shared `ControlsTable` (pause screens, How to play), `ControlsLine` (title summary) and `ButtonPrompt` ("[A] next round" prompts); text strings carry only the action words, never a button name.
- **Instructions follow the picked controller.** The hub's picker (`shared/ControlsPicker.tsx`) stores keyboard, Xbox or touch in `shared/controls.ts`; those shared components read `useControls()` and show only that controller. Every game provides all three and calls `watchControlInput()` in `main.tsx`, so the pick follows the player: a key press switches to keyboard, a finger tap to touch, and a fresh gamepad button press to Xbox (mouse clicks don't switch).
- **4:3 game screens.** Gameplay views (races, stages, arenas) are drawn at a 4:3 logical resolution (TD Kart `384x288`) and scaled to fit, so they fill a 4:3 arcade screen; menus around them stay responsive.
- **Pause is total.** Pausing freezes simulation, timers, and CSS animations (via `data-paused`); provide a `prefers-reduced-motion` alternative for large motion.
- Use Tailwind and plain CSS. Keep Tailwind scanning scoped to each page; importing `shared/ui/theme.css` adds the `@source` for `shared/`.

## Menu and button style

TD Fight's menus are the **house style** for every game: `MenuButton`, `Screen`, `Logo`, `Overlay`, `TitleBackdrop`, `SettingsButton` and `SettingsModal` in `shared/ui/kit.tsx`, plus the tokens in `shared/ui/theme.css`. Build new menus from them and bring an older game's menus to the house style when you next change them (Bia Pop! is the second example).

- **Accent:** each game imports `shared/ui/theme.css` after Tailwind and sets its own `--color-accent`, `--color-accent-bright`, `--color-accent-edge` and `--color-accent-deep` (TD Fight yellow, Bia Pop! sky blue). Kit components use only these tokens, so style game-specific additions with `accent` utilities too.
- **Buttons:** chunky, uppercase, display-font buttons. Each screen has one accent `primary` button with a pressed-down drop shadow; other actions use translucent white secondary buttons. Put `lucide-react` icons beside the label.
- **Screens:** a centered column on the dark ink background with its radial glows. Title screens show the game's logo in the display font with the `arcade-title` shadow, or the game's poster as a full-screen backdrop.
- **"Who are you?":** when a game asks which friend the player is (first launch or after a reset), show only the names: a 3-column grid of plain display-font name buttons, sorted alphabetically, the first one the pad default. Leave portraits, art, stats and locks for later select screens (see Kabum!'s `Campaign.tsx` or Escravos de Jó's `ChooseStarter.tsx`).
- **Pause menu:** every game pauses into `PauseMenu` from `@shared/ui/kit`. The header is only the title (**Paused** / **Pausado**); the game's help (controls table, moves tabs) is the body; every button sits in one footer row, always in this order: **Resume** (primary, default and back) · **Restart** · game extras (`actions`, e.g. Briefing, Swap hero) · **Settings** · **Quit**. The labels come from the kit (Resume / Restart / Settings / Quit, Continuar / Recomeçar / Opções / Sair), so games pass handlers, not text; Quit's destination (title, map, cup list) is the game's choice, its name is not. Hotline Pizza keeps its own look but the same title / help / footer order and labels.
- **Home button:** outside the pause menu, a button that returns to the game's own start screen (results cards, the Boss Battles map) is **Home** / **Início** with lucide's `Home` icon, never Menu or Title. Inside the pause menu that exit stays **Quit** / **Sair**. Screens players drive with a controller show each button's shortcut as the picked controller's glyph (`ControlBadge` with `useControls()`) inside the button, to the right of its label.
- **Modals:** a native `<dialog>` opened with `showModal()`, styled as a rounded `bg-ink-soft` card over a dimmed backdrop. Give it an accent display-font title and a primary **Done** button that is both the default and the back action.
- **Type and accent:** Avenir Next for body text and Avenir Next Condensed for display text. The game's accent is its one highlight colour, used for primary actions, titles, focus outlines and form controls.

## Languages

TD Fliperama speaks **English and Brazilian Portuguese**. The player picks a flag on the hub; `@shared/i18n` stores it in localStorage, so every game page reads the same choice through `useLanguage()` / `useTranslation()`. TD Fight is the reference: `games/td-fight/src/i18n/`.

- **Every player-facing string goes through a dictionary**, including aria-labels and toasts. The English object is the source of truth and the Portuguese one is typed `Localized<typeof en>`, so a missing translation fails `yarn typecheck`. Interpolate with plain functions (`wins: (name: string) => ...`).
- **Content keeps English in the data modules.** Portuguese names for moves, characters' powers, quips and stages sit in a separate table keyed by the content's ID type (TD Fight: `i18n/content.ts`), so new content without a translation fails typecheck. People, pets and bosses keep their proper names.
- **Stays English:** arcade fight callouts (FIGHT!, ROUND 1, K.O., combo counters), lettering painted into the scenery, and debug-only screens.
- Write natural Brazilian Portuguese, not word-for-word translation, and check that longer Portuguese labels still fit buttons and HUD splashes.
- Hotline Pizza is not translated yet; translate a game's UI when you next change it, and add its Portuguese hub card text in `src/games.ts` for every new game.

## Saves and debug tools

- Give each game a unique, versioned save key (TD Fight: `td-fight:v1`); pages share a browser origin with Replayground on the deployed domain.
- **Backward-compatible saves.** Every new persisted field gets a safe default in the store's `merge`, so older saves load. Preferences such as volume and visual options survive a progress reset.
- **Debug gate.** Show developer tools (sprite inspectors, unlock-all, test shortcuts) only when `isDebugMode()` from `@shared/debug` is true: on localhost or with `?debug=true`. It is a convenience gate, not authentication.
- **Versions.** The hub footer shows `package.json`'s version (`__APP_VERSION__`) with a Force refresh button (`hardRefresh` from `@shared/hardRefresh`). Leave the patch to the pre-commit hook; when a game joins the hub, set the next minor (`x.y.0`) by hand in that commit (the hub test enforces minor = visible games − 1).
- **SKIP auto-win.** In debug mode, every game wins when you type S K I P on the keyboard or press L R L R on the gamepad bumpers, so later stages and results are quick to test. The game controller takes a `cheats` option set from `isDebugMode()` and feeds keys (before its pause check, so SKIP's P wins instead of pausing) and pad polls to `CheatCode` from `@shared/cheat`; the engine exports `cheatWin(state)`, which hands the player the current match or stage through the normal end-of-round flow (banners, results, saves) and returns false where there is nothing to win (practice, endless modes).

## Specs and docs

- Each game keeps its spec at `games/<id>/<id>_spec.md`. The note at the top records how the remake deviates from the original spec and is the source of truth; update it in the same change when you alter player-facing behavior, content, controls, or progression.

## Verification

- Use the root Yarn scripts and strict TypeScript configuration. For code changes, run `yarn check`, `yarn typecheck`, and `yarn test --project <name>` for each affected Vitest project listed in `vite.config.ts`.
- **Tests at the seam.** Test engine rules deterministically with fixed seeds, and test UI behavior through the rendered component or controller that the player uses.
- For player-facing changes, verify the flow in a browser against the dev server, including pause, gamepad navigation, and narrow viewports where relevant.
- For entry-point, navigation, or public asset changes, run `GITHUB_PAGES=true yarn build` and verify affected pages and links under the production base.
- Leave changes uncommitted unless the user explicitly requests a commit, and omit `Co-authored-by` trailers. Push or deploy only when explicitly requested.
