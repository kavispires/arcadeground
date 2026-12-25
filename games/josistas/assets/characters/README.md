# Seated Josista sheets

One sheet per seat occupant, saved as `<id>/sheet.png`: `bia`, `drica`, `flaviane`, `didigo`, `kavis`, `marcelo`, `maris`, `astephanie`, `mariana`, the secret boss `kafladidristemarmaris`, and `rookie` (the `#00` LNEJ Rookie Stand-in). The game picks them up automatically; a missing sheet falls back to the procedural chibi.

- **Size:** 1024×1536 px, a 4×6 grid of 256×256 cells.
- **Background:** transparent, or solid `#FF00FF` magenta (keyed out automatically).
- **Rows 1–2, front view:** facing the camera, seated behind the table with arms reaching onto it. Used for the North seat (drawn behind the table: its far rim hides the bench and legs below about y = 228 of the cell, so keep the hands just above it), and for South's `oops` and `cheer` (the player turns to the camera on a mistake or a celebration). For one beat after South collects a colour ball it shows `cheer` and the game draws the ball centred on the dashed circle at (128, 28), radius 16, so keep the raised fists either side of it (a fumble's `oops` takes priority).
- **Rows 3–4, side view facing right:** the same eight poses in profile, seated, arms reaching right onto the table. Used as drawn for the West seat and mirrored for East, so keep lettering (jersey numbers) off it. A stool may be drawn under the figure.
- **Rows 5–6, back view:** seen from behind, seated, facing into the table with arms reaching forward onto it (jersey number on the back). Used for the South seat (the player) during play. From behind the character's own right is screen right: `pass_right` sweeps the hands to the right of the picture, `pass_left` to the left. Only the first six poses; row 6 ends with the two extra cells below.
- **Row 6, cell 3, `portrait`:** a front-facing head-and-shoulders bust filling the cell (not seated, no baseline), shown wherever the menus show a Josista (title screen, Squad Select, recruit banner). Sheets without it (or with the cell left empty) show a cropped front pose instead.
- **Row 6, cell 4, spare (not used):** the game ignores it; it can stay empty.
- **Placement:** the seat bottom (front and back views) or the shoes and stool feet (side view) rest on the dashed line at y = 248 of each cell. Centre the front and back views on x = 128. In the back view, keep the head low and the hands high (around y = 54 for `bob_1`): the hands frame South's ball circle and the head must stay below it.
- **Frames**, left to right, top to bottom:

| Row | Cells                                                        |
| --- | ------------------------------------------------------------ |
| 1   | `bob_1` · `bob_2` · `pass_right` · `pass_left` (front)       |
| 2   | `lift` · `hands_up` (Deixa ficar) · `oops` · `cheer` (front) |
| 3   | row 1's poses, side view facing right                        |
| 4   | row 2's poses, side view facing right                        |
| 5   | `bob_1` · `bob_2` · `pass_right` · `pass_left` (back)        |
| 6   | `lift` · `hands_up` (back) · `portrait` · spare (not used)   |

Older sheets still work: a 1024×1024 sheet (rows 1–4 only) has no back view, so South uses its front view; a 512×256 sheet (a 4×2 grid of 128 px front poses) uses its front poses at every seat, mirrored for West.

`_template/seated_4x6.png` is the labeled guide; draw over it. Regenerate it with `yarn templates:josistas`. Check a sheet in the Sprite inspector (title screen, debug mode only).
