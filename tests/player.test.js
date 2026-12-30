import test from 'node:test';
import assert from 'node:assert/strict';
import { newPlayer, updatePlayer, updateHelped, moveHelped, matchedPlayer, opponentRating, skillForRating, ratingForSkill, SKILL_RATINGS, YARDSTICK_RATINGS, SKILL_LOSSES, FEELS, STARTS, START_SPREAD, MAX_RATING } from '../src/player.js';
import { Store, readBackup, cleanData, emptyData, freshGame, INTERVALS } from '../src/store.js';

test('calibration tables rise and fall steadily', () => {
  assert.equal(SKILL_RATINGS.length, 11);
  for (let i = 1; i < 11; i++) {
    assert.ok(SKILL_RATINGS[i] > SKILL_RATINGS[i - 1]);
    assert.ok(SKILL_LOSSES[i] < SKILL_LOSSES[i - 1]);
  }
  for (const s of [0, 0.25, 0.7, 1]) assert.ok(Math.abs(skillForRating(ratingForSkill(s)) - s) < 1e-9);
});

test('easy is weaker than challenging, hard is stronger', () => {
  const player = { rating: MAX_RATING / 2, games: 5, history: [] };
  assert.ok(opponentRating(player, 'easy') < opponentRating(player, 'challenging'));
  assert.ok(opponentRating(player, 'challenging') < opponentRating(player, 'hard'));
});

const lossFor = (rating) => { const i = Math.max(1, YARDSTICK_RATINGS.findIndex((r) => r >= rating)), [a, b] = [YARDSTICK_RATINGS[i - 1], YARDSTICK_RATINGS[i]]; return SKILL_LOSSES[i - 1] + (SKILL_LOSSES[i] - SKILL_LOSSES[i - 1]) * (rating - a) / (b - a); };

// Simulated players whose true strength the app does not know.
for (const truth of [0.15, 0.5, 0.8]) for (const start of ['new', 'regular']) for (const feel of ['easy', 'challenging', 'hard']) {
  test(`the estimate settles near a true level of ${truth} from "${start}" on ${feel}`, () => {
    let seed = 5;
    const random = () => ((seed = (seed * 48271) % 2147483647) / 2147483647);
    const real = truth * MAX_RATING;
    let errors = 0, wins = 0, counted = 0;
    for (let run = 0; run < 60; run++) {
      let player = newPlayer(STARTS[start].rating, START_SPREAD);
      for (let g = 0; g < 45; g++) {
        const opponent = opponentRating(player, feel);
        const result = random() < 1 / (1 + 10 ** ((opponent - real) / 400)) ? 1 : 0;
        // Move quality varies a lot from game to game: 1.5 either way around what this strength loses on average.
        const averageLoss = lossFor(real) + (random() - 0.5) * 3;
        player = updatePlayer(player, { result, opponent, averageLoss, moves: 30 });
        if (g >= 25) { wins += result; counted++; }
      }
      errors += Math.abs(player.rating - real);
    }
    assert.ok(errors / 60 < 170, `average error ${errors / 60}`);
    const wanted = 1 / (1 + 10 ** (-FEELS[feel].gap / 400));
    assert.ok(Math.abs(wins / counted - wanted) < 0.12, `won ${wins / counted}, wanted ${wanted}`);
  });
}

test('with help the opponent fits how well they do together, and their own level stays', () => {
  let seed = 7;
  const random = () => ((seed = (seed * 48271) % 2147483647) / 2147483647);
  const player = { rating: 400, spread: 80, games: 20, history: [400] }, withHelp = 700, start = structuredClone(player);
  let wins = 0, counted = 0;
  for (let run = 0; run < 60; run++) {
    let helped = null;
    for (let g = 0; g < 40; g++) {
      const opponent = opponentRating(matchedPlayer({ coach: 'full', player, helped }), 'challenging');
      const result = random() < 1 / (1 + 10 ** ((opponent - withHelp) / 400)) ? 1 : 0;
      helped = updateHelped(player, helped, { result, opponent, averageLoss: lossFor(withHelp) + (random() - 0.5) * 3, moves: 30 });
      if (g >= 25) { wins += result; counted++; }
    }
  }
  assert.ok(Math.abs(wins / counted - 0.5) < 0.12, `won ${wins / counted}`);
  assert.deepEqual(player, start);
});

