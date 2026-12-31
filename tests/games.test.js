// Whole games, most of them pasted by players who found something wrong with what the coach said (Copy game log).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { checkGame } from '../tools/check-game.js';
import { parsePgn, Position, START_FEN } from '../src/chess.js';
import { judgeGame, pickHighlights, reviewMoves } from '../src/review.js';
import { judgeChance, judgePractice, judgeWithCare } from '../src/judge.js';
import { Engine, replay } from '../src/engine.js';
import { cleanData, emptyData, freshGame } from '../src/store.js';
import { writeGameLog } from '../src/gamelog.js';

const folder = new URL('./games/', import.meta.url), checked = new Map();
// Every game is gone over once, however many tests ask about it.
const check = (file) => { if (!checked.has(file)) checked.set(file, checkGame(readFileSync(new URL(file, folder), 'utf8'))); return checked.get(file); };
for (const file of readdirSync(folder)) {
  test(`${file}: what the coach says holds`, async () => {
    const { problems, remarks } = await check(file);
    assert.deepEqual(problems, []);
    assert.ok(remarks.length);
  });
}

test('trading while ahead is called a sound idea, and what was better is shown', async () => {
  const { remarks } = await check('knight-trade.pgn');
  assert.match(remarks[0], /\[Missed chance\] A fair trade, but you could win more\. Trading pieces while you are ahead is a good idea.*pawn to d2.*win a bishop for a pawn/);
});

test('a pawn that was just taken is not called missed, and what the move costs is told', async () => {
  const { remarks } = await check('pawn-already-won.pgn');
  assert.match(remarks[0], /This ends up costing a bishop for a pawn\. You won the pawn on h2, but it costs more than it gives\. They can start with bishop to g5/);
});

test('a won game: no slip for taking a piece, and a missed checkmate is a missed chance', async () => {
  const { remarks } = await check('queens-left-hanging.pgn'), of = (name) => remarks.find((said) => said.startsWith(`${name} `));
  assert.match(of('5w'), /Your knight attacks that queen, but it gets away by taking your pawn with check\..* leaves it in danger too, but it wins a pawn and attacks their rook on h8\./);
  assert.equal(of('9w'), undefined);
  assert.match(of('12w'), /\[Missed chance\] You missed checkmate\..*You are still ahead, so nothing is lost\./);
});

test('a lost knight counts more than general advice, which is given once, and the checkmate is always a highlight', async () => {
  const { remarks } = await check('knight-given-away.pgn'), of = (name) => remarks.find((said) => said.startsWith(`${name} `));
  assert.match(of('9b'), /That only swaps the pawns, and your knight is still gone\./);
  assert.match(of('12b'), / is better: if their bishop takes it then, you answer with \w+ takes knight on d4/);
  const { remarks: [left] } = await check('knight-left-behind.pgn');
  assert.match(left, /^36b \* .*\[Mistake\] Your knight was already in danger/);
  assert.equal(remarks.filter((said) => / \* .*A new piece could join in/.test(said)).length, 1);
  assert.equal(remarks.filter((said) => / \* .*more moves!/.test(said)).length, 1);
});

test('a won rook ending: no chances dropped, one danger is told once, and a chance is one piece', async () => {
  const { remarks } = await check('rook-ending-won.pgn'), of = (name) => remarks.find((said) => said.startsWith(`${name} `));
  assert.match(of('16b'), /\[(Mistake|Blunder)\] This ends up costing a knight for a pawn/);
  for (const name of ['20b', '21b']) assert.match(of(name) ?? `${name} in danger again`, /in danger again/);
  assert.match(of('25b'), /In all, they win a pawn\..* You also missed something bigger\. Knight to e3 attacks their rook/);
  assert.equal(remarks.filter((said) => Number.parseInt(said, 10) > 49 && /Hard to see/.test(said)).length, 0);
});

test('a won game: a missed checkmate is told once, a capture brings what it took, and a pawn on its way is noticed', async () => {
  const { startFen, moves } = parsePgn(readFileSync(new URL('pawn-walk.pgn', folder), 'utf8')), engine = new Engine();
  const look = async (ply, isLong) => { const { score, pv } = engine.search(replay(startFen, moves.slice(0, ply)), { nodes: isLong ? 120000 : 40000 }); return { score, pv: pv.slice(0, 12) }; };
  const { reviews } = await reviewMoves({ startFen, moves, side: 0 }, { look }), at = (number) => reviews[number * 2 - 2];
  assert.deepEqual([60, 61, 62].map((n) => at(n).verdict), ['missed', 'good', 'good']);
  assert.match(at(60).why.text, /You had checkmate on the board: rook to e7\./); assert.equal(at(61).why.title, 'Still winning');
  assert.equal(at(33).why.title, 'This wins a knight'); assert.equal(at(33).proofs.length, 0);
  assert.equal(at(36).why.title, 'An even trade'); assert.equal(at(50).why.title, 'This wins a pawn');
  assert.equal(at(39).why.title, 'Your pawn runs for a queen'); assert.match(at(40).why.text, /takes the new queen on e8, your rook on e3 takes back, and that is a knight for a pawn/);
});

