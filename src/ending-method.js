// The known way to win each ending against a king that is alone. It looks two moves ahead, like a person would, and only at
// what the method is about: how small the box is, which row is held, how close the king stands. Each move comes with
// the step of the method it belongs to, read off the board after the move was chosen, so the words always fit.
import { KNIGHT, BISHOP, ROOK, QUEEN, PAWN, KING, ALL_SQUARES, moveFrom, moveTo, movePromo } from './chess.js';
import { shortMate } from './mate.js';
import { isPawnEnding, pawnWinsIn } from './pawn-table.js';

const AROUND = [-17, -16, -15, -1, 1, 15, 16, 17];
const fileOf = (s) => s & 7, rankOf = (s) => s >> 4;
const apart = (a, b) => Math.max(Math.abs(fileOf(a) - fileOf(b)), Math.abs(rankOf(a) - rankOf(b)));
const walk = (a, b) => Math.abs(fileOf(a) - fileOf(b)) + Math.abs(rankOf(a) - rankOf(b));
const isOnEdge = (s) => [0, 7].includes(fileOf(s)) || [0, 7].includes(rankOf(s));
const piecesOf = (pos, side) => ALL_SQUARES.filter((s) => pos.board[s] && pos.board[s] >> 3 === side && (pos.board[s] & 7) !== KING);
const typeOn = (pos, s) => pos.board[s] & 7;

// The squares their king could walk to if the other side's pieces stayed where they are: the box it is shut in. A piece is
// part of the wall, even one that could be taken.
export function roomOf(pos, side) {
  const king = pos.kings[side ^ 1], seen = new Set([king]), queue = [king], stood = pos.board[king];
  pos.board[king] = 0; // it gives no cover to the squares behind it
  for (const from of queue) {
    for (const step of AROUND) {
      const to = from + step;
      if (to & 0x88 || seen.has(to) || pos.board[to] && pos.board[to] >> 3 === side || pos.isAttacked(to, side)) continue;
      seen.add(to); queue.push(to);
    }
  }
  pos.board[king] = stood;
  return [...seen];
}

// ---------- what each method wants ----------
// The fewest rows, or files, that are left for their king once a queen or rook holds the one next to it.
function ladder(pos, side) {
  const king = pos.kings[side ^ 1], pieces = piecesOf(pos, side);
  let best = -Infinity;
  for (const read of [rankOf, fileOf, (s) => 7 - rankOf(s), (s) => 7 - fileOf(s)]) {
    const lines = pieces.map(read), held = Math.max(...lines.filter((line) => line < read(king)), -1);
    const across = read(1) === read(0) ? fileOf : rankOf; // along the line
    const isReady = lines.every((line) => line < read(king)) && lines[0] !== lines[1];
    const far = Math.min(...pieces.map((s) => Math.min(3, Math.abs(across(s) - across(king)))));
    best = Math.max(best, held * 100 + (isReady ? 15 + 5 * Math.min(...lines) : 0) + far * 8 - (held < 0 ? 300 : 0));
  }
  return best;
}
const closeness = (pos) => -(apart(...pos.kings) * 2 + walk(...pos.kings));
// A box that grows is the one thing not to do.
const box = (pos, side, before) => {
  const room = roomOf(pos, side).length, helpers = piecesOf(pos, side).filter((s) => [BISHOP, KNIGHT].includes(typeOn(pos, s)));
  return -room * 10 - Math.max(0, room - before) * 40 + closeness(pos) * 4 - helpers.reduce((sum, s) => sum + apart(s, pos.kings[side ^ 1]) * 2, 0);
};

