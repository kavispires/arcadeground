/** Layered draw pipeline: stadium → seated Josistas → table → balls → FX → broadcast overlays. */
import { CANVAS_HEIGHT, CANVAS_WIDTH, LANDING_CIRCLES, SEAT_ANCHORS } from '../engine/constants';
import { BOSS_ID } from '../engine/josistas';
import type { Match } from '../engine/match';
import { ballStates, seatPose } from '../engine/simulation';
import type {
  BallState,
  BeatEvent,
  BossFoul,
  D20Pick,
  JosistaId,
  LyricSyllable,
  SeatIndex,
  SeatOccupant,
} from '../engine/types';
import type { Ctx2D } from './proceduralFallback';
import { type BallFxFrame, ballFrame, ballFxIndex, CELL, poseIndex, SEAT_Y } from './sheets';
import type { SpriteBank } from './spriteBank';
import { drawStadium, drawTable } from './tableRenderer';

export interface Fx {
  kind: 'puff' | 'spark' | 'flag' | 'ring' | 'frost' | 'bolt';
  x: number;
  y: number;
  /** Performance time (ms) it appeared. */
  born: number;
  life: number;
  color?: string;
}

export interface RenderLabels {
  hold: string;
  reverse: string;
  boss: Record<BossFoul, string>;
  hum: string;
  /** Sip: shown while the ball is held up, then on its end beat. */
  sip: string;
  release: string;
  /** Names of what a Tavern d20 can pick. */
  picks: Record<D20Pick, string>;
}

export interface RenderView {
  match: Match;
  beat: number;
  now: number;
  bench: readonly JosistaId[];
  pureEar: boolean;
  reducedMotion: boolean;
  fx: readonly Fx[];
  /** Recent tempo shift for the speedometer flash (`up` = green, otherwise icy blue). */
  bpmFlash: { up: boolean; at: number } | null;
  /** A d20 on screen: Marcelo's save roll, or a Tavern roll picking the next round (`pick`). */
  d20: { roll: number; saved: boolean; at: number; pick?: D20Pick } | null;
  bossFoul: { foul: BossFoul; at: number } | null;
  labels: RenderLabels;
}

const BALL_SIZE = 17;
const KARAOKE_Y = 252;
const KARAOKE_NOW_X = 160;
const PX_PER_BEAT = 34;

function drawCell(
  ctx: Ctx2D,
  sheet: HTMLCanvasElement,
  index: number,
  cols: number,
  dx: number,
  dy: number,
  size: number,
): void {
  const sx = (index % cols) * CELL;
  const sy = Math.floor(index / cols) * CELL;
  ctx.drawImage(sheet, sx, sy, CELL, CELL, dx, dy, size, size);
}

function drawFxFrame(
  ctx: Ctx2D,
  bank: SpriteBank,
  frame: BallFxFrame,
  cx: number,
  cy: number,
  size: number,
): void {
  drawCell(
    ctx,
    bank.get({ kind: 'balls_fx' }).canvas,
    ballFxIndex(frame),
    4,
    cx - size / 2,
    cy - size / 2,
    size,
  );
}

function drawSeated(ctx: Ctx2D, bank: SpriteBank, id: SeatOccupant, seat: SeatIndex, view: RenderView): void {
  const { match, beat } = view;
  const anchor = SEAT_ANCHORS[seat];
  const size = CELL * anchor.scale;
  const fumble = seat === 0 ? match.fumble : null;
  const pose = match.finished && match.result?.cleared ? 'cheer' : seatPose(match.chart, beat, seat, fumble);
  const sheet = bank.get({ kind: 'character', id }).canvas;
  const top = anchor.y - (SEAT_Y / CELL) * size;
  ctx.save();
  // East/West face the table: mirror West so "reaching" always points inward.
  if (seat === 3) {
    ctx.translate(anchor.x * 2, 0);
    ctx.scale(-1, 1);
  }
  drawCell(ctx, sheet, poseIndex(pose), 4, anchor.x - size / 2, top, size);
  ctx.restore();
}

/** Upcoming player cue: the next unjudged event within two beats. */
function nextCue(match: Match, beat: number): BeatEvent | null {
  const { events } = match.chart;
  for (let i = match.judge.cursor; i < events.length; i++) {
    const e = events[i];
    if (e.judged !== null) continue;
    if (e.beat > beat + 2) return null;
    if (e.beat >= beat - 0.3) return e;
  }
  return null;
}

