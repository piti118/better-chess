import test from 'node:test';
import assert from 'node:assert/strict';
import { planForward } from '../src/forward.js';

test('it shows every move, in order', () => {
  for (const [from, to] of [[0, 1], [0, 3], [5, 20], [0, 60], [10, 300], [7, 7]]) {
    assert.deepEqual(planForward(from, to).map((s) => s.at), Array.from({ length: to - from }, (_, i) => from + 1 + i));
  }
});

test('it is never too fast to follow, and slowest just before the stop', () => {
  for (const length of [1, 4, 10, 40, 90, 400]) {
    const times = planForward(0, length).map((s) => s.ms);
    assert.ok(times.every((ms, i) => ms >= 600 && ms >= (times[i - 1] ?? 0)), `${length} moves`);
    assert.ok(times.slice(-3).every((ms) => ms >= 1200));
  }
});
