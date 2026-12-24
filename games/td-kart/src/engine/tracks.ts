import { CELL_SIZE, CHECKPOINTS, GRID_SIZE, SAMPLE_SPACING, WORLD_SIZE } from './constants';
import type {
  BranchDef,
  CupId,
  EdgeKind,
  HazardDef,
  PropKind,
  SplineWaypoint,
  SurfaceType,
  TrackDefinition,
  TrackFeature,
  TrackId,
} from './types';

/** Surfaces as small integers so grids can be typed arrays. */
export const SURFACES: readonly SurfaceType[] = [
  'road',
  'offroad_light',
  'offroad_heavy',
  'wall',
  'boost',
  'oil',
  'ice',
  'jump',
  'void',
  'finish',
];
export const SURFACE_INDEX = Object.fromEntries(SURFACES.map((s, i) => [s, i])) as Record<
  SurfaceType,
  number
>;
export const EDGES: readonly EdgeKind[] = ['offroad', 'wall', 'void', 'snow'];

/** How far past the road edge the light shoulder runs before the edge kind takes over. */
const SHOULDER: Record<EdgeKind, number> = { offroad: 40, wall: 10, void: 4, snow: 14 };
const FINISH_BAND = 8;

const wp = (
  x: number,
  y: number,
  width: number,
  surfaceTag?: SurfaceType,
  edge?: EdgeKind,
): SplineWaypoint => ({
  x,
  y,
  width,
  surfaceTag,
  edge,
});

/** Builds waypoints sharing one width from `[x, y]` pairs. */
function loop(width: number, points: readonly (readonly [number, number])[]): SplineWaypoint[] {
  return points.map(([x, y]) => wp(x, y, width));
}

/** Overrides the tag/edge of the segments starting at the given waypoint indices. */
function tagSegments(
  waypoints: SplineWaypoint[],
  indices: readonly number[],
  patch: Partial<Pick<SplineWaypoint, 'surfaceTag' | 'edge' | 'width'>>,
): SplineWaypoint[] {
  for (const i of indices) waypoints[i] = { ...waypoints[i], ...patch };
  return waypoints;
}

/** A rectilinear loop whose corners are chamfered by `r` (for Circuit Plaza's crisp 90° turns). */
function chamfered(
  width: number,
  corners: readonly (readonly [number, number])[],
  r: number,
): SplineWaypoint[] {
  const out: SplineWaypoint[] = [];
  const n = corners.length;
  for (let i = 0; i < n; i++) {
    const [px, py] = corners[(i - 1 + n) % n];
    const [cx, cy] = corners[i];
    const [nx, ny] = corners[(i + 1) % n];
    const inLen = Math.hypot(cx - px, cy - py);
    const outLen = Math.hypot(nx - cx, ny - cy);
    out.push(wp(cx - ((cx - px) / inLen) * r, cy - ((cy - py) / inLen) * r, width));
    out.push(wp(cx + ((nx - cx) / outLen) * r, cy + ((ny - cy) / outLen) * r, width));
  }
  return out;
}

const feature = (at: number, lateral: number, length: number, width: number, surface: SurfaceType) => ({
  at,
  lateral,
  length,
  width,
  surface,
});

/**
 * The 10 signature courses. Every course runs clockwise on screen (bottom straight leftward first) and
 * starts at waypoint 0. Feature/item/coin positions use waypoint units: `4.5` is halfway between
 * waypoints 4 and 5. Lateral is -1 (left road edge) .. +1 (right road edge).
 */
