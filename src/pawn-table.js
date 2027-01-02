// King and pawn against a king, worked out for every position there is. Here one step decides between a win and a draw,
// so looking ahead is not enough. It takes a moment, in the worker, the first time it is needed.
import { PAWN, KING, ALL_SQUARES } from './chess.js';

const STEPS = [-9, -8, -7, -1, 1, 7, 8, 9], UNKNOWN = 0, MOST = 255;
const fileOf = (s) => s & 7, rankOf = (s) => s >> 3;
const apart = (a, b) => Math.max(Math.abs(fileOf(a) - fileOf(b)), Math.abs(rankOf(a) - rankOf(b)));
const AROUND = Array.from({ length: 64 }, (_, s) => STEPS.map((step) => s + step).filter((to) => to >= 0 && to < 64 && apart(s, to) === 1));
const guards = (pawn, s) => rankOf(s) === rankOf(pawn) + 1 && Math.abs(fileOf(s) - fileOf(pawn)) === 1;
const indexOf = (isTheirs, mine, theirs, pawn) => (isTheirs ? 1 : 0) | mine << 1 | theirs << 7 | pawn << 13;

// For each position the half-moves until the pawn is a queen that can't be taken, or 0 if that can't be forced.
let table = null;
function build() {
  const plies = new Uint8Array(64 * 64 * 64 * 2), open = [];
  for (let pawn = 8; pawn < 56; pawn++) for (let mine = 0; mine < 64; mine++) for (let theirs = 0; theirs < 64; theirs++) {
    if (mine === pawn || theirs === pawn || apart(mine, theirs) < 2) continue;
    if (!guards(pawn, theirs)) open.push([mine, theirs, pawn, 0]);
    open.push([mine, theirs, pawn, 1]);
  }
  const isBy = (value, ply) => value !== UNKNOWN && value < ply;
  const winsNow = (mine, theirs, pawn, ply) => {
    const up = pawn + 8;
    if (up !== mine && up !== theirs) {
      if (up > 55) { if (apart(theirs, up) > 1 || apart(mine, up) === 1) return true; }
      else if (isBy(plies[indexOf(true, mine, theirs, up)], ply)) return true;
      else if (rankOf(pawn) === 1 && up + 8 !== mine && up + 8 !== theirs && isBy(plies[indexOf(true, mine, theirs, up + 8)], ply)) return true;
    }
    return AROUND[mine].some((to) => to !== pawn && apart(to, theirs) > 1 && isBy(plies[indexOf(true, to, theirs, pawn)], ply));
  };
  const losesNow = (mine, theirs, pawn, ply) => {
    let count = 0;
    for (const to of AROUND[theirs]) {
      if (apart(to, mine) < 2 || guards(pawn, to)) continue;
      if (to === pawn || !isBy(plies[indexOf(false, mine, to, pawn)], ply)) return false;
      count++;
    }
    return count > 0; // no move is stalemate, or a checkmate that a lone pawn can't give
  };
  let left = open;
  for (let ply = 1, idle = 0; idle < 2 && ply < MOST; ply++) {
    const isTheirs = ply % 2 === 0, before = left.length;
    left = left.filter(([mine, theirs, pawn, turn]) => {
      if (Boolean(turn) !== isTheirs || !(isTheirs ? losesNow : winsNow)(mine, theirs, pawn, ply)) return true;
      plies[indexOf(isTheirs, mine, theirs, pawn)] = ply;
      return false;
    });
    idle = left.length === before ? idle + 1 : 0;
  }
  return plies;
}

// Half-moves until the pawn of `side` is a safe queen, or 0 for a draw.
export function pawnWinsIn(pos, side) {
  table ??= build();
  const small = (s) => (side ? 7 - (s >> 4) : s >> 4) * 8 + (s & 7), pawn = ALL_SQUARES.find((s) => pos.board[s] === (PAWN | side << 3));
  return table[indexOf(pos.turn !== side, small(pos.kings[side]), small(pos.kings[side ^ 1]), small(pawn))];
}
export const isPawnEnding = (pos, side) => {
  const others = ALL_SQUARES.filter((s) => pos.board[s] && (pos.board[s] & 7) !== KING);
  return others.length === 1 && pos.board[others[0]] === (PAWN | side << 3);
};
