import test from 'node:test';
import assert from 'node:assert/strict';
import { Sound, CLASSIC_SOUNDS } from '../src/sound.js';
import { CLIPS } from '../src/sound-clips.js';
import { WOOD_SOUNDS, barFor } from '../src/wood-sounds.js';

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
  createOscillator() { return node(); } createGain() { return node(); } createBufferSource() { return { ...node(), playbackRate: {}, connect: (to) => to, start: () => { this.started++; }, stop() {} }; } createBiquadFilter() { return node(); }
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

test('every recorded sound uses clips and notes that exist, and notes stay near a recorded one', () => {
  for (const name of Object.keys(CLASSIC_SOUNDS)) assert.ok(WOOD_SOUNDS[name], `no recording for ${name}`);
  for (const [name, hits] of Object.entries(WOOD_SOUNDS)) {
    assert.equal(hits[0][0], 0, `${name} starts late`);
    for (const [, what] of hits) for (const one of [what].flat()) {
      if (CLIPS[one]) continue;
      const { clip, speed } = barFor(one);
      assert.ok(CLIPS[clip], `${name}: ${one}`); assert.ok(speed >= 0.45 && speed <= 2, `${name}: ${one} is too far from a recorded note`);
    }
  }
  assert.deepEqual(barFor('C5'), { clip: 'bar5', speed: 1 });
});

test('recordings are played once they are read, and the simple sounds until then or when that fails', async () => {
  const sound = setUp('fine'), tape = new Float32Array(8000);
  tape[800] = 0.8;
  globalThis.OfflineAudioContext = class { decodeAudioData(_, done) { done({ sampleRate: 8000, getChannelData: () => tape }); } };
  sound.unlock(); await settle();
  await sound.load('');
  assert.equal(sound.tape.start, 0.1);
  sound.play('right');
  assert.equal(made[0].started, WOOD_SOUNDS.right.length);
  globalThis.OfflineAudioContext = class { decodeAudioData(_, done, fail) { fail(new Error('cannot read this')); } };
  await sound.load('');
  assert.equal(sound.tape, null);
  clock += 1000; sound.play('right');
  assert.equal(made[0].started, WOOD_SOUNDS.right.length + CLASSIC_SOUNDS.right.notes.length);
});

test('the same move sound never comes twice in a row', () => {
  const sound = setUp('fine');
  let last = null;
  for (let i = 0; i < 50; i++) { const now = sound.pick(['a', 'b', 'c']); assert.notEqual(now, last); last = now; }
});