// Which method fits the pieces. Without one (a pawn, or no queen and no rook) the engine finds the way.
const METHODS = { [[QUEEN, QUEEN]]: ladder, [[ROOK, QUEEN]]: ladder, [[ROOK, ROOK]]: ladder, [QUEEN]: box, [ROOK]: box, [[BISHOP, ROOK]]: box, [[KNIGHT, ROOK]]: box, [[BISHOP, BISHOP]]: null, [PAWN]: null, [[KNIGHT, BISHOP]]: null };
const kindOf = (pos, side) => (piecesOf(pos, side ^ 1).length ? '' : piecesOf(pos, side).map((s) => typeOn(pos, s)).sort().join());
// Is the method about a box that gets smaller?
export const hasBox = (pos, side) => Boolean(METHODS[kindOf(pos, side)]);
export const hasMethod = (pos, side) => kindOf(pos, side) in METHODS;

const LOST = -1e6, WON = 1e6, AGAIN = -1e5, LOOKS = 2;
const PATIENCE = 24; // half-moves without progress, after which the engine takes over, so the fifty moves are never reached
function bestMove(pos, want, left, count, canUse = () => true) {
  const side = pos.turn;
  let best = -Infinity, move = 0;
  for (const m of pos.legalMoves()) {
    if (!canUse(m)) continue;
    pos.make(m);
    const replies = pos.legalMoves();
    let worst = Infinity;
    if (!replies.length) worst = pos.inCheck() ? WON + left : LOST; else if (pos.repetitions()) worst = AGAIN;
    else for (const r of replies) {
      pos.make(r);
      const value = piecesOf(pos, side).length < count ? LOST : pos.repetitions() ? AGAIN : left > 1 ? bestMove(pos, want, left - 1, count, canUse).value : want(pos);
      pos.undo();
      worst = Math.min(worst, value);
      if (worst <= best) break;
    }
    pos.undo();
    if (worst > best) { best = worst; move = m; }
  }
  return { value: best, move };
}

// The quickest way to a queen, with the king first where both are as quick.
function pawnMove(pos, side) {
  let best = Infinity, move = 0;
  for (const m of pos.legalMoves()) {
    pos.make(m);
    const to = moveTo(m), isSafe = !pos.isAttacked(to, side ^ 1) || pos.isAttacked(to, side);
    const plies = !movePromo(m) ? pawnWinsIn(pos, side) || Infinity : isSafe && [QUEEN, ROOK].includes(movePromo(m)) && pos.legalMoves().length ? (movePromo(m) === QUEEN ? 0 : 0.5) : Infinity;
    pos.undo();
    const cost = plies + (moveFrom(m) === pos.kings[side] ? 0 : 0.1);
    if (cost < best) { best = cost; move = m; }
  }
  return move;
}

const ENGINE_NODES = 150000;
export function methodMove(engine, pos) {
  const side = pos.turn, want = METHODS[kindOf(pos, side)], mate = shortMate(pos);
  if (mate) return mate[0];
  if (isPawnEnding(pos, side) && pawnWinsIn(pos, side)) return pawnMove(pos, side);
  if (want && pos.half < PATIENCE && !pos.repetitions()) {
    const before = roomOf(pos, side).length, count = piecesOf(pos, side).length, isKing = (m) => moveFrom(m) === pos.kings[side];
    const { value, move } = bestMove(pos, (at) => want(at, side, before), LOOKS, count, want === ladder ? (m) => !isKing(m) : undefined);
    if (value > AGAIN) return move;
  }
  return engine.search(pos, { nodes: ENGINE_NODES, avoidsRepeats: true }).pv[0];
}

