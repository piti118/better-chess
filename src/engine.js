// A small alpha-beta chess engine. It limits itself by node count, not by clock,
// so the same position gets the same answer on every device.
import { Position, ALL_SQUARES, PAWN, KNIGHT, BISHOP, ROOK, QUEEN, KING, moveTo, moveFrom, movePromo } from './chess.js';

export const MATE = 30000;
const MATE_ZONE = MATE - 1000, INFINITY = 32000, MAX_DEPTH = 40, MAX_PLY = 64;
const PHASE = [0, 0, 1, 1, 2, 4, 0], FULL_PHASE = 24;
const VALUE_MG = [0, 88, 320, 335, 485, 960, 0];
const VALUE_EG = [0, 112, 305, 330, 525, 970, 0];
const ORDER_VALUE = [0, 100, 320, 330, 500, 950, 2000];

// Piece-square tables, written as seen by White with rank 8 on top.
const TABLES = {
  [PAWN]: [0,0,0,0,0,0,0,0, 50,50,50,50,50,50,50,50, 12,12,20,30,30,20,12,12, 5,5,10,26,26,10,5,5,
    0,0,2,24,24,2,0,0, 5,-3,-8,2,2,-8,-3,5, 5,10,10,-22,-22,10,10,5, 0,0,0,0,0,0,0,0],
  [KNIGHT]: [-50,-40,-30,-30,-30,-30,-40,-50, -40,-20,0,0,0,0,-20,-40, -30,0,12,16,16,12,0,-30, -30,5,16,20,20,16,5,-30,
    -30,0,15,20,20,15,0,-30, -30,5,12,14,14,12,5,-30, -40,-20,0,5,5,0,-20,-40, -50,-36,-30,-30,-30,-30,-36,-50],
  [BISHOP]: [-20,-10,-10,-10,-10,-10,-10,-20, -10,0,0,0,0,0,0,-10, -10,0,5,10,10,5,0,-10, -10,6,6,10,10,6,6,-10,
    -10,0,12,10,10,12,0,-10, -10,10,10,10,10,10,10,-10, -10,8,0,2,2,0,8,-10, -20,-10,-14,-10,-10,-14,-10,-20],
  [ROOK]: [0,0,0,0,0,0,0,0, 8,12,12,12,12,12,12,8, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5,
    -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, 0,0,3,7,7,3,0,0],
  [QUEEN]: [-20,-10,-10,-5,-5,-10,-10,-20, -10,0,0,0,0,0,0,-10, -10,0,5,5,5,5,0,-10, -5,0,5,5,5,5,0,-5,
    -5,0,5,5,5,5,0,-5, -10,2,5,5,5,5,0,-10, -10,0,2,3,3,0,0,-10, -20,-10,-10,0,-5,-10,-10,-20],
  [KING]: [-30,-40,-40,-50,-50,-40,-40,-30, -30,-40,-40,-50,-50,-40,-40,-30, -30,-40,-40,-50,-50,-40,-40,-30, -30,-40,-40,-50,-50,-40,-40,-30,
    -20,-30,-30,-40,-40,-30,-30,-20, -10,-20,-20,-24,-24,-20,-20,-10, 15,15,-5,-15,-15,-5,15,15, 20,32,12,-4,0,8,34,20],
};
const KING_ENDGAME = [-50,-40,-30,-20,-20,-30,-40,-50, -30,-20,-10,0,0,-10,-20,-30, -30,-10,20,30,30,20,-10,-30, -30,-10,30,40,40,30,-10,-30,
  -30,-10,30,40,40,30,-10,-30, -30,-10,20,30,30,20,-10,-30, -30,-30,0,0,0,0,-30,-30, -50,-30,-30,-30,-30,-30,-30,-50];
const PASSED_MG = [0, 0, 5, 10, 22, 45, 80, 0], PASSED_EG = [0, 8, 14, 28, 55, 95, 150, 0];

const MG = new Int16Array(16 * 128), EG = new Int16Array(16 * 128);
for (let type = PAWN; type <= KING; type++) {
  for (const s of ALL_SQUARES) {
    const rank = s >> 4, file = s & 7;
    for (const color of [0, 1]) {
      const index = (color ? rank : 7 - rank) * 8 + file, key = (type | (color << 3)) * 128 + s;
      MG[key] = VALUE_MG[type] + TABLES[type][index];
      EG[key] = VALUE_EG[type] + (type === KING ? KING_ENDGAME[index] : TABLES[type][index]);
    }
  }
}

