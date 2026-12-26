import test from 'node:test';
import assert from 'node:assert/strict';
import { Placement, PLACEMENT_LENGTH } from '../src/placement.js';
import { POSITIONS } from '../src/placement-positions.js';
import { YARDSTICK_RATINGS } from '../src/player.js';
import { Position } from '../src/chess.js';
import { Engine } from '../src/engine.js';
import { chooseMove } from '../src/opponent.js';

test('every position is legal and its answers are possible moves', () => {
  for (const { fen, answers, odds } of POSITIONS) {
    const pos = new Position(fen);
    assert.ok(answers.length && answers.every((uci) => pos.findUci(uci) !== null), fen);
    assert.equal(odds.length, YARDSTICK_RATINGS.length);
  }
});

test('a deeper search than the one that made the test agrees with the answers', () => {
  const engine = new Engine();
  const wrong = POSITIONS.filter(({ fen, answers }) => { const pos = new Position(fen); return !answers.map((u) => pos.findUci(u)).includes(engine.search(pos, { nodes: 400000 }).pv[0]); });
  assert.deepEqual(wrong.map((p) => p.fen), []);
});

test('real opponents of known strength are placed in the right order and near their level', () => {
  let seed = 3;
  const random = () => ((seed = (seed * 48271) % 2147483647) / 2147483647);
  const engine = new Engine(), cache = new Map();
  const cached = (fen) => ({ scoreMoves: (p, d) => { const key = fen + d; if (!cache.has(key)) cache.set(key, engine.scoreMoves(p, d)); return cache.get(key); } });
  const averages = [0, 2, 5, 8].map((step) => {
    let total = 0;
    for (let run = 0; run < 40; run++) {
      const placement = new Placement();
      while (!placement.done) {
        const { fen } = placement.current, pos = new Position(fen), m = chooseMove(cached(fen), pos, step / 10, random, null); // the odds were measured without the help in endings
        placement.answer(POSITIONS.find((p) => p.fen === fen).answers.find((u) => pos.findUci(u) === m) ?? null);
      }
      assert.equal(placement.answered.length, PLACEMENT_LENGTH);
      total += placement.result().rating;
    }
    return Math.round(total / 40);
  });
  console.log(`placed at ${averages}, true ${[0, 2, 5, 8].map((s) => YARDSTICK_RATINGS[s])}`);
  assert.ok(averages.every((a, i) => i === 0 || a > averages[i - 1] + 60), String(averages));
  [0, 2, 5].forEach((step, i) => assert.ok(Math.abs(averages[i] - YARDSTICK_RATINGS[step]) < 230, `${averages}`));
});
