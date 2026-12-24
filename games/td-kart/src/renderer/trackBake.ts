/** Bakes a course into its 1024x1024 floor texture. Pure (no DOM), so scripts can reuse it. */
import { WORLD_SIZE } from '../engine/constants';
import { EDGES, makeProbe, probeTrack, type Track } from '../engine/tracks';
import { hash2, mix32, RAINBOW, rgba32 } from './color';

export type FloorTexture = {
  size: number;
  pixels: Uint32Array;
  /** Rainbow road: 1..8 = palette slot (cycled at draw time), 0 = use `pixels`. */
  rainbow: Uint8Array | null;
  rainbowPalette: Uint32Array;
  /** Colour of everything outside the 1024 world. */
  outside: number;
  custom: boolean;
};

export function buildTexture(track: Track, custom: Uint32Array | null = null): FloorTexture {
  const def = track.def;
  const p = def.palette;
  const size = WORLD_SIZE;
  const rainbowPalette = new Uint32Array(RAINBOW.map((c) => rgba32(c)));
  const outsideHex = def.edge === 'void' ? p.voidA : def.edge === 'wall' ? p.heavy : p.offroadB;
  if (custom) {
    return { size, pixels: custom, rainbow: null, rainbowPalette, outside: rgba32(outsideHex), custom: true };
  }
  const pixels = new Uint32Array(size * size);
  const rainbow = p.isRainbow ? new Uint8Array(size * size) : null;
  const c = {
    road: rgba32(p.road),
    roadAlt: rgba32(p.roadAlt),
    curbA: rgba32(p.curbA),
    curbB: rgba32(p.curbB),
    offA: rgba32(p.offroadA),
    offB: rgba32(p.offroadB),
    heavy: rgba32(p.heavy),
    wall: rgba32(p.wall),
    voidA: rgba32(p.voidA),
    voidB: rgba32(p.voidB),
    white: rgba32('#ffffff'),
    black: rgba32('#111111'),
    boostA: rgba32('#f97316'),
    boostB: rgba32('#fde047'),
    oil: rgba32('#18181b'),
    oilSheen: rgba32('#4c1d95'),
    ice: rgba32('#bae6fd'),
    iceStreak: rgba32('#f0f9ff'),
    jumpA: rgba32('#facc15'),
    jumpB: rgba32('#1f2937'),
  };
  const wallDark = mix32(c.wall, c.black, 0.35);
  const probe = makeProbe();
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      probeTrack(track, x + 0.5, y + 0.5, probe);
      const k = probe.sample;
      const s = track.s[k];
      const hw = track.hw[k];
      const across = probe.lateral * hw;
      const far = !Number.isFinite(probe.edgeDist);
      const edge = far ? def.edge : EDGES[track.edge[k]];
      const n = hash2(x, y);
      // Cells with no road nearby report the first sample's edge; paint the course's own backdrop instead.
      const surface = far ? (def.edge === 'void' ? 'void' : 'offroad_heavy') : probe.surface;
      let col: number;
      switch (surface) {
        case 'road': {
          if (probe.edgeDist > -4) {
            col = Math.floor(s / 10) % 2 === 0 ? c.curbA : c.curbB;
          } else {
            col = Math.floor(s / 32) % 2 === 0 ? c.road : c.roadAlt;
            if (Math.abs(across) < 1 && Math.floor(s / 20) % 2 === 0) col = mix32(col, c.white, 0.55);
            else if (n < 0.04) col = mix32(col, c.black, 0.12);
            if (rainbow) rainbow[y * size + x] = 1 + (Math.floor(s / 24) % 8);
          }
          break;
        }
        case 'finish':
          col = (Math.floor(s / 4) + Math.floor((across + 64) / 6)) % 2 === 0 ? c.white : c.black;
          break;
        case 'boost': {
          const v = (s - Math.abs(across) * 0.8) / 7;
          col = Math.floor(v) % 2 === 0 ? c.boostA : c.boostB;
          break;
        }
        case 'oil':
          col = n < 0.08 ? c.oilSheen : c.oil;
          break;
        case 'ice':
          col = Math.floor((s + across * 0.4) / 5) % 6 === 0 || n < 0.03 ? c.iceStreak : c.ice;
          break;
        case 'jump':
          col = Math.floor((s + across) / 6) % 2 === 0 ? c.jumpA : c.jumpB;
          break;
        case 'offroad_light':
          col = (Math.floor(x / 16) + Math.floor(y / 16)) % 2 === 0 ? c.offA : c.offB;
          if (n < 0.05) col = mix32(col, c.white, 0.18);
          break;
        case 'offroad_heavy': {
          col = (Math.floor(x / 24) + Math.floor(y / 24)) % 2 === 0 ? c.heavy : mix32(c.heavy, c.black, 0.12);
          if (edge === 'snow' && n < 0.08) col = c.white;
          else if (n < 0.05) col = mix32(col, c.black, 0.25);
          break;
        }
        case 'wall':
          col =
            probe.edgeDist < 26
              ? Math.floor((x + y) / 8) % 2 === 0
                ? c.wall
                : wallDark
              : def.edge === 'void'
                ? n < 0.006
                  ? c.white
                  : n < 0.03
                    ? c.voidB
                    : c.voidA
                : mix32(c.heavy, c.black, n < 0.1 ? 0.25 : 0.1);
          break;
        case 'void':
          col = n < 0.006 ? c.white : n < 0.03 ? c.voidB : c.voidA;
          break;
      }
      pixels[y * size + x] = col;
    }
  }
  return { size, pixels, rainbow, rainbowPalette, outside: rgba32(outsideHex), custom: false };
}
