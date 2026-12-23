// Plays a stretch of a game on the board: quickly at first, then slowly for the last moves, so the player
// arrives knowing what led up to the moment.
const SLOW_MOVES = 3, SLOW_MS = 700, FAST_MS = 220, FASTEST_MS = 90, FAST_TOTAL_MS = 2000;

// The stops on the way from one move number to a later one: [{ at, ms, isFast }].
// However long the gap, the fast part takes about two seconds; long gaps show every few moves.
export function planForward(from, to, slowMoves = SLOW_MOVES) {
  const fastEnd = Math.max(from, to - slowMoves), fastMoves = fastEnd - from, steps = [];
  const stride = Math.ceil((fastMoves * FASTEST_MS) / FAST_TOTAL_MS), ms = Math.min(FAST_MS, Math.max(FASTEST_MS, FAST_TOTAL_MS / fastMoves));
  for (let at = from; at < fastEnd;) { at = Math.min(fastEnd, at + stride); steps.push({ at, ms, isFast: true }); }
  for (let at = fastEnd + 1; at <= to; at++) steps.push({ at, ms: SLOW_MS, isFast: false });
  return steps;
}

export class Forward {
  // onStep(at, isFast) runs for every stop, onDone() once at the end, `hold` milliseconds after the last stop.
  constructor({ from, to, slowMoves, hold = 0, onStep, onDone }) {
    Object.assign(this, { to, hold, onStep, onDone, steps: planForward(from, to, slowMoves) });
    this.next();
  }

  next() {
    const step = this.steps.shift();
    if (!step) { this.timer = setTimeout(this.onDone, this.hold); return; }
    this.timer = setTimeout(() => { this.onStep(step.at, step.isFast); this.next(); }, step.ms);
  }

  stop() { clearTimeout(this.timer); }
  finish() { this.stop(); this.onStep(this.to, false); this.onDone(); }
}
