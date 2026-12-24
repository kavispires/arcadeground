# Bomb and FX sheets

Two sheets live here. The game picks them up automatically; a missing one falls back to procedural art.

- **Size:** 512×512 px each, a 4×4 grid of 128×128 cells.
- **Background:** transparent, or solid `#FF00FF` magenta (keyed out automatically).

**`bombs.png`**, left to right, top to bottom:

| Row | Cells                                                                    |
| --- | ------------------------------------------------------------------------ |
| 1   | `bomb_std_1` · `bomb_std_2` · `bomb_std_3` (red flash) · `bomb_pierce_1` |
| 2   | `bomb_pierce_2` · `bomb_pierce_3` · `bomb_remote_1` · `bomb_remote_2`    |
| 3   | `bomb_remote_3` · `crumble_1` · `crumble_2` · `crumble_3`                |
| 4   | `shield_bubble` · `skull_floating` · `p1_arrow` · `drop_parachute`       |

**`flames_fx.png`**, left to right, top to bottom:

| Row | Cells                                                                  |
| --- | ---------------------------------------------------------------------- |
| 1   | `flame_center_1` · `flame_center_2` · `flame_center_3` · `flame_mid_1` |
| 2   | `flame_mid_2` · `flame_mid_3` · `flame_tip_1` · `flame_tip_2`          |
| 3   | `flame_tip_3` · `coin_bronze` · `coin_silver` · `coin_gold`            |
| 4   | `coin_bag` · `puff_1` · `puff_2` · `spark_burst`                       |

Keep flames bright: the game tints them toward each bomber's color. Mid and tip flames point **right**; the game rotates them for the other directions.

The templates are `_template/bombs_4x4.png` and `_template/flames_fx_4x4.png`; regenerate them with `yarn templates:kabum`.
