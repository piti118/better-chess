import test from 'node:test';
import assert from 'node:assert/strict';
import { Position, squareName } from '../src/chess.js';
import { lastCapture } from '../src/chess.js';
import { lossWords } from '../src/coach.js';
import { capturedSoFar, capturedWords, newestTaken } from '../src/captured.js';

const play = (fen, ...moves) => { const pos = new Position(fen); for (const uci of moves) pos.make(pos.findUci(uci)); return pos; };

test('lists what each side took, the biggest first, and the lead', () => {
  const pos = play(undefined, 'e2e4', 'd7d5', 'e4d5', 'd8d5', 'b1c3', 'd5g2', 'f1g2');
  assert.deepEqual(capturedSoFar([pos], 0), { yours: [5, 1], theirs: [1, 1], lead: 8 });
  assert.deepEqual(capturedSoFar([pos], 1), { yours: [1, 1], theirs: [5, 1], lead: -8 });
  assert.match(capturedWords([pos], 0), /You took a queen and a pawn\. They took two pawns\. A pawn counts 1, .* That puts you 8 ahead\./);
});

test('en passant counts, and a new queen counts as a queen', () => {
  assert.deepEqual(capturedSoFar([play('4k3/3p4/8/4P3/8/8/8/4K3 b - - 0 1', 'd7d5', 'e5d6')], 0), { yours: [1], theirs: [], lead: 1 });
  assert.deepEqual(capturedSoFar([play('4k3/P7/8/8/8/8/8/4K3 w - - 0 1', 'a7a8q')], 0), { yours: [], theirs: [], lead: 9 });
});

test('a line played out from the middle of a game keeps what was taken before it', () => {
  const game = play(undefined, 'e2e4', 'd7d5', 'e4d5'), line = game.clone();
  line.make(line.findUci('d8d5'));
  assert.deepEqual(capturedSoFar([game, line], 0), { yours: [1], theirs: [1], lead: 0 });
});

test('the last capture says what was taken, from where and by what', () => {
  const pos = new Position('4k3/8/8/8/3p4/2N5/4P3/4K3 b - - 0 1');
  pos.make(pos.findUci('d4c3'));
  assert.deepEqual([lastCapture(pos).piece & 7, squareName(lastCapture(pos).square)], [2, 'c3']);
  assert.equal(lossWords(pos), 'Their pawn took your knight on c3.');
  pos.make(pos.findUci('e1d1'));
  assert.equal(lastCapture(pos), null); assert.equal(lossWords(pos), null);
});

test('en passant is taken from the square beside', () => {
  for (const [fen, moves, square] of [['4k3/8/8/8/3p4/8/4P3/4K3 w - - 0 1', 'e2e4 d4e3', 'e4'], ['4k3/3p4/8/4P3/8/8/8/4K3 b - - 0 1', 'd7d5 e5d6', 'd5']]) {
    const pos = new Position(fen);
    for (const uci of moves.split(' ')) pos.make(pos.findUci(uci));
    assert.equal(squareName(lastCapture(pos).square), square);
    assert.match(lossWords(pos), /in passing/);
  }
});

test('a pawn that takes on the last row is still called a pawn', () => {
  const pos = new Position('4k3/8/8/8/8/8/2p5/3Q3K b - - 0 1');
  pos.make(pos.findUci('c2d1q'));
  assert.equal(lossWords(pos), 'Their pawn took your queen on d1.');
});

test("the player's own capture stays marked through a quiet answer, but only in a live game", () => {
  const quiet = play(undefined, 'e2e4', 'd7d5', 'e4d5', 'a7a6'), takenBack = play(undefined, 'e2e4', 'd7d5', 'e4d5', 'd8d5');
  assert.equal(newestTaken(quiet, 0, true), 9); assert.equal(newestTaken(quiet, 0, false), 0);
  assert.equal(newestTaken(takenBack, 0, true), 1, 'what was taken last comes first');
  quiet.make(quiet.findUci('h2h3')); assert.equal(newestTaken(quiet, 0, true), 0);
  assert.equal(newestTaken(play(undefined, 'e2e4', 'd7d5', 'a2a3', 'd5e4', 'h2h3'), 0, true), 0, 'a loss is marked until the player moves');
});
