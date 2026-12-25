# Boss sheets

One sheet per boss, saved as `<id>/sheet.png`: the nine regular bosses (`bia`, `drica`, `flaviane`, `didigo`, `kavis`, `marcelo`, `maris`, `astephanie`, `mariana`) and the final boss `kafladidristemarmaris`.

- **Size:** 512×512 px, a 4×4 grid of 128×128 cells.
- **Background:** transparent, or solid `#FF00FF` magenta (keyed out when the top-left pixel is magenta).
- **Placement:** feet on the line at y = 114 of each cell, centred on x = 64.
- **Facing:** every frame faces **right**; the game mirrors it for left.
- **Scale:** drawn at 1.45× for regular bosses and 1.85× for the final boss.
- **Frames**, left to right, top to bottom:

| Row | Cells                                                    |
| --- | -------------------------------------------------------- |
| 1   | `idle_1` · `idle_2` · `move_1` · `move_2`                |
| 2   | `jump_up` · `fall_down` · `telegraph_1` · `telegraph_2`  |
| 3   | `attack_1` · `attack_2` · `special_pose` · `hurt_recoil` |
| 4   | `invuln_shell` · `rage_roar` · `defeated` · `portrait`   |

`invuln_shell` is the boss's invulnerable pose (Snuggie, parasol, and so on). Rage effects (red tint, steam, anger vein, outline) are drawn by the game, so don't bake them in. `_template/boss_4x4.png` is the labeled guide (`yarn templates:boss-battles`). Missing sheets fall back to procedural art.
