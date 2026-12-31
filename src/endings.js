// Winning endings to play out. The danger in all of them is stalemate. The player's own stalemates come first.
import { Position } from './chess.js';
import { isStalemating } from './mate.js';

export const ENDINGS = [
  { fen: '8/8/8/3k4/8/8/1Q6/K5Q1 w - - 0 1', name: 'Two queens', tip: 'Give check with one queen while the other covers the way out. A check can never be stalemate.' },
  { fen: '8/p1k4p/8/7K/4q3/4q3/8/8 b - - 0 1', name: 'King on the edge', tip: 'Their king has very few squares. Look at every check first.' },
  { fen: '7k/8/5K2/8/8/8/8/Q7 w - - 0 1', name: 'Queen and king, up close', tip: 'Your king is close enough to help. A queen that your king protects can stand right next to their king.' },
  { fen: '8/8/8/4k3/8/8/R7/KR6 w - - 0 1', name: 'Two rooks', tip: 'The rooks take turns. One holds a row, the other gives check on the next one. Move a rook away if their king comes close.' },
  { fen: '4k3/8/8/8/8/8/3Q4/3K4 w - - 0 1', name: 'Queen against king', tip: 'Use the queen to push their king to the edge. When it is there, leave it a square and bring your own king.' },
  { fen: '8/8/8/3k4/8/8/1K6/6Q1 w - - 0 1', name: 'King in the middle', tip: 'Put the queen a knight\'s jump away from their king to shrink its space. Do that again and again, then bring your king.' },
];

// Read off the board, so mistakes saved before the coach knew the word count too.
function wasStalemate({ fen, move }) {
  const pos = new Position(fen);
  return isStalemating(pos, pos.findUci(move));
}

// What to practice next: { fen, name, tip, card? }. `card` is a stalemate of the player's own.
export function nextEnding(store, now = Date.now()) {
  // Reading about a stalemate is not the same as winning it, so one from the review waits here too.
  const card = store.ownCards.find((own) => store.isDue(own, now) && wasStalemate(own));
  if (card) return { fen: card.fen, name: 'From your own game', tip: 'This one ended in stalemate. Now win it.', card, side: new Position(card.fen).turn };
  const ending = ENDINGS[store.data.endings % ENDINGS.length];
  return { ...ending, side: new Position(ending.fen).turn };
}

// `isClean`: won on the first try, without a stalemate on the way.
export function gradeEnding(store, { card }, isClean, now = Date.now()) {
  if (card) return store.gradeCard(card, isClean, now);
  store.data.endings++;
  store.save();
}
