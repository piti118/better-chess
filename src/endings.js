// Winning endings to play out. The player picks which pieces to win with and gets a new position each time, so nothing
// can be learned by heart. Their own stalemates are offered first.
import { Position, PAWN, KNIGHT, BISHOP, ROOK, QUEEN, KING, ALL_SQUARES } from './chess.js';
import { isStalemating, shortMate } from './mate.js';

// From easy to hard. `id` is saved, so it never changes. `beat` is how many endings the old list had to be through for
// this one to count as won (it went around six fixed positions in order).
// `demo` shows the known method from a position of its own: what to do, then the moves that do it.
// The methods are the ones in any endgame book. tests/endings.test.js plays every demo out and checks it with the engine.
// Two knights can't force checkmate, so they are not here.
export const ENDINGS = [
  { id: 'queens', name: 'Two queens', level: 'Easy', pieces: [QUEEN, QUEEN], beat: 1, tip: 'One queen holds a row, the other gives check on the next one.',
    demo: { fen: '8/8/8/3k4/8/8/1Q6/K5Q1 w - - 0 1', steps: [
      ['One queen holds a row. Their king can\'t cross it.', 'Qb4 Ke5'],
      ['The other queen gives check on the next row. Then they swap jobs.', 'Qg5+ Ke6 Qb6+ Kd7'],
      ['Row by row, like climbing a ladder.', 'Qg7+ Ke8'],
      ['No rows left. Checkmate!', 'Qb8#']] } },
  { id: 'queen-rook', name: 'Queen and rook', level: 'Easy', pieces: [QUEEN, ROOK], tip: 'One holds a row, the other gives check on the next one.',
    demo: { fen: '8/8/8/3k4/8/8/7R/1Q4K1 w - - 0 1', steps: [
      ['The rook holds a row. Their king can\'t cross it.', 'Rh4 Kd6'],
      ['The queen takes the next row.', 'Qb5 Ke6'],
      ['Now they take turns: check, and check.', 'Rh6+ Kf7 Qb7+ Kf8'],
      ['No rows left. Checkmate!', 'Rh8#']] } },
  { id: 'rooks', name: 'Two rooks', level: 'Easy', pieces: [ROOK, ROOK], beat: 4, tip: 'One rook holds a row, the other gives check on the next one.',
    demo: { fen: '8/8/8/4k3/8/R7/8/1R4K1 w - - 0 1', steps: [
      ['One rook holds a row. Their king can\'t cross it.', 'Ra4 Kd5'],
      ['The other rook gives check on the next row.', 'Rb5+ Kc6'],
      ['Their king comes too close? Slide the rook far away, along its row.', 'Rh5 Kb6 Rg4 Kc6'],
      ['Check, and check, like climbing a ladder.', 'Rg6+ Kd7 Rh7+ Ke8'],
      ['No rows left. Checkmate!', 'Rg8#']] } },
  { id: 'queen', name: 'One queen', level: 'Medium', pieces: [QUEEN], beat: 3, tip: 'Put your queen a knight\'s jump away from their king.',
    demo: { fen: '8/8/8/3k4/8/2K5/8/6Q1 w - - 0 1', steps: [
      ['Put your queen a knight\'s jump away. That shuts their king in a box.', 'Qe3 Kd6'],
      ['Copy every step their king makes. The box gets smaller.', 'Qe4 Kc7 Qe6 Kb7 Qd6 Ka8'],
      ['In the corner, stop copying, or it\'s a draw. Hold the row beside it.', 'Qd7 Kb8'],
      ['Their king can only go back and forth. Bring yours.', 'Kc4 Ka8 Kc5 Kb8 Kb6 Ka8'],
      ['Your king guards the queen. Checkmate!', 'Qb7#']] } },
  { id: 'rook-bishop', name: 'Rook and bishop', level: 'Medium', pieces: [ROOK, BISHOP], tip: 'Your rook makes the box, and the bishop shuts the way out.',
    demo: { fen: '8/4k3/8/3K4/3B4/8/8/7R w - - 0 1', steps: [
      ['The rook pushes their king to the edge, and holds the row in front of it.', 'Rh7+ Ke8'],
      ['The bishop shuts a way out.', 'Bf6 Kf8'],
      ['Your king comes closer and shuts the rest.', 'Ke6 Kg8'],
      ['The bishop guards the rook. Checkmate!', 'Rh8#']] } },
  { id: 'rook-knight', name: 'Rook and knight', level: 'Medium', pieces: [ROOK, KNIGHT], tip: 'Your rook makes the box, and the knight guards the rook.',
    demo: { fen: '8/4k3/8/3KN3/8/8/8/R7 w - - 0 1', steps: [
      ['The rook shuts their king in a box.', 'Rf1 Kd8'],
      ['The box gets smaller. The knight guards the rook.', 'Rf7 Kc8'],
      ['Your king walks up, until the kings stand face to face.', 'Kc5 Kd8 Kc6 Kc8'],
      ['Their king can\'t step forward. Checkmate!', 'Rf8#']] } },
  { id: 'rook', name: 'One rook', level: 'Hard', pieces: [ROOK], tip: 'Make the box smaller, and bring your king.',
    demo: { fen: '8/8/2k5/8/3K4/8/8/7R w - - 0 1', steps: [
      ['The rook shuts their king in a box.', 'Rh5 Kd6'],
      ['The kings stand face to face. Now a check pushes theirs back a row.', 'Rh6+ Ke7'],
      ['The rook can\'t do it alone. Bring your king.', 'Ke5 Kf7 Kf5 Kg7'],
      ['Your rook is in danger? Slide it far away, along its row.', 'Ra6 Kf7'],
      ['Face to face again: check. Then follow their king along the edge.', 'Ra7+ Kg8 Kf6 Kh8 Kg6 Kg8'],
      ['Face to face at the edge. Checkmate!', 'Ra8#']] } },
  { id: 'pawn', name: 'One pawn', level: 'Hard', pieces: [PAWN], tip: 'King first! It clears the way for the pawn.',
    demo: { fen: '4k3/8/8/4K3/4P3/8/8/8 w - - 0 1', steps: [
      ['King first! It walks ahead of the pawn and stands face to face with theirs.', 'Ke6 Kd8'],
      ['Their king has to step aside. Yours clears the way.', 'Kf7 Kd7'],
      ['Now the pawn can run. Your king guards every step.', 'e5 Kd8 e6 Kc7 e7 Kd6'],
      ['A new queen! Now win with king and queen.', 'e8=Q']] } },
  { id: 'bishops', name: 'Two bishops', level: 'Hard', pieces: [BISHOP, BISHOP], tip: 'Side by side, your bishops make a wall.',
    demo: { fen: '3k4/8/8/2B1K3/8/8/6B1/8 w - - 0 1', steps: [
      ['Side by side, your bishops make a wall.', 'Bd5 Ke8'],
      ['They need your king. Bring it close.', 'Kd6 Kd8 Kc6 Kc8'],
      ['Shut one way out at a time, toward a corner.', 'Be7 Kb8 Kb6 Kc8'],
      ['Now check, and check.', 'Be6+ Kb8 Bd6+ Ka8'],
      ['Nowhere left in the corner. Checkmate!', 'Bd5#']] } },
  { id: 'bishop-knight', name: 'Bishop and knight', level: 'Very hard', pieces: [BISHOP, KNIGHT], tip: 'First push their king to the edge, all three together.',
    demo: { fen: '3k4/5B2/3K4/2N5/8/8/8/8 w - - 0 1', steps: [
      ['First, all three push their king to the edge. That takes patience.', ''],
      ['It only works in a corner of your bishop\'s color. Push their king that way.', 'Nb7+ Kc8 Kc6 Kb8'],
      ['Your king and bishop shut it in.', 'Kb6 Kc8 Be6+ Kb8'],
      ['The knight comes around to help.', 'Nc5 Ka8 Bd7 Kb8'],
      ['The knight gives check, then the bishop. Checkmate!', 'Na6+ Ka8 Bc6#']] } },
];

