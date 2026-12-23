import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { encodeMidi } from '../src/audio/midi';
import { THEMES, type TrackId } from '../src/audio/soundtrack';

const directory = process.argv[2];
if (!directory) throw new Error('Usage: yarn midi:td-fight <output-directory>');
await mkdir(directory, { recursive: true });
const ids = Object.keys(THEMES) as TrackId[];
await Promise.all(ids.map((id) => writeFile(resolve(directory, `${id}.mid`), encodeMidi(id))));
console.log(`Exported ${ids.length} MIDI tracks to ${resolve(directory)}`);
