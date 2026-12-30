// Keeps the screen on while someone is at a board or waits for the coach, so a phone doesn't lock in the middle of it.
// Browsers may refuse (Low Power Mode, older iPhones). Then the phone locks as usual, and the next touch asks again.
export const FORGOTTEN_MS = 5 * 60 * 1000; // a phone left alone this long may lock

export class Awake {
  // `isNeeded()` says whether the screen that is open should stay on.
  constructor({ wakeLock, isNeeded, isVisible, clock = Date.now, later = (run, ms) => setTimeout(run, ms), cancel = (timer) => clearTimeout(timer) }) {
    Object.assign(this, { wakeLock, isNeeded, isVisible, clock, later, cancel, lock: null, isAsking: false, timer: null, touchedAt: clock() });
  }

  touch() { this.touchedAt = this.clock(); this.update(); }

  get isWanted() { return this.isVisible() && this.clock() - this.touchedAt < FORGOTTEN_MS && Boolean(this.isNeeded()); }

  async update() {
    if (!this.wakeLock) return;
    this.cancel(this.timer);
    if (!this.isWanted) return this.letGo();
    this.timer = this.later(() => this.update(), FORGOTTEN_MS - (this.clock() - this.touchedAt));
    if (this.isAsking || this.lock && !this.lock.released) return;
    this.isAsking = true;
    try { this.lock = await this.wakeLock.request('screen'); } catch { this.lock = null; }
    this.isAsking = false;
    if (!this.isWanted) this.letGo(); // things changed while the browser was thinking
  }

  letGo() {
    const { lock } = this;
    this.lock = null;
    lock?.release().catch(() => {});
  }
}