export const TRACKS: Record<TrackId, TrackDefinition> = {
  bias_pitch: {
    id: 'bias_pitch',
    name: "Bia's Pitch",
    ownerId: 'bia',
    cup: 'cup_1',
    laps: 3,
    theme: 'pitch',
    edge: 'offroad',
    waypoints: loop(96, [
      [560, 850],
      [330, 850],
      [190, 800],
      [130, 680],
      [150, 540],
      [240, 450],
      [360, 420],
      [470, 380],
      [520, 280],
      [600, 180],
      [740, 150],
      [850, 210],
      [890, 340],
      [880, 520],
      [820, 680],
      [720, 800],
    ]),
    features: [
      feature(9.45, -0.4, 22, 30, 'boost'),
      feature(9.45, 0.4, 22, 30, 'boost'),
      feature(1.5, 0, 26, 34, 'boost'),
    ],
    hazards: [
      { kind: 'soccer_ball', x1: 780, y1: 425, x2: 990, y2: 425, speed: 80, radius: 12 },
      { kind: 'soccer_ball', x1: 990, y1: 470, x2: 770, y2: 470, speed: 64, radius: 12 },
    ],
    itemRows: [2.6, 8.2, 14.5],
    coinRows: [0.5, 5.5, 10.6, 13.6],
    scenery: { kinds: ['traffic_cone', 'soccer_ball'], spacing: 110 },
    palette: {
      skyTop: '#38bdf8',
      skyBottom: '#bae6fd',
      horizonFar: '#94a3b8',
      horizonNear: '#e11d48',
      road: '#6b7280',
      roadAlt: '#71717a',
      curbA: '#f8fafc',
      curbB: '#1d4ed8',
      offroadA: '#16a34a',
      offroadB: '#15803d',
      heavy: '#166534',
      wall: '#334155',
      voidA: '#0f172a',
      voidB: '#1e293b',
    },
  },
  marigold_hollow: {
    id: 'marigold_hollow',
    name: 'Marigold Hollow',
    ownerId: 'drica',
    cup: 'cup_1',
    laps: 3,
    theme: 'garden',
    edge: 'offroad',
    waypoints: loop(104, [
      [540, 860],
      [300, 860],
      [170, 780],
      [140, 620],
      [160, 420],
      [190, 260],
      [290, 160],
      [400, 170],
      [480, 280],
      [520, 420],
      [600, 430],
      [650, 300],
      [720, 180],
      [840, 170],
      [890, 300],
      [880, 500],
      [850, 680],
      [750, 820],
    ]),
    features: [
      feature(3.5, 0, 22, 40, 'boost'),
      feature(14.6, -0.3, 22, 34, 'boost'),
      feature(14.6, 0.35, 22, 34, 'boost'),
    ],
    itemRows: [2.2, 9.5, 15.3],
    coinRows: [0.6, 6.5, 12.5, 16.5],
    scenery: { kinds: ['lantern_post', 'pine_tree'], spacing: 120 },
    palette: {
      skyTop: '#f97316',
      skyBottom: '#fde68a',
      horizonFar: '#9a3412',
      horizonNear: '#5b3a29',
      road: '#a8734d',
      roadAlt: '#b07b52',
      curbA: '#fef3c7',
      curbB: '#c2410c',
      offroadA: '#65a30d',
      offroadB: '#4d7c0f',
      heavy: '#3f6212',
      wall: '#78350f',
      voidA: '#1c1917',
      voidB: '#292524',
    },
  },
  espresso_boulevard: {
    id: 'espresso_boulevard',
    name: 'Espresso Boulevard',
    ownerId: 'flaviane',
    cup: 'cup_1',
    laps: 3,
    theme: 'cafe',
    edge: 'wall',
    waypoints: loop(84, [
      [540, 870],
      [250, 870],
      [140, 770],
      [130, 520],
      [160, 250],
      [270, 140],
      [430, 150],
      [520, 260],
      [540, 420],
      [640, 500],
      [800, 460],
      [880, 560],
      [880, 740],
      [760, 860],
    ]),
    features: [
      feature(1.9, 0.5, 16, 18, 'oil'),
      feature(5.0, 0.45, 16, 18, 'oil'),
      feature(8.9, -0.45, 16, 18, 'oil'),
      feature(11.5, 0.45, 16, 18, 'oil'),
      feature(3.3, -0.35, 20, 26, 'boost'),
      feature(3.65, 0.35, 20, 26, 'boost'),
      feature(3.95, -0.2, 20, 26, 'boost'),
    ],
    itemRows: [2.8, 7.4, 11.9],
    coinRows: [0.5, 4.5, 9.4, 12.8],
    scenery: { kinds: ['coffee_cup', 'lantern_post'], spacing: 100 },
    palette: {
      skyTop: '#0ea5e9',
      skyBottom: '#fef9c3',
      horizonFar: '#a16207',
      horizonNear: '#facc15',
      road: '#7c4a2d',
      roadAlt: '#8b5a3c',
      curbA: '#fef3c7',
      curbB: '#3f2a1d',
      offroadA: '#d6c3a5',
      offroadB: '#c8b08b',
      heavy: '#a08560',
      wall: '#facc15',
      voidA: '#1c1917',
      voidB: '#292524',
    },
  },
  circuit_plaza: {
    id: 'circuit_plaza',
    name: 'Circuit Plaza',
    ownerId: 'didigo',
    cup: 'cup_2',
    laps: 3,
    theme: 'circuit',
    edge: 'wall',
    waypoints: chamfered(
      76,
      [
        [560, 860],
        [160, 860],
        [160, 540],
        [400, 540],
        [400, 180],
        [860, 180],
        [860, 420],
        [700, 420],
        [700, 620],
        [860, 620],
        [860, 860],
      ],
      44,
    ),
    features: [
      feature(9.25, -0.5, 12, 30, 'jump'),
      feature(9.25, 0.5, 12, 30, 'jump'),
      feature(9.75, 0, 12, 34, 'jump'),
      feature(1.3, -0.4, 12, 30, 'jump'),
      feature(1.3, 0.4, 12, 30, 'jump'),
      feature(4.5, 0, 22, 34, 'boost'),
    ],
    itemRows: [2.5, 9.5, 17.5],
    coinRows: [1.6, 7.5, 13.5, 19.5],
    scenery: { kinds: ['traffic_cone', 'lantern_post'], spacing: 96 },
    palette: {
      skyTop: '#020617',
      skyBottom: '#1e3a8a',
      horizonFar: '#1d4ed8',
      horizonNear: '#22d3ee',
      road: '#1e293b',
      roadAlt: '#172554',
      curbA: '#22d3ee',
      curbB: '#0f172a',
      offroadA: '#1e3a8a',
      offroadB: '#172554',
      heavy: '#0f172a',
      wall: '#2563eb',
      voidA: '#020617',
      voidB: '#0b1120',
    },
  },
  thunderboard_speedway: {
    id: 'thunderboard_speedway',
    name: 'Thunderboard Speedway',
    ownerId: 'kavis',
    cup: 'cup_2',
    laps: 3,
    theme: 'storm',
    edge: 'offroad',
    waypoints: loop(88, [
      [520, 870],
      [300, 870],
      [170, 790],
      [160, 650],
      [280, 580],
      [400, 500],
      [380, 380],
      [250, 320],
      [170, 210],
      [260, 120],
      [430, 130],
      [560, 210],
      [700, 160],
      [850, 200],
      [890, 360],
      [790, 470],
      [690, 560],
      [760, 690],
      [880, 780],
      [780, 880],
    ]),
    features: [
      feature(9.5, -0.3, 22, 30, 'boost'),
      feature(9.8, 0.3, 22, 30, 'boost'),
      feature(14.2, 0.3, 22, 30, 'boost'),
      feature(15.6, 0.5, 30, 40, 'offroad_light'),
      feature(16.4, -0.5, 30, 40, 'offroad_light'),
    ],
    itemRows: [2.5, 8.5, 13.4],
    coinRows: [0.6, 5.5, 11.5, 17.5],
    scenery: { kinds: ['pine_tree', 'traffic_cone'], spacing: 90 },
    palette: {
      skyTop: '#0f172a',
      skyBottom: '#334155',
      horizonFar: '#1e293b',
      horizonNear: '#064e3b',
      road: '#3f3f46',
      roadAlt: '#27272a',
      curbA: '#a3e635',
      curbB: '#18181b',
      offroadA: '#065f46',
      offroadB: '#064e3b',
      heavy: '#78350f',
      wall: '#14532d',
      voidA: '#020617',
      voidB: '#0f172a',
    },
  },
  critical_roll_keep: {
    id: 'critical_roll_keep',
    name: 'Critical Roll Keep',
    ownerId: 'marcelo',
    cup: 'cup_2',
    laps: 3,
    theme: 'keep',
    edge: 'wall',
    waypoints: loop(92, [
      [520, 860],
      [300, 860],
      [170, 780],
      [130, 620],
      [140, 440],
      [180, 290],
      [300, 160],
      [512, 110],
      [720, 160],
      [840, 290],
      [880, 440],
      [890, 620],
      [850, 780],
      [740, 860],
    ]),
    branches: [
      {
        from: 3.7,
        to: 10.5,
        width: 46,
        edge: 'void',
        points: [
          [250, 380],
          [380, 340],
          [512, 330],
          [644, 340],
          [780, 390],
        ],
      },
    ],
    features: [feature(6.5, 0, 22, 34, 'boost')],
    obstacles: [
      { at: 1.5, lateral: -0.62, kind: 'd20_pillar' },
      { at: 5.4, lateral: 0.6, kind: 'd20_pillar' },
      { at: 8.6, lateral: -0.6, kind: 'd20_pillar' },
      { at: 11.5, lateral: 0.62, kind: 'd20_pillar' },
    ],
    itemRows: [2.4, 7.0, 12.4],
    coinRows: [0.6, 5.0, 9.6, 13.0],
    scenery: { kinds: ['d20_pillar', 'lantern_post'], spacing: 120 },
    palette: {
      skyTop: '#1e1b4b',
      skyBottom: '#0f766e',
      horizonFar: '#334155',
      horizonNear: '#57534e',
      road: '#78716c',
      roadAlt: '#6b625b',
      curbA: '#eab308',
      curbB: '#115e59',
      offroadA: '#0f766e',
      offroadB: '#115e59',
      heavy: '#134e4a',
      wall: '#44403c',
      voidA: '#020617',
      voidB: '#0c0a09',
    },
  },
  frost_ring_arena: {
    id: 'frost_ring_arena',
    name: 'Frost Ring Arena',
    ownerId: 'maris',
    cup: 'cup_3',
    laps: 3,
    theme: 'frost',
    edge: 'snow',
    waypoints: tagSegments(
      loop(96, [
        [520, 860],
        [280, 850],
        [160, 740],
        [130, 560],
        [170, 380],
        [260, 240],
        [400, 160],
        [560, 140],
        [720, 170],
        [840, 260],
        [900, 420],
        [880, 600],
        [800, 760],
        [680, 850],
      ]),
      [3, 4, 9, 10],
      { surfaceTag: 'ice' },
    ),
    features: [feature(7.0, 0, 22, 34, 'boost')],
    itemRows: [2.4, 7.5, 12.0],
    coinRows: [0.6, 5.5, 8.5, 12.8],
    scenery: { kinds: ['pine_tree', 'traffic_cone'], spacing: 90 },
    palette: {
      skyTop: '#7dd3fc',
      skyBottom: '#f0f9ff',
      horizonFar: '#94a3b8',
      horizonNear: '#f8fafc',
      road: '#cbd5e1',
      roadAlt: '#bfcad8',
      curbA: '#dc2626',
      curbB: '#f8fafc',
      offroadA: '#f1f5f9',
      offroadB: '#e2e8f0',
      heavy: '#dbeafe',
      wall: '#475569',
      voidA: '#0f172a',
      voidB: '#1e293b',
    },
  },
  amethyst_rift: {
    id: 'amethyst_rift',
    name: 'Amethyst Rift',
    ownerId: 'astephanie',
    cup: 'cup_3',
    laps: 3,
    theme: 'rift',
    edge: 'void',
    waypoints: tagSegments(
      loop(84, [
        [540, 860],
        [300, 860],
        [180, 800],
        [140, 660],
        [200, 540],
        [320, 500],
        [360, 400],
        [280, 300],
        [220, 200],
        [320, 130],
        [480, 140],
        [600, 220],
        [720, 150],
        [860, 200],
        [890, 360],
        [820, 480],
        [860, 620],
        [880, 760],
        [780, 850],
      ]),
      [3, 4, 5, 6, 7, 14, 15, 16],
      { edge: 'wall' },
    ),
    features: [
      feature(0.4, 0, 14, 96, 'jump'),
      feature(0.56, 0, 40, 110, 'void'),
      feature(9.38, 0, 14, 96, 'jump'),
      feature(9.6, 0, 40, 110, 'void'),
      feature(12.5, 0, 22, 34, 'boost'),
    ],
    itemRows: [1.6, 8.4, 13.5],
    coinRows: [2.5, 6.2, 11.5, 17.5],
    scenery: { kinds: ['void_crystal'], spacing: 110 },
    palette: {
      skyTop: '#0b0420',
      skyBottom: '#3b0764',
      horizonFar: '#4c1d95',
      horizonNear: '#7c3aed',
      road: '#1e1b4b',
      roadAlt: '#25205a',
      curbA: '#3b82f6',
      curbB: '#a855f7',
      offroadA: '#312e81',
      offroadB: '#2e1065',
      heavy: '#1e1b4b',
      wall: '#3b82f6',
      voidA: '#1e0b3a',
      voidB: '#2e1065',
    },
  },
  cinder_grudge_circuit: {
    id: 'cinder_grudge_circuit',
    name: 'Cinder Grudge Circuit',
    ownerId: 'mariana',
    cup: 'cup_3',
    laps: 3,
    theme: 'cinder',
    edge: 'offroad',
    waypoints: loop(84, [
      [540, 860],
      [280, 860],
      [170, 800],
      [150, 680],
      [250, 610],
      [420, 600],
      [520, 540],
      [500, 450],
      [380, 420],
      [220, 390],
      [150, 300],
      [190, 180],
      [330, 140],
      [520, 150],
      [620, 240],
      [640, 380],
      [720, 440],
      [840, 380],
      [880, 520],
      [860, 700],
      [760, 820],
    ]),
    features: [
      feature(6.4, 1.9, 60, 50, 'void'),
      feature(10.2, 1.9, 60, 50, 'void'),
      feature(15.5, -1.9, 50, 50, 'void'),
      feature(2.2, 1.9, 60, 50, 'void'),
      feature(4.5, -0.4, 14, 16, 'oil'),
      feature(12.5, 0.4, 14, 16, 'oil'),
      feature(18.4, -0.35, 14, 16, 'oil'),
      feature(13.0, 0, 22, 34, 'boost'),
    ],
    itemRows: [1.6, 8.5, 16.8],
    coinRows: [0.5, 4.9, 11.5, 18.9],
    scenery: { kinds: ['lava_rock'], spacing: 90 },
    palette: {
      skyTop: '#1c0a05',
      skyBottom: '#7c2d12',
      horizonFar: '#292524',
      horizonNear: '#ea580c',
      road: '#292524',
      roadAlt: '#1c1917',
      curbA: '#f97316',
      curbB: '#0c0a09',
      offroadA: '#44403c',
      offroadB: '#3a3532',
      heavy: '#292524',
      wall: '#57534e',
      voidA: '#ea580c',
      voidB: '#f59e0b',
    },
  },
  fliperama_prism: {
    id: 'fliperama_prism',
    name: 'Fliperama Prism',
    ownerId: 'kafladidristemarmaris',
    cup: 'rainbow',
    laps: 3,
    theme: 'prism',
    edge: 'void',
    waypoints: loop(88, [
      [520, 870],
      [260, 860],
      [140, 760],
      [130, 580],
      [230, 470],
      [390, 450],
      [470, 350],
      [410, 230],
      [330, 160],
      [430, 110],
      [600, 110],
      [760, 160],
      [860, 280],
      [840, 420],
      [720, 500],
      [700, 620],
      [800, 720],
      [860, 830],
      [720, 900],
    ]),
    features: [
      feature(0.35, -0.3, 20, 30, 'boost'),
      feature(0.6, 0.3, 20, 30, 'boost'),
      feature(0.85, -0.2, 20, 30, 'boost'),
      feature(9.6, 0, 20, 34, 'boost'),
      feature(10.3, 0, 20, 34, 'boost'),
      feature(3.4, 0.2, 20, 30, 'boost'),
    ],
    hazards: [
      { kind: 'prism', x1: 640, y1: 60, x2: 640, y2: 170, speed: 55, radius: 11 },
      { kind: 'prism', x1: 80, y1: 670, x2: 190, y2: 670, speed: 50, radius: 11 },
    ],
    itemRows: [1.5, 7.6, 13.6],
    coinRows: [2.5, 5.6, 11.5, 16.5],
    scenery: { kinds: ['void_crystal'], spacing: 140 },
    palette: {
      skyTop: '#000000',
      skyBottom: '#1e1b4b',
      horizonFar: '#312e81',
      horizonNear: '#be185d',
      road: '#ec4899',
      roadAlt: '#8b5cf6',
      curbA: '#ffffff',
      curbB: '#fde047',
      offroadA: '#020617',
      offroadB: '#0f172a',
      heavy: '#020617',
      wall: '#ffffff',
      voidA: '#000000',
      voidB: '#0b0a1f',
      isRainbow: true,
    },
  },
};