test('the estimate with help is only used while the coach holds their hand, and follows their own level', () => {
  const player = { rating: 400 }, helped = { rating: 600, spread: 100, games: 3 };
  assert.equal(matchedPlayer({ coach: 'full', player, helped }).rating, 600);
  assert.equal(matchedPlayer({ coach: 'full', player, helped: null }).rating, 400);
  for (const coach of ['marks', 'off']) assert.equal(matchedPlayer({ coach, player, helped }).rating, 400);
  assert.deepEqual(moveHelped(helped, 50), { rating: 650, spread: 100, games: 3 });
  assert.equal(moveHelped(null, 50), null);
  assert.equal(moveHelped(helped, -5000).rating, 0);
});

test('saves from before the hand-holding mode load, and what it adds is kept', () => {
  const old = { ...emptyData(), player: newPlayer(500, 90), coach: 'full', games: [{ ...freshGame({ moves: ['e2e4', 'e7e5'], result: 1, counted: true }) }] };
  delete old.helped; delete old.games[0].isGuided;
  const data = cleanData(old);
  assert.deepEqual([data.player.rating, data.coach, data.helped, data.games[0].isGuided, data.games[0].counted], [500, 'full', null, false, true]);
  data.helped = { rating: 650, spread: 120, games: 4 }; data.games[0].isGuided = true;
  assert.deepEqual(cleanData(JSON.parse(JSON.stringify(data))), data);
  assert.equal(cleanData({ ...data, helped: { rating: 'x' } }).helped, null);
});

const fakeStorage = (limit = Infinity) => {
  const map = new Map();
  return { getItem: (k) => map.get(k) ?? null, removeItem: (k) => map.delete(k), keys: () => [...map.keys()], setItem: (k, v) => { if (v.length > limit) throw new Error('quota'); map.set(k, v); } };
};

test('progress survives a restart and a backup round trip', () => {
  const storage = fakeStorage(), store = new Store(storage);
  store.data.player = newPlayer(100, START_SPREAD);
  store.data.games.push(freshGame({ moves: ['e2e4', 'e7e5'], result: 1 }));
  store.addCard('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', 'g2g4', 'line');
  assert.equal(store.save(), true);
  const again = new Store(storage);
  assert.deepEqual(again.data, store.data);
  const other = new Store(fakeStorage());
  other.replaceMine(readBackup(store.backup()).players[0].data);
  assert.deepEqual(other.data, store.data);
});

test('bad backups are refused or cleaned', () => {
  assert.throws(() => cleanData({ version: 9 }), /not a Better Chess backup/);
  assert.throws(() => cleanData([]), /not a Better Chess backup/);
  const data = cleanData({ ...emptyData(), feel: '<img>', player: { rating: 'x' }, games: [{ moves: ['e2e5'], startFen: 'x' }, { startFen: freshGame().startFen, moves: ['e2e5'] }], cards: [{ fen: 'x', move: 'e2e4' }] });
  assert.deepEqual(data, emptyData());
  assert.equal(cleanData({ ...emptyData(), coach: 'loud' }).coach, 'full');
  assert.equal(cleanData({ ...emptyData(), coach: 'marks' }).coach, 'marks');
});

test('a full device drops old games before it gives up', () => {
  const store = new Store(fakeStorage(2500));
  for (let i = 0; i < 40; i++) store.data.games.push(freshGame({ moves: ['e2e4'] }));
  assert.equal(store.save(), true);
  assert.equal(new Store(fakeStorage(10)).save(), false);
});

test('solved mistakes come back later, missed ones tomorrow', () => {
  const store = new Store(fakeStorage()), DAY = 86400000;
  store.addCard('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', 'g2g4', 'line');
  const [card] = store.dueCards();
  store.gradeCard(card, true, 1000);
  assert.equal(card.due, 1000 + INTERVALS[0] * DAY);
  store.gradeCard(card, true, 1000);
  assert.equal(card.due, 1000 + INTERVALS[1] * DAY);
  store.gradeCard(card, false, 1000);
  assert.deepEqual([card.step, card.due], [0, 1000 + DAY]);
});

test('the battle setting is kept, and anything else becomes the usual one', () => {
  const saved = (battles) => cleanData({ ...emptyData(), battles }).battles;
  assert.deepEqual(['all', 'important', 'off', 'loud', undefined].map(saved), ['all', 'important', 'off', 'important', 'important']);
});
