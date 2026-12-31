import test from 'node:test';
import assert from 'node:assert/strict';
import { Position, moveToUci, parsePgn } from '../src/chess.js';
import { Engine } from '../src/engine.js';
import { reviewMove, explainStanding, hintsFor, describeMove, explainEnd } from '../src/coach.js';
import { OPENINGS } from '../src/openings.js';

const engine = new Engine();
function review(fen, san) {
  const pos = new Position(fen), m = pos.findSan(san);
  assert.ok(m, `${san} is legal`);
  const before = engine.search(pos, { nodes: 100000 });
  pos.make(m);
  const after = engine.search(pos, { nodes: 100000 });
  pos.undo();
  const result = reviewMove(pos, m, before, after);
  assert.equal(pos.fen(), new Position(fen).fen(), 'position is restored');
  return result;
}

// Each case: a known beginner mistake, the reason a coach should give, and words the text must contain.
const MISTAKES = [
  ['moving a queen onto a guarded square', 'rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2', 'Qg4', null, null],
  ['knight to a square a pawn covers', 'rnbqkbnr/ppp2ppp/3p4/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 0 3', 'Nxe5', 'badtrade', /took a pawn.*lose a knight for a pawn, and a knight is worth about 3 pawns/],
  ['queen moved where it is taken for free', 'rnbqkb1r/pppp1ppp/5n2/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 3', 'Qg4', 'hanging', /There your opponent's knight can simply take your queen/],
  ['leaving an attacked bishop', 'rnbqkbnr/2pp1ppp/p7/1p2p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 0 4', 'a3', 'ignored', /pawn was already attacking your bishop on c4/],
  ['removing the only defender', '4r1k1/5ppp/8/8/4N3/3K4/8/7R w - - 0 1', 'Kd4', null, null],
  ['removing a rook that guards a knight', '4r1k1/5pp1/7p/8/4N3/7P/5PP1/4R1K1 w - - 0 1', 'Rd1', 'hanging', /rook was protecting the knight on e4/],
  ['back-rank mate', '3r2k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1', 'Ra1', null, null],
  ['back-rank mate after leaving the row', '3r2k1/5ppp/8/8/8/8/1R3PPP/6K1 w - - 0 1', 'Rb7', 'backrank', /boxed in by its own pawns/],
  ['walking into a knight fork', '3q2k1/5ppp/8/8/3n4/4P3/5PPP/R2Q2K1 b - - 0 1', 'Nf5', null, null],
  ['missing mate in one', '6k1/5ppp/8/8/8/8/5PPP/R5K1 w - - 0 1', 'h3', 'missedmate', /checkmate on the board: rook to a8/],
  ["scholar's mate allowed", 'r1bqkbnr/pppp1ppp/2n5/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR b KQkq - 3 3', 'Nf6', 'mated', /checkmate you right away: queen takes pawn on f7/],
  ['missing a free knight', 'rnbqkb1r/pppp1ppp/8/4p3/4n3/2N5/PPPP1PPP/R1BQKBNR w KQkq - 0 4', 'a3', null, /knight/],
];
for (const [name, fen, san, tag, words] of MISTAKES) {
  test(`why: ${name}`, () => {
    const { verdict, why } = review(fen, san);
    if (tag) { assert.equal(why.tag, tag, `${verdict}: ${why.title} / ${why.text}`); assert.notEqual(verdict, 'good'); }
    if (words) assert.match(why.text, words);
    assert.ok(why.text.length > 20);
  });
}

test('names a fork that the move allows, with its targets', () => {
  // Black's king steps to g8 where Ne7+ hits king and queen.
  const { why } = review('6k1/2q2ppp/8/3N4/8/7P/5PP1/6K1 b - - 0 1', 'Qc8');
  assert.equal(why.tag, 'fork', why.text);
  assert.match(why.text, /king on g8/);
  assert.match(why.text, /queen on c8/);
});

test('says so when it has no simple reason', () => {
  const { why } = review('r1bq1rk1/pp2bppp/2n1pn2/2pp4/3P1B2/2PBPN2/PP1N1PPP/R2QK2R w KQ - 0 8', 'Rg1');
  assert.ok(why.text.length > 20);
  assert.doesNotMatch(why.text, /better move/i);
});

test('good moves say what they did', () => {
  assert.match(review('rnbqkbnr/2pp1ppp/p7/1p2p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 0 4', 'Bb3').why.text, /under attack.*safety/);
  assert.equal(review('6k1/5ppp/8/8/8/8/5PPP/R5K1 w - - 0 1', 'Ra8#').why.title, 'Checkmate!');
  assert.match(review('2q3k1/5ppp/8/3N4/8/8/5PPP/6K1 w - - 0 1', 'Ne7+').why.text, /fork/);
});

test('"ahead" always has a reason', () => {
  const up = explainStanding(new Position('4k3/pppp4/8/8/8/8/PPPP4/R3K3 w - - 0 1'), 0, 600);
  assert.match(up.text, /ahead because you have an extra rook\./);
  assert.ok(up.goal);
  const vague = explainStanding(new Position(), 0, 250);
  assert.equal(vague.fragile, true);
  assert.match(vague.text, /not because of pieces/);
});

test('hints lead up to the move', () => {
  const pos = new Position('2q3k1/5ppp/8/3N4/8/8/5PPP/6K1 w - - 0 1');
  const hints = hintsFor(pos, engine.search(pos, { nodes: 30000 }).pv);
  assert.match(hints[0].text, /two things/);
  assert.match(hints[2].text, /knight to e7/);
});

test('every opening line is legal', () => {
  for (const { name, moves } of OPENINGS) assert.equal(parsePgn(moves.join(' ')).moves.length, moves.length, name);
});

// Property check over many real positions: material claims must match the board, and nothing may throw.
test('claims hold on many positions from fast games', () => {
  let seed = 99;
  const random = () => ((seed = (seed * 48271) % 2147483647) / 2147483647);
  for (let g = 0; g < 12; g++) {
    const pos = new Position();
    let before = engine.search(pos, { nodes: 4000 });
    while (!pos.outcome() && pos.ply < 60) {
      const scored = engine.scoreMoves(pos, 1);
      const { move } = scored[Math.floor(random() ** 3 * scored.length)];
      const us = pos.turn, fen = pos.fen();
      pos.make(move);
      const after = engine.search(pos, { nodes: 4000 });
      pos.undo();
      const { why } = reviewMove(pos, move, before, after);
      const where = `${fen} ${describeMove(pos, move)}: ${why.text}`;
      assert.equal(pos.fen(), fen);
      assert.doesNotMatch(why.text, /undefined|NaN|the {2}|a {2}/, where);
      if (/Nothing of yours can take back/.test(why.text)) {
        pos.make(move); pos.make(after.pv[0]);
        const back = pos.legalMoves().filter((x) => ((x >> 7) & 127) === ((after.pv[0] >> 7) & 127));
        assert.equal(back.length, 0, where);
        pos.undo(); pos.undo();
      }
      assert.equal(pos.turn, us);
      pos.make(move);
      before = after;
    }
  }
});

test('praise is earned: brilliant offers a piece, great has a tactic behind it', () => {
  // Greek gift style: the queen is offered and taking it allows mate.
  const smothered = review('r1b3kr/ppp3pp/2n5/8/8/1Q6/PPP2PPP/6K1 b - - 0 1', 'Be6');
  assert.ok(!['brilliant'].includes(smothered.verdict));
  const queenOffer = review('5r1k/6pp/7N/8/2Q5/8/6PP/6K1 w - - 0 1', 'Qg8+');
  assert.equal(queenOffer.verdict, 'brilliant', queenOffer.why.text);
  assert.match(queenOffer.why.text, /can take your queen on g8, but it doesn't help them/);
  assert.ok(queenOffer.bait);
  const fork = review('2q3k1/5ppp/8/3N4/8/8/5PPP/6K1 w - - 0 1', 'Ne7+');
  assert.equal(fork.verdict, 'great');
  assert.equal(review('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', 'e4').verdict === 'brilliant', false);
  // A plain recapture trade is not a sacrifice.
  assert.notEqual(review('r1bqkbnr/pppp1ppp/2n5/4N3/4P3/8/PPPP1PPP/RNBQKB1R b KQkq - 0 3', 'Nxe5').verdict, 'brilliant');
});

test('a line that stumbles into checkmate is not called forced', () => {
  const played = review('r5k1/1Rpq1ppp/p1p2n2/2Bp2r1/2P2P2/4P3/P1P1QP1P/R6K b - - 0 18', 'Rg4');
  assert.doesNotMatch(played.why.text, /checkmate/);
});

test('chasing a single pawn is not a great move', () => {
  const played = review('2kr3r/1p3ppp/p3pnb1/2P5/BRp3Pq/4PP2/P1P4P/2BQ1K1R w - - 0 17', 'Qe2');
  assert.notEqual(played.verdict, 'great');
});

test('any move that gives checkmate is the best move, even when the engine had another one in mind', () => {
  const fen = '2k5/5Q2/6Q1/8/1p5R/8/P7/3K2N1 w - - 0 1', pos = new Position(fen);
  const mates = pos.legalMoves().filter((m) => { pos.make(m); const over = pos.outcome()?.reason === 'checkmate'; pos.undo(); return over; });
  assert.ok(mates.length >= 2, 'the position has more than one checkmate');
  for (const m of mates) {
    const { verdict, loss, why } = review(fen, pos.san(m));
    assert.deepEqual([verdict, loss, why.title], ['best', 0, 'Checkmate!'], pos.san(m));
  }
});

test('a checkmate on the board is always pointed out, one that is on its way is not', () => {
  const fen = '6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1';
  assert.equal(review(fen, 'Rd8#').verdict, 'best');
  assert.equal(review(fen, 'h3').why.tag, 'missedmate');
  assert.equal(review('2k5/5Q2/6Q1/8/1p5R/8/P7/3K2N1 w - - 0 1', 'a3').why.tag, 'missedmate', 'also when mate comes a move later');
  assert.notEqual(review('7k/8/8/8/8/8/R7/1R4K1 w - - 0 1', 'Ra7').why.tag, 'missedmate', 'it is on its way');
});

test('nothing is called a mistake without a reason', () => {
  const played = review('r1bqkb1r/pp2np2/4pnp1/1p1P3P/1P1P4/8/P1P2P1P/R1BQKBNR w KQq - 3 14', 'd6');
  assert.ok(played.why.tag !== 'subtle' || played.verdict === 'okay', played.verdict);
});

test('a finished game says why it ended, from the side of the player', () => {
  const end = (fen, side) => { const { title, text, covered } = explainEnd(new Position(fen), side); return [title, text, covered.length]; };
  assert.deepEqual(end('rnb1kbnr/pppp1ppp/8/4p3/6Pq/5P2/PPPPP2P/RNBQKBNR w KQkq - 1 3', 0),
    ['Checkmate, you lost', 'Their queen on h4 attacks your king. Nothing can take it or step in between. The red square is covered, and your own pieces are in the way of the rest.', 1]);
  assert.deepEqual(end('r1bqkb1r/pppp1Qpp/2n2n2/4p3/2B1P3/8/PPPP1PPP/RNB1K1NR b KQkq - 0 4', 0),
    ['Checkmate, you won!', "Your queen on f7 attacks their king. The king can't take it, because your bishop on c4 protects it. Nothing else can take it. The red square is covered, and their own pieces are in the way of the rest.", 1]);
  assert.match(end('6rk/5Npp/8/8/8/8/8/6K1 b - - 0 1', 0)[1], /Nothing can take it\. Their own pieces block every way out/);
  // The squares behind the king on the rook's line are covered too, although the king itself is in the way.
  assert.deepEqual(end('R3k3/8/4K3/8/8/8/8/8 b - - 0 1', 0).slice(1), ['Your rook on a8 attacks their king. The red squares are covered, so there is nowhere to go.', 5]);
  assert.match(end('k7/2Q5/1K6/8/8/8/8/8 b - - 0 1', 0).join(' '), /^Stalemate, a draw They have no legal move.*far ahead/);
  assert.deepEqual(end('8/8/8/4k3/8/4K3/8/8 w - - 0 1', 0).slice(0, 2), ['A draw', 'Why it ended: not enough pieces left to checkmate.']);
});

// Reported by a player: the coach said "there was a way to win 1 point" and could not say how.
test('a two-step idea is explained: chase the knight first, then take the loose pawn', () => {
  const r = review('rnbqkbnr/ppp2ppp/8/3pp3/P5P1/5N2/1PPPPP1P/RNBQKB1R b KQkq - 0 1', 'f6');
  assert.equal(r.why.title, 'There was a way to win a pawn');
  assert.equal(r.why.text, 'You could play pawn to e4. It chases their knight away first. If you took the pawn on g4 straight away, that knight would take your pawn on e5. If the knight goes to d4, your bishop takes the pawn on g4, and nothing can take back.');
  assert.deepEqual(r.best.slice(0, 3).map(moveToUci), ['e5e4', 'f3d4', 'c8g4']);
});

test('the coach speaks in pieces, not points, and never sends the player to a button in words', () => {
  let seen = 0, state = 5;
  const random = () => (state = (state * 48271) % 2147483647) / 2147483647;
  for (let game = 0; game < 6; game++) {
    const pos = new Position();
    for (let i = 0; i < 40 && !pos.outcome(); i++) {
      const legal = pos.legalMoves(), m = legal[Math.floor(random() * legal.length)];
      const before = engine.search(pos, { nodes: 3000 });
      pos.make(m);
      const after = pos.outcome() ? { score: 0, pv: [] } : engine.search(pos, { nodes: 3000 });
      pos.undo();
      const { why, verdict, best } = reviewMove(pos, m, before, after), text = `${why.title} ${why.text}`;
      assert.doesNotMatch(text, /\bpoints?\b|step through|below|undefined|null|NaN/i);
      if (['slip', 'mistake', 'blunder'].includes(verdict)) { seen++; assert.ok(best.length, 'there is a better move to show'); }
      pos.make(m);
    }
  }
  assert.ok(seen > 30);
});
