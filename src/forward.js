// Plays a stretch of a game on the board, one move at a time and slowly enough to read, so the player arrives
// knowing what led up to the moment. The last moves before the stop are the slowest.
const SLOW_MOVES = 3, SLOW_MS = 1400, STEADY_MS = 900, QUICKEST_MS = 600, STEADY_TOTAL_MS = 9000;

// The stops on the way from one move number to a later one: [{ at, ms }].
// No move is ever left out. A long stretch goes a little quicker, but never too quick to follow; "Skip ahead" is for the rest.
export function planForward(from, to, slowMoves = SLOW_MOVES) {
  const slowFrom = Math.max(from, to - slowMoves), steps = [];
  const steady = Math.max(QUICKEST_MS, Math.min(STEADY_MS, STEADY_TOTAL_MS / (slowFrom - from)));
  for (let at = from + 1; at <= to; at++) steps.push({ at, ms: at > slowFrom ? SLOW_MS : steady });
  return steps;
}

export class Forward {
  // onStep(at) runs for every stop, onDone() once at the end, `hold` milliseconds after the last stop.
  constructor({ from, to, slowMoves, hold = 0, onStep, onDone }) {
    Object.assign(this, { to, hold, onStep, onDone, steps: planForward(from, to, slowMoves) });
    this.next();
  }

  next() {
    const step = this.steps.shift();
    if (!step) { this.timer = setTimeout(this.onDone, this.hold); return; }
    this.timer = setTimeout(() => { this.onStep(step.at); this.next(); }, step.ms);
  }

  stop() { clearTimeout(this.timer); }
  finish() { this.stop(); this.onStep(this.to); this.onDone(); }
}