const BISHOP_STEPS = [-17, -15, 15, 17], ROOK_STEPS = [-16, -1, 1, 16];
const centerDistance = (s) => Math.max(Math.abs((s & 7) - 3.5), Math.abs((s >> 4) - 3.5));
const distance = (a, b) => Math.max(Math.abs((a & 7) - (b & 7)), Math.abs((a >> 4) - (b >> 4)));

// lowest[c][file] / highest[c][file]: pawn ranks per file, files shifted by 1 to avoid edge checks.
const lowest = [new Int8Array(10), new Int8Array(10)], highest = [new Int8Array(10), new Int8Array(10)];
const pawnCount = [new Int8Array(10), new Int8Array(10)];

// A bishop and a knight can only checkmate in a corner of the bishop's color, so the king is driven there, not just to the edge.
const BISHOP_AND_KNIGHT = VALUE_EG[BISHOP] + VALUE_EG[KNIGHT];
function cornerDrive(board, king) {
  const bishop = ALL_SQUARES.find((s) => (board[s] & 7) === BISHOP), knight = ALL_SQUARES.find((s) => (board[s] & 7) === KNIGHT);
  const isLight = ((bishop >> 4) + bishop) & 1, file = king & 7, rank = king >> 4;
  const far = isLight ? Math.min(file + 7 - rank, 7 - file + rank) : Math.min(file + rank, 14 - file - rank);
  return (14 - far) * 30 + centerDistance(king) * 10 - distance(knight, king) * 4;
}

// Static score in centipawns for the side to move.
export function evaluate(pos) {
  const { board } = pos;
  let mg = 0, eg = 0, phase = 0;
  const bishops = [0, 0], pawns = [0, 0], material = [0, 0];
  for (let c = 0; c < 2; c++) { lowest[c].fill(9); highest[c].fill(-1); pawnCount[c].fill(0); }
  for (let s = 0; s < 128; s++) {
    if (s & 0x88) { s += 7; continue; }
    if ((board[s] & 7) !== PAWN) continue;
    const c = board[s] >> 3, f = (s & 7) + 1, r = s >> 4;
    pawnCount[c][f]++; pawns[c]++;
    if (r < lowest[c][f]) lowest[c][f] = r;
    if (r > highest[c][f]) highest[c][f] = r;
  }
  for (let s = 0; s < 128; s++) {
    if (s & 0x88) { s += 7; continue; }
    const p = board[s];
    if (!p) continue;
    const type = p & 7, c = p >> 3, sign = c ? -1 : 1, f = (s & 7) + 1, r = s >> 4;
    let m = MG[p * 128 + s], e = EG[p * 128 + s];
    phase += PHASE[type];
    material[c] += VALUE_EG[type];
    if (type === PAWN) {
      if (pawnCount[c][f] > 1) { m -= 8; e -= 14; }
      if (!pawnCount[c][f - 1] && !pawnCount[c][f + 1]) { m -= 10; e -= 12; }
      const passed = c === 0
        ? highest[1][f - 1] <= r && highest[1][f] <= r && highest[1][f + 1] <= r
        : lowest[0][f - 1] >= r && lowest[0][f] >= r && lowest[0][f + 1] >= r;
      if (passed) { const row = c ? 7 - r : r; m += PASSED_MG[row]; e += PASSED_EG[row]; }
    } else if (type === KING) {
      const up = c ? -16 : 16;
      let shield = 0;
      for (let d = -1; d <= 1; d++) {
        const near = s + up + d, far = near + up;
        if (near & 0x88) continue;
        if (board[near] === (PAWN | (c << 3))) shield += 10;
        else if (!(far & 0x88) && board[far] === (PAWN | (c << 3))) shield += 5;
        else if (!pawnCount[c][(near & 7) + 1]) shield -= 12;
      }
      m += shield;
    } else if (type !== KNIGHT) {
      let open = 0;
      if (type !== ROOK) for (let i = 0; i < 4; i++) for (let t = s + BISHOP_STEPS[i]; !(t & 0x88); t += BISHOP_STEPS[i]) { open++; if (board[t]) break; }
      if (type !== BISHOP) for (let i = 0; i < 4; i++) for (let t = s + ROOK_STEPS[i]; !(t & 0x88); t += ROOK_STEPS[i]) { open++; if (board[t]) break; }
      if (type === BISHOP) { bishops[c]++; m += open * 4 - 24; e += open * 4 - 24; }
      else if (type === ROOK) {
        m += open * 2 - 12; e += open * 4 - 24;
        if (!pawnCount[c][f]) m += pawnCount[c ^ 1][f] ? 10 : 22;
      } else { m += open - 12; e += open * 2 - 24; }
    }
    mg += sign * m; eg += sign * e;
  }
  if (!pawns[0] && !pawns[1] && material[0] < 340 && material[1] < 340) return 0;
  if (bishops[0] > 1) { mg += 25; eg += 45; }
  if (bishops[1] > 1) { mg -= 25; eg -= 45; }
  // With a decisive lead and a bare enemy king, drive that king to the edge so mate is found.
  const lead = material[0] - material[1], strong = lead > 0 ? 0 : 1;
  if (Math.abs(lead) > 400 && !pawns[strong ^ 1]) {
    const king = pos.kings[strong ^ 1], near = (7 - distance(pos.kings[0], pos.kings[1])) * 10;
    const drive = near + (material[strong] === BISHOP_AND_KNIGHT && !pawns[strong] ? cornerDrive(board, king) : centerDistance(king) * 20);
    eg += strong ? -drive : drive;
  }
  // A side without pawns and barely ahead usually cannot win.
  if (Math.abs(lead) < 400 && !pawns[strong] && phase < 8) eg = (eg / 4) | 0;
  phase = Math.min(phase, FULL_PHASE);
  const score = ((mg * phase + eg * (FULL_PHASE - phase)) / FULL_PHASE) | 0;
  return (pos.turn ? -score : score) + 10;
}