const ARROWS: Record<string, string> = { right: '→', left: '←', up: '↑', down: '↓' };

/** The glyph a beat is cued with (on the table and in the karaoke strip). */
function cueGlyph(event: BeatEvent): string {
  const arrow = event.expectedInput ? ARROWS[event.expectedInput] : '✋';
  switch (event.action) {
    case 'sip':
      return '⇑';
    case 'sip_release':
      return '○';
    case 'across':
      return '↟';
    case 'freeze':
      return `❄${arrow}`;
    case 'slam':
      return '⇓';
    default:
      return arrow;
  }
}

function cueColor(event: BeatEvent): string {
  if (event.isEmphasis) return '#fb923c';
  switch (event.action) {
    case 'hold':
      return '#fde047';
    case 'across':
      return '#a7f3d0';
    case 'freeze':
    case 'thaw':
      return '#7dd3fc';
    case 'sip':
    case 'sip_release':
      return '#fcd34d';
    default:
      return '#ffffff';
  }
}

/** Glitch: a deterministic stutter keyed to the beat (so pause freezes it), or a still chromatic split. */
function glitchFor(
  event: BeatEvent,
  beat: number,
  reducedMotion: boolean,
): { dx: number; dy: number; alpha: number } {
  if (reducedMotion) return { dx: 0, dy: 0, alpha: 1 };
  const step = Math.floor(beat * 10);
  const hash = Math.sin(step * 12.9898 + event.id * 78.233) * 43758.5453;
  const noise = hash - Math.floor(hash);
  const hash2 = Math.sin(step * 39.346 + event.id * 11.135) * 24634.6345;
  const noise2 = hash2 - Math.floor(hash2);
  return { dx: (noise - 0.5) * 14, dy: (noise2 - 0.5) * 8, alpha: noise2 < 0.25 ? 0.35 : 1 };
}

function drawGlyph(
  ctx: Ctx2D,
  text: string,
  x: number,
  y: number,
  color: string,
  glitch: { dx: number; dy: number; alpha: number } | null,
): void {
  if (glitch) {
    // Cyan / magenta ghosts either side, the real glyph jittering between them.
    const alpha = ctx.globalAlpha;
    ctx.globalAlpha = alpha * 0.7;
    ctx.fillStyle = '#22d3ee';
    ctx.fillText(text, x - 3 - glitch.dx * 0.5, y);
    ctx.fillStyle = '#e879f9';
    ctx.fillText(text, x + 3 + glitch.dx * 0.5, y);
    ctx.globalAlpha = alpha * glitch.alpha;
    x += glitch.dx;
    y += glitch.dy;
  }
  ctx.fillStyle = color;
  ctx.strokeText(text, x, y);
  ctx.fillText(text, x, y);
}

