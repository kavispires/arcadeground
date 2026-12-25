# Hero sheets

One sheet per playable hero, saved as `<id>/sheet.png`: `bia`, `drica`, `flaviane`, `didigo`, `kavis`, `marcelo`, `maris`, `astephanie`, `mariana`, plus `kafladidristemarmaris` (unlocked after beating the final boss). For example: `kavis/sheet.png`.

- **Size:** 512×512 px, a 4×4 grid of 128×128 cells.
- **Background:** transparent, or solid `#FF00FF` magenta (keyed out when the top-left pixel is magenta).
- **Placement:** feet on the line at y = 114 of each cell, centred on x = 64.
- **Facing:** every frame faces **right**; the game mirrors it for left.
- **Scale:** drawn at 0.68× when Small and 1.0× when Big or Powered (Powered adds an aura).
- **Frames**, left to right, top to bottom:

| Row | Cells                                            |
| --- | ------------------------------------------------ |
| 1   | `idle_1` · `idle_2` · `run_1` · `run_2`          |
| 2   | `run_3` · `skid` · `duck` · `jump_up`            |
| 3   | `fall_down` · `spin_1` · `spin_2` · `fire_throw` |
| 4   | `hurt` · `ko` · `victory` · `portrait`           |

`portrait` fills the whole cell (menus and the Swap Hero picker). `_template/hero_4x4.png` is the labeled guide (`yarn templates:boss-battles`). Missing sheets fall back to procedural art.
