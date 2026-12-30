// The squares where the piece a player picks up would really be lost, marked before they move there. It never says
// which square is good. The marks have to be true: a fair trade, or bait the player gains from, is not marked.
import { KING, moveFrom, moveTo, movePromo } from './chess.js';
import { evaluate } from './engine.js';
import { POINTS, NAMES, capturedType, captureWords, exchangeGain, goodCaptures, lineResult, nameAt, trimLine } from './coach.js';

const LOOK_NODES = 10000, FIRST_NODES = 40000; // for one reply. There can be twenty of them, and the marks must be there when a piece is picked up
// In centipawns. No more than this below what they had, and the player gets something back for the piece.
const MADE_UP_FOR = 60;
// Some lines win something back that was there to win anyway. A square this much worse than the best move, without a
// clear gain, is a loss all the same.
const MUCH_WORSE = 130, NO_GAIN = 30;

const played = (pos, m) => { const next = pos.clone(); next.make(m); return next; };

// Runs in the worker. Plays every move that looks like a loss out: they take, and the player answers as well as possible.
// Returns { m, take } for each move that loses the moved piece, or more than it wins.
export function unsafeMoves(engine, pos, nodes = LOOK_NODES) {
  const side = pos.turn, had = evaluate(pos);
  let best = null; // only searched when there is something to compare
  const isLoss = (m, taken, take) => {
    if (!taken.legalMoves().length) return taken.inCheck();
    const { score, pv } = engine.search(taken, { nodes });
    if (score < had - MADE_UP_FOR && lineResult(pos, [m, take, ...trimLine(taken, pv, side)], side).change < 0) return true;
    best ??= engine.search(pos, { nodes: FIRST_NODES }).score;
    return score < had + NO_GAIN && best - score >= MUCH_WORSE;
  };
  return pos.legalMoves().flatMap((m) => {
    if ((pos.board[moveFrom(m)] & 7) === KING) return [];
    const after = played(pos, m), won = POINTS[capturedType(pos, m)] + (movePromo(m) ? POINTS[movePromo(m)] - 1 : 0);
    if (exchangeGain(after, moveTo(m)) <= won) return [];
    const take = goodCaptures(after, moveTo(m)).find((x) => isLoss(m, played(after, x), x));
    return take === undefined ? [] : [{ m, take }];
  });
}

// Why a marked square is not safe: who takes the piece there, and what the player gets for it.
export function whyUnsafe(pos, { m, take }) {
  const won = capturedType(pos, m), { text } = captureWords(played(pos, m), take, won ? 'your' : 'Your', 'their');
  return { by: moveFrom(take), to: moveTo(m), title: `They can take your ${nameAt(pos, moveFrom(m))} there`, text: won ? `You would win a ${NAMES[won]}, but then ${text}` : text };
}
