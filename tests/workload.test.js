import test from 'node:test';
import assert from 'node:assert/strict';
import { Workload, LOOK_COST, CARE_COST, JUDGE_COST, MOVE_GUESS } from '../src/workload.js';
import { Brain } from '../src/brain.js';
import { settleMove } from '../src/review.js';
import { START_FEN } from '../src/chess.js';

test('the bar only goes forward, is not full before the end, and leaves out what cost nothing', () => {
  const shares = [], load = new Workload((share) => shares.push(share));
  const looks = [1, 2, 3, 4].map(() => load.add(LOOK_COST)), moves = [1, 2].map(() => load.add(MOVE_GUESS));
  load.add(CARE_COST)(0);
  assert.equal(shares.length, 0);
  looks.forEach((isOver) => isOver());
  const more = [1, 2, 3, 4].map(() => load.add(CARE_COST)); // more than was expected
  moves.forEach((isOver) => isOver(JUDGE_COST)); more.forEach((isOver) => isOver());
  assert.ok(shares.length > 4 && shares.every((share, i) => share > (shares[i - 1] ?? 0) && share < 1));
  assert.equal(load.left, 0);
});

test('a spare job keeps two workers free, and starts at once when somebody waits for it', async (t) => {
  const made = [], { Worker, createObjectURL } = { Worker: globalThis.Worker, createObjectURL: URL.createObjectURL };
  t.after(() => { globalThis.Worker = Worker; URL.createObjectURL = createObjectURL; });
  URL.createObjectURL = () => 'blob:';
  globalThis.Worker = class { constructor() { made.push(this); this.jobs = []; } postMessage(job) { this.jobs.push(job.name); } };
  const brain = new Brain(''), started = () => made.flatMap((worker) => worker.jobs);
  while (brain.workers.length < 3) brain.addWorker();
  while (brain.workers.length > 3) brain.workers.pop();
  const late = { name: 'late' };
  brain.run({ name: 'spare' }, false, true); brain.run(late, false, true);
  assert.deepEqual(started(), ['spare']);
  brain.run({ name: 'look' }); brain.run({ name: 'play' }, true);
  assert.deepEqual(started().sort(), ['look', 'play', 'spare']);
  brain.hurry(late);
  brain.workers.find((slot) => slot.job.request.name === 'look').worker.onmessage({ data: { result: 1 } });
  assert.ok(started().includes('late'));
});

test('a move that costs something gets the longer look on both sides of it, any other does not', async () => {
  const asked = [], game = { startFen: START_FEN, moves: ['f2f3', 'e7e5', 'g2g4'] }, view = (score, pv) => ({ score, pv });
  const look = async (ply, isLong) => { asked.push(`${ply}${isLong ? ' long' : ''}`); return [view(20, []), view(0, []), view(-40, []), view(29999, [])][ply]; };
  const calm = await settleMove(game, 0, { look, judge: async () => ({ verdict: 'good', loss: 1 }) });
  assert.deepEqual(asked.splice(0), ['0', '1']); assert.equal(calm.review.verdict, 'good');
  await settleMove(game, 2, { look, judge: async () => ({ verdict: 'blunder', loss: 80 }) });
  assert.deepEqual(asked, ['2', '3', '2 long', '3 long']);
});
