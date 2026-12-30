import test from 'node:test';
import assert from 'node:assert/strict';
import { Sound, CLASSIC_SOUNDS } from '../src/sound.js';

// Just enough of Web Audio. `mode`: 'fine', 'asleep' never starts, 'frozen' says it runs while its clock stands still.
let mode, made, clock;
const node = () => new Proxy({}, { get: (_, key) => (key === 'connect' ? (to) => to : key === 'start' ? () => { made.at(-1).started++; } : ['frequency', 'gain', 'Q'].includes(key) ? { setValueAtTime() {}, exponentialRampToValueAtTime() {} } : () => {}), set: () => true });
class FakeContext {
  constructor() { Object.assign(this, { state: 'suspended', started: 0, isClosed: false, sampleRate: 8000, mode, born: clock }); made.push(this); }
  get currentTime() { return this.state === 'running' && this.mode !== 'frozen' ? (clock - this.born + 1) / 1000 : 0; }
  resume() { if (this.mode === 'asleep') return new Promise(() => {}); this.state = 'running'; return Promise.resolve(); }
  suspend() { this.state = 'suspended'; return Promise.resolve(); }
  close() { this.isClosed = true; return Promise.resolve(); }
  createBuffer(_, length) { return { getChannelData: () => new Float32Array(length) }; }
  createOscillator() { return node(); } createGain() { return node(); } createBufferSource() { return node(); } createBiquadFilter() { return node(); }
}
globalThis.AudioContext = FakeContext;
function setUp(kind) { mode = kind; made = []; clock = 1000; return new Sound(() => true, () => CLASSIC_SOUNDS, () => clock); }
const settle = () => new Promise((resolve) => setImmediate(resolve));

test('the sound of the very first tap is heard, once the audio has started', async () => {
  const sound = setUp('fine');
  FakeContext.prototype.resume = function () { return Promise.resolve().then(() => { this.state = 'running'; }); };
  sound.unlock(); sound.play('right');
  assert.equal(made[0].started, 0);
  await settle();
  assert.equal(made[0].started, 2);
  FakeContext.prototype.resume = function () { if (this.mode === 'asleep') return new Promise(() => {}); this.state = 'running'; return Promise.resolve(); };
});

test('audio that never starts, or stands still, is replaced on a later tap', () => {
  for (const kind of ['asleep', 'frozen']) {
    const sound = setUp(kind);
    sound.unlock(); clock += 100; sound.unlock();
    assert.equal(made.length, 1, 'one tap is several events');
    mode = 'fine'; clock += 2000; sound.unlock();
    assert.equal(made.length, 2, kind); assert.ok(made[0].isClosed); assert.ok(sound.isRunning);
  }
});

test('audio that works is kept', () => {
  const sound = setUp('fine');
  for (let i = 0; i < 20; i++) { sound.unlock(); clock += 700; }
  assert.equal(made.length, 1);
});

test('it sleeps in the background, wakes up after, and an old sound is not played late', async () => {
  const sound = setUp('fine');
  sound.unlock(); await settle(); sound.sleep();
  assert.ok(!sound.isRunning);
  sound.play('right'); clock += 60000;
  sound.wake(); await settle();
  assert.ok(sound.isRunning); assert.equal(made.length, 1); assert.equal(made[0].started, 0);
});
