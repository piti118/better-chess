import test from 'node:test';
import assert from 'node:assert/strict';
import { Store, readBackup, emptyData, freshGame } from '../src/store.js';
import { newPlayer } from '../src/player.js';
import { cleanPlayers, freeFaces, nameFor, FIRST, MAX_NAME, MAX_PLAYERS } from '../src/players.js';
import { FACE_NAMES, drawPlayer } from '../src/player-faces.js';

const fakeStorage = (saved = {}) => {
  const map = new Map(Object.entries(saved));
  let room = Infinity;
  return { map, limit: (n) => { room = n; }, getItem: (k) => map.get(k) ?? null, removeItem: (k) => map.delete(k),
    setItem: (k, v) => { const used = [...map].reduce((sum, [key, text]) => sum + (key === k ? 0 : text.length), 0); if (used + v.length > room) throw new Error('quota'); map.set(k, v); } };
};
const played = (rating, games = 1) => ({ ...emptyData(), player: { ...newPlayer(rating, 100), games }, games: Array.from({ length: games }, () => freshGame({ moves: ['e2e4', 'e7e5'], result: 1, counted: true })) });
// Two people, Ann with a level of 600 and Bo with 100. Ann is playing.
function shared() {
  const storage = fakeStorage({ 'better-chess': JSON.stringify(played(600, 3)) }), store = new Store(storage);
  store.editPlayer(FIRST, { name: 'Ann', face: 'fox' });
  const bo = store.addPlayer({ name: 'Bo', face: 'owl' }, played(100));
  return { storage, store, bo };
}

test('progress from before there were players belongs to the first one, and stays where it was', () => {
  const text = JSON.stringify(played(600, 3)), storage = fakeStorage({ 'better-chess': text }), store = new Store(storage);
  assert.equal(store.data.player.rating, 600);
  assert.equal(store.isShared, false);
  store.touch();
  assert.equal(store.shouldAsk(Date.now() + 1e9), false);
  assert.deepEqual([...storage.map], [['better-chess', text]], 'nothing is written until there is a second player');
});

test('everyone has their own level, games, cards and lessons', () => {
  const { storage, store, bo } = shared(), before = storage.map.get('better-chess');
  store.switchTo(bo.id);
  assert.equal(store.data.player.rating, 100);
  store.data.lesson.isDone = true; store.data.player.rating = 50; store.data.games = []; store.save();
  assert.equal(storage.map.get('better-chess'), before);
  const again = new Store(storage);
  assert.equal(again.me.name, 'Bo');
  assert.deepEqual([again.data.player.rating, again.data.lesson.isDone, again.data.games.length], [50, true, 0]);
  again.switchTo(FIRST);
  assert.deepEqual([again.data.player.rating, again.data.lesson.isDone, again.data.games.length], [600, false, 3]);
});

test('the sound follows the device, the look follows the player', () => {
  const { store, bo } = shared();
  store.data.sound = false; store.data.look = 'forest'; store.save();
  store.switchTo(bo.id);
  assert.deepEqual([store.data.sound, store.data.look], [false, 'sky']);
  store.data.sound = true; store.save(); store.switchTo(FIRST);
  assert.deepEqual([store.data.sound, store.data.look], [true, 'forest']);
});

test('it asks who is playing after a break, and not before', () => {
  const { storage, store } = shared(), now = Date.now(), MINUTE = 60000;
  store.touch(now);
  assert.equal(new Store(storage).shouldAsk(now + 4 * MINUTE), false);
  assert.equal(new Store(storage).shouldAsk(now + 6 * MINUTE), true);
  assert.equal(new Store(storage).shouldAsk(now - 60 * MINUTE), true, 'the clock went back');
});

test('deleting a player leaves the others alone, and the last one stays', () => {
  const { storage, store, bo } = shared();
  assert.equal(store.removePlayer(FIRST), true);
  assert.equal(store.me.name, 'Bo');
  assert.equal(store.data.player.rating, 100);
  assert.equal(storage.map.has('better-chess'), false);
  assert.equal(new Store(storage).data.player.rating, 100);
  assert.equal(store.removePlayer(bo.id), false);
  assert.equal(store.removePlayer('nobody'), false);
});

