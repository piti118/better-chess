import test from 'node:test';
import assert from 'node:assert/strict';
import { Position, moveToUci } from '../src/chess.js';
import { dangerCheck } from '../src/coach.js';
import { PUZZLES } from '../src/puzzles.js';
import { DAILY_SIZE, DailySet, isDailyDone, moveLevel, puzzleById, puzzleLevel, solveChance } from '../src/daily.js';
import { Store, readBackup } from '../src/store.js';

const DAY = 86400000, NOW = Date.UTC(2026, 0, 10, 12);
const names = (list) => list.map((x) => x.name);
const newStore = () => { const kept = new Map(); return new Store({ getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, v) }); };

test('the danger check names what can be taken on both sides, and by what', () => {
  const { mine, theirs } = dangerCheck(new Position('4k3/8/5n2/r7/6Q1/8/3B4/4K3 w - - 0 1'));
  assert.deepEqual([names(mine), names(theirs)], [['g4'], ['a5']]);
  assert.equal(mine[0].text, 'Your queen on g4 can be taken by their knight on f6, and nothing can take back.');
  assert.equal(theirs[0].text, 'Their rook on a5 can be taken by your bishop on d2, and nothing can take back.');
});

test('a protected piece is only in danger from something cheaper', () => {
  const even = dangerCheck(new Position('4k3/8/2n5/4p3/8/5N2/8/4K3 w - - 0 1'));
  assert.deepEqual(names(even.theirs), [], 'knight for a protected pawn is no gain');
  const cheap = dangerCheck(new Position('4k3/8/8/4p3/3N4/2P5/8/4K3 w - - 0 1'));
  assert.deepEqual(names(cheap.mine), ['d4']);
  assert.match(cheap.mine[0].text, /It is protected, but taking still pays off/);
});

test('pinned attackers do not count, and check comes first', () => {
  assert.deepEqual(names(dangerCheck(new Position('4k3/4n3/8/3Q4/8/8/8/4R1K1 w - - 0 1')).mine), [], 'the knight is pinned to its king');
  const checked = dangerCheck(new Position('4k3/8/8/8/7q/8/3N4/4K3 w - - 0 1'));
  assert.equal(checked.inCheck, true);
  assert.deepEqual(checked.mine, []);
  assert.doesNotThrow(() => dangerCheck(new Position()));
});

// The position the player sees, and the moves from there on.
function opened({ before, fen, moves }) {
  const pos = new Position(before ?? fen);
  if (before) pos.make(pos.findUci(moves[0]));
  return { pos, line: moves.slice(before ? 1 : 0) };
}

test('every puzzle can be played to its end, and what is saved about it holds on the board', () => {
  assert.equal(new Set(PUZZLES.map(([id]) => id)).size, PUZZLES.length);
  for (const [id, kind] of PUZZLES) {
    const puzzle = puzzleById(id), { pos, line } = opened(puzzle), { answers, isTrap, better } = puzzle;
    assert.ok(!pos.outcome(), id);
    for (const uci of [...(answers ?? []), better].filter(Boolean)) assert.ok(pos.findUci(uci) !== null, `${id}: ${uci}`);
    for (const uci of line) { const m = pos.findUci(uci); assert.ok(m !== null, `${id}: ${uci}`); pos.make(m); }
    if (kind.startsWith('mate')) { assert.equal(pos.outcome()?.reason, 'checkmate', id); assert.equal(line.length, Number(kind[4]) * 2 - 1, id); }
    else if (['save', 'nomate'].includes(kind)) assert.ok(answers.length && !line.length, id);
    else if (kind !== 'bait') assert.equal(line.length % 2, 1, `${id} ends with a move of the player`);
    if (isTrap) assert.notEqual(better, line[0], id);
  }
});

// Someone whose real puzzle strength is `strength`: the chance to solve one at the first try follows from its difficulty.
const seeded = (seed) => () => (seed = (seed * 48271) % 2147483647) / 2147483647;
function play(strength, { rating, sets = 30, seed = 7 }) {
  const store = newStore(), random = seeded(seed), days = [];
  store.data.player = { rating, spread: 90, games: 9, history: [] };
  for (let day = 0; day < sets; day++) {
    const set = new DailySet(store, { random, now: () => NOW + day * DAY }), asked = [];
    while (!set.isOver) {
      const puzzle = set.next(), target = set.target, isFirst = random() < solveChance(strength, puzzle.rating), result = isFirst ? 'first' : random() < 0.5 ? 'second' : 'help';
      asked.push({ id: puzzle.id, kind: puzzle.kind, rating: puzzle.rating, target, result, isAgain: Boolean(puzzle.card) });
      set.grade(result);
    }
    days.push({ asked, level: puzzleLevel(store) });
  }
  return { days, store };
}
const mean = (list) => list.reduce((a, b) => a + b, 0) / list.length;
const [LOWEST, HIGHEST] = [PUZZLES[40][2], PUZZLES.at(-40)[2]], STRENGTHS = [0.15, 0.3, 0.5, 0.7, 0.85].map((share) => Math.round(LOWEST + (HIGHEST - LOWEST) * share));

