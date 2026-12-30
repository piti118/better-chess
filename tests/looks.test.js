import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { LOOKS } from '../src/looks.js';
import { DEFAULT_LOOK, LOOK_NAMES, cleanData, emptyData } from '../src/store.js';
import { drawFace, moodOf } from '../src/cast.js';
import { MOODS } from '../src/expressions.js';
import { drawFriend, drawYou, pickFriend } from '../src/friends.js';
import { MOMENTS } from '../src/friend-moments.js';
import { FACE_NAMES } from '../src/player-faces.js';
import { VERDICTS } from '../src/coach.js';

test('every look that can be saved can also be worn', () => {
  assert.deepEqual(Object.keys(LOOKS), LOOK_NAMES);
  assert.ok(LOOKS[DEFAULT_LOOK]);
});

test('a saved look is kept, and anything else becomes the default', () => {
  assert.equal(cleanData({ ...emptyData(), look: 'classic' }).look, 'classic');
  for (const look of ['neon', 'constructor', 7, null, undefined]) assert.equal(cleanData({ ...emptyData(), look }).look, DEFAULT_LOOK);
});

test('the coach has a face for every verdict', () => {
  for (const verdict of [...Object.keys(VERDICTS), undefined]) assert.ok(MOODS.includes(moodOf(verdict)));
  assert.equal(moodOf('blunder'), 'gulp');
  assert.equal(moodOf('brilliant'), 'spark');
});

const FRIEND_NAMES = FACE_NAMES.filter((face) => face !== 'pon');
test('every friend shows every feeling, and none of them looks like another', () => {
  for (const mood of MOODS) assert.equal(new Set(FRIEND_NAMES.map((face) => drawFriend(face, mood))).size, FRIEND_NAMES.length);
  for (const face of FRIEND_NAMES) {
    const pictures = MOODS.map((mood) => drawFriend(face, mood));
    assert.equal(new Set(pictures).size, MOODS.length, face);
    for (const picture of pictures) assert.doesNotMatch(picture, /undefined|NaN|null/, face);
  }
});

test('every friend has a way of its own in every big scene', () => {
  for (const moment of ['castled', ...Object.keys(MOMENTS)]) {
    if (moment !== 'castled') assert.deepEqual(Object.keys(MOMENTS[moment]).sort(), [...FACE_NAMES].sort());
    for (const face of FACE_NAMES) {
      pickFriend(face); const picture = drawYou(moment);
      assert.doesNotMatch(picture, /undefined|NaN|null/, `${face} ${moment}`);
      if (face !== 'pon' || moment !== 'castled') assert.ok(!MOODS.some((mood) => drawYou(mood) === picture), `${face} ${moment}`);
    }
  }
  pickFriend('pon'); assert.equal(drawYou('castled'), drawFace('cool')); // his sunglasses
});

test('the player is the friend they picked, and Pon without a pick', () => {
  for (const face of FRIEND_NAMES) { pickFriend(face); assert.equal(drawYou('calm'), drawFriend(face, 'calm')); }
  for (const face of [undefined, null, 'pon', 'horse', 'constructor']) { pickFriend(face); assert.equal(drawYou('calm'), drawFace('calm')); }
});

test('every color set has values for both day and night', () => {
  const css = readFileSync(new URL('../src/comic-colors.css', import.meta.url), 'utf8');
  const sets = Object.values(LOOKS).flatMap(({ colors }) => colors ?? []);
  assert.ok(sets.length > 0);
  for (const name of sets) {
    const [, values] = css.match(new RegExp(`data-colors=${name}\\]\\{([^}]*)\\}`)) ?? assert.fail(`${name} has no colors`);
    for (const token of ['sky', 'light', 'dark', 'field']) assert.match(values, new RegExp(`--${token}:light-dark\\(`), `${name} --${token}`);
  }
});

test('every look has every sound, and an ordinary move is the shortest and softest', () => {
  const code = ['app.js', 'drama.js', 'comic-scene.js', 'comic-moments.js', 'battle.js'].map((file) => readFileSync(new URL(`../src/${file}`, import.meta.url), 'utf8')).join('\n');
  const played = new Set([...code.matchAll(/sound\.play\(([^)]*)\)/g)].flatMap(([, args]) => [...args.matchAll(/'(\w+)'/g)].map((m) => m[1])));
  for (const { name, sounds } of Object.values(LOOKS)) for (const wanted of [...played, ...Object.keys(LOOKS.classic.sounds)]) assert.ok(sounds[wanted], `${name} has no ${wanted}`);
  const { move, ...others } = LOOKS.sky.sounds;
  const length = ({ notes = [], knocks = [], brushes = [] }) => Math.max(...notes.map(([at, , long]) => at + long), ...knocks.map(([at]) => at + 0.09), ...brushes.map(([at, long]) => at + long));
  for (const other of Object.values(others)) assert.ok(length(move) < length(other));
});
