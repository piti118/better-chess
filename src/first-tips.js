// Rules that the first lesson leaves out, told in a game at the moment they matter.
import { movePromo, isEnPassant } from './chess.js';

export function firstTip(pos, game) {
  if (game.feel === 'gentle' && game.moves.length <= 1) return { id: 'start', text: 'Tap a piece to see where it can go. A pawn in the middle is a good start.' };
  const legal = pos.legalMoves();
  if (legal.some((m) => movePromo(m))) return { id: 'promotion', text: 'Your pawn can reach the far side now. There it turns into a queen.' };
  if (legal.some(isEnPassant)) return { id: 'passing', text: 'A rare one: their pawn just ran past yours. Only right now, you can take it by moving diagonally, to the square behind it.' };
  return null;
}
