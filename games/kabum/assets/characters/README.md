# Character sheets

One sheet per bomber, saved as `<id>/sheet.png`: `kavis`, `flaviane`, `marcelo`, `mariana`, `didigo`, `drica`, `astephanie`, `maris`, `bia`, plus `kafladidristemarmaris` for the Campaign boss (for example `kavis/sheet.png`; the game draws the boss 1.5× larger). The game picks them up automatically; a missing sheet falls back to the procedural chibi.

- **Size:** 512×512 px, a 4×4 grid of 128×128 cells.
- **Background:** transparent, or solid `#FF00FF` magenta (keyed out automatically).
- **Facing:** the side row faces **right**; the game mirrors it for left.
- **Placement:** feet on the line at y = 114 of each cell, centered on x = 64. The `idle_down` head is cropped (x 14–114, y 2–102) as the portrait in menus and the status panels.
- **Frames**, left to right, top to bottom:

| Row | Cells                                                                    |
| --- | ------------------------------------------------------------------------ |
| 1   | `idle_down` · `walk_down_1` · `walk_down_2` · `action_down` (drop/throw) |
| 2   | `idle_up` · `walk_up_1` · `walk_up_2` · `action_up`                      |
| 3   | `idle_right` · `walk_right_1` · `walk_right_2` · `action_right`          |
| 4   | `carry_walk` (holding a bomb) · `stun_hurt` · `ko_faint` · `victory`     |

`_template/character_4x4.png` is the labeled guide with foot lines; draw over it. Regenerate it with `yarn templates:kabum`. Check a sheet in the Sprite inspector (title screen, debug mode only).
