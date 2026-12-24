# Arena tiles

One sheet per arena: `courtyard.png`, `factory.png`, `frost.png`, `temple.png`. The game picks them up automatically; a missing one falls back to procedural tiles.

- **Size:** 512×256 px, a 4×2 grid of 128×128 cells, drawn at 32×32 in the arena.
- **Background:** opaque. Tiles are not chroma-keyed, so magenta stays magenta.
- **Frames**, left to right, top to bottom:

| Row | Cells                                                                                       |
| --- | ------------------------------------------------------------------------------------------- |
| 1   | `floor_a` · `floor_b` (checker alternate) · `hard_wall` (pillar) · `soft_block` (breakable) |
| 2   | `border_wall` · `sudden_death_block` · `special_tile_1` · `special_tile_2`                  |

`special_tile_1` is the arena's gimmick tile: the conveyor belt (Factory, drawn flowing right; the game rotates and scrolls it), ice (Frost) or warp pad A (Temple). `special_tile_2` is warp pad B in Temple. Courtyard sprinkles `special_tile_1` and Frost sprinkles `special_tile_2` on a few floor tiles as decoration.

`_template/theme_4x2.png` is the labeled guide; regenerate it with `yarn templates:kabum`.
