import test from 'node:test';
import assert from 'node:assert/strict';
import { Position, perft, parsePgn, moveToUci, castledRook, START_FEN } from '../src/chess.js';

// Published perft counts: any rules bug (castling, en passant, promotion, pins) changes these totals.
const PERFT = [
  ['start', START_FEN, 4, 197281],
  ['kiwipete', 'r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1', 4, 4085603],
  ['endgame', '8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1', 5, 674624],
  ['promotions', 'r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1 w kq - 0 1', 4, 422333],
  ['talkchess', 'rnbq1k1r/pp1Pbppp/2p5/8/2B5/8/PPP1NnPP/RNBQK2R w KQ - 1 8', 4, 2103487],
];
for (const [name, fen, depth, nodes] of PERFT) {
  test(`perft ${name}`, () => {
    const pos = new Position(fen);
    assert.equal(perft(pos, depth), nodes);
    assert.equal(pos.fen(), new Position(fen).fen());
  });
}

test('incremental hash matches a fresh one', () => {
  const pos = new Position('r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1');
  let pick = 7;
  for (let i = 0; i < 80; i++) {
    const moves = pos.legalMoves();
    if (!moves.length) break;
    pos.make(moves[(pick = (pick * 31 + 11) % 997) % moves.length]);
    const { lo, hi } = pos;
    pos.computeHash();
    assert.deepEqual([pos.lo, pos.hi], [lo, hi]);
  }
});

test('outcomes', () => {
  const mate = new Position();
  for (const san of ['f3', 'e5', 'g4', 'Qh4#']) mate.make(mate.findSan(san));
  assert.deepEqual(mate.outcome(), { winner: 1, reason: 'checkmate' });
  assert.equal(new Position('7k/5Q2/6K1/8/8/8/8/8 b - - 0 1').outcome().reason, 'stalemate');
  const rep = new Position();
  for (const san of ['Nf3', 'Nf6', 'Ng1', 'Ng8', 'Nf3', 'Nf6', 'Ng1', 'Ng8']) rep.make(rep.findSan(san));
  assert.match(rep.outcome().reason, /three times/);
});

test('SAN disambiguation round-trips', () => {
  const pos = new Position('1k6/8/8/R7/8/8/8/R3K2R w KQ - 0 1');
  for (const m of pos.legalMoves()) assert.equal(moveToUci(pos.findSan(pos.san(m))), moveToUci(m));
});

test('PGN with comments, clocks, variations and tags', () => {
  const game = parsePgn(`[Event "Live Chess"]\n[White "a"]\n[Black "b"]\n\n1. e4 {[%clk 0:09:58]} 1... e5 2. Nf3 (2. f4 exf4 (2... d5)) 2... Nc6 $1 3.Bb5 a6! 4. O-O?! 1-0`);
  assert.deepEqual(game.moves, ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1b5', 'a7a6', 'e1g1']);
  assert.equal(game.tags.White, 'a');
  assert.throws(() => parsePgn('1. e4 Ke4'), /couldn't read move 1\.\.\. "Ke4"/);
  assert.throws(() => parsePgn('hello'), /couldn't read/);
  assert.throws(() => parsePgn(''), /couldn't find/);
});

test('bad FENs are rejected', () => {
  for (const fen of ['', '8/8/8/8/8/8/8/8 w - - 0 1', 'rnbqkbnr/ppppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w - - 0 1']) {
    assert.throws(() => new Position(fen), /Invalid FEN/);
  }
});

test('castling names the way of the rook too', () => {
  const pos = new Position('r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1');
  for (const [king, rook] of [['e1g1', 'h1f1'], ['e1c1', 'a1d1']]) assert.equal(moveToUci(castledRook(pos.findUci(king))), rook);
});
