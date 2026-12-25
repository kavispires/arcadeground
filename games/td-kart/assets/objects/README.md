# Objects and effects

Save as `objects.png`.

- **Size:** 512×640 px, a 4×5 grid of 128×128 cells, transparent or `#FF00FF` background.
- **Placement:** objects stand on the line at y = 116, centred on x = 64.
- **Frames**, left to right, top to bottom:

| Row | Cells                                                          |
| --- | -------------------------------------------------------------- |
| 1   | `item_box_1` · `item_box_2` · `coin_spin_1` · `coin_spin_2`    |
| 2   | `soccer_ball` · `d20_pillar` · `coffee_cup` · `lantern_post`   |
| 3   | `traffic_cone` · `pine_tree` · `lava_rock` · `void_crystal`    |
| 4   | `dust_puff` · `drift_spark` · `boost_flame` · `hit_burst`      |
| 5   | `flying_pao_1` · `flying_pao_2` · `rojao_rocket` · `pao_blast` |

- **Row 5:** `flying_pao_1`/`2` are the Pão de Queijo Voador's two wing-flap frames, drawn as it flies high over the road (its shadow is drawn separately). `rojao_rocket` is the firework rocket seen from behind, drawn just in front of a kart riding a Rojão, so keep its body in the lower half of the cell with the flame below. `pao_blast` is the explosion when the Pão de Queijo lands.
- An older square 4×4 sheet still works: its rows are used as drawn and row 5 falls back to the procedural frames.

`_template/objects_4x5.png` is the labeled guide.