const fileOf = (s) => s & 7, rankOf = (s) => s >> 4, isOnBoard = (s) => !(s & 0x88);
const distance = (a, b) => Math.max(Math.abs(fileOf(a) - fileOf(b)), Math.abs(rankOf(a) - rankOf(b)));
const isLight = (s) => (fileOf(s) + rankOf(s)) & 1;
const SAFE = 3; // a piece this far from their king can't be attacked before it has moved

function toFen(placed) {
  const board = new Map(placed), letters = ' pnbrqk';
  const rows = [7, 6, 5, 4, 3, 2, 1, 0].map((rank) => [0, 1, 2, 3, 4, 5, 6, 7].map((file) => {
    const piece = board.get(rank * 16 + file);
    return !piece ? '1' : piece >> 3 ? letters[piece & 7] : letters[piece & 7].toUpperCase();
  }).join('').replace(/1+/g, (gap) => gap.length));
  return `${rows.join('/')} w - - 0 1`;
}

// A pawn wins if its king can step onto one of the three squares two rows ahead of it, whoever is to move then. On the
// first and last file that isn't so, and further up the board it is over too soon.
function placePawn(pick) {
  const file = 1 + pick(6), pawn = (1 + pick(3)) * 16 + file, king = pawn + 16 + pick(3) - 1;
  const steps = [-1, 0, 1].map((side) => pawn + 32 + side).filter((s) => distance(king, s) === 1);
  const theirs = ALL_SQUARES.filter((s) => rankOf(s) > rankOf(pawn) + 2 && Math.abs(fileOf(s) - file) < 3 && distance(s, king) > 1 && steps.some((step) => distance(s, step) > 1));
  return theirs.length ? [[pawn, PAWN], [king, KING], [theirs[pick(theirs.length)], KING | 8]] : null;
}

