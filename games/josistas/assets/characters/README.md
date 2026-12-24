# Seated Josista sheets

One sheet per seat occupant, saved as `<id>/sheet.png`: `bia`, `drica`, `flaviane`, `didigo`, `kavis`, `marcelo`, `maris`, `astephanie`, `mariana`, the secret boss `kafladidristemarmaris`, and `rookie` (the `#00` LNEJ Rookie Stand-in). The game picks them up automatically; a missing sheet falls back to the procedural chibi.

- **Size:** 512×256 px, a 4×2 grid of 128×128 cells.
- **Background:** transparent, or solid `#FF00FF` magenta (keyed out automatically).
- **Facing:** front-facing, seated behind the table with arms reaching onto it. The West seat is mirrored by the game.
- **Placement:** the seat rests on the dashed line at y = 124 of each cell, centered on x = 64.
- **Frames**, left to right, top to bottom:

| Row | Cells                                                |
| --- | ---------------------------------------------------- |
| 1   | `bob_1` · `bob_2` · `pass_right` · `pass_left`       |
| 2   | `lift` · `hands_up` (Deixa ficar) · `oops` · `cheer` |

`_template/seated_4x2.png` is the labeled guide; draw over it. Regenerate it with `yarn templates:josistas`. Check a sheet in the Sprite inspector (title screen, debug mode only).
