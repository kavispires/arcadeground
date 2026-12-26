> **TD Fliperama note:** this is the source spec for **TD Kart** (`games/td-kart/`). Deviations from it:
>
> - **Registration and branding:** credited as "Inspired by Super Mario Kart" and registered in `src/games.ts` with a green accent (`#22c55e`) and the poster on its card; built hidden, then shown on the hub since v1.3.0. Saves use the zustand key `td-kart:v1` (merge-validated). All six phases were built together.
> - **Layout:** the spec's `soundEngine.ts` and `spriteLoader.ts` became `audio/sound.ts` and `renderer/spriteBank.ts` (images through `@shared/preload`, fetched behind `GamePreloader` with a static placeholder in `index.html`). `renderer/trackBake.ts` (pure) bakes each course's 1024×1024 floor texture procedurally; `trackTexture.ts` caches it or swaps in `assets/tracks/<id>/visual.png`. `ui/gameController.ts` turns keyboard, gamepad and touch into engine input; `i18n/` holds the strings.
> - **Language:** English and Brazilian Portuguese via `@shared/i18n` (the spec said English only); course, cup and item names are in `src/i18n/content.ts`, racer names never translate. Arcade callouts (GO!, LAP 2/3, FINAL LAP, WRONG WAY!, FINISH!, WARNING!) stay English on purpose. The Sprite inspector stays English (debug only).
> - **Input:** keyboard as specified (plus `Z` gas, `X` brake, `C` hop, `J` item and `Enter` pause); an Xbox-layout gamepad (A / RT gas, B / LT brake, X / Y item, LB / RB hop-drift, left stick steers with a 0.3 deadzone, D-pad steers and aims, Menu pauses); touch with ◀ ▶, HOP, ITEM, BRAKE and auto-gas on by default (a GAS button appears when auto-gas is off; the toggle is also in Settings). Menus use `useGamepadMenu`. The debug skip / LRLR cheat (`@shared/cheat`) wins the current race via `cheatWin`.
> - **4:3 race view:** the logical canvas is `384x288` (4:3), not the spec's `384x216` 16:9. The sky is `112 px` and
>   the Mode 7 floor `176 px`, with the camera raised to height 40 so the kart stays near the bottom with more road
>   ahead; the HUD scales with the view's width.
> - **Tougher CPUs (post-launch tuning):** CPU racers drive ~15% better than at launch: a `CPU_PACE_BONUS` of ×1.15 on
>   their skill (not the boss), tighter lanes around the racing line, later lifting and braking into corners, and
>   quicker, more aggressive item use. Rubber-banding is unchanged.
>   Kafladidristemarmaris in the Rainbow Showdown drives at `BOSS_PACE` ×1.2 (20% above his launch pace of ×1.0).
> - **200cc:** a fourth engine class (×1.3 top speed) the spec doesn't have. It unlocks with a gold trophy in any cup
>   on 150cc (or Party Mode); until then the button shows a lock and a hint, a remembered 200cc pick runs at 150cc, and
>   the podium announces "200cc unlocked!" on the winning cup. Trophies and Time Trial bests are kept per class.
> - **Demo:** the title's **Demo** button runs a single race at 150cc on a random unlocked track with a random
>   unlocked racer, driven by the CPU (`RaceConfig.autopilot`). Nothing is saved; any key, tap or pad button (or the
>   race ending) returns to the title.
> - **Item selection:** Settings → Items lets the player pick which items boxes hand out (at least one stays on) in
>   every race mode. A box rolls from the enabled items in the kart's rank row; if that row has none of them, it picks
>   evenly among the enabled items allowed right now, and gives nothing if none is (e.g. only the Pão de Queijo, still
>   locked).
>   The list is read when each race starts (Retry, Race again and Restart included), and a change from the pause menu's
>   Settings applies to the race in progress from the next box on.
> - **Pause and motion:** pausing freezes the simulation, sounds and every CSS animation (`data-paused`); hiding the tab pauses. With reduced motion the callouts only fade, the flag and warning stop animating and camera shake is off.
> - **Boss fusion intro:** before every Rainbow Showdown (not the 8-kart Prism single race), the eight friends except Bia converge and fuse into Kafladidristemarmaris, mirroring TD Kabum's boss reveal (engine phase `fusion`, ~4 s, race clock and grid held, then the countdown; `cheatWin` still works). It is skippable with Enter / Space, pad A / Menu or a tap after 1 s, instantly on Race Again / Restart, and the skip press never reaches the race. Pause freezes it, reduced motion cross-fades, and it has its own riser and impact sounds; the boss song starts with the countdown.
> - **Officials:** the four shared dogs are DOM overlays on the race view (countdown light, WRONG WAY! sign, rescue fishing line, checkered flag) rather than canvas sprites; only the rescue line itself is drawn on the canvas. The minimap is a small HUD canvas.
> - **Dog officials:** the four dogs have their own replaceable sheet, `assets/officials/officials.png` (2×2 of 256 px cells: `starter` dog-1 with a traffic light, `wrong_way` dog-2, `rescue` dog-3 whose hook bottom sits at `RESCUE_LINE_START`, `finish_flag` dog-4), drawn as overlays above the race; with the sheet, the starter shows the live 3-2-1 digits beside its drawn light. Without it, the shared dog photos appear with drawn props.
> - **Brazilian items and props (cosmetic reskin, same rules):** Coin → Coxinha (also the coins on the road), Mushroom → Guaraná, Green Shell → Coconut (Coco), Red Shell → Flip-Flop (Chinelo), Feather → Kite (Pipa), Super Star → Super Brigadeiro (its own frenetic song replaces the course song while your star lasts), Lightning Bolt → Electric Shower (Chuveiro Elétrico); the Banana Peel stays. Item boxes are rainbow gift boxes, and the lantern post, traffic cone, pine tree and lava rock props are drawn as a tangled utility pole, a gas cylinder, an araucária and a barbecue grill. Code ids are unchanged.
> - **Catch-up items (added after launch, flagged "New item!" in How to play):** two items the spec doesn't have, never in Time Trial.
>
>   | Item (code id)                                                           | Roulette                                     | Effect                                                                                                                                                                                                                                                                                                                                                                                        |
>   | ------------------------------------------------------------------------ | -------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
>   | Pão de Queijo Voador / Flying Cheese Bread (`pao_de_queijo`, blue shell) | ranks 6–8 on the 8-kart scale, ≈13% of rolls | Flies over the track (ignores walls, items and off-road) to whoever is 1st when it arrives, overtakes them, hovers 0.6 s just ahead (in view) and dives onto them: a 1.5 s spin that goes through post-hit invulnerability, −3 coxinhas, and karts within 26 px of the impact get a normal hit. A Super Brigadeiro or a Rojão blocks it. The target gets a HUD warning and an alarm ~2 s out. |
>   | Rojão / Rojão Rocket (`rojao`, bullet bill)                              | rank 8 only, ≈30% of rolls                   | 5 s on the AI racing line at 1.8× top speed (ramping in), invincible, ignoring off-road, hazards and the void; shoves karts it touches into a light spin. Releases with a 0.8 s boost and 1 s invulnerability, only over solid road, and early within 140 px of the finish on the final lap. Steering and items are ignored while riding.                                                     |
>
>   Rolls are gated: no Pão de Queijo before 20 s of race time, while one is in flight, or for 12 s after one lands (blocked or not); the roulette picks something else. 1st place never gets a Pão de Queijo or a Rojão: not from the Settings fallback (any enabled item when none of the rank's are), and a kart that takes the lead while the roulette spins on one gets a 1st-place item instead. The boss showdown player can roll both (2nd of 2 maps to rank 8); Kafla's chaos items are unchanged. Items sheet is now 4×3 and objects 4×5 (row 5: `flying_pao_1`, `flying_pao_2`, `rojao_rocket`, `pao_blast`); an older, shorter custom PNG keeps working, with the missing rows procedural. Debug mode: `1`–`9`, `0` give the player each item.
> - **Progression:** cups 1–3 are always open in Grand Prix; a course is selectable in Single Race and Time Trial once its owner is on your roster (or cleared); Fliperama Prism opens after the boss win. Top 4 advance, 5th–8th retry the race (standings revert); top 3 on a friend's course recruits them. The Rainbow Showdown is the fourth cup card and opens with all 9 friends. Beating Kafladidristemarmaris unlocks him and adds a "Full 8-kart race" toggle to the Showdown screen (a Single Race on Fliperama Prism). "Unlock everything" is a checkbox on the title screen in debug mode only (localhost or `?debug=true`).
> - **Music:** original loops via `shared/music/`: a menu theme, one song per course theme, a boss song and a podium song (`yarn midi:td-kart <dir>` exports them as MIDI). The final lap speeds the course song up instead of switching songs.
> - **Art:** racers, items, objects and effects are procedural (`renderer/proceduralFallback.ts`) until a PNG lands in `assets/` (see each folder's README; `yarn templates:td-kart` writes labeled `#FF00FF` guides and each course's floor guide).

# TD Kart (SNES Mode 7 Edition) — Complete Build & Copilot Specification

> **How to use this file:** Drop this file into your repository (e.g., `games/td-kart/td_kart_spec.md`). Review the **Product Defaults** table in Section 2, adjust any checkbox you want to change, and then feed the **Phased Copilot Prompts** in Section 11 to GitHub Copilot one phase at a time.

---

## 1. Project Overview

**TD Kart** is a **solo-first** retro kart racer inspired by _Super Mario Kart_ (SNES), built for the `td-fliperama` hub (`games/td-kart/`). It uses a custom, zero-dependency **Mode 7** scanline perspective floor renderer in pure HTML5 Canvas 2D, paired with a deterministic, headless TypeScript simulation engine.

### Core Goals

- **Choose Your Racer & Recruit:** Just like _TD Fight_, pick your own name from the **9 playable racers** on first launch. You start with **only that racer unlocked**. Finishing Top 3 on each rival's signature course recruits them into your roster.
- **10 Courses Total:** 9 signature courses (3 Cups of 3 races, one themed around each friend—including Bia's soccer pitch) plus the final **Rainbow Road** boss showdown.
- **1v1 Boss Finale:** Unlocking all 9 racers opens **Fliperama Prism (Rainbow Road)**, a 1v1 showdown against **Kafladidristemarmaris**. Winning unlocks them as a secret 10th playable racer.
- **100% Replaceable Sprite Pipeline:** Every kart, item, object, and track uses locked grid templates with `#FF00FF` chroma-keying and procedural Canvas fallbacks so you can drop in AI-generated art later with **zero code changes**.
- **Shared Repo Assets:** Reuses `shared/gamepad.ts`, `shared/music/`, `shared/ui/`, and the **4 shared dogs** (`shared/assets/dogs/dog-1..4.png`) as race officials (countdown, wrong-way warning, pit rescue, and podium flag).

### Intellectual Property Note

Mode 7 racing and kart-item mechanics are not copyrightable, but _Mario Kart_, its tracks, logos, music, and artwork are copyrighted by Nintendo. Keep the title (**TD Kart**), branding, course names, and art original.

---

## 2. Product Defaults (Configure Before Coding)

Sensible defaults are pre-selected below. **Copilot should follow the checked `[x]` options** unless you change them first.

| Decision                   | Default Choice                                                                           | Alternatives                                  |
| :------------------------- | :--------------------------------------------------------------------------------------- | :-------------------------------------------- |
| **Repo / Hub**             | `[x]` **`td-fliperama`** (`games/td-kart/`)                                              | `[ ]` Standalone app                          |
| **Language**               | `[x]` **English only** (plain strings; compatible with `shared/i18n.ts` later)           | `[ ]` Wire `shared/i18n.ts` EN/PT immediately |
| **Multiplayer**            | `[x]` **Solo v1** (1P vs. 7 CPUs; 1v1 Boss; Time Trial) — no split-screen                | `[ ]` 2P split-screen _(post-v1)_             |
| **Rainbow Road finale**    | `[x]` **1v1 Boss Race vs. Kafladidristemarmaris** (unlocks 8-kart toggle after win)      | `[ ]` 8-kart race immediately                 |
| **Drift Mini-Turbo (QOL)** | `[x]` **Enabled** (1.2 s drift -> 0.45 s burst; toggleable in `constants.ts`)            | `[ ]` Pure SNES drift (no mini-turbo)         |
| **Touch Auto-Gas**         | `[x]` **On by default** (toggleable in TouchControls)                                    | `[ ]` Manual gas button                       |
| **Tech stack**             | `[x]` **TypeScript + Vite + React + HTML5 Canvas 2D** (Vitest for engine tests)          | _(Matches repo)_                              |
| **Persistence**            | `[x]` **LocalStorage** (starter racer, unlocked racers/cups, trophies, best times, mute) | `[ ]` None                                    |

---

## 3. Architecture & Mode 7 Engine

Keep the entire simulation in a **pure, headless TypeScript engine** with zero React or DOM imports, running on a strict fixed timestep (`FIXED_DT = 1 / 60`, clamping raw frame delta to `Math.min(rawDt, 0.05)`). React owns only menus, HUD overlays, and touch controls, receiving throttled snapshots.

### Virtual Resolution & Rendering (Zero Dependencies)

- **Logical canvas:** `384` by `216` (`16:9` widescreen retro ratio, scaled via CSS `image-rendering: pixelated`). Portrait phones show a letterboxed view with a "rotate your phone" hint.
- **Top `92 px` (Sky):** Two horizontal parallax layers (sky/stars + distant hills/stadium/skyline) scrolling with the camera angle `camAngle`.
- **Bottom `124 px` (Mode 7 Floor):** Rendered directly into a single pre-allocated `ImageData(384, 124)` / `Uint32Array` buffer ($384 \times 124 = 47{,}616$ pixels per frame—easily hits 60 FPS in pure Canvas 2D with no WebGL).
- **Billboards:** Karts, item boxes, coins, shells, hazards, and roadside props are projected into camera space using the **exact same** `CAM_HEIGHT`, `CAM_DIST`, `HORIZON_Y`, and `FOCAL_LEN` constants as the floor, depth-sorted back-to-front, and drawn on top.

### Spline-Driven Dual-Map Tracks (`1024x1024`)

Define each course in code as an ordered closed loop of centerline waypoints `(x, y, width, surfaceTag)`. At load time, rasterize that spline into:

1. A `1024x1024` `Uint32Array` **visual texture** (themed curbs, road grain, finish checkers, off-road pattern—**100% swappable** later if you drop a custom PNG into `assets/tracks/<id>/visual.png`).
2. A `128x128` **surface grid** (`8x8 px` per cell) for $O(1)$ physics lookups (`road`, `offroad_light`, `offroad_heavy`, `wall`, `boost`, `oil`, `ice`, `jump`, `void`, `finish`).
3. **Derived data:** Sequential lap checkpoints (prevents reverse-lap cheating), smooth AI racing waypoints with lateral lanes, minimap geometry, and an exportable color-coded layout PNG (`_template/<id>_layout.png`) so custom track art aligns 1:1 with hitboxes.

### Shared `td-fliperama` Modules & Dogs

- **Reuse directly:** `shared/gamepad.ts`, `shared/useGamepadMenu.ts`, `shared/music/` (`midi.ts`, `score.ts`, `synth.ts`, with a faster tempo trigger on the final lap), `shared/ui/` (`kit.tsx`, `controls.tsx`, `CalloutBurst.tsx`, `theme.css`), and `shared/HubLink.tsx`.
- **Shared dogs (`shared/assets/dogs/dog-1..4.png` + `shared/dogs.tsx`):** Use the 4 dogs as race officials holding a procedural traffic light (countdown), a **"WRONG WAY!"** sign, a rescue line (pulling karts out of lava/void pits), and a checkered flag / podium cameo.

### Suggested Folder Structure

```text
games/td-kart/
├── assets/
│   ├── racers/
│   │   ├── _template/kart_4x4.png
│   │   └── <id>/sheet.png              # 9 playable + kafladidristemarmaris
│   ├── items/
│   │   ├── _template/items_4x3.png
│   │   └── items.png
│   ├── objects/
│   │   ├── _template/objects_4x5.png
│   │   └── objects.png                 # Item boxes, coins, track props, FX
│   └── tracks/
│       ├── _template/<id>_layout.png   # Auto-exported guide from spline
│       └── <id>/visual.png             # Optional 1024x1024 custom art override
├── scripts/
│   ├── generate-templates.ts           # Writes all labeled magenta templates + track layouts
│   └── export-midi.ts
├── src/
│   ├── audio/
│   │   ├── soundEngine.ts              # Engine hum pitch, drift sparks, roulette, SFX
│   │   ├── soundtrack.ts               # Menu, race, final-lap speedup, Rainbow Road, podium
│   │   └── music.ts                    # shared/music wrapper
│   ├── engine/
│   │   ├── constants.ts                # Camera, physics, CC multipliers, scoring
│   │   ├── types.ts                    # Strict TS type aliases & unions
│   │   ├── prng.ts                     # Seeded mulberry32
│   │   ├── racers.ts                   # 10 racer specs, stats, visual metadata
│   │   ├── tracks.ts                   # 10 course spline definitions & rasterizer
│   │   ├── physics.ts                  # Acceleration, drift, mini-turbo, surface grip, bumps
│   │   ├── items.ts                    # 8 items, placement-weighted roulette, projectiles
│   │   ├── ai.ts                       # Lane-following CPUs, rubber-banding, boss AI
│   │   └── simulation.ts               # Pure stepSimulation() + createRace()
│   ├── renderer/
│   │   ├── mode7.ts                    # Scanline Uint32Array floor projector
│   │   ├── billboards.ts               # Camera-space projection & depth sorting
│   │   ├── chroma.ts                   # #FF00FF chroma-key helper
│   │   ├── spriteBank.ts               # Sheet manifests & fallback flags
│   │   ├── proceduralFallback.ts       # Mock karts (matching descriptions), items, props
│   │   └── canvasRenderer.ts           # Sky -> Mode 7 -> billboards -> dogs -> FX
│   ├── state/
│   │   └── useSaveStore.ts             # Starter racer, unlocked racers/cups, trophies, best times
│   ├── ui/
│   │   ├── GameCanvas.tsx              # rAF loop, keyboard/gamepad/touch bridge
│   │   ├── ChooseRacer.tsx             # First-launch "Who are you?" picker (like TD Fight)
│   │   ├── CupSelect.tsx               # 3 Cups + locked/unlocked Rainbow Road showdown
│   │   ├── Hud.tsx                     # Position, lap, coins, item roulette, minimap, timer
│   │   ├── SpriteInspector.tsx         # Preview & verify every replaceable sprite sheet
│   │   ├── TouchControls.tsx           # Steer L/R, auto-gas toggle, Drift, Brake, Item
│   │   └── Menus.tsx                   # Title, Pause, Race Result, Recruit Banner, Podium
│   ├── App.tsx
│   └── main.tsx
├── index.html
└── td_kart_spec.md
```

---

## 4. Game Modes, Unlock Progression & Boss Showdown

### "Choose Your Racer" & Unlock Loop

- **First launch:** If no save exists in `localStorage`, boot straight into **`ChooseRacer.tsx`** ("Who are you?") listing the **9 playable racers**. Whoever you pick becomes your **only** unlocked racer to start.
- **Settings escape hatches:** Include a **"Change Player / Reset Save"** button (with confirmation) and an **"Unlock All (Party Mode)"** toggle on the Title screen.

### Grand Prix (3 Cups x 3 Signature Courses = 9 Courses)

- Each course belongs to one racer, who serves as that race's **Track Rival** (always on the 8-kart grid, marked with a subtle crown icon on their kart and minimap dot).
- **Recruiting friends:** Finishing **Top 3** on a locked rival's signature course **unlocks that racer** permanently and triggers a celebratory **"NEW RACER JOINED!"** banner on the results screen. _(On your own starter's course, Top 3 marks the home track cleared.)_
- **Cup scoring:** Classic _Super Mario Kart_ points (`9, 6, 3, 1, 0, 0, 0, 0` for 1st–8th across 3 laps per race). Finishing 4th or better advances to the next race; finishing 5th–8th offers a **Retry Race** prompt.
- **Engine classes:** `50cc` ($0.85\times$ speed), `100cc` ($1.00\times$ speed, default), and `150cc` ($1.15\times$ speed).

### Final Showdown — Rainbow Road (Course 10)

- **Unlock condition:** Unlocks once **all 9 playable racers are unlocked** (all 9 signature courses cleared in Top 3).
- **1v1 Boss Race vs. Kafladidristemarmaris:** 3 laps on a guardrail-free rainbow highway. They drive a cobbled-together rainbow **Franken-Kart** with boosted boss stats and fire **telegraphed Chaos Items** (`1.0 s` warning flash + chime before dropping a coffee-mug slick, firing a homing d20 shell, or sweeping a narrow lane of lightning/fire/ice).
- **Reward:** Winning unlocks **Kafladidristemarmaris** as a **secret 10th playable racer** (with balanced player stats) and unlocks a **Full 8-Kart** toggle on Rainbow Road.

### Secondary Modes

- **Single Race (VS):** Pick any unlocked racer, any unlocked course, CC class, and optional **Equal Stats** toggle; race 7 CPUs.
- **Time Trial:** Solo run on any unlocked course starting with 3 Mushrooms; saves best lap and total time in `localStorage`.

---

## 5. The 10 Racers (Stats & Visual Reference)

Stats use a `1`–`5` scale (`Speed`, `Accel`, `Handling`, `Weight`), balanced around `12`–`13` total points for the 9 playable racers. Boost/Star trails inherit each racer's signature elemental color.

> **Silhouette note:** Players stare at the **back** of their kart 90% of the race, so Kavis's huge mane, Drica's tilted witch hat, Flaviane's raised coffee mug, AStephanie's asymmetrical curls, Bia's royal blue starry shirt & soccer kart, and Marcelo's d20 hood/back crest must read unmistakably from behind.

| Racer                     | Cup / Role         | Spd | Acc | Hnd |                Wgt                | Kart Theme                              | Trail / FX Tint                                   | Key Visual Details (for Mocks & AI Sheets)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| :------------------------ | :----------------- | :-: | :-: | :-: | :-------------------------------: | :-------------------------------------- | :------------------------------------------------ | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Bia**                   | Cup 1              | `3` | `4` | `4` |                `1`                | Soccer-panel mini kart w/ cleat spoiler | Bright lime & white                               | **10-year-old girl** with **shoulder-length black hair and bangs**. Wears **shorts** and a **royal blue t-shirt with tiny stars on it**.                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| **Drica**                 | Cup 1              | `3` | `3` | `4` |                `2`                | Copper-orange lantern kart              | Golden-orange sparkles                            | Warm light/white skin, long straight dark brown hair, **always smiling** brightly. Compact, tilted pointed burnt-orange & espresso-brown **witch hat** (patterned band, gold buckle). Busy floral/botanical/paisley orange & brown outfit (short-sleeve V-neck blouse, sash belt, patterned pants, orange-brown ankle boots).                                                                                                                                                                                                                                                           |
| **Flaviane**              | Cup 1              | `4` | `3` | `3` |                `2`                | Retro yellow & denim cafe racer         | Swirling golden-yellow wind                       | Light brown skin, long straight dark brown-black hair (slightly flowing), cheerful confident smile. **Casually holds a white ceramic coffee mug** (dark navy rim, tiny printed portrait) even while driving! Yellow sleeveless crop tank, dark denim shorts w/ yellow belt, yellow ankle boots.                                                                                                                                                                                                                                                                                         |
| **Didigo**                | Cup 2              | `3` | `4` | `3` |                `3`                | Royal-blue tech kart w/ cable bumper    | Bright cyan sparks                                | Light/white skin, short slightly wavy dark hair, short trimmed dark beard & mustache, **round dark tortoiseshell glasses**. Bright royal-blue collared polo shirt, dark pants. **Dark electric cables with small plug tips coiled around forearms**.                                                                                                                                                                                                                                                                                                                                    |
| **Kavis**                 | Cup 2              | `4` | `3` | `3` |                `3`                | Emerald & lime turbo kart w/ bolt pipes | Neon lime-green lightning                         | Warm light brown skin, **massive wild untamed shoulder-length curly/frizzy mane** (high broad forehead, swept-back hairline, **no glasses**). Full dark beard & thick mustache. Emerald-green retro circular graphic tee, dark forest-green track pants w/ lime side stripes, green-and-white sneakers.                                                                                                                                                                                                                                                                                 |
| **Marcelo**               | Cup 2              | `4` | `2` | `2` |                `5`                | Teal & leather chariot kart w/ d20 hood | Teal & gold rock/d20 shards                       | Light/white skin, medium-length voluminous tousled curls (shorter & neater than Kavis, subtle salt-and-pepper sheen), full neatly trimmed dark beard & mustache, warm grin. **Heavy D&D theme:** teal tee w/ cream-and-gold **d20** chest graphic, dark charcoal cargo pants, brown leather belt w/ hanging drawstring **dice pouch**, brown leather wrist bracers w/ teal trim, teal-and-gray sneakers.                                                                                                                                                                                |
| **Maris**                 | Cup 3              | `2` | `5` | `5` |                `1`                | Agile red & charcoal sled-kart          | Icy light-blue frost sparks                       | Light/white skin, shoulder-length voluminous bouncy curly ringlets (black/dark brown), **round dark tortoiseshell glasses**, shy bashful soft smile & subtle blush (lean, toned, fierce). Bright red sleeveless athletic tank, dark charcoal leggings w/ thin red stripes, **red cloth boxing wrist wraps**, red-and-white sneakers.                                                                                                                                                                                                                                                    |
| **AStephanie**            | Cup 3              | `4` | `3` | `4` |                `2`                | Low-slung violet/blue roadster          | Swirling purple/blue void                         | Light warm skin, **short voluminous asymmetrical curls** (closely cropped one side, swept-over other; dark brown w/ **blonde & vibrant purple streaks**), **no glasses**. Small gold double hoop nose ring & small gold hoop earrings; confident edgy expression. Open cropped royal-blue utility jacket (rolled sleeves) over violet-purple crop tank, dark navy cargo pants w/ purple trim/belt, dark fingerless wrist wraps, blue-and-purple sneakers.                                                                                                                               |
| **Mariana**               | Cup 3              | `5` | `2` | `2` |                `4`                | Matte-black spiked muscle kart          | Fiery orange-red flames                           | Light/white skin, long layered straight-to-slightly-wavy dark black-brown hair w/ side-swept bangs, small silver oval stud earrings. **Never smiles—permanent annoyed scowl**, deeply furrowed brows, grumpy frown in every frame (even when winning!). Matte-black sleeveless mock-neck top, dark charcoal tapered cargo pants, black belt, fingerless gloves, black lace-up combat boots.                                                                                                                                                                                             |
| **Kafladidristemarmaris** | Boss / Secret 10th | `5` | `3` | `3` | `4` _(boss)_ / `4/3/3/3` _(play)_ | Mismatched 8-in-1 rainbow Franken-Kart  | Chaotic rainbow (d20, lightning, fire, void, ice) | Warm light-medium skin, massive wild curly mane (dark w/ bright blonde front streaks), full dark beard, round dark glasses, witch hat, **Mariana's furrowed brows + Drica's giant beaming grin**. Cropped blue jacket over layered green/teal/yellow/red shirts, orange paisley waist sash, hanging leather dice pouch, split pants (green striped track leg / orange paisley leg), mismatched shoes (red-and-white sneaker / black combat boot). Arms mix red wrist wraps, fingerless gloves, leather bracer, dangling electric cables while **gripping Flaviane's white coffee mug**. |

---

## 6. The 10 Signature Courses

| \#  | Cup       | Owner                 | Course Name                        | Visual Theme & Horizon                                                                                                        | Signature Gimmick / Hazards                                                                          |
| :-: | :-------- | :-------------------- | :--------------------------------- | :---------------------------------------------------------------------------------------------------------------------------- | :--------------------------------------------------------------------------------------------------- |
|  1  | **Cup 1** | Bia                   | **Bia's Pitch**                    | Bright striped emerald soccer field, white chalk lines, giant goalpost start arch, corner flags, cheering stadium bleachers   | Rolling **giant soccer balls** crossing a wide midfield straight + penalty-box boost pads            |
|  2  | **Cup 1** | Drica                 | **Marigold Hollow**                | Golden-hour botanical garden, burnt-orange/cream paisley banners, glowing lanterns, cozy witch-cottage skyline                | Wide forgiving curves, starlight boost strips, grass shortcuts cuttable with a Mushroom              |
|  3  | **Cup 1** | Flaviane              | **Espresso Boulevard**             | Sunny cafe boardwalk, cream-and-espresso brick road, yellow awnings, giant steaming coffee-cup props                          | **Spilled coffee puddles** (oil slicks) on apexes + wind-gust boost pads down the backstretch        |
|  4  | **Cup 2** | Didigo                | **Circuit Plaza**                  | Royal-blue & dark-navy retro tech plaza, glowing cyan PCB traces in asphalt, giant plug-tip pylons, neon skyline              | Crisp 90-degree hairpins + paired **jump strips** over shortcut corners                              |
|  5  | **Cup 2** | Kavis                 | **Thunderboard Speedway**          | Deep emerald night arcade/forest circuit, lime checkered curbs, retro-cartoon billboard arches, stormy horizon                | Flowing drift S-curves + crackling **lightning boost chevrons** before a dirt chicane                |
|  6  | **Cup 2** | Marcelo               | **Critical Roll Keep**             | Dungeon-stone courtyard & tavern bridge atop a giant teal/gold tabletop mat, towering faceted **d20 pillars**, castle horizon | **Split-route bridge** (fast narrow inner bridge over pit vs. safer wide outer road) + d20 obstacles |
|  7  | **Cup 3** | Maris                 | **Frost Ring Arena**               | Red-and-white alpine ice rink & snowy track, pale-blue ice straights, pine-mountain skyline, boxing-ring turnbuckles          | **Low-friction ice patches** (wide slides rewarding early drifts) + deep snow off-road               |
|  8  | **Cup 3** | AStephanie            | **Amethyst Rift**                  | Elevated dark-navy & violet highway over glowing void clouds, royal-blue neon rails (with open gaps), nebula horizon          | **Jump-strip gaps** over void chasms (miss = Dog Rescue) + tight neon chicanes                       |
|  9  | **Cup 3** | Mariana               | **Cinder Grudge Circuit**          | Matte-black & slate obsidian road over glowing orange-red lava pools, volcanic crags, furrowed-brow warning signs             | Open inner-corner **lava pits**, sharp hairpins, and bubbling ember puddles                          |
| 10  | **Final** | Kafladidristemarmaris | **Fliperama Prism (Rainbow Road)** | Shifting iridescent SNES rainbow tiles over a starfield with constellations of all 9 friends' icons—**no guardrails**         | Sweeping turns, chained boost pads, flashing prism hazards, and the **1v1 Boss Showdown**            |

---

## 7. Physics, Items & Controls

### Kart Physics (SNES Feel + Modern QOL)

- **Hop & Drift:** Press `R` / `L` while turning + holding gas to hop (`~10 px`, `0.18 s`) and lock into a drift direction. Steer inward to tighten or outward to widen.
- **Mini-Turbo (QOL):** Holding a drift for `1.2 s` ignites rear-tire sparks; releasing grants a crisp `0.45 s` speed burst.
- **Coins (`0`–`10`):** Each coin adds `+1.2%` top speed (up to `+12%` at 10 coins). Getting hit or rescued drops `2` coins; bumping a heavier kart while holding `0` coins triggers a brief spin-out.
- **Surface modifiers:**
  - `road` / `finish`: $1.0\times$ speed, normal grip.
  - `offroad_light`: $0.68\times$ speed cap (ignored during Mushroom/Star).
  - `offroad_heavy`: $0.45\times$ speed cap (ignored during Mushroom/Star).
  - `ice`: $1.0\times$ speed, low lateral grip (wide drift slide).
  - `boost`: Instant `0.55 s` burst at $1.35\times$ speed.
  - `oil`: Triggers spin-out if grounded (can be hopped over).
  - `jump`: Launches kart upward (`z > 0`) for `0.65 s` to clear gaps/walls.
  - `wall`: Reflects velocity and pushes kart back inside road bounds.
- **Weight Bumps & Spin-Outs:** Circle-vs-circle collisions push lighter karts farther based on `Weight`. Hits cause a `0.9 s` spin-out followed by `1.5 s` of blinking invulnerability.
- **Void / Pit Rescue:** Continuously cache the last valid `road` position `(x, y, angle)`. Touching `void` while grounded triggers a `1.3 s` Dog Rescue animation, drops `2` coins, resets the kart to the nearest safe waypoint facing forward, and grants `1.5 s` invulnerability.

### Classic 8-Item Roster (Placement-Weighted Roulette)

Item boxes (`?`) respawn `4 s` after pickup and spin a `1.2 s` HUD roulette weighted by current rank:

- **Coin (`+2`):** Held like the other items; using it adds `+2` coins _(1st–2nd)_.
- **Banana Peel:** Drops behind (hold `Up` to toss slightly forward); spin-out on hit _(1st–5th)_.
- **Green Shell:** Fires straight, bounces off walls up to `5` times _(2nd–6th)_.
- **Red Shell:** Homes in on the racer ahead along track waypoints _(3rd–7th)_.
- **Feather:** High hop ($2.2\times$ normal) to vault walls, hazards, shells, or narrow gaps _(3rd–6th)_.
- **Mushroom:** `1.1 s` burst at $1.35\times$ speed; ignores off-road slowdown _(3rd–8th)_.
- **Super Star:** `6.5 s` rainbow invincibility, `+20%` speed, ignores off-road, spins out bumped rivals _(6th–8th)_.
- **Lightning Bolt:** Spins out all rivals, drops `2` coins, shrinks/slows them to $0.65\times$ for `4.5 s` _(7th–8th)_.

### SNES Controls

- **Steer:** D-pad / Left Stick / Arrow keys / `A` & `D`
- **Accelerate:** `B` / `Up` / `W` / `Z` _(on Touch, **Auto-Gas** is on by default)_
- **Brake / Reverse:** `Y` / `Down` / `S` / `X`
- **Hop / Drift:** `R` or `L` / `Shift` / `C`
- **Use Item:** `X` or `A` / `Space` / `J` _(hold `Up`/`Down` to aim forward/backward)_
- **Pause / Mute:** `Start` / `Enter` / `P` = Pause; `M` = Mute
- _(Guard all global hotkeys when an `<input>` or `<textarea>` is focused, and prevent `Space` / `Arrow` keys from scrolling the page.)_

---

## 8. Replaceable Sprite Atlas Spec (`128x128` Cells)

All character, item, and object sheets use a solid **`#FF00FF` chroma-key background** and `128x128` cells so AI-generated art scales down crisply. `scripts/generate-templates.ts` writes labeled guides for every sheet below plus the `1024x1024` color-coded track layouts.

### Racer Kart Sheet — `512x512` (`4x4`) x 10

Right-turning poses are **horizontally mirrored in code** for left turns.

|        Row         | Col 0                         | Col 1                       | Col 2                   | Col 3                   |
| :----------------: | :---------------------------- | :-------------------------- | :---------------------- | :---------------------- |
| **0 (Rear/Turn)**  | `rear_0` _(straight)_         | `rear_right_1` _(slight)_   | `rear_right_2` _(hard)_ | `side_right` _(90 deg)_ |
| **1 (Front/Air)**  | `front_right_1` _(3/4 front)_ | `front_0` _(facing camera)_ | `rear_drift_hard`       | `hop_air`               |
|   **2 (States)**   | `hit_spin_1`                  | `hit_spin_2`                | `boost_lean`            | `use_item`              |
| **3 (Result/HUD)** | `victory_1`                   | `victory_2`                 | `portrait_happy`        | `portrait_sad`          |

### Other Sheets

- **Items (`512x256`, `4x2`):** `mushroom`, `banana`, `green_shell`, `red_shell` / `star`, `lightning`, `feather`, `coin`.
- **Objects & FX (`512x512`, `4x4`):** `item_box_1`, `item_box_2`, `coin_spin_1`, `coin_spin_2`, `soccer_ball`, `d20_pillar`, `coffee_cup`, `lantern_post`, `traffic_cone`, `pine_tree`, `lava_rock`, `void_crystal`, `dust_puff`, `drift_spark`, `boost_flame`, `hit_burst`.
- **Tracks (Optional `1024x1024`):** `assets/tracks/<id>/visual.png` replaces the spline-rasterized texture directly; the `128x128` physics grid stays driven by `tracks.ts`.

### Chroma-Key Rule (`chroma.ts`)

When loading any non-track PNG sheet, if the corner pixel `(0, 0)` is opaque magenta (near `#FF00FF`, Euclidean RGB distance `< 35`), automatically convert matching pixels to alpha `0` on an offscreen canvas.

---

## 9. Complete TypeScript Data Models

```ts
// games/td-kart/src/engine/types.ts

export type GameMode = 'grand_prix' | 'boss_showdown' | 'single_race' | 'time_trial';
export type EngineClass = '50cc' | '100cc' | '150cc';
export type CupId = 'cup_1' | 'cup_2' | 'cup_3' | 'rainbow';

export type RacerId =
  | 'bia'
  | 'drica'
  | 'flaviane'
  | 'didigo'
  | 'kavis'
  | 'marcelo'
  | 'maris'
  | 'astephanie'
  | 'mariana'
  | 'kafladidristemarmaris';

export type TrackId =
  | 'bias_pitch'
  | 'marigold_hollow'
  | 'espresso_boulevard'
  | 'circuit_plaza'
  | 'thunderboard_speedway'
  | 'critical_roll_keep'
  | 'frost_ring_arena'
  | 'amethyst_rift'
  | 'cinder_grudge_circuit'
  | 'fliperama_prism';

export type SurfaceType =
  'road' | 'offroad_light' | 'offroad_heavy' | 'wall' | 'boost' | 'oil' | 'ice' | 'jump' | 'void' | 'finish';

export type ItemType =
  'coin' | 'banana' | 'green_shell' | 'red_shell' | 'feather' | 'mushroom' | 'star' | 'lightning';

export type GamePhase =
  | 'choose_racer' // First launch: pick 1 of 9 starting racers
  | 'title'
  | 'mode_select'
  | 'cup_select'
  | 'countdown' // 3-2-1-GO! with Dog official
  | 'racing'
  | 'paused'
  | 'race_result' // Points tally + "NEW RACER JOINED!" banner
  | 'podium' // Cup end or Boss victory
  | 'sprite_inspector';

export type InputState = {
  steer: number; // -1 (left) to +1 (right)
  accel: boolean;
  brake: boolean;
  drift: boolean;
  driftPressed: boolean;
  itemPressed: boolean;
  aimDir: -1 | 0 | 1; // -1 back, 0 neutral, +1 forward
  pausePressed: boolean;
};

export type RacerSpec = {
  id: RacerId;
  name: string;
  homeTrack: TrackId;
  cup: CupId;
  isSecretBoss?: boolean;
  stats: { speed: number; accel: number; handling: number; weight: number };
  bossStats?: { speed: number; accel: number; handling: number; weight: number };
  primaryColor: string;
  secondaryColor: string;
  trailColor: string;
  description: string; // Used by procedural mocks & prompt helper
};

export type KartState = {
  id: string; // 'p1' | 'cpu1'..'cpu7' | 'boss'
  racerId: RacerId;
  isHuman: boolean;
  isRival: boolean;
  isBoss: boolean;
  x: number; // World 0..1024
  y: number; // World 0..1024
  z: number; // Height above floor (hop/jump/feather)
  vz: number;
  angle: number; // Radians
  speed: number;
  vx: number;
  vy: number;
  steerVisual: number;
  driftDir: -1 | 0 | 1;
  driftTimer: number;
  boostTimer: number;
  starTimer: number;
  spinTimer: number;
  shrinkTimer: number;
  invulnTimer: number;
  rescueTimer: number;
  lastSafe: { x: number; y: number; angle: number };
  coins: number; // 0..10
  heldItem: ItemType | null;
  rouletteTimer: number;
  lap: number; // 1..3
  checkpointIndex: number;
  raceProgress: number; // Continuous scalar for live 1st..8th sorting
  finished: boolean;
  finishTimeMs: number | null;
  rank: number; // 1..8
  points: number; // Grand Prix total
  wrongWayTimer: number;
  aiLaneOffset: number;
  bossAttackTimer: number;
  bossTelegraph: { type: 'slick' | 'd20_shell' | 'lane_wave'; timer: number } | null;
};

export type SplineWaypoint = {
  x: number;
  y: number;
  width: number;
  surfaceTag?: SurfaceType;
};

export type TrackDefinition = {
  id: TrackId;
  name: string;
  ownerId: RacerId;
  cup: CupId;
  laps: number;
  waypoints: readonly SplineWaypoint[];
  palette: {
    skyTop: string;
    skyBottom: string;
    horizonFar: string;
    horizonNear: string;
    road: string;
    curbA: string;
    curbB: string;
    offroadA: string;
    offroadB: string;
    isRainbow?: boolean;
  };
  itemBoxes: Array<{ x: number; y: number }>;
  coins: Array<{ x: number; y: number }>;
  props: Array<{ x: number; y: number; kind: string }>;
  hazards?: Array<{ kind: 'soccer_ball'; x1: number; y1: number; x2: number; y2: number; speed: number }>;
};

export type SaveData = {
  starterId: RacerId | null;
  unlockedRacers: RacerId[];
  clearedTracks: TrackId[];
  cupTrophies: Record<string, 'gold' | 'silver' | 'bronze' | null>; // key: `${cupId}_${cc}`
  bestTimesMs: Record<string, { lap: number; total: number }>; // key: `${trackId}_${cc}`
  bossDefeated: boolean;
  rainbow8KartUnlocked: boolean;
  unlockAllPartyMode: boolean;
  muted: boolean;
};
```

---

## 10. Critical Edge Cases to Enforce in Copilot Prompts

1. **Exact Mode 7 & Billboard camera math:** Both `mode7.ts` and `billboards.ts` must import the exact same `CAM_HEIGHT`, `CAM_DIST`, `HORIZON_Y`, and `FOCAL_LEN` constants so karts, coins, and props stay locked to the floor with zero sliding during turns.
2. **Reverse-lap prevention:** Divide each track spline into `N` sequential checkpoints (e.g., `16`). A crossing of the `finish` line only increments `lap` if the kart has passed at least `75%` of checkpoints in order (specifically including the final checkpoint before `finish`).
3. **Live rank sorting:** Compute `raceProgress = (lap - 1) * waypointCount + checkpointIndex + fractionToNextCheckpoint` so 1st–8th positions never flicker on tight hairpins.
4. **Safe void rescue:** Only update `kart.lastSafe` when `z === 0` and the surface underneath is `road` or `finish` (and not inside `rescueTimer`). Never save a point right over a `void` or `oil` tile.
5. **Red Shell waypoint homing:** Do not fly Red Shells straight through walls/infields. Steer them along the track's forward waypoint polyline until within `96 px` of the target racer ahead, then lock straight onto the target.
6. **Gentle CPU rubber-banding:** Keep races exciting without feeling cheated. Scale CPU target speed within `[0.92x, 1.06x]` based on distance to P1, and **disable** rubber-banding completely in the final `15%` of Lap 3 so fair leads stay safe.
7. **Boss telegraphs (Rainbow Road):** Kafladidristemarmaris must always display a clear `1.0 s` warning flash + audio cue before firing a Chaos Item, and leave at least one clean lane to dodge around it.
8. **Hotkeys & Gamepad safety:** Guard all keyboard shortcuts when typing in inputs, prevent `Space`/`Arrow` page scrolling, and poll `shared/gamepad.ts` with a `0.3` stick deadzone.

---

## 11. Phased Copilot Build Plan & Prompts

Feed Copilot **one phase at a time**, verify tests pass, and keep the diff small.

| Phase                                          | Scope                                                                                                                                                      | Done Criteria                                                                                                                                             |
| :--------------------------------------------- | :--------------------------------------------------------------------------------------------------------------------------------------------------------- | :-------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **1. Engine Core & Track Splines**             | `constants.ts`, `types.ts`, `prng.ts`, `physics.ts`, `tracks.ts` (spline rasterizer + `Bia's Pitch`), `simulation.ts`.                                     | Zero DOM imports. Unit tests verify checkpoint-gated laps, surface speed modifiers, drift mini-turbo, and 0-coin spin-out.                                |
| **2. Mode 7 Renderer & Controls**              | `mode7.ts` (`Uint32Array` scanline loop), `billboards.ts`, `canvasRenderer.ts`, `GameCanvas.tsx`, `TouchControls.tsx`, `Hud.tsx`.                          | Smooth 60 FPS driving on `Bia's Pitch`; billboards stay anchored to the floor with zero sliding during turns.                                             |
| **3. Sprite Pipeline, 10 Racers & 10 Courses** | `racers.ts`, all 10 courses in `tracks.ts`, `chroma.ts`, `spriteBank.ts`, `proceduralFallback.ts`, `scripts/generate-templates.ts`, `SpriteInspector.tsx`. | Every course renders cleanly with unique palettes, props, and surface gimmicks; dropping any PNG template swaps art cleanly.                              |
| **4. Items, Coins & Dog Officials**            | `items.ts` (all 8 items + roulette weights + shells + coin drops + void rescue), `shared/dogs.tsx` countdown/wrong-way/rescue overlays.                    | Unit tests cover all 8 items, wall bounces, Red Shell waypoint homing, and void rescue restoration.                                                       |
| **5. CPU AI, Progression & Boss**              | `ai.ts`, `ChooseRacer.tsx`, `CupSelect.tsx`, `Menus.tsx`, `useSaveStore.ts`.                                                                               | Full Grand Prix loop: pick starter -> recruit all 8 friends -> unlock & beat Rainbow Road -> unlock Kafladidristemarmaris; Time Trial & Single Race work. |
| **6. Audio, Polish & Hub Wiring**              | `soundEngine.ts` + `soundtrack.ts` (via `shared/music/`), register in `src/games.ts`, `vite.config.ts`, `README.md`, lint/typecheck/build.                 | All tests, Biome lint, TypeScript check, and production build pass cleanly on desktop and mobile/tablet viewports.                                        |

### Ready-to-Paste Copilot Prompts

#### Phase 1 — Engine Core & Track Splines

> Read `games/td-kart/td_kart_spec.md` (Sections 3, 7, 9, and 10). Create the headless Mode 7 kart racing engine under `games/td-kart/src/engine/` (`constants.ts`, `types.ts`, `prng.ts`, `physics.ts`, `tracks.ts`, `simulation.ts`) using strict TypeScript with zero React or DOM imports, plain English only. Run at `FIXED_DT = 1 / 60`. Implement:
>
> 1. Closed-loop spline rasterizer in `tracks.ts` converting waypoints `(x, y, width, surfaceTag)` into a `1024x1024` `Uint32Array` visual texture, a `128x128` surface grid (`8x8 px` cells), `16` sequential lap checkpoints, and smooth AI waypoints. Include `bias_pitch` (Bia's soccer pitch) as the starter course.
> 2. Kart physics: acceleration, braking, steering, hop/drift (`R`/`L`), drift mini-turbo (`1.2s` -> `0.45s` burst), coins (`0..10`, `+1.2%` top speed each), surface speed/grip modifiers (`road`, `offroad_light`, `offroad_heavy`, `ice`, `boost`, `oil`, `jump`, `wall`, `void`), weight-based bumps, and `0`-coin spin-out.
> 3. Checkpoint-gated lap counting, continuous `raceProgress` for live ranking, `wrongWayTimer`, and `lastSafe` caching for void rescue. Write Vitest unit tests verifying reverse-lap rejection, surface modifiers, drift mini-turbo, and `0`-coin spin-out.

#### Phase 2 — Mode 7 Renderer & Controls

> Read `games/td-kart/td_kart_spec.md` (Sections 3 and 10). Build `src/renderer/` (`mode7.ts`, `billboards.ts`, `canvasRenderer.ts`), `src/ui/GameCanvas.tsx`, `src/ui/TouchControls.tsx`, and `src/ui/Hud.tsx`.
>
> - Logical canvas `384x216` (`92px` sky parallax + `124px` Mode 7 floor). Render the floor into a single pre-allocated `ImageData(384, 124)` / `Uint32Array` buffer.
> - `billboards.ts` must project karts, items, coins, and props using the **exact same** `CAM_HEIGHT`, `CAM_DIST`, `HORIZON_Y`, and `FOCAL_LEN` constants, depth-sorted back-to-front.
> - `GameCanvas.tsx` runs the fixed `1/60s` accumulator loop (clamp raw `dt` to `0.05s`), binds SNES keyboard controls + `shared/gamepad.ts`, prevents `Space`/`Arrow` scroll, and emits throttled HUD snapshots.
> - `TouchControls.tsx` provides L/R steering, Drift, Brake, Item, and an **Auto-Gas** toggle (on by default), plus a portrait-phone rotate hint.
> - `Hud.tsx` displays rank, lap, coins, item slot, timer, and a crisp minimap derived from the track spline.

#### Phase 3 — Sprite Pipeline, 10 Racers & 10 Courses

> Read `games/td-kart/td_kart_spec.md` (Sections 5, 6, and 8).
>
> 1. Implement `src/engine/racers.ts` with all 10 racers (**Bia, Drica, Flaviane, Didigo, Kavis, Marcelo, Maris, AStephanie, Mariana, Kafladidristemarmaris**) including their exact stats, colors, trails, and visual descriptions (note: Bia is a 10-year-old girl with shoulder-length black hair and bangs, shorts, and a royal blue t-shirt with tiny stars).
> 2. Add all 10 signature courses to `src/engine/tracks.ts` with distinct palettes, props, and surface gimmicks (including Bia's rolling giant soccer balls, Flaviane's coffee slicks, Marcelo's split-route bridge, Maris's ice patches, AStephanie's void jump gaps, Mariana's lava pits, and `fliperama_prism` guardrail-free Rainbow Road).
> 3. Build `chroma.ts` (`#FF00FF` distance `< 35` removal), `spriteBank.ts`, `proceduralFallback.ts` (distinct recognizable mock silhouettes from behind!), `scripts/generate-templates.ts` (exports labeled `128x128` grid templates + `1024x1024` track layouts), and `src/ui/SpriteInspector.tsx`.

#### Phase 4 — Items, Coins & Dog Officials

> Read `games/td-kart/td_kart_spec.md` (Sections 3 and 7). Implement `src/engine/items.ts` with all 8 classic items (`coin`, `banana`, `green_shell`, `red_shell`, `feather`, `mushroom`, `star`, `lightning`), placement-weighted `1.2s` roulette, `4s` respawning item boxes, bouncing Green Shells (max `5` bounces), waypoint-homing Red Shells, forward/backward aiming, and `2`-coin drops on hit or rescue. Integrate `shared/dogs.tsx` (`shared/assets/dogs/dog-1..4.png`) as race officials for the `3-2-1-GO!` countdown traffic light, `"WRONG WAY!"` sign, and `1.3s` void/lava rescue line. Write Vitest unit tests covering all 8 items, wall bounces, Red Shell waypoint homing, and void rescue restoration.

#### Phase 5 — CPU AI, Progression & Boss Showdown

> Read `games/td-kart/td_kart_spec.md` (Sections 4 and 10). Implement `src/engine/ai.ts` with lane-following CPUs, hazard/off-road avoidance, item usage, and gentle rubber-banding (`[0.92x, 1.06x]`, disabled in the final `15%` of Lap 3). Implement **Kafladidristemarmaris** boss AI on Rainbow Road with `1.0s` telegraphed Chaos Items (coffee-mug slick, homing d20 shell, narrow elemental lane wave). Build `ChooseRacer.tsx` (first-launch "Who are you?" screen starting with 1 unlocked racer), `CupSelect.tsx` (3 Cups + locked/unlocked Rainbow Road), `Menus.tsx` (Title, Mode Select, Pause, Race Result with `"NEW RACER JOINED!"` banner, Podium, Reset Save, and "Unlock All" Party Mode toggle), and `useSaveStore.ts` (`localStorage`). Support Grand Prix (`9,6,3,1` points, Top 3 recruits rival), Boss Showdown (unlocks Kafladidristemarmaris + 8-kart Rainbow toggle), Single Race (with Equal Stats toggle), and Time Trial (3 Mushrooms, saved best lap/total times).

#### Phase 6 — Audio, Polish & Hub Wiring

> Add `src/audio/soundEngine.ts` (synthesized Web Audio SFX: engine hum pitch scaled by speed, hop, drift sparks, mini-turbo, item roulette ticks, shell throw/bounce, hit spin-out, coin chime, star jingle, countdown beeps, boss telegraph, and `M` mute toggle) and `src/audio/soundtrack.ts` using `shared/music/` (with faster tempo on Lap 3 and a special energetic theme for Rainbow Road). Add subtle VFX (drift sparks, elemental boost trails, dust puffs, screen shake on hit/lightning, rainbow tile color cycling on `fliperama_prism`). Register **TD Kart** in `src/games.ts`, `vite.config.ts`, and `README.md`. Do not commit yet; verify lint, typecheck, tests, and production build all pass.
