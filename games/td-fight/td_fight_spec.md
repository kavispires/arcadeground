# TD Fight — Complete Build & Copilot Specification

> **TD Fliperama note.** This game lives in TD Fliperama (not Replayground) and deviates from the spec below where noted:
> - **Key art.** `public/td-fight/poster.jpg` is TD Fight's square poster, used as the full-screen title background and on its hub card.
> - **Languages.** English and Brazilian Portuguese, picked with the flags on the TD Fliperama hub. All menus, help, fighter move and power names, quips and stage names are translated (`src/i18n/`); fight callouts such as FIGHT!, ROUND 1 and combo counters stay English, as does arena lettering.
> - **Controls help.** How to play and the pause menu show only the controller picked on the hub (keyboard, Xbox or touch, via `useControls()`); touch names the on-screen buttons.
> - **Demo.** The title's **Demo** button starts a CPU vs CPU Quick Match (Normal) between random unlocked fighters on a random arena stage. It records nothing and hides the pause button and end-of-match menu; any key, tap or pad button (or 3 s after the match) returns to the title.
> - **Debug tools.** Localhost and `?debug=true` enable the Sprites screen, **Unlock all fighters** and Practice special hotkeys. This is a convenience gate, not authentication.
> - **Single-player only.** Arcade ladder, Quick Match vs CPU and Practice. Quick Match and Practice unlock after you recruit your first additional fighter in Arcade. On localhost or with `?debug=true`, "Unlock all fighters" also opens both modes and lets you challenge Kafladidristemarmaris and Yvolanda in Quick Match without clearing Arcade. Neither is playable.
> - **Practice special hotkeys (debug only).** In Practice on localhost or with `?debug=true`, keys **1–4** perform the selected fighter's four specials in the order listed in the toolbar. Each key plays that special's real arrow and attack inputs; healing specials first get the missing HP and Run meter they need.
> - **CPU vs CPU demo.** Quick Match has a Player 1 choice: **You** or **CPU (demo)**. In the demo both fighters use the selected CPU difficulty; Yvolanda is unavailable because the CPU only pilots fighters. Demo matches never unlock fighters or count as Arcade clears.
> - **Fighter switching in Arcade.** After each ladder win, the next Ladder Intro lets you swap to any unlocked fighter (click a portrait or press ← / →). The ladder itself stays the same.
> - Keyboard: WASD or Arrows to move, U/I/J/K for LP/HP/LK/HK, O or Space to block, L or Shift to run; one gamepad (SNES MK3 layout). Touch overlay on phones in landscape.
> - The fighter grid starts with your original fighter, then shows earned recruits in unlock order and locked fighters in their upcoming Arcade order. The ladder follows that grid, skips the fighter you select, and visits each rival's home stage before Kafladidristemarmaris in Amethyst Sanctum and Yvolanda on Cosmic Mindscape. The fusion rival borrows one special from each of the original eight friends (not Bia) and has a cinematic reveal before round one. Home stages: Kavis's karaoke bar, Flaviane's café, Marcelo's RPG game room, Mariana's beach, Didigo's lab, Drica's pumpkin hollow, AStephanie's dollar store, Maris's Pilates loft and Bia's floodlit soccer pitch. Quick Match and Practice also offer the 4 generic arenas and 4 extra stages (Canopy Groove, Tidal Harbor, Blackthorn Ruins, Amethyst Sanctum).
> - Original synth music: a menu theme plus one fast loop per arena (160–188 BPM, the boss fastest). Each 16-bar loop builds from groove to 16th-note hats, arpeggios and a final key lift. Music ducks in the pause menu and follows the sound toggle. Menus click, confirm and go back with their own sounds; pausing, resuming and starting a fight have stingers. Export the scores with `yarn midi:td-fight <output-directory>`.
> - **Settings** is available from the title and pause menus. It saves music and effects volume, mute (also toggled with M), an opt-in Exaggerated blood effect and **Easy specials**. Blood is cosmetic and off by default. Easy specials (off by default, player 1 only, can be switched mid-fight from the pause menu) fire a button's special on three quick taps of that button (each within 22 frames of the last); the third tap cancels a grounded normal, and the motions keep working. Move lists show `LP LP LP` instead of the motion while it is on.
> - **Dog cameos.** When a combo reaches its third hit, a random one of the group's four dogs (never the same one twice in a row) pops in from a bottom corner, barks on the effects channel and leaves. Cameos have a 3-second cooldown, freeze while paused and are purely cosmetic. Photos go in `shared/assets/dogs/` (see the README there); placeholders are drawn until then.
> - Rules the spec left open: no throw escape; time-over goes to the higher HP percentage (a tie is a draw); the boss fight is a single round; dial-a-combo links that can still continue push back only lightly so 4-hit combos stay in range.
> - **Bia (ninth fighter).** Speedster · Hyper Striker: 90 HP and the fastest walk (×1.25). Hyper Sprint (→ → + LP, projectile-proof dash), Power Shot (↓ → + LK, bouncing soccer ball), Flying Header (→ ↓ + HP, rising anti-air) and Lightning Dribble (← → → + HK, zips beside the rival and leaves them dazed). She is a starting choice and a recruit like everyone else, but not part of the fusion.
> - **Roster rework.** Each playable fighter has four specials: three two-tap commands and one three-tap command. Use the first roster table in Section 6; the original roster and build plan are historical.
> - **Boss hearts.** Kicks only: kicks deal full damage (jump kicks ×1.35) and punches deal none, just a clink and the hint (the spec's 20% punch chip is dropped). A kick that lands knocks a heart loose that falls to the floor; walking into it heals 6 HP (up to max). One heart at a time, a 4-second cooldown between drops, and it vanishes after 8 seconds (blinking at the end). The HUD reads "kicks only!" (PT: "somente bicudos!") and the punch hint pops "KICK IT!" (PT: "CHUTA!").
> - **4:3 arena.** The logical view is `360 × 270` (not `480 × 270`), so fighters look bigger on phones; the camera shows less of the 800-wide stage. `MAX_FIGHTER_DIST` is `280` (40 px margin each side), Maris's Ring Toss turns back after about 190 px, and win banners longer than 18 characters (the fusion's name) use a smaller font. On landscape phones the touch pause button sits in the top-left corner.
> - `yarn templates:td-fight` generates the Sprite Inspector downloads: the humanoid sheet, a single centered sprite reference for Yvolanda and his 2×2 expressions sheet. Save the finished boss art as `games/td-fight/assets/boss/expressions.png` (four 256×256 faces: normal, evil, hurt, defeated) or, for one face only, `games/td-fight/assets/boss/head.png`.
> - **Boss expressions.** `expressions.png` wins over `head.png`, which wins over the vector head. Normal while he floats in phases 1–2; evil while winding up or attacking and for all of phase 3; hurt for 24 frames after a kick lands and while dizzy; defeated on K.O.

> **How to use this file:** Drop this file into your repository (e.g., `docs/TD_FIGHT_SPEC.md` or `games/td-fight/td_fight_spec.md`). Review the **Product Defaults** table in Section 2, tweak any checkbox or fighter power you want to change, and feed the **Phased Copilot Prompts** in Section 13 to GitHub Copilot one phase at a time.

---

## 1. Project Overview

**TD Fight** is a 2.5D retro arcade fighting game inspired by _Street Fighter II_ (strict 2D fighting plane with layered 2.5D parallax backgrounds and a perspective-scrolling floor) and _Mortal Kombat 3_ (accessible Super Nintendo controls, dedicated Block button, Run meter, tap-tap directional specials, and dial-a-combos).

The game stars a roster of real-life friends, starting with **8 humanoid fighters** (with the architecture prepped for **4 dogs and 1 eight-year-old girl** in a future v2 update).

### Core Goals