export const TRACK_IDS = Object.keys(TRACKS) as TrackId[];

export const CUP_TRACKS: Record<CupId, readonly TrackId[]> = {
  cup_1: ['bias_pitch', 'marigold_hollow', 'espresso_boulevard'],
  cup_2: ['circuit_plaza', 'thunderboard_speedway', 'critical_roll_keep'],
  cup_3: ['frost_ring_arena', 'amethyst_rift', 'cinder_grudge_circuit'],
  rainbow: ['fliperama_prism'],
};
export const CUP_IDS: readonly CupId[] = ['cup_1', 'cup_2', 'cup_3', 'rainbow'];

// ---------------------------------------------------------------------------------------------
// Runtime geometry
// ---------------------------------------------------------------------------------------------

export type ResolvedFeature = {
  cx: number;
  cy: number;
  ax: number;
  ay: number;
  halfLen: number;
  halfWid: number;
  surface: SurfaceType;
};

export type Placed = { x: number; y: number };
export type PlacedProp = Placed & { kind: PropKind; radius: number };

export type Track = {
  def: TrackDefinition;
  /** Main-loop arc length and sample count (branch samples follow at index >= `count`). */
  length: number;
  count: number;
  total: number;
  spacing: number;
  sx: Float32Array;
  sy: Float32Array;
  hw: Float32Array;
  tx: Float32Array;
  ty: Float32Array;
  s: Float32Array;
  tag: Uint8Array;
  edge: Uint8Array;
  /** -1 on the main loop, otherwise the branch index. */
  branch: Int8Array;
  /** For each branch: first sample, sample count and the main samples it forks from / joins at. */
  branches: { start: number; count: number; fork: number; join: number }[];
  /** Arc length at each waypoint. */
  wpS: number[];
  checkpointLen: number;
  features: ResolvedFeature[];
  obstacles: PlacedProp[];
  hazards: readonly HazardDef[];
  boxes: Placed[];
  coins: Placed[];
  scenery: PlacedProp[];
  /** Grid slots, front to back: position plus heading. */
  grid: { x: number; y: number; angle: number }[];
  surfaceGrid: Uint8Array;
  cellStart: Uint32Array;
  cellList: Uint16Array;
};

