// Picks the daily puzzles from the Lichess puzzle database and writes src/puzzles.js. The database is public domain (CC0):
// https://database.lichess.org/#puzzles. Its puzzles come from real games, and its ratings from the people who tried them.
// Usage: node tools/make-puzzles.js lichess_db_puzzle.csv.zst [seconds]
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { availableParallelism } from 'node:os';
import { openSync, readSync, fstatSync, writeFileSync } from 'node:fs';
import { zstdDecompressSync } from 'node:zlib';
import { Engine } from '../src/engine.js';
import { puzzlesIn } from './puzzle-kit.js';

const HARDEST = 1900, BAND = 100, TRIES = 70, KEEP = 8; // of each kind in each band of difficulty: how many are tried, and how many ship
const THEMES = ['mateIn1', 'mateIn2', 'hangingPiece', 'fork', 'pin', 'skewer', 'discoveredAttack', 'trappedPiece', 'capturingDefender', 'deflection', 'attraction', 'defensiveMove'];
const LIKED = 85, PLAYED = 300, SURE = 95, LONGEST = 6; // what people thought of it, how many tried it, how certain the rating is, and half-moves
const RARE = ['open', 'trapped', 'nomate', 'save', 'pin', 'guard', 'trap', 'mate2', 'free', 'fork', 'gift', 'mate1'];
const nameOf = ({ kind, isTrap }) => (kind === 'bait' ? (isTrap ? 'trap' : 'gift') : kind);

// The file is a row of independent parts, each behind 12 bytes that say how long it is.
function* rowsOf(path) {
  const file = openSync(path, 'r'), { size } = fstatSync(file), head = Buffer.alloc(12);
  let rest = Buffer.alloc(0);
  for (let at = 0; at < size;) {
    readSync(file, head, 0, 12, at);
    const part = Buffer.alloc(head.readUInt32LE(8));
    readSync(file, part, 0, part.length, at + 12);
    at += 12 + part.length;
    const text = Buffer.concat([rest, zstdDecompressSync(part)]), end = text.lastIndexOf(10);
    rest = text.subarray(end + 1);
    yield* text.toString('latin1', 0, end).split('\n');
  }
}

// Ids are random, so the first ones in order of their id are a fair sample that comes out the same every time. Slips of the
// player's own (a capture that loses, or a piece left standing) are looked for in groups of their own.
function candidates(path) {
  const groups = new Map();
  for (const row of rowsOf(path)) {
    const [id, , moves, rating, deviation, popularity, plays, themes] = row.split(',');
    if (!/^\w{5}$/.test(id) || Number(rating) > HARDEST || Number(deviation) > SURE || Number(popularity) < LIKED || Number(plays) < PLAYED || moves.split(' ').length > LONGEST) continue;
    const list = themes.split(' '), theme = THEMES.find((x) => list.includes(x)) ?? 'other', key = `${theme} ${Math.floor(rating / BAND)}`, group = groups.get(key) ?? groups.set(key, []).get(key);
    group.push([id, row]);
  }
  const sorted = [...groups.values()].map((group) => group.sort(([a], [b]) => (a < b ? -1 : 1)).slice(0, TRIES).map(([, row]) => row));
  // One from each group at a time, so stopping early leaves no group out.
  return Array.from({ length: TRIES }, (_, i) => sorted.map((group) => group[i]).filter(Boolean)).flat();
}

if (!isMainThread) {
  const engine = new Engine(), { rows, seconds } = workerData, end = Date.now() + seconds * 1000;
  for (const row of rows) { if (Date.now() > end) break; for (const puzzle of await puzzlesIn(engine, row)) parentPort.postMessage(puzzle); }
} else {
  const rows = candidates(process.argv[2]), seconds = Number(process.argv[3]) || 600, count = availableParallelism(), found = [];
  await Promise.all(Array.from({ length: count }, (_, i) => new Promise((done, fail) => {
    new Worker(new URL(import.meta.url), { workerData: { seconds, rows: rows.filter((_row, k) => k % count === i) } }).on('message', (puzzle) => found.push(puzzle)).once('exit', done).once('error', fail);
  })));
  // One game gives one puzzle, or a player would know the answer to the second. The kinds that are hard to find choose first.
  const groups = new Map(), games = new Set(), byId = (a, b) => (a.id < b.id ? -1 : 1);
  const picked = found.sort((a, b) => RARE.indexOf(nameOf(a)) - RARE.indexOf(nameOf(b)) || byId(a, b)).filter((puzzle) => {
    const key = `${nameOf(puzzle)} ${Math.floor(puzzle.rating / BAND)}`, n = groups.get(key) ?? 0, game = puzzle.id.slice(0, 5);
    if (games.has(game) || n >= (puzzle.kind === 'bait' ? KEEP / 2 : KEEP)) return false;
    groups.set(key, n + 1); games.add(game);
    return true;
  }).sort((a, b) => a.rating - b.rating || byId(a, b));
  const row = ({ id, kind, rating, before, lead, moves, answers, isTrap, better }) => JSON.stringify([id, kind, rating, before, [lead ?? '-', ...moves].join(' '), ...(answers ? [answers.join(' ')] : isTrap ? [better] : [])]);
  writeFileSync(new URL('../src/puzzles.js', import.meta.url), `// Made by tools/make-puzzles.js from the Lichess puzzle database (https://database.lichess.org/#puzzles), which is public domain (CC0).
// The easiest first: [id, kind, difficulty, position, the rival's move and then the moves of the puzzle, and either all moves that
// are right, or what to play instead of walking into the trap]. A - stands where the rival has moved already.
export const PUZZLES = [\n${picked.map((p) => `  ${row(p)},`).join('\n')}\n];\n`);
  const counts = {};
  for (const puzzle of picked) counts[nameOf(puzzle)] = (counts[nameOf(puzzle)] ?? 0) + 1;
  console.log(`${rows.length} tried, ${found.length} found, ${picked.length} picked`, counts);
}