- **SNES-first controls:** Authentic _Mortal Kombat 3_ 6-button layout (`Y/X/B/A` + `L/R`) supporting USB/Bluetooth gamepads, shared keyboard, and responsive touch overlays.
- **AI-friendly sprite pipeline:** Copilot generates crisp, color-coded mannequin mock sprite sheets on a locked 16-frame grid (`4` columns by `4` rows). Later, you feed those templates plus a reference photo of each friend into an image generator and drop the finished PNGs straight into the repo with **zero code changes**.
- **Recruit-as-you-beat progression:** On first launch, you pick your own name from the 8 fighters. You start with **only that fighter unlocked**. Defeating each opponent in Arcade Ladder recruits them into your playable roster.
- **Unique Final Boss:** A **Giant Floating Head** that glides and swoops around the arena and must be **kicked** to defeat, with multi-phase attack patterns and its own drop-in PNG face.
- **Pure, headless engine:** Fixed $60\text{ Hz}$ TypeScript simulation with zero React or DOM imports, paired with an HTML5 Canvas 2D renderer.

---

## 2. Product Defaults (Configure Before Coding)

Sensible defaults are pre-selected below for items not explicitly pinned down yet. **Copilot should follow the checked `[x]` options** unless you change them first.

| Decision             | Default Choice                                                                                        | Alternatives                                     |
| :------------------- | :---------------------------------------------------------------------------------------------------- | :----------------------------------------------- |
| **Repo / Hub**       | `[x]` **Replayground** (`games/td-fight/`, English-only)                                              | `[ ]` Standalone app                             |
| **"2.5D" meaning**   | `[x]` **2D gameplay + 2.5D visuals** (parallax layers, perspective floor, ground shadows)             | `[ ]` True Z-axis belt-scroller                  |
| **Game modes (v1)**  | `[x]` **1P Arcade Ladder, Local 2P Versus, 1P vs. AI Quick Match, Practice**                          | `[ ]` 1P Arcade only _(no online netcode in v1)_ |
| **Tone & finishers** | `[x]` **Cartoon / slapstick** (dizzy stars, dramatic faints, goofy _Friendship_-style poses, no gore) | `[ ]` Retro arcade blood                         |
| **Target art style** | `[x]` **Crisp stylized 2D comic / 16-bit hybrid** (`128x128` per frame, nearest/clean scaling)        | `[ ]` Strict low-res pixel art                   |
| **Match format**     | `[x]` **Best of 3 rounds** (first to 2 KOs), `99 s` timer                                             | `[ ]` Best of 1                                  |
| **Boss kick rule**   | `[x]` **Kicks deal 100% damage**; punches deal `20%` chip with a metallic _clink_ & "KICK IT!" hint   | `[ ]` Punches deal `0%` damage                   |
| **Final Boss name**  | `[x]` **Yvolanda**                                                                                    | _(Defined in `boss.ts`)_                         |
| **Tech stack**       | `[x]` **TypeScript + Vite + React + HTML5 Canvas 2D** (Vitest for engine tests)                       | _(Adapt to hub stack)_                           |
| **Persistence**      | `[x]` **LocalStorage** (selected player identity, unlocked fighters, arcade wins, mute)               | `[ ]` None                                       |

---

## 3. Architecture & Coordinate System

Keep the entire combat simulation inside a **pure, headless TypeScript engine** with zero React or DOM imports. React renders only menus, character select, overlays, and the HUD from a throttled `HudSnapshot` pushed when values change.

### Logical Canvas & Camera

- **Logical canvas:** `480` by `270` (`16:9` retro widescreen, scaled responsively to fill desktop/tablet/landscape-phone viewports; portrait phones show a letterboxed view with a "rotate your phone" hint).
- **Stage world width:** `800 px` (fighters can walk from `x = 40` to `x = 760`).
- **Floor plane:** `FLOOR_Y = 236` (all grounded fighters anchor their feet here).
- **Dynamic camera:** Tracks the horizontal midpoint between P1 and P2 (clamped to stage bounds), smoothly interpolating `cameraX`. Enforce a **max separation** (`MAX_FIGHTER_DIST = 400 px`) so neither fighter can walk off-screen.
- **Fixed timestep:** Strict `FIXED_DT = 1 / 60` (`16.6667 ms`) with an accumulator inside `requestAnimationFrame`. Clamp incoming raw frame delta to `Math.min(rawDt, 0.05)`.

### Suggested Folder Structure

```text
games/td-fight/
├── assets/
│   ├── fighters/
│   │   ├── _template/
│   │   │   └── humanoid_template_4x4.png   # Generated mock guide for AI image tools
│   │   ├── kavis/sheet.png                 # Optional drop-in AI sprite (falls back to mock!)
│   │   ├── flaviane/sheet.png
│   │   └── ...                             # One folder per fighter
│   └── boss/
│       └── head.png                        # Optional drop-in face PNG (falls back to mock!)
├── scripts/
│   └── generate-templates.ts               # Node/Canvas script to export downloadable template PNGs
├── src/
│   ├── engine/
│   │   ├── constants.ts        # Gravity, speeds, damage, hitstop, input buffer window
│   │   ├── types.ts            # All strict TS interfaces & unions
│   │   ├── prng.ts             # Seeded mulberry32 PRNG (for AI decisions & particles)
│   │   ├── inputBuffer.ts      # Directional history for two- and three-tap specials
│   │   ├── moves.ts            # Shared core normals + dial-a-combo definitions
│   │   ├── fighters.ts         # All 8 fighters (stats, palettes, specials, victory text)
│   │   ├── boss.ts             # Giant Floating Head state machine & 3-phase AI
│   │   ├── combat.ts           # Hitbox/hurtbox/pushbox checks, damage, block, knockback
│   │   ├── ai.ts               # 1P fighter AI (scales difficulty across Arcade Ladder)
│   │   ├── stages.ts           # 4 starter stages + Boss Arena parallax definitions
│   │   └── simulation.ts       # Pure stepSimulation(state, p1Input, p2Input)
│   ├── renderer/
│   │   ├── spriteLoader.ts     # Loads assets/fighters/<id>/sheet.png or draws procedural mock
│   │   ├── mockMannequin.ts    # Draws color-coded mannequin poses + fighter hair/skin/colors
│   │   ├── stageRenderer.ts    # 2.5D parallax layers + perspective floor + ground shadows
│   │   ├── canvasRenderer.ts   # Layered draw pipeline (stage -> fighters -> projectiles -> FX)
│   │   └── vfx.ts              # Smear arcs, hit sparks, dizzy stars, screen shake, flash
│   ├── audio/
│   │   └── soundEngine.ts      # Synthesized Web Audio SFX (whoosh, punch, kick, clink, KO)
│   ├── ui/
│   │   ├── GameCanvas.tsx      # rAF loop, Gamepad API polling, keyboard/touch listeners
│   │   ├── FightHud.tsx        # Health bars, Run meters, round pips, timer, combo counter
│   │   ├── TouchControls.tsx   # SNES-style on-screen D-pad + Y/X/B/A/L/R for mobile/tablet
│   │   ├── NameSelect.tsx      # First-time "Who are you?" screen (picks starting fighter)
│   │   ├── CharacterSelect.tsx # 8-slot grid (locked silhouettes + unlocked portraits)
│   │   ├── SpriteInspector.tsx # Dev/creator tool to preview any 4x4 sheet frame-by-frame
│   │   └── Menus.tsx           # Title, Mode Select, Ladder Intro, Pause, Victory, Unlock modal
│   └── td_fight_spec.md
```

---

## 4. Controls (SNES _Mortal Kombat 3_ Layout)

Using the classic SNES _Mortal Kombat 3_ layout gives players an immediately readable 4-face + 2-shoulder scheme with a **dedicated Block button** (no confusing "hold back to block") and a **Run** button.

