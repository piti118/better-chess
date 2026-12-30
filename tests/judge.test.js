import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { Position, moveToUci, moveTo } from '../src/chess.js';
import { Engine } from '../src/engine.js';
import { whyNotTake, isAvoidable } from '../src/coach.js';
import { judgeMove, judgeWithCare, judgeChance, judgeStanding, judgeSwing, isBad, isDrop, isSpecial } from '../src/judge.js';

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
  // "But they can just take it!" is answered whenever a piece looks able to take the move the coach is praising or suggesting.
  const subject = isBad(j) ? j.why.side === 'best' && j.best[0] : isSpecial(j) && j.m, taking = subject ? whyNotTake(pos, subject) : null;
  if (taking) {
    assert.ok(j.why.isCovered || text.includes(taking.text.slice(0, 30)), `"${text}" leaves a question open: ${taking.text}`);
    assert.notEqual(taking.kind, 'unclear');
    const after = pos.clone(), captures = (after.make(subject), after.legalMoves().filter((x) => moveTo(x) === moveTo(subject)));
    if (taking.kind === 'illegal') assert.equal(captures.length, 0, `${taking.text}, yet it is possible`);
    if (taking.kind === 'trade') assert.ok(captures.length);
  }
  // The label and the kind of reason fit the size of the drop that the graph shows.
  if (j.loss >= 15 && j.verdict !== 'book') assert.ok(['missed', 'mistake', 'blunder', 'hard'].includes(j.verdict), `lost ${j.loss.toFixed(0)} but says ${j.verdict}: ${text}`);
  if (j.loss >= 15) assert.ok(!['quiet', 'subtle', 'unclear'].includes(j.why.tag), `lost ${j.loss.toFixed(0)} but only says: ${text}`);
  if (j.verdict === 'hard') assert.match(text, /hard to see/);
  // A better move that is a check is called one, in the reason or beside its button.
  if (isBad(j) && j.best[0] !== j.m) {
    const after = pos.clone(); after.make(j.best[0]);
    if (after.inCheck()) assert.match(`${text} ${j.proofs.find(({ title }) => title === 'The better move').note}`, /check/i);
  }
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
  assert.ok(bad > 40, `only ${bad} criticisms to check`);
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

