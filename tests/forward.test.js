import test from 'node:test';
import assert from 'node:assert/strict';
import { Forward, planForward } from '../src/forward.js';
import { readSpeedFrom } from '../src/pace.js';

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

test('a change of speed holds from the move that is waiting, and no move is left out', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  let speed = 'slow'; readSpeedFrom(() => speed); t.after(() => readSpeedFrom(() => 'normal'));
  const seen = []; let isDone = false;
  const forward = new Forward({ from: 0, to: 8, onStep: (at) => seen.push(at), onDone: () => { isDone = true; } });
  t.mock.timers.tick(1499); assert.deepEqual(seen, []);
  t.mock.timers.tick(1); assert.deepEqual(seen, [1]);
  speed = 'fast'; forward.repace(); assert.equal(forward.room, 450);
  t.mock.timers.tick(450); assert.deepEqual(seen, [1, 2]);
  for (let i = 0; i < 20; i++) t.mock.timers.tick(700);
  assert.deepEqual(seen, [1, 2, 3, 4, 5, 6, 7, 8]); assert.ok(isDone);
});
