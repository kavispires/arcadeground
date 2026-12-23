# Arcadeground Copilot instructions

## App boundaries

- Keep Arcadeground a single Vite multi-page app. Each game owns its HTML entry, UI, rules, and state under `games/<id>/`; the hub lives in `src/`. Games never import from each other.
- **Shared code:** When a second page needs the same behavior, move the reusable part into `shared/` and import it via `@shared/`. Shared modules stay independent of the hub and games.
- **Game entry changes:** Follow [Adding a game](../README.md#adding-a-game) when adding or renaming a game. Keep its folder, hub entry, and Vitest project in sync. Distinguish the remake's title from its source game's attribution in `src/games.ts`.
- **Links and assets:** Use `import.meta.env.BASE_URL` for runtime links and public asset URLs so they work on GitHub Pages under `/arcadeground/`. Use `gameUrl` from `src/games.ts` for hub links to games.
- **Dependencies:** Add rendering, physics, or audio libraries to the root `package.json` when a game needs them, and keep them out of games that don't use them.

## Gameplay and UI

- Keep rules in the game's engine as a deterministic, fixed-timestep simulation that the UI drives through actions and drains events from. Use Zustand for persisted and session state and React state for transient UI.
- Give each game a unique save key; pages share a browser origin with Replayground on the deployed domain.
- **Bots and simulations:** Preserve seeded reproducibility, and base bot decisions only on information visible to the player. Re-run a game's balance bot after changing its timing or economy.
- Support mouse, keyboard, and touch, and keep each game playable on phones in landscape.
- Use Tailwind and plain CSS. Keep Tailwind scanning scoped to each page; add an explicit `@source` for `shared/` if the page renders shared components with utility classes.

## Verification

- Use the root Yarn scripts and strict TypeScript configuration. For code changes, run `yarn check`, `yarn typecheck`, and `yarn test --project <name>` for each affected Vitest project listed in `vite.config.ts`.
- For entry-point, navigation, or public asset changes, run `GITHUB_PAGES=true yarn build` and verify affected pages and links under the production base.
- Leave changes uncommitted unless the user explicitly requests a commit. Push or deploy only when explicitly requested.
