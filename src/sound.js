// Plays the recorded sounds. Until they are ready, or where a browser can't read them, it makes simpler ones on the spot.
import { CLIPS } from './sound-clips.js';
import { WOOD_SOUNDS, barFor } from './wood-sounds.js';

const MIN_GAP_MS = 70; // keeps fast scrubbing from turning into noise

// The sounds of the Classic look. Each note: [start in seconds, frequency, length, loudness, wave, frequency it slides to].
const TUNES = {
  check: [[0, 660, 0.12, 0.16, 'triangle'], [0.09, 880, 0.16, 0.16, 'triangle']],
  right: [[0, 523, 0.14, 0.15, 'triangle'], [0.1, 784, 0.24, 0.15, 'triangle']],
  wrong: [[0, 247, 0.16, 0.16, 'triangle'], [0.12, 196, 0.26, 0.16, 'triangle']],
  win: [[0, 523, 0.16, 0.15, 'triangle'], [0.12, 659, 0.16, 0.15, 'triangle'], [0.24, 784, 0.16, 0.15, 'triangle'], [0.36, 1047, 0.5, 0.17, 'triangle']],
  lose: [[0, 392, 0.22, 0.14, 'triangle'], [0.18, 330, 0.22, 0.14, 'triangle'], [0.36, 262, 0.5, 0.14, 'triangle']],
  // The checkmate scene, one sound for each step.
  beam: [[0, 220, 0.26, 0.12, 'sawtooth', 1320]],
  shut: [[0, 420, 0.07, 0.12, 'square', 210]],
  slam: [[0, 120, 0.42, 0.5, 'sine', 38]],
  fall: [[0, 160, 0.2, 0.3, 'sine', 60]],
  triumph: [[0, 523, 0.7, 0.13, 'triangle'], [0, 659, 0.7, 0.11, 'triangle'], [0, 784, 0.7, 0.11, 'triangle'], [0.22, 1047, 0.9, 0.16, 'triangle'], [0.22, 1319, 0.9, 0.09, 'triangle']],
  defeat: [[0, 147, 1.1, 0.2, 'triangle'], [0, 175, 1.1, 0.14, 'triangle'], [0, 220, 1.1, 0.12, 'triangle'], [0.3, 73, 1, 0.25, 'sine']],
  // Castling and a lost queen.
  dash: [[0, 300, 0.16, 0.06, 'triangle', 480]],
  leap: [[0, 300, 0.36, 0.08, 'triangle', 760]],
  castled: [[0, 392, 0.14, 0.12, 'triangle'], [0.12, 587, 0.36, 0.13, 'triangle']],
  launch: [[0, 300, 0.7, 0.08, 'triangle', 1500]],
  twinkle: [[0, 1568, 0.1, 0.08, 'triangle'], [0.08, 2093, 0.36, 0.09, 'triangle']],
  // A battle.
  bonk: [[0, 560, 0.2, 0.28, 'triangle', 300], [0.16, 260, 0.12, 0.12, 'triangle', 400]],
  promotion: [[0, 523, 0.1, 0.13, 'triangle'], [0.07, 784, 0.1, 0.13, 'triangle'], [0.14, 1047, 0.3, 0.15, 'triangle']],
  draw: [[0, 440, 0.2, 0.14, 'triangle'], [0.16, 440, 0.34, 0.14, 'triangle']],
};
// Wooden knocks: [start, pitch of the body, loudness].
const KNOCKS = { move: [[0, 190, 0.5]], capture: [[0, 260, 0.6], [0.055, 150, 0.6]], check: [[0, 190, 0.45]], slam: [[0, 110, 1], [0.03, 80, 0.9]], stomp: [[0, 130, 0.7]], bonk: [[0, 240, 0.8]], hop: [[0, 260, 0.25]], poke: [[0, 420, 0.7]], knock: [[0, 300, 0.8], [0.09, 380, 0.5]], crash: [[0, 160, 0.9], [0.05, 230, 0.7]], whirl: [[0, 340, 0.2], [0.1, 380, 0.2], [0.2, 420, 0.2]], slap: [[0, 520, 0.8]], boop: [[0, 330, 0.4]], castled: [[0, 110, 0.8]], fall: [[0, 150, 0.7], [0.12, 130, 0.35]] };
export const CLASSIC_SOUNDS = Object.fromEntries(Object.keys({ ...TUNES, ...KNOCKS }).map((name) => [name, { notes: TUNES[name], knocks: KNOCKS[name] }]));

