# Bia's sprite sheet

Bia has two outfits, picked on the title screen. Each one is a sheet in this folder:

- **`sheet-dress.png`**: her dress (the default).
- **`sheet-shorts.png`**: shorts and a blue shirt.

The game picks them up automatically. A missing outfit falls back to the other sheet; with no sheets at all, Bia is drawn as the vector placeholder character. To add another outfit, save `sheet-<name>.png` and add `<name>` to `BIA_SKINS` in `src/renderer/biaSprite.ts` (plus its label in `src/i18n/text.ts`).

- **Size:** 512×384 px, a 4×3 grid of 128×128 cells, transparent background.
- **Facing:** every frame faces **right**. The game mirrors her when she runs left.
- **Placement:** feet touching the bottom edge of each cell, centered horizontally. She should be about 112 px tall (the dashed box in the template is her 20×28 play box at 4× scale). Raised arms and the harpoon pose may go above the box.
- **Frames**, left to right, top to bottom:

| Row | Cells                                             |
| --- | ------------------------------------------------- |
| 1   | idle 1 · idle 2 · run 1 · run 2                   |
| 2   | run 3 · run 4 · climb 1 · climb 2                 |
| 3   | shoot (arm up) · fall · hit · cheer (stage clear) |

`_template/sheet_template.png` is a labeled guide with a stick figure in each pose; draw over it and save it as one of the outfit sheets above. Regenerate the guide with `yarn templates:bia-pop`. The layout lives in `src/renderer/biaSheet.ts`.

The cover poster is `public/bia-pop/poster.jpg` (1024×1024 JPEG, shown on the hub card and behind the title menu). The current one is a placeholder: replace the file to swap in the real art. `yarn templates:bia-pop` only writes the placeholder when that file is missing.
