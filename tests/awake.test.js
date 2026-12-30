import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Awake, FORGOTTEN_MS } from '../src/awake.js';
import { Brain, STUCK_MS } from '../src/brain.js';
import { cleanData, emptyData, freshGame } from '../src/store.js';

const settle = () => new Promise((done) => setImmediate(done));
function phone({ refuses = false } = {}) {
  const at = { now: 0, isVisible: true, isNeeded: true, refuses, asked: 0, locks: [], timer: null };
  const wakeLock = { request: async () => {
    at.asked++;
    if (at.refuses) throw new Error('NotAllowedError');
    const lock = { released: false, release: async () => { lock.released = true; } };
    at.locks.push(lock);
    return lock;
  } };
  at.awake = new Awake({ wakeLock, isNeeded: () => at.isNeeded, isVisible: () => at.isVisible, clock: () => at.now, later: (run, ms) => (at.timer = { run, ms }), cancel: () => { at.timer = null; } });
  at.isOn = () => at.locks.some((lock) => !lock.released);
  return at;
}

test('the screen stays on at a board, with one lock, and may lock elsewhere', async () => {
  const at = phone();
  at.awake.update(); at.awake.update(); await settle(); at.awake.touch(); await settle();
  assert.ok(at.isOn()); assert.equal(at.asked, 1);
  at.isNeeded = false; at.awake.update();
  assert.ok(!at.isOn());
});

test('a forgotten phone may lock, and a touch keeps it on again', async () => {
  const at = phone();
  at.awake.update(); await settle();
  assert.equal(at.timer.ms, FORGOTTEN_MS);
  at.now = FORGOTTEN_MS; at.timer.run();
  assert.ok(!at.isOn());
  at.awake.touch(); await settle();
  assert.ok(at.isOn());
});

test('it asks again after the app was hidden, and after a refusal', async () => {
  const at = phone();
  at.awake.update(); await settle();
  at.isVisible = false; at.locks[0].released = true; at.awake.update(); await settle();
  assert.equal(at.asked, 1);
  at.isVisible = true; at.refuses = true; at.awake.update(); await settle();
  assert.ok(!at.isOn());
  at.refuses = false; at.awake.touch(); await settle();
  assert.ok(at.isOn());
});

test('a lock that arrives too late is given back, and a browser without locks is fine', async () => {
  const at = phone();
  at.awake.update(); at.isNeeded = false; await settle();
  assert.equal(at.locks.length, 1); assert.ok(!at.isOn());
  await new Awake({ wakeLock: undefined, isNeeded: () => true, isVisible: () => true }).update();
});

test('a worker that never came back from a locked phone is replaced, and its job still gets done', async (t) => {
  const made = [], { Worker, createObjectURL } = { Worker: globalThis.Worker, createObjectURL: URL.createObjectURL };
  t.after(() => { globalThis.Worker = Worker; URL.createObjectURL = createObjectURL; });
  URL.createObjectURL = () => 'blob:';
  globalThis.Worker = class { constructor() { made.push(this); this.jobs = []; } postMessage(job) { this.jobs.push(job); } terminate() { this.isGone = true; } };
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const brain = new Brain(''), slots = made.length, answer = brain.run({ kind: 'analyze' });
  brain.wake(); t.mock.timers.tick(STUCK_MS);
  assert.ok(made[0].isGone); assert.equal(made.length, slots + 1);
  const next = made.find((worker) => !worker.isGone && worker.jobs.length);
  next.onmessage({ data: { result: 7 } });
  assert.equal(await answer, 7);
  brain.wake(); t.mock.timers.tick(STUCK_MS);
  assert.equal(made.length, slots + 1, 'idle workers stay');
});

test('a half-finished review is saved, and broken parts of it are dropped', () => {
  const view = { score: 20, pv: [] }, game = freshGame({ moves: ['e2e4', 'e7e5'], result: 1, looks: { quick: { 0: view, 1: { score: 'x' }, 9: view }, long: { 2: view } } });
  const [back] = cleanData(JSON.parse(JSON.stringify({ ...emptyData(), games: [game] }))).games;
  assert.deepEqual(back.looks, { quick: { 0: view }, long: { 2: view } });
  assert.equal(cleanData({ ...emptyData(), games: [freshGame({ moves: ['e2e4'], looks: 'x' })] }).games[0].looks, null);
});
