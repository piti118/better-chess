import test from 'node:test';
import assert from 'node:assert/strict';
import { Position, moveToUci } from '../src/chess.js';
import { Engine } from '../src/engine.js';
import { shortMate } from '../src/mate.js';
import { ENDINGS, newPosition, isWon, countWon, gradeEnding, demoOf } from '../src/endings.js';
import { methodMove, methodSlip, stepOf, hasMethod, roomOf } from '../src/ending-method.js';
import { pawnWinsIn } from '../src/pawn-table.js';
import { Store, cleanData, emptyData } from '../src/store.js';

let state = 7;
const random = () => (state = (state * 48271) % 2147483647) / 2147483647;
const engine = new Engine(), ending = (id) => ENDINGS.find((one) => one.id === id);
const DEFENDS = 15000; // engine positions for each answer of the rival
const GAMES = { bishops: 2, 'bishop-knight': 2 }, MOST_GAMES = 6;

for (const one of ENDINGS) {
  test(`${one.name}: the method wins every new position against the best defense`, () => {
    for (let i = 0; i < (GAMES[one.id] ?? MOST_GAMES); i++) {
      const fen = newPosition(one, random), pos = new Position(fen);
      assert.equal(pos.turn, 0); assert.equal(pos.outcome(), null, fen); assert.ok(hasMethod(pos, 0), fen);
      assert.equal(shortMate(pos), null, `${fen} is over too soon`);
      if (one.id === 'pawn') assert.ok(pawnWinsIn(pos, 0), fen);
      while (!pos.outcome()) {
        const m = pos.turn ? engine.search(pos, { nodes: DEFENDS, avoidsRepeats: true }).pv[0] : methodMove(engine, pos);
        if (!pos.turn) { assert.ok(stepOf(pos, m).length < 75); assert.equal(methodSlip(engine, pos, m), null, `${pos.fen()} ${moveToUci(m)}`); }
        pos.make(m);
      }
      assert.deepEqual(pos.outcome(), { winner: 0, reason: 'checkmate' }, fen);
    }
  });

  test(`${one.name}: what is shown works`, () => {
    const { start, steps } = demoOf(one), pos = start.clone();
    for (const { say, moves } of steps) {
      assert.ok(say.length <= 80, say);
      for (const m of moves) {
        pos.make(m);
        if (!pos.turn || pos.outcome()) continue;
        if (pos.kings && one.id === 'pawn' && pos.board.some((p) => (p & 7) === 1)) assert.ok(pawnWinsIn(pos, 0));
        else assert.ok(engine.search(pos, { nodes: 50000 }).score < -400, pos.fen());
      }
    }
    if (one.id === 'pawn') assert.ok(pos.board.includes(5)); else assert.equal(pos.outcome()?.reason, 'checkmate');
  });
}

test('the same for Black, and only against a lone king', () => {
  const pos = new Position('8/8/8/4K3/8/r7/8/1r4k1 b - - 0 1');
  assert.ok(hasMethod(pos, 1)); assert.ok(!hasMethod(pos, 0));
  while (!pos.outcome()) pos.make(pos.turn ? methodMove(engine, pos) : engine.search(pos, { nodes: DEFENDS }).pv[0]);
  assert.equal(pos.outcome().winner, 1);
  assert.ok(!hasMethod(new Position('8/p1k4p/8/7K/4q3/4q3/8/8 b - - 0 1'), 1), 'its own pawns change what is best');
});

test('says when their king gets out, and not when a move is only slower', () => {
  const pos = new Position('8/8/3k4/7R/3K4/8/8/8 w - - 0 1'), room = roomOf(pos, 0).length, slip = methodSlip(engine, pos, pos.findUci('h5h1'));
  assert.equal(slip.kind, 'open'); assert.equal(slip.from, room); assert.ok(slip.to > room);
  assert.equal(methodSlip(engine, pos, pos.findUci('h5g5')), null);
});

test('one careless step with the pawn is a draw, and the way to win is shown', () => {
  const pos = new Position('4k3/8/8/4K3/4P3/8/8/8 w - - 0 1');
  const slips = pos.legalMoves().map((m) => [moveToUci(m), methodSlip(engine, pos, m)]).filter(([, slip]) => slip);
  assert.ok(slips.length);
  for (const [uci, { kind, line }] of slips) {
    assert.equal(kind, 'draw', uci);
    const walk = pos.clone();
    for (const m of line) { assert.ok(walk.legalMoves().includes(m)); walk.make(m); }
    assert.ok(walk.board.includes(5), 'it ends with a queen');
  }
});

test('what was won before still counts', () => {
  const store = new Store({ getItem: () => null, setItem: () => {} }), won = () => ENDINGS.filter((one) => isWon(store, one)).map(({ id }) => id);
  store.data.endings = 1; assert.deepEqual(won(), ['queens']);
  store.data.endings = 6; assert.deepEqual(won(), ['queens', 'rooks', 'queen']);
  gradeEnding(store, ending('rook'), true); gradeEnding(store, ending('rook'), true);
  assert.equal(countWon(store), 4); assert.deepEqual(store.data.endingsWon, ['rook']);
  assert.deepEqual(cleanData({ ...emptyData(), endingsWon: ['rook', 7, 'rook', 'x'.repeat(99)] }).endingsWon, ['rook']);
  assert.deepEqual(cleanData({ version: 1, endings: 3 }).endingsWon, []);
});
