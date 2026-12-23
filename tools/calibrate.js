// Plays the opponent against itself to measure what each skill step is worth in rating points,
// and how many winning chances it gives away per move. The results are pasted into src/player.js.
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { Position } from '../src/chess.js';
import { Engine, evaluate } from '../src/engine.js';
import { chooseMove } from '../src/opponent.js';
import { moveLoss } from '../src/player.js';

const STEPS = 11, GAMES = 60, WORKERS = 4;

function playGame(engine, skills, random, losses) {
  const pos = new Position();
  let last = losses ? engine.search(pos, { nodes: 8000 }).score : 0;
  while (!pos.outcome() && pos.ply < 140) {
    if (!losses && pos.ply > 30 && Math.abs(evaluate(pos)) > 700) break; // decided
    const mover = pos.turn;
    pos.make(chooseMove(engine, pos, skills[mover], random));
    if (!losses) continue;
    const next = engine.search(pos, { nodes: 8000 }).score;
    losses[mover].push(moveLoss(last, -next));
    last = next;
  }
  const end = pos.outcome();
  if (end) return end.winner === null ? 0.5 : end.winner === 0 ? 1 : 0;
  const score = evaluate(pos) * (pos.turn ? -1 : 1);
  return score > 300 ? 1 : score < -300 ? 0 : 0.5;
}

if (isMainThread) {
  const results = await Promise.all(Array.from({ length: WORKERS }, (_, id) => new Promise((resolve, reject) => {
    new Worker(new URL(import.meta.url), { workerData: id }).on('message', resolve).on('error', reject);
  })));
  let rating = 0;
  for (let i = 0; i < STEPS; i++) {
    const mine = results.flat().filter((r) => r.i === i);
    const loss = mine.reduce((a, r) => a + r.lossSum, 0) / mine.reduce((a, r) => a + r.lossCount, 0);
    console.log(`skill ${(i / 10).toFixed(1)}  rating ${Math.round(rating)}  loss/move ${loss.toFixed(2)}`);
    const points = mine.reduce((a, r) => a + r.points, 0), games = mine.reduce((a, r) => a + r.games, 0);
    if (games) { const p = Math.min(0.985, Math.max(0.015, points / games)); rating += 400 * Math.log10(p / (1 - p)); }
  }
} else {
  let seed = 7919 * (workerData + 1);
  const random = () => ((seed = (seed * 48271) % 2147483647) / 2147483647);
  const engine = new Engine(), out = [];
  for (let i = 0; i < STEPS; i++) {
    const losses = [[], []];
    for (let g = 0; g < 4; g++) playGame(engine, [i / 10, i / 10], random, losses);
    const all = losses.flat();
    const row = { i, points: 0, games: 0, lossSum: all.reduce((a, b) => a + b, 0), lossCount: all.length };
    if (i < STEPS - 1) for (let g = 0; g < GAMES / WORKERS; g++) {
      const strongIsWhite = g % 2 === 0, low = i / 10, high = (i + 1) / 10;
      const white = playGame(engine, strongIsWhite ? [high, low] : [low, high], random);
      row.points += strongIsWhite ? white : 1 - white; row.games++;
    }
    out.push(row);
  }
  parentPort.postMessage(out);
}
