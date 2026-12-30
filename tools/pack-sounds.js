// Cuts the recorded takes to size and packs them into src/sounds.mp3, with a list of where each one is in src/sound-clips.js.
// Run it with the folder that holds the takes: node tools/pack-sounds.js folder. It needs ffmpeg on this computer.
// The takes themselves stay out of the repository, because their license does not allow handing them out as loose files.
import { execFileSync } from 'node:child_process';
import { existsSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const RATE = 44100, BITS = '72k', GAP = 0.06, LOUD = 0.2, PEAK = 0.89;
const FIRST_SOUND = 10 ** (-26 / 20), LEAD = 0.002, FADE = 0.3; // a cut starts just before the sound does, and its last part fades
// The name in the app, the take, and how many seconds of it to keep.
const CUTS = [
  ['tock1', 'move-1', 0.16], ['tock2', 'move-6', 0.18], ['tock3', 'move-4', 0.16],
  ['clack1', 'capture-7', 0.16], ['clack2', 'capture-2', 0.16], ['clack3', 'capture-5', 0.16],
  ['bar4', 'low-1', 0.9], ['bar5', 'high-1', 0.8], ['bar6', 'high-3', 0.6], // marimba notes: C4, C5 and C6
  ['slam', 'slam-1', 0.45], ['swish', 'beam-4', 0.35], ['click', 'shut-1', 0.1], ['topple', 'fall-1', 0.36],
  ['slide', 'dash-2', 0.36], ['thud', 'stomp-2', 0.26], ['whistle', 'leap-1', 0.36], ['rocket', 'launch-1', 0.95], ['gate', 'castled-1', 0.5],
  ['bonk', 'bonk-4', 0.36], ['hop', 'hop-2', 0.18], ['poke', 'poke-2', 0.24], ['skittle', 'knock-2', 0.36],
  ['crunch', 'crash-1', 0.26], ['twirl', 'whirl-5', 0.44], ['slipper', 'slap-2', 0.12], ['boop', 'boop-1', 0.24],
];

const root = join(dirname(fileURLToPath(import.meta.url)), '..'), [, , folder] = process.argv;
if (!folder) throw new Error('Say which folder holds the takes');

function read(file, filter) {
  const bytes = execFileSync('ffmpeg', ['-v', 'error', '-i', file, '-af', filter, '-ac', '1', '-ar', String(RATE), '-f', 'f32le', '-'], { maxBuffer: 1 << 28 });
  return new Float32Array(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength));
}
const peakOf = (data) => data.reduce((most, x) => Math.max(most, Math.abs(x)), 0);
// The loudest 50 ms, without the deep part that a phone's speaker does not play.
function loudness(data) {
  const size = Math.round(RATE * 0.05), step = size >> 2;
  let most = 0;
  for (let at = 0; at === 0 || at + size <= data.length; at += step) most = Math.max(most, data.subarray(at, at + size).reduce((sum, x) => sum + x * x, 0) / size);
  return Math.sqrt(most);
}

function cut([name, take, seconds]) {
  const file = join(folder, `${take}.mp3`);
  if (!existsSync(file)) throw new Error(`${name}: no take ${file}`);
  const full = read(file, 'highpass=f=70'), heard = read(file, 'highpass=f=200');
  const limit = peakOf(full) * FIRST_SOUND, start = Math.max(0, full.findIndex((x) => Math.abs(x) > limit) - Math.round(RATE * LEAD)), length = Math.min(full.length - start, Math.round(RATE * seconds));
  const data = full.slice(start, start + length), gain = Math.min(LOUD / loudness(heard.subarray(start, start + length)), PEAK / peakOf(data));
  const fade = Math.round(length * FADE), rise = Math.min(start, Math.round(RATE * LEAD));
  return { name, gain, data: data.map((x, i) => x * gain * Math.min(1, rise ? i / rise : 1, (length - i) / fade)) };
}

// Decoders add a different bit of silence in front, so the file opens with a click, and places are counted from there.
const parts = CUTS.map(cut), gap = Math.round(RATE * GAP), places = {};
let at = gap;
const total = parts.reduce((sum, { data }) => sum + data.length + gap, gap * 2), all = new Float32Array(total);
all[0] = 0.9; all[1] = -0.9; all[2] = 0.9; all[3] = -0.9;
for (const { name, data, gain } of parts) {
  all.set(data, at);
  places[name] = [Number((at / RATE).toFixed(4)), Number((data.length / RATE).toFixed(4))];
  console.log(name.padEnd(8), `${Math.round(data.length / RATE * 1000)} ms`.padStart(7), `gain ${gain.toFixed(2)}`, `loudness ${loudness(data).toFixed(3)}`, `peak ${peakOf(data).toFixed(2)}`);
  at += data.length + gap;
}
const padded = new Float32Array(total + gap);
padded.set(all, gap);
execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'f32le', '-ar', String(RATE), '-ac', '1', '-i', '-', '-map_metadata', '-1', '-c:a', 'libmp3lame', '-b:a', BITS, join(root, 'src/sounds.mp3')], { input: Buffer.from(padded.buffer) });
writeFileSync(join(root, 'src/sound-clips.js'), `// Made by tools/pack-sounds.js. Where each clip is in sounds.mp3, counted from the click it opens with: [start, length] in seconds.\nexport const CLIPS = {\n${Object.entries(places).map(([name, place]) => `  ${name}: [${place.join(', ')}],`).join('\n')}\n};\n`);
