# Racer sheets

One sheet per racer, saved as `<id>/sheet.png`: `bia`, `drica`, `flaviane`, `didigo`, `kavis`, `marcelo`, `maris`, `astephanie`, `mariana`, plus `kafladidristemarmaris` for the secret boss (for example `kavis/sheet.png`; the game draws the boss larger).

- **Size:** 512×512 px, a 4×4 grid of 128×128 cells.
- **Background:** transparent, or solid `#FF00FF` magenta.
- **Placement:** wheels on the line at y = 116 of each cell, centred on x = 64.
- **Facing:** the `*_right` frames turn to the **right**; the game mirrors them for left.
- **Frames**, left to right, top to bottom:

| Row | Cells                                                         |
| --- | ------------------------------------------------------------- |
| 1   | `rear_0` · `rear_right_1` · `rear_right_2` · `side_right`     |
| 2   | `front_right_1` · `front_0` · `rear_drift_hard` · `hop_air`   |
| 3   | `hit_spin_1` · `hit_spin_2` · `boost_lean` · `use_item`       |
| 4   | `victory_1` · `victory_2` · `portrait_happy` · `portrait_sad` |

The two portraits fill the whole cell (menus, results). `_template/racer_4x4.png` is the labeled guide.
