import test from 'node:test';
import assert from 'node:assert/strict';
import { Position, moveToUci } from '../src/chess.js';
import { Engine } from '../src/engine.js';
import { chooseMove, habits, lateness, GENTLE } from '../src/opponent.js';

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', TWO_ROOKS = '8/8/8/4k3/8/8/8/R3K2R w - - 0 1';
const GAMES = 8, MAX_PLIES = 160;

function finished(fen, skill, late) {
  let seed = 9, won = 0;
  const random = () => ((seed = (seed * 48271) % 2147483647) / 2147483647), engine = new Engine();
  for (let i = 0; i < GAMES; i++) {
    const pos = new Position(fen);
    while (!pos.outcome() && pos.ply < MAX_PLIES) pos.make(pos.turn ? engine.search(pos, { nodes: 1000 }).pv[0] : chooseMove(engine, pos, skill, random, late));
    if (pos.outcome()?.winner === 0) won++;
  }
  return won;
}

test('a middling opponent can finish a won ending, which it could not with the habits it has early in the game', () => {
  const now = finished(TWO_ROOKS, 0.4), before = finished(TWO_ROOKS, 0.4, null);
  assert.ok(now >= GAMES / 2 && now > before + 2, `won ${now} of ${GAMES}, and ${before} with its early habits`);
});

test('every level finishes off a lone king, quickly and without going around in circles', () => {
  // Reported by a player: with king, queen and bishop it walked past two checkmates and kept cycling.
  const engine = new Engine(), reported = '8/1q2b3/8/8/K7/2k5/8/8 b - - 0 60';
  for (const skill of [GENTLE, 0, 0.3, 1]) {
    assert.ok(['b7a6', 'b7b4'].includes(moveToUci(chooseMove(engine, new Position(reported), skill))), `skill ${skill}`);
    for (const fen of ['8/8/8/4k3/8/8/8/3QK3 w - - 0 1', '8/8/8/4k3/8/8/8/R3K3 w - - 0 1']) {
      const pos = new Position(fen);
      while (!pos.outcome()) pos.make(pos.turn ? engine.search(pos, { nodes: 3000 }).pv[0] : chooseMove(engine, pos, skill));
      assert.equal(pos.outcome().reason, 'checkmate');
      assert.ok(pos.ply < 60, `${pos.ply / 2} moves`);
    }
  }
});

test('the opening is played as before, and total beginners get no stronger opponent', () => {
  assert.equal(lateness(new Position(START)), 0);
  assert.equal(lateness(new Position(TWO_ROOKS)), 1);
  assert.deepEqual(habits(0, 1), habits(0, 0));
  for (const skill of [0.2, 0.5, 1]) {
    const early = habits(skill, 0), late = habits(skill, 1);
    assert.ok(late.depth > early.depth && late.slip < early.slip);
  }
});
