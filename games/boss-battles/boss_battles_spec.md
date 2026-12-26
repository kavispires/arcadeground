# Boss Battles (2D Platformer Edition) — Complete Build & Copilot Specification

> **Build deviations (repo overrides of this spec).** The game was built to the TD Fliperama conventions
> (`.github/copilot-instructions.md`), which override the spec where they disagree:
>
> - **Languages:** English **and** Brazilian Portuguese through `shared/i18n` (the spec says English only). Yakult and
>   Paçoquinha keep their names in both.
> - **Menus:** the house-style shared ui kit (`shared/ui/kit.tsx`), accent castle purple `#8b5cf6`.
> - **"Who are you?":** plain names only, in a 3-column grid, alphabetical; the first name is the pad default.
> - **Controls:** keyboard, Xbox pad and touch all work; the shared control glyphs follow the chosen controller
>   (`watchControlInput()` in `main.tsx`). Typing into inputs is never captured.
>   - Xbox, by position: A jump, B spin jump, X/Y run + fire, Menu pause, View swap hero.
>   - Keyboard: Space/Z jump, X/K spin, Shift/J run + fire, C/L fire, Enter/Esc/P pause, Tab swap hero, M mute.
>   - Touch: D-pad, JUMP, SPIN, RUN (toggle), FIRE and a pause button.
> - **Debug:** the SKIP cheat (and LB RB LB RB) wins the current fight (it is fed before the pause check,
>   so its P doesn't pause; regular bosses still play their knockout). Party Mode (unlock all) and the Sprite
>   Inspector are debug-only (`?debug`).
> - **Knockout:** a beaten regular boss plays a ~3 s knockout (`boss_down` phase, `engine/bossExit.ts`) before the
>   results: a stagger with flicker and pops, a boom, then an exit by style (blast off into a twinkle, poof into
>   smoke, or topple and sink through the floor) while the hero strikes the victory pose. The hero can't be hurt
>   during it. The final boss keeps its Axe collapse.
> - **Loading and pause:** `GamePreloader` with a matching `index.html` placeholder; pause freezes everything; large
>   motion (shake, flashes, rage jitter) has a reduced-motion fallback.
> - **Art:** sheets load with `import.meta.glob` from `assets/` (`heroes/<id>/`, `bosses/<id>/`, `items_fx/`, plus an optional 960×540 `overworld/map.png`/`.jpg` backdrop; node pads, markers, flags and hero are still drawn on top, while the dotted path and castle marker give way to the map's own painted ones) (128 px cells, 512×512 4×4 sheets), magenta is
>   chroma-keyed, and procedural canvas fallbacks keep the game fully playable with no art. Each asset folder has a
>   README; `yarn templates:boss-battles` writes the template PNGs.
> - **Audio:** Web Audio sound effects plus original soundtrack themes via `shared/music`;
>   `yarn midi:boss-battles <dir>` exports them as MIDI.
> - **Dogs:** the shared dog photos are the parachute `?` block crew and the victory cheerleaders.
> - **Lava:** the Phase 5 lava strip hurts (one tier, with i-frames) and bounces the hero out instead of killing
>   outright.
> - **Stomp leap:** a head stomp sends the boss leaping about 120 px away from the hero (over them when a wall is in
>   the way; flyers swoop at their own height) instead of the short recoil hop. It stays in `recoil` until it lands
>   (plus 0.15 s): immune to hits and harmless to touch, then it picks its next move. Shots and the Brigadeiro touch
>   keep the short hop.
> - **4:3 battles:** the battle view is `480 × 360` (`VIEW_HEIGHT`), not the spec's 16:9 `480 × 270`. The playfield
>   keeps every 480×270 coordinate (`WORLD_HEIGHT`) and sits at the bottom; the `HEADROOM` (90 px) above it is open
>   sky that high jumps, hops and flying bosses can reach, with the HUD over its top band. Procedural rooms extend
>   into it; arena images are 960×720. The overworld map stays 16:9.
> - **Brigadeiro (new power-up):** when you're already Powered, the `?` block gives a **Brigadeiro** instead of +500 (and
>   +500 while one is running). It makes the hero invincible for 10 s (rainbow flicker, orbiting sparkles, faster
>   music, a HUD countdown): boss hazards break on contact and tremors don't stun. The first touch on the boss always
>   counts as a head stomp (it breaks through recoil and i-frames) and uses the Brigadeiro up; during a phase-change roar
>   the hero passes through harmlessly and the touch lands once the fight resumes. Powered heroes no longer glow: they visibly hold their projectile item
>   (drawn over the hero sheet, no extra cells).
> - **Power-up splash:** picking up a Yakult, Paçoquinha or Brigadeiro pops a comic burst (TD Fight style, ~2.8 s,
>   `PowerUpSplash` in `ui/BattleHud.tsx`) with the item's icon, its name and a one-line tip of what it does. The
>   Paçoquinha tip shows the current controller's Fire button (`FIRE_BINDING` in `ui/Menus.tsx`) and the hero's
>   projectile name. Coins and +500 bonuses keep their floating score only.
> - **Everything is art:** every pickup, projectile and boss hazard comes from the items sheet, now 4×12 cells
>   (512×1536; see `assets/items_fx/README.md`). Drica throws a star (`proj_star`), Flaviane a **Steaming Mug**
>   (`proj_mug`, same flutter) instead of the Kiss-Heart (her boss still blows `proj_heart` kisses), and
>   Kafladidristemarmaris holds `proj_chaos`. Platforms and zones use a new 4×5 props sheet
>   (`assets/props/props.png`), and each arena can take a 960×720 (4:3) backdrop (`assets/arenas/<arena>.png`, the final
>   boss one per phase). A cell left empty (or rows missing from an older, shorter sheet) keeps the procedural
>   art; templates for all of them come from `yarn templates:boss-battles`. Hit effects are cells too: sparks,
>   stars, shards and impact rings (painted white, tinted in game), the knockout twinkle and the CRIT! / +500
>   pop-ups. Only the intro iris wipe and screen flash/shake stay in code.
> - **Pre-fight slides menu:** the last slide before a fight offers **Fight!**, **Swap Hero** (shows the current
>   hero), **Back to the map** and **Quit** (to the title). On any pre-fight slide the pause button (Start / P)
>   opens the standard pause menu (Resume · Swap Hero · Quit, where Quit goes back to the map like the
>   battle's own Quit) and View swaps directly. Swapping retells the slides with the new hero
>   and keeps the page; backing out still marks what was read as seen.
> - **Campaign and story:** the title's main button is **Campaign** (it opens the island map). Story slides
>   (`ui/Story.tsx`, logic in `ui/storyline.ts`, text in `i18n/text.ts` → `story`) tell how a wave of Chaos corrupted
>   the Tarders into bosses: a prologue before the save's first fight (once per save; `storySeen` in the store,
>   cleared on a new save), then a "corrupted" intro before **every** battle (rematches and retries included, which
>   briefly return to the map to show it) and a "back to normal" slide after **every** win (joining the team the
>   first time, freed "again" on rematches). The Chaos Castle gets its build-up before every attempt and the ending
>   after every win. Every slide can be skipped.
> - **Hub:** listed in `src/games.ts` as `hidden: true` until release.

> **How to use this file:** Drop this file into your repository (e.g., `games/boss-battles/boss_battles_spec.md`). Review the **Product Defaults** table in Section 2, adjust any checkbox you want to change, and then feed the **Phased Copilot Prompts** in Section 12 to GitHub Copilot one phase at a time.

---

## 1. Project Overview

**Boss Battles** is a solo 2D retro action-platformer built for the `td-fliperama` hub (`games/boss-battles/`). Instead of long scrolling stages, it goes straight to the best part of 2D _Super Mario_ (_Super Mario Bros. 3_ & _Super Mario World_): a **series of tight, themed boss-room fights** modeled after the Koopaling encounters and the classic Bowser finale.

### Core Goals

- **Choose Your Hero & Recruit:** On first launch, pick who you are from the **9 playable characters**. That character is your only unlocked hero. Defeating each of the other 8 bosses recruits them permanently so you can swap heroes before any fight.
- **Fake Overworld (Straight to Battle):** A _Super Mario World_–style single-screen winding island map with **9 nodes** (8 freshly randomized friend bosses + Node 9 **Chaos Castle**). Entering a node drops you straight into the boss arena with zero hallway filler and instant retries.
- **3 Phases x 3 Hits (9 Hits / 45 Sub-HP):** Every regular boss has 3 distinct, escalating-rage phases. Stomping their head deals `5` damage (`1` full hit); shooting them with your character's unique projectile deals `1` damage (`5` shots = `1` stomp).
- **5-Phase Final Boss:** **Kafladidristemarmaris** waits at Node 9 with **5 phases** (`15` hits / `75` sub-HP), mixing all 9 character themes before a classic glowing-axe finish.
- **Small -> Big -> Powered:** Classic Mario health tiers with Brazilian power-ups: **Yakult** (grows Small -> Big) and cylinder **Paçoquinha** (grants your hero's unique physics projectile).
- **100% Replaceable Sprite Pipeline:** Uniform `128x128` grid sheets with `#FF00FF` chroma-keying, automatic procedural Canvas fallbacks, and an in-app `SpriteInspector` so you can drop in AI-generated art later with **zero code changes**.

### Intellectual Property Note

2D platformer jump physics and boss-rush structures are not copyrightable, but _Super Mario_, Koopalings, Bowser, logos, and artwork are copyrighted by Nintendo. Keep the title (**Boss Battles**), art, and music original. _(If you ever publish publicly, slightly stylize the Yakult/Paçoquinha label text to avoid real-world brand trademarks.)_

---

## 2. Product Defaults (Configure Before Coding)

Sensible defaults are pre-selected below. **Copilot should follow the checked `[x]` options** unless you change them first.

| Decision                     | Default Choice                                                                                       | Alternatives                      |
| :--------------------------- | :--------------------------------------------------------------------------------------------------- | :-------------------------------- |
| **Repo / Hub**               | `[x]` **`td-fliperama`** (`games/boss-battles/`)                                                     | `[ ]` Standalone app              |
| **Language**                 | `[x]` **English UI** (Portuguese names kept for **Yakult**, **Paçoquinha**, and flavor callouts)     | `[ ]` Wire `shared/i18n.ts` EN/PT |
| **Multiplayer**              | `[x]` **Solo only**                                                                                  | _(Out of scope for v1)_           |
| **Boss Order Shuffle**       | `[x]` **Fresh randomizer per new save** (persisted to `localStorage`)                                | `[ ]` Deterministic per starter   |
| **Damage Downgrade**         | `[x]` **Powered -> Big -> Small** (_Super Mario World_ style, forgiving for 9-hit fights)            | `[ ]` Powered -> Small directly   |
| **Small -> Big Item**        | `[x]` **Yakult** (tiny white bottle with red foil cap)                                               | _(Locked)_                        |
| **Big -> Powered Item**      | `[x]` **Paçoquinha** (classic cylinder-shaped peanut candy with glowing gold aura)                   | _(Locked)_                        |
| **Controls**                 | `[x]` **4-button Xbox / SNES _Super Mario World_ style** (incl. Spin Jump)                           | _(Locked)_                        |
| **Final Boss HP**            | `[x]` **5 phases x 3 hits = 15 hits** (`75` sub-HP; tunable via `BOSS_FINAL_HITS_PER_PHASE`)         | `[ ]` 5 x 2 = 10 hits             |
| **Final Boss Checkpoint**    | `[x]` **Phase 4 retry checkpoint** (No-Hit Gold Star still requires unbroken 1–5)                    | `[ ]` No checkpoint               |
| **Shared Dogs (`dog-1..4`)** | `[x]` **Parachute `?` block refill crew** + victory screen cheerleaders                              | `[ ]` Disabled                    |
| **Tech stack**               | `[x]` **TypeScript + Vite + React + HTML5 Canvas 2D** (Vitest for engine tests)                      | _(Matches repo)_                  |
| **Persistence**              | `[x]` **LocalStorage** (starter, shuffled order, unlocked heroes, cleared nodes, no-hit stars, mute) | `[ ]` None                        |

---

## 3. Architecture & Repo Integration

Keep the entire simulation in a **pure, headless TypeScript engine** with zero React or DOM imports, running on a strict fixed timestep (`FIXED_DT = 1 / 60`, clamping raw frame delta to `Math.min(rawDt, 0.05)`). React owns only menus, overlays, and the HUD, receiving throttled `HudSnapshot` updates.

### Logical Canvas & Arena

- **Logical canvas:** `480` by `270 px` (`16:9` widescreen retro ratio, scaled responsively with crisp `image-rendering: pixelated` or `2x` DPR backing). Portrait phones display a letterboxed view with a "rotate your phone" hint.
- **Single-screen boss room:** Playable interior `x ∈ [16, 464]`, `y ∈ [36, 240]` (`FLOOR_Y = 240`, `16 px` solid side walls, `36 px` top HUD bar). The Chaos Castle raises its floor to `y = 222` (`arenaFloorY`) so fighters stand on the painted bridge walkway.
- **Shared `td-fliperama` modules to reuse:** `shared/gamepad.ts`, `shared/useGamepadMenu.ts`, `shared/music/` (`score.ts`, `synth.ts`, `midi.ts`), `shared/dogs.tsx` (`shared/assets/dogs/dog-1..4.png`), `shared/ui/` (`kit.tsx`, `controls.tsx`, `CalloutBurst.tsx`, `theme.css`), and `shared/HubLink.tsx`.

### Suggested Folder Structure

```text
games/boss-battles/
├── assets/
│   ├── heroes/
│   │   ├── _template/hero_4x4.png
│   │   └── <id>/sheet.png              # 9 playable + kafladidristemarmaris (1.0x Big, 0.68x Small)
│   ├── bosses/
│   │   ├── _template/boss_4x4.png
│   │   └── <id>/sheet.png              # 9 regular (1.45x) + kafladidristemarmaris (1.85x)
│   └── items_fx/
│       ├── _template/items_fx_4x4.png
│       └── items_fx.png                # Yakult, Pacoquinhha, ? block, projectiles, axe, FX
├── scripts/
│   ├── generate-templates.ts           # Writes labeled #FF00FF templates
│   └── export-midi.ts
├── src/
│   ├── audio/
│   │   ├── soundEngine.ts              # Jump, spin-jump, stomp, shot, crit, rage roar, Yakult chime
│   │   ├── soundtrack.ts               # Overworld, boss loop (tempo scales per phase), finale, victory
│   │   └── music.ts                    # shared/music wrapper
│   ├── engine/
│   │   ├── constants.ts                # Gravity, jump curves, damage, rank curve, i-frames
│   │   ├── types.ts                    # Strict TS types & discriminated unions
│   │   ├── prng.ts                     # Seeded mulberry32 (fresh seed per new save)
│   │   ├── characters.ts               # 9 playable + secret 10th specs, colors & descriptions
│   │   ├── projectiles.ts              # 9 unique physics projectiles + Chaos Shot
│   │   ├── scaling.ts                  # Rank Curve (Fight 1..8) speed/cooldown/window multipliers
│   │   ├── bosses/
│   │   │   ├── index.ts                # Boss factory & shared recoil/phase-shift helpers
│   │   │   ├── regularBosses.ts        # 9 regular boss AI & 3-phase attack patterns
│   │   │   └── finalBoss.ts            # Kafladidristemarmaris 5-phase AI + Axe ending
│   │   ├── overworld.ts                # 9-node island coordinates & fresh shuffler
│   │   └── simulation.ts               # Pure stepSimulation() + createBattle()
│   ├── renderer/
│   │   ├── chroma.ts                   # #FF00FF chroma-key helper
│   │   ├── spriteBank.ts               # Sheet manifests & fallback flags
│   │   ├── proceduralFallback.ts       # Expressive mocks matching exact character descriptions
│   │   ├── arenaRenderer.ts            # 10 themed arenas + dynamic phase sky/hazard tints
│   │   ├── overworldRenderer.ts        # Illustrated winding island map + dynamic node markers
│   │   ├── rageEffects.ts              # Procedural red tint, ear steam, jitter, anger vein, outline
│   │   └── canvasRenderer.ts           # Layered draw pipeline
│   ├── state/
│   │   └── useSaveStore.ts             # LocalStorage persistence
│   ├── ui/
│   │   ├── GameCanvas.tsx              # rAF loop, keyboard/gamepad/touch bridge
│   │   ├── ChooseHero.tsx              # First-launch "Who are you?" screen (1 of 9)
│   │   ├── OverworldView.tsx           # Interactive map + Swap Hero button + No-Hit stars
│   │   ├── BattleHud.tsx               # 3-pod or 5-pod boss HP bar, player tier icon, timer
│   │   ├── SpriteInspector.tsx         # Preview & verify replaceable 4x4 PNG sheets
│   │   ├── TouchControls.tsx           # D-pad + 4-button SMW diamond (Jump, Spin, Run, Fire)
│   │   └── Menus.tsx                   # Title, Pause, Recruit Modal, Defeat/Retry, Victory
│   ├── App.tsx
│   └── main.tsx
├── index.html
└── boss_battles_spec.md
```

---

## 4. Controls (4-Button Xbox / SNES _Super Mario World_ Style)

Mapped identically to _Super Mario World_ by physical button position so muscle memory carries straight over from SNES and Xbox controllers:

| Action                 | Xbox Controller    | SNES Controller   | Keyboard                 | Behavior                                                                                                                                      |
| :--------------------- | :----------------- | :---------------- | :----------------------- | :-------------------------------------------------------------------------------------------------------------------------------------------- |
| **Move / Duck / Look** | D-Pad / Left Stick | D-Pad             | `Arrow Keys` / `WASD`    | Left/Right move; `Down` ducks (shrinks Big/Powered hurtbox)                                                                                   |
| **Jump**               | **`A`** _(South)_  | **`B`** _(South)_ | `Space` / `Z`            | Variable height (release early for short hop); hold on stomp for high bounce                                                                  |
| **Spin Jump**          | **`B`** _(East)_   | **`A`** _(East)_  | `X` / `K`                | Slightly lower jump (`~85%`); safely **bounces off** spiky/hazard projectiles without taking damage (still deals `5` stomp damage to bosses!) |
| **Run / Fire**         | **`X`** _(West)_   | **`Y`** _(West)_  | `Shift` / `J`            | Hold to sprint; tap while **Powered** (Paçoquinha) to fire your unique projectile                                                             |
| **Fire / Run (Alt)**   | **`Y`** _(North)_  | **`X`** _(North)_ | `C` / `L`                | Identical to `X`/`Y` (classic SMW comfort) — also dedicated Fire if player prefers keeping `X` held for Run                                   |
| **Pause / Confirm**    | `Menu` (`Start`)   | `Start`           | `Enter` / `Escape` / `P` | Pause / resume / enter overworld node                                                                                                         |
| **Swap Hero / Mute**   | `View` (`Select`)  | `Select`          | `Tab` / `M`              | Swap hero on overworld / mute audio                                                                                                           |

_(Guard all global hotkeys when an `<input>` or `<textarea>` is focused, prevent `Space`/`Arrow` scrolling, and poll `shared/gamepad.ts` with a `0.3` stick deadzone.)_

### Platformer Feel (Mario Juice)

- **Coyote time:** `100 ms` (`6` frames) after walking off a platform edge where Jump/Spin Jump still fires.
- **Jump buffer:** `120 ms` (`7` frames) before landing where pressing Jump queues an immediate jump on touchdown.
- **Stomp detection:** Generous! If `player.vy >= -20` (falling or near apex) and `player.bottom <= boss.top + 14`, register a clean **head stomp** instead of contact damage. Immediately bounce the player upward (`high` if holding Jump/Spin Jump, `medium` otherwise) and grant **`0.25 s` upward bounce protection** so they can't be clipped on the way out.
- **Touch controls:** Provide an on-screen D-pad and the 4-button diamond (`Jump`, `Spin`, `Fire`, `Run` toggle/hold) using pointer events.

---

## 5. Fake Overworld & Progression

### First Launch ("Who Are You?")

- If no save exists in `localStorage`, boot straight into **`ChooseHero.tsx`** listing all **9 playable characters**.
- Picking a hero (e.g., `Didigo`) generates a **fresh random shuffle** of the **other 8 bosses** using `crypto.getRandomValues` (falling back to `Date.now()`), and saves:
  - `starterId = 'didigo'`
  - `unlockedIds = ['didigo']`
  - `activeHeroId = 'didigo'`
  - `bossOrder = [ ...8 shuffled IDs... ]`
- Include a **"New Save / Reset"** button (with confirmation — generates a brand-new random order!) and an **"Unlock All (Party Mode)"** toggle in Title screen settings.

### The 9-Node Winding Overworld

- One illustrated, single-screen _Super Mario World_–style island map with **9 nodes** connected by dotted paths:
  - **Nodes `1–8`:** The 8 freshly shuffled friend bosses.
  - **Node `9`:** **The Chaos Castle** (Kafladidristemarmaris), locked behind a barrier until Nodes `1–8` are cleared.
- **Dynamic theme stamping:** Keep one fixed scenic island path and dynamically paint each node's miniature marker and tiny patch tint from its assigned boss (e.g., mini soccer pitch, beach umbrella, purple box pile, Pilates ball, concert speaker).
- **Node-to-node flow:** Press `Left`/`Right` to hop along unlocked nodes; press `Jump` / `Enter` to trigger a crisp iris-wipe **straight into the boss battle** (no hallway!).
- **Clearing a node:** Pops a **"NEW HERO JOINED!"** recruit banner (if locked), drops a colored flag/crown onto the node (plus a **No-Hit Gold Star** if cleared without taking damage), highlights the next dotted segment, and automatically marches your chibi hero to the next node.
- **Swap Hero:** Press `Select` / click **Swap Hero** anytime on the overworld to switch to any unlocked friend (or walk back to replay cleared nodes for No-Hit stars).
- **Free Battle:** the title's **Free Battle** button lists every boss, including the starter's own fight (which never appears on the map) and the Chaos Castle, open from the start whatever the campaign progress. Pick a boss, then any playable hero. Fights use the middle of the rank curve (slot 5; the castle keeps its baseline) and skip the story slides. Nothing is saved (no recruits, clears, stars or checkpoints): a win shows time and score with **Fight again** / **Choose another fight**, and pause and defeat lead back to the boss list.
- **Demo:** the title's **Demo** button drops a random playable hero into a fight against a random boss already reached on the map, with an autopilot at the controls (`engine/autopilot.ts`: every few frames it rehearses short input plans on a copy of the battle and follows the one that hurts the boss most without getting hit). Nothing is saved (no clears, stars or checkpoints); the pause button, touch controls and end-of-fight cards stay hidden, and any key, tap or pad button (or 3 s after the fight ends) returns to the title.

---

## 6. Power-Ups, Health Math & Escalating Rage

### Player Health Tiers (Yakult & Paçoquinha)

Every hero uses **one** `512x512` (`4x4`) player sheet—no extra sheets needed for Small/Powered:

1. **Small (`0.68x` scale):** `1` hit from KO. Compact hurtbox (`~16x16`) slips under low shots.
2. **Big (`1.0x` scale):** `2` hits from KO. Taller hurtbox (`~16x28`). Granted by picking up a **Yakult** (tiny white bottle with red foil cap). Taking damage drops you to Small with `1.8 s` blinking i-frames.
3. **Powered (`1.0x` scale + glowing signature-color aura & sparkles):** Unlocks your hero's unique physics projectile (`max 2` active on screen). Granted by picking up a **Paçoquinha** (classic cylinder-shaped peanut candy with a glowing gold aura). Taking damage drops you to Big with `1.8 s` blinking i-frames.

- **Dog Parachute Refills:** At the start of every battle (if Small/Big) and on **every phase transition**, one of the 4 shared dogs (`shared/assets/dogs/dog-1..4.png`) parachutes a `?` block into the upper center of the room. Punch/jump into it (or shoot it) to pop out a **Yakult** if Small, a **Paçoquinha** if Big, or `+500` bonus points if already Powered. _(In the final boss, a `?` block drops between every phase: `1->2`, `2->3`, `3->4`, `4->5`.)_

### Boss Health Math (45 Sub-HP Regular / 75 Sub-HP Final)

- **1 head stomp = `5` damage** (`1` full hit).
- **1 player projectile = `1` damage** (`5` shots = `1` full hit).
- **Overflow clamping:** Always clamp damage at each phase boundary (`30` and `15` for regular bosses; `60`, `45`, `30`, `15` for the final boss) so a boss **never** skips a phase.
- **Pod HUD (never show raw `45` or `75`):**
  - **Regular Boss:** 3 physically separated pods: `[■ ■ ■]  [■ ■ ■]  [■ ■ ■]` colored **Green/Teal (P1) -> Orange (P2) -> Pulsing Red (P3)**.
  - **Final Boss:** 5 physically separated pods: `[■ ■ ■]  [■ ■ ■]  [■ ■ ■]  [■ ■ ■]  [■ ■ ■]` colored **Green -> Yellow -> Orange -> Red -> Pulsing Rainbow**.
  - Each square drains in **5 thin ticks** as projectiles chip it down so _"5 shots = 1 stomp"_ reads instantly.
- **Pacing:** Hits 1 and 2 inside a phase cause a **snappy `0.9 s` recoil/hop** (`0.85 s` for final boss). Save the **big `1.5 s` invincible phase-shift sequence** for phase boundaries!

### Clear Phase Transitions & Escalating Rage (`rageEffects.ts`)

When a pod empties, play a crisp **`1.5 s` invincible transition**:

1. **Impact beat:** `120 ms` hitstop freeze, screen flash, emptied pod shatters into particles, and a banner slams across the top (`PHASE 2 — HEATING UP!`, `PHASE 3 — FÚRIA TOTAL!`, etc.).
2. **Procedural anger overlays** (layered right onto the boss sprite—no extra art sheets needed):
   - **Phase 1:** Normal palette, calm idle bob (`1.00x` music tempo).
   - **Phase 2:** `12%` warm red tint, occasional white ear-steam puffs, faster idle bounce, floating anger vein on wind-ups (`1.12x` tempo).
   - **Phase 3:** `25%` pulsing crimson tint, nonstop steam puffs, jittering stance, permanent anger vein, fiery/crackling outline (`1.25x` tempo).
   - _(Final Boss scales across 5 steps: `0% / 10% / 18% / 26% / pulsing rainbow-crimson`, tempo `1.00x / 1.08x / 1.16x / 1.24x / 1.32x`.)_
   - _(Running gags: Mariana's furrowed brows get thicker every phase; Drica keeps her giant beaming grin while one eye twitches.)_
3. **Arena tint:** Background sky shifts darker/hotter per phase as the new hazard activates.

### Natural Difficulty Scaling (Rank Curve for Randomized Order)

Multiply each regular boss's baseline pattern by its **node slot (`1` through `8`)** so Fight 1 is always welcoming and Fight 8 is a real test—while keeping **player physics, boss jump-arc distances, and total HP (`45`) fixed** so no boss overshoots a platform:

| Fight Slot | Speed (Move & Shots) | Attack Cooldown | Stomp Opening Window | Telegraph Wind-Up | Extra Twist                       |
| :--------: | :------------------: | :-------------: | :------------------: | :---------------: | :-------------------------------- |
|   **1**    |       `0.84x`        |     `1.25x`     |       `1.25x`        |      `1.15x`      | Standard patterns                 |
|   **2**    |       `0.88x`        |     `1.18x`     |       `1.19x`        |      `1.11x`      | Standard patterns                 |
|   **3**    |       `0.92x`        |     `1.11x`     |       `1.13x`        |      `1.07x`      | Standard patterns                 |
|   **4**    |       `0.96x`        |     `1.04x`     |       `1.07x`        |      `1.03x`      | Standard patterns                 |
|   **5**    |       `1.00x`        |     `0.98x`     |       `1.01x`        |      `1.00x`      | Baseline                          |
|   **6**    |       `1.04x`        |     `0.92x`     |       `0.95x`        |      `0.96x`      | `+1` projectile on P3 bursts      |
|   **7**    |       `1.08x`        |     `0.86x`     |       `0.90x`        |      `0.93x`      | `+1` projectile on P2 & P3 bursts |
|   **8**    |       `1.12x`        |     `0.80x`     |       `0.85x`        |      `0.90x`      | `+1` projectile on P2 & P3 bursts |

---

## 7. The 9 Unique Player Projectiles (Physics Roster)

All 9 deal **`1` damage** (`5` hits = `1` stomp) with **max `2` active on screen** and a crisp `0.22 s` fire cooldown:

| Hero                      | Color                   | Projectile            | Physics Behavior                                                                                                                         |
| :------------------------ | :---------------------- | :-------------------- | :--------------------------------------------------------------------------------------------------------------------------------------- |
| **Didigo**                | Navy Blue (`#1E3A8A`)   | **Spark Plug Bolt**   | High-speed horizontal shot that **ricochets off walls** up to `2` times.                                                                 |
| **Bia**                   | Royal Blue (`#2563EB`)  | **Soccer Ball**       | Classic Mario Fireball feel — forward toss with **fast, high, lively bounces**.                                                          |
| **Marcelo**               | Teal (`#0D9488`)        | **Tumbling d20**      | **Steep parabolic arc** (Hammer Bro style) that lobs over obstacles. `5%` chance to roll a **20** for **`2` damage** (`"CRIT!"` pop-up). |
| **Kavis**                 | Green (`#10B981`)       | **Crescendo Note**    | Drifts forward along a **sine wave**, **expanding wider** as it travels.                                                                 |
| **Drica**                 | Orange (`#F97316`)      | **Bewitched Star**    | Slower glowing potion orb that **gently curves/homes** toward the boss.                                                                  |
| **Mariana**               | Black (`#1E293B`)       | **Splash Glob**       | Heavy water arc (dark-rimmed aqua) that **splits into 2 side droplets** on hitting the floor.                                            |
| **AStephanie**            | Purple (`#9333EA`)      | **Holo Card**         | Zips straight forward, stalls spinning, and **boomerangs back** (can hit going _out_ and _in_).                                          |
| **Maris**                 | Red (`#EF4444`)         | **Pilates Ring**      | **Floor-hugging skimmer** that zips flat across the ground (or kicks up a sharp bounce if thrown mid-jump).                              |
| **Flaviane**              | Yellow (`#EAB308`)      | **Steamy Kiss-Heart** | Blown from behind her mug — **floats diagonally upward** with a playful flutter and briefly lingers at the peak.                         |
| **Kafladidristemarmaris** | Rainbow _(secret 10th)_ | **Chaos Shot**        | Randomly picks one of the 9 friends' projectile physics on every single throw!                                                           |

---

## 8. The 9 Regular Boss Fights (3 Phases Each)

Each boss is rendered at **`1.45x` scale** with their updated theme and exact character details:

| Boss           | Theme & Color                      | Arena                                                                                 | Phase 1 (Hits 1–3)                                                                            | Phase 2 (Hits 4–6)                                                                                             | Phase 3 (Hits 7–9)                                                                                                                                                        | Visual Reference                                                                                                                                                                                                   |
| :------------- | :--------------------------------- | :------------------------------------------------------------------------------------ | :-------------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | :----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Didigo**     | Electricity / Cables _(Navy Blue)_ | **Power Plant** — navy steel, dangling cables, conduit floor                          | Fires horizontal **spark bolts** along the floor; leaps between low crates.                   | Slams coiled cables to **electrify 2 floor strips** (flashing yellow warning first).                           | Swings on a **ceiling cable** dropping rebounding sparks, then lands briefly to recharge.                                                                                 | Light/white skin, short slightly wavy dark hair, trimmed dark beard/mustache, round dark tortoiseshell glasses, royal-blue polo, dark electric cables with plug tips coiled around forearms.                       |
| **Bia**        | Soccer Balls _(Royal Blue)_        | **Stadium Pitch** — green turf, goalpost ledges, cheering stands                      | Dribbles & kicks slow bouncing **soccer balls**; hops between midfield spots.                 | Launches twin **high-arc corner kicks**; drops onto turf for a quick stomp opening.                            | Rapid **bicycle-kick volley** (3 balls in a wave) + giant golden soccer ball to jump over.                                                                                | **10-year-old girl**, shoulder-length black hair with bangs, shorts, **royal blue t-shirt with tiny stars on it**.                                                                                                 |
| **Marcelo**    | D&D / Fantasy _(Teal)_             | **D&D Dungeon** — castle stone, teal hex grid, floating spellbook ledges              | Rolls a giant **d20 boulder** across the floor; slams down (floor tremor—jump to avoid stun). | **DM Roll:** flashes a big d20 to pick an attack (arrow volley, slime hop, or mimic drop).                     | Summons **twin rolling d20s** + heavier triple-slam shockwaves.                                                                                                           | Light/white skin, medium tousled curls (neater than Kavis, subtle salt-and-pepper), neatly trimmed beard, warm grin, teal d20 tee, charcoal cargo pants, leather belt w/ dice pouch, leather wrist bracers.        |
| **Kavis**      | Voice & Singing _(Green)_          | **Concert Stage** — neon-green spotlights, stacked amps, musical-staff platforms      | Belts **expanding green soundwaves** through a mic; bounces between speaker stacks.           | **Bass Drop** stomps shake the stage, knocking down falling eighth-notes from the rafters.                     | **Encore Solo:** sweeping sine-wave chorus beams + rapid spotlight dashes across the amps.                                                                                | Warm light brown skin, **massive wild untamed shoulder-length curly/frizzy mane** (high broad forehead, **no glasses**), full dark beard & mustache, emerald graphic tee, dark forest track pants w/ lime stripes. |
| **Drica**      | Witch _(Orange)_                   | **Witch Conservatory** — autumn greenhouse, floating lantern platforms, cauldron      | Teleports between 2 perches (bright orange sparkle tell); tosses single **potion orbs**.      | Rides her **broomstick** in a low swoop across the room (stompable mid-swoop or on landing).                   | Rapid **3-perch teleport** + bubbling cauldron spews arcing star/pumpkin projectiles.                                                                                     | Warm light/white skin, long straight dark brown hair, **always smiling**, compact tilted burnt-orange & espresso **witch hat** (gold buckle), busy floral/paisley orange & brown outfit.                           |
| **Mariana**    | Sunny Beach & Water _(Black)_      | **Blazing Sunny Beach** — blinding bright sun, palm trees, turquoise tide             | Opens **black parasol** to glide down; tosses grumpy **water splashes** & spinning umbrellas. | **High Tide** rises along the floor (forcing you onto drifting surfboard/towel platforms).                     | **Sunburn Rage:** sweeping **tidal wave** surge + falling coconuts/beach-balls while glaring furiously.                                                                   | Light/white skin, long layered dark straight-wavy hair w/ side-swept bangs, silver oval studs, **permanent annoyed scowl—never smiles!**, **all-black** goth beach gear & black parasol.                           |
| **AStephanie** | Cards & Collectibles _(Purple)_    | **The Hoard Vault** — room piled with collectible boxes, plushies & card binders      | Flicks single **boomerang cards** while shuffling between two low collectible stacks.         | **Fan of 3 Cards** + pulls a **mystery box** from her hoard (pops into a plushie hazard or coin).              | **Avalanche & Draw:** Snuggie-glides across the top tossing raining cards while towers wobble. _(Invincible recoil: tucks completely inside Snuggie like a Koopa shell!)_ | Light warm skin, short voluminous asymmetrical curls (dark brown w/ blonde & purple streaks), **no glasses**, gold double hoop nose ring & earrings, wearing a cozy **purple Snuggie**.                            |
| **Maris**      | Pilates _(Red)_                    | **Pilates Studio** — bright studio floor, sliding **reformer carriage**, wall mirrors | Rolls giant bouncy **red stability balls** and hops gracefully on the moving reformer.        | Fires fast **Pilates rings** along the floor while stretching an elastic **resistance-band** barrier to vault. | High-tempo **combo routine**: double stability balls + sliding reformer dashes + ring wave.                                                                               | Light/white skin, shoulder-length voluminous bouncy curly ringlets, round dark tortoiseshell glasses, shy bashful smile & blush, bright red athletic tank, charcoal leggings, red wrist wraps.                     |
| **Flaviane**   | Sexy / Glam + Mug _(Yellow)_       | **Velvet Glam Café** — golden-yellow drapes, swinging chandelier, spotlight           | Blows slow fluttering **kiss-hearts** and strikes a dramatic wink pose (stomp window!).       | **Spilled Espresso** leaves steaming golden puddles; sweeps a **spotlight beam** that slows if caught in it.   | **Diva Showstopper:** hops between chandelier & stage, tossing a **heart-ring burst** & espresso-steam dash.                                                              | Light brown skin, long straight dark brown-black hair, cheerful confident smile, glamorous yellow outfit, **always holding her white ceramic coffee mug** (navy rim).                                              |

---

## 9. Final Boss: Kafladidristemarmaris (5 Phases)

Rendered at **`1.85x` scale** at Node 9 (**The Chaos Castle**). **15 total hits (`75` sub-HP)** — 3 hits per phase (tunable via `BOSS_FINAL_HITS_PER_PHASE`). Includes a **Phase 4 retry checkpoint** on defeat (No-Hit Gold Star requires an unbroken Phase 1–5 clear).

|          Phase           |    Hits / Sub-HP     | Arena Shift                                                                                                               | Themes Mixed                | Attack Pattern & Stomp Opening                                                                                                                                                                                                                                  |
| :----------------------: | :------------------: | :------------------------------------------------------------------------------------------------------------------------ | :-------------------------- | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
|   **1. Warm-Up Brawl**   |  `1–3` (`75 -> 60`)  | Classic stone bridge over lava; starry sky                                                                                | **Bia + Didigo**            | Lumbers across kicking bouncing **soccer balls** & firing rebounding **spark bolts**. Brief stomp pause after each double-volley.                                                                                                                               |
|   **2. Arcane Encore**   |  `4–6` (`60 -> 45`)  | Twilight sky; 2 floating spellbook perches appear                                                                         | **Drica + Kavis + Marcelo** | Teleports in a witch-hat puff, belts an expanding **soundwave**, and drops a heavy **d20 ground-pound** (jump tremor, stomp recovery).                                                                                                                          |
|  **3. Surf & Stretch**   |  `7–9` (`45 -> 30`)  | High tide rises over the bridge; 2 sliding **surfboard/reformer** platforms                                               | **Mariana + Maris**         | Glides under a black parasol tossing **water splashes**, then rolls giant red **stability balls** & **Pilates rings** between platform hops.                                                                                                                    |
| **4. Franken-Clown-Car** | `10–12` (`30 -> 15`) | Tide drains; storm-red sky. Boss rides a flying **Franken-Clown-Car** _(mug bumper, Snuggie cape, Pilates-ball thruster)_ | **AStephanie + Flaviane**   | Hovers overhead flicking **boomerang cards**, dropping **mystery boxes**, blowing **kiss-hearts**, & spilling **espresso puddles**—swoops low after each cycle to be stomped.                                                                                   |
|    **5. Fúria Total**    | `13–15` (`15 -> 0`)  | Bridge narrows into a **shimmering rainbow highway** over lava & stars                                                    | **All 9 (Mega-Medley)**     | Rapid-fire remixed combos pulling 2 random attacks back-to-back. The **15th hit** drops the barrier in front of a glowing **AXE** at the right edge—touch it to collapse the bridge and send them tumbling down waving the coffee mug & spilling two teal d20s! |

_(Visual reference: Bizarre 8-in-1 secret fusion—warm light-medium skin, massive wild curly mane w/ bright blonde front streaks, full dark beard, round dark glasses, witch hat, Mariana's furrowed brows + Drica's giant beaming grin, cropped blue jacket over layered green/teal/yellow/red shirts, orange paisley sash, dice pouch, split pants, mismatched shoes, mixed wraps/gloves/bracer/cables, gripping Flaviane's white coffee mug.)_

---

## 10. Replaceable Sprite Atlas Spec (`128x128` Cells)

All sheets use a solid **`#FF00FF` chroma-key background** and `128x128` cells (facing **right**; horizontally mirrored in code when facing left). `chroma.ts` strips opaque magenta pixels (Euclidean RGB distance `< 35` when corner `(0, 0)` is magenta). `scripts/generate-templates.ts` writes labeled guides with red `y = 114` foot-anchor lines.

### A. Playable Hero Sheet — `512x512` (`4x4`) x 10

_(Rendered at `0.68x` for Small, `1.0x` for Big, `1.0x` + aura for Powered)_

|  Row  | Col 0       | Col 1    | Col 2     | Col 3        |
| :---: | :---------- | :------- | :-------- | :----------- |
| **0** | `idle_1`    | `idle_2` | `run_1`   | `run_2`      |
| **1** | `run_3`     | `skid`   | `duck`    | `jump_up`    |
| **2** | `fall_down` | `spin_1` | `spin_2`  | `fire_throw` |
| **3** | `hurt`      | `ko`     | `victory` | `portrait`   |

### B. Boss Sheet — `512x512` (`4x4`) x 10

_(Rendered at `1.45x` regular, `1.85x` final boss)_

|  Row  | Col 0                                   | Col 1       | Col 2          | Col 3         |
| :---: | :-------------------------------------- | :---------- | :------------- | :------------ |
| **0** | `idle_1`                                | `idle_2`    | `move_1`       | `move_2`      |
| **1** | `jump_up`                               | `fall_down` | `telegraph_1`  | `telegraph_2` |
| **2** | `attack_1`                              | `attack_2`  | `special_pose` | `hurt_recoil` |
| **3** | `invuln_shell` _(Snuggie/parasol/etc.)_ | `rage_roar` | `defeated`     | `portrait`    |

### C. Items & FX Sheet — `512x512` (`4x4`)

`yakult`, `pacoquinha`, `q_block_1`, `q_block_2`, `proj_bolt`, `proj_soccer`, `proj_d20`, `proj_note`, `proj_star`, `proj_splash`, `proj_card`, `proj_ring`, `proj_heart`, `glowing_axe`, `anger_vein`, `steam_puff`.

---

## 11. Complete TypeScript Data Models

```ts
// games/boss-battles/src/engine/types.ts

export type CharacterId =
  | 'didigo'
  | 'bia'
  | 'marcelo'
  | 'kavis'
  | 'drica'
  | 'mariana'
  | 'astephanie'
  | 'maris'
  | 'flaviane'
  | 'kafladidristemarmaris';

export type PowerTier = 'small' | 'big' | 'powered';
export type PowerUpKind = 'yakult' | 'pacoquinha';
export type Facing = 1 | -1;

export type GamePhase =
  | 'choose_hero' // First launch: pick 1 of 9
  | 'title'
  | 'overworld' // 9-node winding island map
  | 'battle_intro' // Iris wipe + "VS BOSS" banner (1.2s)
  | 'fighting'
  | 'phase_shift' // 1.5s invincible rage transition
  | 'paused'
  | 'axe_collapse' // Final boss Phase 5 bridge collapse
  | 'victory_recruit' // "NEW HERO JOINED!" / No-Hit Gold Star
  | 'defeat' // Retry (or Retry Phase 4 for final boss) / Overworld
  | 'game_complete' // Credits / unlock Kafladidristemarmaris
  | 'sprite_inspector';

export type InputState = {
  moveX: number; // -1..1
  duck: boolean;
  jumpHeld: boolean;
  jumpPressed: boolean; // Xbox A / SNES B
  spinHeld: boolean;
  spinPressed: boolean; // Xbox B / SNES A
  runHeld: boolean; // Xbox X or Y / SNES Y or X
  firePressed: boolean; // Xbox X or Y / SNES Y or X
  pausePressed: boolean;
};

export type PlayerState = {
  heroId: CharacterId;
  x: number;
  y: number; // Feet center
  vx: number;
  vy: number;
  facing: Facing;
  tier: PowerTier;
  grounded: boolean;
  spinning: boolean;
  ducking: boolean;
  coyoteTimer: number;
  jumpBufferTimer: number;
  spinBufferTimer: number;
  invulnTimer: number;
  stompProtectTimer: number;
  fireCooldown: number;
  tookDamageThisFight: boolean;
};

export type RankScaling = {
  slot: number; // 1..8 (9 = final boss baseline)
  speedMult: number;
  cooldownMult: number;
  openingMult: number;
  telegraphMult: number;
  extraBurstP2: number;
  extraBurstP3: number;
};

export type BossState = {
  id: CharacterId;
  isFinal: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: Facing;
  hp: number; // 45 regular, 75 final
  maxHp: number;
  phase: 1 | 2 | 3 | 4 | 5;
  maxPhases: 3 | 5;
  hitsPerPhase: number; // 3
  subHpPerHit: number; // 5
  state: 'idle' | 'move' | 'telegraph' | 'attack' | 'opening' | 'recoil' | 'phase_shift' | 'defeated';
  stateTimer: number;
  invulnTimer: number;
  inClownCar: boolean; // Final boss Phase 4
  scaling: RankScaling;
  attackIndex: number;
};

export type Projectile = {
  id: number;
  owner: 'player' | 'boss';
  kind: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  damage: number; // 1 (2 on Marcelo d20 crit)
  bouncesLeft: number;
  age: number;
  isSpinBounceable: boolean; // True for boss hazards player can Spin Jump off
  returnPhase?: boolean; // AStephanie's boomerang Holo Card
  hasHitOut?: boolean;
  hasHitBack?: boolean;
};

export type SaveData = {
  starterId: CharacterId | null;
  bossOrder: CharacterId[]; // 8 freshly shuffled regular bosses
  unlockedIds: CharacterId[];
  activeHeroId: CharacterId | null;
  clearedBossIds: CharacterId[];
  noHitBossIds: CharacterId[];
  finalBossCheckpointPhase4: boolean;
  bossDefeated: boolean;
  unlockAllPartyMode: boolean;
  muted: boolean;
};
```

---

## 12. Phased Copilot Build Plan & Prompts

Feed Copilot **one phase at a time**, verify tests pass, and keep the diff small.

### Critical Edge Cases to Enforce

1. **Phase-boundary damage clamping:** A stomp (`5` dmg) when a boss has `32` HP (`2` above Phase 2 boundary `30`) must clamp HP to `30`, trigger `phase_shift`, and never bleed into Phase 2.
2. **No double-hit on boomerang:** AStephanie's `Holo Card` tracks `hasHitOut` and `hasHitBack` so it hits at most once going out and once returning.
3. **Spin Jump safety:** When `player.spinning === true` and falling onto a boss projectile with `isSpinBounceable === true`, bounce the player upward with a _ting!_ spark and zero damage.
4. **Fresh randomizer persistence:** Only shuffle `bossOrder` when creating a new save (or clicking Reset Save); never re-shuffle on page reload.
5. **Fixed boss jump distances:** When scaling boss speed by `RankScaling.speedMult`, keep jump-arc horizontal targets anchored to arena/platform coordinates so bosses never overshoot ledges at `1.12x`.
6. **Axe collapse:** In Final Boss Phase 5, hitting `0` HP drops the barrier on the right; touching the glowing Axe triggers `axe_collapse` and clears the game.

### Ready-to-Paste Copilot Prompts

#### Phase 1 — Core Platformer Engine & Damage Math

> Read `games/boss-battles/boss_battles_spec.md` (Sections 3, 4, 6, 11, and 12). Create the headless 2D platformer engine under `games/boss-battles/src/engine/` (`constants.ts`, `types.ts`, `prng.ts`, `scaling.ts`, `characters.ts`, `overworld.ts`, `simulation.ts`) using strict TypeScript with zero React or DOM imports. Run at `FIXED_DT = 1 / 60` inside a `480x270` logical canvas (`x` in `[16, 464]`, `FLOOR_Y = 240`). Implement:
>
> 1. Mario-style movement: variable jump height, **Spin Jump** (`85%` height, bounces safely off `isSpinBounceable` hazards), run, duck, `100ms` coyote time, `120ms` jump buffer, generous head-stomp detection with `0.25s` upward bounce protection.
> 2. Power tiers: `small` -> `big` (**Yakult**) -> `powered` (**Paçoquinha**), downgrading `powered -> big -> small` with `1.8s` i-frames.
> 3. Boss health math: `45` sub-HP (`3` phases x `3` hits x `5` sub-HP) for regular bosses, `75` sub-HP (`5` phases x `3` hits) for final boss. Stomp = `5`, projectile = `1`. Clamp overflow damage at phase boundaries and trigger `phase_shift`.
> 4. `scaling.ts` Rank Curve for Fight slots `1..8`. Write Vitest unit tests verifying coyote time, stomp bounce, damage downgrade, phase-boundary clamping, and Rank Curve scaling.

#### Phase 2 — 9 Unique Projectiles & Sprite Pipeline

> Read `games/boss-battles/boss_battles_spec.md` (Sections 7 and 10).
>
> 1. Implement `src/engine/projectiles.ts` with all 9 unique player projectiles (Didigo Spark Plug Bolt wall ricochet, Bia Soccer Ball bouncy toss, Marcelo Tumbling d20 steep arc + `5%` crit `2` dmg, Kavis Crescendo Note expanding sine wave, Drica Bewitched Star homing orb, Mariana Splash Glob splitting into 2 side droplets, AStephanie Holo Card boomerang, Maris Pilates Ring floor skimmer, Flaviane Steamy Kiss-Heart diagonal upward flutter) plus Kafladidristemarmaris's `Chaos Shot`. Max `2` active on screen, `0.22s` cooldown.
> 2. Build `src/renderer/` (`chroma.ts`, `spriteBank.ts`, `proceduralFallback.ts`, `rageEffects.ts`, `canvasRenderer.ts`), `scripts/generate-templates.ts` (labeled `512x512` `4x4` `#FF00FF` templates for player, boss, and items/FX including Yakult and cylinder Paçoquinha), `src/ui/SpriteInspector.tsx`, and `src/ui/GameCanvas.tsx` (4-button Xbox/SNES SMW controls via keyboard + `shared/gamepad.ts`, plus `TouchControls.tsx`). Render Small at `0.68x`, Big at `1.0x`, Powered at `1.0x` + glowing aura.

#### Phase 3 — 9 Regular Bosses (3 Phases Each) & Arenas

> Read `games/boss-battles/boss_battles_spec.md` (Sections 6 and 8). Implement `src/engine/bosses/index.ts`, `src/engine/bosses/regularBosses.ts`, and `src/renderer/arenaRenderer.ts` for all 9 regular bosses: **Didigo, Bia, Marcelo, Kavis, Drica, Mariana, AStephanie, Maris, and Flaviane**. Include their exact themed arenas, 3-phase attack patterns, `0.9s` recoil on hits 1–2, `1.5s` invincible `phase_shift` with shattering pod HUD & `rageEffects.ts` overlays (red tint, ear steam, jitter, anger vein, sky shift), and `shared/dogs.tsx` parachuting `?` blocks dropping **Yakult** (if Small) or **Paçoquinha** (if Big) on start and every phase transition. Apply `RankScaling` while keeping jump-arc distances anchored to platforms. Write unit tests covering phase transitions for every boss.

#### Phase 4 — Final Boss: Kafladidristemarmaris (5 Phases)

> Read `games/boss-battles/boss_battles_spec.md` (Section 9). Implement `src/engine/bosses/finalBoss.ts` for **Kafladidristemarmaris** (`1.85x` scale, `5` phases x `BOSS_FINAL_HITS_PER_PHASE = 3` hits = `75` sub-HP):
>
> - Phase 1 (`75->60`): Warm-Up Brawl (Bia + Didigo) on stone bridge over lava.
> - Phase 2 (`60->45`): Arcane Encore (Drica + Kavis + Marcelo) with 2 spellbook perches.
> - Phase 3 (`45->30`): Surf & Stretch (Mariana + Maris) with rising tide & 2 sliding surfboard/reformer platforms.
> - Phase 4 (`30->15`): Franken-Clown-Car (AStephanie + Flaviane) flying contraption with low swoop openings. **Save a retry checkpoint at Phase 4.**
> - Phase 5 (`15->0`): Fúria Total on shrinking rainbow highway (all 9 medley). Hitting `0` HP drops the barrier to a glowing **AXE** at the right edge; touching it triggers `axe_collapse`. Render the 5-pod HUD (Green -> Yellow -> Orange -> Red -> Pulsing Rainbow) and drop a dog-parachuted `?` block between every phase. Write unit tests verifying all 5 phases, clamping, and the Axe trigger.

#### Phase 5 — Fake Overworld, Recruitment & UI

> Read `games/boss-battles/boss_battles_spec.md` (Section 5). Build `src/state/useSaveStore.ts` (persisting fresh random `bossOrder`, `starterId`, `unlockedIds`, `activeHeroId`, `clearedBossIds`, `noHitBossIds`, `finalBossCheckpointPhase4`), `src/ui/ChooseHero.tsx`, `src/renderer/overworldRenderer.ts`, `src/ui/OverworldView.tsx` (9-node winding island map with dynamically stamped boss markers, flags, No-Hit Gold Stars, chibi hero hop, and **Swap Hero** button), `src/ui/BattleHud.tsx` (3-pod / 5-pod segmented bar with 5 thin ticks per square), and `src/ui/Menus.tsx` (Title, Pause, `"NEW HERO JOINED!"` recruit modal, Defeat/Retry/Retry Phase 4, Game Complete unlocking Kafladidristemarmaris, Reset Save, and Party Mode Unlock All).

#### Phase 6 — Audio, Polish & `td-fliperama` Hub Wiring

> Add `src/audio/soundEngine.ts` (synthesized Web Audio SFX: jump, spin-jump, stomp, hazard _ting_, shot, d20 crit, Yakult growth chime, Paçoquinha power-up, anger roar, axe chop, victory; `M` mute toggle) and `src/audio/soundtrack.ts` using `shared/music/` (tempo scales per boss phase: `1.0x -> 1.12x -> 1.25x` regular, `1.0x -> 1.32x` final boss). Add portrait-phone rotate hint, screen shake on slams/phase shifts, and register **Boss Battles** in `src/games.ts`, `vite.config.ts`, and `README.md`. Do not commit yet; verify lint, typecheck, tests, and production build all pass.
