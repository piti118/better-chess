import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gamesBehind, levelNote, roundLevels } from '../src/level-chart.js';
import { opponentRating } from '../src/player.js';
import { freshGame, cleanData, emptyData } from '../src/store.js';

const HISTORY = [350, 420, 470, 455, 455, 480];
// The games behind HISTORY, newest first. The first one has no level before it.
const played = (fields = () => ({})) => HISTORY.map((after, i) => freshGame({
  id: String(i), kind: 'play', feel: ['easy', 'challenging', 'hard'][i % 3], result: [1, 0.5, 0][i % 3], counted: true,
  opponent: opponentRating({ rating: HISTORY[i - 1] ?? 350 }, ['easy', 'challenging', 'hard'][i % 3]), ...fields(i, after),
})).reverse();
const ids = (history, games) => gamesBehind(history, games).map((g) => g?.id ?? null);

test('a game that saved its level is found again', () => {
  assert.deepEqual(ids(HISTORY, played((i, after) => ({ opponent: 1, level: [HISTORY[i - 1] ?? 300, after] }))), ['0', '1', '2', '3', '4', '5']);
});
test('an older game is found by its opponent, and the first one stays unknown', () => {
  assert.deepEqual(ids(HISTORY, played()), [null, '1', '2', '3', '4', '5']);
});
test('a level without its game stays without one', () => {
  const games = played();
  assert.deepEqual(ids(HISTORY, games.filter((g) => g.id !== '3')), [null, '1', '2', null, '4', '5'], 'a game that is gone');
  assert.deepEqual(ids([...HISTORY, 900], games), [null, '1', '2', '3', '4', '5', null], 'a placement test');
  assert.deepEqual(ids(HISTORY, []), HISTORY.map(() => null)); assert.deepEqual(ids([], games), []);
});
test('games that never changed the level are left out', () => {
  const extra = { opponent: 480, feel: 'challenging', kind: 'play', result: 0, counted: true };
  for (const why of [{ isGuided: true }, { takebacks: 1 }, { counted: false }, { feel: 'gentle' }, { kind: 'import' }, { result: null }]) {
    assert.deepEqual(ids([...HISTORY, 480], [freshGame({ ...extra, ...why, id: 'x' }), ...played()]).at(-1), null, JSON.stringify(why));
  }
});
test('only what someone wonders about now is said about the level', () => {
  const [last] = played(), helped = { ...last, isGuided: true };
  assert.equal(levelNote([], []), null); assert.equal(levelNote([350], []), null); assert.equal(levelNote([350, 420], [last]), 'Still finding your level.'); assert.equal(levelNote(HISTORY, [last, helped]), null);
  assert.match(levelNote(HISTORY, [helped, last]), /without help/); assert.match(levelNote([], [helped]), /without help/);
});
test('the lines have round numbers, and there are only a few', () => {
  assert.deepEqual(roundLevels(230, 650), [300, 400, 500, 600]); assert.deepEqual(roundLevels(430, 470), [430, 440, 450, 460, 470]);
  for (let low = 0; low < 1600; low += 37) for (let high = low + 40; high < 1700; high += 41) { const { length } = roundLevels(low, high); assert.ok(length >= 1 && length <= 5, `${low} to ${high}: ${length}`); }
});
test('the level of a game survives a backup, and nonsense does not', () => {
  const keep = (level) => cleanData({ ...emptyData(), games: [freshGame({ level })] }).games[0].level;
  assert.deepEqual(keep([400, 420]), [400, 420]); for (const bad of [[1], [1, 'x'], [-5, 3], 'no', undefined]) assert.equal(keep(bad), null);
});
