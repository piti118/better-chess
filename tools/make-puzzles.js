// Picks the puzzles that ship from what tools/find-puzzles.js found, and writes src/puzzles.js.
// Usage: node tools/make-puzzles.js found.jsonl [more.jsonl ...]
// A puzzle only ships if the coach can say why its answer works. The set covers every kind and every difficulty evenly.
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { Position } from '../src/chess.js';
import { Engine } from '../src/engine.js';
import { judgePuzzle, judgeWithCare } from '../src/judge.js';
import { lookNodes, REVIEW_NODES } from '../src/brain.js';
import { YARDSTICK_RATINGS } from '../src/player.js';

const MOST = 90, BAND = 100, PER_BAND = 9; // of one kind: in all, and within one band of difficulty
const UNRATED_SHIFT = 200; // keeps difficulties above 0 when nobody has rated any of the puzzles

const all = process.argv.slice(2).flatMap((file) => readFileSync(file, 'utf8').trim().split('\n').map((line) => JSON.parse(line)));

// People have rated the Lichess puzzles. What the app measured itself is put on the same scale by the puzzles that have both:
// the middle rating of those around the same level, never falling.
function scaleFrom(rated) {
  if (rated.length < 50) return YARDSTICK_RATINGS.map((level) => level + UNRATED_SHIFT);
  let highest = 0;
  return YARDSTICK_RATINGS.map((level) => {
    const near = [...rated].sort((a, b) => Math.abs(a.level - level) - Math.abs(b.level - level)).slice(0, Math.max(25, rated.length >> 4)).map(({ rating }) => rating).sort((a, b) => a - b);
    return (highest = Math.max(highest, near[near.length >> 1]));
  });
}
const scale = scaleFrom(all.filter(({ rating }) => rating));
function onScale(level) {
  const i = Math.min(Math.max(1, YARDSTICK_RATINGS.findIndex((x) => x >= level)), YARDSTICK_RATINGS.length - 1), [a, b] = [YARDSTICK_RATINGS[i - 1], YARDSTICK_RATINGS[i]];
  return Math.round(Math.max(0, scale[i - 1] + (scale[i] - scale[i - 1]) * (level - a) / (b - a)));
}

const engine = new Engine();
function look(start) {
  const kept = new Map();
  return (moves, isLong) => {
    const key = `${isLong} ${moves}`;
    if (!kept.has(key)) {
      const pos = start.clone();
      for (const uci of moves) pos.make(pos.findUci(uci));
      kept.set(key, pos.outcome()?.winner === null ? { score: 0, pv: [] } : engine.search(pos, { nodes: lookNodes(pos, REVIEW_NODES, isLong) }));
    }
    return kept.get(key);
  };
}
// The app would say this about the right answer. Does it say enough?
async function isExplained(puzzle) {
  const start = new Position(puzzle.before);
  start.make(start.findUci(puzzle.moves[0]));
  const base = new Position(start.fen()), see = look(base), first = puzzle.answers ? puzzle.answers[0] : puzzle.moves[1];
  const judged = judgePuzzle(await judgeWithCare(base, [first], see), { ...puzzle, step: 0 });
  return puzzle.isTrap ? !judged.isRight && judged.proofs.length > 0 : judged.isRight && judged.isExplained;
}

const found = [...new Map(all.map((p) => [`${p.kind.replace(/\d/, '')} ${p.before.split(' ')[0]}`, p])).values()]
  .map((p) => ({ ...p, rating: p.rating ?? onScale(p.level), id: p.id ? `${p.id}${p.rating ? '' : p.kind[0]}` : createHash('sha256').update(p.kind + p.before).digest('hex').slice(0, 8) }));
const groups = new Map();
for (const p of found) { const kind = p.kind === 'bait' ? `bait ${p.isTrap}` : p.kind; groups.set(kind, [...(groups.get(kind) ?? []), p]); }
const picked = [], dropped = {};
for (const [kind, list] of groups) {
  const most = kind.startsWith('bait') ? MOST / 2 : MOST, bands = new Map();
  let count = 0;
  for (const p of list.sort((a, b) => a.id.localeCompare(b.id))) {
    const band = Math.floor(p.rating / BAND);
    if (count >= most || (bands.get(band) ?? 0) >= PER_BAND) continue;
    if (!await isExplained(p)) { dropped[kind] = (dropped[kind] ?? 0) + 1; continue; }
    bands.set(band, (bands.get(band) ?? 0) + 1); count++; picked.push(p);
  }
}
picked.sort((a, b) => a.rating - b.rating);
const row = (p) => JSON.stringify([p.id, p.kind, p.rating, p.before, p.moves.join(' '), ...(p.answers ? [p.answers.join(' ')] : p.isTrap ? [p.better] : [])]);
writeFileSync(new URL('../src/puzzles.js', import.meta.url), `// Made by tools/make-puzzles.js, the easiest first: [id, kind, difficulty, position before the rival's last move, moves from that one on, and
// the moves that count as right, or what to play instead of walking into the trap].
export const PUZZLES = [\n${picked.map((p) => `  ${row(p)},`).join('\n')}\n];
// A level from playing games, and the puzzles that someone of that level solves half of the time.
export const LEVEL_MAP = ${JSON.stringify([YARDSTICK_RATINGS, scale])};
`);
const counts = {};
for (const { kind } of picked) counts[kind] = (counts[kind] ?? 0) + 1;
console.log(`${found.length} found, ${picked.length} picked`, counts, 'not explained:', dropped, 'scale:', scale.join(' '));