test('going back to an earlier position of the game is no draw yet, except for whoever plays the move', () => {
  const { startFen, moves } = parsePgn(readFileSync(new URL('rook-ending-won.pgn', folder), 'utf8')), engine = new Engine();
  const score = (options) => engine.search(replay(startFen, moves.slice(0, 104)), { nodes: 40000, ...options }).score; // before 53. Rb7+
  assert.ok(score() < -200); assert.equal(Math.abs(score({ avoidsRepeats: true })), 0);
});

test('a review that took a repeated position for a draw is done again, any other is kept', () => {
  const view = (score) => ({ score, pv: [] }), saved = (scores, fields) => cleanData({ ...emptyData(), games: [{ ...freshGame({ moves: ['e2e4', 'e7e5'], result: 1, counted: true, isChecked: true }), scores: scores.map(view), ...fields }] }).games[0];
  const stale = saved([20, 0, 30]);
  assert.deepEqual([stale.scores, stale.isChecked, stale.counted], [null, false, true]);
  assert.ok(saved([20, 15, 0]).isChecked); assert.ok(saved([20, 0, 30], { knowsRepeats: true }).scores);
});

test('a chance that needs a long line is not offered', () => {
  const pos = parsePgn(readFileSync(new URL('knight-given-away.pgn', folder), 'utf8')).moves.slice(0, 23).reduce((at, uci) => { at.make(at.findUci(uci)); return at; }, new Position());
  const line = (sans) => { const at = pos.clone(); return sans.split(' ').map((san) => { const m = at.legalMoves().find((x) => at.san(x) === san); at.make(m); return m; }); };
  assert.equal(judgeChance(pos, { score: 135, pv: line('Nc6 Bb2 Qb6 Nxc6 Bxb2 Nxe7 Kxe7') }), null);
});

test('a copied game reads back as the same game, without a name', () => {
  const moves = ['f2f3', 'e7e5', 'g2g4', 'd8h4'], mate = { score: -30000, pv: [] }, pos = new Position();
  const scores = [{ score: 20, pv: [] }, { score: 60, pv: [] }, { score: -50, pv: [] }, { score: 29999, pv: [] }, mate];
  for (const m of moves.slice(0, 3)) pos.make(pos.findUci(m));
  scores[3].pv = [pos.findUci('d8h4')];
  const game = { startFen: START_FEN, moves, side: 1, scores, kind: 'play', feel: 'easy', opponent: 200, takebacks: 2, help: [{ kind: 'hint', ply: 1 }, { kind: 'takeback', ply: 3 }, { kind: 'x"]', ply: 3 }], result: 1, reason: 'checkmate', title: 'Alice "A" against Bob' };
  const { reviews } = judgeGame(game), text = writeGameLog({ game, reviews, highlights: pickHighlights(game, reviews), viewing: 3, version: 'abc', coach: 'marks' });
  const back = parsePgn(text);
  assert.deepEqual(back.moves, moves);
  assert.equal(back.tags.PlayerSide, 'Black'); assert.equal(back.tags.Result, '0-1'); assert.equal(back.tags.Viewing, '2... Qh4#');
  assert.equal(back.tags.Help, '2 (hint 1b, takeback 2b)');
  assert.equal(back.tags.Scores, '-20 60 50 29999 30000');
  assert.match(text, /2\.\.\. Qh4# \{#\d [^}]*Checkmate/);
  assert.doesNotMatch(text, /Alice|Bob/);
});

test('practice: every move that saves the knight counts, and the best one answers the capture that looks good', async () => {
  const fen = '2k4b/1p2n2p/n2p2p1/p7/P3PP1P/2N1B3/1PP2P2/2R3K1 w - - 0 23', engine = new Engine();
  const look = async (moves, isLong) => { const { score, pv } = engine.search(replay(fen, moves), { nodes: isLong ? 200000 : 60000 }); return { score, pv }; };
  const judge = (uci) => judgeWithCare(new Position(fen), [uci], look), mistake = await judge('b2b3'), solve = async (uci) => judgePractice(await judge(uci), mistake);
  assert.equal(mistake.verdict, 'blunder');
  const best = await solve('c3b5'), guard = await solve('c3d1'), plain = await solve('g1g2'), leaving = await solve('c3b1');
  assert.match(best.why.text, /moved out of danger\. If their bishop takes the pawn on b2 and attacks your rook, you answer with rook to b1, which attacks that bishop\. In all, you win a pawn\./);
  assert.equal(guard.badge, 'That works'); assert.match(guard.why.text, /It also protects your pawn on b2\. Even stronger: knight to b5\./);
  assert.match(plain.why.text, /your pawn takes back, and that is an even trade/); assert.equal(plain.proofs[0].moves.length, 3);
  assert.match(leaving.why.text, /can still take your pawn on b2/);
  assert.equal(await solve('b2b4'), null); assert.equal(await solve('b2b3'), null);
  // Every shown line ends with a move of the player, so nothing after the proof is played.
  for (const { proofs } of [mistake, best, guard, plain]) for (const { kind, moves } of proofs) if (kind === 'best') assert.equal(moves.length % 2, 1);
});
