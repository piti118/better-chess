// Which of the player's own mistakes are worth practicing: only real ones, and only those they haven't gone over yet.
// A card that is out stays saved with the reason in `place`, and is never deleted for it.
import { Position } from './chess.js';
import { judgeMove } from './judge.js';

export const isRealMistake = (judgement) => ['mistake', 'blunder'].includes(judgement?.verdict);

// Cards saved before cards had a place. Nobody knows which of those were gone over, so only the latest games count:
// that is what a player may still remember.
const FRESH_GAMES = 5;

// Gives every such card a place. Returns whether there were any.
export function sortOldCards(data) {
  const cards = data.cards.filter((card) => card.kind === 'own' && !card.place);
  if (!cards.length) return false;
  const waiting = new Map(cards.map((card) => [`${card.fen}|${card.move}`, card]));
  for (const game of data.games.filter(({ scores }) => scores).slice(0, FRESH_GAMES)) {
    const pos = new Position(game.startFen);
    game.moves.forEach((uci, ply) => {
      const m = pos.findUci(uci), card = pos.turn === game.side ? waiting.get(`${pos.fen()}|${uci}`) : null;
      if (card) card.place = isRealMistake(judgeMove(pos.clone(), m, game.scores[ply], game.scores[ply + 1])) ? 'open' : 'small';
      pos.make(m);
    });
  }
  for (const card of cards) card.place ||= 'old';
  return true;
}
