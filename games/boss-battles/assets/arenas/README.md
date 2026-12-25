# Arena backgrounds

One image per boss room, saved as `<arena>.png` or `<arena>.jpg`. It replaces the drawn room (sky, walls and floor). Platforms, zones, the tide and animated touches (concert lights, the café chandelier, the rainbow highway) are still drawn on top.

- **Size:** 960×540 px (16:9), twice the 480×270 game view.
- **Background:** opaque (JPEG is fine).
- **Guides:** `_template/<arena>_template.png` shows the room with dashed red lines:
  - the **floor** (y = 480 in the image): feet stand on it, so paint the ground below it;
  - the side **walls** (x = 32 and x = 928) that fighters can't pass;
  - the **ceiling** (y = 72);
  - the top band (0–60) that the HUD covers.
- **Files:** `power_plant`, `stadium`, `dungeon`, `concert`, `conservatory`, `beach`, `vault`, `studio`, `cafe`.
- **Final boss:** `chaos_castle_1` … `chaos_castle_5`, one per phase (stone bridge, twilight, high tide, storm-red, rainbow highway). A single `chaos_castle` image is used for any phase without its own.

`yarn templates:boss-battles` rewrites the templates. Without an image, the game draws the default room.
