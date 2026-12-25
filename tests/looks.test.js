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
