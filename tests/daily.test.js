import test from 'node:test';
import assert from 'node:assert/strict';
import { Position, moveTo } from '../src/chess.js';
import { dangerCheck, puzzleFeedback, puzzleReason } from '../src/coach.js';
import { MATE_PUZZLES, FREE_PUZZLES } from '../src/puzzles.js';
import { DAILY_SIZE, planDaily, gradePuzzle, finishDaily, isDailyDone } from '../src/daily.js';
import { Store, readBackup } from '../src/store.js';

const DAY = 86400000, NOW = Date.UTC(2026, 0, 10, 12);
const names = (list) => list.map((x) => x.name);
const newStore = () => { const kept = new Map(); return new Store({ getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, v) }); };

test('the danger check names what can be taken on both sides, and by what', () => {
  const { mine, theirs } = dangerCheck(new Position('4k3/8/5n2/r7/6Q1/8/3B4/4K3 w - - 0 1'));
  assert.deepEqual([names(mine), names(theirs)], [['g4'], ['a5']]);
  assert.equal(mine[0].text, 'Your queen on g4 can be taken by their knight on f6, and nothing can take back.');
  assert.equal(theirs[0].text, 'Their rook on a5 can be taken by your bishop on d2, and nothing can take back.');
});

test('a protected piece is only in danger from something cheaper', () => {
  const even = dangerCheck(new Position('4k3/8/2n5/4p3/8/5N2/8/4K3 w - - 0 1'));
  assert.deepEqual(names(even.theirs), [], 'knight for a protected pawn is no gain');
  const cheap = dangerCheck(new Position('4k3/8/8/4p3/3N4/2P5/8/4K3 w - - 0 1'));
  assert.deepEqual(names(cheap.mine), ['d4']);
  assert.match(cheap.mine[0].text, /It is protected, but taking still pays off/);
});

test('pinned attackers do not count, and check comes first', () => {
  assert.deepEqual(names(dangerCheck(new Position('4k3/4n3/8/3Q4/8/8/8/4R1K1 w - - 0 1')).mine), [], 'the knight is pinned to its king');
  const checked = dangerCheck(new Position('4k3/8/8/8/7q/8/3N4/4K3 w - - 0 1'));
  assert.equal(checked.inCheck, true);
  assert.deepEqual(checked.mine, []);
  assert.doesNotThrow(() => dangerCheck(new Position()));
});

test('every mate puzzle has exactly one mate, and it is the answer', () => {
  for (const [fen, answer] of MATE_PUZZLES) {
    const pos = new Position(fen), mates = pos.legalMoves().filter((m) => { pos.make(m); const mate = pos.outcome()?.reason === 'checkmate'; pos.undo(); return mate; });
    assert.deepEqual(mates, [pos.findUci(answer)], fen);
    assert.match(puzzleReason(pos, mates[0], 'mate'), /checkmate/);
  }
});

test('every free-piece puzzle has one free piece, and wrong moves get a true reason', () => {
  for (const [fen, answer] of FREE_PUZZLES) {
    const pos = new Position(fen), { theirs } = dangerCheck(pos), right = pos.findUci(answer);
    assert.equal(theirs.length, 1, fen);
    assert.equal(theirs[0].name, answer.slice(2, 4));
    assert.match(puzzleReason(pos, right, 'free'), /nothing can take back|can't take the/);
    for (const m of pos.legalMoves()) {
      if (m === right || !puzzleFeedback(pos, m, 'free').includes('take your')) continue;
      pos.make(m);
      assert.ok(pos.legalMoves().some((reply) => moveTo(reply) === moveTo(m)), `they really can take back: ${fen}`);
      pos.undo();
    }
  }
});

test('the daily set is five long, moves on, and brings missed puzzles back the next day', () => {
  const store = newStore(), first = planDaily(store, NOW);
  assert.equal(first.puzzles.length, DAILY_SIZE);
  first.puzzles.forEach((p, i) => gradePuzzle(store, p, i > 0, NOW));
  finishDaily(store, NOW); finishDaily(store, NOW);
  assert.ok(isDailyDone(store, NOW)); assert.equal(store.data.daily.days, 1);
  assert.equal(store.dueCards(NOW).length, 0, 'a missed puzzle is not one of your own mistakes');
  assert.ok(!planDaily(store, NOW).puzzles.some((p) => p.card), 'not again on the same day');
  const second = planDaily(store, NOW + DAY);
  assert.ok(!isDailyDone(store, NOW + DAY));
  assert.equal(second.puzzles[0].fen, first.puzzles[0].fen);
  assert.equal(new Set([...first.puzzles, ...second.puzzles].map((p) => p.fen)).size, 9, 'the rest is new');
  assert.deepEqual(readBackup(store.backup()).players[0].data, store.data, 'survives saving');
});

test('own mistakes join the daily set, and it never runs out', () => {
  const store = newStore();
  for (const [fen, move] of FREE_PUZZLES.slice(0, 4)) store.addCard(fen, move, 'hanging', 'own', NOW);
  const { puzzles, own } = planDaily(store, NOW);
  assert.deepEqual([puzzles.length, own.length], [3, 2]);
  Object.assign(store.data.daily, { free: FREE_PUZZLES.length * 3 + 1, mate: MATE_PUZZLES.length - 1 });
  assert.ok(planDaily(store, NOW).puzzles.every((p) => p.fen && p.answer));
});

test('a checkmate saved as a mistake by an early release is cleared, other mistakes stay', () => {
  const store = newStore();
  store.addCard('2k5/5Q2/6Q1/8/1p5R/8/P7/3K2N1 w - - 0 1', 'g6g8', 'missedmate', 'own', NOW);
  store.addCard('2k5/5Q2/6Q1/8/1p5R/8/P7/3K2N1 w - - 0 1'.replace('w - - 0', 'w - - 1'), 'a2a3', 'missedmate', 'own', NOW);
  assert.deepEqual(readBackup(store.backup()).players[0].data.cards.map((c) => c.move), ['a2a3']);
});
