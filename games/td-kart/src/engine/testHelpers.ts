import { emptyInput } from './ai';
import { createRace } from './simulation';
import { getTrack, lanePoint, makeProbe, probeTrack, type Track } from './tracks';
import type { InputState, KartState, RaceConfig, RaceState, SurfaceType, TrackId } from './types';

/** Shared fixtures for the engine tests. */
export function makeRace(overrides: Partial<RaceConfig> = {}): RaceState {
  return createRace({
    mode: 'single_race',
    trackId: 'bias_pitch',
    cc: '100cc',
    playerRacer: 'kavis',
    cpuRacers: ['bia', 'drica', 'flaviane', 'didigo', 'marcelo', 'maris', 'astephanie'],
    equalStats: false,
    seed: 'test',
    ...overrides,
  });
}

/** Skips the countdown. */
export function racing(state: RaceState): RaceState {
  state.phase = 'racing';
  state.fusionTimer = 0;
  state.countdown = 0;
  return state;
}

export function input(patch: Partial<InputState> = {}): InputState {
  return { ...emptyInput(), ...patch };
}

/** Teleports a kart onto the main loop at arc length `s` and `lateral`, at rest, facing forward. */
export function placeAt(track: Track, k: KartState, s: number, lateral = 0): void {
  const p = lanePoint(track, s, lateral);
  k.x = p.x;
  k.y = p.y;
  k.prevX = p.x;
  k.prevY = p.y;
  k.angle = p.angle;
  k.prevAngle = p.angle;
  k.speed = 0;
  k.vx = 0;
  k.vy = 0;
}

/** Finds a main-loop spot (arc length + lateral) whose surface is `surface`. */
export function findSurface(trackId: TrackId, surface: SurfaceType): { s: number; lateral: number } {
  const track = getTrack(trackId);
  const probe = makeProbe();
  for (let s = 40; s < track.length; s += 8) {
    for (const lateral of [0, 0.4, -0.4, 0.8, -0.8, 1.3, -1.3, 1.6, -1.6, 2.2, -2.2, 3, -3]) {
      const p = lanePoint(track, s, lateral);
      if (probeTrack(track, p.x, p.y, probe).surface !== surface) continue;
      // Make sure the neighbourhood is the same surface so a moving kart stays on it.
      const around = [-6, 6].every((d) => {
        const q = lanePoint(track, s + d, lateral);
        return probeTrack(track, q.x, q.y, probe).surface === surface;
      });
      if (around) return { s, lateral };
    }
  }
  throw new Error(`no ${surface} on ${trackId}`);
}

export function human(state: RaceState): KartState {
  const k = state.karts.find((x) => x.isHuman);
  if (!k) throw new Error('no human kart');
  return k;
}
