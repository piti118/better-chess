// Measures which skill is worth which rating. The results are smoothed and pasted into src/player.js.
// The scale is held in place by a yardstick: the opponent without its help in endings, whose ratings came first. So a
// change to the opponent moves its skill steps, not the players. Both face the same stand-in for a person, because
// the opponent playing itself makes endings count for more than they do against people. For each step it finds the skill
// at which today's opponent scores the same as the yardstick; that skill gets the yardstick's rating.
// Usage: node tools/calibrate.js [games per step] [steps, such as 1,2,3]
import { Worker, isMainThread, parentPort } from 'node:worker_threads';
import { Position } from '../src/chess.js';
import { Engine } from '../src/engine.js';
import { chooseMove } from '../src/opponent.js';
import { YARDSTICK_RATINGS } from '../src/player.js';

const WORKERS = 4, MAX_PLIES = 220, OFFSETS = [0, -0.05, -0.1, -0.15];
// How often the stand-in plays a careless move against each step, chosen so that the games are fairly even.
const CARELESS = [0.45, 0.42, 0.38, 0.33, 0.27, 0.2, 0.15, 0.08, 0.05, 0.02, 0];

// Looks two or three half-moves ahead all game long, except when it moves without looking.
function personMove(engine, pos, careless, random) {
  const moves = pos.legalMoves();
  if (random() < careless) return moves[Math.floor(random() * moves.length)];
  const scored = engine.scoreMoves(pos, random() < 0.5 ? 2 : 3), weights = scored.map(({ score }) => Math.exp((score - scored[0].score) / 40));
  let ticket = random() * weights.reduce((a, b) => a + b, 0);
  return (scored[weights.findIndex((w) => (ticket -= w) <= 0)] ?? scored[0]).move;
}

// Points for the opponent. Every game is played out, so throwing away a won ending counts.
function playGame(engine, { step, side, offset }, random) {
  const pos = new Position();
  while (!pos.outcome() && pos.ply < MAX_PLIES) {
    pos.make(pos.turn === side ? (offset === null ? chooseMove(engine, pos, step / 10, random, null) : chooseMove(engine, pos, step / 10 + offset, random)) : personMove(engine, pos, CARELESS[step], random));
  }
  const winner = pos.outcome()?.winner ?? null;
  return winner === null ? 0.5 : winner === side ? 1 : 0;
}

if (isMainThread) {
  const games = Number(process.argv[2] ?? 160), steps = process.argv[3]?.split(',').map(Number) ?? YARDSTICK_RATINGS.map((_, i) => i).slice(1);
  const points = new Map(steps.map((step) => [step, new Map([null, ...OFFSETS].map((offset) => [offset, 0]))]));
  const jobs = steps.flatMap((step) => [null, ...OFFSETS].flatMap((offset) => Array.from({ length: games }, (_, i) => ({ step, side: i & 1, offset }))));
  await Promise.all(Array.from({ length: WORKERS }, (_, id) => new Promise((resolve, reject) => {
    const worker = new Worker(new URL(import.meta.url));
    const next = () => { const job = jobs.shift(); if (job) worker.postMessage({ ...job, id }); else { worker.terminate(); resolve(); } };
    worker.on('error', reject).on('message', ({ step, offset, won }) => { points.get(step).set(offset, points.get(step).get(offset) + won); next(); });
    next();
  })));
  const percent = (won) => Math.round(100 * won / games), mean = (list) => list.reduce((a, b) => a + b, 0) / list.length;
  for (const [step, won] of points) {
    // A straight line through the scores says where the yardstick's score is met.
    const scores = OFFSETS.map((offset) => won.get(offset)), middle = mean(OFFSETS), level = mean(scores);
    const slope = mean(scores.map((score, i) => (score - level) * (OFFSETS[i] - middle))) / mean(OFFSETS.map((offset) => (offset - middle) ** 2));
    const skill = step / 10 + middle + (won.get(null) - level) / slope;
    console.log(`rating ${YARDSTICK_RATINGS[step]} is skill ${skill.toFixed(3)}  (yardstick ${percent(won.get(null))}%, opponent at ${OFFSETS.map((offset, i) => `${(step / 10 + offset).toFixed(2)}: ${percent(scores[i])}%`).join(', ')})`);
  }
} else {
  let seed = 0;
  const random = () => ((seed = (seed * 48271) % 2147483647) / 2147483647), engine = new Engine();
  parentPort.on('message', (job) => { seed ||= 7919 * (job.id + 1); parentPort.postMessage({ ...job, won: playGame(engine, job, random) }); });
}
