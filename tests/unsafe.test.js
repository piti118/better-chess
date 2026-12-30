import test from 'node:test';
import assert from 'node:assert/strict';
import { moveToUci } from '../src/chess.js';
import { replay } from '../src/engine.js';
import { handleJob } from '../src/brain.js';
import { whyUnsafe } from '../src/unsafe.js';

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const look = (startFen, line = '') => {
  const moves = line ? line.split(' ') : [], pos = replay(startFen, moves), found = handleJob({ kind: 'unsafe', startFen, moves });
  return { pos, found, names: found.map(({ m }) => moveToUci(m)) };
};
const why = ({ pos, found }, uci) => whyUnsafe(pos, found.find(({ m }) => moveToUci(m) === uci));

test('squares where a piece is lost are found, with who takes it', () => {
  const game = look(START, 'e2e4 e7e5 g1f3 b8c6 f1c4 g8f6');
  assert.deepEqual(game.names.filter((x) => x.startsWith('c4')).sort(), ['c4a6', 'c4e6', 'c4f7']);
  assert.ok(!game.names.some((x) => ['c4b5', 'c4d5', 'f3g5', 'd2d3', 'e1g1', 'e1e2'].includes(x)), 'a fair trade and quiet squares stay unmarked');
  assert.match(why(game, 'c4a6').title, /They can take your bishop there/);
  assert.match(why(game, 'c4a6').text, /^Your bishop on a6 can be taken by their pawn on b7/);
  assert.match(why(game, 'f3e5').text, /^You would win a pawn, but then your knight on e5 can be taken by their knight on c6/);
});

test('winning more than the piece costs is not marked', () => {
  // The knight takes the queen and is then taken by the pawn.
  assert.ok(!look('4k3/2p5/3q4/8/4N3/8/8/4K3 w - - 0 1').names.includes('e4d6'));
  // The rook can be taken on d8, but that is checkmate the move after.
  assert.ok(!look('3r2k1/5ppp/8/8/8/8/3R1PPP/3R2K1 w - - 0 1').names.includes('d2d8'));
});

test('a known gambit pawn is not called lost', () => assert.ok(!look(START, 'd2d4 d7d5').names.includes('c2c4')));

test('a piece that is lost wherever it goes is marked everywhere it is lost', () => {
  const { names } = look('4k3/8/1p6/N7/1p1p4/1P1P4/2P5/4K3 w - - 0 1');
  assert.ok(!names.includes('a5b7'));
  assert.ok(look('4k3/8/1pp5/N7/8/8/8/4K3 w - - 0 1').names.every((x) => x.startsWith('a5')));
});

test('the king is never marked, and nothing is when no piece can be lost', () => {
  assert.deepEqual(look(START).names, []);
  assert.deepEqual(look('4k3/8/8/8/8/8/4r3/4K3 w - - 0 1').names, []);
});