| Action                   | SNES / Gamepad         | Keyboard (1P Solo / Shared)   | Keyboard (2P Shared)  |
| :----------------------- | :--------------------- | :---------------------------- | :-------------------- |
| **Move / Jump / Crouch** | D-Pad / Left Stick     | `W A S D` _(or Arrows in 1P)_ | `Arrow Keys`          |
| **Low Punch (LP)**       | `Y` (West / Square)    | `U`                           | `Numpad 4` _(or `J`)_ |
| **High Punch (HP)**      | `X` (North / Triangle) | `I`                           | `Numpad 5` _(or `K`)_ |
| **Low Kick (LK)**        | `B` (South / Cross)    | `J`                           | `Numpad 1` _(or `N`)_ |
| **High Kick (HK)**       | `A` (East / Circle)    | `K`                           | `Numpad 2` _(or `M`)_ |
| **Block**                | `R` (Right Shoulder)   | `O` _(or `Space`)_            | `Numpad 6` _(or `L`)_ |
| **Run**                  | `L` (Left Shoulder)    | `L` _(or `Shift`)_            | `Numpad 3` _(or `;`)_ |
| **Pause / Confirm**      | `Start`                | `Enter` / `Escape`            | `Enter`               |

_(Guard all global hotkeys when an `<input>` or `<textarea>` is focused. Poll `navigator.getGamepads()` each tick with a `0.35` stick deadzone.)_

### Input Semantics

- **Facing-relative directions:** In move notation, `F` = **Forward** (toward opponent) and `B` = **Back** (away from opponent). Automatically flip `Left`/`Right` based on `fighter.facing`.
- **Directional specials (no quarter-circles):** Tap the move's two or three directions in order, then press the attack button. The first tap must be within 18 frames (`0.30 s`) for two-tap moves or 30 frames (`0.50 s`) for three-tap moves; the final tap must be within 18 frames of the attack.
- **Dedicated Block:** Hold `Block` to block standing (blocks highs, mids, and jumping attacks) or `Down + Block` to block crouching (blocks lows and mids). Blocked specials deal `15%` **chip damage**; blocked normals deal `0%` chip.
- **Run Meter:** Hold `Run + Forward` to sprint toward the opponent. Drains the fighter's Run bar (`0..100`); refills automatically when not running or performing dial-a-combos.

---

## 5. Core Combat & Frame-Data Mechanics

### Fighter State Machine

`idle` | `walk_f` | `walk_b` | `run` | `crouch` | `jump` | `block_stand` | `block_crouch` | `attack` | `special` | `hitstun` | `blockstun` | `knockdown` | `wakeup` | `ko` | `victory`

### Collision Boxes (Per Fighter)

Every fighter has three simple axis-aligned bounding boxes (AABBs) positioned relative to `(x, y)` (feet center):

