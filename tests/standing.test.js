import test from 'node:test';
import assert from 'node:assert/strict';
import { Position } from '../src/chess.js';
import { standing } from '../src/standing.js';
import { judgeCount } from '../src/judge.js';

const tell = (fen, side = 0) => { const { title, text } = standing(new Position(fen), side); return `${title}. ${text}`; };
const play = (fen, moves) => { const pos = new Position(fen); for (const uci of moves.split(' ')) pos.make(pos.findUci(uci)); return pos; };

const SAYS = [
  // A bishop up without pawns: not over, but often not enough.
  ['2B4k/8/p5RK/8/8/8/8/r7 w - - 0 1', 0, /^Not a draw, but hard to win\. You have a bishop more, and they have a pawn more\. You have no pawn .* If the rooks are swapped, a bishop alone is almost never enough\. A rook can still checkmate, so the game goes on\.$/],
  ['2B4k/8/p5RK/8/8/8/8/r7 w - - 0 1', 1, /^Behind, but a draw is possible\. They have a bishop more, and you have a pawn more\. They have no pawn/],
  ['4k3/8/8/8/8/8/r7/4K2R w - - 0 1', 0, /^Even, and often a draw\. Both sides have the same pieces\./],
  // Who can still checkmate at all?
  ['4k1b1/8/8/8/8/8/8/3NK3 w - - 0 1', 0, /^Heading for a draw\./],
  ['4k3/8/8/8/8/8/3q4/6K1 w - - 0 1', 0, /^You can't win, but a draw is possible\. A king alone can't checkmate\. If you can't move/],
  ['4k3/p7/8/8/8/8/8/3BK3 w - - 0 1', 0, /^Hard to win, but a draw is possible\. A bishop is almost never enough to checkmate\. They still have a pawn/],
  ['4k3/8/8/8/8/8/8/3QK3 w - - 0 1', 0, /^They can't beat you any more\. .* You can: a queen is enough\. If they can't move/],
  ['4k3/8/8/8/8/8/8/2BBK3 w - - 0 1', 0, /You can: two bishops are enough\./],
  ['4k3/8/8/8/8/8/P7/4K3 w - - 0 1', 0, /You need a pawn to become a queen first\./],
  // With pawns or many pieces, only the count.
  ['4k3/pppp4/8/8/8/8/PPPP4/R3K3 w - - 0 1', 0, /^You are far ahead on pieces\. You have a rook more\.$/],
  ['4k3/pppp4/8/8/8/8/PPP5/4K3 w - - 0 1', 0, /^You are behind on pieces\. They have a pawn more\.$/],
  ['4k3/ppppp3/8/8/8/8/PP6/3BK3 w - - 0 1', 0, /^Even on pieces\. You have a bishop more, and they have three pawns more\. That is worth the same\.$/],
  // Rules that are running out, and games that are over.
  ['4k3/pppp4/8/8/8/8/PPPP4/R3K3 w - - 70 60', 0, /^A draw is getting close\. .* for 35 moves\. At 50/],
  ['7k/5Q2/6K1/8/8/8/8/8 b - - 0 1', 0, /^Stalemate, a draw\./],
  ['4k3/8/8/8/8/8/8/3BK3 w - - 0 1', 0, /^A draw\. .*not enough pieces/],
];
test('says how things stand, and what the rules of a draw mean for it', () => {
  for (const [fen, side, expected] of SAYS) { assert.match(tell(fen, side), expected, fen); assert.doesNotMatch(tell(fen, side), /undefined|null|NaN|  /); }
});

test('counts how often a position came up', () => {
  const pos = play(undefined, 'g1f3 g8f6 f3g1 f6g8');
  assert.match(standing(pos, 0).text, /second time\. The third time, the game is a draw/);
  assert.equal(standing(play(undefined, 'g1f3 g8f6'), 0).title, 'Even on pieces');
});

test('two bishops on the same color do not count as enough', () => {
  assert.match(tell('4k3/8/8/8/8/8/8/B1B1K3 w - - 0 1'), /^Heading for a draw\./);
});

test('what the coach adds: only where the pieces tell the wrong story', () => {
  const up = new Position('4k3/pppp4/8/8/8/8/PPPP4/R3K3 w - - 0 1'), even = new Position(), hard = new Position('2B4k/8/p5RK/8/8/8/8/r7 w - - 0 1');
  assert.equal(judgeCount(up, 0, { score: 600 }), null);
  assert.equal(judgeCount(even, 0, { score: 0 }), null);
  assert.match(judgeCount(up, 0, { score: -600 }).text, /they are better/);
  assert.match(judgeCount(even, 1, { score: -600 }).text, /you are better/); // the score is for the side to move
  assert.match(judgeCount(up, 0, { score: 0 }).text, /closer than the pieces show/);
  assert.equal(judgeCount(hard, 0, { score: 0 }), null);
  assert.match(judgeCount(up, 1, { score: 29995 }).text, /^They can checkmate you/);
});
