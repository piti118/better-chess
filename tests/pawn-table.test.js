import test from 'node:test';
import assert from 'node:assert/strict';
import { Position, PAWN, KING } from '../src/chess.js';
import { pawnWinsIn } from '../src/pawn-table.js';

const wins = (fen, side = 0) => pawnWinsIn(new Position(fen), side) > 0;

test('a pawn ending is a win or a draw by one step', () => {
  assert.ok(wins('4k3/8/4K3/4P3/8/8/8/8 w - - 0 1') && wins('4k3/8/4K3/4P3/8/8/8/8 b - - 0 1'), 'the king on the sixth row wins, whoever moves');
  assert.ok(!wins('8/8/8/4k3/8/4K3/4P3/8 w - - 0 1') && wins('8/8/8/4k3/8/4K3/4P3/8 b - - 0 1'), 'face to face, whoever has to move gives way');
  assert.ok(!wins('k7/8/1K6/P7/8/8/8/8 w - - 0 1'), 'on the edge, the corner is a draw');
  assert.ok(wins('8/8/8/8/4p3/4k3/8/4K3 b - - 0 1', 1), 'the same for Black');
});

test('the number of won positions is the one other chess programs count', () => {
  const board = new Uint8Array(128), at = (s) => (s >> 3) * 16 + (s & 7);
  let count = 0;
  for (const turn of [0, 1]) for (let pawn = 8; pawn < 56; pawn++) {
    if ((pawn & 7) > 3) continue; // left and right are the same
    for (let mine = 0; mine < 64; mine++) for (let theirs = 0; theirs < 64; theirs++) {
      if (mine === pawn || theirs === pawn || mine === theirs) continue;
      const placed = [[pawn, PAWN], [mine, KING], [theirs, KING | 8]];
      for (const [s, piece] of placed) board[at(s)] = piece;
      if (pawnWinsIn({ board, kings: [at(mine), at(theirs)], turn }, 0)) count++;
      for (const [s] of placed) board[at(s)] = 0;
    }
  }
  assert.equal(count, 111282);
});