function placePieces(pieces, pick) {
  const theirs = (2 + pick(4)) * 16 + 2 + pick(4), placed = [[theirs, KING | 8]];
  for (const type of [...pieces, KING]) {
    const far = type === KING ? 2 : SAFE, free = ALL_SQUARES.filter((s) => distance(s, theirs) >= far && !placed.some(([other]) => other === s));
    placed.push([free[pick(free.length)], type]);
  }
  const bishops = placed.filter(([, piece]) => piece === BISHOP);
  return bishops.length === 2 && isLight(bishops[0][0]) === isLight(bishops[1][0]) ? null : placed;
}

// A new position of this ending with the player, White, to move. Nothing of theirs can be taken at once, so these pieces
// always win, and it isn't over within two moves.
export function newPosition({ pieces }, random = Math.random) {
  const pick = (n) => Math.floor(random() * n);
  for (;;) {
    const placed = pieces[0] === PAWN ? placePawn(pick) : placePieces(pieces, pick);
    if (!placed) continue;
    const fen = toFen(placed);
    let pos;
    try { pos = new Position(fen); } catch { continue; } // their king can't be in check on the player's move
    if (!shortMate(pos)) return fen;
  }
}


// Read off the board, so mistakes saved before the coach knew the word count too.
function wasStalemate({ fen, move }) {
  const pos = new Position(fen);
  return isStalemating(pos, pos.findUci(move));
}

// The player's own stalemate to win this time, or null. `card` says where it is saved.
export function ownEnding(store, now = Date.now()) {
  // Reading about a stalemate is not the same as winning it, so one from the review waits here too.
  const card = store.ownCards.find((own) => store.isDue(own, now) && wasStalemate(own));
  return card ? { fen: card.fen, name: 'From your own game', tip: 'This one ended in stalemate.', card, side: new Position(card.fen).turn } : null;
}

// The method, ready to play: { start, steps: [{ say, moves }] }.
export function demoOf({ demo }) {
  const start = new Position(demo.fen), pos = start.clone();
  const steps = demo.steps.map(([say, line]) => ({ say, moves: line.split(' ').filter(Boolean).map((san) => {
    const m = pos.legalMoves().find((other) => pos.san(other) === san);
    if (m === undefined) throw new Error(`${san} is not possible`);
    pos.make(m);
    return m;
  }) }));
  return { start, steps };
}

export const freshEnding = (ending) => ({ ...ending, fen: newPosition(ending), side: 0 });

export const isWon = (store, { id, beat = Infinity }) => store.data.endings >= beat || store.data.endingsWon.includes(id);
export const countWon = (store) => ENDINGS.filter((ending) => isWon(store, ending)).length;

// `isClean`: won on the first try, without a stalemate on the way.
export function gradeEnding(store, { id, card }, isClean, now = Date.now()) {
  if (card) return store.gradeCard(card, isClean, now);
  if (!store.data.endingsWon.includes(id)) store.data.endingsWon.push(id);
  store.save();
}
