# Props sheet (platforms & zones)

A single sheet saved as `props.png`: every platform and floor/area hazard zone in the boss rooms.

- **Size:** 512×640 px, a grid of 128×128 cells, 4 across and 5 down.
- **Background:** transparent, or solid `#FF00FF` magenta.
- **Partial sheets work:** any empty cell keeps the code drawing.
- **Stretching:** platforms and zones vary in size, so each cell is stretched to fit:
  - **Floating platforms** are drawn as a square as wide as the platform. The walkable surface is the red line a quarter of the way down (y = 32); art above it shows above the platform.
  - **Standing platforms** (`crate`, `goal`, `speaker`, `stack`) fill the cell from the walkable top (cell top) down to the floor (cell bottom).
  - **Zones** fill the zone's box: the floor strip for `zone_puddle` and `zone_tremor`, from the lava surface to below the floor for `zone_lava`, and the hazard's area for the others. Before a zone turns on, the same art blinks faintly as a warning.
- **Frames**, left to right, top to bottom:

| Row | Cells                                                      |
| --- | ---------------------------------------------------------- |
| 1   | `ledge` · `crate` · `goal` · `speaker`                     |
| 2   | `stack` · `staff` · `book` · `lantern`                     |
| 3   | `reformer` · `surfboard` · `towel` · `chandelier`          |
| 4   | `stage` · `zone_electric` · `zone_tremor` · `zone_puddle`  |
| 5   | `zone_spotlight` · `zone_band` · `zone_wave` · `zone_lava` |

`ledge` is the generic floating platform. `_template/props_4x5.png` is the labeled guide (`yarn templates:boss-battles`).
