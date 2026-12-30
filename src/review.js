// Goes over a finished game with the coach: every move of the player, and the moves worth going back to.
// `game` needs { startFen, moves, side, scores }, where `scores` holds what the engine saw before each move and at the end.
import { Position, START_FEN } from './chess.js';
import { findOpening } from './openings.js';
import { moveLoss } from './player.js';
import { judgeMove, judgeChance, isBad, isSpecial, needsCare } from './judge.js';

const BIG_CHANCE = 10, MAX_BAD = 6, MAX_GREAT = 4; // highlights in one game

export const sansOf = ({ startFen, moves }) => {
  const pos = new Position(startFen);
  return moves.map((uci) => { const m = pos.findUci(uci), san = pos.san(m); pos.make(m); return san; });
};

// Returns { reviews, opening }. `reviews` has a judgement at every ply where the player moved.
export function judgeGame(game) {
  const opening = game.startFen === START_FEN ? findOpening(sansOf(game)) : { name: null, known: 0 };
  const pos = new Position(game.startFen), reviews = [];
  game.moves.forEach((uci, ply) => {
    const m = pos.findUci(uci);
    if (pos.turn === game.side) reviews[ply] = judgeMove(pos, m, game.scores[ply], game.scores[ply + 1], { inBook: ply < opening.known });
    pos.make(m);
  });
  return { reviews, opening: opening.name };
}

// A second, longer look around every move that seems to cost something. A new score can change how the move next to it
// looks, so it goes on until every one of those has had it too. `look(ply)` returns the engine's longer view.
export async function lookAgain(game, look) {
  for (const looked = new Set(); ;) {
    const plies = [...new Set(judgeGame(game).reviews.flatMap((review, ply) => (needsCare(review) ? [ply, ply + 1] : [])))].filter((i) => !looked.has(i));
    if (!plies.length) return;
    await Promise.all(plies.map(async (i) => { looked.add(i); game.scores[i] = await look(i); }));
  }
}

// How much the move at `ply` cost the side that played it.
const lossAt = (game, ply) => moveLoss(game.scores[ply].score, -game.scores[ply + 1].score);

// What the player could do after a move of the opponent gave something away. `after` is the position it led to.
export const chanceAfter = (game, ply, after) => (lossAt(game, ply) >= BIG_CHANCE ? judgeChance(after, game.scores[ply + 1]) : null);

// The biggest mistakes, and the times the player punished one of theirs. General advice and news of a coming checkmate
// are worth a stop once, not each time they come up, and the checkmate itself always is.
export function pickHighlights(game, reviews) {
  const bad = [], great = [], told = new Set();
  const isNew = ({ why }) => { const news = why.tag === 'quiet' ? why.title : why.mate ? 'mate' : null, isRepeat = told.has(news); if (news) told.add(news); return !isRepeat; };
  let end = null;
  reviews.forEach((review, ply) => {
    if (isBad(review)) { if (isNew(review)) bad.push({ ply, kind: review.verdict === 'missed' ? 'missed' : 'bad', review }); return; }
    const theyLost = ply > 0 ? lossAt(game, ply - 1) : 0;
    if (ply === game.moves.length - 1 && game.result === 1 && game.reason === 'checkmate') end = { ply, kind: 'great', review, theyLost };
    else if ((isSpecial(review) || theyLost >= BIG_CHANCE && review.why.strong) && isNew(review)) great.push({ ply, kind: 'great', review, theyLost });
  });
  // A piece lost in a game that stays won hardly moves the score, but it is the better lesson than a small slip.
  const weight = ({ review }) => (review.verdict === 'mistake' ? Math.max(review.loss, BIG_CHANCE) : review.loss);
  bad.sort((a, b) => weight(b) - weight(a));
  great.sort((a, b) => isSpecial(b.review) - isSpecial(a.review) || b.theyLost - a.theyLost);
  return [...bad.slice(0, MAX_BAD), ...great.slice(0, MAX_GREAT - (end ? 1 : 0)), ...(end ? [end] : [])].sort((a, b) => a.ply - b.ply);
}
