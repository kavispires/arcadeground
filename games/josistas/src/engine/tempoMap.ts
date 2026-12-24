import type { TempoSegment } from './types';

/**
 * Piecewise tempo map: instant steps and linear BPM ramps (accelerando / ritardando). BPM is linear in
 * beats inside a ramp, so time is the exact log integral and `secToBeat` its exponential inverse.
 * Beats before the first segment or past the last one continue at the nearest segment's edge tempo.
 * Pure math, shared by the engine (judging) and the audio scheduler.
 */
export class TempoMap {
  readonly segments: TempoSegment[] = [];
  private starts: number[] = [];

  constructor(segments: readonly TempoSegment[]) {
    for (const segment of segments) this.append(segment);
  }

  /** Adds the next segment; it must start where the previous one ends (Endless Circle grows the map). */
  append(segment: TempoSegment): void {
    const last = this.segments.at(-1);
    if (segment.endBeat <= segment.startBeat) throw new Error('Tempo segment must span beats');
    if (segment.startBpm <= 0 || segment.endBpm <= 0) throw new Error('BPM must be positive');
    if (last && Math.abs(last.endBeat - segment.startBeat) > 1e-9)
      throw new Error('Tempo segments must be contiguous');
    const start = last ? (this.starts.at(-1) ?? 0) + segmentSeconds(last) : 0;
    this.segments.push({ ...segment });
    this.starts.push(
      last ? start : segment.startBeat === 0 ? 0 : (60 * segment.startBeat) / segment.startBpm,
    );
  }

  get endBeat(): number {
    return this.segments.at(-1)?.endBeat ?? 0;
  }

  /** BPM at a beat (for the speedometer). */
  bpmAt(beat: number): number {
    const first = this.segments[0];
    if (!first) return 100;
    if (beat <= first.startBeat) return first.startBpm;
    const last = this.segments[this.segments.length - 1];
    if (beat >= last.endBeat) return last.endBpm;
    const segment = this.segments[this.indexForBeat(beat)];
    const f = (beat - segment.startBeat) / (segment.endBeat - segment.startBeat);
    return segment.startBpm + (segment.endBpm - segment.startBpm) * f;
  }

  beatToSec(beat: number): number {
    const first = this.segments[0];
    if (!first) return (beat * 60) / 100;
    if (beat <= first.startBeat) return this.starts[0] - (60 * (first.startBeat - beat)) / first.startBpm;
    const last = this.segments.length - 1;
    if (beat >= this.segments[last].endBeat) {
      const tail = this.segments[last];
      return this.starts[last] + segmentSeconds(tail) + (60 * (beat - tail.endBeat)) / tail.endBpm;
    }
    const i = this.indexForBeat(beat);
    return this.starts[i] + secondsInto(this.segments[i], beat - this.segments[i].startBeat);
  }

  secToBeat(sec: number): number {
    const first = this.segments[0];
    if (!first) return (sec * 100) / 60;
    if (sec <= this.starts[0]) return first.startBeat - ((this.starts[0] - sec) * first.startBpm) / 60;
    const last = this.segments.length - 1;
    const tail = this.segments[last];
    const tailEnd = this.starts[last] + segmentSeconds(tail);
    if (sec >= tailEnd) return tail.endBeat + ((sec - tailEnd) * tail.endBpm) / 60;
    let lo = 0;
    let hi = last;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (this.starts[mid] <= sec) lo = mid;
      else hi = mid - 1;
    }
    const segment = this.segments[lo];
    return segment.startBeat + beatsInto(segment, sec - this.starts[lo]);
  }

  private indexForBeat(beat: number): number {
    let lo = 0;
    let hi = this.segments.length - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (this.segments[mid].startBeat <= beat) lo = mid;
      else hi = mid - 1;
    }
    return lo;
  }
}

function slope(segment: TempoSegment): number {
  return (segment.endBpm - segment.startBpm) / (segment.endBeat - segment.startBeat);
}

/** Δt = 60·Δb / T for constant tempo; 60·Δb / (T1 − T0) · ln(T1 / T0) across a ramp. */
export function segmentSeconds(segment: TempoSegment): number {
  return secondsInto(segment, segment.endBeat - segment.startBeat);
}

function secondsInto(segment: TempoSegment, beats: number): number {
  const k = slope(segment);
  if (Math.abs(k) < 1e-12) return (60 * beats) / segment.startBpm;
  return (60 / k) * Math.log((segment.startBpm + k * beats) / segment.startBpm);
}

function beatsInto(segment: TempoSegment, seconds: number): number {
  const k = slope(segment);
  if (Math.abs(k) < 1e-12) return (seconds * segment.startBpm) / 60;
  return (segment.startBpm / k) * (Math.exp((k * seconds) / 60) - 1);
}