const TT_SIZE = 1 << 19, TT_MASK = TT_SIZE - 1;
const EXACT = 1, LOWER = 2, UPPER = 3;
const STOP = { stop: true };

export class Engine {
  constructor() {
    this.ttHi = new Int32Array(TT_SIZE); this.ttLo = new Int32Array(TT_SIZE);
    this.ttMove = new Int32Array(TT_SIZE); this.ttScore = new Int16Array(TT_SIZE);
    this.ttInfo = new Int16Array(TT_SIZE); // depth * 4 + bound
    this.moves = Array.from({ length: MAX_PLY + 8 }, () => new Int32Array(256));
    this.order = Array.from({ length: MAX_PLY + 8 }, () => new Int32Array(256));
    this.pv = Array.from({ length: MAX_PLY + 8 }, () => []);
    this.reset();
  }

  // Forget everything, so results never depend on what was analyzed before.
  reset() {
    this.ttInfo.fill(0); this.ttMove.fill(0);
    this.killers = new Int32Array((MAX_PLY + 8) * 2);
    this.history = new Int32Array(16 * 128);
  }

  // Returns { score, depth, pv, nodes }. Score is centipawns for the side to move; see mateIn().
  // `avoidsRepeats` is for whoever plays the move: no position of the game comes up twice.
  search(pos, { nodes = 100000, maxDepth = MAX_DEPTH, avoidsRepeats = false } = {}) {
    this.nodes = 0; this.limit = nodes; this.start = avoidsRepeats ? 0 : pos.ply;
    this.reset();
    const base = pos.ply;
    let result = { score: 0, depth: 0, pv: [], nodes: 0 };
    if (!pos.legalMoves().length) return { ...result, score: pos.inCheck() ? -MATE : 0 };
    try {
      for (let depth = 1; depth <= maxDepth; depth++) {
        const score = this.negamax(pos, -INFINITY, INFINITY, depth, 0, true);
        result = { score, depth, pv: this.pv[0].slice(), nodes: this.nodes };
        if (Math.abs(score) > MATE_ZONE && MATE - Math.abs(score) <= depth) break;
      }
    } catch (error) {
      if (error !== STOP) throw error;
      while (pos.ply > base) pos.undo();
    }
    result.nodes = this.nodes;
    result.pv = this.dropUnforcedMate(pos, result);
    return result;
  }

  // The last moves of a line only look at captures, so they can stumble into a checkmate nobody has to allow.
  // When the score does not promise mate, cut the line before the move that walks into it.
  dropUnforcedMate(pos, { score, pv }) {
    if (Math.abs(score) > MATE_ZONE || pv.length < 2) return pv;
    for (const m of pv) pos.make(m);
    const isMate = pos.inCheck() && !pos.legalMoves().length;
    for (let i = 0; i < pv.length; i++) pos.undo();
    return isMate ? pv.slice(0, Math.max(1, pv.length - 2)) : pv;
  }

  // Scores every legal move to a fixed depth, best first. Moves far behind the best get a rough score only.
  scoreMoves(pos, depth, margin = 500) {
    this.nodes = 0; this.limit = 80000; this.start = 0;
    this.reset();
    const base = pos.ply;
    let scored = pos.legalMoves().map((move) => ({ move, score: 0 }));
    try {
      for (let d = 1; d <= depth; d++) {
        let best = -INFINITY;
        const next = [];
        for (const { move } of scored) {
          pos.make(move);
          const floor = Math.max(-INFINITY, best - margin);
          const score = -this.negamax(pos, -INFINITY, -floor, d - 1, 1, true);
          pos.undo();
          best = Math.max(best, score);
          next.push({ move, score });
        }
        scored = next.sort((a, b) => b.score - a.score);
      }
    } catch (error) {
      if (error !== STOP) throw error;
      while (pos.ply > base) pos.undo();
    }
    return scored;
  }