const WAKE_MS = 500; // a context that hasn't started this long after a tap won't start any more
const TAPE_RATE = 44100, TAPE_CLICK = 0.25; // the recordings open with a click, and every place is counted from it
const LATE_MS = 400; // a sound that had to wait for the context is still welcome this much later
export class Sound {
  // `sounds` gives the set to play from, so it can change with the look. `clock` is in milliseconds.
  constructor(isOn, sounds, clock = () => performance.now()) { Object.assign(this, { isOn, sounds, clock, context: null, last: -Infinity, waiting: null, checked: null, tape: null, lastPick: null }); }

  // Reads the recordings, base64 text of an audio file, ahead of the first tap. What is read outlives the context.
  async load(text) {
    try {
      const bytes = Uint8Array.from(atob(text), (c) => c.charCodeAt(0)), reader = new (globalThis.OfflineAudioContext ?? globalThis.webkitOfflineAudioContext)(1, 1, TAPE_RATE);
      const buffer = await new Promise((resolve, reject) => { reader.decodeAudioData(bytes.buffer, resolve, reject)?.catch(reject); }); // old Safari has no promise here
      const start = buffer.getChannelData(0).findIndex((x) => Math.abs(x) > TAPE_CLICK) / buffer.sampleRate;
      if (start >= 0) this.tape = { buffer, start };
    } catch { this.tape = null; }
  }

  // Browsers allow sound only after a tap or key press, so call this from every one.
  unlock() {
    if (!this.isOn()) return;
    if (this.isStuck()) this.drop();
    try {
      this.context ??= new (globalThis.AudioContext ?? globalThis.webkitAudioContext)();
      const { context } = this;
      this.checked ??= { at: this.clock(), time: context.currentTime };
      if (context.state !== 'running') context.resume().then(() => this.catchUp(), () => {});
    } catch { this.context = null; } // no audio on this device: stay silent
  }

  // On an iPhone, audio can come back dead from the background or a phone call: it never starts again, or it says that
  // it is running while its clock stands still (WebKit bugs 263627 and 291892). A new context is the way out.
  isStuck() {
    const { context, checked } = this;
    if (!context || !checked || this.clock() - checked.at < WAKE_MS) return false;
    const isStill = context.currentTime === checked.time;
    this.checked = null;
    return isStill;
  }
  drop() {
    this.context.close?.().catch(() => {});
    Object.assign(this, { context: null, last: -Infinity, checked: null });
  }

  // Audio that sleeps while nobody is looking comes back more reliably than audio that is cut off (WebKit bug 276687).
  sleep() { if (this.context?.state === 'running') this.context.suspend().catch(() => {}); }
  wake() { this.checked = null; if (this.context) this.unlock(); }
  get isRunning() { return this.context?.state === 'running'; }

  // The very first tap starts the context and asks for a sound at once, so that sound waits a moment.
  catchUp() {
    const { waiting } = this;
    this.waiting = null;
    if (waiting && this.clock() - waiting.at < LATE_MS) this.play(waiting.name);
  }

  play(name) {
    const { context } = this;
    if (!context || !this.isOn()) return;
    if (context.state !== 'running') { this.waiting = { name, at: this.clock() }; return; }
    const now = context.currentTime, { notes = [], knocks = [], brushes = [] } = this.sounds()[name];
    if (knocks.length && this.clock() - this.last < MIN_GAP_MS) return; // not the audio clock, which can lag on a busy phone
    this.last = this.clock();
    if (this.tape && WOOD_SOUNDS[name]) { for (const [at, what, loud, speed] of WOOD_SOUNDS[name]) this.clip(now + at, what, loud, speed); return; }
    for (const [at, pitch, loud] of knocks) this.knock(now + at, pitch, loud);
    for (const [at, pitch, length, loud, wave, endPitch] of notes) this.tone(now + at, pitch, length, loud, wave, endPitch);
    for (const [at, length, loud, pitch, endPitch] of brushes) this.brush(now + at, length, loud, pitch, endPitch);
  }

