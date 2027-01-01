// Finds puzzles and writes one JSON line for each: { kind, before, moves, answers?, isTrap?, better?, odds, level, rating?, id? }.
// `before` is the position before the rival's last move, and `moves` starts with that move, so a puzzle opens the way it
// does in a game. tools/make-puzzles.js picks the ones that ship.
// Usage: node tools/find-puzzles.js <seconds> [lichess_db_puzzle.csv] > found.jsonl
// Without the file, the positions come from games between the app's own opponents.
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { availableParallelism } from 'node:os';
import { readFileSync } from 'node:fs';
import { Position, moveToUci } from '../src/chess.js';
import { Engine } from '../src/engine.js';
import { chooseMove } from '../src/opponent.js';
import { isLifelike, winningPuzzle, savingPuzzle, baitPuzzle, giftPuzzle, measure, levelOf, uciOf } from './puzzle-kit.js';

const APART = 6; // half-moves between two puzzles of one game

function seededRandom(seed) {
  let x = seed * 7919 + 1;
  return () => (x = (x * 48271) % 2147483647) / 2147483647;
}

// Everything that can be asked at `pos`, which `lead` has just led to.
function puzzlesAt(engine, before, lead, pos, random, line = null) {
  if (!isLifelike(pos)) return [];
  const isMine = line !== null, found = [winningPuzzle(engine, pos, line), isMine ? null : savingPuzzle(engine, pos), isMine ? null : baitPuzzle(engine, pos), isMine ? null : giftPuzzle(engine, pos)].filter(Boolean);
  return found.map((puzzle) => {
    const odds = measure(engine, pos, puzzle, random);
    return { kind: puzzle.kind, before, moves: [lead, ...uciOf(puzzle.line ?? [])], ...(puzzle.answers && { answers: uciOf(puzzle.answers) }), ...(puzzle.kind === 'bait' && { isTrap: puzzle.isTrap, better: moveToUci(puzzle.better) }), odds, level: levelOf(odds) };
  });
}

function fromGames({ seed, seconds }, tell) {
  const random = seededRandom(seed), engine = new Engine(), end = Date.now() + seconds * 1000;
  while (Date.now() < end) {
    const pos = new Position(), skills = [0.25 + random() * 0.45, 0.25 + random() * 0.45];
    for (let last = -APART; pos.ply < 90 && !pos.outcome() && Date.now() < end;) {
      const before = pos.fen(), m = chooseMove(engine, pos, skills[pos.ply & 1], random);
      pos.make(m);
      if (pos.ply < 7 || pos.ply - last < APART || pos.outcome()) continue;
      const found = puzzlesAt(engine, before, moveToUci(m), new Position(pos.fen()), random);
      found.forEach(tell);
      if (found.length) last = pos.ply;
    }
  }
}

// PuzzleId,FEN,Moves,Rating,RatingDeviation,Popularity,NbPlays,Themes,GameUrl,OpeningTags
function fromLichess({ rows, seed, seconds }, tell) {
  const random = seededRandom(seed), engine = new Engine(), end = Date.now() + seconds * 1000;
  for (const row of rows) {
    if (Date.now() > end) return;
    const [id, before, moves, rating] = row.split(','), [lead, ...rest] = moves.split(' '), pos = new Position(before), m = pos.findUci(lead);
    if (m === null) continue;
    pos.make(m);
    const start = new Position(pos.fen()), walk = start.clone(), line = [];
    for (const uci of rest) { const next = walk.findUci(uci); if (next === null) break; line.push(next); walk.make(next); }
    if (line.length !== rest.length) continue;
    const given = puzzlesAt(engine, before, lead, start, random, line).map((p) => ({ ...p, rating: Number(rating), id }));
    // The same real game also has the other questions in it. They have no rating of their own.
    const more = puzzlesAt(engine, before, lead, start, random).filter(({ kind }) => ['save', 'nomate', 'bait'].includes(kind)).map((p) => ({ ...p, id }));
    [...given, ...more].forEach(tell);
  }
}

if (!isMainThread) {
  (workerData.rows ? fromLichess : fromGames)(workerData, (puzzle) => parentPort.postMessage(puzzle));
} else {
  const seconds = Number(process.argv[2]) || 60, file = process.argv[3], count = availableParallelism();
  const rows = file && readFileSync(file, 'utf8').split('\n').filter((row) => /^\w+,[^,]+ [wb] /.test(row));
  await Promise.all(Array.from({ length: count }, (_, i) => new Promise((done, fail) => {
    new Worker(new URL(import.meta.url), { workerData: { seed: i + 1, seconds, rows: rows && rows.filter((_row, k) => k % count === i) } })
      .on('message', (puzzle) => console.log(JSON.stringify(puzzle))).once('exit', done).once('error', fail);
  })));
}
