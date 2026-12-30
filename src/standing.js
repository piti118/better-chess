// How the game stands, in plain words, read off the pieces and the rules alone. No engine and no opinion, so it gives
// nothing away and is the same for every coach setting. What the coach adds to it comes from judgeCount in judge.js.
import { PAWN, KNIGHT, BISHOP, ROOK, QUEEN, KING, ALL_SQUARES } from './chess.js';
import { NAMES, POINTS, capital, countMaterial, countPieces, explainEnd, listPieces } from './coach.js';

const HARD_LEAD = 3, FEW_PIECES = 2; // without pawns, a lead up to this is often not enough once each side has this few pieces
const WELL_AHEAD = 5;
const LAST_MOVES = 20; // from here on, say that the fifty moves are running out

const pointsOf = (counts) => counts.reduce((sum, n, type) => sum + n * POINTS[type], 0);
const sizeOf = (counts) => counts.slice(KNIGHT, KING).reduce((a, b) => a + b, 0);
const more = (a, b) => a.map((n, type) => Math.max(0, n - b[type]));

function hasBothBishops(pos, side) {
  const colors = ALL_SQUARES.filter((s) => pos.board[s] === (BISHOP | side << 3)).map((s) => ((s >> 4) + s) & 1);
  return new Set(colors).size === 2;
}

// The pieces that can checkmate a lone king, in words. null if there are none, or if a pawn has to become a queen first.
function matingPieces(pos, side) {
  const counts = countPieces(pos, side);
  if (counts[QUEEN]) return 'a queen';
  if (counts[ROOK]) return 'a rook';
  if (hasBothBishops(pos, side)) return 'two bishops';
  if (counts[BISHOP] && counts[KNIGHT]) return 'a bishop and a knight';
  return counts[KNIGHT] > 2 ? 'three knights' : null;
}

function countWords(mine, theirs, lead) {
  const extra = listPieces(more(mine, theirs)), missing = listPieces(more(theirs, mine));
  if (!extra && !missing) return 'Both sides have the same pieces.';
  const [first, second] = lead >= 0 ? [['You have', extra], ['they have', missing]] : [['They have', missing], ['you have', extra]];
  return `${first.join(' ')} more${second[1] ? `, and ${second.join(' ')} more` : ''}.${lead ? '' : ' That is worth the same.'}`;
}

// Ahead without pawns and with few pieces: the usual reason why a lead is not enough. `strong` are the pieces of the side ahead.
function whyHard(strong, weak, isMine) {
  const left = more(strong, weak), shared = strong.map((n, type) => Math.min(n, weak[type])), kinds = [ROOK, QUEEN, BISHOP, KNIGHT].filter((type) => shared[type]);
  const isLoneMinor = sizeOf(left) === 1 && !left[ROOK] && !left[QUEEN], swapped = kinds.length === 1 ? `${NAMES[kinds[0]]}s` : 'other pieces';
  return `${isMine ? 'You' : 'They'} have no pawn that could become a queen.${isLoneMinor && kinds.length ? ` If the ${swapped} are swapped, ${listPieces(left)} alone is almost never enough.` : ''}`;
}

// { title, text, isHard }. `isHard`: the text already says why the lead may not be enough.
export function standing(pos, side) {
  if (pos.outcome()) { const { title, text } = explainEnd(pos, side); return { title, text }; }
  const mine = countPieces(pos, side), theirs = countPieces(pos, side ^ 1), total = countMaterial(pos), lead = total[side] - total[side ^ 1];
  const count = countWords(mine, theirs, lead), tools = matingPieces(pos, side), canWin = Boolean(tools || mine[PAWN]), canLose = Boolean(matingPieces(pos, side ^ 1) || theirs[PAWN]);
  if (pos.repetitions()) return { title: 'The same position again', text: `This position is on the board for the second time. The third time, the game is a draw. ${count}` };
  const left = Math.ceil((100 - pos.half) / 2);
  if (left <= LAST_MOVES) return { title: 'A draw is getting close', text: `No piece was taken and no pawn has moved for ${Math.floor(pos.half / 2)} moves. At 50, the game is a draw. ${count}` };
  if (!canWin && !canLose) return { title: 'Heading for a draw', text: 'Neither side has enough left to checkmate, unless the other one makes it easy. After 50 moves without taking a piece, it is a draw.' };
  if (!canWin) {
    const isBare = !sizeOf(mine), queen = theirs[PAWN] ? ` They still have ${theirs[PAWN] > 1 ? 'pawns' : 'a pawn'} that could become a queen.` : '';
    return { title: `${isBare ? "You can't win" : 'Hard to win'}, but a draw is possible`, text: `${isBare ? "A king alone can't checkmate." : `${capital(listPieces(mine.slice(0, KING)))} ${sizeOf(mine) > 1 ? 'are' : 'is'} almost never enough to checkmate.`}${queen} If you can't move and aren't in check, it is a draw.` };
  }
  const [strong, weak] = lead > 0 ? [mine, theirs] : [theirs, mine], isEndgame = sizeOf(mine) <= FEW_PIECES && sizeOf(theirs) <= FEW_PIECES;
  if (isEndgame && lead && !strong[PAWN] && pointsOf(strong) - (pointsOf(weak) - weak[PAWN]) <= HARD_LEAD) {
    const why = `${count} ${whyHard(strong, weak, lead > 0)}`;
    return lead > 0 ? { title: 'Not a draw, but hard to win', text: `${why} ${capital(tools)} can still checkmate, so the game goes on.`, isHard: true } : { title: 'Behind, but a draw is possible', text: why, isHard: true };
  }
  if (isEndgame && !mine[PAWN] && !theirs[PAWN] && !lead) return { title: 'Even, and often a draw', text: `${count} No pawns are left, so nobody can get a new queen. The game goes on because someone can still slip.`, isHard: true };
  if (!canLose) {
    const isBare = !sizeOf(theirs);
    return { title: isBare ? "They can't beat you any more" : 'They can hardly beat you now', text: `${isBare ? "A king alone can't checkmate." : `${capital(listPieces(theirs.slice(0, KING)))} ${sizeOf(theirs) > 1 ? 'are' : 'is'} almost never enough to checkmate.`} ${tools ? `You can: ${tools} ${tools.includes(' and ') || tools.startsWith('t') ? 'are' : 'is'} enough.` : 'You need a pawn to become a queen first.'} If they can't move and aren't in check, it is a draw.` };
  }
  const size = Math.abs(lead) >= WELL_AHEAD ? 'far ' : '';
  return { title: lead ? `You are ${size}${lead > 0 ? 'ahead' : 'behind'} on pieces` : 'Even on pieces', text: count };
}