  countNode() { if (++this.nodes > this.limit) throw STOP; }

  // Coming back to a position within the search leads nowhere. Coming back to one from earlier in the game is no draw yet,
  // so a review waits for the third time. The computer avoids the second already, or it would go in circles.
  isDraw(pos) {
    if (pos.half >= 100) return true;
    let seen = 0;
    for (let i = pos.ply - 2, end = pos.ply - pos.half; i >= 0 && i >= end; i -= 2) {
      if (pos.undoLo[i] === pos.lo && pos.undoHi[i] === pos.hi && (i >= this.start || ++seen === 2)) return true;
    }
    return false;
  }

  negamax(pos, alpha, beta, depth, ply, allowNull) {
    const pv = this.pv[ply];
    pv.length = 0;
    if (ply > 0) {
      if (this.isDraw(pos)) return 0;
      // A shorter mate elsewhere cannot be improved on from here.
      alpha = Math.max(alpha, -MATE + ply); beta = Math.min(beta, MATE - ply - 1);
      if (alpha >= beta) return alpha;
    }
    const inCheck = pos.inCheck();
    if (inCheck) depth++;
    if (depth <= 0 || ply >= MAX_PLY) return this.quiesce(pos, alpha, beta, ply);
    this.countNode();

    const isPv = beta - alpha > 1, slot = pos.lo & TT_MASK;
    let hashMove = 0;
    if (this.ttInfo[slot] && this.ttHi[slot] === pos.hi && this.ttLo[slot] === pos.lo) {
      hashMove = this.ttMove[slot];
      const info = this.ttInfo[slot], bound = info & 3;
      if (!isPv && ply > 0 && info >> 2 >= depth) {
        let score = this.ttScore[slot];
        if (score > MATE_ZONE) score -= ply; else if (score < -MATE_ZONE) score += ply;
        if (bound === EXACT || (bound === LOWER && score >= beta) || (bound === UPPER && score <= alpha)) return score;
      }
    }

    if (!isPv && !inCheck && Math.abs(beta) < MATE_ZONE) {
      const still = evaluate(pos);
      if (depth <= 3 && still - 120 * depth >= beta) return still;
      if (allowNull && depth >= 3 && still >= beta && this.hasPieces(pos)) {
        pos.makeNull();
        const score = -this.negamax(pos, -beta, -beta + 1, depth - 3 - (depth > 6 ? 1 : 0), ply + 1, false);
        pos.undo();
        if (score >= beta) return score > MATE_ZONE ? beta : score;
      }
    }

    const moves = this.moves[ply], order = this.order[ply], count = pos.pseudoMoves(moves);
    this.scoreOrder(pos, moves, order, count, hashMove, ply);
    let best = -INFINITY, bestMove = 0, bound = UPPER, legal = 0;
    for (let i = 0; i < count; i++) {
      const m = this.pick(moves, order, count, i);
      const quiet = !pos.board[moveTo(m)] && !movePromo(m), key = pos.board[moveFrom(m)] * 128 + moveTo(m);
      if (!pos.make(m)) { pos.undo(); continue; }
      legal++;
      let score;
      if (legal === 1) score = -this.negamax(pos, -beta, -alpha, depth - 1, ply + 1, true);
      else {
        let reduce = 0;
        if (quiet && depth >= 3 && legal > 4 && !inCheck && !pos.inCheck()) reduce = legal > 12 && depth > 4 ? 2 : 1;
        score = -this.negamax(pos, -alpha - 1, -alpha, depth - 1 - reduce, ply + 1, true);
        if (score > alpha && reduce) score = -this.negamax(pos, -alpha - 1, -alpha, depth - 1, ply + 1, true);
        if (score > alpha && score < beta) score = -this.negamax(pos, -beta, -alpha, depth - 1, ply + 1, true);
      }
      pos.undo();
      if (score <= best) continue;
      best = score; bestMove = m;
      if (score <= alpha) continue;
      alpha = score; bound = EXACT;
      const child = this.pv[ply + 1];
      pv.length = 0; pv.push(m);
      for (let k = 0; k < child.length; k++) pv.push(child[k]);
      if (score >= beta) {
        bound = LOWER;
        if (quiet) {
          if (this.killers[ply * 2] !== m) { this.killers[ply * 2 + 1] = this.killers[ply * 2]; this.killers[ply * 2] = m; }
          this.history[key] += depth * depth;
        }
        break;
      }
    }
    if (!legal) return inCheck ? -MATE + ply : 0;
    let stored = best;
    if (stored > MATE_ZONE) stored += ply; else if (stored < -MATE_ZONE) stored -= ply;
    this.ttHi[slot] = pos.hi; this.ttLo[slot] = pos.lo; this.ttMove[slot] = bestMove;
    this.ttScore[slot] = stored; this.ttInfo[slot] = (Math.max(depth, 0) << 2) | bound;
    return best;
  }

