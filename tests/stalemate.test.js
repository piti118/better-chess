import test from 'node:test';
import assert from 'node:assert/strict';
import { Position, moveToUci } from '../src/chess.js';
import { Engine, replay } from '../src/engine.js';
import { isStalemating, isStalemate, shortMate } from '../src/mate.js';
import { stalemateWarning, explainEnd } from '../src/coach.js';
import { judgeMove, judgeSwing } from '../src/judge.js';
import { ENDINGS, nextEnding, gradeEnding } from '../src/endings.js';
import { Store } from '../src/store.js';

// Reported by a player: two queens up, and queen to f4 made it a draw.
const REPORTED = '8/p1k4p/8/7K/4q3/4q3/8/8 b - - 0 60';

test('warns before a move that throws the win away, and only then', () => {
  const pos = new Position(REPORTED), risky = pos.legalMoves().filter((m) => stalemateWarning(pos, m));
  assert.equal(risky.length, 19);
  for (const m of pos.legalMoves()) {
    const after = pos.clone(); after.make(m);
    assert.equal(Boolean(stalemateWarning(pos, m)), isStalemate(after), moveToUci(m));
  }
  assert.match(stalemateWarning(pos, pos.findUci('e4f4')).text, /^After queen to f4 they can't move and aren't in check\. That is stalemate\./);
  assert.equal(pos.fen(), REPORTED, 'looking changes nothing');
  // Not ahead: a stalemate is no loss there, so nothing is said.
  const even = new Position('7k/5P2/6K1/8/8/8/8/8 w - - 0 1'), draw = even.legalMoves().find((m) => isStalemating(even, m));
  if (draw !== undefined && !/q$/.test(moveToUci(draw))) assert.equal(stalemateWarning(even, draw), null);
});

test('a short checkmate is found exactly', () => {
  const pos = new Position(REPORTED), line = shortMate(pos);
  assert.equal(line.length, 3);
  // Every answer to the first move really runs into checkmate.
  pos.make(line[0]);
  for (const reply of pos.legalMoves()) { pos.make(reply); assert.equal(shortMate(pos).length, 1); pos.undo(); }
  assert.equal(shortMate(new Position()), null);
});

test('the review calls it a blunder and shows the win, and the end names it too', () => {
  const pos = new Position(REPORTED), engine = new Engine(), m = pos.findUci('e4f4');
  const j = judgeMove(pos.clone(), m, engine.search(pos.clone(), { nodes: 150000 }), { score: 0, pv: [] });
  assert.equal(j.verdict, 'blunder');
  assert.equal(j.why.title, 'Stalemate threw the win away');
  assert.match(j.why.text, /You had checkmate in 2: queen to \w\d, check\. After king to \w\d, queen to \w\d is checkmate\./);
  assert.deepEqual(j.proofs.map(({ label }) => label), ['Show mistake', 'Show better move']);
  assert.equal(judgeSwing(pos, [m], 1, j), 'Stalemate threw the win away here');
  const end = replay(REPORTED, ['e4f4']);
  assert.match(explainEnd(end, 1).text, /You had checkmate in 2/);
  assert.equal(end.outcome().reason, 'stalemate', 'the board is as it was');
  assert.doesNotMatch(explainEnd(end, 0).text, /You had/, 'the other side was not winning');
});

test('every practice ending is a win for the player, and an own stalemate comes first', () => {
  const engine = new Engine();
  for (const { fen, name } of ENDINGS) {
    const pos = new Position(fen);
    assert.equal(pos.outcome(), null, name);
    assert.ok(engine.search(pos, { nodes: 150000 }).score > 400, name);
  }
  const store = new Store({ getItem: () => null, setItem: () => {} });
  assert.equal(nextEnding(store).name, ENDINGS[0].name);
  gradeEnding(store, nextEnding(store), true);
  assert.equal(nextEnding(store).name, ENDINGS[1].name);
  store.addCard(REPORTED, 'e4f4', 'missedmate'); // saved by an earlier version
  const own = nextEnding(store);
  assert.equal(own.fen, REPORTED); assert.equal(own.side, 1);
  gradeEnding(store, own, true);
  assert.equal(nextEnding(store).name, ENDINGS[1].name, 'solved for now, it comes back another day');
});
