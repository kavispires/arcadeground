> **Implementation note: deviations from this spec (source of truth).** The game shipped as `games/josistas/`
> with these changes; where this note and the text below disagree, this note wins.
>
> - **Naming:** the code id, folder, save key (`josistas:v1`), Vitest project (`josistas`) and MIDI script
>   (`yarn midi:josistas`) use `josistas`, never `td-josistas`. Players see **"Escravos de Jó National League"**
>   (EN) / **"Liga Nacional de Escravos de Jó"** (PT), never "TD Josistas". The hub card's title is EN-only (the
>   hub's `title` field is a plain string); its tagline and tags are EN/PT. The card shows `public/josistas/poster.jpg`.
> - **UI language:** the whole UI is English + Brazilian Portuguese via `shared/i18n` (`src/i18n/text.ts`,
>   `src/i18n/content.ts`); the karaoke lyrics stay Portuguese in both.
> - **Purity:** `tempoMap.ts` and `melody.ts` live in `src/engine/` (not `src/audio/`) so the engine stays free
>   of DOM/audio imports; the engine takes song time as input and the UI feeds it `AudioContext` time minus the
>   calibration offset (or a pausable wall clock when audio is unavailable).
> - **Melody and lyrics:** §6's table is replaced by the owner's score of "Os escravos de Jó" (C major, 2/4,
>   one beat = a quarter note), transcribed in `src/engine/melody.ts`. It starts on a low-dó "Os es-" pickup and
>   sings both repeats: "Os escravos de Jó jogavam caxangá" ×2, "Tira, bota, deixa o Zé Pereira ficar", then
>   "Guerreiros com guerreiros fazem zigue zigue zá" ×2. So the drop cue is **Bota!** (not Põe!) and the rest is
>   "deixa o Zé Pereira ficar" (hold beats 20-24). Chart: a pass on every beat 0-14, lift on 16 (Ti-ra), drop on
>   18 (bo-ta), holds 20-24, then twice: passes on 4 beats, feint out / back on "zi-gue zi-gue", pass on zá!
>   (beats 32 and 40).
> - **Verse length:** one verse is 46 beats: the 42 sung beats plus a 4-beat instrumental turnaround, where
>   tempo shifts, Reverse warnings and boss fouls land (ramps start on the second "guerreiros", beat 34). The
>   1-2-3-GO count-in is beats 0-3 and the "Os es-" pickup fills beat 4, so the first verse starts on beat 5.
> - **Judging details:** stray taps with no beat in range are ignored (no penalty); a `hold` beat is passed
>   automatically unless the player presses during it (Didigo's Block absorbs those); a d20 rescue is rolled
>   before Frost; rescued misses count as Good. Grade `Perfect` = zero misses (gold ribbon also needs zero
>   Goods). Endless results always report grade `try_again` / not cleared (Endless has no grade).
>   League results add the stage's `targetColours` and the `colours` collected (see Colour balls).
> - **Boss Composure** reflects the colour goal: `1 - collected / 3`, so it empties exactly when the Final is won.
> - **Endless Circle:** the first verse is 100 BPM, then each verse gets a random BPM in 80-165 and every other
>   verse a twist (Boca Fechada or Reverse); it ends at 3 misses (after perk rescues).
> - **Party Mode (unlock all: every Josista, every cup and the Final)** and the sprite inspector are only offered in debug builds (`isDebugMode()`), not
>   in normal Title settings. The SKIP / LB RB LB RB cheat (`cheatWin`) is debug-only too, like the other hub
>   games; it wins the current League stage through the normal results flow and does nothing in Endless.
> - **Demo:** the title's **Demo** button plays a random League stage from a cup already open with the current
>   squad, at the hands of an autopilot (`engine/autopilot.ts`: collects a colour ball as soon as it may, then plays
>   every due beat with the input the chart expects). No briefing, nothing saved; touch controls hide, and any key,
>   tap or pad button (or 3 s after the match ends) returns to the title.
> - **Tutorial (stage 0, `engine/tutorial.ts`):** the first card on the League screen, always open (pad focus starts
>   there until it is cleared or any stage is). It skips Squad Select and the briefing and plays the plain song at
>   80 → 92 BPM with **coach cards**: Welcome (the goal) and Pass before the count-in, then the match freezes 1.5 beats
>   before the first Ti-ra / Bo-ta, Deixa ficar and zigue-zá, on the first colour ball, 2 beats before the practice
>   verse ("no more stops") and on the 3rd colour (cleared!). It lives outside `STAGES` (no recruit, grade, cup or
>   League count); a clear only sets `tutorialDone` (a check on its card). The pause menu has no Briefing there.
> - **Grand Final fusion:** before its briefing and count-in, the eight friends whose names make
>   Kafladidristemarmaris (everyone but Bia) converge and fuse into his portrait under "Eight friends. One boss."
>   (3.8 s, `FUSION_REVEAL_MS`, with a fusion sound), every time the Final starts.
> - **Squad Select** is shown before every match (also before 5 recruits, as a table preview / Captain picker).
> - **Pre-stage briefing:** after Squad Select and before the count-in, a card lists what to do with the picked
>   controller's glyphs: stage 1 the basics (pass, Tira / Bota, Deixa ficar, zigue-zá, the 3-colour goal), later
>   stages only what is new in League order (moves, variants, tempo / lights / d20 / Reverse twists, derived in
>   `engine/briefing.ts`), the Final the boss rules. It shows the first time each stage is played
>   (`briefedStages` in the save, cleared by reset; Party Mode too, never in Endless) and the pause menu's
>   Briefing button reopens it. The match clock waits for it; the A / B confirm is ignored until released.
> - **Save shape:** roster fields are grouped under `roster`; the save also keeps `touchDpad`, `musicVolume` and
>   `effectsVolume` (separate music / SFX gains) alongside mute, Pure Ear and the audio offset.
> - **Controls:** the basic song stays on directions (arrows / WASD, D-pad / left stick, swipes): pass / feint
>   Right / Left (flipped by Reverse), Tira Up, Bota Down; Freeze / thaw ride the pass direction too. Sip, Across
>   and Slam have their own face buttons, never flipped by Reverse: **Y** Across, **X** Sip, **B** Slam. **A** only
>   collects colour balls and is never part of the music. Keyboard mirrors the pad as an
>   I / J / K / L diamond (I = Y, J = X, K = A, L = B). A wrong button on a beat is a miss, like a wrong
>   direction. Cues (table, karaoke strip, NEW MOVE!, How to play) draw the button glyph: the coloured Xbox
>   button, or its keycap when keyboard is the picked controller; Glitch jitters it like an arrow.
> - **Touch:** swipes on the stage always work; an optional on-screen D-pad can be turned on in Settings. Four
>   round A / B / X / Y buttons (Xbox diamond) sit beside the stage whenever touch is the picked controller (or
>   the D-pad is on); A is labelled Collect.
> - **Colour balls (League goal, incl. the Final; Endless unchanged):** all balls are white. Each stage asks for 3
>   colours from yellow / green / blue / red / purple / orange, seeded by stage id (`engine/colours.ts`); the HUD
>   shows 3 outlined slots that fill when collected, plus a thin charge bar.
>   - **Meter:** the final awarded points of correct beats (multipliers and perks included) charge it; it pauses
>     while a colour ball is pending / on the table and stops once the goal is complete. Base threshold =
>     `COLOUR_METER_SHARE` (0.125) × beats × 100, tuned so clean play spawns ~5-7 colour balls in 2 verses and
>     ~75% play 3-4. Full = chime, then at the next moment the table isn't mid-Across / frozen and North's ball is
>     still (nearly) in their hands, that ball turns into a still-needed colour and travels with the normal passes
>     (Reverse, holds, Across...). Only one at a time; none spawns unless it can reach South ≥ 1 beat before the end.
>   - **Collect:** A while it is in your hands (South) collects it: sparkle + sound, slot fills, ball turns white.
>     Back at North uncollected, it fades ("lost" sound) and every loss cuts the next threshold 15% (floor 50%).
>   - **Collect beats:** when it spawns (its route is fixed by the chart) the player's beats from just after it
>     lands at South through the beat that carries it away (+ Lantern grace) are marked `collect` and cued with
>     the A glyph in the karaoke strip and on the table instead of their arrow/button (rests and Sips never).
>     A collects and excuses one collect beat (the one it lands on, else the next open one): `judged = 'excused'`,
>     no points / combo change / miss, and excluded from accuracy totals. The original input is still judged
>     normally (ball moves on); nothing pressed is a normal miss. After collecting (or losing it) the remaining
>     collect beats revert to their usual cue. A on a collect beat's Good window counts as in your hands.
>   - **A is otherwise not a beat input:** it never judges or misses a beat. A with no colour ball in your hands
>     fumbles (bonk) and locks collecting for 1 beat. Constants live in `constants.ts`.
>   - **Clearing:** the 3rd colour shows **COMPLETE!** and the song plays on (bonus points). Cleared iff 3 colours;
>     grade still from accuracy but only when cleared (at least OK); uncleared = Try again. Cup trophies keep
>     using accuracy. `cheatWin` grants the 3 colours. Results show the 3 colour slots.
>   - **Perks:** Drica's Lantern Guide also lights the colour ball (glow trail) and keeps collecting open 1 beat
>     after it leaves your hands (Captain 2). Didigo's Surge Protector blocks also absorb A fumbles (shared count).
>     Points perks fill the meter faster naturally.
>   - **Teaching:** How to play has a Colour balls section; stage 1 shows "Collect 3 colours!" with the A glyph on
>     its first colour ball; collect beats show A in the cue line / table cue, plus an A prompt in the HUD (and beside
>     South when no collect beat is cued) while it is collectable.
> - **Title screen** shows the poster (`public/josistas/poster.jpg`, also the hub card) behind the menu via the shared
>   `TitleBackdrop`; its painted logo replaces the text title (kept for screen readers).
> - **Surprises:** "Who are you?" lists names only (3×3, alphabetical, like the other games). League stages have
>   host-free names (EN / PT): 1 Bakery Corner Kickoff / Pontapé da Padaria, 2 Festa Junina by Lanternlight /
>   Arraiá à Luz de Lampião, 3 Beach Kiosk Open / Aberto do Quiosque da Praia, 4 LAN House Invitational / Torneio
>   da Lan House, 5 Overpass Baile Funk / Baile do Viaduto, 6 Tavern Dice Night / Noite dos Dados na Taverna, 7
>   Mountain Winter Classic / Clássico de Inverno da Serra, 8 Neon Wrong-Way Semifinal / Semifinal Neon na
>   Contramão, 9 Handbrake Playoff / Playoff do Freio de Mão, 10 LNEJ Grand Final. The cup select never names or
>   pictures a host, even after a clear, so each host is a surprise in the match. Squad Select shows unrecruited
>   Josistas as locked silhouettes named "???".
> - **Cups (replace the 10-stage map):** Mario Kart-style cards: **Municipal Cup** (Copa Municipal, stages 1-3),
>   **State Cup** (Copa Estadual, 4-6), **National Cup** (Copa Nacional, 7-9) and the **LNEJ Grand Final** (10)
>   as a single-stage fourth card. Locked cards show only a lock; open cups list their stage names with grades,
>   plus moves / variants for cleared stages and the next one. Picking a cup → Squad Select → its 3 stages back to
>   back: the results show "Stage n/3" and **Next stage** (default); a failed stage (fewer than 3 colours) offers **Retry
>   stage** (default) or **Quit cup**. Recruits and grades are recorded on each clear as before, even if the cup is
>   then quit. After the third clear a trophy screen awards **Gold** (average accuracy ≥ 90%), **Silver** (≥ 80%)
>   or **Bronze**; the best trophy per cup is saved (`cupTrophies`) and shown on its card. Municipal is open;
>   finishing a cup opens the next and the National Cup opens the Final. Older saves count a cup whose stages are
>   all cleared as finished (Bronze), and the Final as open once stages 7-9 (or 10) are cleared. The SKIP cheat
>   wins the current stage and the cup run carries on.
> - **Stage length:** every stage, the Grand Final included, plays the song **twice** (2 verses) so it stays snappy.
>   Each §8 tempo curve is cut to two tempos (e.g. Bakery Corner 92 → 112, Handbrake Playoff 148 → 92). The Tavern rolls a d20
>   for each round (see Signature moves). The Grand Final is samba at 110, then a rock round ramping to 146 that opens with a
>   Reverse-horn foul.
> - **Menu music:** the title loop is Escravos de Jó itself, super fast (216 BPM) and an octave up.
>
> - **Signature moves:** stages bring their own moves so verses don't repeat. They are data
>   (`src/engine/moves.ts`, plans in `stages.ts`): `verseActions(moves, level, variants)` transforms the basic
>   chart; variants go in first, then moves, and a move only takes over beats that are still plain passes. All
>   four Josistas do every move together; only the player's input is judged. Move names never mention a host.
>   - **Sip** (`sip` + `sip_release`, X): press X on a long note and keep holding, let go on its end beat ("Jó"
>     2 → "jo" 3.5, "Jó" 10 → 11.5, "gá" 14 → 15.5). Judged on the press and on the release; letting go outside the
>     Good window (early or late) is a miss, and a release only counts once its press landed. The ball is held
>     up (steam) while sipping. Release = J key-up, pad X released (detected on the poll), or the finger lifting
>     off the on-screen X (`pointerup`).
>   - **Glitch:** visual only. The cues (arrows and button glyphs, table and karaoke strip) stutter, jitter and flicker with cyan /
>     magenta ghosts for whole phrases (0-6 and 26-32; full: 0-14 and 26-40). The jitter is keyed to the beat, so
>     pause freezes it; reduced motion shows a still chromatic split instead. Beats, inputs and timing are
>     unchanged.
>   - **Across** (`across`, Y): Y on a pass beat (6, 28; full: 0, 6, 8, 28, 36) lobs every ball straight
>     over the table centre to the seat opposite (2 seats).
>   - **Freeze** (`freeze` + `thaw`, pass direction, cue arrow + ❄): pass on the ❄ beat (Right, or Left when
>     reversed) and the ball hangs mid-arc in frost; pass again on the next eighth to land it (4 → 5.5, 12 → 13.5;
>     full adds 26 → 27.5, 34 → 35.5).
>   - **Slam** (`slam`, B): B on "bo" (18) and B again on "ta" (19), with a heavy double squash. The
>     second is the emphasis, so Mariana's multiplier applies to it. Once per verse (only "bo-ta" fits it).
>   - **d20 picks (Tavern):** an opener roll on beat 1 picks the first round's move from those met so far (Sip,
>     Glitch, Across); the chorus roll (still at beat 34 before round 2) keeps its Slow / Fast / Reverse outcome
>     and also picks a move or a variant (`(roll - 1) % table length`, seeded; Boca Fechada can't come up on a
>     Reverse roll). The d20 on screen shows what it picked.
> - **Verse variants** reuse the basic actions on melody syllables: **tira-bota twice** (lift 16, drop 17, lift
>   18, drop 19 with emphasis), **Boca Fechada** (the existing hum modifier), **double zigue** (feints on 30,
>   30.5, 31, 31.5 then zá 32; same 38-40), **double time** (extra passes on 3.5, 4.5, 5.5, 11.5, 12.5, 13.5,
>   "jo-ga-vam ca-xan"), **trap** (on two Deixa ficar rests, 21 and 23, the teammate feeding the player fakes a
>   pass at them; still no press).
> - **Per-stage layout** (verse 1 introduces the move, verse 2 uses it more and adds the variant): 1 Bakery
>   basics; 2 Festa Junina: dim lights, v2 tira-bota twice; 3 Beach Kiosk: Sip, v2 Sip full + Boca Fechada; 4 LAN
>   House: Glitch, v2 Glitch full + double zigue; 5 Overpass: Across, v2 Across full + double time; 6 Tavern: d20
>   picks; 7 Winter: Freeze, v2 Freeze full + trap; 8 Neon Semifinal: Reverse flips, v2 double zigue; 9 Handbrake
>   Playoff: Slam, v2 Slam +
>   double time; 10 Grand Final: v1 Sip, Across, Slam, Glitch + double time, double zigue, Boca Fechada; v2
>   (Reverse rock) Freeze, Across, Glitch full + tira-bota twice, trap. Tempo and twists stay as before. Endless
>   adds one random move per verse from verse 2 on (full from verse 5) and a random variant on non-twist verses.
> - **NEW MOVE!** a callout burst (EN/PT) a few beats before a move first appears in a match. How to play lists
>   every move and variant and explains the cups and trophies.
> - **Seated sheets (replace §A's 512x256 4x2):** `1024x1536`, a 4x6 grid of 256 px cells, baseline y = 248.
>   Rows 1-2: the 8 front poses (North; South's `oops` / `cheer`). Rows 3-4: the same poses in side view facing
>   right (West as drawn, East mirrored). Rows 5-6: the back view of `bob_1`-`hands_up`: the player's South seat
>   plays with its back to the camera, facing into the table, and turns to the camera only for mistakes and
>   celebrations. Row 6 ends with `portrait` (a bust used by every menu portrait; sheets without one crop a front
>   pose) and a spare cell (not used). For 1 beat after collecting a colour ball South shows its front `cheer`
>   with the ball drawn between the fists at `COLLECT_BALL_ANCHOR` (128, 28, r 16); `oops` wins over it. From
>   behind its right is screen right. The procedural chibi paints all
>   three views. Older sheets still load: 1024x1024 (no back view: South uses the front view) and 512x256 (front
>   view at every seat, West mirrored). Seats are drawn bigger (about 112-136 px of the 480x270 stage), the side
>   seats' hands on their landing circles, South's back view 8 px lower so its head clears its circle, North
>   (104 px) drawn behind the table with its bench and legs clipped under the far rim (`NORTH_TUCK_Y`), and the
>   boss shifted left of North with its props on its far side.

# TD Josistas — Liga Nacional de Escravos de Jó (LNEJ)

## Complete Build & Copilot Specification

> **How to use this file:** Drop this file into your repository (e.g., `games/td-josistas/td_josistas_spec.md`). Review the **Product Defaults** table in Section 2, adjust any checkbox you want to change, and feed the **Phased Copilot Prompts** in Section 11 to GitHub Copilot one phase at a time.

---

## 1. Project Overview

**TD Josistas** (_Liga Nacional de Escravos de Jó_) is a solo, _Rhythm Heaven_–inspired rhythm game built for the `td-fliperama` hub (`games/td-josistas/`). It transforms the classic Brazilian circle game _Escravos de Jó_ into a deadpan Olympic-broadcast championship—complete with jersey numbers, stadium lights, a live BPM speedometer, dog referees, and the Golden Caxangá Trophy.

The players are called **Escravos Josistas**, members of the **National Team** competing in the 10-stage **National League of Escravos de Jó (LNEJ)**.

### Core Goals

- **Start Solo, Recruit Your Squad:** On first launch, choose your own character from the 9 Josistas. You start with **only that character**. Beating each league stage recruits its host onto your National Team (with the option to swap your **Captain**). Once you have **more than 4** Josistas, you must pick the **4 active players** for the table (`1` Captain + `3` teammates) while the rest cheer from the bench.
- **Animated 4-Ball Circle:** Four players sit around a 3/4 angled regulation table, passing 4 colored league balls in lockstep with the beat—complete with parabolic arcs, squash-and-stretch, chalk puffs, feints, and slapstick fumble bonks.
- **Pure MIDI + Dynamic Tempo:** All music is synthesized MIDI powered by `shared/music/`, with beat-synced karaoke text on screen. Every stage features a **dynamic tempo map** that both **speeds up and slows down** (instant steps and smooth ramps).
- **Squad Powers & Captain Boosts:** Every drafted Josista contributes a passive perk to the match, and whoever you appoint as **Captain** gains a **Captain Boost** (stronger potency or extra charges).
- **100% Replaceable Sprite Pipeline:** Lean `128x128` sprite sheets with `#FF00FF` chroma-keying and procedural Canvas fallbacks so you can drop in AI-generated art later with **zero code changes**.

---

## 2. Product Defaults (Configure Before Coding)

Sensible defaults are pre-selected below. **Copilot should follow the checked `[x]` options** unless you change them first.

| Decision                       | Default Choice                                                                                                  | Alternatives                                 |
| :----------------------------- | :-------------------------------------------------------------------------------------------------------------- | :------------------------------------------- |
| **Repo / Hub**                 | `[x]` **`td-fliperama`** (`games/td-josistas/`)                                                                 | `[ ]` Standalone app                         |
| **UI Language**                | `[x]` **English UI**; classic **Portuguese karaoke lyrics** for the song                                        | `[ ]` Wire `shared/i18n.ts` EN/PT for all UI |
| **Action Cue Overlay**         | `[x]` **On by default** (`->`, `^`, `v`, `HOLD`, `-> <- ->`) + **Pure Ear** toggle                              | `[ ]` Pure Ear by default                    |
| **Empty Seats (Roster `< 4`)** | `[x]` **LNEJ Rookie Stand-ins** (pass cleanly on beat, no passive perk)                                         | `[ ]` Shared Dogs sit at empty seats         |
| **Shared Dogs (`dog-1..4`)**   | `[x]` **LNEJ Referees** (blow whistles on tempo shifts, retrieve fumbled balls)                                 | `[ ]` Disabled                               |
| **Timing Windows**             | `[x]` `Perfect` $\pm 45\text{ ms}$, `Good` $\pm 100\text{ ms}$ (plus `$\pm 150\text{ ms}$` calibration setting) | _(Tunable in `constants.ts`)_                |
| **Tech stack**                 | `[x]` **TypeScript + Vite + React + HTML5 Canvas 2D** (Vitest for engine tests)                                 | _(Matches repo)_                             |
| **Persistence**                | `[x]` **LocalStorage** (starter, unlocked roster, captain, active 4, grades, calibration, mute)                 | `[ ]` None                                   |

---

## 3. Architecture & Audio-Clock Discipline

In a rhythm game, **never** drive note judgment from `requestAnimationFrame` delta accumulation—frame jitter will drift off the music within seconds. Schedule both MIDI synthesis and input judgment strictly against Web Audio's `AudioContext.currentTime` (minus the user's `audioOffsetSec` calibration).

### Logical Canvas & Layout

- **Logical canvas:** `480` by `270` (`16:9` widescreen retro ratio, scaled cleanly to fill desktop, tablet, and landscape phone viewports; portrait phones show a letterboxed view with a "rotate your phone" hint).
- **Arena view:** Top-down 3/4 angled stadium with cheering benched Josistas in the upper stands, a glowing circular LNEJ regulation table in the center with 4 painted landing circles (`South`, `East`, `North`, `West`), and the user's **Captain** always anchored at `South` (bottom) so Left/Right directions never feel inverted.
- **Karaoke strip:** Chunky, high-contrast broadcast lyric bar docked cleanly near the top or bottom of the table, highlighting each syllable on the exact beat alongside optional directional icons.

### Shared `td-fliperama` Modules to Reuse

- `shared/music/` (`score.ts`, `synth.ts`, `midi.ts`)
- `shared/gamepad.ts` & `shared/useGamepadMenu.ts`
- `shared/dogs.tsx` (`shared/assets/dogs/dog-1..4.png` as official LNEJ Referees)
- `shared/ui/` (`kit.tsx`, `controls.tsx`, `CalloutBurst.tsx`, `theme.css`)
- `shared/HubLink.tsx`

### Suggested Folder Structure

```text
games/td-josistas/
├── assets/
│   ├── characters/
│   │   ├── _template/seated_4x6.png
│   │   └── <id>/sheet.png              # 9 playable + kafladidristemarmaris + rookie
│   └── objects/
│       ├── _template/balls_fx_4x4.png
│       └── balls_fx.png                # 10 league balls, rookie ball, shadow, puffs, sparks, flag
├── scripts/
│   ├── generate-templates.ts           # Writes labeled #FF00FF templates
│   └── export-midi.ts
├── src/
│   ├── audio/
│   │   ├── tempoMap.ts                 # Piecewise beat <-> seconds integrator (steps + ramps)
│   │   ├── melody.ts                   # Canonical C-major Escravos de Jo MIDI melody & lyrics
│   │   ├── remixer.ts                  # Transposes melody, swaps synth patches & backing grooves
│   │   ├── scheduler.ts                # Web Audio lookahead scheduler locked to currentTime
│   │   └── soundEngine.ts              # Wood clack, whistle, record scratch, bonk, crowd cheers
│   ├── engine/
│   │   ├── constants.ts                # Timing windows, grade thresholds, pass durations
│   │   ├── types.ts                    # Strict TS types & discriminated unions
│   │   ├── prng.ts                     # Seeded mulberry32 (for Marcelo's d20 & Endless mode)
│   │   ├── josistas.ts                 # 9 playable Josistas + Boss specs, perks & descriptions
│   │   ├── perks.ts                    # Pure perk evaluator (combines 1 Captain + up to 3 teammates)
│   │   ├── stages.ts                   # 10-stage LNEJ Season + Endless Circle generator
│   │   ├── chartBuilder.ts             # Expands verses + tempo curves + twists into BeatEvents
│   │   ├── judge.ts                    # Evaluates player input vs. BeatEvents (incl. rests)
│   │   └── simulation.ts               # Pure stepSimulation() + ball trajectory solver
│   ├── renderer/
│   │   ├── chroma.ts                   # #FF00FF chroma-key helper
│   │   ├── spriteBank.ts               # Manifest of all sheets & fallback flags
│   │   ├── proceduralFallback.ts       # Stylized seated character mocks + league balls
│   │   ├── tableRenderer.ts            # Stadium, bench crowd, regulation table, lights, BPM dial
│   │   └── canvasRenderer.ts           # Layered draw pipeline (stadium -> characters -> balls -> FX)
│   ├── state/
│   │   └── useSaveStore.ts             # LocalStorage persistence & recruitment helpers
│   ├── ui/
│   │   ├── GameCanvas.tsx              # rAF loop, keyboard/gamepad/swipe listeners
│   │   ├── ChooseStarter.tsx           # First-launch "Who are you?" screen (1 of 9)
│   │   ├── SquadSelect.tsx             # Draft 4 active Josistas (when > 4) + swap Captain
│   │   ├── LeagueMap.tsx               # 10-stage LNEJ bracket + Endless mode entry
│   │   ├── Hud.tsx                     # Karaoke bar, BPM speedometer, Hype/Composure bars, combo
│   │   ├── CalibrationModal.tsx        # Tap-to-sync +/- ms audio offset tool
│   │   ├── SpriteInspector.tsx         # Preview & verify replaceable 4x6 / 4x4 PNG sheets
│   │   ├── TouchControls.tsx           # Swipe overlay + optional compact D-pad buttons
│   │   └── Menus.tsx                   # Title, Pause, Recruit Modal, Stage Grade, Trophy Victory
│   ├── App.tsx
│   └── main.tsx
├── index.html
└── td_josistas_spec.md
```

---

## 4. Core Loop, Controls & Ball Animations

### Controls (D-Pad / Arrows / WASD / Touch Swipes)

Support keyboard (`Arrow Keys` or `WASD`), SNES/USB gamepad (`shared/gamepad.ts` D-pad), and **touch swipes** (`>= 24 px` drag threshold, plus an optional compact D-pad toggle).

| Action                         | Input                                           | Lyric Moment                                       | Gameplay Meaning                                        |
| :----------------------------- | :---------------------------------------------- | :------------------------------------------------- | :------------------------------------------------------ |
| **Pass**                       | `Right` _(or `Left` in Reverse)_                | _Escravos de Jó / jogavam caxangá / guerreiros..._ | Pass your ball to the next neighbor on the beat.        |
| **Lift (_Tira_)**              | `Up`                                            | _Ti-ra!_                                           | Lift your ball straight up off the table.               |
| **Drop (_Põe_)**               | `Down`                                          | _Põe!_                                             | Slam your ball back down onto the landing circle.       |
| **Hold (_Deixa ficar_)**       | **No input**                                    | _Dei-xa fi-car!_                                   | Hands up! Pressing any direction breaks your streak.    |
| **Zig-Zag (_Zigue-zigue-zá_)** | `Right`, `Left`, `Right` _(flipped in Reverse)_ | _Zi-gue, zi-gue, zá!_                              | Feint toward neighbor, pull back, release pass on _zá!_ |
| **Pause / Mute**               | `Start` / `Enter` / `P` and `M`                 | Anytime                                            | Pause (suspends `AudioContext`) / Mute.                 |

### The 4-Seat Table & Ball Animations

Four painted landing circles sit at `South` (player), `East`, `North`, and `West`. Each ball starts tinted in its owner's signature color with an LNEJ stripe so you can watch all 4 balls physically orbit the table.

- **Normal Pass (`pass_right`):** Counter-clockwise (`South -> East -> North -> West -> South`) along a snappy parabolic hop with a curved arc trail, squash-and-stretch on landing, chalk puff, and wooden _clack_ right on the beat.
- **Reverse Pass (`pass_left`):** Clockwise (`South -> West -> North -> East -> South`) whenever a Reverse section is active.
- **Tira (`lift`):** Pops the ball straight up above the player's hands (`z` height rises) while its elliptical shadow on the table shrinks.
- **Põe (`drop`):** Slams the ball straight back onto the circle with a heavy squash frame and subtle micro-shake.
- **Deixa ficar (`hold`):** All 4 Josistas throw their hands up (`hands_up` pose); the balls sit dead-still and faintly wobble. An accidental tap slaps your ball off-center with a buzz.
- **Zigue-zigue-zá (`feint_fwd`, `feint_back`, `pass_fwd`):**
  1. `feint_fwd`: Half-arc toward neighbor (almost kissing their ball).
  2. `feint_back`: Quick yank back to center circle.
  3. `pass_fwd`: Whipped full pass right on _zá!_ with a spark burst.
- **Fumble / Miss:** Your ball stays put while the incoming ball arrives—they **bonk** together and scatter toward the floor, a yellow referee flag pops up, a Dog Referee runs/pops in briefly, and all 4 balls smoothly snap back onto their circles on the next downbeat so one mistake never soft-locks the song.

### Timing Windows & Grading

- **`Perfect`:** $|\Delta t| \le 45\text{ ms}$ _(base; widened by Flaviane)_.
- **`Good`:** $45\text{ ms} < |\Delta t| \le 100\text{ ms}$.
- **`Miss`:** $|\Delta t| > 100\text{ ms}$, wrong direction, or accidental input during a `hold` (_Deixa ficar_) beat.
- **Stage Grades (based on accuracy percentage):**
  - `Perfect`: $100\%$ (zero misses, all `Perfect` or `Good` — gold ribbon if 100% `Perfect`).
  - `Superb`: $\ge 90\%$ (clears stage).
  - `OK`: $\ge 70\%$ (clears stage & recruits host).
  - `Try Again`: $< 70\%$ (offer Retry Stage or Change Squad).

---

## 5. Recruitment, Captain & Squad Selection

### 1. First Launch ("Who Are You?")

- If no save exists in `localStorage`, boot into **`ChooseStarter.tsx`** listing all **9 playable Josistas**.
- Picking a character (e.g., `Kavis`) sets:
  - `starterId = 'kavis'`
  - `unlockedIds = ['kavis']`
  - `captainId = 'kavis'`
  - `activeSquadIds = ['kavis']`
- Include a **"Reset Save"** button (with confirmation) and an **"Unlock All (Party Mode)"** toggle in Title screen settings.

### 2. Playing With Fewer Than 4 Recruits (Early Season)

- The regulation table always has **4 seats** so the 4-ball circle passing animation works identically from Match 1.
- When `activeSquadIds.length < 4`, the remaining seats (`East`, `North`, `West`) are automatically filled by **LNEJ Rookie Stand-ins** (generic numbered `#00` training mannequins with neutral gray/white league balls).
- Rookie Stand-ins **always pass cleanly on beat** and grant **no passive perk**.

### 3. Recruiting After Beating a Stage

- Clearing Stage $N$ (`OK` or better) hosted by a **locked** Josista adds them to `unlockedIds` and triggers a celebratory **"NEW JOSISTA RECRUITED!"** modal displaying their card, passive perk, and Captain Boost.
- **Auto-add while roster $\le 4$:** If `unlockedIds.length <= 4`, the newly recruited Josista immediately takes an open seat at the table (replacing a Rookie Stand-in).
- **Change Captain option:** Right on the Recruit modal (and anytime on the pre-match `SquadSelect` screen), the player can click **"Make Captain"** to put any unlocked Josista in the `South` seat and activate their boosted **Captain Perk**.
- **Starter's own stage:** When the player reaches the stage hosted by their own `starterId` (already unlocked), clearing it marks their **Home Exhibition** complete and awards a bonus trophy stamp without duplicating them in `unlockedIds`.

### 4. Drafting 4 Once Roster `> 4`

- The moment `unlockedIds.length >= 5`, the **4-seat Squad Draft** activates on `SquadSelect.tsx` before every match (with your previous 4 pre-selected for quick retries).
- The player must have **exactly 4** Josistas selected (`1` Captain + `3` teammates) to click **Start Match**.
- Any unselected unlocked Josistas (plus locked ones) are shown on the **Bench** and visually cheer from the stadium stands during the match.

---

## 6. Main Melody (C Major, MIDI-Ready) & Dynamic Tempo

Store **one** canonical melody sequence in `src/audio/melody.ts` (in **C Major**, 4/4 pulse, default `100 BPM`, 1 steady pass per beat). Every remix in `remixer.ts` transposes the key, swaps synth patches (lead, bass, chords), applies optional swing, and layers a backing groove without rewriting the beat chart.

_(Note: This follows the standard Brazilian folk melody; regional variants exist—such as extending "deixa ficar"—so keep the sequence array easy to tweak by ear.)_

### Canonical Verse Table (16 Beats + Pickup)

| Phrase |    Beat Span    | On-Screen Text                  | Notes (C Major)               | MIDI Numbers        |  Chords   | Action Cue(s)                        |
| :----- | :-------------: | :------------------------------ | :---------------------------- | :------------------ | :-------: | :----------------------------------- |
| **1**  | Pickup + `0..3` | _Es-cra-vos de Jó_              | `G4` _(pickup)_ `C5 B4 A4 G4` | `67 \| 72 71 69 67` |    `C`    | `pass`, `pass`, `pass`, `pass`       |
| **2**  |     `4..7`      | _Jo-ga-vam ca-xan-gá_           | `A4 G4 A4 G4 F4 E4`           | `69 67 69 67 65 64` | `G7 -> C` | `pass`, `pass`, `pass`, `pass`       |
| **3**  |     `8..9`      | _Ti-ra, põe_                    | `G4 E4 \| G4`                 | `67 64 \| 67`       |    `C`    | `lift` (`^`), `drop` (`v`)           |
| **4**  |    `10..11`     | _Dei-xa fi-car_                 | `E4 G4 C5 E5 D5 C5`           | `64 67 72 76 74 72` | `G7 -> C` | `hold` (`HOLD`), `hold` _(no press)_ |
| **5a** |    `12..13`     | _Guer-rei-ros com guer-rei-ros_ | `G4 A4 G4 E4`                 | `67 69 67 64`       | `F -> C`  | `pass`, `pass`                       |
| **6a** |   `14..15.5`    | _Fa-zem zi-gue zi-gue zá!_      | `G4 A4 G4 \| B4 C5`           | `67 69 67 \| 71 72` | `G7 -> C` | `feint_fwd`, `feint_back`, `pass`    |
| **5b** |    `16..17`     | _Guer-rei-ros com guer-rei-ros_ | `G4 A4 G4 E4`                 | `67 69 67 64`       | `F -> C`  | `pass`, `pass`                       |
| **6b** |   `18..19.5`    | _Fa-zem zi-gue zi-gue zá!_      | `G4 A4 G4 \| B4 C5`           | `67 69 67 \| 71 72` | `G7 -> C` | `feint_fwd`, `feint_back`, `pass`    |

- **Percussion anchor:** Always keep a crisp wooden _clack_ track locked to the beat—especially when the melody drops out during _Boca Fechada_ (humming/percussion-only) sections, so the player never loses the groove.
- **Count-in:** Every match starts with a **4-beat whistle/clack count-in** (`1 - 2 - 3 - GO!`) before the first `Es-cra-vos de Jó` pickup.

### Piecewise Dynamic Tempo Map (`tempoMap.ts`)

Each stage defines an array of `TempoSegment` entries supporting both **instant steps** and **linear BPM ramps** (_accelerando_ and _ritardando_):

- For a constant-BPM segment of $\Delta b$ beats at BPM $T$:

  $$
  \Delta t = \frac{60 \cdot \Delta b}{T}
  $$
- For a linear BPM ramp from $T_0$ to $T_1$ over $\Delta b$ beats ($T_0 \ne T_1$):

  $$
  \Delta t = \frac{60 \cdot \Delta b}{T_1 - T_0} \cdot \ln\!\left(\frac{T_1}{T_0}\right)
  $$
- Precompute cumulative start times so `beatToSec(beat)` and `secToBeat(sec)` are exact inverses.
- **Broadcast cues:** The live **BPM Speedometer** flashes green on speed-ups and icy blue on slow-downs, paired with a quick referee whistle or pitch-bend cue right before the shift hits.

---

## 7. The 9 Josistas + Boss (Powers & Visual Reference)

Every Josista keeps their recognizable outfit from _TD Fight_, with a small **LNEJ jersey-number badge** and National Team ribbon rendered below their seat.

| \#  | Josista                   | Role          | Ball Color                    | Passive Squad Perk                                                                                                               | Captain Boost                               | Visual Details (for Mocks & AI Sheets)                                                                                                                                                                                                                                                                                |
| :-: | :------------------------ | :------------ | :---------------------------- | :------------------------------------------------------------------------------------------------------------------------------- | :------------------------------------------ | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
|  1  | **Bia**                   | Tempo         | Blue-Star (`#2563EB`)         | **Referee's Whistle:** Softens extreme tempo shifts (`-10%` on fast peaks, `+10%` on slow dips) with a clearer whistle count-in. | Softens extremes by `15%`                   | **10-year-old girl**, shoulder-length black hair with bangs, shorts, **royal blue t-shirt with tiny stars on it**.                                                                                                                                                                                                    |
|  2  | **Drica**                 | Readability   | Orange / Star (`#F97316`)     | **Lantern Guide:** Keeps a faint beat ring & ghost arrow visible during _Boca Fechada_ and blackouts.                            | Also highlights _Deixa ficar_ rests in gold | Warm light/white skin, long straight dark brown hair, **always smiling**. Tilted burnt-orange & espresso **witch hat** (gold buckle), busy floral/paisley orange & brown V-neck blouse.                                                                                                                               |
|  3  | **Flaviane**              | Timing        | Yellow / Mug (`#EAB308`)      | **Steady Caffeine:** Widens the `Perfect` window by `+15 ms`.                                                                    | `+22 ms`                                    | Light brown skin, long straight dark brown-black hair, cheerful smile. Yellow sleeveless crop tank, **casually keeps her white ceramic coffee mug** (navy rim) on the table beside her.                                                                                                                               |
|  4  | **Didigo**                | Safety        | Royal Blue / Bolt (`#1D4ED8`) | **Surge Protector:** Keeps `50%` of your combo after a miss; blocks `1` accidental tap on _Deixa ficar_.                         | `2` accidental-tap blocks                   | Light/white skin, short slightly wavy dark hair, trimmed dark beard & mustache, **round dark tortoiseshell glasses**. Bright royal-blue polo shirt, **dark electric cables coiled on forearms**.                                                                                                                      |
|  5  | **Kavis**                 | Score / Hype  | Emerald / Lime (`#10B981`)    | **Overdrive Streak:** Every 10-beat streak adds `+15%` score multiplier (up to `+60%`) with lightning arcs.                      | Up to `+90%`                                | Warm light brown skin, **massive wild untamed shoulder-length curly/frizzy mane** (high broad forehead, **no glasses**), full dark beard & thick mustache. Emerald-green retro graphic tee.                                                                                                                           |
|  6  | **Marcelo**               | Safety / Luck | Teal / d20 (`#0D9488`)        | **Critical Save:** Rolls a visible **d20** on any `Miss`—`15–20` (`30%`) saves it as `Good`; `20` adds a hype burst.             | Saves on `12–20` (`45%`)                    | Light/white skin, medium tousled curls (shorter/neater than Kavis, subtle salt-and-pepper), neatly trimmed dark beard, warm grin. Teal **d20** tee, brown leather wrist bracers.                                                                                                                                      |
|  7  | **Maris**                 | Safety        | Red / Frost (`#EF4444`)       | **Frost Cushion:** Converts your first `Miss` per match into a `Good` (freezes the ball mid-bonk).                               | `2` saves per match                         | Light/white skin, shoulder-length voluminous bouncy curly ringlets, **round dark tortoiseshell glasses**, shy bashful smile & blush. Bright red sleeveless athletic tank, **red cloth boxing wrist wraps**.                                                                                                           |
|  8  | **AStephanie**            | Chaos         | Violet / Void (`#A855F7`)     | **Void Compass:** Adds `+2 beats` of neon warning before every **Reverse** flip.                                                 | `+3 beats` + subtle screen-edge tint        | Light warm skin, **short voluminous asymmetrical curls** (dark brown w/ **blonde & vibrant purple streaks**), **no glasses**, small gold double hoop nose ring & earrings. Open cropped royal-blue utility jacket over violet crop tank, dark fingerless wraps.                                                       |
|  9  | **Mariana**               | Score / Hype  | Charcoal / Ember (`#334155`)  | **Aggressive Slam:** `Perfect` hits on _Põe!_ (`v`) and _Zá!_ (`->`) award **$2\times$ points** with a fiery ring.               | **$2.5\times$ points**                      | Light/white skin, long layered dark straight-wavy hair w/ side-swept bangs, small silver oval studs. **Permanent annoyed scowl—never smiles, even when cheering!** Matte-black sleeveless mock-neck top, fingerless gloves.                                                                                           |
| 10  | **Kafladidristemarmaris** | Boss / Secret | Rainbow (`#EC4899`)           | **Wildcard** _(secret unlock after beating Stage 10)_: Copies a random teammate's perk every verse!                              | Copies with Captain Boost                   | Warm light-medium skin, massive wild curly mane w/ bright blonde front streaks, full beard, round glasses, witch hat, **Mariana's furrowed brows + Drica's giant beaming grin**. Cropped blue jacket over layered green/teal/yellow/red shirts, mixed wraps/gloves/bracer/cables, **gripping Flaviane's coffee mug**. |

---

## 8. The 10-Stage National League Season & Boss

| \#  | League Round               | Host (Recruit) | Remix Style                      |   Key    | Tempo Curve (BPM)                | Signature Twist                                   |
| :-: | :------------------------- | :------------- | :------------------------------- | :------: | :------------------------------- | :------------------------------------------------ |
|  1  | **Bia's Qualifier**        | Bia            | Stadium samba-clap & whistle     |   `C`    | `92 -> 104 -> 112`               | Clean intro; crowd cheers on _zá!_                |
|  2  | **Drica's Open**           | Drica          | Cozy folk-waltz / acoustic pluck |   `G`    | `105 -> 84 (slow) -> 110`        | First _ritardando_ slow-down + soft lantern dim   |
|  3  | **Flaviane's Cup**         | Flaviane       | Café bossa / lo-fi               |   `F`    | `98 -> 78 (slow sip) -> 116`     | Light swing feel + _Boca Fechada_ verse           |
|  4  | **Didigo's Masters**       | Didigo         | 8-bit synth-pop                  |   `D`    | `118 -> 90 -> 128`               | Crisp sudden step-drops ("buffer lag") & spikes   |
|  5  | **Kavis's Invitational**   | Kavis          | SNES electro-funk                |   `C`    | `120 -> 138 -> 100 -> 142`       | Smooth tempo rollercoaster                        |
|  6  | **Marcelo's Tavern**       | Marcelo        | 16-bit harpsichord               |   `Dm`   | `115` _(d20: `85` / `135`)_      | d20 roll picks Slow, Fast, or Reverse each chorus |
|  7  | **Maris's Winter Classic** | Maris          | Frosty music box / chime-pop     |   `Eb`   | `112 -> 72 (deep freeze) -> 126` | Ultra-slow tension verse testing restraint        |
|  8  | **AStephanie's Semifinal** | AStephanie     | Retro synthwave / dark bass      |   `Am`   | `124 -> 108 -> 134`              | **Reverse** direction flips after every _zá!_     |
|  9  | **Mariana's Playoff**      | Mariana        | Heavy 16-bit rock / power chords |   `Em`   | `132 -> 148 -> 92 -> 152`        | Blistering speed with sudden brake-check drops    |
| 10  | **LNEJ Grand Final**       | _Boss_         | **Mega-Medley** _(all 9 styles)_ | Shifting | `110 -> 146 -> 76 -> 158`        | **Boss Match vs. Kafladidristemarmaris**          |

### Boss Match: Kafladidristemarmaris (Stage 10)

Rather than kicking out one of your teammates, **Kafladidristemarmaris** crashes the arena as the **Rogue Commissioner** looming above the regulation table with a giant stopwatch and megaphone—so all 4 of your drafted Josistas (and all 4 perks) stay active.

- **Telegraphed Boss Fouls** (between verses, 2-beat warning):
  - Slams the BPM dial to an extreme (`158 BPM` spike or `76 BPM` slow-mo).
  - Blows a Reverse horn (flips table direction).
  - Cuts the stadium lights (_Blackout_ — only Drica's Lantern Guide or audio clacks guide you).
  - Scrambles all 4 balls into flashing rainbow skins (visual distraction only).
- **Win Condition:** Every `Perfect` / `Good` chips down the Boss's **Composure Bar** and builds the National Team's **Hype Bar**. Finish the medley with $\ge 70\%$ accuracy to lift the **Golden Caxangá Trophy** and unlock **Kafladidristemarmaris** as a secret 10th playable Josista!

### Secondary Mode: Endless Circle

Unlocks from the start as a quick arcade mode. Draft your current squad and play a looping verse where BPM shifts randomly (`80` to `165 BPM`) and twists (_Boca Fechada_, _Reverse_) trigger every 2 verses until **3 misses**. Saves best streak and highest BPM survived in `localStorage`.

---

## 9. Replaceable Sprite Atlas Spec (`128x128` Cells)

All sheets use a solid **`#FF00FF` chroma-key background** and `128x128` cells. `chroma.ts` automatically strips opaque magenta pixels (Euclidean RGB distance `< 35` when corner `(0, 0)` is magenta). `scripts/generate-templates.ts` writes labeled guides for every sheet.

### A. Seated Josista Sheet — `512x256` (`4x2`) x 11

_(9 playable + Kafladidristemarmaris + 1 LNEJ Rookie Stand-in)_

|  Row  | Col 0                              | Col 1                      | Col 2                           | Col 3                         |
| :---: | :--------------------------------- | :------------------------- | :------------------------------ | :---------------------------- |
| **0** | `bob_1` _(idle beat 1 / portrait)_ | `bob_2` _(idle beat 2)_    | `pass_right` _(reaching right)_ | `pass_left` _(reaching left)_ |
| **1** | `lift` _(holding ball up)_         | `hands_up` _(Deixa ficar)_ | `oops` _(fumble / surprised)_   | `cheer` _(victory / zá!)_     |

### B. Balls & FX Sheet — `512x512` (`4x4`)

|  Row  | Col 0          | Col 1                | Col 2           | Col 3             |
| :---: | :------------- | :------------------- | :-------------- | :---------------- |
| **0** | `ball_bia`     | `ball_drica`         | `ball_flaviane` | `ball_didigo`     |
| **1** | `ball_kavis`   | `ball_marcelo`       | `ball_maris`    | `ball_astephanie` |
| **2** | `ball_mariana` | `ball_kafla_rainbow` | `ball_rookie`   | `shadow_circle`   |
| **3** | `chalk_puff`   | `impact_spark`       | `ref_flag`      | `whistle_star`    |

---

## 10. Complete TypeScript Data Models

```ts
// games/td-josistas/src/engine/types.ts

export type GameMode = 'league' | 'endless';

export type JosistaId =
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

export type SeatOccupant = JosistaId | 'rookie';
export type SeatIndex = 0 | 1 | 2 | 3; // 0=South (player), 1=East, 2=North, 3=West

export type GamePhase =
  | 'choose_starter' // First launch: pick 1 of 9
  | 'title'
  | 'league_map' // 10-stage bracket + Endless button
  | 'squad_select' // Pick 4 (when unlocked > 4) + set Captain
  | 'playing'
  | 'paused'
  | 'stage_result' // Grade (Try Again / OK / Superb / Perfect)
  | 'recruit_modal' // "NEW JOSISTA RECRUITED!" + Make Captain option
  | 'league_victory' // Golden Caxanga Trophy screen
  | 'sprite_inspector';

export type BeatAction = 'pass' | 'lift' | 'drop' | 'hold' | 'feint_fwd' | 'feint_back';
export type PassDirection = 1 | -1; // 1 = counter-clockwise (Right), -1 = clockwise (Left)
export type InputDir = 'left' | 'right' | 'up' | 'down';
export type Judgment = 'perfect' | 'good' | 'miss';
export type StageGrade = 'try_again' | 'ok' | 'superb' | 'perfect';

export type TempoSegment = {
  startBeat: number;
  endBeat: number;
  startBpm: number;
  endBpm: number; // Equal to startBpm for constant tempo
};

export type VerseModifier = 'normal' | 'boca_fechada' | 'reverse' | 'blackout' | 'rainbow_balls';

export type BeatEvent = {
  id: number;
  beat: number;
  timeSec: number; // Precomputed via tempoMap.beatToSec(beat)
  action: BeatAction;
  direction: PassDirection;
  expectedInput: InputDir | null; // null for 'hold'
  lyric: string;
  isEmphasis: boolean; // True for 'drop' (Poe!) and 'pass' on 'za!'
  judged: Judgment | null;
};

export type JosistaSpec = {
  id: JosistaId;
  name: string;
  jerseyNumber: number;
  role: string;
  color: string;
  isSecretBoss?: boolean;
  perkName: string;
  perkDescription: string;
  captainBoostDescription: string;
  description: string;
};

export type ActivePerks = {
  perfectWindowBonusMs: number;
  lanternGuide: boolean;
  highlightRests: boolean;
  missSavesRemaining: number;
  keepHalfComboOnMiss: boolean;
  holdBlocksRemaining: number;
  d20SaveThreshold: number | null; // 15 (passive) or 12 (captain)
  tempoSoftenFactor: number; // 0, 0.10, or 0.15
  reverseWarningBeats: number; // 2 (base) + 2 or 3
  streakBonusPer10: number;
  streakBonusCap: number;
  emphasisMultiplier: number; // 1, 2, or 2.5
  wildcardActive: boolean;
};

export type BallState = {
  id: number;
  skin: SeatOccupant;
  seat: SeatIndex; // Current logical seat
  x: number; // Canvas screen coordinates
  y: number;
  z: number; // Height above table
  scaleX: number; // Squash & stretch
  scaleY: number;
  fumbled: boolean;
};

export type SaveData = {
  starterId: JosistaId | null;
  unlockedIds: JosistaId[];
  captainId: JosistaId | null;
  activeSquadIds: JosistaId[]; // Length 1..4; padded with 'rookie' at table
  clearedStages: number[]; // 1..10
  stageGrades: Record<number, StageGrade>;
  endlessBestStreak: number;
  endlessBestBpm: number;
  audioOffsetMs: number; // -150..+150
  pureEarMode: boolean;
  unlockAllPartyMode: boolean;
  muted: boolean;
};
```

---

## 11. Critical Edge Cases & Phased Copilot Build Plan

### Critical Edge Cases to Enforce

1. **Exact audio-clock sync:** Always compute `songTimeSec = audioCtx.currentTime - songStartTimeSec - (audioOffsetMs / 1000)`. On Pause, call `audioCtx.suspend()` and `audioCtx.resume()` on unpause so the beat cursor never jumps.
2. **Smooth tempo ramp math:** When `startBpm !== endBpm` in `tempoMap.ts`, use the logarithmic integral (`60 * dB / (T1 - T0) * Math.log(T1 / T0)`) and its exact exponential inverse for `secToBeat`. Add unit tests asserting `secToBeat(beatToSec(b))` equals `b` within `1e-6`.
3. **Hold (_Deixa ficar_) grading:** Never mark a `hold` beat `miss` while waiting for input. Only mark it `miss` if the player presses a direction inside its `Good` window (unless Didigo's `holdBlocksRemaining > 0`, which consumes a block and keeps the streak). Once `songTimeSec > event.timeSec + goodWindow`, auto-grade it `perfect`!
4. **Rookie Stand-in padding:** Always pad `activeSquadIds` to 4 seats using `'rookie'` at match start. Never grant perks for `'rookie'`. Ensure `captainId` is always at `SeatIndex 0` (`South`).
5. **Recruitment & `> 4` guard:** When `unlockedIds.length <= 4`, auto-append the newly recruited Josista to `activeSquadIds`. When `unlockedIds.length >= 5`, enforce `activeSquadIds.length === 4` before starting any match, and if the player removes the current Captain from the active 4, automatically prompt or reassign Captain to the first remaining active member.
6. **Fumble recovery:** On a `miss`, animate the two balls bonking and flag the Dog Referee, then cleanly snap all 4 balls back to their exact logical seats on the next whole beat so the visual state never desyncs from `chartBuilder.ts`.
7. **Swipe & hotkey hygiene:** Require a `>= 24 px` drag for touch swipes and trigger only once per pointer-down gesture. Guard keyboard shortcuts when typing in inputs, and prevent `Arrow`/`Space` scrolling.

### Phased Build Plan & Prompts

#### Phase 1 — Tempo Map, Melody & Core Rhythm Engine

> Read `games/td-josistas/td_josistas_spec.md` (Sections 3, 4, 6, 10, and 11). Create the headless rhythm engine under `games/td-josistas/src/`: `audio/tempoMap.ts` (exact logarithmic `beatToSec` / `secToBeat` for instant steps and linear BPM ramps), `audio/melody.ts` (canonical C-major _Escravos de Jó_ verse, MIDI numbers, chords, lyrics), `engine/constants.ts`, `engine/types.ts`, `engine/prng.ts`, `engine/chartBuilder.ts`, `engine/judge.ts` (including `hold` rest auto-pass and accidental tap detection), and `engine/simulation.ts` (4-seat ball orbit and parabolic arc interpolation). Write Vitest unit tests verifying `secToBeat(beatToSec(b))`, `hold` beat grading, `zigue-zigue-za` sequence, and fumble recovery.

#### Phase 2 — MIDI Scheduler, Remixer & Sound Engine

> Read `games/td-josistas/td_josistas_spec.md` (Sections 3, 6, and 8). Build `src/audio/remixer.ts` (transposes the canonical melody, swaps synth patches via `shared/music/`, supports _Boca Fechada_ hum-only mode, and layers 10 distinct genre backing grooves), `src/audio/scheduler.ts` (Web Audio lookahead scheduler locked to `AudioContext.currentTime` and `tempoMap.ts`, with clean `suspend`/`resume` pause), and `src/audio/soundEngine.ts` (crisp wood clack anchor, referee whistle, ball bonk, record scratch, crowd cheer, `M` mute toggle).

#### Phase 3 — 4-Seat Table Renderer, Ball Animations & Sprite Pipeline

> Read `games/td-josistas/td_josistas_spec.md` (Sections 4 and 9). Build `src/renderer/` (`chroma.ts`, `spriteBank.ts`, `proceduralFallback.ts`, `tableRenderer.ts`, `canvasRenderer.ts`), `scripts/generate-templates.ts` (exports labeled `512x256` `4x2` seated templates and `512x512` `4x4` ball/FX template with `#FF00FF` background), `src/ui/SpriteInspector.tsx`, `src/ui/GameCanvas.tsx` (keyboard, `shared/gamepad.ts`, and `>= 24px` touch swipe support), and `src/ui/TouchControls.tsx`. Animate all 4 balls with parabolic pass arcs, squash-and-stretch, chalk puffs, _Tira_ pop, _Põe_ slam, _Zigue-zigue-zá_ feints, and fumble bonks. Integrate `shared/dogs.tsx` as LNEJ Referees.

#### Phase 4 — 9 Josistas, Perks, Recruitment & Squad Draft

> Read `games/td-josistas/td_josistas_spec.md` (Sections 5, 7, and 10). Implement `src/engine/josistas.ts` (all 9 playable Josistas + Kafladidristemarmaris with exact visual descriptions, roles, perks, and Captain Boosts) and `src/engine/perks.ts` (combines 1 Captain + up to 3 teammates, including Bia's tempo softening, Flaviane's `+ms` window, Drica's Lantern Guide, Didigo's rest blocks, Marcelo's visible d20 save, Maris's Frost Cushion, AStephanie's Reverse warning, Kavis's streak multiplier, Mariana's slam multiplier, and Kafla's Wildcard). Build `useSaveStore.ts`, `ChooseStarter.tsx` (starts with only 1 chosen character), `SquadSelect.tsx` (pads empty seats with `'rookie'` when `< 4`; enforces picking exactly 4 when `> 4`; allows swapping Captain anytime), and the `"NEW JOSISTA RECRUITED!"` modal with a "Make Captain" button. Write unit tests for perk stacking and recruitment rules.

#### Phase 5 — 10-Stage National League, Boss & Endless Mode

> Read `games/td-josistas/td_josistas_spec.md` (Section 8). Implement `src/engine/stages.ts` with all 10 LNEJ stages (tempo curves, keys, remix styles, twists including Marcelo's d20 chorus roll and AStephanie's post-_zá!_ Reverse flips) plus **Endless Circle** (random BPM/twists until 3 misses). Implement Stage 10's **Kafladidristemarmaris** Rogue Commissioner boss looming above the table with telegraphed Boss Fouls, Composure Bar, and Hype Bar. Build `LeagueMap.tsx`, `Hud.tsx` (beat-synced karaoke lyric strip, Pure Ear toggle, live BPM speedometer, combo, bars), `CalibrationModal.tsx` (tap-to-sync `+/- 150ms`), and `Menus.tsx` (Title, Pause, Stage Grade, League Victory, Reset Save, Party Mode Unlock All).

#### Phase 6 — Polish & `td-fliperama` Hub Wiring

> Polish visual cues (speedometer green/blue flash, screen-edge Reverse tint, visible d20 roll pop-up, benched Josistas cheering in the stands, portrait-phone rotate hint). Register **TD Josistas** in `src/games.ts`, `vite.config.ts`, and `README.md`. Do not commit yet; verify lint, typecheck, tests, and production build all pass.