  // Follows captures until the position is calm, so exchanges are never judged halfway.
  quiesce(pos, alpha, beta, ply) {
    this.pv[ply].length = 0;
    this.countNode();
    const still = evaluate(pos);
    if (ply >= MAX_PLY || still >= beta) return still;
    let best = still;
    if (still > alpha) alpha = still;
    const moves = this.moves[ply], order = this.order[ply], count = pos.pseudoMoves(moves, true);
    this.scoreOrder(pos, moves, order, count, 0, ply);
    for (let i = 0; i < count; i++) {
      const m = this.pick(moves, order, count, i);
      const victim = ORDER_VALUE[pos.board[moveTo(m)] & 7] || 100;
      if (!movePromo(m)) {
        if (still + victim + 180 <= alpha) continue;
        if (this.losesToPawn(pos, m, victim)) continue;
      }
      if (!pos.make(m)) { pos.undo(); continue; }
      const score = -this.quiesce(pos, -beta, -alpha, ply + 1);
      pos.undo();
      if (score <= best) continue;
      best = score;
      if (score <= alpha) continue;
      alpha = score;
      const pv = this.pv[ply], child = this.pv[ply + 1];
      pv.length = 0; pv.push(m);
      for (let k = 0; k < child.length; k++) pv.push(child[k]);
      if (score >= beta) break;
    }
    return best;
  }

  losesToPawn(pos, m, victim) {
    const to = moveTo(m);
    if (ORDER_VALUE[pos.board[moveFrom(m)] & 7] <= victim + 50) return false;
    const pawn = PAWN | ((pos.turn ^ 1) << 3), up = pos.turn ? -16 : 16;
    const a = to + up - 1, b = to + up + 1;
    return (!(a & 0x88) && pos.board[a] === pawn) || (!(b & 0x88) && pos.board[b] === pawn);
  }

  // Passing is only a safe test when the side has enough pieces that being forced to move rarely hurts.
  hasPieces(pos) {
    const side = pos.turn << 3;
    let count = 0;
    for (let s = 0; s < 128; s++) {
      if (s & 0x88) { s += 7; continue; }
      const p = pos.board[s], type = p & 7;
      if (p && (p & 8) === side && type > PAWN && type < KING) count += type >= ROOK ? 2 : 1;
    }
    return count > 1;
  }

  scoreOrder(pos, moves, order, count, hashMove, ply) {
    for (let i = 0; i < count; i++) {
      const m = moves[i], victim = pos.board[moveTo(m)] & 7;
      if (m === hashMove) order[i] = 2e9;
      else if (victim || movePromo(m)) order[i] = 1e9 + ORDER_VALUE[victim] * 16 - ORDER_VALUE[pos.board[moveFrom(m)] & 7] + ORDER_VALUE[movePromo(m)] * 16;
      else if (m === this.killers[ply * 2]) order[i] = 9e8;
      else if (m === this.killers[ply * 2 + 1]) order[i] = 8e8;
      else order[i] = Math.min(this.history[pos.board[moveFrom(m)] * 128 + moveTo(m)], 7e8);
    }
  }

  pick(moves, order, count, i) {
    let best = i;
    for (let j = i + 1; j < count; j++) if (order[j] > order[best]) best = j;
    const m = moves[best], o = order[best];
    moves[best] = moves[i]; order[best] = order[i]; moves[i] = m; order[i] = o;
    return m;
  }
}

// Positive: side to move mates in that many of its own moves. Negative: gets mated. 0: no forced mate seen.
export function mateIn(score) {
  if (score > MATE_ZONE) return Math.ceil((MATE - score) / 2);
  if (score < -MATE_ZONE) return -Math.max(1, Math.ceil((MATE + score) / 2));
  return 0;
}

export function replay(startFen, ucis) {
  const pos = new Position(startFen);
  for (const uci of ucis) {
    const m = pos.findUci(uci);
    if (m === null) throw new Error(`Illegal move ${uci}`);
    pos.make(m);
  }
  return pos;
}
