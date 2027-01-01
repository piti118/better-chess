// Keeps an estimate of how strong the player is, and picks an opponent that feels the way they asked for.
// Ratings are this app's own scale, not chess.com or FIDE points.

// Winning chances (0..100) for a centipawn score; the curve Lichess published from real games.
export const winChance = (score) => 100 / (1 + Math.exp(-0.00368208 * Math.max(-1500, Math.min(1500, score))));
// Winning chances given away by a move: score before and after, both from the mover's side.
export const moveLoss = (before, after) => Math.max(0, winChance(before) - winChance(after));

// The scale itself: rating and average loss per move for the first version of the opponent at skill 0.0, 0.1, ... 1.0
// (60 games per step; the loss figures are lightly smoothed because neighbours were within the noise). People's levels
// are read from it, so these stay as they are.
export const YARDSTICK_RATINGS = [0, 120, 254, 324, 407, 527, 654, 1006, 1266, 1449, 1655];
export const SKILL_LOSSES = [7.9, 7.5, 5.5, 4.7, 4.4, 4.1, 3.2, 2.3, 1.6, 1.3, 0.9];
// What today's opponent is worth on that scale at each step, measured with tools/calibrate.js and smoothed.
export const SKILL_RATINGS = [0, 205, 320, 407, 498, 590, 750, 1065, 1330, 1490, 1690];
export const MIN_RATING = 0, MAX_RATING = YARDSTICK_RATINGS.at(-1);

// How often the player should win at each feel, turned into a rating gap by the usual Elo formula.
const gapFor = (winRate) => 400 * Math.log10(winRate / (1 - winRate));
export const FEELS = {
  gentle: { name: 'Gentle', note: 'For your first games', gap: Infinity },
  easy: { name: 'Easy', note: 'You win about 8 in 10', gap: gapFor(0.8) },
  challenging: { name: 'Challenging', note: 'An even match for you', gap: 0 },
  hard: { name: 'Hard', note: 'You win about 1 in 4', gap: gapFor(0.25) },
};
export const STARTS = {
  new: { name: "I've played a little", rating: 100 },
  some: { name: 'I know the rules', rating: 350 },
  regular: { name: 'I play regularly', rating: 900 },
};

const clamp = (x, low, high) => Math.min(high, Math.max(low, x));

// Linear interpolation along a table that rises (or falls) with skill.
export function lookUp(from, to, x) {
  const rising = from.at(-1) > from[0];
  for (let i = 1; i < from.length; i++) {
    const [a, b] = [from[i - 1], from[i]];
    if (rising ? x <= b : x >= b) return to[i - 1] + (to[i] - to[i - 1]) * clamp((x - a) / (b - a || 1), 0, 1);
  }
  return to.at(-1);
}
const SKILLS = SKILL_RATINGS.map((_, i) => i / 10);

export const skillForRating = (rating) => lookUp(SKILL_RATINGS, SKILLS, rating);
export const ratingForSkill = (skill) => lookUp(SKILLS, SKILL_RATINGS, skill);
const ratingForLoss = (loss) => lookUp(SKILL_LOSSES, YARDSTICK_RATINGS, loss);

// Someone who has just learned the moves picks from Gentle to Challenging, everyone else from Easy to Hard.
const GENTLE_BELOW = 200;
export const feelsFor = (player, hasLesson, feel) => (feel === 'gentle' || (hasLesson && player.rating < GENTLE_BELOW) ? ['gentle', 'easy', 'challenging'] : ['easy', 'challenging', 'hard']);
export const opponentRating = (player, feel) => Math.round(clamp(player.rating - FEELS[feel].gap, MIN_RATING, MAX_RATING));

// `spread` says how unsure the estimate still is, in rating points.
export const newPlayer = (rating, spread) => ({ rating, spread, games: 0, history: [] });
export const START_SPREAD = 350;

const SCALE = Math.LN10 / 400, MIN_SPREAD = 80, DRIFT = 30, QUALITY_NOISE = 400;
export const winRate = (rating, opponent) => 1 / (1 + 10 ** ((opponent - rating) / 400));

// The Glicko idea: an unsure estimate moves a lot, a settled one a little. How well the moves were played
// counts as a second, rougher measurement, so one lucky win does not swing it.
export function updatePlayer(player, { result, opponent, averageLoss, moves }) {
  const expected = winRate(player.rating, opponent);
  let variance = 1 / (1 / (player.spread ** 2 + DRIFT ** 2) + SCALE ** 2 * expected * (1 - expected));
  let rating = player.rating + SCALE * variance * (result - expected);
  if (moves >= 10 && averageLoss !== undefined) {
    const trust = variance / (variance + QUALITY_NOISE ** 2);
    rating += trust * (ratingForLoss(averageLoss) - rating);
    variance *= 1 - trust;
  }
  rating = Math.round(clamp(rating, MIN_RATING, MAX_RATING));
  return { rating, spread: Math.max(MIN_SPREAD, Math.sqrt(variance)), games: player.games + 1, history: [...player.history, rating].slice(-200) };
}

// How strong someone is while the coach holds their hand. It is never shown: it only finds them a fair opponent for such
// games, so that `player` can mean what they do alone. It starts from their own level, less sure, because nobody knows
// yet how much the help is worth to them.
const HELP_SPREAD = 200;
export function updateHelped(player, helped, game) {
  const { rating, spread, games } = updatePlayer({ history: [], ...(helped ?? { rating: player.rating, spread: Math.max(player.spread, HELP_SPREAD), games: 0 }) }, game);
  return { rating, spread, games };
}
// When someone gets better alone, they are better with help too.
export const moveHelped = (helped, change) => helped && { ...helped, rating: clamp(helped.rating + change, MIN_RATING, MAX_RATING) };
// The estimate that the next opponent is picked with.
export const matchedPlayer = ({ coach, player, helped }) => (coach === 'full' && helped) || player;