test('a backup brings everyone back on another device', () => {
  const { store, bo } = shared(), other = new Store(fakeStorage({ 'better-chess': JSON.stringify(played(900)) }));
  store.switchTo(bo.id);
  const backup = readBackup(store.backup());
  assert.equal(other.restoreAll(backup), true);
  assert.deepEqual(other.players, store.players);
  assert.equal(other.data.player.rating, 100);
  assert.equal(other.dataOf(FIRST).games.length, 3);
  assert.deepEqual(new Store(other.storage).data, store.data);
});

test('a backup from before there were players still works', () => {
  const { players } = readBackup(JSON.stringify(played(700, 2)));
  assert.equal(players.length, 1);
  assert.equal(players[0].name, '');
  const { store, bo } = shared();
  store.replaceMine(players[0].data);
  assert.equal(store.me.name, 'Ann');
  assert.equal(store.data.player.rating, 700);
  assert.equal(store.dataOf(bo.id).player.rating, 100);
});

test('a backup that does not fit changes nothing', () => {
  const { storage, store } = shared(), before = new Map(storage.map), backup = readBackup(store.backup());
  backup.players[1].data = played(100, 60);
  storage.limit([...before.values()].join('').length + 200);
  assert.equal(store.restoreAll(backup), false);
  assert.deepEqual(new Map([...storage.map].sort()), new Map([...before].sort()));
  assert.equal(store.data.player.rating, 600);
  assert.equal(store.addPlayer({ name: 'Cy', face: 'cat' }, played(5, 60)), null);
  assert.deepEqual(storage.map.size, before.size);
});

test('bad backups and lists are refused or cleaned', () => {
  const data = emptyData();
  for (const bad of [{ version: 2 }, { version: 2, players: [] }, { version: 2, players: [{ id: 'a', name: 'A' }] }, { version: 2, players: [{ id: '../x', data }] }, { version: 2, players: [{ id: 'a', data }, { id: 'a', data }] }]) assert.throws(() => readBackup(JSON.stringify(bad)), /not a Better Chess backup/);
  assert.throws(() => readBackup('hello'), SyntaxError);
  const { players, playing } = cleanPlayers({ players: [{ id: 'a', name: '  Ann   Lee ', face: 'fox' }, { id: 'b', name: 'ann lee', face: 'fox' }, { id: 'c', name: 7, face: 'constructor' }, null], playing: 'zz' });
  assert.deepEqual(players.map(({ name }) => name), ['Ann Lee', 'ann lee 2', 'Blub']);
  assert.equal(new Set(players.map(({ face }) => face)).size, 3);
  assert.equal(playing, 'a');
  assert.equal(cleanPlayers('x').players[0].id, FIRST);
});

test('names fit, are never empty and never the same', () => {
  assert.equal(nameFor('   ', 'fox', []), 'Zuzu');
  assert.equal(nameFor('', 'fox', [{ name: 'zuzu' }]), 'Zuzu 2');
  const long = nameFor('a'.repeat(50), 'fox', []);
  assert.equal(long.length, MAX_NAME);
  const second = nameFor(long, 'fox', [{ name: long }]);
  assert.ok(second.length === MAX_NAME && second !== long);
});

test('the faces people picked before are still there', () => {
  assert.deepEqual(FACE_NAMES, ['pon', 'fox', 'frog', 'owl', 'bear', 'bunny', 'cat', 'dino', 'robot']);
  const saved = [{ id: 'a', name: 'Fox', face: 'fox' }, { id: 'b', name: 'Bo', face: 'robot' }];
  assert.deepEqual(cleanPlayers({ players: saved, playing: 'b' }).players, saved);
});

test('Pon is the first face, also for whoever never picked one', () => {
  for (const raw of [null, { players: [{ id: FIRST, name: '', face: 'fox' }] }]) assert.equal(cleanPlayers(raw).players[0].face, 'pon');
  assert.equal(cleanPlayers({ players: [{ id: FIRST, name: 'Zuzu', face: 'fox' }] }).players[0].face, 'fox');
});

test('there is a face for everyone, and room for six', () => {
  assert.ok(FACE_NAMES.length > MAX_PLAYERS);
  for (const face of FACE_NAMES) assert.match(drawPlayer(face), /^<svg.*<\/svg>$/);
  const { store } = shared();
  while (!store.isFull) assert.ok(store.addPlayer({ name: nameFor('', freeFaces(store.players)[0], store.players), face: freeFaces(store.players)[0] }));
  assert.equal(store.players.length, MAX_PLAYERS);
  assert.equal(store.addPlayer({ name: 'x', face: 'fox' }), null);
});
