// How fast moves play by themselves. Every stretch of moves that plays on its own asks here how long a step takes, so one
// choice of the player holds everywhere. No speed leaves a move out.
export const SPEEDS = { slow: 'Slow', normal: 'Normal', fast: 'Fast' };
export const DEFAULT_SPEED = 'normal';
const SLOWER = 0.6, FASTER = 2, READ_MS = 42;
// Even at Fast a piece has arrived before the next one leaves, and there is time to see the words.
const LEAST_MS = 400, GLANCE_MS = 200, SKIM_MS = 25;

let speedNow = () => DEFAULT_SPEED;
// Tells where the player's choice is kept. It is read again for every step, so a change holds at once.
export function readSpeedFrom(read) { speedNow = read; }

// How many milliseconds a step takes that is `ms` long at Normal. `words` stand beside the board until the next step.
export function paced(ms, words = '', speed = speedNow()) {
  const normal = ms + READ_MS * words.length;
  if (speed === 'slow') return normal / SLOWER;
  return speed === 'fast' ? Math.max(LEAST_MS, normal / FASTER, GLANCE_MS + SKIM_MS * words.length) : normal;
}

export function nextSpeed(speed) {
  const names = Object.keys(SPEEDS);
  return names[(names.indexOf(speed) + 1) % names.length];
}