  clip(start, what, loud, speed = 1) {
    const { context, tape } = this, { clip: name, speed: pace } = Array.isArray(what) ? { clip: this.pick(what), speed } : CLIPS[what] ? { clip: what, speed } : barFor(what);
    const voice = context.createBufferSource(), level = context.createGain(), [at, length] = CLIPS[name];
    voice.buffer = tape.buffer; voice.playbackRate.value = pace; level.gain.value = loud;
    voice.connect(level).connect(context.destination);
    voice.start(start, tape.start + at, length);
  }
  pick(names) {
    const fresh = names.filter((name) => name !== this.lastPick);
    return this.lastPick = fresh[Math.floor(Math.random() * fresh.length)];
  }

  tone(start, pitch, length, loud, wave, endPitch = pitch) {
    const { context } = this, voice = context.createOscillator(), level = context.createGain();
    voice.type = wave === 'brass' ? 'sawtooth' : wave;
    voice.frequency.setValueAtTime(pitch, start);
    voice.frequency.exponentialRampToValueAtTime(endPitch, start + length);
    level.gain.setValueAtTime(0.0001, start);
    level.gain.exponentialRampToValueAtTime(loud, start + 0.006);
    level.gain.exponentialRampToValueAtTime(0.0001, start + length);
    level.connect(context.destination);
    voice.connect(wave === 'brass' ? this.horn(level, start, pitch) : level);
    voice.start(start); voice.stop(start + length + 0.02);
  }

  // Brass opens up as it starts and then gets softer, like a horn.
  horn(target, start, pitch) {
    const filter = this.context.createBiquadFilter();
    filter.type = 'lowpass'; filter.Q.value = 1.5;
    filter.frequency.setValueAtTime(pitch * 1.5, start);
    filter.frequency.exponentialRampToValueAtTime(pitch * 6, start + 0.05);
    filter.frequency.exponentialRampToValueAtTime(pitch * 2, start + 0.4);
    filter.connect(target);
    return filter;
  }

  // Noise that slides from one pitch to another: a swish or a pen stroke.
  brush(start, length, loud, pitch, endPitch) {
    const { context } = this, air = context.createBufferSource(), filter = context.createBiquadFilter(), level = context.createGain();
    this.air ??= this.makeNoise(1, 0);
    air.buffer = this.air;
    filter.type = 'bandpass'; filter.Q.value = 1.2;
    filter.frequency.setValueAtTime(pitch, start);
    filter.frequency.exponentialRampToValueAtTime(endPitch, start + length);
    level.gain.setValueAtTime(0.0001, start);
    level.gain.exponentialRampToValueAtTime(loud, start + Math.min(0.02, length / 3));
    level.gain.exponentialRampToValueAtTime(0.0001, start + length);
    air.connect(filter).connect(level).connect(context.destination);
    air.start(start); air.stop(start + length + 0.02);
  }

  // A short burst of soft noise for the tap, and a falling tone for the wooden body.
  knock(start, pitch, loud) {
    const { context } = this;
    this.noise ??= this.makeNoise();
    const tap = context.createBufferSource(), filter = context.createBiquadFilter(), level = context.createGain();
    tap.buffer = this.noise;
    filter.type = 'bandpass'; filter.frequency.value = pitch * 9; filter.Q.value = 0.9;
    level.gain.value = loud;
    tap.connect(filter).connect(level).connect(context.destination);
    tap.start(start);
    this.tone(start, pitch, 0.09, loud * 0.7, 'sine', pitch * 0.6);
  }

  // `fade`: how fast it dies away, 0 for never.
  makeNoise(seconds = 0.04, fade = 4) {
    const { context } = this, length = Math.floor(context.sampleRate * seconds), buffer = context.createBuffer(1, length, context.sampleRate), data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length) ** fade;
    return buffer;
  }
}