// Reported by a player: "You missed a fork" suggested a pawn move that looked like it just loses the pawn.
test('a discovered check is named first, with why the pawn cannot be taken', async () => {
  const pos = new Position('rnb1kbnr/pppp3p/5qP1/4p2Q/8/8/PPPP1PPP/RNB1KBNR w KQkq - 0 1'), engine = new Engine();
  const look = (moves, isLong) => { const at = pos.clone(); for (const m of moves) at.make(at.findUci(m)); return engine.search(at, { nodes: isLong ? 450000 : 150000 }); };
  const missed = await judgeWithCare(pos, ['g6h7'], look), found = await judgeWithCare(pos, ['g6g7'], look);
  assert.equal(missed.why.title, 'You missed a hidden check');
  for (const { why } of [missed, found]) {
    assert.match(why.text, /your queen on h5 attacks their king\. They must answer that first, so they can't take the pawn\. If they answer with .*your pawn takes rook on h8/);
    assert.deepEqual(why.line, ['h5', 'e8']);
  }
});

// Reported by a player: "A new piece could join in" and "Small slip" for a move that loses a knight five moves later.
test('a late loss is found and told step by step, and general advice never covers for it', async () => {
  const pos = new Position('2bq1b1r/rppp1kp1/p1n2n2/4pP1P/5N2/2N2P2/PPPP3P/R1BQKB1R w KQ - 0 9'), engine = new Engine();
  const look = (moves, isLong) => { const at = pos.clone(); for (const m of moves) at.make(at.findUci(m)); return engine.search(at, { nodes: isLong ? 450000 : 150000 }); };
  const j = await judgeWithCare(pos, ['f4d5'], look);
  assert.equal(j.verdict, 'blunder');
  assert.equal(j.why.title, 'This ends up costing a knight');
  assert.match(j.why.text, /With the knight gone from f6, queen to h4 is check\. After king to e2, queen to c4 is check again and also attacks your knight on d5\..*their queen takes knight on d5\. In all, they win a knight\.$/);
  assert.match(j.proofs.find(({ title }) => title === 'The better move').note, /^Bishop to c4 is check, so they have to answer that first\./);
  assert.ok(isDrop(j));
});

// Reported by a player: f6 got a "?" in one look and a small slip in the next, though nothing is lost on the board.
test('a calm move near the limit is a small slip, however the engine look falls', () => {
  const pos = new Position('rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPPKPPP/RNBQ1BNR b kq - 1 2'), engine = new Engine();
  const judge = (uci, nodes) => {
    const m = pos.findUci(uci), after = pos.clone(); after.make(m);
    return judgeMove(pos.clone(), m, engine.search(pos.clone(), { nodes }), engine.search(after, { nodes }));
  };
  for (const nodes of [150000, 450000]) {
    const j = judge('f7f6', nodes);
    assert.equal(j.verdict, 'slip', `${nodes}: lost ${j.loss.toFixed(1)}`);
    assert.equal(j.why.tag, 'quiet');
  }
});

test('says why a piece that looks loose cannot be taken', () => {
  const ask = (fen, uci) => { const pos = new Position(fen); return whyNotTake(pos, pos.findUci(uci)); };
  assert.equal(ask('4k3/8/8/8/8/8/4P3/4K3 w - - 0 1', 'e2e4'), null, 'nothing could take it');
  assert.match(ask('4k3/3n4/8/8/B7/8/8/2R1K3 w - - 0 1', 'c1c5').text, /knight on d7 can't take the rook on c5, because that would open the way from your bishop on a4 to their king/);
  assert.match(ask('4k3/7Q/8/8/2B5/8/8/4K3 w - - 0 1', 'h7f7').text, /king can't take the queen on f7, because your bishop on c4 protects it/);

  assert.match(ask('4k3/8/8/2q5/8/2P2N2/8/4K3 w - - 0 1', 'f3d4').text, /If their queen takes the knight on d4, your pawn on c3 takes back, and they lose a queen for a knight/);
  const offer = ask('5r1k/6pp/7N/8/2Q5/8/6PP/6K1 w - - 0 1', 'c4g8');
  assert.equal(offer.kind, 'tactic');
  assert.match(offer.text, /you answer with knight to f7, which is checkmate/);
});

test('names a loss only if nobody can sidestep it', () => {
  const engine = new Engine();
  const judge = (fen, uci) => { const pos = new Position(fen), after = pos.clone(), m = pos.findUci(uci); after.make(m); return judgeMove(pos, m, engine.search(pos.clone(), { nodes: 150000 }), engine.search(after, { nodes: 150000 })); };
  const line = (fen, ucis) => { const pos = new Position(fen), end = pos.clone(); return [pos, ucis.split(' ').map((uci) => { const m = end.findUci(uci); end.make(m); return m; })]; };
  // The pawn on d5 only falls if Black offers it and then does not take back with the queen.
  const fen = 'rnbqkbnr/pppp1ppp/8/4p3/N7/8/PPPPPPPP/R1BQKBNR b KQkq - 0 2', weak = judge(fen, 'f7f6');
  assert.ok(isAvoidable(...line(fen, 'f7f6 e2e4 d7d5 e4d5 g8e7'), 1));
  assert.equal(weak.verdict, 'slip');
  assert.equal(weak.why.title, 'That square was for your knight');
  assert.doesNotMatch(weak.why.text, /lose|win|cost/);
  // A piece that can simply be taken is still named.
  assert.ok(!isAvoidable(...line('4k3/8/8/3p4/8/2N5/8/4K3 w - - 0 1', 'c3e4 d5e4'), 0));
  assert.match(judge('4k3/8/8/3p4/8/2N5/PP6/4K3 w - - 0 1', 'c3e4').why.title, /knight on e4/);
});

test('says why taking back does not work, and can show it', () => {
  // The bishop on h6 seems to guard the pawn, but it would be lost for it.
  const fen = 'rq2k2r/p6p/n1p1p1pb/1p1p1b2/3P3P/N1P2N2/PP2QPB1/R3K1R1 b Qkq - 0 19';
  const pos = new Position(fen), m = pos.findUci('g6g5'), after = pos.clone(), engine = new Engine();
  after.make(m);
  const j = judgeMove(pos, m, engine.search(pos.clone(), { nodes: 150000 }), engine.search(after, { nodes: 150000 }));
  assert.equal(j.verdict, 'mistake');
  assert.equal(j.why.title, 'This gives away your pawn on g5');
  assert.match(j.why.text, /their pawn can take it\. From there their pawn also attacks your bishop on h6\. If your bishop takes back, their knight takes your bishop\. Then you lose a bishop for a pawn as well\./);
  const proof = j.proofs.find(({ label }) => label === 'If you take back');
  assert.deepEqual(proof.moves.map(moveToUci), ['g6g5', 'h4g5', 'h6g5', 'f3g5']);
  checkProof(proof, pos, 1, true);
});

// The words on the graph are facts about the game: "lost" only when it was really lost, in both directions.
test('a swing on the graph only says what happened or what can be played out', () => {
  const engine = new Engine(), look = (pos) => { const end = pos.outcome(); return end ? { score: end.winner === null ? 0 : -30000, pv: [] } : engine.search(pos, { nodes: 4000 }); }, seen = {};
  for (let game = 0; game < 14; game++) {
    const side = game % 2, pos = new Position(), steps = [];
    for (let i = 0; i < 60 && !pos.outcome(); i++) {
      const before = look(pos), m = random() < 0.7 ? before.pv[0] : pick(pos.legalMoves()), start = pos.clone();
      pos.make(m);
      steps.push({ start, m, j: start.turn === side ? judgeMove(start, m, before, look(pos)) : pos.outcome() ? null : judgeChance(pos, look(pos)) });
    }
    steps.forEach(({ start, j }, i) => {
      const moves = steps.slice(i, i + 5).map(({ m }) => m), text = judgeSwing(start, moves, side, j);
      if (!text) return;
      assert.doesNotMatch(text, /undefined|null|NaN/);
      const kind = text.match(/^(You lost|They lost|You checkmated|They checkmated|This could cost you|Here you could win|You missed a checkmate|Here you could checkmate|Here they could checkmate)/)?.[1];
      assert.ok(kind, text); seen[kind] = (seen[kind] ?? 0) + 1;
      if (/lost$/.test(kind)) {
        const loser = kind === 'You lost' ? side : side ^ 1, at = start.clone();
        assert.equal(start.turn, loser);
        for (const m of moves.slice(0, 3)) at.make(m);
        assert.ok(lead(at, loser) < lead(start, loser), `${text}, but nothing was lost`);
      }
    });
  }
  if (process.env.SHOW) console.log(seen);
  for (const kind of ['You lost', 'They lost', 'This could cost you', 'Here you could win']) assert.ok(seen[kind], `never saw "${kind}"`);
});

// Keeps the gate the only way through. Without this, one new screen could bring the old bugs back.
test('a checkmate that is coming is said in plain words, with the moves that are left', () => {
  const start = '2kr2nr/p7/5b1p/q5p1/5N2/6P1/p4P1P/1R4K1 b - - 0 1';
  const engine = new Engine(), look = (at) => engine.search(at, { nodes: 60000 });
  const pos = new Position(start), m = pos.findUci('a2b1q'), after = pos.clone(); after.make(m);
  const now = judgeMove(pos, m, look(pos), look(after));
  assert.match(now.why.title, /^Checkmate (in \d more moves|is one move away)!$/);
  const [proof] = now.proofs, left = (proof.moves.length - 1) / 2;
  assert.equal(now.why.mate, left);
  assert.equal(proof.title, 'The way to checkmate');
  if (left > 1) assert.match(now.why.text, new RegExp(`Find ${left} more good moves`));
});

test('says so when a checkmate it announced got away, and only then', () => {
  const engine = new Engine(), pos = new Position('6k1/5ppp/8/8/8/8/5PPP/R5K1 w - - 0 1'), m = pos.findUci('a1a8');
  const before = { score: 29995, pv: [m] }, other = pos.findUci('a1a7'), after = pos.clone(); after.make(other);
  const calm = { ...engine.search(after, { nodes: 4000 }), score: -29000 + 28000 - 1500 };
  const told = judgeMove(pos, other, before, calm, { isChasing: true }), untold = judgeMove(pos, other, before, calm);
  assert.notEqual(untold.why.tag, 'lostmate');
  if (!isBad(told)) { assert.equal(told.why.tag, 'lostmate'); assert.equal(told.proofs[0].moves[0], m); }
});

test('the coach uses no words that need a chess book', () => {
  const source = readFileSync(new URL('../src/coach.js', import.meta.url), 'utf8') + readFileSync(new URL('../src/judge.js', import.meta.url), 'utf8') + readFileSync(new URL('../src/danger.js', import.meta.url), 'utf8') + readFileSync(new URL('../src/standing.js', import.meta.url), 'utf8');
  const said = source.split('\n').map((l) => l.replace(/\/\/.*$/, '')).join('\n').match(/'[^'\n]*'|`[^`\n]*`/g).filter((x) => / [a-z]+ /.test(x));
  for (const words of said) assert.doesNotMatch(words, /by force|\bforce(s|d)?\b|\bmaterial\b|the engine|initiative|\btempo|\bactivity\b|back-rank|exchange\b/i);
});

test('no screen goes around the gate', () => {
  const source = (name) => readFileSync(new URL(`../src/${name}`, import.meta.url), 'utf8');
  for (const name of readdirSync(new URL('../src/', import.meta.url)).filter((f) => f.endsWith('.js') && !['coach.js', 'judge.js'].includes(f))) {
    assert.doesNotMatch(source(name), /\b(reviewMove|explainStanding|findIdea|tellLine)\b/, `${name} must ask judge.js`);
    if (!['coachbox.js', 'gamelog.js'].includes(name)) assert.doesNotMatch(source(name), /why\.text|new LinePlayer/, `${name} must use coachbox.js to show a reason`);
  }
});
