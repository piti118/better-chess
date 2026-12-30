// Whole games, most of them pasted by players who found something wrong with what the coach said (Copy game log).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { checkGame } from '../tools/check-game.js';
import { parsePgn, Position, START_FEN } from '../src/chess.js';
import { judgeGame, pickHighlights } from '../src/review.js';
import { judgeChance } from '../src/judge.js';
import { writeGameLog } from '../src/gamelog.js';

const folder = new URL('./games/', import.meta.url);
for (const file of readdirSync(folder)) {
  test(`${file}: what the coach says holds`, async () => {
    const { problems, remarks } = await checkGame(readFileSync(new URL(file, folder), 'utf8'));
    assert.deepEqual(problems, []);
    assert.ok(remarks.length);
  });
}

test('trading while ahead is called a sound idea, and what was better is shown', async () => {
  const { remarks } = await checkGame(readFileSync(new URL('knight-trade.pgn', folder), 'utf8'));
  assert.match(remarks[0], /\[Missed chance\] A fair trade, but you could win more\. Trading pieces while you are ahead is a good idea.*pawn to d2.*win a bishop for a pawn/);
});

test('a pawn that was just taken is not called missed, and what the move costs is told', async () => {
  const { remarks } = await checkGame(readFileSync(new URL('pawn-already-won.pgn', folder), 'utf8'));
  assert.match(remarks[0], /This ends up costing a bishop for a pawn\. You won the pawn on h2, but it costs more than it gives\. They can start with bishop to g5/);
});

test('a won game: no slip for taking a piece, and a missed checkmate is a missed chance', async () => {
  const { remarks } = await checkGame(readFileSync(new URL('queens-left-hanging.pgn', folder), 'utf8')), of = (name) => remarks.find((said) => said.startsWith(`${name} `));
  assert.match(of('5w'), /Your knight attacks that queen, but it gets away by taking your pawn with check\..* leaves it in danger too, but it wins a pawn and attacks their rook on h8\./);
  assert.equal(of('9w'), undefined);
  assert.match(of('12w'), /\[Missed chance\] You missed checkmate\..*You are still ahead, so nothing is lost\./);
});

test('a lost knight counts more than general advice, which is given once, and the checkmate is always a highlight', async () => {
  const { remarks } = await checkGame(readFileSync(new URL('knight-given-away.pgn', folder), 'utf8')), of = (name) => remarks.find((said) => said.startsWith(`${name} `));
  assert.match(of('9b'), /That only swaps the pawns, and your knight is still gone\./);
  assert.match(of('12b'), / is better: if their bishop takes it then, you answer with \w+ takes knight on d4/);
  const { remarks: [left] } = await checkGame(readFileSync(new URL('knight-left-behind.pgn', folder), 'utf8'));
  assert.match(left, /^36b \* .*\[Mistake\] Your knight was already in danger/);
  assert.equal(remarks.filter((said) => / \* .*A new piece could join in/.test(said)).length, 1);
  assert.equal(remarks.filter((said) => / \* .*more moves!/.test(said)).length, 1);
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
