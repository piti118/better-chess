import test from 'node:test';
import assert from 'node:assert/strict';
import { Position } from '../src/chess.js';
import { standing } from '../src/standing.js';
import { judgeCount } from '../src/judge.js';

const tell = (fen, side = 0) => { const { title, text, extra } = standing(new Position(fen), side); return [title, extra?.words, text].filter(Boolean).join(' | '); };
const play = (fen, moves) => { const pos = new Position(fen); for (const uci of moves.split(' ')) pos.make(pos.findUci(uci)); return pos; };

const SAYS = [
  // A bishop up without pawns: not over, but often not enough.
  ['2B4k/8/p5RK/8/8/8/8/r7 w - - 0 1', 0, 'Not a draw, but hard to win | You have no pawn to make a queen.'],
  ['2B4k/8/p5RK/8/8/8/8/r7 w - - 0 1', 1, 'A draw is still possible | They have no pawn to make a queen.'],
  ['4k3/8/8/8/8/8/r7/4K2R w - - 0 1', 0, 'Even, and often a draw | No pawns left to make a queen.'],
  // Who can still checkmate at all?
  ['4k1b1/8/8/8/8/8/8/3NK3 w - - 0 1', 0, 'Heading for a draw | Too few pieces left to checkmate.'],
  ['4k3/8/8/8/8/8/3q4/6K1 w - - 0 1', 0, "A draw is still possible | A king alone can't checkmate."],
  ['4k3/p7/8/8/8/8/8/3BK3 w - - 0 1', 0, 'A draw is still possible | A bishop alone almost never checkmates.'],
  ['4k3/p7/8/8/8/8/8/2NNK3 w - - 0 1', 0, 'A draw is still possible | Two knights alone almost never checkmate.'],
  ['4k3/8/8/8/8/8/8/3QK3 w - - 0 1', 0, "They can't win any more | If they can't move and aren't in check, it's a draw."],
  ['4k3/8/8/8/8/8/8/2BBK3 w - - 0 1', 0, "They can't win any more | If they can't move and aren't in check, it's a draw."],
  // With pawns or many pieces, only the count, with the extra pieces as pictures.
  ['4k3/pppp4/8/8/8/8/PPPP4/R3K3 w - - 0 1', 0, '5 points ahead | You have a rook more.'],
  ['4k3/pppp4/8/8/8/8/PPP5/4K3 w - - 0 1', 0, '1 point behind | They have a pawn more.'],
  ['4k3/ppppp3/8/8/8/8/PP6/3BK3 w - - 0 1', 0, 'Even | You have a bishop more, and they have three pawns more.'],
  ['4k3/pppp4/8/8/8/8/PPPP4/4K3 w - - 0 1', 0, 'Even | You both have the same pieces.'],
  // Rules that are running out, and games that are over.
  ['4k3/pppp4/8/8/8/8/PPPP4/R3K3 w - - 70 60', 0, 'A draw is getting close | 15 moves left to take a piece or move a pawn.'],
  ['7k/5Q2/6K1/8/8/8/8/8 b - - 0 1', 0, 'Stalemate, a draw'],
  ['4k3/8/8/8/8/8/8/3BK3 w - - 0 1', 0, 'A draw | Why it ended: not enough pieces left to checkmate.'],
];
test('says how things stand, and what the rules of a draw mean for it', () => {
  for (const [fen, side, expected] of SAYS) assert.equal(tell(fen, side), expected, fen);
});

test('stays short, because it lies on top of the board', () => {
  for (const [fen, side] of SAYS) { const { title, text } = standing(new Position(fen), side); assert.ok(title.length <= 30 && text.length <= 55, `${title} ${text}`); }
});

test('counts how often a position came up', () => {
  assert.deepEqual(standing(play(undefined, 'g1f3 g8f6 f3g1 f6g8'), 0), { title: 'Same position again', text: "Once more, and it's a draw." });
  assert.equal(standing(play(undefined, 'g1f3 g8f6'), 0).title, 'Even');
});

test('two bishops on the same color do not count as enough', () => {
  assert.match(tell('4k3/8/8/8/8/8/8/B1B1K3 w - - 0 1'), /^Heading for a draw/);
});

test('what the coach adds: only where the pieces tell the wrong story', () => {
  const up = new Position('4k3/pppp4/8/8/8/8/PPPP4/R3K3 w - - 0 1'), even = new Position(), hard = new Position('2B4k/8/p5RK/8/8/8/8/r7 w - - 0 1');
  assert.equal(judgeCount(up, 0, { score: 600 }), null);
  assert.equal(judgeCount(even, 0, { score: 0 }), null);
  assert.match(judgeCount(up, 0, { score: -600 }).text, /they are better/);
  assert.match(judgeCount(even, 1, { score: -600 }).text, /you are better/); // the score is for the side to move
  assert.match(judgeCount(up, 0, { score: 0 }).text, /closer than it looks/);
  assert.equal(judgeCount(hard, 0, { score: 0 }), null);
  assert.match(judgeCount(up, 1, { score: 29995 }).title, /^They can checkmate you/);
});
