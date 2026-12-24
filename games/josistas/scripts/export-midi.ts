import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { encodeMidi } from '../src/audio/music';
import { TRACK_IDS } from '../src/audio/soundtrack';

const directory = process.argv[2];
if (!directory) throw new Error('Usage: yarn midi:josistas <output-directory>');
await mkdir(directory, { recursive: true });
await Promise.all(TRACK_IDS.map((id) => writeFile(resolve(directory, `${id}.mid`), encodeMidi(id))));
console.log(`Exported ${TRACK_IDS.length} MIDI tracks to ${resolve(directory)}`);
