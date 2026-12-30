// What Pon the coach and the rival feel about the last move. Both come from the same moment, so they react as
// opposites. It only uses what the player can see, unless the coach may talk: a face must not say what the coach won't.
import { POINTS, countMaterial, exchangeGain } from './coach.js';
import { PAWN, QUEEN, moveTo, movePromo, isCastle } from './chess.js';

const feel = (coach, rival, power = 1) => ({ coach: { mood: coach, power }, rival: { mood: rival, power } });
// Moods that mean the same, so a face doesn't repeat itself move after move.
const VARIANTS = { calm: ['calm', 'hum'], proud: ['proud', 'wink'], greedy: ['greedy', 'feast'] };
const RIVAL_VARIANTS = { greedy: ['greedy', 'gloat'], calm: ['calm', 'side'] };
const REAL_GAIN = 3; // in points
const powerOf = (points) => (points >= 5 ? 3 : points >= 3 ? 2 : 1);

// Points `side` won in the captures on one square that end with the last move. In a trade they cancel out.
export function lastExchange(pos, side) {
  let points = 0, i = pos.ply - 1, mover = pos.turn ^ 1;
  const square = i < 0 ? -1 : moveTo(pos.undoMove[i]);
  for (; i >= 0 && pos.undoCaptured[i] && moveTo(pos.undoMove[i]) === square; i--, mover ^= 1) points += POINTS[pos.undoCaptured[i] & 7] * (mover === side ? 1 : -1);
  return points;
}

// What the other side wins by taking back on the square of the last move. A piece that was a pawn a moment ago costs only the pawn.
function takenBack(pos) {
  const m = pos.undoMove[pos.ply - 1], gain = exchangeGain(pos, moveTo(m)), promoted = movePromo(m);
  return promoted && gain > 0 ? Math.max(0, gain - POINTS[promoted] + POINTS[PAWN]) : gain;
}

const lastTaken = (pos) => (pos.ply ? pos.undoCaptured[pos.ply - 1] & 7 : 0);
// Did the last move win a piece for real? In a trade both sides lose about the same.
const isRealGain = (pos) => lastTaken(pos) > 0 && lastExchange(pos, pos.turn ^ 1) - takenBack(pos) >= REAL_GAIN;
export const isQueenLost = (pos) => lastTaken(pos) === QUEEN && isRealGain(pos);

// Is the last capture worth a battle of its own? A piece that is really lost is, and so is a queen, but not the move that only takes back for her.
export function isImportantCapture(pos) {
  const isTakingBack = pos.ply > 1 && pos.undoCaptured[pos.ply - 2] > 0 && moveTo(pos.undoMove[pos.ply - 2]) === moveTo(pos.undoMove[pos.ply - 1]);
  return isRealGain(pos) || lastTaken(pos) === QUEEN && !isTakingBack;
}

function afterMine(pos, verdict) {
  const taken = POINTS[pos.undoCaptured[pos.ply - 1] & 7], isPromotion = movePromo(pos.undoMove[pos.ply - 1]) > 0;
  const seen = taken ? feel('greedy', taken >= 9 ? 'stunned' : taken >= 3 ? 'teary' : 'wince', powerOf(taken))
    : isPromotion ? feel('greedy', 'stunned', 3) : isCastle(pos.undoMove[pos.ply - 1]) ? feel('grin', 'side', 2) : pos.inCheck() ? feel('proud', 'sweat', 2) : feel('calm', 'think');
  if (['brilliant', 'great'].includes(verdict)) return feel('spark', 'stunned', 3);
  if (['mistake', 'blunder'].includes(verdict)) return feel('shock', verdict === 'blunder' ? 'gloat' : 'smug', 3);
  if (['slip', 'missed'].includes(verdict)) return feel('side', 'smug');
  if (verdict === 'hard') return feel('think', 'calm');
  if (['best', 'good'].includes(verdict) && !taken && !isPromotion && !isCastle(pos.undoMove[pos.ply - 1])) return feel('proud', pos.inCheck() ? 'sweat' : 'side');
  return seen;
}

function afterTheirs(pos, side, knowsMore) {
  if (pos.undoCaptured[pos.ply - 1]) {
    // A piece that can be won back right away is a trade, not a loss.
    const cost = -lastExchange(pos, side) - (knowsMore ? takenBack(pos) : 0);
    if (cost <= 0) return feel('hum', 'side');
    return feel(cost >= 6 ? 'dizzy' : cost >= 3 ? 'teary' : 'wince', 'greedy', powerOf(cost));
  }
  if (isCastle(pos.undoMove[pos.ply - 1])) return feel('hum', 'gloat', 2);
  return pos.inCheck() ? feel('gulp', 'smug', 2) : null;
}

// The mood between the moves follows the pieces on the board, which everyone can count.
function standing(pos, side) {
  if (pos.inCheck()) return feel('gulp', 'smug');
  const total = countMaterial(pos), lead = total[side] - total[side ^ 1];
  return lead >= 3 ? feel('cool', 'sweat') : lead <= -3 ? feel('nervous', 'smug') : feel('calm', 'calm');
}

// `verdict`: what the coach thinks of the player's last move, if known. `coach`: 'full', 'marks' or 'off'.
// `isSettled`: the reaction to the last move is over.
export function feelingsOf({ pos, side, coach, verdict, isSettled }) {
  const end = pos.outcome();
  if (end) return end.winner === null ? feel('think', 'calm') : end.winner === side ? feel('win', 'meltdown', 3) : feel('lose', 'gloat', 3);
  const isMine = pos.turn !== side && pos.ply > 0;
  const mine = isMine && afterMine(pos, coach === 'off' ? undefined : verdict);
  const now = isMine ? { coach: mine.coach, rival: (coach === 'full' ? mine : afterMine(pos)).rival } : (!isSettled && pos.ply > 0 && afterTheirs(pos, side, coach !== 'off')) || standing(pos, side);
  const vary = (face, variants) => { const list = variants[face.mood]; return list ? { ...face, mood: list[(pos.ply >> 1) % list.length] } : face; };
  return { coach: vary(now.coach, VARIANTS), rival: vary(now.rival, RIVAL_VARIANTS) };
}
