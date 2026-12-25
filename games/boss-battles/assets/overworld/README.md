# Overworld map

The island map's backdrop, saved as `map.png` or `map.jpg` (currently `map.jpg`). It replaces the drawn sea and island. The game still draws the numbered node pads, each boss's marker, the cleared flags, the No-Hit stars and the hopping hero on top. With a custom map, the game assumes the art has its own paths and castle: it skips the straight dotted lines and the castle marker, and pulses a gold ring on the next node to beat instead.

- **Size:** 960×540 px (16:9). Any 16:9 image is scaled to fit.
- **Background:** opaque (JPEG is fine). There is no magenta keying for the map.
- **Node spots:** the pads sit at fixed points. `_template/map_template.png` shows each one with its pixel centre, the dashed box its marker and flag use (keep it fairly plain), and the red path between them:

| Node | Centre (px)             |
| ---- | ----------------------- |
| 1    | 124, 444                |
| 2    | 264, 384                |
| 3    | 184, 280                |
| 4    | 324, 208                |
| 5    | 488, 276                |
| 6    | 636, 392                |
| 7    | 784, 320                |
| 8    | 688, 192                |
| 9    | 836, 124 (Chaos Castle) |

- **Covered areas:** the node info panel (top-left) and the "Playing as" tag (bottom-right) sit over the map, so keep important detail out of them.

`yarn templates:boss-battles` rewrites the template. Without a map file, the game draws the default island with its dotted paths.
