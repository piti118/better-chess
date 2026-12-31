// How far a review is, counted by the time its steps take and not by their number. Steps that turn up on the way are
// guessed from the start, so the bar keeps moving to the end instead of standing still at it.
export const LOOK_COST = 1, CARE_COST = 3, JUDGE_COST = 0.25;
const CARE_CHANCE = 0.25; // about one move in four gets the longer look
export const MOVE_GUESS = JUDGE_COST + CARE_CHANCE * (2 * CARE_COST + JUDGE_COST);
const ALMOST = 0.98; // only the end of the review fills the bar

export class Workload {
  constructor(onShare = () => {}) { this.done = 0; this.left = 0; this.share = 0; this.onShare = onShare; }

  // Adds a step. Call the answer when it is over, with what it really cost if that was only a guess.
  add(cost) {
    this.left += cost;
    return (real = cost) => { this.left -= cost; this.done += real; if (real) this.tell(); };
  }

  // Never goes back, also when more turns up than expected.
  tell() {
    const share = Math.min(ALMOST, this.done / (this.done + Math.max(0, this.left)));
    if (share > this.share) this.onShare(this.share = share);
  }
}
