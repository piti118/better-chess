import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { LOOKS } from '../src/looks.js';
import { DEFAULT_LOOK, LOOK_NAMES, cleanData, emptyData } from '../src/store.js';
import { MOODS, moodOf } from '../src/cast.js';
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
  assert.equal(moodOf('blunder'), 'shock');
  assert.equal(moodOf('brilliant'), 'spark');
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
