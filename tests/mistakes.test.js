import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Position, parsePgn } from '../src/chess.js';
import { Engine, replay } from '../src/engine.js';
import { sortOldCards } from '../src/mistakes.js';
import { Store, emptyData, freshGame, cleanData, readBackup } from '../src/store.js';
import { planDaily } from '../src/daily.js';

const NOW = Date.UTC(2026, 0, 31), saved = new Map(), storage = { getItem: (key) => saved.get(key) ?? null, setItem: (key, text) => saved.set(key, text), removeItem: (key) => saved.delete(key) };
const newStore = () => { saved.clear(); return new Store(storage); };
const engine = new Engine(), pgn = parsePgn(readFileSync(new URL('./games/queens-left-hanging.pgn', import.meta.url), 'utf8')), moves = pgn.moves.slice(0, 19);
const scores = [...moves, null].map((_, ply) => { const { score, pv } = engine.search(replay(pgn.startFen, moves.slice(0, ply)), { nodes: 40000 }); return { score, pv: pv.slice(0, 12) }; });
const played = (fields) => freshGame({ moves, scores, result: 1, counted: true, isChecked: true, ...fields });
const cardAt = (ply) => ({ fen: replay(pgn.startFen, moves.slice(0, ply)).fen(), move: moves[ply], tag: 'line', kind: 'own', step: 0, due: 0 });
const MISTAKE = 8, SLIP = 6, GOOD = 16; // knight to f3, a missed queen, and a bishop taken

test('of the mistakes saved before, only real ones from the latest games stay, and nothing is deleted', () => {
  const data = cleanData({ ...emptyData(), games: [played()], cards: [cardAt(MISTAKE), cardAt(SLIP), cardAt(GOOD), { ...cardAt(2), fen: '4k3/8/8/8/8/8/4P3/4K3 w - - 0 1', move: 'e2e4' }] });
  assert.ok(sortOldCards(data));
  assert.deepEqual(data.cards.map(({ place }) => place), ['open', 'small', 'small', 'old']);
  assert.ok(!sortOldCards(data), 'once is enough');
});

test('games from long ago do not fill the list', () => {
  const others = Array.from({ length: 5 }, () => freshGame({ moves: ['e2e4'], scores: scores.slice(0, 2), result: 1 }));
  const data = cleanData({ ...emptyData(), games: [...others, played()], cards: [cardAt(MISTAKE)] });
  sortOldCards(data);
  assert.equal(data.cards[0].place, 'old');
});

test('a mistake gone over leaves the list and the daily set, and comes back when it happens again', () => {
  const store = newStore(), { fen, move } = cardAt(MISTAKE);
  store.addCard(fen, move, 'line', 'own', NOW);
  assert.equal(planDaily(store, NOW).own.length, 1);
  store.markSeen(fen, move);
  assert.deepEqual([store.dueCards(NOW).length, planDaily(store, NOW).own.length, store.data.cards.length], [0, 0, 1]);
  assert.equal(readBackup(store.backup()).players[0].data.cards[0].place, 'seen', 'a backup knows it too');
  store.addCard(fen, move, 'line', 'own', NOW);
  assert.deepEqual([store.dueCards(NOW).length, store.data.cards.length], [1, 1]);
});

test('a backup without places still loads, and gets them', () => {
  const old = { ...emptyData(), games: [played()], cards: [cardAt(MISTAKE)] }, [player] = readBackup(JSON.stringify(old)).players;
  assert.equal(player.data.cards[0].place, '');
  sortOldCards(player.data);
  assert.equal(player.data.cards[0].place, 'open');
  assert.ok(new Position(player.data.cards[0].fen));
});
