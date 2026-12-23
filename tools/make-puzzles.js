// Makes the daily puzzles from our own engine's self-play, so they are ours to ship. Two kinds:
// "mate": exactly one move gives checkmate. "free": exactly one enemy piece can be taken with nothing to fear.
// Usage: node tools/make-puzzles.js [seconds] > src/puzzles.js
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { availableParallelism } from 'node:os';
import { Position, START_FEN, moveToUci } from '../src/chess.js';
import { Engine, MATE } from '../src/engine.js';
import { chooseMove } from '../src/opponent.js';
import { dangerCheck } from '../src/coach.js';

const EACH = 200, CLEAR_LEAD = 150, NODES = 30000, CHECK_NODES = 60000;

function seededRandom(seed) {
  let x = seed * 7919 + 1;
  return () => (x = (x * 1103515245 + 12345) % 2147483648) / 2147483648;
}

function givesMate(pos, m) {
  pos.make(m);
  const isMate = pos.inCheck() && !pos.legalMoves().length;
  pos.undo();
  return isMate;
}

function puzzleFrom(engine, pos) {
  const moves = pos.legalMoves(), mates = moves.filter((m) => givesMate(pos, m));
  if (mates.length) return mates.length === 1 && moves.length >= 8 ? { kind: 'mate', fen: pos.fen(), answer: moveToUci(mates[0]) } : null;
  const { theirs, inCheck } = dangerCheck(pos);
  if (inCheck || theirs.length !== 1 || theirs[0].guarded || theirs[0].gain < 3) return null;
  const { score, pv } = engine.search(pos, { nodes: NODES });
  const captures = moves.filter((m) => moveToUci(m).slice(2, 4) === theirs[0].name);
  // One way to take it, it really is the best move by far, and it is not part of something deeper.
  if (captures.length !== 1 || pv[0] !== captures[0] || score > MATE / 2) return null;
  const scoreOf = (m, nodes) => { pos.make(m); const s = -engine.search(pos, { nodes }).score; pos.undo(); return s; };
  const others = moves.filter((m) => m !== captures[0]).map((m) => ({ m, quick: scoreOf(m, 5000) })).sort((a, b) => b.quick - a.quick).slice(0, 5);
  const right = scoreOf(captures[0], CHECK_NODES);
  if (others.some(({ m }) => scoreOf(m, CHECK_NODES) > right - CLEAR_LEAD)) return null;
  return { kind: 'free', fen: pos.fen(), answer: moveToUci(captures[0]) };
}

function selfPlay(seed, seconds) {
  const random = seededRandom(seed), engine = new Engine(), found = [], end = Date.now() + seconds * 1000;
  while (Date.now() < end) {
    const pos = new Position(START_FEN);
    let last = -10;
    for (let ply = 0; ply < 120 && !pos.outcome() && Date.now() < end; ply++) {
      if (ply > 7 && ply - last > 7) {
        const puzzle = puzzleFrom(engine, pos);
        if (puzzle) { found.push(puzzle); last = ply; }
      }
      pos.make(chooseMove(engine, pos, 0.1 + random() * 0.5, random));
    }
  }
  return found;
}

const pieceCount = ({ fen }) => fen.split(' ')[0].replace(/[^a-z]/gi, '').length;

if (!isMainThread) parentPort.postMessage(selfPlay(workerData.seed, workerData.seconds));
else {
  const seconds = Number(process.argv[2]) || 50;
  const runs = await Promise.all(Array.from({ length: availableParallelism() }, (_, i) => new Promise((done, fail) => {
    new Worker(new URL(import.meta.url), { workerData: { seed: i + 1, seconds } }).once('message', done).once('error', fail);
  })));
  const all = [...new Map(runs.flat().map((p) => [p.fen.split(' ')[0], p])).values()];
  // Fewer pieces are easier to read, so those come first.
  const pick = (kind) => all.filter((p) => p.kind === kind).slice(0, EACH).sort((a, b) => pieceCount(a) - pieceCount(b));
  const show = (list) => `[\n${list.map((p) => `  ['${p.fen}', '${p.answer}'],`).join('\n')}\n]`;
  const mates = pick('mate'), free = pick('free');
  console.error(`${mates.length} checkmates, ${free.length} free pieces`);
  console.log(`// Made by tools/make-puzzles.js: [position, the one right move], easier ones first.\nexport const MATE_PUZZLES = ${show(mates)};\nexport const FREE_PUZZLES = ${show(free)};`);
}
