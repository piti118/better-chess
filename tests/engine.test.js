import test from 'node:test';
import assert from 'node:assert/strict';
import { Position } from '../src/chess.js';
import { Engine, mateIn, evaluate } from '../src/engine.js';

const engine = new Engine();
const best = (fen, nodes = 150000) => {
  const pos = new Position(fen), r = engine.search(pos, { nodes });
  return { san: pos.san(r.pv[0]), mate: mateIn(r.score), ...r };
};

test('finds forced mates', () => {
  assert.equal(best('6k1/5ppp/8/8/8/8/5PPP/R5K1 w - - 0 1').san, 'Ra8#');
  assert.equal(best('r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4').san, 'Qxf7#');
  const smothered = best('6rk/6pp/8/6N1/8/8/8/6K1 w - - 0 1');
  assert.deepEqual([smothered.san, smothered.mate], ['Nf7#', 1]);
  assert.equal(best('kbK5/pp6/1P6/8/8/8/8/R7 w - - 0 1').mate, 2);
  assert.equal(best('7k/8/8/8/8/8/R7/1R5K w - - 0 1').mate > 0, true);
});

// Win At Chess positions with published solutions.
const TACTICS = [
  ['2rr3k/pp3pp1/1nnqbN1p/3pN3/2pP4/2P3Q1/PPB4P/R4RK1 w - - 0 1', ['Qg6']],
  ['5rk1/1ppb3p/p1pb4/6q1/3P1p1r/2P1R2P/PP1BQ1P1/5RKN w - - 0 1', ['Rg3']],
  ['r1bq2rk/pp3pbp/2p1p1pQ/7P/3P4/2PB1N2/PP3PPR/2KR4 w - - 0 1', ['Qxh7+']],
  ['5k2/6pp/p1qN4/1p1p4/3P4/2PKP2Q/PP3r2/3R4 b - - 0 1', ['Qc4+']],
  ['7k/p7/1R5K/6r1/6p1/6P1/8/8 w - - 0 1', ['Rb7']],
  ['rnbqkb1r/pppp1ppp/8/4P3/6n1/7P/PPPNPPP1/R1BQKBNR b KQkq - 0 1', ['Ne3']],
  ['r4q1k/p2bR1rp/2p2Q1N/5p2/5p2/2P5/PP3PPP/R5K1 w - - 0 1', ['Rf7']],
];
test('solves published tactics', () => {
  const missed = TACTICS.filter(([fen, answers]) => !answers.includes(best(fen).san)).map(([, a]) => a[0]);
  assert.ok(missed.length <= 1, `missed ${missed}`);
});

test('search leaves the position untouched and is repeatable', () => {
  const pos = new Position('r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1'), before = pos.fen();
  const a = engine.search(pos, { nodes: 30000 }), b = engine.search(pos, { nodes: 30000 });
  assert.equal(pos.fen(), before);
  assert.deepEqual(a, b);
});

test('evaluation is symmetric', () => {
  const white = new Position('r1bqk2r/pppp1ppp/2n2n2/2b1p3/2B1P3/3P1N2/PPP2PPP/RNBQK2R w KQkq - 0 1');
  const black = new Position('rnbqk2r/ppp2ppp/3p1n2/2b1p3/2B1P3/2N2N2/PPPP1PPP/R1BQK2R b KQkq - 0 1');
  assert.equal(evaluate(white), evaluate(black));
});

test('wins king and queen against king', () => {
  const pos = new Position('8/8/8/3k4/8/8/8/K5Q1 w - - 0 1');
  while (!pos.outcome()) pos.make(engine.search(pos, { nodes: 30000 }).pv[0]);
  assert.equal(pos.outcome().reason, 'checkmate');
});

