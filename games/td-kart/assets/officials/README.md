# Dog officials

Save as `officials.png`. These are the four shared dogs (`shared/dogs.tsx`) working as race officials, drawn over the top of the race.

- **Size:** 512×512 px, a 2×2 grid of 256×256 cells, transparent or `#FF00FF` background.
- **Facing:** the dog faces **right**.
- **Cells**, left to right, top to bottom:

| Cell          | Dog     | Holds                            | Shows                                                               |
| ------------- | ------- | -------------------------------- | ------------------------------------------------------------------- |
| `starter`     | `dog-1` | a traffic light                  | during the 3-2-1 countdown; the game shows the live count beside it |
| `wrong_way`   | `dog-2` | a **WRONG WAY!** sign (English)  | while you drive backwards; it blinks                                |
| `rescue`      | `dog-3` | a fishing rod with line and hook | while you're pulled out of a pit, void or lava                      |
| `finish_flag` | `dog-4` | a checkered flag                 | after you cross the finish line                                     |

- **Rescue hook:** the bottom of the hook must sit at **x = 211, y = 224** of its cell (marked "hook" on the template). The game places the dog so the hook hangs above your kart and draws the rest of the line from the hook down to it. If you move the hook, update `RESCUE_LINE_START` in `src/renderer/sheets.ts`.
- With this sheet in place, the drawings replace the dog photos and the game's own traffic light, sign and flag; without it, races show the dog photos with drawn props.

`_template/officials_2x2.png` is the labeled guide, with each dog's photo as reference.