function drawCueOverlay(ctx: Ctx2D, view: RenderView, ghostOnly: boolean): void {
  const event = nextCue(view.match, view.beat);
  if (!event) return;
  const c = LANDING_CIRCLES[0];
  const until = Math.max(0, event.beat - view.beat);
  const label = event.action === 'hold' ? view.labels.hold : cueGlyph(event);
  const alpha = ghostOnly ? 0.35 : 1;
  const glitch = event.glitch ? glitchFor(event, view.beat, view.reducedMotion) : null;
  // Approach ring closing onto the South circle on the beat.
  ctx.strokeStyle =
    event.action === 'hold' ? `rgba(250,204,21,${alpha})` : `rgba(255,255,255,${alpha * 0.9})`;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(c.x, c.y, 14 + until * 26, 7 + until * 13, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 3;
  ctx.font = `bold ${event.action === 'hold' ? 12 : 20}px sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (event.action === 'sip_release') {
    // Still holding: count down to the let-go.
    ctx.font = 'bold 12px sans-serif';
    const text = until > 0.25 ? view.labels.sip : view.labels.release;
    drawGlyph(ctx, text, c.x + 52, c.y - 6, cueColor(event), glitch);
  } else {
    drawGlyph(ctx, label, c.x + 44, c.y - 6, cueColor(event), glitch);
  }
  ctx.globalAlpha = 1;
}

interface KaraokeLine {
  /** Indices into the chart's lyrics. */
  first: number;
  last: number;
  /** Left x of each syllable on the line (by lyric index − first). */
  xs: number[];
  texts: string[];
}

const KARAOKE_MAX_WIDTH = CANVAS_WIDTH - 24;
const WORD_GAP = 7;
const lineCache = new WeakMap<object, { count: number; lines: KaraokeLine[] }>();

/** Word-wraps the lyrics into centred lines (never splitting a word or a verse), cached per chart. */
function karaokeLines(ctx: Ctx2D, lyrics: readonly LyricSyllable[]): KaraokeLine[] {
  const cached = lineCache.get(lyrics);
  if (cached && cached.count === lyrics.length) return cached.lines;
  const lines: KaraokeLine[] = [];
  let first = 0;
  let texts: string[] = [];
  let widths: number[] = [];
  let gaps: number[] = [];
  let width = 0;
  const flush = () => {
    if (texts.length === 0) return;
    let x = (CANVAS_WIDTH - width) / 2;
    const xs = widths.map((w, k) => {
      x += gaps[k];
      const at = x;
      x += w;
      return at;
    });
    lines.push({ first, last: first + texts.length - 1, xs, texts });
    texts = [];
    widths = [];
    gaps = [];
    width = 0;
  };
  let i = 0;
  while (i < lyrics.length) {
    let j = i + 1;
    while (j < lyrics.length && !lyrics[j].wordStart && lyrics[j].verse === lyrics[i].verse) j++;
    const word = lyrics.slice(i, j).map((s, k) => s.text + (k < j - i - 1 ? '-' : ''));
    const wordWidths = word.map((t) => ctx.measureText(t).width);
    const wordWidth = wordWidths.reduce((a, b) => a + b, 0);
    if (
      texts.length &&
      (lyrics[first].verse !== lyrics[i].verse || width + WORD_GAP + wordWidth > KARAOKE_MAX_WIDTH)
    )
      flush();
    if (texts.length === 0) first = i;
    const gap = texts.length ? WORD_GAP : 0;
    width += gap + wordWidth;
    word.forEach((t, k) => {
      texts.push(t);
      widths.push(wordWidths[k]);
      gaps.push(k === 0 ? gap : 0);
    });
    i = j;
  }
  flush();
  lineCache.set(lyrics, { count: lyrics.length, lines });
  return lines;
}

/** Classic paged karaoke: the current line, each syllable lighting up gold on its beat. */
function drawKaraoke(ctx: Ctx2D, view: RenderView, hum: boolean): void {
  const { match, beat } = view;
  ctx.fillStyle = 'rgba(15,23,42,0.88)';
  ctx.fillRect(0, KARAOKE_Y - 13, CANVAS_WIDTH, 26);
  ctx.fillStyle = '#facc15';
  ctx.fillRect(0, KARAOKE_Y - 13, CANVAS_WIDTH, 2);
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.font = 'bold 13px sans-serif';
  const lyrics = match.chart.lyrics;
  const lines = karaokeLines(ctx, lyrics);
  let current = lines[0];
  // Turn the page a beat before the next line starts so it can be read ahead.
  for (const line of lines) if (lyrics[line.first].beat - 1 <= beat) current = line;
  if (current) {
    for (let k = 0; k < current.texts.length; k++) {
      const s = lyrics[current.first + k];
      const verse = match.chart.verses[s.verse];
      const humming = hum && verse?.modifier === 'boca_fechada';
      const sung = s.beat <= beat;
      ctx.fillStyle = humming ? 'rgba(148,163,184,0.45)' : sung ? '#facc15' : '#f8fafc';
      ctx.fillText(humming ? 'hm' : current.texts[k], current.xs[k], KARAOKE_Y + 1);
    }
  }
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(250,204,21,0.35)';
  ctx.fillRect(KARAOKE_NOW_X - 1, KARAOKE_Y - 25, 2, 11);
  // Action icons above the strip.
  ctx.font = 'bold 10px sans-serif';
  for (const e of match.chart.events) {
    const x = KARAOKE_NOW_X + (e.beat - beat) * PX_PER_BEAT;
    if (x < -10) continue;
    if (x > CANVAS_WIDTH + 10) break;
    if (view.pureEar) continue;
    const color =
      e.judged === 'miss'
        ? '#f87171'
        : e.judged
          ? '#4ade80'
          : e.isEmphasis
            ? '#fb923c'
            : e.move
              ? cueColor(e)
              : 'rgba(255,255,255,0.75)';
    const glitch = e.glitch && !e.judged ? glitchFor(e, beat, view.reducedMotion) : null;
    if (glitch) {
      ctx.strokeStyle = 'transparent';
      drawGlyph(ctx, cueGlyph(e), x, KARAOKE_Y - 18, color, { ...glitch, dx: glitch.dx * 0.4, dy: 0 });
    } else {
      ctx.fillStyle = color;
      ctx.fillText(cueGlyph(e), x, KARAOKE_Y - 18);
    }
    const pair = e.pairId === undefined ? null : match.chart.events[e.pairId];
    if (pair && (e.action === 'sip_release' || e.action === 'thaw')) {
      // Sip and Freeze: a bar from the press to its second beat.
      const from = KARAOKE_NOW_X + (pair.beat - beat) * PX_PER_BEAT;
      ctx.fillStyle = e.action === 'thaw' ? 'rgba(125,211,252,0.5)' : 'rgba(252,211,77,0.5)';
      ctx.fillRect(from + 6, KARAOKE_Y - 19, Math.max(0, x - from - 12), 2);
    }
  }
}

function drawSpeedometer(ctx: Ctx2D, view: RenderView): void {
  const bpm = view.match.chart.tempo.bpmAt(view.beat);
  const cx = CANVAS_WIDTH - 40;
  const cy = 46;
  const flash = view.bpmFlash && view.now - view.bpmFlash.at < 900 ? view.bpmFlash : null;
  ctx.fillStyle = 'rgba(15,23,42,0.85)';
  ctx.beginPath();
  ctx.arc(cx, cy, 30, Math.PI, 0);
  ctx.lineTo(cx + 30, cy + 10);
  ctx.lineTo(cx - 30, cy + 10);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = flash ? (flash.up ? '#4ade80' : '#7dd3fc') : '#facc15';
  ctx.lineWidth = 2;
  ctx.stroke();
  const min = 60;
  const max = 180;
  const t = Math.max(0, Math.min(1, (bpm - min) / (max - min)));
  const a = Math.PI + t * Math.PI;
  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx + Math.cos(a) * 24, cy + Math.sin(a) * 24);
  ctx.stroke();
  ctx.fillStyle = flash ? (flash.up ? '#4ade80' : '#7dd3fc') : '#f8fafc';
  ctx.font = 'bold 10px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`${Math.round(bpm)}`, cx, cy + 4);
  ctx.font = 'bold 6px sans-serif';
  ctx.fillText('BPM', cx, cy - 8);
}

function drawBoss(ctx: Ctx2D, bank: SpriteBank, view: RenderView): void {
  const sheet = bank.get({ kind: 'character', id: BOSS_ID }).canvas;
  const sway = view.reducedMotion ? 0 : Math.sin(view.beat * Math.PI * 0.5) * 6;
  const size = 96;
  ctx.globalAlpha = 0.95;
  drawCell(
    ctx,
    sheet,
    poseIndex(view.bossFoul && view.now - view.bossFoul.at < 1500 ? 'cheer' : 'bob_1'),
    4,
    240 - size / 2 + sway,
    0,
    size,
  );
  ctx.globalAlpha = 1;
  // Giant stopwatch and megaphone.
  const sx = 186 + sway;
  ctx.fillStyle = '#e2e8f0';
  ctx.beginPath();
  ctx.arc(sx, 52, 15, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 2;
  ctx.stroke();
  const hand = view.beat * Math.PI * 0.5;
  ctx.beginPath();
  ctx.moveTo(sx, 52);
  ctx.lineTo(sx + Math.sin(hand) * 11, 52 - Math.cos(hand) * 11);
  ctx.stroke();
  ctx.fillStyle = '#ef4444';
  ctx.beginPath();
  ctx.moveTo(292 + sway, 48);
  ctx.lineTo(318 + sway, 36);
  ctx.lineTo(318 + sway, 66);
  ctx.lineTo(292 + sway, 56);
  ctx.closePath();
  ctx.fill();
  if (view.bossFoul && view.now - view.bossFoul.at < 1800) {
    const text = view.labels.boss[view.bossFoul.foul];
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#f472b6';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 3;
    ctx.strokeText(text, 240, 104);
    ctx.fillText(text, 240, 104);
  }
}

function drawFx(ctx: Ctx2D, bank: SpriteBank, view: RenderView): void {
  for (const fx of view.fx) {
    const t = (view.now - fx.born) / fx.life;
    if (t < 0 || t > 1) continue;
    ctx.globalAlpha = 1 - t;
    switch (fx.kind) {
      case 'puff':
        drawFxFrame(ctx, bank, 'chalk_puff', fx.x, fx.y - 2, 14 + 14 * t);
        break;
      case 'spark':
        drawFxFrame(ctx, bank, 'impact_spark', fx.x, fx.y - 6, 18 + 16 * t);
        break;
      case 'flag':
        drawFxFrame(ctx, bank, 'ref_flag', fx.x, fx.y - 20 - 6 * Math.min(1, t * 4), 30);
        break;
      case 'ring':
      case 'frost':
        ctx.strokeStyle = fx.color ?? (fx.kind === 'frost' ? '#bae6fd' : '#f97316');
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(fx.x, fx.y, 10 + 30 * t, 5 + 15 * t, 0, 0, Math.PI * 2);
        ctx.stroke();
        break;
      case 'bolt':
        ctx.strokeStyle = '#a7f3d0';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(fx.x - 20, fx.y - 30);
        ctx.lineTo(fx.x - 4, fx.y - 16);
        ctx.lineTo(fx.x - 12, fx.y - 12);
        ctx.lineTo(fx.x + 6, fx.y + 2);
        ctx.stroke();
        break;
    }
  }
  ctx.globalAlpha = 1;
}

function drawD20(ctx: Ctx2D, view: RenderView): void {
  if (!view.d20 || view.now - view.d20.at > (view.d20.pick ? 2400 : 1400)) return;
  const x = 196;
  const y = 196;
  ctx.fillStyle = view.d20.saved ? '#0d9488' : '#475569';
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
    ctx.lineTo(x + Math.cos(a) * 14, y + Math.sin(a) * 14);
  }
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 12px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(view.d20.roll), x, y + 1);
  if (view.d20.pick) {
    const text = view.labels.picks[view.d20.pick];
    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'left';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 3;
    ctx.strokeText(text, x + 18, y + 1);
    ctx.fillStyle = '#facc15';
    ctx.fillText(text, x + 18, y + 1);
  }
}

/** Frost on a frozen ball, a wisp of steam on a raised (sipping) one. Keyed to the beat so pause freezes it. */
function drawBallAura(ctx: Ctx2D, ball: BallState, beat: number, reducedMotion: boolean): void {
  const cx = ball.x;
  const cy = ball.y - ball.z - BALL_SIZE / 2 + 3;
  if (ball.frozen) {
    ctx.strokeStyle = 'rgba(186,230,253,0.85)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(cx, cy, BALL_SIZE * 0.7, 0, Math.PI * 2);
    ctx.stroke();
    // Six frost spikes.
    const turn = reducedMotion ? 0 : beat * 0.5;
    ctx.beginPath();
    for (let k = 0; k < 6; k++) {
      const a = turn + (k / 6) * Math.PI * 2;
      ctx.moveTo(cx + Math.cos(a) * BALL_SIZE * 0.7, cy + Math.sin(a) * BALL_SIZE * 0.7);
      ctx.lineTo(cx + Math.cos(a) * BALL_SIZE, cy + Math.sin(a) * BALL_SIZE);
    }
    ctx.stroke();
  }
  if (ball.sipping) {
    ctx.strokeStyle = 'rgba(248,250,252,0.6)';
    ctx.lineWidth = 1.2;
    const sway = reducedMotion ? 0 : Math.sin(beat * Math.PI * 2 + ball.id) * 2;
    ctx.beginPath();
    ctx.moveTo(cx, cy - BALL_SIZE / 2);
    ctx.quadraticCurveTo(cx + sway + 3, cy - BALL_SIZE, cx + sway, cy - BALL_SIZE * 1.4);
    ctx.stroke();
  }
}

/** The verse on screen: the last one whose lead-in has started. */
function verseAt(match: Match, beat: number): number {
  const { verses } = match.chart;
  let index = 0;
  for (let i = 0; i < verses.length; i++) if (verses[i].startBeat - 8 <= beat) index = i;
  return index;
}

/** Beats of reverse warning still to run (the next flip's neon countdown), or null. */
function reverseWarning(match: Match, beat: number): number | null {
  for (const cue of match.chart.cues) {
    if (cue.type !== 'reverse_warning') continue;
    if (beat >= cue.beat && beat < cue.flipBeat) return cue.flipBeat - beat;
    if (cue.beat > beat) break;
  }
  return null;
}

export function renderFrame(ctx: Ctx2D, bank: SpriteBank, view: RenderView): void {
  const { match, beat } = view;
  const verse = match.chart.verses[verseAt(match, beat)];
  const perks = verse.perks;
  const blackout = verse.modifier === 'blackout' && beat >= verse.startBeat - 1;
  const rainbow = verse.modifier === 'rainbow_balls' && beat >= verse.startBeat - 1;
  ctx.save();
  ctx.clearRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  drawStadium(ctx, { beat, bench: view.bench, dim: verse.dim ? 1 : 0, reducedMotion: view.reducedMotion });
  if (match.stage?.boss) drawBoss(ctx, bank, view);
  for (const seat of [2, 1, 3] as SeatIndex[]) drawSeated(ctx, bank, match.seats[seat], seat, view);
  const inHold =
    nextCue(match, beat)?.action === 'hold' ||
    match.chart.events.some((e) => e.action === 'hold' && Math.abs(e.beat - beat) < 0.5);
  const lantern = perks.lanternGuide && (blackout || verse.modifier === 'boca_fechada');
  drawTable(ctx, {
    beat,
    goldCircles: perks.highlightRests && inHold,
    pulse: lantern ? 1 - (beat - Math.floor(beat)) : 0,
  });
  drawSeated(ctx, bank, match.seats[0], 0, view);

  const balls = ballStates(match.chart, beat, match.seats, match.fumble);
  for (const ball of balls) {
    const shadow = Math.max(0.4, 1 - ball.z / 30);
    drawFxFrame(ctx, bank, 'shadow_circle', ball.x, ball.y + 2, BALL_SIZE * shadow);
  }
  for (const ball of balls) {
    const skin = rainbow ? 'kafladidristemarmaris' : ball.skin;
    const sheet = bank.get({ kind: 'balls_fx' }).canvas;
    const w = BALL_SIZE * ball.scaleX;
    const h = BALL_SIZE * ball.scaleY;
    ctx.drawImage(
      sheet,
      (ballFxIndex(ballFrame(skin)) % 4) * CELL,
      Math.floor(ballFxIndex(ballFrame(skin)) / 4) * CELL,
      CELL,
      CELL,
      ball.x - w / 2,
      ball.y - ball.z - h + 3,
      w,
      h,
    );
    if (ball.frozen || ball.sipping) drawBallAura(ctx, ball, beat, view.reducedMotion);
  }
  drawFx(ctx, bank, view);

  if (verse.dim && beat >= verse.startBeat - 8) {
    ctx.fillStyle = 'rgba(2,6,23,0.4)';
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  }
  if (blackout) {
    ctx.fillStyle = 'rgba(2,6,23,0.9)';
    ctx.fillRect(0, 0, CANVAS_WIDTH, KARAOKE_Y - 13);
    if (perks.lanternGuide) {
      const c = LANDING_CIRCLES[0];
      const p = 1 - (beat - Math.floor(beat));
      ctx.strokeStyle = `rgba(253,186,116,${0.4 + 0.5 * p})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(c.x, c.y, 16 + 8 * (1 - p), 8 + 4 * (1 - p), 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  const hidden = (verse.modifier === 'boca_fechada' && beat >= verse.startBeat - 1) || blackout;
  if (!view.pureEar && (!hidden || perks.lanternGuide)) drawCueOverlay(ctx, view, hidden);

  const warning = reverseWarning(match, beat);
  const reversed = nextCue(match, beat)?.direction === -1;
  if (perks.reverseEdgeTint && (warning !== null || reversed)) {
    ctx.strokeStyle = 'rgba(168,85,247,0.55)';
    ctx.lineWidth = 8;
    ctx.strokeRect(4, 4, CANVAS_WIDTH - 8, CANVAS_HEIGHT - 8);
  }
  if (warning !== null) {
    const on = view.reducedMotion || Math.floor(beat * 4) % 2 === 0;
    ctx.font = 'bold 16px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = on ? '#e879f9' : '#a855f7';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 3;
    const text = `${view.labels.reverse} ${Math.ceil(warning)}`;
    ctx.strokeText(text, 240, 120);
    ctx.fillText(text, 240, 120);
  }

  drawSpeedometer(ctx, view);
  drawD20(ctx, view);
  drawKaraoke(ctx, view, true);

  // 1 - 2 - 3 - GO!
  if (beat >= 0 && beat < 4) {
    const n = Math.floor(beat);
    const t = beat - n;
    ctx.globalAlpha = 1 - t * 0.7;
    ctx.font = `bold ${36 + (view.reducedMotion ? 0 : (1 - t) * 10)}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = n === 3 ? '#facc15' : '#f8fafc';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 5;
    const label = n === 3 ? 'GO!' : String(n + 1);
    ctx.strokeText(label, 240, 140);
    ctx.fillText(label, 240, 140);
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}
