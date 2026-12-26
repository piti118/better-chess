// What the coach points out by himself while he holds the player's hand: a checkmate they could give next, or a piece
// that is about to be lost for real. It says what is in danger and never what to do about it. That stays the player's move.
import { QUEEN, moveFrom, moveTo, movePromo, squareName } from './chess.js';
import { dangerCheck, describeMove, lineResult, nameAt, trimLine } from './coach.js';
import { mateInOne } from './mate.js';

const REAL_COST = 2, SURE_WIN = 20000; // in points: a lone pawn is not worth an interruption; in centipawns: a checkmate for the player

// The position as it would be if the player did nothing.
function afterNothing(pos) {
  const next = pos.clone();
  next.makeNull();
  return next;
}

// `analyze(pos)` asks the engine and resolves to { score, pv } for the side to move. A capture that the player can answer
// by winning as much back is no danger, so every one is played out first.
// Resolves to [{ square, by, key, title, text }], the worst first.
export async function realDangers(pos, analyze) {
  if (pos.inCheck()) return [];
  const side = pos.turn, idle = afterNothing(pos), mate = mateInOne(idle);
  if (mate) {
    const by = moveFrom(mate), square = pos.kings[side];
    return [{ square, by, to: moveTo(mate), key: `mate ${mate}`, title: 'Watch your king', text: `They can checkmate you on their next move: ${describeMove(idle, mate)}.` }];
  }
  const dangers = await Promise.all(dangerCheck(pos).mine.filter(({ gain }) => gain >= REAL_COST).map(async ({ square, by, text }) => {
    const m = idle.legalMoves().find((x) => moveFrom(x) === by && moveTo(x) === square && [0, QUEEN].includes(movePromo(x)));
    if (!m) return null;
    const taken = idle.clone();
    taken.make(m);
    const { score, pv } = await analyze(taken);
    const cost = -lineResult(idle, [m, ...trimLine(taken, pv, side)], side).change;
    if (score > SURE_WIN || cost < REAL_COST) return null;
    return { square, by, to: square, cost, key: `${squareName(by)} takes ${squareName(square)}`, title: `Watch your ${nameAt(pos, square)}`, text };
  }));
  return dangers.filter(Boolean).sort((a, b) => b.cost - a.cost);
}
