# Power-up sheet

Save the sheet as `powerups.png`. The game picks it up automatically; without it, the procedural icons are drawn.

- **Size:** 512×512 px, a 4×4 grid of 128×128 cells.
- **Background:** transparent, or solid `#FF00FF` magenta (keyed out automatically).
- **Placement:** one centered icon per cell with a few pixels of margin. Icons are drawn at tile size (32 px) in the arena, so keep shapes bold.
- **Frames**, left to right, top to bottom:

| Row | Cells                                                           |
| --- | --------------------------------------------------------------- |
| 1   | `bomb_up` · `fire_up` · `full_fire` · `speed_up`                |
| 2   | `slow_down` · `bomb_kick` · `power_glove` · `boxing_glove`      |
| 3   | `remote_control` · `pierce_bomb` · `line_bomb` · `bomb_pass`    |
| 4   | `wall_pass` · `heart_armor` · `invincible_vest` · `skull_curse` |

`_template/powerups_4x4.png` is the labeled guide; regenerate it with `yarn templates:kabum`.