/** Reusable result of a point query against the track. */
export type Probe = {
  sample: number;
  /** Signed distance to the road edge: <= 0 is on the road. */
  edgeDist: number;
  /** -1 left edge .. +1 right edge (beyond ±1 off the road). */
  lateral: number;
  surface: SurfaceType;
  /** Nearest main-loop sample among the candidates (or -1) and its edge distance. */
  mainSample: number;
  mainEdgeDist: number;
};

export function makeProbe(): Probe {
  return { sample: 0, edgeDist: 0, lateral: 0, surface: 'road', mainSample: 0, mainEdgeDist: 0 };
}

type Dense = { x: number[]; y: number[]; w: number[]; seg: number[]; len: number[] };

function catmull(p0: number, p1: number, p2: number, p3: number, t: number): number {
  const t2 = t * t;
  const t3 = t2 * t;
  return (
    0.5 * (2 * p1 + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3)
  );
}

/** Densely samples a Catmull-Rom chain through `pts` (closed when `closed`), recording arc length. */
function denseSpline(
  pts: readonly { x: number; y: number; w: number }[],
  closed: boolean,
  phantom?: [{ x: number; y: number }, { x: number; y: number }],
): Dense {
  const n = pts.length;
  const at = (i: number) => {
    if (closed) return pts[((i % n) + n) % n];
    if (i < 0) return phantom ? { ...phantom[0], w: pts[0].w } : pts[0];
    if (i >= n) return phantom ? { ...phantom[1], w: pts[n - 1].w } : pts[n - 1];
    return pts[i];
  };
  const segs = closed ? n : n - 1;
  const out: Dense = { x: [], y: [], w: [], seg: [], len: [] };
  let acc = 0;
  let lx = at(0).x;
  let ly = at(0).y;
  for (let i = 0; i < segs; i++) {
    const p0 = at(i - 1);
    const p1 = at(i);
    const p2 = at(i + 1);
    const p3 = at(i + 2);
    const steps = 48;
    for (let k = 0; k < steps; k++) {
      const t = k / steps;
      const x = catmull(p0.x, p1.x, p2.x, p3.x, t);
      const y = catmull(p0.y, p1.y, p2.y, p3.y, t);
      acc += Math.hypot(x - lx, y - ly);
      lx = x;
      ly = y;
      out.x.push(x);
      out.y.push(y);
      out.w.push(p1.w + (p2.w - p1.w) * t);
      out.seg.push(i + t);
      out.len.push(acc);
    }
  }
  if (!closed) {
    const last = at(n - 1);
    acc += Math.hypot(last.x - lx, last.y - ly);
    out.x.push(last.x);
    out.y.push(last.y);
    out.w.push(last.w);
    out.seg.push(n - 1);
    out.len.push(acc);
  } else {
    const first = at(0);
    acc += Math.hypot(first.x - lx, first.y - ly);
    out.x.push(first.x);
    out.y.push(first.y);
    out.w.push(first.w);
    out.seg.push(n);
    out.len.push(acc);
  }
  // Closed chains start at arc length 0 on waypoint 0 (the first dense point has len 0 by construction).
  out.len[0] = 0;
  return out;
}

