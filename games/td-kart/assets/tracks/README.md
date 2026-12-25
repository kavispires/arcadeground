# Course floors

A custom floor replaces the procedurally baked one, saved as `<id>/visual.png` or `<id>/visual.jpg`: `bias_pitch`, `marigold_hollow`, `espresso_boulevard`, `circuit_plaza`, `thunderboard_speedway`, `critical_roll_keep`, `frost_ring_arena`, `amethyst_rift`, `cinder_grudge_circuit`, `fliperama_prism`.

- **Size:** 1024×1024 px (larger squares are scaled down), opaque, one pixel per world unit (north up).
- **Paint only the look.** Surfaces (road, offroad, boost pads, jumps, void) still come from the course
  data, so keep the road where the guide has it.
- `_template/<id>.png` is the baked floor of each course; paint over it. The Rainbow road's stripes cycle
  colours only in the baked version.
