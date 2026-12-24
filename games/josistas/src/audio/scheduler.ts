import type { Chart } from '../engine/chartBuilder';
import { type ArrangedNote, arrangeVerse, countInNotes, kitFor, type StyleKit } from './remixer';

/** How far ahead (seconds) notes are handed to Web Audio; the timer runs well inside it. */
export const LOOKAHEAD_SEC = 0.15;

export interface ScheduledNote extends ArrangedNote {
  /** Absolute song beat. */
  at: number;
  kit: StyleKit;
}

export type NoteSink = (note: ScheduledNote, when: number, seconds: number) => void;

/**
 * Lookahead scheduler locked to `AudioContext.currentTime`: every tick it converts the next notes'
 * beats to seconds through the match's tempo map (steps and ramps alike) and queues them exactly, so
 * the music never drifts from the judge. Endless verses are arranged as the chart grows.
 */
export class SongScheduler {
  private queue: ScheduledNote[] = [];
  private cursor = 0;
  private arranged = 0;

  constructor(
    private readonly chart: Chart,
    /** AudioContext time of song beat 0. */
    private readonly songStart: number,
    private readonly options: { swing?: number; cheerOnZa?: boolean } = {},
  ) {
    for (const note of countInNotes()) this.queue.push({ ...note, at: note.beat, kit: kitFor('samba') });
  }

  private arrangeNewVerses(): void {
    const verses = this.chart.verses;
    if (this.arranged >= verses.length) return;
    const added: ScheduledNote[] = [];
    for (; this.arranged < verses.length; this.arranged++) {
      const verse = verses[this.arranged];
      const kit = kitFor(verse.style);
      const notes = arrangeVerse({
        style: verse.style,
        transpose: verse.transpose,
        minor: verse.minor,
        modifier: verse.modifier,
        swing: this.options.swing,
        cheerOnZa: this.options.cheerOnZa,
      });
      for (const note of notes) added.push({ ...note, at: verse.startBeat + note.beat, kit });
    }
    const rest = this.queue
      .slice(this.cursor)
      .concat(added)
      .sort((a, b) => a.at - b.at);
    this.queue = rest;
    this.cursor = 0;
  }

  /** Queues every note starting before `now + LOOKAHEAD_SEC`; notes already in the past are skipped. */
  tick(now: number, sink: NoteSink): void {
    this.arrangeNewVerses();
    const tempo = this.chart.tempo;
    const horizon = now + LOOKAHEAD_SEC;
    while (this.cursor < this.queue.length) {
      const note = this.queue[this.cursor];
      const when = this.songStart + tempo.beatToSec(note.at);
      if (when > horizon) break;
      this.cursor += 1;
      if (when < now - 0.02) continue;
      const seconds = tempo.beatToSec(note.at + note.duration) - tempo.beatToSec(note.at);
      sink(note, Math.max(now, when), seconds);
    }
  }
}