/** Resamples a dense chain every ~`spacing`, returning positions, widths and segment params. */
function resample(d: Dense, closed: boolean) {
  const total = d.len[d.len.length - 1];
  const count = Math.max(2, Math.round(total / SAMPLE_SPACING));
  const spacing = closed ? total / count : total / (count - 1);
  const xs: number[] = [];
  const ys: number[] = [];
  const ws: number[] = [];
  const params: number[] = [];
  let j = 0;
  for (let i = 0; i < count; i++) {
    const target = i * spacing;
    while (j < d.len.length - 2 && d.len[j + 1] < target) j++;
    const span = d.len[j + 1] - d.len[j] || 1;
    const t = Math.min(1, Math.max(0, (target - d.len[j]) / span));
    xs.push(d.x[j] + (d.x[j + 1] - d.x[j]) * t);
    ys.push(d.y[j] + (d.y[j + 1] - d.y[j]) * t);
    ws.push(d.w[j] + (d.w[j + 1] - d.w[j]) * t);
    params.push(d.seg[j] + (d.seg[j + 1] - d.seg[j]) * t);
  }
  return { xs, ys, ws, params, total, spacing, count };
}

const trackCache = new Map<TrackId, Track>();

/** Builds (once) and returns the runtime geometry of a course. */
export function getTrack(id: TrackId): Track {
  const cached = trackCache.get(id);
  if (cached) return cached;
  const built = buildTrack(TRACKS[id]);
  trackCache.set(id, built);
  return built;
}

