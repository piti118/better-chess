// How the game stands, in plain words, read off the pieces and the rules alone. No engine and no opinion, so it gives
// nothing away and is the same for every coach setting. What the coach adds to it comes from judgeCount in judge.js.
import { PAWN, KNIGHT, BISHOP, ROOK, QUEEN, KING, ALL_SQUARES } from './chess.js';
import { POINTS, capital, countMaterial, countPieces, explainEnd, listPieces } from './coach.js';

const HARD_LEAD = 3, FEW_PIECES = 2; // without pawns, a lead up to this is often not enough once each side has this few pieces
const LAST_MOVES = 20; // from here on, say that the fifty moves are running out

const pointsOf = (counts) => counts.reduce((sum, n, type) => sum + n * POINTS[type], 0);
const sizeOf = (counts) => counts.slice(KNIGHT, KING).reduce((a, b) => a + b, 0);
const more = (a, b) => a.map((n, type) => Math.max(0, n - b[type]));

function hasBothBishops(pos, side) {
  const colors = ALL_SQUARES.filter((s) => pos.board[s] === (BISHOP | side << 3)).map((s) => ((s >> 4) + s) & 1);
  return new Set(colors).size === 2;
}

// Are there pieces that can checkmate a lone king, without a pawn that becomes a queen first?
function canCheckmate(pos, side) {
  const counts = countPieces(pos, side);
  return Boolean(counts[QUEEN] || counts[ROOK] || hasBothBishops(pos, side) || counts[BISHOP] && counts[KNIGHT] || counts[KNIGHT] > 2);
}

// What each side has that the other doesn't, for the pictures. `words` says the same for someone who can't see them.
function extraPieces(mine, theirs) {
  const yours = more(mine, theirs), others = more(theirs, mine), has = [['you have', listPieces(yours)], ['they have', listPieces(others)]].filter(([, list]) => list);
  return has.length ? { yours, theirs: others, words: `${capital(has.map(([who, list]) => `${who} ${list} more`).join(', and '))}.` } : null;
}

// The two ways a won game runs out, said while there is still time, or null.
export function drawNear(pos) {
  if (pos.repetitions()) return { title: 'Same position again', text: "Once more, and it's a draw." };
  const left = Math.ceil((100 - pos.half) / 2);
  return left <= LAST_MOVES ? { title: 'A draw is getting close', text: `${left} ${left === 1 ? 'move' : 'moves'} left to take a piece or move a pawn.` } : null;
}

// { title, text, extra, isHard }: a short title, and one short line or the extra pieces, because it lies on top of the board.
// `isHard`: a lead is known not to be enough.
export function standing(pos, side) {
  if (pos.outcome()) { const { title, text } = explainEnd(pos, side); return { title, text: title === 'A draw' ? text : '' }; } // the reason for the others is beside the board
  const mine = countPieces(pos, side), theirs = countPieces(pos, side ^ 1), total = countMaterial(pos), lead = total[side] - total[side ^ 1];
  const canWin = canCheckmate(pos, side) || mine[PAWN] > 0, canLose = canCheckmate(pos, side ^ 1) || theirs[PAWN] > 0;
  const near = drawNear(pos);
  if (near) return near;
  if (!canWin && !canLose) return { title: 'Heading for a draw', text: 'Too few pieces left to checkmate.' };
  if (!canWin) {
    const pieces = capital(listPieces(mine.slice(0, KING))), isOne = sizeOf(mine) === 1;
    return { title: 'A draw is still possible', text: sizeOf(mine) ? `${pieces} alone almost never ${isOne ? 'checkmates' : 'checkmate'}.` : "A king alone can't checkmate." };
  }
  const [strong, weak] = lead > 0 ? [mine, theirs] : [theirs, mine], isEndgame = sizeOf(mine) <= FEW_PIECES && sizeOf(theirs) <= FEW_PIECES;
  if (isEndgame && lead && !strong[PAWN] && pointsOf(strong) - (pointsOf(weak) - weak[PAWN]) <= HARD_LEAD) {
    return { title: lead > 0 ? 'Not a draw, but hard to win' : 'A draw is still possible', text: `${lead > 0 ? 'You' : 'They'} have no pawn to make a queen.`, isHard: true };
  }
  if (isEndgame && !mine[PAWN] && !theirs[PAWN] && !lead) return { title: 'Even, and often a draw', text: 'No pawns left to make a queen.', isHard: true };
  if (!canLose) return { title: sizeOf(theirs) ? 'They can hardly win now' : "They can't win any more", text: "If they can't move and aren't in check, it's a draw." };
  const size = Math.abs(lead), extra = extraPieces(mine, theirs);
  return { title: lead ? `${size} ${size === 1 ? 'point' : 'points'} ${lead > 0 ? 'ahead' : 'behind'}` : 'Even', text: extra ? '' : 'You both have the same pieces.', extra };
}
