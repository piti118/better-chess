import test from 'node:test';
import assert from 'node:assert/strict';
import { SPEEDS, nextSpeed, paced } from '../src/pace.js';
import { cleanData, emptyData } from '../src/store.js';

test('Slow takes longer and Fast shorter, by the same share for every kind of step', () => {
  for (const ms of [900, 1100, 1400]) {
    assert.equal(paced(ms, '', 'normal'), ms);
    assert.ok(Math.abs(paced(ms, '', 'slow') - ms / 0.6) < 1); assert.equal(paced(ms, '', 'fast'), ms / 2);
  }
});

test('at every speed a piece arrives before the next move, and there is time to read', () => {
  for (const speed of Object.keys(SPEEDS)) {
    assert.ok(paced(600, '', speed) >= 400);
    for (const letters of [10, 40, 150]) assert.ok(paced(0, 'x'.repeat(letters), speed) >= 200 + 25 * letters || speed === 'normal' && paced(1100, 'x'.repeat(letters), speed) >= 1100 + 42 * letters);
  }
});

test('the button goes round the three speeds', () => {
  assert.deepEqual(['slow', 'normal', 'fast'].map(nextSpeed), ['normal', 'fast', 'slow']);
});

test('the speed is kept, and anything else becomes Normal', () => {
  const saved = (speed) => cleanData({ ...emptyData(), speed }).speed;
  assert.deepEqual(['slow', 'normal', 'fast', 'toString', 7, undefined].map(saved), ['slow', 'normal', 'fast', 'normal', 'normal', 'normal']);
});
