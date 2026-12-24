import test from 'node:test';
import assert from 'node:assert/strict';
import { Position } from '../src/chess.js';
import { capturedSoFar, capturedWords } from '../src/captured.js';

const play = (fen, ...moves) => { const pos = new Position(fen); for (const uci of moves) pos.make(pos.findUci(uci)); return pos; };

test('lists what each side took, the biggest first, and the lead', () => {
  const pos = play(undefined, 'e2e4', 'd7d5', 'e4d5', 'd8d5', 'b1c3', 'd5g2', 'f1g2');
  assert.deepEqual(capturedSoFar([pos], 0), { yours: [5, 1], theirs: [1, 1], lead: 8 });
  assert.deepEqual(capturedSoFar([pos], 1), { yours: [1, 1], theirs: [5, 1], lead: -8 });
  assert.match(capturedWords([pos], 0), /You took a queen and a pawn\. They took two pawns\. \+8 is the size of the lead/);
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
