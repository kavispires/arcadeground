# TD Kart art

Every image here is optional: anything missing falls back to the procedural art, so the game always runs.
Drop a PNG at the exact path below and reload; the loading screen fetches it before the title appears.
Check any sheet or course floor in the Sprite inspector (title screen, debug mode only).

| Folder       | What                                 | Size                       |
| ------------ | ------------------------------------ | -------------------------- |
| `racers/`    | one kart + driver sheet per racer    | 512×512 px                 |
| `items/`     | the eight item icons                 | 512×256 px                 |
| `objects/`   | item boxes, coins, props and effects | 512×512 px                 |
| `officials/` | the four dogs as race officials      | 512×512 px (2×2 of 256 px) |
| `tracks/`    | a hand-painted floor for a course    | 1024×1024 px               |

Sprite sheets use 128×128 cells (the officials use 256×256) and a transparent or solid `#FF00FF` background (keyed out automatically).
`_template/` folders hold labeled guides; regenerate them with `yarn templates:td-kart`.
