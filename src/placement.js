// The placement test. It knows how often each strength solves each position, so every answer shifts the odds
// between strengths. The next position is always the one that would tell the most.
import { POSITIONS } from './placement-positions.js';
import { YARDSTICK_RATINGS } from './player.js';

export const PLACEMENT_LENGTH = 10;
const PRIOR_MEAN = 450, PRIOR_SPREAD = 450;
const LUCK = 0.05, OVERSIGHT = 0.1; // people guess right and slip up more than the measurements say
const MIN_TEST_SPREAD = 180; // solving positions is not the same as playing games, so stay a little unsure

const solveOdds = (position, step) => LUCK + (1 - LUCK - OVERSIGHT) * (position.odds[step] / 100);

export class Placement {
  constructor(positions = POSITIONS) {
    this.left = [...positions]; this.answered = [];
    this.belief = normalize(YARDSTICK_RATINGS.map((rating) => Math.exp(-((rating - PRIOR_MEAN) ** 2) / (2 * PRIOR_SPREAD ** 2))));
    this.current = this.pickNext();
  }

  get done() { return this.answered.length >= PLACEMENT_LENGTH || !this.current; }

  // Choose the position whose answer is expected to leave the least doubt.
  pickNext() {
    let best = null, least = Infinity;
    for (const position of this.left) {
      const right = this.belief.map((b, i) => b * solveOdds(position, i)), wrong = this.belief.map((b, i) => b * (1 - solveOdds(position, i)));
      const doubt = sum(right) * entropy(normalize(right)) + sum(wrong) * entropy(normalize(wrong));
      if (doubt < least) { least = doubt; best = position; }
    }
    return best;
  }

  // `uci` is the move played, or null for "I don't know".
  answer(uci) {
    const position = this.current, solved = uci !== null && position.answers.includes(uci);
    this.belief = normalize(this.belief.map((b, i) => b * (solved ? solveOdds(position, i) : 1 - solveOdds(position, i))));
    this.answered.push({ position, uci, solved });
    this.left = this.left.filter((p) => p !== position);
    this.current = this.pickNext();
    return solved;
  }

  result() {
    const rating = sum(this.belief.map((b, i) => b * YARDSTICK_RATINGS[i]));
    const variance = sum(this.belief.map((b, i) => b * (YARDSTICK_RATINGS[i] - rating) ** 2));
    return { rating: Math.round(rating), spread: Math.max(MIN_TEST_SPREAD, Math.sqrt(variance)) };
  }
}

const sum = (list) => list.reduce((a, b) => a + b, 0);
function normalize(list) { const total = sum(list); return list.map((x) => x / total); }
const entropy = (list) => -sum(list.map((p) => (p > 0 ? p * Math.log(p) : 0)));
