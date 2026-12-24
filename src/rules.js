// Why a move is not allowed, in one plain line. Nothing here gives an opinion: it only names the rule in the way.
import { KING, ROOK, moveFrom, moveTo, isCastle, squareName } from './chess.js';
import { nameAt } from './coach.js';

const typeOn = (pos, s) => pos.board[s] & 7;
const isOwn = (pos, s) => pos.board[s] > 0 && pos.board[s] >> 3 === pos.turn;
const theirPiece = (pos, s) => `their ${nameAt(pos, s)} on ${squareName(s)}`;
const upper = (text) => text.charAt(0).toUpperCase() + text.slice(1);
const checkersOf = (pos) => pos.attackersOf(pos.kings[pos.turn], pos.turn ^ 1);
const homeOf = (side) => (side ? 116 : 4); // e8 or e1
// text: what to say. squares: what to mark. arrows: attacks to draw, each [from, to].
const reason = (text, squares = [], arrows = []) => ({ text, squares, arrows });

export function checkReason(pos) {
  const checkers = checkersOf(pos);
  return `${upper(checkers.map((s) => theirPiece(pos, s)).join(' and '))} ${checkers.length > 1 ? 'attack' : 'attacks'} your king.`;
}
export const checkArrows = (pos) => checkersOf(pos).map((s) => [s, pos.kings[pos.turn]]);

// Moving the king onto the rook also means castling. Returns that castling move if it is allowed.
export const castleOnto = (legal, from, to) => legal.find((m) => isCastle(m) && moveFrom(m) === from && to === (moveTo(m) > from ? from + 3 : from - 4));

// What a player who is in check can still do, from the moves that really are possible.
function waysOut(pos) {
  const legal = pos.legalMoves(), king = pos.kings[pos.turn], [checker] = checkersOf(pos), ways = [];
  if (legal.some((m) => moveFrom(m) === king)) ways.push('move your king');
  if (legal.some((m) => moveFrom(m) !== king && moveTo(m) !== checker)) ways.push('step in between');
  if (legal.some((m) => moveFrom(m) !== king && moveTo(m) === checker)) ways.push(`take the ${nameAt(pos, checker)}`);
  return ways.length ? ` You can ${ways.length > 1 ? `${ways.slice(0, -1).join(', ')} or ${ways.at(-1)}` : ways[0]}.` : '';
}

function whyNoCastle(pos, from, to) {
  const us = pos.turn, home = homeOf(us), isShort = to > from, corner = home + (isShort ? 3 : -4), right = (isShort ? 1 : 2) << (us * 2);
  if (!(pos.castling & right)) {
    const left = (s) => { for (let i = 0; i < pos.ply; i++) if (moveFrom(pos.undoMove[i]) === s || moveTo(pos.undoMove[i]) === s) return true; return false; };
    if (from !== home || left(home)) return reason("You can't castle, because your king has already moved in this game.");
    if (!isOwn(pos, corner) || typeOn(pos, corner) !== ROOK) return reason(`You can't castle on this side, because there is no rook of yours on ${squareName(corner)}.`);
    if (left(corner)) return reason("You can't castle on this side, because that rook has already moved in this game.", [corner]);
    return reason("You can't castle on this side, because your king or that rook has already moved.");
  }
  const [checker] = checkersOf(pos);
  if (checker !== undefined) return reason(`You can't castle while you are in check from ${theirPiece(pos, checker)}.${waysOut(pos)}`, [checker], checkArrows(pos));
  const step = isShort ? 1 : -1;
  for (let s = home + step; s !== corner; s += step) if (pos.board[s]) return reason(`You can't castle yet, because the ${nameAt(pos, s)} on ${squareName(s)} is in the way.`, [s]);
  for (const [s, verb] of [[home + step, 'pass over'], [home + 2 * step, 'land on']]) {
    const [attacker] = pos.attackersOf(s, us ^ 1);
    if (attacker !== undefined) return reason(`You can't castle right now, because your king would ${verb} ${squareName(s)}, and ${theirPiece(pos, attacker)} attacks that square.`, [attacker], [[attacker, s]]);
  }
  return null;
}

// Did moving the king like this mean castling? Two squares sideways, or onto the rook in the corner.
function isCastleTry(pos, from, to) {
  if (typeOn(pos, from) !== KING || from >> 4 !== homeOf(pos.turn) >> 4 || to >> 4 !== from >> 4) return false;
  const isCorner = [0, 7].includes(to & 7) && isOwn(pos, to) && typeOn(pos, to) === ROOK;
  return isCorner || Math.abs(to - from) === 2;
}

const pseudoFrom = (pos, from) => { const list = []; pos.pseudoMoves(list); return list.filter((m) => moveFrom(m) === from); };

// Why the piece on `from` can't go to `to`. null when that is simply not how the piece moves.
export function whyRefused(pos, from, to) {
  if (from < 0 || !isOwn(pos, from)) return null;
  if (isCastleTry(pos, from, to)) return whyNoCastle(pos, from, to);
  const m = pseudoFrom(pos, from).find((x) => moveTo(x) === to);
  return m === undefined || isCastle(m) ? null : whyUnsafe(pos, m, 'there');
}

// Why the piece on `from` can't move at all, although it is not just boxed in. null if there is nothing to explain.
export function whyStuck(pos, from) {
  if (!isOwn(pos, from)) return null;
  const moves = pseudoFrom(pos, from), legal = pos.legalMoves();
  if (!moves.length || !legal.length || legal.some((m) => moveFrom(m) === from)) return null;
  return typeOn(pos, from) === KING ? reason('Every square your king could step to is attacked.', [], pos.inCheck() ? checkArrows(pos) : []) : whyUnsafe(pos, moves[0], 'away');
}

// The move leaves the king in check. By which piece, and was it in check already?
function whyUnsafe(pos, m, where) {
  const from = moveFrom(m), to = moveTo(m), before = checkersOf(pos), name = nameAt(pos, from), isCapture = pos.board[to] > 0;
  pos.make(m);
  const king = pos.kings[pos.turn ^ 1], after = pos.attackersOf(king, pos.turn);
  pos.undo();
  const [attacker] = after;
  if (attacker === undefined) return null;
  if (typeOn(pos, from) === KING) {
    return isCapture ? reason(`Your king can't take the ${nameAt(pos, to)}, because ${theirPiece(pos, attacker)} protects it.`, [attacker], [[attacker, to]])
      : reason(`Your king can't go to ${squareName(to)}, because ${theirPiece(pos, attacker)} attacks that square.`, [attacker], [[attacker, to]]);
  }
  const still = after.find((s) => before.includes(s)), pinner = after.find((s) => !before.includes(s));
  if (pinner !== undefined) return reason(`Your ${name} is pinned. If it moves ${where}, ${theirPiece(pos, pinner)} can take your king.`, [from, pinner], [[pinner, king]]);
  return reason(`You are in check from ${theirPiece(pos, still)}, and your ${name} ${where === 'there' ? "doesn't stop that by going there" : "can't stop that"}.${waysOut(pos)}`, [still], [[still, king]]);
}