/** Arc length of a waypoint-unit position on the main loop. */
export function wpToS(track: Track, at: number): number {
  const n = track.def.waypoints.length;
  const wrapped = ((at % n) + n) % n;
  const i = Math.floor(wrapped);
  const t = wrapped - i;
  const s0 = track.wpS[i];
  const s1 = i + 1 < n ? track.wpS[i + 1] : track.length;
  return s0 + (s1 - s0) * t;
}

/** Interpolated main-loop centre point, unit tangent and half width at arc length `s`. */
export function pointAt(
  track: Track,
  s: number,
): { x: number; y: number; tx: number; ty: number; hw: number } {
  const L = track.length;
  const ss = ((s % L) + L) % L;
  const f = ss / track.spacing;
  const i = Math.floor(f) % track.count;
  const k = (i + 1) % track.count;
  const t = f - Math.floor(f);
  const tx = track.tx[i] + (track.tx[k] - track.tx[i]) * t;
  const ty = track.ty[i] + (track.ty[k] - track.ty[i]) * t;
  const m = Math.hypot(tx, ty) || 1;
  return {
    x: track.sx[i] + (track.sx[k] - track.sx[i]) * t,
    y: track.sy[i] + (track.sy[k] - track.sy[i]) * t,
    tx: tx / m,
    ty: ty / m,
    hw: track.hw[i] + (track.hw[k] - track.hw[i]) * t,
  };
}

/** World point at arc length `s` shifted by `lateral` (-1..1 of the half width) to the right. */
export function lanePoint(track: Track, s: number, lateral: number): { x: number; y: number; angle: number } {
  const p = pointAt(track, s);
  return {
    x: p.x - p.ty * lateral * p.hw,
    y: p.y + p.tx * lateral * p.hw,
    angle: Math.atan2(p.ty, p.tx),
  };
}

