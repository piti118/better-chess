import test from 'node:test';
import assert from 'node:assert/strict';
import { planForward } from '../src/forward.js';

test('it always arrives, in order, with the last three moves shown one by one', () => {
  for (const [from, to] of [[0, 1], [0, 3], [5, 20], [0, 60], [10, 300], [7, 7]]) {
    const steps = planForward(from, to), at = steps.map((s) => s.at);
    if (from === to) { assert.deepEqual(steps, []); continue; }
    assert.equal(at.at(-1), to);
    assert.ok(at.every((x, i) => x > (i ? at[i - 1] : from)));
    assert.deepEqual(at.slice(-3), [to - 2, to - 1, to].slice(-Math.min(3, to - from)));
  }
});

test('a long stretch stays short, and only the slow moves make a sound', () => {
  const time = (steps) => steps.reduce((sum, s) => sum + s.ms, 0);
  for (const length of [4, 10, 40, 90, 400]) assert.ok(time(planForward(0, length)) <= 4500, `${length} moves`);
  assert.equal(planForward(0, 90).filter((s) => !s.isFast).length, 3);
  assert.ok(planForward(0, 90).every((s) => s.ms >= 80), 'never faster than the eye can follow');
});
