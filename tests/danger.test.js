import test from 'node:test';
import assert from 'node:assert/strict';
import { Position } from '../src/chess.js';
import { handleJob } from '../src/brain.js';
import { realDangers } from '../src/danger.js';

const analyze = async (pos) => handleJob({ kind: 'analyze', startFen: pos.fen(), moves: [] });
const dangers = (fen) => realDangers(new Position(fen), analyze);

test('a piece that can be taken for free is pointed out, with what attacks it', async () => {
  const [danger, ...rest] = await dangers('4k3/8/8/2b5/8/4N3/8/K7 w - - 0 1');
  assert.equal(danger.title, 'Watch your knight');
  assert.match(danger.text, /knight on e3 can be taken by their bishop on c5/);
  assert.equal(rest.length, 0);
});

test('a loose pawn, a guarded piece and a fair trade pass without a word', async () => {
  assert.deepEqual(await dangers('4k3/8/8/2b5/8/4P3/8/K7 w - - 0 1'), []);
  assert.deepEqual(await dangers('4k3/8/8/2b5/8/4N3/5P2/K7 w - - 0 1'), []);
});

test('a piece that is bait is no danger', async () => {
  // The rook can take the knight, and is then checkmated on the back rank.
  assert.deepEqual(await dangers('3r2k1/5ppp/8/8/3N4/8/5PPP/4R1K1 w - - 0 1'), []);
});

test('a checkmate they have ready comes before any piece', async () => {
  const [danger, ...rest] = await dangers('r1bqkbnr/pppp1ppp/8/4p3/2B1P3/5Q2/PPPP1PPP/RNB1K1NR b KQkq - 0 1');
  assert.equal(danger.title, 'Watch your king');
  assert.match(danger.text, /checkmate/);
  assert.equal(rest.length, 0);
});

test('in check the king comes first, so nothing else is pointed out', async () => {
  assert.deepEqual(await dangers('4k3/8/8/8/1b6/8/3N4/4K2r w - - 0 1'), []);
});