function buildTrack(def: TrackDefinition): Track {
  const wps = def.waypoints;
  const n = wps.length;
  const main = resample(
    denseSpline(
      wps.map((w) => ({ x: w.x, y: w.y, w: w.width })),
      true,
    ),
    true,
  );

  // Branch chains (sampled after the main loop is known so they can attach to it).
  const length = main.total;
  // Arc length where the spline parameter reaches each waypoint index.
  const wpS: number[] = [0];
  for (let i = 1, k = 0; i < n; i++) {
    while (k < main.count && main.params[k] < i) k++;
    const prev = Math.max(0, k - 1);
    const nextParam = k < main.count ? main.params[k] : n;
    const span = nextParam - main.params[prev] || 1;
    wpS.push((prev + ((k - prev) * (i - main.params[prev])) / span) * main.spacing);
  }
  const sOfAt = (at: number) => {
    const wrapped = ((at % n) + n) % n;
    const i = Math.floor(wrapped);
    const s0 = wpS[i];
    const s1 = i + 1 < n ? wpS[i + 1] : length;
    return s0 + (s1 - s0) * (wrapped - i);
  };

  const branchSamples: {
    xs: number[];
    ys: number[];
    ws: number[];
    ss: number[];
    def: BranchDef;
  }[] = [];
  const mainPoint = (s: number) => {
    const ss = ((s % length) + length) % length;
    const f = ss / main.spacing;
    const i = Math.floor(f) % main.count;
    const k = (i + 1) % main.count;
    const t = f - Math.floor(f);
    return {
      x: main.xs[i] + (main.xs[k] - main.xs[i]) * t,
      y: main.ys[i] + (main.ys[k] - main.ys[i]) * t,
      dx: main.xs[k] - main.xs[i],
      dy: main.ys[k] - main.ys[i],
    };
  };
  for (const b of def.branches ?? []) {
    const sFrom = sOfAt(b.from);
    let sTo = sOfAt(b.to);
    if (sTo < sFrom) sTo += length;
    const f = mainPoint(sFrom);
    const j = mainPoint(sTo);
    const fm = Math.hypot(f.dx, f.dy) || 1;
    const jm = Math.hypot(j.dx, j.dy) || 1;
    const pts = [{ x: f.x, y: f.y }, ...b.points.map(([x, y]) => ({ x, y })), { x: j.x, y: j.y }].map(
      (p) => ({
        ...p,
        w: b.width,
      }),
    );
    const dense = denseSpline(pts, false, [
      { x: f.x - (f.dx / fm) * 60, y: f.y - (f.dy / fm) * 60 },
      { x: j.x + (j.dx / jm) * 60, y: j.y + (j.dy / jm) * 60 },
    ]);
    const r = resample(dense, false);
    branchSamples.push({
      xs: r.xs,
      ys: r.ys,
      ws: r.ws,
      ss: r.xs.map((_, i) => (sFrom + ((sTo - sFrom) * i) / (r.count - 1)) % length),
      def: b,
    });
  }

  const total = main.count + branchSamples.reduce((a, b) => a + b.xs.length, 0);
  const sx = new Float32Array(total);
  const sy = new Float32Array(total);
  const hw = new Float32Array(total);
  const tx = new Float32Array(total);
  const ty = new Float32Array(total);
  const sArr = new Float32Array(total);
  const tag = new Uint8Array(total);
  const edge = new Uint8Array(total);
  const branch = new Int8Array(total).fill(-1);
  for (let i = 0; i < main.count; i++) {
    sx[i] = main.xs[i];
    sy[i] = main.ys[i];
    hw[i] = main.ws[i] / 2;
    sArr[i] = i * main.spacing;
    const seg = Math.min(n - 1, Math.floor(main.params[i]));
    const w = wps[seg];
    tag[i] = SURFACE_INDEX[w.surfaceTag ?? 'road'];
    edge[i] = EDGES.indexOf(w.edge ?? def.edge);
  }
  for (let i = 0; i < main.count; i++) {
    const a = (i - 1 + main.count) % main.count;
    const b = (i + 1) % main.count;
    const dx = sx[b] - sx[a];
    const dy = sy[b] - sy[a];
    const m = Math.hypot(dx, dy) || 1;
    tx[i] = dx / m;
    ty[i] = dy / m;
  }
  const branches: Track['branches'] = [];
  let offset = main.count;
  branchSamples.forEach((b, bi) => {
    const c = b.xs.length;
    for (let i = 0; i < c; i++) {
      const k = offset + i;
      sx[k] = b.xs[i];
      sy[k] = b.ys[i];
      hw[k] = b.ws[i] / 2;
      sArr[k] = b.ss[i];
      tag[k] = SURFACE_INDEX.road;
      edge[k] = EDGES.indexOf(b.def.edge);
      branch[k] = bi;
    }
    for (let i = 0; i < c; i++) {
      const a = offset + Math.max(0, i - 1);
      const z = offset + Math.min(c - 1, i + 1);
      const dx = sx[z] - sx[a];
      const dy = sy[z] - sy[a];
      const m = Math.hypot(dx, dy) || 1;
      tx[offset + i] = dx / m;
      ty[offset + i] = dy / m;
    }
    branches.push({
      start: offset,
      count: c,
      fork: Math.round(b.ss[0] / main.spacing) % main.count,
      join: Math.round(b.ss[c - 1] / main.spacing) % main.count,
    });
    offset += c;
  });

  // Candidate lists: per cell, every sample that can be the closest road edge for some point in it.
  const cells = GRID_SIZE * GRID_SIZE;
  const cellStart = new Uint32Array(cells + 1);
  const list: number[] = [];
  const metric = new Float32Array(total);
  const slack = CELL_SIZE * Math.SQRT2 + 0.5;
  for (let cy = 0; cy < GRID_SIZE; cy++) {
    for (let cx = 0; cx < GRID_SIZE; cx++) {
      const px = (cx + 0.5) * CELL_SIZE;
      const py = (cy + 0.5) * CELL_SIZE;
      let best = Number.POSITIVE_INFINITY;
      let bestK = 0;
      for (let k = 0; k < total; k++) {
        const m = Math.hypot(px - sx[k], py - sy[k]) - hw[k];
        metric[k] = m;
        if (m < best) {
          best = m;
          bestK = k;
        }
      }
      cellStart[cy * GRID_SIZE + cx] = list.length;
      if (best > 80) {
        list.push(bestK);
      } else {
        for (let k = 0; k < total; k++) if (metric[k] <= best + slack) list.push(k);
      }
    }
  }
  cellStart[cells] = list.length;

  const features: ResolvedFeature[] = def.features.map((f: TrackFeature) => {
    const p = pointAtArrays(sx, sy, tx, ty, hw, main.count, main.spacing, sOfAt(f.at));
    return {
      cx: p.x - p.ty * f.lateral * p.hw,
      cy: p.y + p.tx * f.lateral * p.hw,
      ax: p.tx,
      ay: p.ty,
      halfLen: f.length / 2,
      halfWid: f.width / 2,
      surface: f.surface,
    };
  });

  const track: Track = {
    def,
    length,
    count: main.count,
    total,
    spacing: main.spacing,
    sx,
    sy,
    hw,
    tx,
    ty,
    s: sArr,
    tag,
    edge,
    branch,
    branches,
    wpS,
    checkpointLen: length / CHECKPOINTS,
    features,
    obstacles: [],
    hazards: def.hazards ?? [],
    boxes: [],
    coins: [],
    scenery: [],
    grid: [],
    surfaceGrid: new Uint8Array(cells),
    cellStart,
    cellList: Uint16Array.from(list),
  };

  for (const o of def.obstacles ?? []) {
    const p = lanePoint(track, sOfAt(o.at), o.lateral);
    track.obstacles.push({ x: p.x, y: p.y, kind: o.kind, radius: 9 });
  }
  for (const at of def.itemRows) {
    for (const lat of [-0.55, -0.18, 0.18, 0.55]) {
      const p = lanePoint(track, sOfAt(at), lat);
      track.boxes.push({ x: p.x, y: p.y });
    }
  }
  def.coinRows.forEach((at, row) => {
    const lat = row % 2 === 0 ? -0.4 : 0.4;
    for (let i = 0; i < 4; i++) {
      const p = lanePoint(track, sOfAt(at) + i * 14, lat);
      track.coins.push({ x: p.x, y: p.y });
    }
  });
  for (let slot = 0; slot < 8; slot++) {
    const row = slot >> 1;
    const lat = slot % 2 === 0 ? -0.38 : 0.38;
    const p = lanePoint(track, length - 18 - row * 26 - (slot % 2) * 12, lat);
    track.grid.push({ x: p.x, y: p.y, angle: p.angle });
  }

  const probe = makeProbe();
  for (let cy = 0; cy < GRID_SIZE; cy++) {
    for (let cx = 0; cx < GRID_SIZE; cx++) {
      probeTrack(track, (cx + 0.5) * CELL_SIZE, (cy + 0.5) * CELL_SIZE, probe);
      track.surfaceGrid[cy * GRID_SIZE + cx] = SURFACE_INDEX[probe.surface];
    }
  }

  // Roadside scenery: alternating sides, only where there is no road nearby.
  const kinds = def.scenery.kinds;
  let kindIndex = 0;
  for (let s = def.scenery.spacing / 2, i = 0; s < length; s += def.scenery.spacing, i++) {
    const p = pointAt(track, s);
    const side = i % 2 === 0 ? 1 : -1;
    const extra = def.edge === 'offroad' ? 34 : 24;
    const x = p.x - p.ty * side * (p.hw + extra);
    const y = p.y + p.tx * side * (p.hw + extra);
    if (x < 16 || y < 16 || x > WORLD_SIZE - 16 || y > WORLD_SIZE - 16) continue;
    probeTrack(track, x, y, probe);
    if (probe.edgeDist < 18) continue;
    track.scenery.push({ x, y, kind: kinds[kindIndex++ % kinds.length], radius: 8 });
  }
  return track;
}

