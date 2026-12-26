// Finds the placement test positions. It plays games between computer opponents, keeps positions with one
// clearly best idea, and measures how often each skill step solves them. Writes src/placement-positions.js.
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { writeFileSync } from 'node:fs';
import { Position, moveToUci } from '../src/chess.js';
import { Engine } from '../src/engine.js';
import { chooseMove } from '../src/opponent.js';
import { moveLoss } from '../src/player.js';

const WORKERS = 4, SEARCH_MS = 80000, SAMPLES = 150, KEEP = 32, GOOD_ENOUGH = 5.5, CLEAR_GAP = 14;

if (isMainThread) {
  const found = (await Promise.all(Array.from({ length: WORKERS }, (_, id) => new Promise((resolve, reject) => {
    new Worker(new URL(import.meta.url), { workerData: id }).on('message', resolve).on('error', reject);
  })))).flat();
  // Useful positions get easier step by step as skill rises, and tell weak from strong.
  const useful = found.filter(({ odds }) => odds[10] - odds[0] >= 0.35 && odds[10] >= 0.8 && odds.every((p, i) => i === 0 || p >= odds[i - 1] - 0.12));
  // Spread them over the whole range: sort by the step where half solve it, then take evenly.
  const half = ({ odds }) => { const i = odds.findIndex((p) => p >= 0.5); return i <= 0 ? -odds[0] : i - (odds[i] - 0.5) / (odds[i] - odds[i - 1]); };
  const groups = Array.from({ length: 10 }, () => []);
  for (const item of useful) groups[Math.max(0, Math.min(9, Math.floor(half(item))))].push(item);
  for (const g of groups) g.sort((a, b) => (b.odds[10] - b.odds[0]) - (a.odds[10] - a.odds[0]));
  const picked = [];
  for (let round = 0; picked.length < KEEP && groups.some((g) => g[round]); round++) for (const g of groups) if (g[round] && picked.length < KEEP) picked.push(g[round]);
  picked.sort((a, b) => half(a) - half(b));
  console.log(`${found.length} candidates, ${useful.length} useful, kept ${picked.length}; half-solved steps: ${picked.map((x) => half(x).toFixed(1)).join(' ')}`);
  writeFileSync(new URL('../src/placement-positions.js', import.meta.url), `// Made by tools/make-placement.js. \`odds\`: share of tries solved (in 100) at skill 0.0, 0.1, ... 1.0.\nexport const POSITIONS = [\n${picked.map(({ fen, answers, odds }) => `  ${JSON.stringify({ fen, answers, odds: odds.map((p) => Math.round(p * 100)) })},`).join('\n')}\n];\n`);
} else {
  let seed = 104729 * (workerData + 1);
  const random = () => ((seed = (seed * 48271) % 2147483647) / 2147483647);
  const engine = new Engine(), out = [], start = Date.now(), seen = new Set();
  while (Date.now() - start < SEARCH_MS) {
    const pos = new Position();
    const skill = 0.2 + random() * 0.4;
    while (!pos.outcome() && pos.ply < 70) {
      pos.make(chooseMove(engine, pos, skill, random));
      if (pos.ply < 8 || random() > 0.4 || pos.outcome()) continue;
      const quick = engine.scoreMoves(pos, 3);
      if (quick.length < 8 || moveLoss(quick[0].score, quick[1].score) < CLEAR_GAP || quick[0].score < -100) continue;
      const position = new Position(pos.fen()), best = engine.search(position, { nodes: 150000 });
      if (best.score < -50 || best.score > 1500 && best.score < 29000) continue;
      const answers = [], legal = position.legalMoves();
      for (const m of legal) {
        position.make(m);
        const reply = position.legalMoves().length ? -engine.search(position, { nodes: 12000 }).score : position.inCheck() ? 30000 : 0;
        position.undo();
        if (m === best.pv[0] || moveLoss(best.score, reply) < GOOD_ENOUGH + 3) answers.push(m);
      }
      if (answers.length > 2) continue;
      // Each search depth is worked out once; the samples then only differ in what the opponent overlooks.
      const cache = new Map();
      const cached = { scoreMoves: (p, d) => { if (!cache.has(d)) cache.set(d, engine.scoreMoves(p, d)); return cache.get(d); } };
      const odds = Array.from({ length: 11 }, (_, i) => {
        let solved = 0;
        for (let n = 0; n < SAMPLES; n++) if (answers.includes(chooseMove(cached, position, i / 10, random, null))) solved++;
        return solved / SAMPLES;
      });
      if (seen.has(position.fen())) continue;
      seen.add(position.fen());
      out.push({ fen: position.fen(), answers: answers.map(moveToUci), odds });
      break; // one per game keeps the set varied
    }
  }
  parentPort.postMessage(out);
}