1. **Pushbox:** Prevents fighters from walking through each other (disabled only during teleport/blink specials or when jumping cleanly over the opponent's head).
2. **Hurtbox:** Where the fighter can be hit (shrinks vertically while crouching).
3. **Hitbox:** Active only during the `active` frames of an attack. Each move hits a given target **at most once** per activation (`hasHit: boolean`).

### Game Feel (The Secret to Lean Sprite Sheets)

Because each fighter uses only **16 key poses**, code-driven juice makes combat feel snappy and heavy:

- **Hitstop (freeze frames):** Pause _only_ the attacker and defender for `3` frames (light), `5` frames (heavy), or `8` frames (uppercut / sweep / special / KO) on impact.
- **Screen shake:** Brief `2`–`6 px` decayed camera jitter on heavy hits, knockdowns, and Boss slams.
- **Smear arcs & sparks:** Render crisp colored slash/arc overlays along attack Hitboxes and starburst sparks at the contact midpoint.
- **Knockback & corner push:** If a defender is pushed against a stage wall (`x = 40` or `x = 760`), transfer the remaining horizontal pushback to the **attacker** so fighters never overlap or trap infinitely.

### Shared Core Normals (All 8 Humanoids)

| Move                      | Input                | Startup / Active / Recovery | Damage | Notes                                                       |
| :------------------------ | :------------------- | :-------------------------: | :----: | :---------------------------------------------------------- |
| **Low Punch (LP)**        | `Y`                  |         `4 / 3 / 7`         |  `5`   | Fast jab; hits **mid** (hits standing & crouching)          |
| **High Punch (HP)**       | `X`                  |        `6 / 4 / 10`         |  `8`   | Strong straight; **high**                                   |
| **Low Kick (LK)**         | `B`                  |         `5 / 4 / 9`         |  `6`   | Quick shin kick; **low** (must crouch-block)                |
| **High Kick (HK)**        | `A`                  |        `8 / 4 / 12`         |  `10`  | Long-range roundhouse; **high**                             |
| **Uppercut**              | `Down + HP`          |        `6 / 5 / 18`         |  `16`  | Iconic MK3 anti-air! Launches opponent upward & knocks down |
| **Sweep**                 | `B + LK`             |        `7 / 4 / 16`         |  `12`  | Low trip; causes knockdown                                  |
| **Jump Kick**             | _(air)_ `LK` or `HK` |        `5 / 12 / 6`         |  `10`  | Overhead; must stand-block; **great vs. Final Boss!**       |
| **Jump Punch**            | _(air)_ `LP` or `HP` |        `4 / 10 / 6`         |  `7`   | Fast air-to-air                                             |
| **Throw**                 | `F + LP` _(close)_   |        `5 / 3 / 18`         |  `14`  | Unblockable; tosses opponent to the other side              |
| **Universal 3-Hit Combo** | `HP, HP, HK`         |       _Dial-a-combo_        |  `22`  | Cancel window of `10` frames on hit/block                   |

_Base fighter HP:_ `100` (scaled slightly by archetype in Section 6).

### Future-Proofing for v2 (4 Dogs & 8-Year-Old Girl)

Add a `skeletonType: 'humanoid' | 'child' | 'quadruped'` field to `FighterDefinition` now. To prevent the classic _Oddjob/Gon_ bug (where standing attacks whiff over short characters):

- Give `LP` and `LK` generous downward hitbox reach (down to `12 px` above `FLOOR_Y`).
- In v2, `quadruped` fighters will use a separate `quadruped_template_4x4.png` with wider, lower pushboxes and `child` will scale the humanoid hurtbox to `~0.75` height.

---

## 6. The 8 Starting Fighters (Powers, Archetypes & Movesets)

Every playable fighter shares the core normals above but has **4 specials**, **1 signature 4-hit dial-a-combo**, and **1 goofy victory pose/quote**. Each fighter has three two-tap specials and one three-tap special, one per attack button. The four direction sequences differ within each fighter's moveset, but can repeat across fighters. `F` means toward the opponent, `B` means away and `D` means down. See **Pause → Moves** for the current fighter's commands.

Kick-button specials are kicks, so they hurt Yvolanda at full strength. **Balance by type:** projectiles deal `8–13` with `10–15` startup frames (faster or longer-reaching ones hit softer); approaches deal `11–15`, and perks (armor, projectile invulnerability, lifesteal, overhead) cost damage or startup; reversals deal `14–18` with `4–6` startup but `20+` recovery frames when whiffed.

|  \#   | Name           | Visual Reference & Mock Palette                                                                                                                            | Archetype & Power                        |   HP / Speed   | Signature Specials & Inputs                                                                                                                                                                                                                                                                                                                                                                                                                                                         | 4-Hit Dial-a-Combo          | Victory Quip                              |
| :---: | :------------- | :--------------------------------------------------------------------------------------------------------------------------------------------------------- | :--------------------------------------- | :------------: | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :-------------------------- | :---------------------------------------- |
| **1** | **Kavis**      | Male, curly black afro, light brown skin. Outfit: **Jungle Green & Forest** (`#22C55E` / `#14532D`).                                                       | **All-Rounder**<br>_Jungle Groove_       | `100` / `1.0`  | **Sound Wave** (`D, D, F + LP`): Sings a bobbing music note trailing sound-wave arcs (`10`).<br>**Stage Dive** (`D, F + LK`): Dashing kick that sprays music notes (`14`, knockdown).<br>**High Note** (`D, D + HP`): Rising anti-air that hits a high note, spraying music notes (`16`, 6 invuln frames).<br>**Mic Cable** (`B, D + HK`): A microphone slithers along the floor dragging its cable; hits low (`11`).                                                               | `HP, HP, LP, HK` _(28 dmg)_ | _"Rooted in rhythm, baby!"_               |
| **2** | **Flaviane**   | Female, long straight hair, light brown skin. Outfit: **Mug Yellow & Coffee** (`#FACC15` / `#78350F`).                                                     | **Rushdown**<br>_Sexy Mug_               | `95` / `1.15`  | **Flaviane Mug!** (`B, F + LP`): Arcing mug that lands mid-range; overhead (`10`).<br>**Sexy Rush** (`B, B + LK`): Dash that passes through projectiles (`11`).<br>**Blown Kiss** (`B, D + HP`): Slow, short-range heart; long stun for a free follow-up (`5`).<br>**Sexy Sip** (`D, D, B + HK`): Slow sip that heals `8` HP; costs `60` Run meter, only when hurt.                                                                                                                 | `LK, LK, HK, HP` _(26 dmg)_ | _"Mmm. That was my cup of tea."_          |
| **3** | **Marcelo**    | Male, medium curly hair, white skin; RPG game master, so his powers are dice. Outfit: **Teal & Deep Sea** (`#14B8A6` / `#134E4A`).                         | **Heavy / Grappler**<br>_Natural 20_     | `115` / `0.9`  | **Dice Cannon** (`B, F, F + LP`): Slow, spinning d20 with heavy pushback (`11`).<br>**Roll for Initiative** (`F, F + LK`): Armored charge that absorbs one hit; slow and punishable (`14`, knockdown).<br>**Critical Hit** (`F, B + HP`): Unblockable command grab, point-blank only; a small green-and-purple force bursts from his fist (`16`).<br>**Dice Geyser** (`F, D + HK`): Little dice tumble under the opponent, then a fountain of dice erupts upward (`13`, knockdown). | `HP, LP, HP, HK` _(32 dmg)_ | _"Still standing. Literally unmovable."_  |
| **4** | **Mariana**    | Female, long black hair, white skin, **always mad** (steaming furrowed brow!). Outfit: **Black & Blood Red** (`#27272A` / `#B91C1C`).                      | **Aggressor**<br>_No Patience_           | `100` / `1.05` | **Bad Mood** (`B, D, B + LP`): Slow, heavy cursed skull (`13`).<br>**Impatient Kick** (`D, B + LK`): Clawing dash that steals `6` HP (`11`).<br>**Hellfire Upper** (`F, D + HP`): Strongest reversal, 8 invuln frames, very punishable (`18`).<br>**Complaining in Your Face** (`F, F + HK`): Hop forward into an overhead dive kick (`13`, knockdown).                                                                                                                             | `HP, HP, HP, LK` _(30 dmg)_ | _"AND DON'T MAKE ME REPEAT MYSELF!"_      |
| **5** | **Didigo**     | Male, short black hair, white skin, **glasses** (glinting white highlight!). Outfit: **Cobalt & Silver** (`#2563EB` / `#E2E8F0`).                          | **Zoner / Tactician**<br>_High Voltage_  |  `95` / `1.0`  | **Volt Bolt** (`F, F + LP`): Fastest projectile in the game (`9`).<br>**Short Circuit** (`F, B + LK`): Glare, teleport behind and stun (`0`, setup).<br>**Thunder Pillar** (`D, D + HP`): Lightning column straight up; anti-air with no invuln (`14`, knockdown).<br>**Cemig Zap** (`D, B, F + HK`): Instant beam from the glasses that drains `30` Run meter (`10`).                                                                                                              | `LP, LP, HP, LK` _(25 dmg)_ | _"Calculated to the exact pixel."_        |
| **6** | **Drica**      | Female, dark brown hair, white skin, **always smiling** (sparkling grin!), a cheerful **witch**. Outfit: **Witch Orange & Black** (`#F97316` / `#292524`). | **Trickster / Counter**<br>_Pumpkin Hex_ | `100` / `1.05` | **Pumpkin Hex** (`F, B + LP`): Bouncing jack-o'-lantern (`10`).<br>**Witchcraft** (`B, F + LK`): Magic circle that hits in front **and behind** (`13`, knockdown).<br>**Gossip Circle** (`B, D + HP`): `16`-frame ward; if struck, counters (`15`).<br>**Broom Getaway** (`D, B, B + HK`): Hops backward on her broom, untouchable for a moment (`0`, escape).                                                                                                                      | `LK, HP, LK, HK` _(27 dmg)_ | _"Hex-cellent! See? Fighting is fun! :D"_ |
| **7** | **AStephanie** | Female, **blonde/brown with purple strands**. Outfit: **Amethyst & Black** (`#A855F7` / `#18181B`).                                                        | **Mix-Up / Mystic**<br>_Amethyst Void_   | `95` / `1.08`  | **Purple Whip** (`B, B + LP`): Long tether that pulls the opponent close (`11`).<br>**Void Step** (`F, D + LK`): Vanishes and reappears behind with a kick (`14`, knockdown).<br>**Prism Mirror** (`D, B + HP`): Crystal shield that reflects projectiles back (and absorbs the boss's) (`10` up close).<br>**Lorcana Attack** (`B, B, D + HK`): Throws a slow, spinning Lorcana card that lingers; walk behind it (`13`).                                                          | `LP, HP, HK, LK` _(28 dmg)_ | _"A little purple fixes everything."_     |
| **8** | **Maris**      | Female, skinny, black curly hair, white skin. Outfit: **Pilates Red & White** (`#EF4444` / `#F8FAFC`).                                                     | **Acrobat**<br>_Power Pilates_           | `90` / `1.18`  | **Ring Toss** (`F, B + LP`): Pilates ring that flies out and comes back like a boomerang (`9`).<br>**Reformer Slide** (`D, F + LK`): Low slide under high attacks (`12`, knockdown).<br>**The Hundred** (`D, D + HP`): Four rapid hits (`4` each).<br>**Jackknife** (`B, D, F + HK`): Rising flip kick that travels forward (`14`, 5 invuln frames).                                                                                                                                | `LK, LK, LP, HK` _(27 dmg)_ | _"Breathe in... and you're out!"_         |

---: | :------------- | :------------------------------------------------------------------------------------------------------------------------------------- | :--------------------------------------------- | :------------: | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | :-------------------------- | :--------------------------------------- |
| **1** | **Kavis** | Male, curly black afro, light brown skin. Outfit: **Electric Teal & Gold** (`#06B6D4` / `#FACC15`). | **All-Rounder**<br>_Electro-Groove_ | `100` / `1.0` | **Static Orb** (`B, F + LP`): Fast lightning ball projectile (`11` dmg).<br>**Thunder Lunge** (`D, F + HK`): Electrified flying kick forward (`14` dmg). | `HP, HP, LP, HK` _(28 dmg)_ | _"Shocking? Not even my final beat!"_ |
| **2** | **Flaviane** | Female, long straight hair, light brown skin. Outfit: **Sky Blue & White** (`#38BDF8` / `#F8FAFC`). | **Rushdown**<br>_Zephyr Wind_ | `95` / `1.15` | **Gale Gust** (`B, F + LP`): Wide wind wave that pushes opponent back (`9` dmg).<br>**Cyclone Dash** (`D, F + LK`): Spinning breeze dash through projectiles (`13` dmg). | `LK, LK, HK, HP` _(26 dmg)_ | _"Blinked and missed me!"_ |
| **3** | **Marcelo** | Male, medium curly hair, white skin. Outfit: **Earth Olive & Rust** (`#65A30D` / `#C2410C`). | **Heavy / Grappler**<br>_Seismic Earth_ | `115` / `0.9` | **Quake Stomp** (`D, D + LK`): Ground shockwave hitting low across 60% of screen (`13` dmg).<br>**Boulder Tackle** (`B, F + HP`): Armored shoulder charge (`16` dmg, knockdown). | `HP, LP, HP, HK` _(32 dmg)_ | _"Still standing. Literally unmovable."_ |
| **4** | **Mariana** | Female, long black hair, white skin, **always mad** (steaming furrowed brow!). Outfit: **Crimson & Charcoal** (`#EF4444` / `#1E293B`). | **Aggressor**<br>_Fury Fire_ | `100` / `1.05` | **Rage Flare** (`B, F + HP`): Fiery screaming fireball (`12` dmg).<br>**Volcano Upper** (`D, D + HP`): Rising flaming uppercut (`18` dmg, huge knockback). | `HP, HP, HP, LK` _(30 dmg)_ | _"AND DON'T MAKE ME REPEAT MYSELF!"_ |
| **5** | **Didigo** | Male, short black hair, white skin, **glasses** (glinting white highlight!). Outfit: **Cobalt & Mint** (`#2563EB` / `#34D399`). | **Zoner / Tactician**<br>_Optic Tech_ | `95` / `1.0` | **Lens Beam** (`B, F + HP`): Instant thin laser flash from glasses (`10` dmg, low recovery).<br>**Flash Blink** (`D, D + LK`): Brief glare stun + teleport behind opponent (`0` dmg, setup). | `LP, LP, HP, LK` _(25 dmg)_ | _"Calculated to the exact pixel."_ |
| **6** | **Drica** | Female, dark brown hair, white skin, **always smiling** (sparkling grin!). Outfit: **Sunny Coral & Yellow** (`#FB7185` / `#FDE047`). | **Trickster / Counter**<br>_Radiant Starlight_ | `100` / `1.05` | **Dazzle Wave** (`B, F + LP`): Bouncing star projectile (`10` dmg).<br>**Sunny Parry** (`D, D + LP`): `16`-frame pose; if struck, flashes and counters with a push (`15` dmg). | `LK, HP, LK, HK` _(27 dmg)_ | _"See? Fighting is fun! :D"_ |
| **7** | **AStephanie** | Female, **blonde/brown with purple strands**. Outfit: **Amethyst & Black** (`#A855F7` / `#18181B`). | **Mix-Up / Mystic**<br>_Amethyst Void_ | `95` / `1.08` | **Violet Whip** (`B, F + LP`): Long purple energy tether that pulls opponent slightly closer (`10` dmg).<br>**Void Step** (`D, F + HK`): Vanishes and reappears right behind opponent with a kick (`13` dmg). | `LP, HP, HK, LK` _(28 dmg)_ | _"A little purple fixes everything."_ |
| **8** | **Maris** | Female, skinny, black curly hair, white skin. Outfit: **Frost Cyan & Silver** (`#22D3EE` / `#E2E8F0`). | **Acrobat**<br>_Crystal Frost_ | `90` / `1.18` | **Ice Shard** (`B, F + LP`): Fast sharp icicle projectile (`9` dmg, chills Run bar slightly).<br>**Glacier Slide** (`D, F + LK`): Long low slide kick across the floor (`12` dmg, knockdown). | `LK, LK, LP, HK` _(27 dmg)_ | _"Chill out, take a breather!"_ |

---

## 7. Game Modes & Progression

### First-Time Beginner Screen ("Who Are You?")

- If no save exists in `localStorage`, boot straight into **`NameSelect.tsx`**.
- Displays the **8 fighter names** as clickable cards (with their silhouette/mock icon and archetype tag).
- Picking a name (e.g., `"Kavis"`) sets `save.playerId = 'kavis'` and `save.unlockedIds = ['kavis']`.
- Include a subtle **"Change Player / Reset Save"** button in the Title screen settings (with a confirmation prompt) and a **"Unlock All (Party Mode)"** toggle in case you want to jump straight into Local 2P with friends.

### Arcade Ladder (Core Mode)

1. Player picks any **unlocked** fighter (only their own on the very first run).
2. Builds a **9-match ladder**: the **7 other friends** in fighter-grid order, followed by Kafladidristemarmaris and then Yvolanda.
3. **Recruit on Victory:** Defeating a friend in Match 1–7 triggers a celebratory **"NEW FIGHTER JOINED!"** banner/modal, adds their ID to `save.unlockedIds`, and saves immediately to `localStorage`.
4. **Continue:** Losing a match offers **Retry Match** (resets just that fight) or **Return to Select** (keeps every fighter unlocked so far).
5. **AI Scaling:** AI reaction delay scales smoothly from Match 1 (`0.55 s` delay, rarely blocks or combos) to Match 7 (`0.18 s` delay, blocks jumps, uses both specials and occasional combos).

### Other Modes

- **1P vs. AI Quick Match:** Pick any unlocked fighter, any unlocked opponent (or the Boss once beaten), and any stage.
- **Local 2P Versus:** Two players on shared keyboard and/or two gamepads. Both players can pick from any unlocked fighter (mirror matches apply a subtle hue/tint shift to P2).
- **Practice Mode:** Infinite timer, auto-regenerating HP, optional **Show Hitboxes** toggle, and a **Live Input History** strip to test tap-tap specials and combos.

---

## 8. Final Boss: The Giant Floating Head

The final encounter breaks the normal rules so it feels like a memorable arcade climax.

### Core Concept & Weak Spot

- **Visual:** A huge floating head (`112` by `112 px`, loaded from `assets/boss/head.png` or rendered as a dramatic expressive cartoon head with glowing eyes and eyebrows).
- **Kick-Only Weakness:**
  - **Kicks (`LK`, `HK`, `Jump Kick`, `Sweep`, kick-based specials):** Deal **100% damage** (`1.35` multiplier on `Jump Kick`!) with a chunky crunch, hitstop, and knockback.
  - **Punches (`LP`, `HP`, `Uppercut`, punch-based specials):** Deal only **20% chip damage** with a metallic _clink_ sound, spark, and a floating **"KICK IT!"** hint the first couple of times.
- **HP:** `260` (single long round, `120 s` timer — no Best of 3).
- **Reachability:** The head hovers around `y = 140` (comfortably hit by `Jump Kick` and `HK`), and regularly **swoops down** to `y = 185` where even standing kicks connect cleanly.

### 3-Phase Attack Pattern

| Phase               |    Boss HP     | Behavior & New Attacks                                                                                                                                                                                                                                           |
| :------------------ | :------------: | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Phase 1: Patrol** | `100%` – `66%` | Gently bobs in a figure-8 across the stage. Periodically flashes yellow (`0.5 s` telegraph) and performs a **Low Swoop** straight across `y = 190` (can be blocked or jumped over, then kicked in recovery).                                                     |
| **Phase 2: Grumpy** | `65%` – `33%`  | Faster bobbing. Adds **Eye Beams** (telegraphs red eyes for `0.6 s`, fires a diagonal twin beam toward the floor) and **Sneeze Blast** (inhales back, fires 3 slow floating orbs you can jump between).                                                          |
| **Phase 3: Frenzy** |  `32%` – `0%`  | Tints slightly red. Chains **Double Swoops**, fires faster **Eye Beams**, and performs **Head Slam** (rises high, shadows the player, drops straight down creating a jumpable low shockwave—then sits **dizzy on the floor for `1.8 s`** for huge kick combos!). |

---

## 9. Sprite-Template & AI Image-Generator Pipeline

Image generators drift in scale, outfit, and face across huge sprite sheets. To guarantee consistent results, **every fighter uses one lean 16-frame sheet (`4` columns by `4` rows)**.

### Exact Sheet Contract

- **Dimensions:** `512` by `512 px` PNG with transparent background (`rgba`).
- **Cell size:** `128` by `128 px` per frame (no padding or bleed between cells).
- **Facing:** **Always facing RIGHT** (the renderer flips horizontally via `ctx.scale(-1, 1)` when facing left).
- **Foot anchor:** Every grounded pose's feet touch **`y = 114`** inside its `128x128` cell, centered horizontally around **`x = 64`**. (Jump frames float slightly higher.)

### The 16-Frame Grid (`0..15`)

|  Row  | Col 0                             | Col 1                               | Col 2                           | Col 3                                                                                 |
| :---: | :-------------------------------- | :---------------------------------- | :------------------------------ | :------------------------------------------------------------------------------------ |
| **0** | `0: Idle A` _(guard up)_          | `1: Idle B` _(slight bounce)_       | `2: Walk A` _(left leg fwd)_    | `3: Walk B` _(right leg fwd)_                                                         |
| **1** | `4: Run` _(lean forward)_         | `5: Crouch` _(low guard)_           | `6: Jump` _(tucked knees)_      | `7: Block` _(arms crossed)_                                                           |
| **2** | `8: Low Punch` _(mid jab)_        | `9: High Punch` _(straight)_        | `10: Uppercut` _(fist skyward)_ | `11: Low Kick / Sweep` _(low leg)_                                                    |
| **3** | `12: High Kick` _(extended high)_ | `13: Special` _(power thrust/cast)_ | `14: Hitstun` _(reeling back)_  | `15: KO / Victory` _(knocked down flat — victory reuses Uppercut/Special + sparkle!)_ |

_(Note: To keep it strictly 16 frames, `Crouch Block` reuses `5: Crouch` with a subtle shield tint, `Jump Kick` reuses `12: High Kick` tilted slightly, and `Victory` reuses `10: Uppercut` or `13: Special` with a sparkle effect.)_

### Copilot's Mock & Template Generator

1. **In-game fallback (`mockMannequin.ts`):** If `assets/fighters/<id>/sheet.png` does not exist yet, the renderer automatically draws a **clean, stylized, readable stick-mannequin** for each of the 16 poses using that fighter's **exact skin tone, hair silhouette** (afro, long straight, curly, purple strands, glasses!), **facial expression** (mad brows for Mariana, big grin for Drica), and **outfit colors**. The entire game is 100% playable and charming on Day 1!
2. **Downloadable template PNG (`scripts/generate-templates.ts`):** Exports `humanoid_template_4x4.png` — a neutral gray/color-coded mannequin grid with crisp red **foot-anchor lines** at `y = 114` and subtle pose labels in the corners (e.g., `IDLE A`, `HIGH KICK`).
3. **Sprite Inspector (`SpriteInspector.tsx`):** A button on the Title/Practice screen that lets you drop/load a local PNG from your computer, scrub through frames `0..15`, play an animation loop (Walk, Punch, Kick), overlay the `y = 114` foot line and hitboxes, and verify alignment **before** saving it into `assets/fighters/<id>/sheet.png`.

### Drop-In Workflow (When You Use an Image Generator)

1. Upload `humanoid_template_4x4.png` + a photo of your friend to your image generator (e.g., Gemini / Imagen / Nano Banana / Midjourney / ControlNet).
2. Use a prompt like:

   > _"Turn the mannequin pose grid into a 2D retro arcade fighting game sprite sheet of the person in the reference photo. Keep the exact 4x4 grid layout, exact poses, exact scale, facing right, and feet aligned to the red floor line in every cell. Stylized crisp 16-bit comic art style, clean dark outlines, vibrant colors. Outfit: \[insert outfit from Section 6\]. Solid flat magenta background (#FF00FF), no text labels, no grid lines."_
3. _(Optional)_ Remove the magenta background — or let `spriteLoader.ts` automatically chroma-key out pure `#FF00FF` pixels at load time (with a small tolerance) if no alpha channel is present!
4. Save as `games/td-fight/assets/fighters/<id>/sheet.png` and reload. Done.

---

## 10. Stages & 2.5D Visuals

Render each stage in `stageRenderer.ts` using **4 parallax layers** (`0.15`, `0.35`, `0.65`, `1.0` scroll multipliers relative to `cameraX`) plus a **perspective-scrolling trapezoid/striped floor** below `FLOOR_Y = 236` and elliptical **ground shadows** underneath every fighter, projectile, and the Boss:

1. **Backyard BBQ** _(warm afternoon sunset, wooden fence, string lights, grass/patio floor)_
2. **Rooftop Arcade** _(neon dusk skyline, glowing billboard signs, rooftop vents, concrete grid)_
3. **Sunset Boardwalk** _(ocean waves, palm silhouettes, ferris wheel, wooden plank perspective)_
4. **Downtown Street** _(brick storefronts, parked cars, flickering streetlamp, asphalt)_
5. **The Boss Arena — Cosmic Mindscape** _(deep indigo void, drifting geometric pillars, pulsing checkerboard floor, dramatic spotlight)_

### Audio (`soundEngine.ts`)

Lightweight Web Audio API synthesizer with a mute toggle (`M`) and strict per-sound throttling (`>= 50 ms` cooldown):

- Whoosh (filtered noise sweep), Light/Heavy hit (punchy low thud + snap), Block (dull wood/thump), Boss punch _clink_ (high metallic ping), Uppercut (rising boom), Fireball/Laser/Ice/Wind cast cues, KO echo, and classic arcade announcer text banners (`ROUND 1 — FIGHT!`, `K.O.!`, `FINISH!`, `KICK IT!`).

---

## 11. Complete TypeScript Data Models

```ts
// games/td-fight/src/engine/types.ts

export type GameMode = 'arcade' | 'versus_ai' | 'versus_2p' | 'practice';

export type GamePhase =
  | 'name_select' // First launch: pick your fighter name
  | 'title'
  | 'character_select'
  | 'ladder_intro' // Brief "VS" card showing next opponent
  | 'round_intro' // "ROUND 1" -> "FIGHT!" (1.8s)
  | 'fighting'
  | 'paused'
  | 'round_end' // "K.O.!" / "TIME OVER" slow-mo + victory pose (2.4s)
  | 'fighter_unlocked' // "NEW FIGHTER JOINED!" modal after Arcade win
  | 'match_end' // Continue / Rematch / Menu
  | 'arcade_victory' // Beat the Final Boss!
  | 'sprite_inspector'; // Dev tool to preview 4x4 sprite sheets

export type SkeletonType = 'humanoid' | 'child' | 'quadruped';
export type Facing = 1 | -1; // 1 = right, -1 = left
export type HitHeight = 'high' | 'mid' | 'low';
export type AttackKind = 'punch' | 'kick' | 'throw' | 'special_punch' | 'special_kick';

export type FighterId =
  'kavis' | 'flaviane' | 'marcelo' | 'mariana' | 'didigo' | 'drica' | 'astephanie' | 'maris';

export type FighterAction =
  | 'idle'
  | 'walk_f'
  | 'walk_b'
  | 'run'
  | 'crouch'
  | 'jump'
  | 'block_stand'
  | 'block_crouch'
  | 'attack'
  | 'special'
  | 'hitstun'
  | 'blockstun'
  | 'knockdown'
  | 'wakeup'
  | 'ko'
  | 'victory';

export interface InputFrame {
  left: boolean;
  right: boolean;
  up: boolean;
  down: boolean;
  lp: boolean;
  hp: boolean;
  lk: boolean;
  hk: boolean;
  block: boolean;
  run: boolean;
}

export interface Rect {
  x: number; // Offset from fighter center x (flipped when facing === -1)
  y: number; // Offset upward from fighter feet y (negative is up)
  w: number;
  h: number;
}

export interface MoveDefinition {
  id: string;
  name: string;
  kind: AttackKind;
  height: HitHeight;
  startup: number; // Frames before active
  active: number; // Frames hitbox is live
  recovery: number; // Frames after active
  damage: number;
  chipDamage: number;
  hitstun: number;
  blockstun: number;
  knockbackX: number;
  launchY: number; // Non-zero for uppercut/knockdowns
  causesKnockdown: boolean;
  hitbox: Rect;
  frameIndex: number; // 0..15 sprite cell
  vfxColor?: string;
}

export interface FighterAppearance {
  skin: string;
  hair: string;
  hairAccent?: string;
  hairStyle:
    | 'afro'
    | 'long_straight'
    | 'med_curly'
    | 'long_wavy'
    | 'short'
    | 'shoulder'
    | 'strands'
    | 'tight_curly';
  outfitPrimary: string;
  outfitSecondary: string;
  expression: 'neutral' | 'mad' | 'smile';
  hasGlasses?: boolean;
  build?: 'normal' | 'broad' | 'slim';
}

export interface FighterDefinition {
  id: FighterId;
  name: string;
  skeletonType: SkeletonType;
  archetype: string;
  powerName: string;
  maxHp: number;
  speedMult: number;
  appearance: FighterAppearance;
  specials: [string, string]; // IDs in special registry
  signatureCombo: {
    inputs: Array<'lp' | 'hp' | 'lk' | 'hk'>;
    bonusDamage: number;
  };
  victoryQuip: string;
}

export interface FighterState {
  slot: 0 | 1;
  defId: FighterId;
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: Facing;
  hp: number;
  maxHp: number;
  runMeter: number; // 0..100
  action: FighterAction;
  actionFrame: number;
  currentMoveId: string | null;
  moveHasHit: boolean;
  hitstop: number;
  comboCount: number;
  comboTimer: number;
  dialIndex: number;
  dialWindow: number;
  parryFrames: number;
  invulnFrames: number;
  roundsWon: number;
}

export type BossPhase = 1 | 2 | 3;
export type BossAction = 'patrol' | 'telegraph' | 'swoop' | 'eye_beam' | 'sneeze' | 'slam' | 'dizzy' | 'ko';

export interface BossState {
  active: boolean;
  name: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  hp: number;
  maxHp: number;
  phase: BossPhase;
  action: BossAction;
  actionTimer: number;
  hitstop: number;
  flashTimer: number;
  targetX: number;
  targetY: number;
  kickHintShownCount: number;
}

export interface Projectile {
  id: number;
  ownerSlot: 0 | 1 | 'boss';
  kind: AttackKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  damage: number;
  color: string;
  ttl: number;
  pullsTarget?: boolean; // AStephanie's Violet Whip
  chillsRun?: boolean; // Maris's Ice Shard
  isLow?: boolean; // Marcelo's Quake Stomp / Boss Slam shockwave
}

export interface SaveData {
  playerId: FighterId | null;
  unlockedIds: FighterId[];
  bossDefeated: boolean;
  arcadeClears: number;
  unlockAllPartyMode: boolean;
  muted: boolean;
}

export interface HudSnapshot {
  mode: GameMode;
  phase: GamePhase;
  roundNumber: number;
  timerSec: number;
  p1: { id: FighterId; name: string; hp: number; maxHp: number; run: number; rounds: number; combo: number };
  p2: {
    id: string;
    name: string;
    hp: number;
    maxHp: number;
    run: number;
    rounds: number;
    combo: number;
    isBoss: boolean;
  };
  bannerText: string | null;
  showHitboxes: boolean;
  muted: boolean;
}
```

---

## 12. Edge Cases to Enforce in Copilot Prompts

1. **Auto-facing & cross-ups:** Only flip `fighter.facing` when a fighter is grounded and in `idle`, `walk_f`, `walk_b`, `run`, `crouch`, or `block_*`. Never flip mid-jump or mid-attack so jump-over cross-ups feel authentic.
2. **Corner pushback:** Never push a fighter outside `[40, 760]`. When a hit's knockback is clamped by a wall, apply the unused delta in the opposite direction to the attacker.
3. **One hit per move:** Set `moveHasHit = true` on the first frame a move connects (hit or blocked). Reset it when starting a new move or canceling into the next hit of a dial-a-combo.
4. **Input buffer hygiene:** Store directional **edge transitions** (not held frames) so holding Forward doesn't spell `F, F`. Each tap must come from a different frame. Clear the buffer immediately after a special executes.
5. **Boss reachability:** Always keep the Giant Floating Head within `[x: 100..700, y: 110..200]` during active combat so it can never float permanently above jump-kick height or hide behind a wall.
6. **Chroma-key transparency:** In `spriteLoader.ts`, when loading a custom `sheet.png` or `boss/head.png`, if the corner pixel `(0, 0)` is opaque magenta (near `#FF00FF`, distance `< 35`), automatically convert matching pixels to alpha `0` on an offscreen canvas.
7. **Mirror matches:** In Local 2P or Quick Match, if `p1.defId === p2.defId`, apply a subtle CSS/canvas tint or swap P2's mock `outfitPrimary` and `outfitSecondary` so players never lose track of themselves.
8. **Double KO:** If both fighters hit `0` HP on the exact same tick, award `1` round to both (unless it would tie at `2-2`, in which case trigger a final sudden-death round).
9. **Hotkey guarding:** Ignore global keyboard shortcuts when typing inside an `<input>` or `<textarea>`, and prevent `Space` / `Arrow` keys from scrolling the page while `GameCanvas` is mounted.

---

## 13. Phased Copilot Build Plan & Prompts

Feed Copilot **one phase at a time**, verify tests pass and playtest quickly before moving on.

| Phase                                      | Scope                                                                                                                                                                                                                              | Done Criteria                                                                                                                                                                             |
| :----------------------------------------- | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **1. Core Engine & Combat**                | `constants.ts`, `types.ts`, `prng.ts`, `inputBuffer.ts`, `moves.ts`, `fighters.ts` (2 starter fighters first), `combat.ts`, `simulation.ts`.                                                                                       | Zero DOM imports. Unit tests verify movement, jumping, pushbox separation, corner pushback, blocking (high/low), uppercut knockdown, and tap-tap input buffer.                            |
| **2. 2.5D Renderer & Mock Mannequins**     | `mockMannequin.ts` (all 16 poses + hair/skin/glasses/expressions), `spriteLoader.ts` (with `#FF00FF` chroma-key), `stageRenderer.ts`, `canvasRenderer.ts`, `vfx.ts`, `GameCanvas.tsx`.                                             | Playable 60 FPS fight in browser with 2.5D parallax, perspective floor, ground shadows, hitstop, sparks, and SNES keyboard + Gamepad controls.                                            |
| **3. All 8 Fighters & Specials**           | Complete `fighters.ts` (Kavis, Flaviane, Marcelo, Mariana, Didigo, Drica, AStephanie, Maris), all 16 signature specials, projectiles, teleports, parry, and 4-hit dial-a-combos.                                                   | Every fighter feels distinct; specials trigger reliably from the 18-frame buffer; unit tests cover every special archetype (projectile, dash, teleport, parry, whip pull, low shockwave). |
| **4. Final Boss (The Giant Head)**         | `boss.ts` + Boss rendering in `canvasRenderer.ts` + Cosmic Mindscape stage. Kick-only `100%` vs punch `20%` _clink_ + `"KICK IT!"` hint, 3 phases, swoop/beam/sneeze/slam/dizzy.                                                   | Boss is beatable, readable, never flies out of reach, and loads `assets/boss/head.png` when present.                                                                                      |
| **5. AI, Arcade Ladder & Progression**     | `ai.ts` (scaling difficulty), `NameSelect.tsx` ("Who are you?"), `CharacterSelect.tsx`, `Menus.tsx`, `FightHud.tsx`, LocalStorage `SaveData`, recruit-on-win unlock modal, Local 2P & Practice mode (with hitbox overlay).         | Complete loop: pick name -> start with 1 fighter -> beat friends to unlock -> beat Boss -> credits/victory.                                                                               |
| **6. Sprite Template Tooling & Inspector** | `scripts/generate-templates.ts` (exports `humanoid_template_4x4.png` with red `y = 114` floor line & labels) + `SpriteInspector.tsx` (drag-and-drop PNG preview, frame scrubber, loop player, anchor/hitbox overlay).              | Can export template PNG, drop in any `512x512` test PNG, and confirm alignment without restarting the app.                                                                                |
| **7. Stages, Audio, Touch & Hub Polish**   | All 5 stages, `soundEngine.ts` (synthesized Web Audio SFX + mute toggle), `TouchControls.tsx` (SNES D-pad + 6 buttons), portrait-phone rotate hint, Replayground hub registration (`src/games.ts`, `README.md`, `vite.config.ts`). | Clean lint, typecheck, build, and tests; zero console errors; comfortable on desktop and mobile landscape.                                                                                |

### Ready-to-Paste Copilot Prompts

#### Phase 1 — Core Engine & Combat

> Read `td_fight_spec.md` (Sections 3, 4, 5, 11, and 12). Create the headless 2D fighting game engine under `games/td-fight/src/engine/` (`constants.ts`, `types.ts`, `prng.ts`, `inputBuffer.ts`, `moves.ts`, `fighters.ts`, `combat.ts`, `simulation.ts`) using strict TypeScript with zero React or DOM imports, plain English only. Run at `FIXED_DT = 1 / 60` in a `480x270` logical viewport over an `800px`-wide stage (`FLOOR_Y = 236`). Implement:
>
> 1. Full `FighterAction` state machine, walking, jumping, crouching, Run meter (`0..100`), dedicated Block (standing blocks high/mid/jump; crouching blocks low/mid), and auto-facing (only when grounded and idle/moving/blocking).
> 2. Pushbox separation (with `MAX_FIGHTER_DIST = 400`), corner pushback transfer against `[40, 760]`, and hitbox-vs-hurtbox checks (`moveHasHit` prevents double hits).
> 3. Shared core normals (`LP`, `HP`, `LK`, `HK`, `Down+HP` Uppercut, `B+LK` Sweep, Jump Kick, Jump Punch, `F+LP` close Throw) plus hitstop, hitstun, blockstun, and knockdown.
> 4. 18-frame facing-relative `inputBuffer.ts` recording directional edge presses for tap-tap specials (`B, F + btn`, `D, F + btn`, `D, D + btn`). Start with Kavis and Mariana in `fighters.ts` (we'll add the other 6 in Phase 3) and write Vitest unit tests covering blocking, corner pushback, one-hit-per-move, uppercut knockdown, and tap-tap buffer detection.

#### Phase 2 — 2.5D Renderer, Mock Mannequins & Controls

> Read `td_fight_spec.md` (Sections 3, 4, 9, and 10). Build `src/renderer/` (`mockMannequin.ts`, `spriteLoader.ts`, `stageRenderer.ts`, `canvasRenderer.ts`, `vfx.ts`) and `src/ui/GameCanvas.tsx`.
>
> - `mockMannequin.ts` must draw crisp, expressive stylized mannequins for all 16 poses (`0..15`) anchored at `y = 114` inside `128x128` cells, using each fighter's `appearance` (skin, hair style, outfit colors, glasses, mad/smile expression).
> - `spriteLoader.ts` must attempt to load `assets/fighters/<id>/sheet.png` (and automatically chroma-key out opaque `#FF00FF` magenta backgrounds if present), seamlessly falling back to `mockMannequin.ts`.
> - `stageRenderer.ts` must render 4 parallax layers, a perspective-scrolling floor below `FLOOR_Y`, and ground shadows under fighters.
> - `GameCanvas.tsx` runs the fixed `1/60s` accumulator loop (clamp raw `dt` to `0.05s`), polls `navigator.getGamepads()` using the SNES MK3 layout, binds 1P and 2P keyboard controls (preventing Space/Arrow scroll and ignoring focused inputs), and emits throttled `HudSnapshot` updates.

#### Phase 3 — All 8 Fighters, Specials & Dial-a-Combos

> Read `td_fight_spec.md` (Sections 5 and 6). Expand `fighters.ts`, `moves.ts`, and `combat.ts` to include all 8 fighters: **Kavis, Flaviane, Marcelo, Mariana, Didigo, Drica, AStephanie, and Maris** with their exact palettes, appearances, stats, victory quips, 4-hit signature dial-a-combos, and all 16 signature tap-tap specials (including projectiles, Marcelo's low Quake Stomp, Didigo's instant Lens Beam and Flash Blink teleport, Drica's Sunny Parry counter, AStephanie's Violet Whip pull and Void Step, and Maris's chilling Ice Shard and Glacier Slide). Add projectiles and special VFX to `canvasRenderer.ts`. Write Vitest unit tests covering projectiles, teleport behind opponent, parry counter, whip pull, and dial-a-combo chaining.

#### Phase 4 — Final Boss (The Giant Floating Head)

> Read `td_fight_spec.md` (Section 8). Implement `src/engine/boss.ts` for **Yvolanda** (`260 HP`, single round, `120s` timer).
>
> - **Kick weakness:** Kicks and kick-based specials deal `100%` damage (`1.35x` for `Jump Kick`); punches deal `20%` chip damage and trigger a metallic _clink_ event plus a floating `"KICK IT!"` hint (first 3 times).
> - **3 escalating phases:** Phase 1 (`100–66%`: figure-8 patrol + telegraphed Low Swoop), Phase 2 (`65–33%`: adds telegraphed diagonal Eye Beams + 3-orb Sneeze Blast), Phase 3 (`32–0%`: red tint, Double Swoops + Head Slam creating a low shockwave followed by a `1.8s` dizzy state on the floor).
> - Clamp position inside `[100..700, 110..200]` so it is always reachable. Render from `assets/boss/head.png` (with magenta chroma-key) or a dramatic procedural cartoon floating head fallback. Add unit tests for the kick-vs-punch damage multiplier and phase transitions.

#### Phase 5 — AI, Modes & Recruit Progression

> Read `td_fight_spec.md` (Section 7). Implement `src/engine/ai.ts` (scaling reaction delay and aggression across Arcade Matches 1–7) and the full UI shell: `NameSelect.tsx` (first-launch "Who are you?" screen picking 1 of the 8 names as the sole starting unlocked fighter), `CharacterSelect.tsx` (locked silhouettes + unlocked portraits + mirror-match palette swap), `FightHud.tsx` (health bars, Run meters, round pips, timer, combo counter, banners), and `Menus.tsx` (Title, Mode Select for Arcade / 1P vs AI / Local 2P / Practice, Ladder Intro, Pause, `"NEW FIGHTER JOINED!"` unlock modal, Match End, Arcade Victory, Reset Save, and "Unlock All (Party Mode)" toggle). Persist `SaveData` in `localStorage`. In Practice mode, add infinite timer, regen HP, and toggles for Hitbox Overlay and Live Input History.

#### Phase 6 — Sprite Template Generator & Inspector

> Read `td_fight_spec.md` (Section 9).
>
> 1. Add `scripts/generate-templates.ts` (plus a package script) that generates `assets/fighters/_template/humanoid_template_4x4.png` (`512x512`, `4x4` grid of `128x128` cells) showing the neutral color-coded mannequin poses `0..15`, a crisp red foot-anchor line at `y = 114` in every cell, and subtle pose labels in the top-left corners so it can be uploaded directly to an image generator.
> 2. Add `src/ui/SpriteInspector.tsx` accessible from the Title screen: lets the user pick any local `512x512` PNG (or inspect a built-in mock), toggle `#FF00FF` chroma-key removal, scrub through frames `0..15`, play Idle/Walk/Attack loops, and overlay the `y = 114` foot line and sample hitboxes.

#### Phase 7 — Stages, Audio, Touch Controls & Hub Wiring

> Read `td_fight_spec.md` (Sections 4 and 10). Add all 5 themed stages (`Backyard BBQ`, `Rooftop Arcade`, `Sunset Boardwalk`, `Downtown Street`, `Cosmic Mindscape`) to `stages.ts` and `stageRenderer.ts`. Build `src/audio/soundEngine.ts` (synthesized Web Audio SFX for whooshes, hits, blocks, Boss punch _clink_, specials, KO, and unlock fanfare, with `M` mute toggle and `50ms` per-sound throttling). Add `src/ui/TouchControls.tsx` (responsive SNES-style D-pad + `Y/X/B/A/L/R` using pointer events) and a portrait-phone rotate hint. Register **TD Fight** in the Replayground hub (`src/games.ts`, `README.md`, `vite.config.ts`). Do not commit yet; verify lint, typecheck, tests, and production build all pass.