test('the puzzle level finds players of every strength, wherever it started', () => {
  for (const strength of STRENGTHS) for (const rating of [100, 650, 1400]) {
    const ends = [1, 2, 3, 4, 5, 6].map((seed) => mean(play(strength, { rating, seed: seed * 101 }).days.slice(-10).map(({ level }) => level)));
    assert.ok(Math.abs(mean(ends) - strength) < 70, `strength ${strength} from ${rating}: ${ends.map(Math.round)}`);
  }
});

test('a set climbs without jumps, and eases off after a miss', () => {
  for (const strength of STRENGTHS) {
    const { days } = play(strength, { rating: 650, sets: 40 }), settled = days.slice(10), steps = [], places = Array.from({ length: DAILY_SIZE }, () => []);
    for (const { asked } of settled) asked.forEach((one, i) => {
      places[i].push(one);
      if (i) steps.push({ change: one.rating - asked[i - 1].rating, wasMissed: asked[i - 1].result !== 'first' });
    });
    assert.ok(steps.every(({ change }) => Math.abs(change) <= 200), `strength ${strength}: ${Math.max(...steps.map(({ change }) => Math.abs(change)))}`);
    assert.ok(mean(steps.map(({ change }) => Math.abs(change))) < 90, `strength ${strength}: ${mean(steps.map(({ change }) => Math.abs(change)))}`);
    assert.ok(mean(steps.filter(({ wasMissed }) => wasMissed).map(({ change }) => change)) < mean(steps.filter(({ wasMissed }) => !wasMissed).map(({ change }) => change)) - 40, 'easier after a miss');
    const solved = (list) => list.filter(({ result }) => result === 'first').length / list.length, all = solved(places.flat());
    assert.ok(all > 0.6 && all < 0.85, `strength ${strength} solves ${all}`);
    assert.ok(mean(places[0].map(({ rating }) => rating)) < mean(places.at(-1).map(({ rating }) => rating)) - 60, 'the last one is harder than the first');
  }
});

test('puzzles are new until all near the level are done, and two in a row are of different kinds', () => {
  const { days, store } = play(STRENGTHS[1], { rating: 650, sets: 20 }), asked = days.flatMap((day) => day.asked), fresh = asked.filter(({ isAgain }) => !isAgain).map(({ id }) => id);
  assert.equal(new Set(fresh).size, fresh.length);
  assert.ok(asked.filter(({ kind }, i) => i && asked[i - 1].kind === kind).length < asked.length * 0.15);
  assert.equal(store.data.daily.days, 20);
  assert.deepEqual(readBackup(store.backup()).players[0].data, store.data, 'survives saving');
  // Long after everything was solved there is still a next one.
  store.data.daily.done = PUZZLES.map(([id]) => id);
  assert.ok(new DailySet(store).next().moves.length);
});

test('a missed puzzle comes back another day, and misses of the first version are kept', () => {
  const store = newStore(), old = { fen: '5k2/8/1p4Q1/4B3/4PK2/8/8/8 w - - 5 56', move: 'e5d6' }, later = () => NOW + 2 * DAY;
  store.data.player = { rating: 650, spread: 90, games: 9, history: [] };
  const first = new DailySet(store, { now: () => NOW }), missed = first.next();
  first.grade('help');
  assert.notEqual(first.next().id, missed.id);
  assert.ok(!new DailySet(store, { now: () => NOW }).next().card, 'not again on the same day');
  assert.equal(new DailySet(store, { now: later }).next().id, missed.id);
  store.data.cards = [];
  store.addCard(old.fen, old.move, 'puzzle', 'mate', NOW);
  const again = new DailySet(store, { now: later }), puzzle = again.next();
  assert.deepEqual([puzzle.kind, puzzle.fen, puzzle.moves], ['mate1', old.fen, [old.move]]);
  again.grade('first');
  assert.deepEqual([store.data.cards[0].step, store.dueCards(NOW).length], [1, 0]);
  assert.ok(isDailyDone(store, NOW) === false);
});

test('the kinds follow what goes wrong in the games', () => {
  const count = (tag) => {
    let found = 0;
    for (let seed = 1; seed <= 40; seed++) {
      const store = newStore(), random = seeded(seed * 77);
      store.data.player = { rating: 650, spread: 90, games: 9, history: [] };
      for (const [, , , before] of tag ? PUZZLES.slice(0, 6) : []) store.addCard(before, moveToUci(new Position(before).legalMoves()[0]), tag, 'own', NOW);
      const set = new DailySet(store, { random, now: () => NOW });
      while (!set.isOver) { if (['save', 'nomate'].includes(set.next().kind)) found++; set.grade('first'); }
    }
    return found;
  };
  assert.ok(count('ignored') > count(null) * 1.2);
});

test('a checkmate saved as a mistake by an early release is cleared, other mistakes stay', () => {
  const store = newStore();
  store.addCard('2k5/5Q2/6Q1/8/1p5R/8/P7/3K2N1 w - - 0 1', 'g6g8', 'missedmate', 'own', NOW);
  store.addCard('2k5/5Q2/6Q1/8/1p5R/8/P7/3K2N1 w - - 0 1'.replace('w - - 0', 'w - - 1'), 'a2a3', 'missedmate', 'own', NOW);
  assert.deepEqual(readBackup(store.backup()).players[0].data.cards.map((c) => c.move), ['a2a3']);
});