// ---------- the step a move belongs to ----------
const isFaceToFace = ([a, b]) => walk(a, b) === 2 && apart(a, b) === 2;
const NAMES = { [KNIGHT]: 'knight', [BISHOP]: 'bishop' };
// One short line for a hint: what to do now and why, but not yet with which move.
export function stepOf(pos, m) {
  const side = pos.turn, kind = kindOf(pos, side), type = typeOn(pos, moveFrom(m)), mate = shortMate(pos);
  if (mate?.length === 1) return 'You can checkmate right now. Look at every check.';
  if (mate) return 'Nearly there: checkmate in two moves.';
  const isKing = type === KING, before = roomOf(pos, side).length, isInDanger = !isKing && pos.isAttacked(moveFrom(m), side ^ 1) && !pos.isAttacked(moveFrom(m), side);
  const wasFacing = isFaceToFace(pos.kings), wasOnEdge = isOnEdge(pos.kings[side ^ 1]);
  pos.make(m);
  const isCheck = pos.inCheck(), room = roomOf(pos, side).length, facing = isFaceToFace(pos.kings);
  pos.undo();
  if (kind === `${PAWN}`) return !isKing ? 'The way is clear. Walk the pawn.' : facing ? 'Stand face to face with their king, so it has to step aside.' : 'King first! Clear the way for the pawn.';
  if (isInDanger) return `Your ${type === QUEEN ? 'queen' : type === ROOK ? 'rook' : NAMES[type]} is too close to their king. Move it away.`;
  if (METHODS[kind] === ladder) return isKing ? 'Bring your king closer.' : isCheck ? 'Give check on the next row, while the other piece holds this one.' : 'Hold a row, so their king can\'t cross it.';
  if (isKing) return facing ? 'Put the kings face to face.' : wasOnEdge && kind !== `${[KNIGHT, BISHOP]}` ? 'Their king is at the edge. Bring yours to help.' : 'The box holds. Bring your king closer.';
  if (kind === `${[KNIGHT, BISHOP]}`) return wasOnEdge ? 'Push their king along the edge, to a corner of your bishop\'s color.' : 'Push their king to the edge, all three together.';
  if (kind === `${[BISHOP, BISHOP]}`) return room < before ? 'Bishops side by side: push the wall forward.' : 'Keep the wall, and take away a way out.';
  if (type === BISHOP || type === KNIGHT) return `Bring your ${NAMES[type]} to help.`;
  if (isCheck) return wasFacing ? 'The kings stand face to face. A check pushes theirs back.' : 'A check pushes their king back.';
  if (room < before) return 'Make the box smaller.';
  return type === QUEEN ? 'Keep the box shut with your queen, but leave their king a square.' : 'Keep the box and wait one move. Their king has to give way.';
}

// ---------- what a move of the player's did ----------
const MUCH = 8; // squares
// How big the box is at most after this move and their answer.
function roomAfter(pos, m) {
  const side = pos.turn;
  pos.make(m);
  let most = 0;
  for (const r of pos.legalMoves()) { pos.make(r); most = Math.max(most, roomOf(pos, side).length); pos.undo(); }
  pos.undo();
  return most;
}

// Did the move `m` leave the method? Any other move that still wins is fine, so this is null for nearly all of them.
// { kind: 'draw', line }: the pawn can't be a queen any more, and `line` is how it could have been.
// { kind: 'open', from, to }: their king got out of the box, which a better move would have kept. It is still a win.
export function methodSlip(engine, pos, m) {
  const side = pos.turn, kind = kindOf(pos, side);
  if (!(kind in METHODS)) return null;
  if (kind === `${PAWN}`) {
    if (!pawnWinsIn(pos, side)) return null;
    const after = pos.clone(); after.make(m);
    return !isPawnEnding(after, side) || pawnWinsIn(after, side) ? null : { kind: 'draw', line: pawnLine(pos) };
  }
  if (!hasBox(pos, side)) return null;
  const from = roomOf(pos, side).length, to = roomAfter(pos, m);
  if (to < from + MUCH) return null;
  return roomAfter(pos, methodMove(engine, pos)) + MUCH > to ? null : { kind: 'open', from, to };
}

// Both sides play as well as they can, until the pawn is a queen.
function pawnLine(start) {
  const pos = start.clone(), side = pos.turn, line = [];
  while (isPawnEnding(pos, side)) {
    let m = 0, most = -1;
    if (pos.turn === side) m = pawnMove(pos, side);
    else for (const r of pos.legalMoves()) { pos.make(r); const plies = pawnWinsIn(pos, side); pos.undo(); if (plies > most) { most = plies; m = r; } }
    pos.make(m); line.push(m);
  }
  return line;
}