function pointAtArrays(
  sx: Float32Array,
  sy: Float32Array,
  tx: Float32Array,
  ty: Float32Array,
  hw: Float32Array,
  count: number,
  spacing: number,
  s: number,
) {
  const L = count * spacing;
  const ss = ((s % L) + L) % L;
  const i = Math.floor(ss / spacing) % count;
  return { x: sx[i], y: sy[i], tx: tx[i], ty: ty[i], hw: hw[i] };
}

/** Exact point classification: nearest road edge, lateral position and surface. */
export function probeTrack(track: Track, x: number, y: number, out: Probe): Probe {
  const cx = Math.min(GRID_SIZE - 1, Math.max(0, Math.floor(x / CELL_SIZE)));
  const cy = Math.min(GRID_SIZE - 1, Math.max(0, Math.floor(y / CELL_SIZE)));
  const cell = cy * GRID_SIZE + cx;
  const { sx, sy, hw, cellList, branch } = track;
  let best = Number.POSITIVE_INFINITY;
  let bestK = 0;
  let bestMain = Number.POSITIVE_INFINITY;
  let bestMainK = -1;
  for (let i = track.cellStart[cell], end = track.cellStart[cell + 1]; i < end; i++) {
    const k = cellList[i];
    const m = Math.hypot(x - sx[k], y - sy[k]) - hw[k];
    if (m < best) {
      best = m;
      bestK = k;
    }
    if (branch[k] < 0 && m < bestMain) {
      bestMain = m;
      bestMainK = k;
    }
  }
  out.sample = bestK;
  out.edgeDist = best;
  out.mainSample = bestMainK;
  out.mainEdgeDist = bestMain;
  out.lateral = ((x - sx[bestK]) * -track.ty[bestK] + (y - sy[bestK]) * track.tx[bestK]) / hw[bestK];

  let surface: SurfaceType;
  if (x < 0 || y < 0 || x >= WORLD_SIZE || y >= WORLD_SIZE) {
    surface = edgeSurface(EDGES[track.edge[bestK]], Number.POSITIVE_INFINITY);
  } else if (best <= 0) {
    surface = SURFACES[track.tag[bestK]];
    if (branch[bestK] < 0 && (track.s[bestK] < FINISH_BAND || track.s[bestK] > track.length - 2)) {
      surface = 'finish';
    }
  } else {
    surface = edgeSurface(EDGES[track.edge[bestK]], best);
  }
  for (const f of track.features) {
    const dx = x - f.cx;
    const dy = y - f.cy;
    const along = dx * f.ax + dy * f.ay;
    if (along < -f.halfLen || along > f.halfLen) continue;
    const across = -dx * f.ay + dy * f.ax;
    if (across < -f.halfWid || across > f.halfWid) continue;
    surface = f.surface;
  }
  out.surface = surface;
  return out;
}

function edgeSurface(kind: EdgeKind, dist: number): SurfaceType {
  if (dist <= SHOULDER[kind]) return 'offroad_light';
  if (kind === 'offroad' || kind === 'snow') return 'offroad_heavy';
  return kind;
}

/** Surface at a world point (exact, no grid rounding). */
export function surfaceAt(track: Track, x: number, y: number, probe: Probe = makeProbe()): SurfaceType {
  return probeTrack(track, x, y, probe).surface;
}

/** Grid lookup for the coarse 128x128 surface map (minimap, templates). */
export function gridSurface(track: Track, x: number, y: number): SurfaceType {
  const cx = Math.min(GRID_SIZE - 1, Math.max(0, Math.floor(x / CELL_SIZE)));
  const cy = Math.min(GRID_SIZE - 1, Math.max(0, Math.floor(y / CELL_SIZE)));
  return SURFACES[track.surfaceGrid[cy * GRID_SIZE + cx]];
}

/**
 * Walks `dist` world px forward from sample `k`, staying on its branch until it rejoins the loop.
 * Returns the sample index reached.
 */
export function sampleAhead(track: Track, k: number, dist: number): number {
  const steps = Math.max(0, Math.round(dist / track.spacing));
  const b = track.branch[k];
  if (b < 0) return (k + steps) % track.count;
  const info = track.branches[b];
  const local = k - info.start + steps;
  if (local < info.count) return info.start + local;
  return (info.join + (local - info.count) + 1) % track.count;
}

/** Whether a surface is drivable without penalty. */
export function isRoadSurface(s: SurfaceType): boolean {
  return s === 'road' || s === 'finish' || s === 'boost' || s === 'ice' || s === 'jump';
}
