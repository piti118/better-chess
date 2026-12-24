import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { Position, moveToUci } from '../src/chess.js';
import { Engine } from '../src/engine.js';
import { judgeMove, judgeWithCare, judgeChance, judgeStanding, isBad, isSpecial } from '../src/judge.js';

let state = 11;
const random = () => (state = (state * 48271) % 2147483647) / 2147483647;
const pick = (list) => list[Math.floor(random() * list.length)];
const VALUES = [0, 1, 3, 3, 5, 9, 0];
// Counts the pieces by itself, so a mistake in the coach's own counting would show.
const lead = (pos, side) => pos.board.reduce((sum, p) => sum + (p ? VALUES[p & 7] * (p >> 3 === side ? 1 : -1) : 0), 0);

// Plays a proof out the way the board does and checks that it ends the way the title says.
function checkProof({ kind, moves }, start, side, promises) {
  const pos = start.clone(), before = lead(pos, side);
  assert.ok(moves.length, 'a proof has moves');
  for (const m of moves) { assert.ok(pos.legalMoves().includes(m), 'a proof can really be played'); pos.make(m); }
  if (!promises) return;
  const isMate = pos.inCheck() && !pos.legalMoves().length, change = lead(pos, side) - before;
  if (kind === 'bad') assert.ok(change < 0 || isMate && pos.turn === side, 'the bad line ends badly');
  else assert.ok(change > 0 || isMate && pos.turn !== side, 'the good line ends well');
}

function checkJudgement(j, pos, side) {
  const [first] = j.proofs, text = `${j.why.title} ${j.why.text}`;
  assert.doesNotMatch(text, /undefined|null|NaN|\bpoints?\b|step through|below/i);
  if (isBad(j)) {
    assert.ok(first, `"${text}" has nothing to show`);
    assert.ok(j.proofs.some(({ title }) => title === 'The better move'), 'the better move can always be seen');
    if (j.why.tag === 'quiet') assert.equal(j.verdict, 'slip');
  }
  if (isSpecial(j)) assert.ok(first);
  j.proofs.forEach((proof, i) => checkProof(proof, pos, side, i === 0 && isBad(j) && j.why.tag !== 'quiet'));
}

test('whatever the engine says, the coach never criticises without a proof that holds on the board', () => {
  let bad = 0;
  const line = (start) => {
    const pos = start.clone(), moves = [];
    for (let n = Math.floor(random() * 9); n > 0 && !pos.outcome(); n--) { const m = pick(pos.legalMoves()); moves.push(m); pos.make(m); }
    return moves;
  };
  // An engine that talks nonsense: random scores, sometimes checkmate, with random moves behind them.
  const nonsense = (pos) => ({ score: random() < 0.2 ? (random() < 0.5 ? 1 : -1) * (30000 - Math.floor(random() * 9)) : Math.round((random() - 0.5) * 2400), pv: line(pos) });
  for (let i = 0; i < 4000; i++) {
    const pos = new Position();
    for (let n = Math.floor(random() * 50); n > 0 && !pos.outcome(); n--) pos.make(pick(pos.legalMoves()));
    if (pos.outcome()) continue;
    const m = pick(pos.legalMoves()), before = nonsense(pos), after = pos.clone();
    after.make(m);
    const j = judgeMove(pos, m, before, after.outcome() ? { score: after.outcome().winner === null ? 0 : -30000, pv: [] } : nonsense(after));
    checkJudgement(j, pos, pos.turn); bad += isBad(j);
    const chance = judgeChance(pos, before), standing = judgeStanding(pos, 0, before);
    if (chance) checkProof(chance.proofs[0], pos, pos.turn, true);
    for (const proof of standing.proofs) checkProof(proof, pos, 0, false);
  }
  assert.ok(bad > 100, `only ${bad} criticisms to check`);
});

test('real games: every criticism holds on the board', () => {
  const engine = new Engine(), look = (pos) => { const end = pos.outcome(); return end ? { score: end.winner === null ? 0 : -30000, pv: [] } : engine.search(pos, { nodes: 4000 }); };
  let bad = 0;
  for (let game = 0; game < 8; game++) {
    const pos = new Position();
    for (let i = 0; i < 60 && !pos.outcome(); i++) {
      const before = look(pos), m = random() < 0.6 ? before.pv[0] : pick(pos.legalMoves()), start = pos.clone();
      pos.make(m);
      const j = judgeMove(start, m, before, look(pos));
      checkJudgement(j, start, start.turn); bad += isBad(j);
    }
  }
  assert.ok(bad > 40, `only ${bad} criticisms to check`);
});

test('a criticism needs a second, longer look that agrees', async () => {
  const pos = new Position('rnbqkb1r/pppp1ppp/5n2/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 3'), engine = new Engine(), looks = [];
  const honest = (moves, isLong) => { looks.push(isLong); const at = pos.clone(); for (const m of moves) at.make(at.findUci(m)); return engine.search(at, { nodes: 20000 }); };
  assert.equal((await judgeWithCare(pos, ['d1g4'], honest)).verdict, 'blunder');
  assert.deepEqual(looks, [false, false, true, true]);
  // The quick look calls a fine move a blunder, the longer one does not.
  const hasty = (moves, isLong) => { const view = honest(moves, isLong); return isLong || !moves.length ? view : { score: 900, pv: view.pv }; };
  assert.ok(!isBad(await judgeWithCare(pos, ['g1f3'], hasty)));
  looks.length = 0;
  assert.ok(!isBad(await judgeWithCare(pos, ['b1c3'], honest)));
  assert.deepEqual(looks, [false, false], 'a good move costs no extra time');
  assert.equal(moveToUci(pos.findUci('b1c3')), 'b1c3');
});

// Keeps the gate the only way through. Without this, one new screen could bring the old bugs back.
test('no screen goes around the gate', () => {
  const source = (name) => readFileSync(new URL(`../src/${name}`, import.meta.url), 'utf8');
  for (const name of readdirSync(new URL('../src/', import.meta.url)).filter((f) => f.endsWith('.js') && !['coach.js', 'judge.js'].includes(f))) {
    assert.doesNotMatch(source(name), /\b(reviewMove|explainStanding|findIdea|tellLine)\b/, `${name} must ask judge.js`);
    if (name !== 'coachbox.js') assert.doesNotMatch(source(name), /why\.text|new LinePlayer/, `${name} must use coachbox.js to show a reason`);
  }
});
