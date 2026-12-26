# Metralhados — Complete Build & Copilot Specification

> **How to use this file:** Drop this file into your repository (e.g., `games/metralhados/metralhados_spec.md`). Review the **Product Defaults** table in Section 2, adjust any checkbox you want to change, and feed the **Phased Copilot Prompts** in Section 12 to GitHub Copilot one phase at a time.

---

## 1. Project Overview

**Metralhados** is a fast, loud, pure 2D side-scrolling **run-and-gun** (*Sunset Riders* / *Metal Slug* / *Broforce* energy) built for the `td-fliperama` hub (`games/metralhados/`). The city is overrun by grotesque, hilarious mutant hybrids—everyday Brazilian objects fused with Brazilian animals—masterminded by **Yvolanda** (returning from *TD Fight*).

### Core Pillars

* **Zero Jumping, Maximum Juice:** Flat ground + **Dodge Dash** (with invincibility frames) + **Auto-Fire** + **Smart Auto-Aim**. Just **4 total inputs** so it feels native on an **Xbox controller**, **keyboard**, and **phone touchscreen**.
* **9 Playable Characters, 9 Signature Guns:** Every friend carries a classic, grounded run-and-gun firearm archetype with distinct damage, fire rate, range, and an arcade quirk. Pickups never overwrite your character's gun.
* **9-Stage Progressive Rescue Story:** Fight through 9 seamlessly connected stages (\~**90–120 seconds** each), rescuing one captured friend at the end of Stages 1–8 to unlock them immediately, culminating in a 3-phase rooftop showdown against **Yvolanda** in Stage 9.
* **Massive Hordes & Exaggerated Explosive Goo:** Tear through waves of popcorn swarmers and armored elites. Includes a **Standard / Exaggerated Goo** toggle (mirroring *TD Fight*'s exaggerated blood option) with color-coded splatter, flying cartoon gibs, chain explosions, and permanent floor stains—engineered with object pooling and an offscreen splat canvas to lock **60 FPS** even on phones.
* **16 Regular Mutants + 8 Mini-Bosses + Yvolanda:** Built around the lean **7 Core + 1 Stage-Exclusive** rule so every biome feels fresh without ballooning the art budget.

---

## 2. Product Defaults (Configure Before Coding)

Copilot should follow the checked `[x]` options unless you change them first.

| Decision | Default Choice | Alternatives |
| :--- | :--- | :--- |
| **Repo / Hub** | `[x]` **`td-fliperama`** (`games/metralhados/`) | `[ ]` Standalone app |
| **Language** | `[x]` **English UI**; playful **Portuguese enemy/stage names & flavor** | `[ ]` Full `shared/i18n.ts` EN/PT |
| **Starter Character** | `[x]` **Flaviane** (balanced Assault Rifle); Stages 1–8 unlock the other 8 | `[ ]` Pick any of 9 at start (Flaviane moves to their cage) |
| **Movement** | `[x]` **Flat Ground + Dodge Dash** (no jumping) | `[ ]` 3-lane street |
| **Firing & Aiming** | `[x]` **Auto-Fire + Smart Auto-Aim** (only fires when target is on screen & in range) | `[ ]` Manual hold-to-fire |
| **Goo / Gore Toggle** | `[x]` **Exaggerated Goo ON by default** (toggleable: Standard / Exaggerated) | `[ ]` Standard by default |
| **Player Health** | `[x]` **5 HP pips** + 1.0s invulnerability frames on hit + **2 starting Bombs** | `[ ]` 1-hit *Metal Slug* deaths |
| **Stage Length** | `[x]` **90–120 seconds** (Stages 1–8); **\~2:15–2:30** (Stage 9 finale) | *(Tunable in `stages.ts`)* |
| **Virtual Resolution** | `[x]` **`480x270`** crisp pixel/arcade canvas (16:9, scales cleanly) | *(Matches hub)* |
| **Tech Stack** | `[x]` **TypeScript + Vite + React + HTML5 Canvas 2D** (Vitest for engine tests) | *(Matches repo)* |
| **Persistence** | `[x]` **LocalStorage** (unlocked characters, cleared stages, best scores, goo mode, mute) | `[ ]` None |

---

## 3. Architecture & 60 FPS Horde Performance

Keep the entire combat simulation inside a **pure, headless, mutable TypeScript engine** driven by `requestAnimationFrame` with a fixed timestep (`1/60s`, clamped `dt <= 0.05s`). React only renders crisp menus, stage select, character select, and a lightweight HUD synced strictly when values change.

### The 4 Non-Negotiable 60 FPS Rules

1. **Zero React state in the combat loop:** Never store enemies, bullets, particles, or gibs in React state. Push minimal `HudSnapshot` updates only when HP, bombs, score, boss HP, or phase changes.
2. **Pre-allocated Object Pools:** Allocate fixed arrays at boot—zero runtime `new`/GC churn during massive chain explosions:
   * Enemies: **`80`** max active
   * Bullets (player + enemy): **`150`** max active
   * Flying particles & spinning gibs: **`400`** max active
   * Floating damage/callout pops: **`40`** max active
   * When a pool is full, silently recycle the oldest slot.
3. **One Persistent Offscreen "Splat Canvas":** The moment a goo droplet or bouncing gib comes to rest on the floor, **stamp it once** onto a scrolling/chunked offscreen `<canvas>` (e.g., two `1024x270` ring-buffer chunks covering the visible strip + behind the player) and immediately free the particle. Rendering thousands of permanent splatters costs **one `drawImage()` call**.
4. **Fast 1D Checks + Mobile Auto-Trim:** Reject ground bullet-vs-enemy collisions with `Math.abs(a.x - b.x)` first before checking `y` for fliers. On touch devices—or if rolling FPS drops below `45`—silently reduce *spawned particles per kill* by `30%` while keeping the **exact same enemy horde size**.

### Shared `td-fliperama` Modules to Reuse

* `shared/gamepad.ts` & `shared/useGamepadMenu.ts`
* `shared/music/` (`score.ts`, `synth.ts`, `midi.ts`)
* `shared/ui/` (`kit.tsx`, `controls.tsx`, `CalloutBurst.tsx`, `theme.css`)
* `shared/HubLink.tsx`
* `shared/assets/dogs/dog-1..4.png` *(optional: cheering in the Stage 9 ending screen)*

### Suggested Folder Structure

```text
games/metralhados/
├── assets/
│   ├── players/
│   │   └── <id>.png                    # 9 characters (64x64 or 4-col sheet: idle, run1, run2, dash)
│   ├── enemies/
│   │   └── <id>.png                    # 16 regular mutants + 8 mini-bosses (64x64 / 128x128)
│   ├── bosses/
│   │   └── yvolanda.png                # Yvolanda boss sheet (reusing/adapting TD Fight design)
│   └── fx/
│       └── gibs_4x4.png                # Eyeballs, bones, prongs, shards, leaves, flames
├── scripts/
│   └── generate-templates.ts           # Writes labeled #FF00FF templates
├── src/
│   ├── audio/
│   │   ├── soundEngine.ts              # Gunfire (9 profiles), squelch/pop, dash whoosh, bomb, boss alarm
│   │   └── soundtrack.ts               # Stage themes, boss rush, Yvolanda finale, rescue fanfare
│   ├── engine/
│   │   ├── constants.ts                # Pool sizes, world height, dash i-frames, goo multipliers
│   │   ├── types.ts                    # Strict TS types & discriminated unions
│   │   ├── prng.ts                     # Seeded mulberry32
│   │   ├── weapons.ts                  # 9 character profiles & weapon stats
│   │   ├── enemies.ts                  # 16 regular mutants (7 core + 9 stage-exclusive)
│   │   ├── bosses.ts                   # 8 stage mini-bosses + Yvolanda 3-phase spec
│   │   ├── stages.ts                   # 9-stage campaign (palettes, 5-beat timelines, unlocks)
│   │   ├── pools.ts                    # Generic fixed-size object pool
│   │   ├── gooSystem.ts                # Particle/gib physics + offscreen splat canvas stamping
│   │   └── gameEngine.ts               # Pure simulation tick, auto-aim, dash, waves, collisions
│   ├── renderer/
│   │   ├── chroma.ts                   # #FF00FF chroma-key helper
│   │   ├── spriteBank.ts               # Asset manifest & fallback flags
│   │   ├── proceduralFallback.ts       # Expressive vector/silhouette mocks for players & mutants
│   │   ├── backgroundRenderer.ts       # Multi-layer parallax backgrounds for all 9 biomes
│   │   └── gameCanvas.ts               # Main 480x270 renderer, splat buffer, shake, vignette
│   ├── state/
│   │   └── useSaveStore.ts             # LocalStorage persistence
│   ├── ui/
│   │   ├── TitleScreen.tsx             # Play, Stage Select, Goo Toggle, Settings
│   │   ├── CharacterSelect.tsx         # 9-slot grid (locked silhouettes + weapon stat bars)
│   │   ├── StageSelect.tsx             # 9-stage progressive map with rescue badges
│   │   ├── HudOverlay.tsx              # HP pips, Bombs, Score, Combo, Boss bar, "VAI →" arrow
│   │   ├── TouchControls.tsx           # Auto-shown on touch devices (←, →, DASH, BOMB)
│   │   ├── RescueCutscene.tsx          # Short comic banner when smashing a friend's cocoon
│   │   ├── PauseMenu.tsx               # Resume, Goo Toggle, Restart, Quit
│   │   └── SpriteInspector.tsx         # Preview & verify replaceable PNG sheets
│   ├── App.tsx
│   └── main.tsx
├── index.html
└── metralhados_spec.md
```

---

## 4. Controls, Auto-Aim & Combat Rules

### Unified 4-Input Control Scheme

| Action | Xbox Controller | Keyboard | Phone (Touch) |
| :--- | :--- | :--- | :--- |
| **Move Left / Right** | Left Stick or D-Pad | `A` / `D` or `←` / `→` | Two large `←` `→` buttons (bottom-left) |
| **Dodge Dash** | `A` or `B` | `Space` or `Shift` | Large `DASH` button (bottom-right) + optional double-tap |
| **Emergency Bomb** | `X` or `RB` | `E` or `K` | Smaller `BOMB` button above `DASH` |
| **Pause** | `Start` | `Escape` or `P` | Top-right pause icon |
| **Shoot** | **Automatic** | **Automatic** | **Automatic** |

### Dodge Dash (Replaces Jumping)

* **Duration:** `0.22s` burst of high speed in facing direction (or held movement direction).
* **Invincibility Frames (i-frames):** `0.26s` — lets players dash **cleanly through** rolling enemies, lunges, horizontal projectiles, and shielded fronts.
* **Cooldown:** `0.85s` base (`0.60s` for **Maris**). Show a crisp tiny refill arc/pip under the player's feet.

### Auto-Fire & Smart Auto-Aim

* **Only fire when a valid target is on screen AND inside weapon range.** Never waste slow rockets at empty air.
* **Target priority:** Nearest visible enemy (or supply crate if no enemy is closer) in the direction the player is facing; if none ahead, lock the nearest enemy behind and flip facing.
* **3 Visual Aim Angles:** Snap the character's gun barrel to **Straight (`0°`)**, **Diagonal-Up (`35°`)**, or **Straight-Up (`80°`)** for clean sprite readability while firing actual projectile vectors directly toward the target's hitbox center.

### Pickups (Dropped by Supply Crates)

* **Guaraná / Pastel:** Restores `+2 HP` (or `+500` score if full).
* **Overcharge:** `10s` of `+35%` fire rate and enlarged, glowing shots (keeps your signature gun!).
* **Emergency Bomb:** `+1 Bomb` (max 3). Clears all enemy bullets, deals massive screen-wide damage, and triggers an instant mega goo explosion.

---

## 5. The 9 Characters & Signature Guns

| \# | Character | Unlock | Gun Archetype | Theme / Visual | Dmg | Fire Rate | Range | Walk / Dash | Arcade Quirk |
| :---: | :--- | :--- | :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| **1** | **Flaviane** | Starter | **Assault Rifle** | Thermos/mug carbine firing hot bean tracers | Med | Fast (`6.5/s`) | Long (`340px`) | Std | Reliable all-rounder; zero spread, crisp knockback. |
| **2** | **Maris** | Stage 1 | **Dual SMGs** | Lightweight twin machine pistols | Low | Very Fast (`11/s`) | Med (`220px`) | **+20% spd, 0.60s dash** | Best mobility; melts swarms while weaving. |
| **3** | **Didigo** | Stage 2 | **Tri-Shotgun** | Pump shotgun with 3-prong *benjamin* muzzle | High *(3×)* | Slow–Med (`2.0/s`) | Short–Med (`185px`) | Std | Tight 3-pellet cone; deletes close-range hordes. |
| **4** | **Bia** | Stage 3 | **Grenade Launcher** | Heavy mortar firing bouncing soccer rounds | High *(splash)* | Slow (`1.4/s`) | Med (`270px`, arc) | Std | Shells bounce once along the floor before exploding (`52px` radius). |
| **5** | **Mariana** | Stage 4 | **Harpoon Sniper** | Dark bolt-action rifle firing steel spikes | Very High | Slow (`1.2/s`) | Full Screen (`480px`) | Std | **Ignores front shields & armor**; strong knockback. |
| **6** | **Marcelo** | Stage 5 | **Bazooka** | Military launcher firing chunky D20 rockets | Very High *(splash)* | Very Slow (`0.9/s`) | Very Long (`420px`) | `-8% spd` | Huge blast (`76px`); every **6th shot is a "Nat 20"** (2× dmg + breaks all armor). |
| **7** | **Drica** | Stage 6 | **Flamethrower** | Classic pyro pack belching orange-purple fire | Very High *(DOT)* | Stream (`14/s`) | Short (`145px`) | `+5% spd` | Ignites enemies (`2s` burn); flames pierce through entire close packs. |
| **8** | **AStephanie** | Stage 7 | **Burst Rifle** | Tactical carbine firing razor card flechettes | Med *(3-rnd)* | Fast burst (`2.8/s`) | Long (`360px`) | Std | Pinpoint 3-round bursts; extra accuracy against fast fliers. |
| **9** | **Kavis** | Stage 8 | **Piercing Rifle** | Amp-barreled rifle blasting tight sonic beams | Med–High | Med (`3.2/s`) | Full Screen (`480px`) | Std | **Pierces infinitely** through lined-up ground hordes. |

---

## 6. The 16 Regular Mutant Hybrids (Unique Object + Animal)

> **Design Rule:** Every mutant is a **living, organic hybrid** (no robots), with a bright **0.5s telegraph flash** before any lunge, roll, or sweeping projectile so players can reliably dash through it.

### A. Core Pool (7 Mutants — Appear Across Multiple Stages)

| ID | Name | Hybrid *(Object + Animal)* | Role / Behavior | HP / Defense | Goo Color & Gibs |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `piacava` | **Tamanduá-Piaçava** | *Vassoura de piaçava* + Anteater | **Popcorn Grunt.** Marches in; short dust-puff swipe when close. | Low (1–2 hits) | Lime green + broom bristles, eyeballs |
| `benjasapo` | **Benja-Sapo** | *Benjamin* (T-plug) + *Sapo-cururu* | **Hopping Zapper.** Hops in; plants prongs, fires slow 3-way spark. | Low | Electric cyan + brass prongs, sparks |
| `chineloquero` | **Chinelo-Quero** | *Chinelo* + *Quero-quero* | **Dive-Bomb Flier.** Flies high, swoops diagonally at player. | Very Low (1 hit) | Yellow-green + rubber soles, feathers |
| `tucachuveiro` | **Tucachuveiro** | *Chuveiro elétrico* + Toucan | **Perch Sniper.** Sits on background lampposts/beams; lobs spark arcs. | Med | Sky blue + wires, plastic shards |
| `tatubotijao` | **Tatu-Botijão** | *Botijão de gás* + *Tatu-bola* | **Rolling Bomb.** Curls when hit and rolls fast across lane. **Explodes on death, damaging nearby enemies!** | High + Curl Armor (50% dmg while rolled) | Fiery orange + dented shell bits |
| `jabutifiltro` | **Jabutifiltro** | *Filtro de barro* + *Jabuti* | **Shielded Turret.** Blocks front shots inside clay shell; sprays water jet. **Dash behind it!** | Very High + Front Shield | Soapy pink/white + terracotta shards |
| `capiqueijo` | **Capiqueijo** | *Pão de queijo* + Capybara | **Unbothered Splitter.** Strolls forward; pops into 2 tiny 1-HP bouncy cheese-puffs on death. | High, zero knockback | Melted orange cheese + dough puffs |

### B. Stage-Exclusive Pool (9 Mutants — 1 Per Stage)

| Stage | Name | Hybrid *(Object + Animal)* | Role / Behavior | HP / Defense | Goo Color & Gibs |
| :---: | :--- | :--- | :--- | :--- | :--- |
| **1** | **Cadeiramelo** | Plastic *cadeira de bar* + *Cachorro caramelo* | **Fast Lunge Rusher.** Sprints low and pounces across the screen (dash through). | Med (no knockback mid-lunge) | Amber/caramel + snapped white plastic legs |
| **2** | **Ventilobo** | *Ventilador de coluna* + *Lobo-guará* | **Gust Pusher.** Pauses and blasts a visible wind wave pushing the player backward. | Med | Pale teal + spinning fan blades, fur |
| **3** | **Pneu-Anta** | *Pneu velho* + *Anta* | **Rebound Charger.** Charges straight across and bounces once off the screen edge. | High | Dark tar-purple + rubber treads |
| **4** | **Desentupiranha** | *Desentupidor* + *Piranha* | **Sludge Ambush.** Pops up from bubbling foreground puddles with a fast bite. | Low–Med | Toxic neon green + suction cups, teeth |
| **5** | **Morcegarrafa** | *Garrafa térmica* + *Morcego* | **Ceiling Dripper.** Swoops across top, dropping vertical pools of hot coffee/goo. | Low–Med | Dark espresso brown + shattered glass |
| **6** | **Samambacuri** | Potted *samambaia* + *Sucuri* | **Hanging Whip.** Rustles above, drops to floor, and whips sideways. | Med–High (50% armor in pot) | Deep emerald + spinning fern leaves |
| **7** | **Fogão-Onça** | *Fogão velho* + *Onça-pintada* | **Burner Leaper.** Leaps in and leaves a brief burning ring on the floor (`2.5s`). | High | Bright magenta-orange + stove grates |
| **8** | **Jacaré-Caixa** | Blue *caixa d'água* + *Jacaré* | **Siege Elite.** Fires a sweeping low flood wave across the lane (must dash through). | Massive (2× dmg when mouth opens) | Electric cyan + blue plastic chunks |
| **9** | **Antena-Gavião** | *Antena parabólica* + *Gavião-real* | **Laser Diver.** Locks a red telegraph line on player, then dives fast diagonally. | Med | Violet-pink + bent metal dish, feathers |

---

## 7. The 9-Stage Campaign, Rescues & Bosses

### The 90–120 Second Stage Blueprint (Stages 1–8)

Every stage uses the same tight **5-beat pacing** (zero dead air):

1. **`0:00–0:25` Opening Push:** Walk right through warm-up popcorn waves; introduce the stage's exclusive mutant.
2. **`0:25–0:45` Ambush Lock #1:** Camera locks. Thick horde from **both sides**. Drops 1 supply crate, then flashes **`VAI →`**.
3. **`0:45–1:05` Escalation Sprint:** Push right into mixed squads (elites + fliers + rolling *Tatu-Botijões*).
4. **`1:05–1:25` Climax Horde Lock #2:** Biggest, messiest swarm right outside the boss gate + 1 final supply crate.
5. **`1:25–1:55` Stage Mini-Boss + Rescue:** Snappy 25–30s boss fight. Defeat it, smash the goo-cocoon, and watch the rescued friend celebrate!

### Stage Order, Story & Mini-Bosses

| \# | Stage | Palette | Story Beat | Mini-Boss *(25–30s)* | Rescues |
| :---: | :--- | :--- | :--- | :--- | :--- |
| **1** | **The Street** *(A Rua)* | Warm daylight, terracotta | Outbreak erupts; push toward the wrecked store. | **O Boteco-Tatu** — Giant rolling bar-table armadillo that drops mini *Cadeiramelos*. | **Maris** |
| **2** | **Department Store** *(O Lojão)* | Bright fluorescent, red/blue | Household goods mutate off the shelves; push to back exit. | **Mega-Carrinhão** — Mutant shopping-cart boar charging lane-to-lane, tossing exploding blenders. | **Didigo** |
| **3** | **Parking Structure** *(O Estacionamento)* | Cold concrete, amber lights | Blast past wrecked cars until a mutant cracks open a storm drain. | **Kombi-Tamanduá** — Hulking rusted van-anteater firing bouncing hubcaps and sweeping exhaust waves. | **Bia** |
| **4** | **Sewage** *(O Esgoto)* | Neon-green sludge, rusty brick | Drop underground and follow the river of mutant goo upstream. | **Rei Sabugo-Sapo** — Bloated sewer toad spitting 3-way sludge arcs and summoning *Desentupiranhas*. | **Mariana** |
| **5** | **Cave** *(A Caverna)* | Deep indigo, glowing cyan | Enter the subterranean cavern where the goo pooled into a nest. | **Estalactite-Jacaré** — Crystal-backed gator slamming the ground to drop telegraphed falling rocks. | **Marcelo** |
| **6** | **The Wood** *(A Mata)* | Dark emerald, misty twilight | Burst into the *mata*, following pulsing power cables through trees. | **Mãe Samambacuri** — Colossal potted anaconda-fern sweeping left/right vine waves. | **Drica** |
| **7** | **The Junkyard** *(O Ferro-Velho)* | Fiery sunset rust, scrap | Reach Yvolanda's harvesting ground of crushed cars and *botijões*. | **Caldeirão-Onça** — Armored furnace-jaguar firing slow blue-flame rings you dash through. | **AStephanie** |
| **8** | **The Goo Factory** *(A Fábrica)* | Pitch steel, magenta vats | Breach the plant mixing objects & animals; ride freight elevator up. | **O Liqüidificador** — Giant mutated industrial blender-crab creating brief suction pulls + goo bursts. | **Kavis** |
| **9** | **Yvolanda's Tower** *(A Torre)* | Midnight storm, lightning | Sprint across the rooftop citadel into the final showdown. | **YVOLANDA** *(3-phase finale, \~60–75s)* | **City Saved!** |

### Final Boss: Yvolanda (Stage 9 — 3 Phases)

* **Phase 1 — The Showdown (100%–65% HP):** Paces the right side, firing glowing horizontal *TD Fight*-style energy waves (dash through) and tossing goo-capsules that hatch into 1-HP popcorn grunts.
* **Phase 2 — Overdrive / Horde Call (65%–30% HP):** Performs fast telegraphed cross-screen dashes, drops vertical lightning/goo pillars (stand in safe gaps), and opens grates rolling *Tatu-Botijões* from both sides—detonate them near her for bonus damage!
* **Phase 3 — Meltdown (30%–0% HP):** Vats shatter, Yvolanda glows, and attacks accelerate into rapid alternating dash checks. At `0 HP`, trigger a slow-motion **mega cartoon goo explosion** that launches her comically into the night sky.

---

## 8. Exaggerated Goo & Game Juice Spec

| Effect | Standard Mode | Exaggerated Goo Mode |
| :--- | :--- | :--- |
| **Splatter drops per kill** | `4–6` | `16–24` (arcing fountain sprays) |
| **Bouncing gibs per kill** | `2–3` | `8–14` (eyeballs, bones, object shards) |
| **Floor splats** | Fade out after `2s` | **Permanent** (stamped to offscreen splat canvas) |
| **Screen-edge goo vignette** | Off | Brief translucent splash on 5+ multi-kill |
| **Hit-stop (impact freeze)** | `1 frame` on elite kill | `2 frames` on elite kill, `4 frames` on boss/chain blast |
| **Screen shake** | Subtle | Punchy directional shake (clamped so it stays readable) |

---

## 9. Replaceable Sprite Pipeline (`#FF00FF`)

* **Chroma-key:** Solid `#FF00FF` background stripped automatically by `chroma.ts` (Euclidean RGB distance `< 35` when corner `(0, 0)` is magenta).
* **Minimal frames needed:** Only **4 frames** per player (`idle`, `run1`, `run2`, `dash`) and **2–3 frames** per enemy (`move1`, `move2`, `attack`). The renderer adds procedural squash-and-stretch, lunge recoil, and white hit-flash.
* **Procedural Fallbacks:** If any PNG is missing, `proceduralFallback.ts` draws a bold, color-coded silhouette with eyes, weapon silhouette, and readable telegraph outline so the full 9-stage game is 100% playable on Day 1.

---

## 10. Core TypeScript Data Models

```ts
// games/metralhados/src/engine/types.ts

export type CharacterId =
  | 'flaviane' | 'maris' | 'didigo' | 'bia' | 'mariana'
  | 'marcelo' | 'drica' | 'astephanie' | 'kavis';

export type ScreenPhase =
  | 'title' | 'character_select' | 'stage_select' | 'playing'
  | 'paused' | 'rescue' | 'stage_clear' | 'game_over' | 'victory'
  | 'sprite_inspector';

export type WeaponSpec = {
  id: CharacterId;
  name: string;
  gunName: string;
  damage: number;
  fireRate: number;        // shots/sec
  range: number;           // px (max 480)
  projectileSpeed: number;
  pellets: number;         // 3 for Didigo
  spreadDeg: number;
  burstCount?: number;     // 3 for AStephanie
  splashRadius?: number;   // Bia, Marcelo
  bounces?: number;        // Bia
  piercing?: boolean;      // Kavis, Drica
  armorPiercing?: boolean; // Mariana
  burnDps?: number;        // Drica
  critEveryN?: number;     // Marcelo (6 = Nat 20)
  moveSpeedMult: number;
  dashCooldown: number;
  color: string;
};

export type EnemySpec = {
  id: string;
  name: string;
  hp: number;
  speed: number;
  damage: number;
  width: number;
  height: number;
  isFlier?: boolean;
  isBoss?: boolean;
  behavior:
    | 'grunt' | 'hopper' | 'diver' | 'perch' | 'roller_bomb'
    | 'shield_turret' | 'splitter' | 'rusher' | 'pusher'
    | 'rebound' | 'puddle' | 'dripper' | 'hanger' | 'burner'
    | 'flood' | 'laser_diver' | 'mini_boss' | 'yvolanda';
  gooColor: string;
  gibKinds: string[];
  score: number;
};

export type Particle = {
  active: boolean;
  kind: 'goo' | 'gib' | 'spark' | 'smoke' | 'flame';
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  rotation: number;
  vRot: number;
  color: string;
  life: number;
  maxLife: number;
  bouncesLeft: number;
  stampOnRest: boolean;
};

export type HudSnapshot = {
  hp: number;
  maxHp: number;
  bombs: number;
  score: number;
  combo: number;
  stageIndex: number;      // 0..8
  stageName: string;
  elapsedSec: number;
  locked: boolean;
  showGoArrow: boolean;
  overchargeSec: number;
  dashReadyRatio: number;  // 0..1
  bossName: string | null;
  bossHpRatio: number;     // 0..1
};

export type SaveData = {
  unlockedCharacters: CharacterId[];
  selectedCharacter: CharacterId;
  highestUnlockedStage: number; // 0..8
  clearedStages: number[];
  bestScores: Record<number, number>;
  exaggeratedGoo: boolean;
  muted: boolean;
  endlessUnlocked: boolean;
};
```

---

## 11. Critical Edge Cases to Enforce

1. **No phantom firing:** Auto-fire MUST remain silent when zero enemies or crates are both inside the camera viewport AND within `weapon.range`.
2. **Dash fairness:** Grant `0.26s` of i-frames even though dash movement lasts `0.22s`, so dashing through a wide boss or *Tatu-Botijão* never clips the player on the final frame.
3. **Ambush lock bounds:** Clamp both the player and all active enemies strictly inside `[cameraX + 12, cameraX + 468]` during ambush locks and boss fights so no enemy gets stuck off-screen soft-locking the wave.
4. **Chain-explosion recursion cap:** When a *Tatu-Botijão* explodes and kills another *Tatu-Botijão*, stagger the second explosion by `0.06s` (and cap hit-stop) so it feels awesome and never freezes the loop.
5. **Rescue unlock idempotency:** Replaying an already-cleared stage should still show a quick celebration, award score, and never duplicate a character ID in `unlockedCharacters`.
6. **Touch vs. Desktop:** Only render `TouchControls.tsx` on coarse-pointer / touch devices (`window.matchMedia('(pointer: coarse)')` or first `touchstart`).

---

## 12. Ready-to-Paste Phased Copilot Prompts

#### Phase 1 — Headless Engine, Pools, 9 Weapons & 16 Mutants

> Read `games/metralhados/metralhados_spec.md` (Sections 3, 4, 5, 6, 10, and 11). Create the headless simulation under `games/metralhados/src/engine/` (`constants.ts`, `types.ts`, `prng.ts`, `pools.ts`, `weapons.ts`, `enemies.ts`, `bosses.ts`, `stages.ts`, `gooSystem.ts`, `gameEngine.ts`) with strict TypeScript and zero React imports. Implement fixed-size object pools (`80` enemies, `150` bullets, `400` particles/gibs). Populate all **9 characters/weapons**, all **16 regular mutants** (7 core + 9 stage-exclusive), the **8 stage mini-bosses**, and **Yvolanda**'s 3-phase boss fight. Implement flat-ground movement (no jumping), **Dodge Dash** with `0.26s` i-frames, **Auto-Fire + Smart Auto-Aim** (only firing at visible targets in range), **Emergency Bombs**, staggered *Tatu-Botijão* chain explosions, and the 9-stage 5-beat campaign timeline (`90–120s` per stage). Write Vitest tests covering pool recycling, auto-aim range gating, dash i-frames, Nat-20 crits, armor piercing, and stage unlock progression.

#### Phase 2 — 60 FPS Canvas Renderer, Exaggerated Goo & Sprite Pipeline

> Read `games/metralhados/metralhados_spec.md` (Sections 3, 8, and 9). Build `src/renderer/` (`chroma.ts`, `spriteBank.ts`, `proceduralFallback.ts`, `backgroundRenderer.ts`, `gameCanvas.ts`), `scripts/generate-templates.ts`, and `src/ui/SpriteInspector.tsx`. Implement the `480x270` Canvas renderer with the **persistent offscreen splat canvas** (stamping resting goo drops and gibs permanently when `exaggeratedGoo` is enabled, and fading them in Standard mode), directional screen shake, hit-stop, white hit-flash, screen-edge goo splash on 5+ multi-kills, and mobile auto-trim if rolling FPS drops below `45`. Add distinct multi-layer parallax backgrounds for all **9 stages** (Street, Department Store, Parking Structure, Sewage, Cave, The Wood, Junkyard, Goo Factory, Yvolanda's Tower) and expressive procedural fallbacks for any missing PNG sprite.

#### Phase 3 — UI, Progressive Rescue Flow & Unified Controls

> Read `games/metralhados/metralhados_spec.md` (Sections 2, 4, and 7). Build `src/state/useSaveStore.ts` (persisting unlocked characters starting with Flaviane, stage progress, `exaggeratedGoo` toggle, best scores, mute) and all UI components under `src/ui/`: `TitleScreen.tsx`, `CharacterSelect.tsx` (9-slot grid with stat bars), `StageSelect.tsx` (9-stage map), `HudOverlay.tsx` (synced only on `HudSnapshot` changes, with flashing `VAI →` arrow and boss bar), `TouchControls.tsx` (auto-shown on touch devices with `←`, `→`, `DASH`, `BOMB` + optional double-tap dash), `RescueCutscene.tsx`, and `PauseMenu.tsx` (including live `Exaggerated Goo` toggle). Wire **Xbox controller** (`shared/gamepad.ts` & `shared/useGamepadMenu.ts`), **keyboard**, and **touchscreen** inputs seamlessly.

#### Phase 4 — Audio, Polish & `td-fliperama` Hub Wiring

> Add `src/audio/soundEngine.ts` (Web Audio SFX: 9 distinct gun profiles, wet cartoon squelch/pop, dash whoosh, bomb blast, overcharge pickup, boss alarm, rescue fanfare; `M` mute toggle) and `src/audio/soundtrack.ts` using `shared/music/` (street/store/underground/factory/boss/Yvolanda finale loops). Add an "Unlock All Characters & Stages (Party Mode)" toggle in settings, portrait/landscape phone layout polish, and register **Metralhados** in `src/games.ts`, `vite.config.ts`, and `README.md`. Do not commit yet; verify lint, typecheck, tests, and production build all pass.