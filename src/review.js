// Goes over a finished game with the coach: every move of the player, and the moves worth going back to.
// `game` needs { startFen, moves, side, scores }, where `scores` holds what the engine saw before each move and at the end.
import { Position, START_FEN, squareName } from './chess.js';
import { findOpening } from './openings.js';
import { moveLoss } from './player.js';
import { judgeMove, judgeChance, judgeAgain, judgeStillWon, isSpareMate, lostPiece, isBad, isSpecial, needsCare } from './judge.js';
import { mateIn, replay } from './engine.js';
import { Workload, JUDGE_COST, MOVE_GUESS } from './workload.js';

const BIG_CHANCE = 10, MAX_BAD = 6, MAX_GREAT = 4; // highlights in one game

export const sansOf = ({ startFen, moves }) => {
  const pos = new Position(startFen);
  return moves.map((uci) => { const m = pos.findUci(uci), san = pos.san(m); pos.make(m); return san; });
};

const openingOf = (game) => (game.startFen === START_FEN ? findOpening(sansOf(game)) : { name: null, known: 0 });
const myPlies = ({ startFen, moves, side }) => { const { turn } = new Position(startFen); return moves.map((_, ply) => ply).filter((ply) => (ply + turn) % 2 === side); };

// Judges the last of `moves` from what the engine saw before and after it.
export function judgeLast({ startFen, moves, before, after, inBook }) {
  const pos = replay(startFen, moves.slice(0, -1));
  return judgeMove(pos, pos.findUci(moves.at(-1)), before, after, { inBook });
}

// Returns { reviews, opening }. `reviews` has a judgement at every ply where the player moved.
export function judgeGame(game) {
  const opening = openingOf(game), { startFen, moves, scores } = game, reviews = [];
  for (const ply of myPlies(game)) reviews[ply] = judgeLast({ startFen, moves: moves.slice(0, ply + 1), before: scores[ply], after: scores[ply + 1], inBook: ply < opening.known });
  return { reviews: tellOnce(game, reviews), opening: opening.name };
}

// A piece that stays in danger for many moves is one lesson, told in full where it began. After that it is a reminder.
function tellOnce(game, reviews) {
  const mates = new Set();
  let first = null;
  return reviews.map((review, ply) => {
    if (isSpareMate(review)) {
      const key = mateIn(review.scoreBefore) === 1; // one move away, or a few: each is told once
      if (mates.has(key)) return judgeStillWon(review);
      mates.add(key);
      return review;
    }
    const square = lostPiece(review), name = first && squareName(first.square);
    if (first && game.moves.slice(first.ply + 1, ply + 1).some((uci) => uci.slice(0, 2) === name || uci.slice(2, 4) === name)) first = null;
    if (square === null) return review;
    if (first?.square === square) return judgeAgain(review, first.review, square);
    first = { square, ply, review };
    return review;
  });
}

// Judges the move at `ply`, and once more after a second, longer look if it seems to cost something. Nothing about
// other moves matters here. `look(ply, isLong)` returns the engine's view before the move at `ply`, `judge(request)`
// does what judgeLast does, and `onFirst()` is called after the first judgement.
export async function settleMove(game, ply, { look, judge = judgeLast, onFirst = () => {} }) {
  const { startFen } = game, moves = game.moves.slice(0, ply + 1), inBook = ply < openingOf(game).known, views = (isLong) => Promise.all([look(ply, isLong), look(ply + 1, isLong)]);
  const opinion = async ([before, after]) => ({ before, after, review: await judge({ startFen, moves, before, after, inBook }) });
  const first = await opinion(await views(false)), isDoubtful = !game.isChecked && needsCare(first.review), again = isDoubtful ? views(true) : null;
  onFirst();
  return again ? opinion(await again) : first;
}

// Goes over a whole game: a look at every position, and a judgement of every move of the player. Every move goes its
// own way, so nothing waits for the slowest one. `load` hears about the work. Returns { scores, reviews, opening }.
export async function reviewMoves(game, { look, judge, load = new Workload() }) {
  const quick = [...game.moves, null].map((_, ply) => look(ply, false)), reviews = [], settled = [];
  await Promise.all(myPlies(game).map(async (ply) => {
    const isOver = load.add(MOVE_GUESS), { before, after, review } = await settleMove(game, ply, { judge, look: (at, isLong) => (isLong ? look(at, true) : quick[at]), onFirst: () => isOver(JUDGE_COST) });
    reviews[ply] = review; settled[ply] = before; settled[ply + 1] = after;
  }));
  const scores = (await Promise.all(quick)).map((view, ply) => settled[ply] ?? view);
  return { scores, reviews: tellOnce(game, reviews), opening: openingOf(game).name };
}

// How much the move at `ply` cost the side that played it.
const lossAt = (game, ply) => moveLoss(game.scores[ply].score, -game.scores[ply + 1].score);

// What the player could do after a move of the opponent gave something away. `after` is the position it led to.
export const chanceAfter = (game, ply, after) => (lossAt(game, ply) >= BIG_CHANCE ? judgeChance(after, game.scores[ply + 1]) : null);

// The biggest mistakes, and the times the player punished one of theirs. General advice and news of a coming checkmate
// are worth a stop once, not each time they come up, and the checkmate itself always is.
export function pickHighlights(game, reviews) {
  const bad = [], great = [], told = new Set();
  const isNew = ({ why }) => { if (why.isRepeat) return false; const news = why.tag === 'quiet' ? why.title : why.mate ? 'mate' : why.idea === 'promotion' ? why.idea : null, isRepeat = told.has(news); if (news) told.add(news); return !isRepeat; };
  let end = null;
  reviews.forEach((review, ply) => {
    if (isBad(review)) { if (isNew(review)) bad.push({ ply, kind: review.verdict === 'missed' ? 'missed' : 'bad', review }); return; }
    const theyLost = ply > 0 ? lossAt(game, ply - 1) : 0;
    if (ply === game.moves.length - 1 && game.result === 1 && game.reason === 'checkmate') end = { ply, kind: 'great', review, theyLost };
    else if ((isSpecial(review) || (theyLost >= BIG_CHANCE || review.why.idea === 'promotion' && review.verdict === 'best') && review.why.strong) && isNew(review)) great.push({ ply, kind: 'great', review, theyLost });
  });
  // A piece lost in a game that stays won hardly moves the score, but it is the better lesson than a small slip.
  const weight = ({ review }) => (review.verdict === 'mistake' ? Math.max(review.loss, BIG_CHANCE) : review.loss);
  bad.sort((a, b) => weight(b) - weight(a));
  great.sort((a, b) => isSpecial(b.review) - isSpecial(a.review) || (b.review.why.idea === 'promotion') - (a.review.why.idea === 'promotion') || b.theyLost - a.theyLost);
  return [...bad.slice(0, MAX_BAD), ...great.slice(0, MAX_GREAT - (end ? 1 : 0)), ...(end ? [end] : [])].sort((a, b) => a.ply - b.ply);
}
