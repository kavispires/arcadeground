> **TD Fliperama note:** this is the source spec for **Kabum!** (`games/kabum/`). Deviations from it:
>
> - **Branding:** original name, cast and chibi art; credited as "Inspired by Super Bomberman". Characters, items, bombs, FX and tiles are drawn procedurally (`src/renderer/procedural.ts` and `mockSheets.ts`) until a PNG lands in `assets/` (see the README in each folder). The cover poster is `public/kabum/poster.jpg`. The game is registered in `src/games.ts` and shown on the hub (since v1.2.0).
> - **Layout:** the spec's `soundEngine.ts`, `spriteLoader.ts`, `proceduralFallback.ts` and `Hud.tsx` became `audio/sound.ts`, `renderer/spriteBank.ts` (loading through `@shared/preload`, with `GamePreloader` and a static placeholder in `index.html`), `renderer/procedural.ts` + `mockSheets.ts` and `ui/GameHud.tsx`. `ui/gameController.ts` turns keyboard, gamepad and touch into engine input; `i18n/` holds the strings. Saves use the zustand key `kabum:v1`.
> - **4:3 cabinet:** the `480 × 416` board sits centered in a `576 × 432` stage (`STAGE_WIDTH`/`STAGE_HEIGHT`); the side columns are canvas status panels (portrait, trophies or coins, P1 powers and curse) and the timer. React only adds a thin top bar (mode, arena, round, mute, pause).
> - **Language:** English and Brazilian Portuguese via `@shared/i18n` for every menu, banner and How to play; character, arena, power-up and curse names are in `src/i18n/content.ts`. The Sprite inspector's sheet labels stay in English (debug only).
> - **Input:** keyboard, touch (D-pad plus BOMB, ACT and SP; a DET button appears when holding both Remote Control and Line Bomb) and an Xbox-layout gamepad via `shared/gamepad.ts` (A bombs, X acts, Y specials, RB or RT detonates, Start pauses); menus use `useGamepadMenu`. Escape also pauses. How to play shows only the controller picked on the hub.
> - **Sprite inspector:** reachable from the title screen only in debug mode (`isDebugMode()`); it also downloads each labeled template.
> - **Music:** original loops via `shared/music/`: a menu theme, one song per arena and a boss song (`yarn midi:kabum <dir>` exports them as MIDI). HURRY UP!, Fever Time and the Coin Rush tiebreaker play the arena song 1.2× faster (`HURRY_RATE`) instead of separate Sudden Death and Fever songs. A match's song starts from the top on Round 1's GO! (silent under the stage card and READY countdown) and stops at the match end, where a short win fanfare or lose jingle plays instead (a draw counts as a loss).
> - **Dog cameos:** a random dog (never the same twice in a row) pops up from the bottom edge beside the arena and barks when P1 blows up a rival or grabs a Coin Bag or a coin worth 10+, at most once every 4 seconds.
> - **Solo lifesaver (replaces Fast-Forward / Skip Round):** when P1 is knocked out of a Battle round (free play or Campaign) while 2+ CPUs are still alive, the round ends at once. The survivors' order is drawn with the match's seeded PRNG (`guessRound`): one random survivor wins the round, the rest rank randomly above P1, and bombers already out keep their real KO order. With 1 CPU left it simply wins. Coin Rush keeps its respawns, and losing the boss stage just ends it. The round banner shows the drawn order with a note.
> - **Campaign (not in the original spec):** first launch asks "Who are you?" by name (TD Fight's pattern) and the title offers only **Campaign** until Battle (clear stage 2) and Coin Rush (clear stage 3) open. `src/engine/campaign.ts` holds 16 stages (each arena plus a **Boxes Only** layout of each arena: no pillars, every other tile a breakable box, the gimmick still on), shown on the campaign map as cards where a locked stage shows only its number and a **?** (no arena, mode, rivals or boss until it opens), introducing power-ups a few at a time with NEW! intro cards and recruiting one friend per stage in stages 1–8 (Bia, from Bia Pop!, is the ninth bomber and the fastest). In the Campaign only the player is normalized (`MatchConfig.normalizedIds`: baseline stats, no perk). Free play offers only recruited characters, arenas started in the Campaign, Boxes Only once that arena's boxes stage is cleared, and power-ups and curses introduced in cleared stages (`powerUpPool` / `cursePool`). Beating the boss unlocks everything, including Hard CPUs and Equal stats. A debug-only "Unlock everything" switch on the title mirrors TD Fight. Progress lives in the same `kabum:v1` save (merge-validated, so older saves load).
> - **Boss Kafladidristemarmaris:** the eight friends fused (procedural art: Kavis's afro, AStephanie's purple streak, Didigo's glasses, Mariana's frown and a patchwork suit), drawn 1.5 tiles tall in a sealed Warp Temple (no portals, 40% boxes). He plays like a Hard CPU with 3 HP (hearts on his status card; each hit costs one and gives 2 s of invulnerability) and **warps**: every 4.5–7 s, or right after a hit, he shimmers for 0.8 s, then reappears on a random open tile you can reach, out of any blast line and at least 3 tiles from you, sometimes dropping a cross of bombs around himself. He has his own music track. The boss match opens like TD Fight's fusion: for 3.8 s (`FUSION_INTRO_SEC`, before Round 1's READY) the eight friends' portraits converge on the board and fuse into his, under "Eight friends. One boss." and his name, with a fusion sound; his song starts on GO!.
> - **Demo:** the title's **Demo** button plays a one-trophy match (an unlocked mode, or Battle before any is open; a random unlocked arena and characters) with a Normal CPU in P1's slot (`GameController`'s `demo` option feeds `cpuInput(state, 'p1', 'normal')`). Nothing is recorded; overlays, pause and touch controls stay hidden, and any key, tap or pad button (or 3 s after the match) returns to the title.
> - **Gentler CPUs:** every tier of `AI_TUNING` is about 15% weaker than first tuned: slower thinking, less aggression, tricks and hunting, more wandering, and a reaction delay on rivals' fresh bombs at every tier (Easy 1.15 s, Normal 0.15 s, Hard 0.18 s), so a player can trap them more often.

# Kabum! (Solo Bomberman Edition) — Complete Build & Copilot Specification

> **How to use this file:** Drop this file into your repository (e.g., `games/kabum/kabum_spec.md`). Review the **Product Defaults** table in Section 2, adjust any checkbox you want to change, and then feed the **Phased Copilot Prompts** in Section 9 to GitHub Copilot one phase at a time.

---

## 1. Project Overview

**Kabum!** is a **solo-only** retro grid-arena action game inspired by _Super Bomberman_ (SNES), built for the `td-fliperama` hub (`games/kabum/`). You play solo against **1 to 3 CPU opponents**—no local or online multiplayer—so every ounce of focus goes into crisp arcade feel, smart CPU AI, asymmetric character perks, and every classic power-up.

### Core Goals

- **Solo vs. 1–3 CPUs:** Two full modes—**Battle** (last one standing) and **Coin Rush** (timed coin collection)—and, if you get KO'd early in Battle, an instant end to the round with the rest of the order drawn at random. A 16-stage **Campaign** unlocks them.
- **8 Asymmetric Friends:** All 8 characters from _TD Fight_, each with unique movement speed, bomb fuse timing, caps, and a signature perk (plus an optional **Equal Stats** toggle).
- **100% Replaceable Sprite Pipeline:** Every character, power-up, bomb, flame, effect, and arena tile uses a locked grid template with `#FF00FF` chroma-keying and automatic procedural fallbacks. Replace any PNG later with **zero code changes**.
- **All Classic Powers:** All 16 power-ups (including Bomb Kick, Power Glove, Boxing Glove, Line Bomb, Remote Control, Pierce Bomb, Bomb/Wall Pass, Heart, Vest, and 8 transferable Skull curses).
- **Pure, Headless Engine:** Fixed $60\text{ Hz}$ TypeScript simulation with zero React or DOM imports, paired with an HTML5 Canvas 2D renderer and shared `td-fliperama` modules.

### Intellectual Property Note

Grid-bombing mechanics are not copyrightable, but the name _Bomberman_, its logos, music, and artwork are copyrighted by Konami. Keep the title (**Kabum!**), branding, and art original.

---

## 2. Product Defaults (Configure Before Coding)

Sensible defaults are pre-selected below. **Copilot should follow the checked `[x]` options** unless you change them first.

| Decision              | Default Choice                                                                             | Alternatives                                  |
| :-------------------- | :----------------------------------------------------------------------------------------- | :-------------------------------------------- |
| **Repo / Hub**        | `[x]` **`td-fliperama`** (`games/kabum/`)                                                  | `[ ]` Standalone app                          |
| **Language**          | `[x]` **English only** (plain strings; compatible with `shared/i18n.ts` later)             | `[ ]` Wire `shared/i18n.ts` EN/PT immediately |
| **Multiplayer**       | `[x]` **None — solo vs. 1–3 CPUs only**                                                    | _(Out of scope for v1)_                       |
| **Shared Dog Cameos** | `[x]` **Enabled** (optional corner pop-ins via `shared/dogs.tsx` on KOs / big coin grabs)  | `[ ]` Disabled                                |
| **Tech stack**        | `[x]` **TypeScript + Vite + React + HTML5 Canvas 2D** (Vitest for engine tests)            | _(Matches repo)_                              |
| **Audio**             | `[x]` **Synthesized Web Audio SFX + `shared/music/` soundtrack**                           | `[ ]` External audio files                    |
| **Persistence**       | `[x]` **LocalStorage** (wins, high coin scores, preferred character/settings, stats, mute) | `[ ]` None                                    |

---

## 3. Architecture & Repo Integration

Keep the entire simulation in a **pure, headless TypeScript engine** with zero React or DOM imports. Render HUD bars and menus in React so the layout adapts cleanly to desktop, tablet landscape, and phone screens (portrait phones show a letterboxed view or rotate hint).

### Logical Canvas & Grid

- **Logical canvas:** `480` by `416 px` (`15` columns by `13` rows at `32` by `32 px` per tile).
- **Playable interior:** `13` by `11` tiles inside the 1-tile indestructible outer border wall (`x ∈ [1, 13]`, `y ∈ [1, 11]`).
- **Scaling:** Downsample `128x128` sprite cells cleanly onto `32x32` logical tiles with `2x` DPR canvas backing so AI-generated art stays crisp on Retina and tablet displays.
- **Fixed timestep:** Strict `FIXED_DT = 1 / 60` (`16.6667 ms`) with an accumulator inside `requestAnimationFrame`. Clamp raw frame delta to `Math.min(rawDt, 0.05)` so switching tabs never causes tunneling or instant detonations.

### Shared `td-fliperama` Modules to Reuse

- `shared/gamepad.ts` & `shared/useGamepadMenu.ts` (SNES/gamepad support)
- `shared/music/` (`score.ts`, `synth.ts`, `midi.ts` for upbeat 16-bit loops)
- `shared/ui/` (`kit.tsx`, `controls.tsx`, `CalloutBurst.tsx`, `theme.css`)
- `shared/HubLink.tsx` (back-to-hub navigation)
- `shared/dogs.tsx` (corner pop-in cameos on KOs or big coin grabs)

### Suggested Folder Structure

```text
games/kabum/
├── assets/
│   ├── characters/
│   │   ├── _template/character_4x4.png
│   │   └── <id>/sheet.png              # kavis, flaviane, marcelo, mariana, didigo, drica, astephanie, maris
│   ├── items/
│   │   ├── _template/powerups_4x4.png
│   │   └── powerups.png                # All 16 power-ups & items
│   ├── entities/
│   │   ├── _template/bombs_4x4.png
│   │   ├── bombs.png                   # Bomb variants, block crumble, shield, skull
│   │   ├── _template/flames_fx_4x4.png
│   │   └── flames_fx.png               # Flame frames, spinning coins, puffs
│   └── tiles/
│       ├── _template/theme_4x2.png
│       └── <theme>.png                 # courtyard, factory, frost, temple
├── scripts/
│   ├── generate-templates.ts           # Writes all labeled magenta templates
│   └── export-midi.ts
├── src/
│   ├── audio/
│   │   ├── soundEngine.ts              # Synthesized SFX with throttling & mute toggle
│   │   ├── soundtrack.ts               # Stage, Sudden Death, Fever, and menu loops
│   │   └── music.ts                    # shared/music wrapper
│   ├── engine/
│   │   ├── constants.ts                # Single source of truth for speeds, fuses, drop rates
│   │   ├── types.ts                    # Strict TS type aliases & discriminated unions
│   │   ├── prng.ts                     # Seeded mulberry32
│   │   ├── characters.ts               # 8 asymmetric character definitions
│   │   ├── arenas.ts                   # 4 arena themes & tile generators
│   │   ├── powerups.ts                 # 16 power-ups + 8 Skull curse rules
│   │   ├── ai.ts                       # Danger-grid + BFS CPU controller (Easy/Normal/Hard)
│   │   └── simulation.ts               # Pure stepSimulation() + createMatch()
│   ├── renderer/
│   │   ├── chroma.ts                   # #FF00FF chroma-key helper
│   │   ├── spriteBank.ts               # Manifest of all sheets, cell sizes, fallbacks
│   │   ├── spriteLoader.ts             # Async loader with per-cell fallback flags
│   │   ├── proceduralFallback.ts       # Clean vector/retro mocks for every single sprite
│   │   └── canvasRenderer.ts           # Layered 2D draw + 2x DPR scaling
│   ├── state/
│   │   └── useSaveStore.ts             # Wins, high coin scores, prefs, stats
│   ├── ui/
│   │   ├── GameCanvas.tsx              # rAF loop, keyboard/gamepad/touch bridge
│   │   ├── CharacterSelect.tsx         # 8-character picker showing stat bars + perk
│   │   ├── MatchSetup.tsx              # Mode, CPU count (1-3), difficulty, arena, rounds/timer
│   │   ├── Hud.tsx                     # Trophies/coins, timer, every bomber's stats, active curse/buffs
│   │   ├── SpriteInspector.tsx         # Preview & verify every replaceable sprite sheet
│   │   ├── TouchControls.tsx           # D-pad + Bomb / Action / Special
│   │   └── Menus.tsx                   # Title, Pause, Round End, Match Summary
│   ├── App.tsx
│   └── main.tsx
├── index.html
└── kabum_spec.md
```

---

## 4. Replaceable Sprite Atlas Spec (100% Swappable)

Every asset uses uniform **`128x128 px` cells**. `scripts/generate-templates.ts` outputs labeled PNG templates with safe-margin boxes, bottom foot-anchor lines (`y = 114` for characters), and a solid `#FF00FF` chroma-key background (except opaque floor/wall tiles). If any PNG is missing, `proceduralFallback.ts` draws a crisp, readable placeholder automatically.

### A. Characters — `512x512` (`4x4`) × 8

Right-facing frames are **horizontally mirrored in code** for Left, keeping all 4 directions inside 16 cells.

|      Row       | Col 0                              | Col 1          | Col 2                        | Col 3                        |
| :------------: | :--------------------------------- | :------------- | :--------------------------- | :--------------------------- |
|  **0 (Down)**  | `idle_down` _(also portrait crop)_ | `walk_down_1`  | `walk_down_2`                | `action_down` _(drop/throw)_ |
|   **1 (Up)**   | `idle_up`                          | `walk_up_1`    | `walk_up_2`                  | `action_up`                  |
| **2 (Right)**  | `idle_right`                       | `walk_right_1` | `walk_right_2`               | `action_right`               |
| **3 (States)** | `carry_walk` _(holding bomb)_      | `stun_hurt`    | `ko_faint` _(dizzy/charred)_ | `victory`                    |

### B. Power-Ups — `512x512` (`4x4`)

|  Row  | Col 0            | Col 1         | Col 2             | Col 3          |
| :---: | :--------------- | :------------ | :---------------- | :------------- |
| **0** | `bomb_up`        | `fire_up`     | `full_fire`       | `speed_up`     |
| **1** | `slow_down`      | `bomb_kick`   | `power_glove`     | `boxing_glove` |
| **2** | `remote_control` | `pierce_bomb` | `line_bomb`       | `bomb_pass`    |
| **3** | `wall_pass`      | `heart_armor` | `invincible_vest` | `skull_curse`  |

### C. Bombs & Objects — `512x512` (`4x4`)

|  Row  | Col 0           | Col 1            | Col 2                      | Col 3            |
| :---: | :-------------- | :--------------- | :------------------------- | :--------------- |
| **0** | `bomb_std_1`    | `bomb_std_2`     | `bomb_std_3` _(red flash)_ | `bomb_pierce_1`  |
| **1** | `bomb_pierce_2` | `bomb_pierce_3`  | `bomb_remote_1`            | `bomb_remote_2`  |
| **2** | `bomb_remote_3` | `crumble_1`      | `crumble_2`                | `crumble_3`      |
| **3** | `shield_bubble` | `skull_floating` | `p1_arrow`                 | `drop_parachute` |

### D. Flames & FX — `512x512` (`4x4`)

Mid-beam and tip frames are drawn pointing **right** and rotated $0^\circ / 90^\circ / 180^\circ / 270^\circ$ in code.

|  Row  | Col 0            | Col 1            | Col 2            | Col 3         |
| :---: | :--------------- | :--------------- | :--------------- | :------------ |
| **0** | `flame_center_1` | `flame_center_2` | `flame_center_3` | `flame_mid_1` |
| **1** | `flame_mid_2`    | `flame_mid_3`    | `flame_tip_1`    | `flame_tip_2` |
| **2** | `flame_tip_3`    | `coin_bronze`    | `coin_silver`    | `coin_gold`   |
| **3** | `coin_bag`       | `puff_1`         | `puff_2`         | `spark_burst` |

### E. Arena Tiles — `512x256` (`4x2`) per Theme

- **Row 0:** `floor_a`, `floor_b` _(checkerboard)_, `hard_wall` _(pillar)_, `soft_block` _(destructible)_
- **Row 1:** `border_wall`, `sudden_death_block`, `special_tile_1` _(conveyor/ice/warp A)_, `special_tile_2` _(warp B / decorative floor)_

### Chroma-Key Rule (`chroma.ts`)

When loading any non-tile PNG sheet, if the corner pixel `(0, 0)` is opaque magenta (near `#FF00FF`, Euclidean RGB distance `< 35`), automatically convert matching pixels to alpha `0` on an offscreen canvas.

---

## 5. The 8 Playable Characters (Asymmetric & Balanced)

All 8 friends reuse their elemental color identities from _TD Fight_, tinted subtly onto their flames and bomb ribbons. Baseline stats are `speed = 3.6 tiles/s`, `fuse = 2.00 s`, `bombs = 1 (max 8)`, `range = 2 (max 8)`. Include an **Equal Stats (Classic)** toggle on `MatchSetup` for pure skin-only play.

| Character      | Theme / Tint               | Speed (`t/s`) | Fuse (`s`) | Start Bombs (Max) | Start Range (Max) | Signature Perk                                                             | Trade-Off                        |
| :------------- | :------------------------- | :-----------: | :--------: | :---------------: | :---------------: | :------------------------------------------------------------------------- | :------------------------------- |
| **Kavis**      | Electro-Groove (`#06B6D4`) |     `3.7`     |   `1.75`   |     `1` (`8`)     |     `2` (`8`)     | **Quick Spark:** Faster fuse catches rivals off guard                      | Tighter escape timing            |
| **Flaviane**   | Zephyr Wind (`#38BDF8`)    |     `4.2`     |   `2.10`   |     `1` (`8`)     |     `1` (`7`)     | **Gale Step:** Fastest base speed; max cap `5.8` (vs `5.4`)                | Starts at `1` blast range        |
| **Marcelo**    | Seismic Earth (`#D97706`)  |     `3.2`     |   `2.45`   |     `1` (`7`)     |     `2` (`8`)     | **Heavy Kick:** Starts with **Bomb Kick** unlocked                         | Slowest mover & longest fuse     |
| **Mariana**    | Fury Fire (`#EF4444`)      |     `3.5`     |   `1.65`   |     `1` (`6`)     |     `3` (`8`)     | **Pyro Burst:** Starts at `3` range + shortest fuse                        | Lower `6` bomb cap; hair-trigger |
| **Didigo**     | Optic Tech (`#2563EB`)     |     `3.5`     |   `2.20`   |     `2` (`8`)     |     `1` (`8`)     | **Dual Charge:** Starts with `2` bombs for early traps                     | Starts at `1` blast range        |
| **Drica**      | Radiant Star (`#EAB308`)   |     `3.7`     |   `2.00`   |     `1` (`8`)     |     `2` (`7`)     | **Lucky Charm:** `+12%` drop rate on broken blocks; `1.2`-tile coin magnet | Standard starting combat stats   |
| **AStephanie** | Amethyst Void (`#A855F7`)  |     `3.4`     |   `2.35`   |     `1` (`7`)     |     `2` (`6`)     | **Phase Step:** Starts with **Bomb Pass** unlocked                         | Slower fuse & `6` max range      |
| **Maris**      | Crystal Frost (`#22D3EE`)  |     `4.0`     |   `2.00`   |     `1` (`6`)     |     `2` (`8`)     | **Crisp Chill:** Flames clear `30%` faster; `35%` shorter Skull curses     | Lower `6` bomb cap               |

---

## 6. All 16 Power-Ups & Skull Curses

- **Bomb-kind exclusivity:** **Remote Control** and **Pierce Bomb** replace each other so bomb sprites and rules stay unambiguous.
- **Destroying pickups:** Blowing up an uncollected power-up destroys it—**except Skull**, which bounces to a random open tile.
- **KO scatter:** When a bomber is KO'd, up to **3** of their collected upgrades scatter onto open tiles.

### Power-Up Catalog

- **Core Stats:**
  - **Bomb Up:** `+1` active bomb capacity (up to character's `maxBombs`).
  - **Fire Up:** `+1` blast range (up to character's `maxRange`).
  - **Full Fire:** Instant max blast range _(rare)_.
  - **Speed Up:** `+0.35 t/s` movement speed (up to character's `maxSpeed`).
  - **Slow Down (Clog):** `-0.35 t/s` (floor `2.4 t/s`) — red-tinted hazard pickup.
- **Bomb Manipulation:**
  - **Bomb Kick:** Walk into a bomb to slide it across the lane until hitting an obstacle; press `Action` to halt your sliding bomb mid-lane.
  - **Power Glove (Throw):** Press `Action` while standing _on_ a bomb to lift it overhead; press again to toss it `3` tiles forward (bounces off walls/players, briefly stunning a struck player for `0.9 s`).
  - **Boxing Glove (Punch):** Press `Action` while _facing an adjacent_ bomb to punch it `3` tiles forward, vaulting over walls/blocks. _(Because Power Glove = under feet and Boxing Glove = adjacent tile, they share one button cleanly.)_
  - **Line Bomb:** Press `Special` while standing on a bomb to drop all remaining available bombs in a straight line ahead of you.
- **Special Bombs:**
  - **Remote Control:** Your bombs stay live (no auto-fuse) until you press `Special` (or `R` when also holding Line Bomb), detonating **oldest first** (FIFO).
  - **Pierce Bomb:** Flames punch straight **through** destructible soft blocks instead of stopping at the first one.
- **Traversal & Defense:**
  - **Bomb Pass:** Walk freely over placed bombs.
  - **Wall Pass:** Walk freely through destructible soft blocks _(rare)_.
  - **Heart (Armor):** Absorbs **1** lethal blast hit with `1.5 s` invulnerability _(does not stack)_.
  - **Invincibility Vest:** `6 s` of glowing immunity to explosions and Skulls _(rare)_.
- **Skull (Curse — `8 s`, transferable by touching another bomber):** Picks one random effect:
  1. `no_bomb` — Bombs disabled.
  2. `auto_bomb` — Places bombs nonstop whenever moving.
  3. `hyper_speed` — Locked to `6.0 t/s`.
  4. `snail` — Locked to `1.8 t/s`.
  5. `mini_blast` — Range forced to `1`.
  6. `reverse` — D-pad inverted.
  7. `short_fuse` — All bombs explode in `0.85 s`.
  8. `swap` — Instant position swap with a random live bomber.

---

## 7. Two Solo Game Modes & 4 Arenas

### Mode 1: Battle (Last One Standing)

- **Match length:** First to `1`, `3` _(default)_, or `5` trophies. Round timer: `1:30`, `2:00` _(default)_, or `3:00`.
- **Sudden Death ("HURRY UP!"):** At `0:45` remaining, music tempo speeds up and indestructible pressure blocks drop in a **clockwise inward spiral**, crushing anything caught underneath.
- **Scoring:** Last survivor earns `1` trophy. Simultaneous KO of the final two = **Draw** (no trophy).
- **Solo-only UX lifesaver:** If the human player is KO'd while 2+ CPUs remain, the round ends immediately: one random survivor takes the trophy and the remaining survivors are ranked randomly above the player (seeded PRNG), so the player never sits watching bots fight.

### Mode 2: Coin Rush (Coin Collection)

- **Match length:** Single timed round (`1:30`, `2:00` _(default)_, or `3:00`). Highest coin total at `0:00` wins (`15 s` tiebreaker if tied).
- **Coin sources:**
  - Broken soft blocks drop **Bronze (`1`)**, **Silver (`5`)**, and **Gold (`10`)** coins alongside power-ups.
  - Periodic **parachute drops** land on open tiles after a `1.5 s` pulsing shadow telegraph.
  - **Fever Time (final `30 s`):** Faster music, double parachute drops, and **Coin Bags (`25`)**.
- **KO Respawn (no elimination):** Being blown up drops **`40%` of your carried coins** (bundled into `10`s/`5`s/`1`s so it never floods the screen) outward onto open tiles, drops `1` random power-up, and respawns you after `2.0 s` at the farthest safe corner with `2.5 s` of blinking invulnerability.
- **Blasts never destroy loose coins** (flames pass safely over them).

### 4 Starter Arenas (`15x13`)

Every map reserves **3-tile L-shaped safe zones** in all 4 corners (no soft blocks) and places CPUs symmetrically.

1. **Classic Courtyard:** Clean grass/stone layout with no gimmicks.
2. **Neon Factory:** Conveyor belt tiles that slide players, bombs, and coins in a fixed direction.
3. **Frost Plaza:** Ice patches with gentle low-friction slide for players and kicked bombs.
4. **Warp Temple:** Two paired warp pads (`A` and `B`) that teleport players and kicked bombs (with a `0.8 s` cooldown so nothing loops infinitely).

---

## 8. Controls, Edge Cases & TypeScript Types

### SNES-Friendly Controls

- **Move:** D-pad / Arrow keys / WASD.
- **Bomb:** `B` or `A` / `Space` / `Z` — place bomb (or throw if carrying).
- **Action:** `X` / `X-key` / `J` — lift/throw bomb under feet, punch adjacent bomb, or stop a kicked bomb.
- **Special:** `Y` / `C` / `K` — detonate oldest Remote Bomb, or lay Line Bomb _(if holding both, `R` / `L-Shift` detonates and `Y` lays Line)_.
- **System:** `Start` / `Enter` / `P` = Pause; `M` = Mute.
- _(Guard all global hotkeys when an `<input>` or `<textarea>` is focused, and prevent `Space` / `Arrow` keys from scrolling the page.)_

### Critical Engine Rules (Preventing Classic Bomberman Bugs)

1. **Corner-sliding assist:** When pressing orthogonally into a pillar corner while misaligned by up to `0.42 tiles` (`~13 px`), smoothly nudge the player perpendicular toward the open lane. Bomberman feels sticky and frustrating without this.
2. **Owner bomb pass-through:** Each bomb tracks `passingIds` (every bomber overlapping its tile when spawned). They move off it freely; the instant their hitbox exits the tile, remove their ID so the bomb turns solid behind them.
3. **Staggered chain reactions:** When a flame hits another bomb, detonate it after a `60 ms` delay (not `0 ms`) for punchy arcade feel, preserving the original bomb's owner ID for KO credit.
4. **Danger-grid + BFS CPU AI:** Never use naive random walks. Each CPU computes a `15x13` `dangerGrid` (active flames + ticking bomb crosses + chained blasts + upcoming Sudden Death tiles) with `timeToDetonate`.
   - _Survive first:_ If on a danger tile, BFS to the nearest safe tile reachable before detonation.
   - _Escape check before bombing:_ Only place a bomb if simulating that bomb still leaves at least one reachable safe tile.
   - _Difficulty tiers:_ **Easy** (`0.35 s` think interval, no chain lookahead, skips Kick/Throw), **Normal** (`0.18 s`, 1-hop chains, occasional Kick), **Hard** (`0.08 s`, full chain + Sudden Death lookahead, actively uses Kick/Remote/Line Bomb and hunts high-coin targets in Coin Rush).
5. **Throw/punch wrap & landing:** If a thrown/punched bomb lands on an occupied tile or wall, bounce it `1` tile further forward in the same direction (wrapping smoothly around the playable edges if it hits the outer border).

### Core TypeScript Types (`src/engine/types.ts`)

```ts
export type GameMode = 'battle' | 'coin_rush';
export type CpuDifficulty = 'easy' | 'normal' | 'hard';
export type Direction = 'up' | 'down' | 'left' | 'right';
export type BombKind = 'standard' | 'pierce' | 'remote';
export type ArenaTheme = 'courtyard' | 'factory' | 'frost' | 'temple';

export type CharacterId =
  'kavis' | 'flaviane' | 'marcelo' | 'mariana' | 'didigo' | 'drica' | 'astephanie' | 'maris';

export type PowerUpType =
  | 'bomb_up'
  | 'fire_up'
  | 'full_fire'
  | 'speed_up'
  | 'slow_down'
  | 'bomb_kick'
  | 'power_glove'
  | 'boxing_glove'
  | 'remote_control'
  | 'pierce_bomb'
  | 'line_bomb'
  | 'bomb_pass'
  | 'wall_pass'
  | 'heart_armor'
  | 'invincible_vest'
  | 'skull_curse';

export type CurseType =
  'no_bomb' | 'auto_bomb' | 'hyper_speed' | 'snail' | 'mini_blast' | 'reverse' | 'short_fuse' | 'swap';

export type CharacterSpec = {
  id: CharacterId;
  name: string;
  color: string;
  perkName: string;
  perkSummary: string;
  baseSpeed: number; // tiles/sec
  maxSpeed: number;
  fuseSec: number;
  flameLingerMult: number;
  curseDurationMult: number;
  dropRateBonus: number;
  coinMagnetRadius: number;
  startBombs: number;
  maxBombs: number;
  startRange: number;
  maxRange: number;
  startingPowers: readonly PowerUpType[];
};

export type Bomber = {
  id: string; // 'p1' | 'cpu1' | 'cpu2' | 'cpu3'
  isHuman: boolean;
  characterId: CharacterId;
  x: number; // Tile-space center (e.g. 1.5, 1.5)
  y: number;
  facing: Direction;
  alive: boolean;
  respawnTimer: number; // Coin Rush only
  invulnTimer: number;
  stunTimer: number;
  warpCooldown: number;
  carryingBombId: number | null;
  speed: number;
  maxBombs: number;
  activeBombs: number;
  range: number;
  bombKind: BombKind;
  powers: Record<PowerUpType, boolean>;
  curse: { type: CurseType; timer: number } | null;
  trophies: number;
  coins: number;
};
```

---

## 9. Phased Copilot Build Plan & Prompts

Feed Copilot **one phase at a time**, verify tests pass, and keep the diff small.

| Phase                             | Scope                                                                                                                                                    | Done Criteria                                                                                                                         |
| :-------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------ |
| **1. Core Engine**                | `constants.ts`, `types.ts`, `prng.ts`, `characters.ts`, `arenas.ts` (Courtyard), `simulation.ts`.                                                        | Zero DOM imports. Unit tests verify corner assist, pass-through exit, chain timing, and safe spawn corners.                           |
| **2. Sprite Pipeline & Renderer** | `spriteBank.ts`, `chroma.ts`, `spriteLoader.ts`, `proceduralFallback.ts`, `canvasRenderer.ts`, `scripts/generate-templates.ts`, `SpriteInspector.tsx`.   | Game runs smoothly with procedural mocks; dropping any labeled PNG template in `assets/` swaps visuals cleanly with magenta removed.  |
| **3. Power-Ups & 8 Characters**   | `powerups.ts` (all 16 items + 8 Skull curses, transfer on bump, Kick/Throw/Punch/Line/Remote/Pierce), all 8 asymmetric stats/perks + Equal Stats toggle. | Unit tests cover every power-up, bomb-kind exclusivity, Skull bounce on blast, and character stat caps.                               |
| **4. CPU AI**                     | `ai.ts` (danger grid, BFS escape, pre-bomb safety check, 3 difficulties, Battle vs. Coin Rush scoring).                                                  | Automated 100-round headless soak test: CPUs do not suicide on frame 1 or deadlock; Hard beats Easy reliably.                         |
| **5. Modes, Arenas & UI**         | Battle Mode, Coin Rush, 3 extra arenas (Factory, Frost, Temple), `CharacterSelect`, `MatchSetup`, `Hud`, `Menus`, `TouchControls`, `useSaveStore`.       | Both modes playable end-to-end vs. 1–3 CPUs with keyboard, gamepad, and touch; hub registered in `src/games.ts` and `vite.config.ts`. |
| **6. Audio & Polish**             | `soundEngine.ts` + `soundtrack.ts` (via `shared/music/`), screen shake, hit particles, `shared/dogs.tsx` corner callouts, lint/typecheck/build.          | Green tests, lint, typecheck, and production build; smooth audio without clipping during big chain explosions.                        |

### Ready-to-Paste Copilot Prompts

#### Phase 1 — Core Engine

> Read `games/kabum/kabum_spec.md` (Sections 3 and 8). Create the headless solo Bomberman engine under `games/kabum/src/engine/` (`constants.ts`, `types.ts`, `prng.ts`, `characters.ts`, `arenas.ts`, `simulation.ts`) using strict TypeScript with zero React or DOM imports, plain English only. Use a `15x13` tile grid (`13x11` playable interior, `32x32` logical tiles) running at `FIXED_DT = 1 / 60`. Implement:
>
> 1. `courtyard` arena with guaranteed 3-tile L-shaped safe zones in all 4 corners.
> 2. Grid movement with **corner-sliding assist** (up to `0.42` tiles perpendicular nudge around pillar corners).
> 3. Bomb placement with **owner pass-through** (`passingIds` cleared once a bomber exits the tile), cross-shaped flames stopped by hard walls and first soft block, and **staggered `60ms` chain reactions** preserving original owner ID for KO credit.
> 4. Write Vitest unit tests covering corner assist, pass-through exit, chain reaction delay, and safe spawn corners.

#### Phase 2 — Sprite Pipeline & Renderer

> Read `games/kabum/kabum_spec.md` (Section 4). Build `src/renderer/` (`chroma.ts`, `spriteBank.ts`, `spriteLoader.ts`, `proceduralFallback.ts`, `canvasRenderer.ts`), `scripts/generate-templates.ts`, `src/ui/SpriteInspector.tsx`, and `src/ui/GameCanvas.tsx`.
>
> - Every sheet uses `128x128` cells (`4x4` `512x512` for characters, power-ups, bombs, and flames/FX; `4x2` `512x256` for arena tiles). Mirror right-facing character frames for left; rotate right-pointing flame mid/tip frames for all 4 directions.
> - `chroma.ts` automatically removes opaque `#FF00FF` magenta backgrounds (distance `< 35`) on non-tile sheets.
> - `proceduralFallback.ts` draws crisp, color-coded vector mocks for every cell when a PNG is missing.
> - `scripts/generate-templates.ts` exports all labeled template PNGs into `assets/**/_template/` with safe margins and `y = 114` foot lines for characters.
> - `SpriteInspector.tsx` lets the user load a local PNG or inspect mocks, toggle chroma-keying, scrub frames, and preview animation loops.
> - `GameCanvas.tsx` runs the fixed `1/60s` accumulator loop (clamp raw `dt` to `0.05s`) with keyboard and `shared/gamepad.ts` controls.

#### Phase 3 — Power-Ups & 8 Asymmetric Characters

> Read `games/kabum/kabum_spec.md` (Sections 5 and 6). Implement `src/engine/powerups.ts` and finish all 8 characters in `characters.ts` (Kavis, Flaviane, Marcelo, Mariana, Didigo, Drica, AStephanie, Maris) with their exact stats, caps, and perks, plus an `equalStats` toggle. Implement all 16 power-ups (`bomb_up`, `fire_up`, `full_fire`, `speed_up`, `slow_down`, `bomb_kick`, `power_glove`, `boxing_glove`, `remote_control`, `pierce_bomb`, `line_bomb`, `bomb_pass`, `wall_pass`, `heart_armor`, `invincible_vest`, `skull_curse`). Enforce:
>
> - `remote_control` and `pierce_bomb` replace each other.
> - Blasts destroy uncollected pickups **except** `skull_curse`, which bounces to a random open tile.
> - KO'd bombers scatter up to `3` collected upgrades onto open tiles.
> - All 8 Skull curses (`8s` duration, transferable by bump).
> - Thrown/punched bombs bounce 1 tile forward on blocked landings (wrapping around playable edges) and stun hit players for `0.9s`. Write Vitest unit tests covering power-ups, exclusivity, Skull bounce/transfer, and character perks.

#### Phase 4 — Danger-Grid CPU AI

> Read `games/kabum/kabum_spec.md` (Section 8, Critical Engine Rule #4). Implement `src/engine/ai.ts` supporting `easy`, `normal`, and `hard` difficulties across both Battle and Coin Rush modes.
>
> - Compute a `15x13` `dangerGrid` storing `timeToDetonate` for active flames, ticking bombs, chained blasts, and upcoming Sudden Death tiles.
> - Survive first via BFS to the nearest safe tile reachable before detonation.
> - Before placing a bomb, simulate it and verify at least one safe escape tile remains reachable.
> - Tune `easy` (`0.35s` think, no chain lookahead), `normal` (`0.18s`, 1-hop chains, occasional Kick), and `hard` (`0.08s`, full chains + Sudden Death, uses Kick/Remote/Line Bomb and chases high-value coins in Coin Rush).
> - Add an automated 100-round headless soak test verifying CPUs do not suicide on frame 1 or deadlock, and that Hard beats Easy reliably.

#### Phase 5 — Modes, Arenas & UI

> Read `games/kabum/kabum_spec.md` (Sections 3 and 7).
>
> 1. Complete **Battle Mode** (first to `1/3/5` trophies, `1:30/2:00/3:00` timer, Sudden Death clockwise spiral at `0:45`, Draw on simultaneous final KO, and an instant, randomly ranked round end when P1 is KO'd with 2+ CPUs left).
> 2. Complete **Coin Rush Mode** (timed round, `15s` tiebreaker, Bronze `1` / Silver `5` / Gold `10` coins, parachute drops with `1.5s` telegraph, Fever Time in final `30s` with Coin Bags `25`, `40%` coin burst on KO + `2.0s` respawn with `2.5s` invuln; flames never destroy coins).
> 3. Add the 3 remaining arenas in `arenas.ts`: `factory` (conveyors), `frost` (slippery ice), and `temple` (paired warp pads with `0.8s` cooldown).
> 4. Build `CharacterSelect.tsx`, `MatchSetup.tsx`, `Hud.tsx`, `Menus.tsx`, `TouchControls.tsx`, and `useSaveStore.ts` reusing `shared/ui/` and `shared/HubLink.tsx`. Register **Kabum!** in `src/games.ts`, `README.md`, and `vite.config.ts`.

#### Phase 6 — Audio, Dog Cameos & Polish

> Add `src/audio/soundEngine.ts` (synthesized Web Audio SFX for bomb drop, fuse, explosion with chain-safe throttling, kick, throw, pickup, coin, skull, KO, and victory; `M` mute toggle) and `src/audio/soundtrack.ts` using `shared/music/` (with faster tempo during Sudden Death and Fever Time). Add subtle screen shake on explosions, pop/spark particles, and optional `shared/dogs.tsx` corner pop-in cameos on KOs and big coin grabs. Do not commit yet; verify lint, typecheck, tests, and production build all pass.
