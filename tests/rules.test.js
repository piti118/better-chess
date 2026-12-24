import test from 'node:test';
import assert from 'node:assert/strict';
import { Position, parseSquare, moveFrom, moveTo, moveToUci } from '../src/chess.js';
import { whyRefused, whyStuck, castleOnto, checkReason } from '../src/rules.js';

const at = (fen, ...moves) => { const pos = new Position(fen); for (const uci of moves) { const m = pos.findUci(uci); assert.ok(m, `${uci} is legal`); pos.make(m); } return pos; };
const ask = (pos, from, to) => whyRefused(pos, parseSquare(from), parseSquare(to));
const says = (pos, from, to, words) => { const why = ask(pos, from, to); assert.match(why?.text ?? 'nothing', words); return why; };

// Reported by a player who thought castling was missing: they were in check, and the app said nothing.
const REPORTED = 'rnbqk2r/pppp2pp/5p1n/4p2Q/1bB5/2N1P1P1/P1PP1P1P/R1B1K1NR b KQkq - 0 6';

test('castling out of check is refused with the piece that gives check, and what is possible', () => {
  const pos = at(REPORTED);
  for (const to of ['g8', 'h8']) {
    const why = says(pos, 'e8', to, /^You can't castle while you are in check from their queen on h5\. You can move your king/);
    assert.deepEqual(why.arrows, [[parseSquare('h5'), parseSquare('e8')]]);
  }
  assert.equal(checkReason(pos), 'Their queen on h5 attacks your king.');
});

test('castling: every rule in the way is named', () => {
  const castle = (fen, words, to = 'g1', ...moves) => says(at(fen, ...moves), 'e1', to, words);
  castle('4k3/8/8/8/8/8/8/4K2R w - - 0 1', /king or that rook has already moved/);
  castle('4k3/8/8/8/8/8/8/4K2R w K - 0 1', /king has already moved in this game/, 'g1', 'e1e2', 'e8e7', 'e2e1', 'e7e8');
  castle('4k3/8/8/8/8/8/8/4K2R w K - 0 1', /that rook has already moved/, 'h1', 'h1h2', 'e8e7', 'h2h1', 'e7e8');
  castle('4k3/8/8/8/8/8/8/4K3 w - - 0 1', /no rook of yours on h1/);
  castle(undefined, /bishop on f1 is in the way/);
  castle('4k3/8/8/8/8/8/8/RN2K3 w Q - 0 1', /knight on b1 is in the way/, 'c1');
  castle('4kr2/8/8/8/8/8/8/4K2R w K - 0 1', /pass over f1, and their rook on f8 attacks that square/);
  castle('4k1r1/8/8/8/8/8/8/4K2R w K - 0 1', /land on g1, and their rook on g8 attacks/);
  says(at('4k3/8/8/8/8/8/8/5K1R w - - 0 1'), 'f1', 'h1', /king has already moved/);
  // The rook may pass an attacked square on the long side.
  assert.equal(ask(at('1r2k3/8/8/8/8/8/8/R3K3 w Q - 0 1'), 'e1', 'c1'), null);
});

test('a king moved onto its rook castles, on both sides', () => {
  const pos = at('r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1'), onto = (p, from, to) => { const m = castleOnto(p.legalMoves(), parseSquare(from), parseSquare(to)); return m === undefined ? null : moveToUci(m); };
  assert.equal(onto(pos, 'e1', 'h1'), 'e1g1'); assert.equal(onto(pos, 'e1', 'a1'), 'e1c1');
  assert.equal(onto(at(REPORTED), 'e8', 'h8'), null);
});

test('pins, attacked squares and unanswered checks', () => {
  says(at('4k3/8/8/8/1b6/8/3N4/4K3 w - - 0 1'), 'd2', 'f3', /knight is pinned.*their bishop on b4 can take your king/);
  assert.match(whyStuck(at('4k3/8/8/8/1b6/8/3N4/4K3 w - - 0 1'), parseSquare('d2')).text, /pinned. If it moves away/);
  says(at('4k3/8/8/8/8/8/r7/4K3 w - - 0 1'), 'e1', 'e2', /can't go to e2, because their rook on a2 attacks/);
  says(at('4k3/8/8/8/8/6b1/5p2/4K3 w - - 0 1'), 'e1', 'f2', /can't take the pawn, because their bishop on g3 protects it/);
  says(at(REPORTED), 'd7', 'd5', /in check from their queen on h5, and your pawn doesn't stop that by going there\. You can/);
  assert.match(whyStuck(at(REPORTED), parseSquare('b8')).text, /your knight can't stop that/);
  // Not how the piece moves, or simply boxed in: nothing to explain.
  assert.equal(ask(at(), 'g1', 'g4'), null); assert.equal(whyStuck(at(), parseSquare('a1')), null); assert.equal(ask(at(), 'e7', 'e5'), null);
});

test('a reason is given exactly when a move that a piece could make is refused, and names a real attacker', () => {
  let state = 5, refused = 0;
  const random = (n) => (state = (state * 48271) % 2147483647) % n;
  for (let game = 0; game < 60; game++) {
    const pos = new Position();
    for (let i = 0; i < 80 && !pos.outcome(); i++) {
      const legal = pos.legalMoves(), pseudo = [], fen = pos.fen();
      pos.pseudoMoves(pseudo);
      for (const m of pseudo) {
        if (legal.includes(m)) continue;
        const why = whyRefused(pos, moveFrom(m), moveTo(m));
        assert.ok(why?.text, `${fen} ${moveToUci(m)}`); refused++;
        assert.doesNotMatch(why.text, /undefined|null/);
        for (const [from, to] of why.arrows) assert.ok(pos.board[from] >> 3 !== pos.turn && to >= 0);
      }
      assert.equal(pos.fen(), fen);
      pos.make(legal[random(legal.length)]);
    }
  }
  assert.ok(refused > 300, `only ${refused}`);
});
