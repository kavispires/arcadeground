# Arena backgrounds

One image per boss room, saved as `<arena>.png` or `<arena>.jpg`. It replaces the drawn room (sky, walls and floor). Platforms, zones, the tide and animated touches (concert lights, the café chandelier, the rainbow highway) are still drawn on top.

- **Size:** 960×720 px (4:3), twice the 480×360 battle view. The bottom 960×540 is the playfield; the top 180 px is open sky above it (high jumps and flying bosses can reach it). An older 960×540 (16:9) image still works: it covers the playfield and a darkened mirror of its top fills the sky above.
- **Background:** opaque (JPEG is fine).
- **Guides:** `_template/<arena>_template.png` shows the room with dashed lines:
  - the **floor** (red, y = 660 in the image; y = 624 in the Chaos Castle, whose bridge floor sits higher): feet stand on it, so paint the ground below it;
  - the side **walls** (red, x = 32 and x = 928) that fighters can't pass;
  - the **ceiling** (red, y = 252) and the **playfield top** (blue, y = 180);
  - the top band (0–60) that the HUD covers.
- **Files:** `power_plant`, `stadium`, `dungeon`, `concert`, `conservatory`, `beach`, `vault`, `studio`, `cafe`.
- **Final boss:** `chaos_castle_1` … `chaos_castle_5`, one per phase (stone bridge, twilight, high tide, storm-red, rainbow highway). A single `chaos_castle` image is used for any phase without its own.

`yarn templates:boss-battles` rewrites the templates. Without an image, the game draws the default room.
