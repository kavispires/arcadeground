# Items & FX sheet

A single sheet saved as `items_fx.png`. Every pickup, projectile and boss hazard in a fight comes from this sheet.

- **Size:** 512×1536 px, a grid of 128×128 cells, 4 across and 12 down.
- **Background:** transparent, or solid `#FF00FF` magenta (keyed out when the top-left pixel is magenta).
- **Placement:** centre each item in its cell. Projectiles, `arrow` and `soundwave` face **right** (the game turns or mirrors them). The `shockwave` stands on a floor line 27 px below the cell centre.
- **Partial sheets work:** a cell left empty, or rows missing from a shorter image (like the old 512×512 sheet), keep the procedural art.
- **Frames**, left to right, top to bottom:

| Row | Cells                                                          | Used by                                                                                                               |
| --- | -------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| 1   | `yakult` · `pacoquinha` · `q_block_1` · `q_block_2`            | Power-ups and the dogs' `?` block                                                                                     |
| 2   | `proj_bolt` · `proj_soccer` · `proj_d20` · `proj_note`         | Didigo, Bia, Marcelo, Kavis (and their bosses)                                                                        |
| 3   | `brigadeiro` · `proj_splash` · `proj_card` · `proj_ring`       | Brigadeiro (10 s invincibility); Mariana, AStephanie, Maris                                                           |
| 4   | `proj_heart` · `glowing_axe` · `anger_vein` · `steam_puff`     | Boss Flaviane's kisses; the final Axe; rage effects                                                                   |
| 5   | `proj_star` · `proj_mug` · `proj_chaos` · `coin`               | Drica's Bewitched Star; Flaviane's Steaming Mug; Kafladidristemarmaris' Chaos Shot (held); bonus coin                 |
| 6   | `sparkle` · `espresso` · `slime` · `arrow`                     | Sparkles orbiting an invincible hero; boss hazards                                                                    |
| 7   | `potion` · `pumpkin` · `coconut` · `beach_ball`                | Boss hazards                                                                                                          |
| 8   | `stability_ball` · `umbrella` · `plushie` · `mimic`            | Boss hazards                                                                                                          |
| 9   | `coin_box` · `plushie_box` · `soundwave` · `chorus`            | Boss hazards                                                                                                          |
| 10  | `shockwave` · `clown_car_cape` · `clown_car_1` · `clown_car_2` | Floor shockwave; the final boss's Franken-Clown-Car (cape behind the boss, two thruster-flame frames)                 |
| 11  | `fx_spark` · `fx_star` · `fx_shard` · `fx_ring`                | Hit effects. Paint them **white/grey**: the game tints each one (hit sparks, dust, star bursts, shards, impact rings) |
| 12  | `fx_twinkle` · `fx_crit` · `fx_bonus`                          | The blast-off knockout twinkle; the floating "CRIT!" and "+500" pop-ups (drawn as is)                                 |

`_template/items_fx_4x12.png` is the labeled guide (`yarn templates:boss-battles`). A Powered hero holds their projectile cell in front of them.
