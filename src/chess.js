// Chess rules on a 0x88 board. No dependencies, usable in a page, a worker or Node.
// Squares: rank * 16 + file, a1 = 0, h8 = 119. Pieces: type 1..6, plus 8 for black.

export const PAWN = 1, KNIGHT = 2, BISHOP = 3, ROOK = 4, QUEEN = 5, KING = 6;
export const WHITE = 0, BLACK = 1;
export const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

const PIECE_LETTERS = ' PNBRQK';
const FLAG_EP = 1, FLAG_CASTLE = 2, FLAG_DOUBLE = 4;
const KNIGHT_STEPS = [-33, -31, -18, -14, 14, 18, 31, 33];
const KING_STEPS = [-17, -16, -15, -1, 1, 15, 16, 17];
const BISHOP_STEPS = [-17, -15, 15, 17];
const ROOK_STEPS = [-16, -1, 1, 16];
const STEPS = [null, null, KNIGHT_STEPS, BISHOP_STEPS, ROOK_STEPS, KING_STEPS, KING_STEPS];
const MAX_PLY = 2048;

// A move is one integer: from (7 bits), to (7 bits), promotion type (3 bits), flags (3 bits).
const encodeMove = (from, to, promo = 0, flags = 0) => from | (to << 7) | (promo << 14) | (flags << 17);
export const moveFrom = (m) => m & 127;
export const moveTo = (m) => (m >> 7) & 127;
export const movePromo = (m) => (m >> 14) & 7;
export const isCastle = (m) => ((m >> 17) & FLAG_CASTLE) !== 0;
// The rook's part of a castling move, written as a move of its own.
export const castledRook = (m) => { const to = moveTo(m), isShort = to > moveFrom(m); return isShort ? (to + 1) | ((to - 1) << 7) : (to - 2) | ((to + 1) << 7); };
export const isEnPassant = (m) => ((m >> 17) & FLAG_EP) !== 0;

export const pieceType = (p) => p & 7;
export const pieceColor = (p) => p >> 3;
export const squareName = (s) => 'abcdefgh'[s & 7] + ((s >> 4) + 1);
export const parseSquare = (name) => (name.charCodeAt(1) - 49) * 16 + name.charCodeAt(0) - 97;
export const moveToUci = (m) =>
  squareName(moveFrom(m)) + squareName(moveTo(m)) + (movePromo(m) ? PIECE_LETTERS[movePromo(m)].toLowerCase() : '');

// Castling rights lost when a move touches a square.
const RIGHTS_MASK = new Int8Array(128).fill(15);
RIGHTS_MASK[0] = 13; RIGHTS_MASK[7] = 14; RIGHTS_MASK[4] = 12;
RIGHTS_MASK[112] = 7; RIGHTS_MASK[119] = 11; RIGHTS_MASK[116] = 3;

// Zobrist keys from a fixed seed, so hashes are the same on every device.
let seed = 0x9e3779b9;
function random32() {
  seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5;
  return seed | 0;
}
const KEY_LO = Int32Array.from({ length: 16 * 128 }, random32);
const KEY_HI = Int32Array.from({ length: 16 * 128 }, random32);
const CASTLE_LO = Int32Array.from({ length: 16 }, random32);
const CASTLE_HI = Int32Array.from({ length: 16 }, random32);
const EP_LO = Int32Array.from({ length: 128 }, random32);
const EP_HI = Int32Array.from({ length: 128 }, random32);
const TURN_LO = random32(), TURN_HI = random32();

export class Position {
  constructor(fen = START_FEN) {
    this.board = new Int8Array(128);
    this.kings = [-1, -1];
    this.undoMove = new Int32Array(MAX_PLY);
    this.undoCaptured = new Int8Array(MAX_PLY);
    this.undoCastling = new Int8Array(MAX_PLY);
    this.undoEp = new Int16Array(MAX_PLY);
    this.undoHalf = new Int16Array(MAX_PLY);
    this.undoLo = new Int32Array(MAX_PLY);
    this.undoHi = new Int32Array(MAX_PLY);
    this.load(fen);
  }

  load(fen) {
    const [placement, turn, castling, ep, half, full] = String(fen).trim().split(/\s+/);
    const rows = (placement || '').split('/');
    if (rows.length !== 8) throw new Error('Invalid FEN: need 8 ranks');
    this.board.fill(0);
    this.kings = [-1, -1];
    this.ply = 0;
    rows.forEach((row, i) => {
      let file = 0;
      for (const ch of row) {
        if (ch >= '1' && ch <= '8') { file += Number(ch); continue; }
        const type = PIECE_LETTERS.indexOf(ch.toUpperCase());
        if (type < 1 || file > 7) throw new Error('Invalid FEN: bad piece placement');
        const color = ch === ch.toUpperCase() ? WHITE : BLACK;
        const square = (7 - i) * 16 + file++;
        this.board[square] = type | (color << 3);
        if (type === KING) {
          if (this.kings[color] >= 0) throw new Error('Invalid FEN: too many kings');
          this.kings[color] = square;
        }
      }
      if (file !== 8) throw new Error('Invalid FEN: rank is not 8 files');
    });
    if (this.kings[0] < 0 || this.kings[1] < 0) throw new Error('Invalid FEN: missing king');
    this.turn = turn === 'b' ? BLACK : WHITE;
    if (this.isAttacked(this.kings[this.turn ^ 1], this.turn)) throw new Error('Invalid FEN: side not to move is in check');
    this.castling = 0;
    const rights = [['K', 1, 4, 7, 0], ['Q', 2, 4, 0, 0], ['k', 4, 116, 119, 8], ['q', 8, 116, 112, 8]];
    for (const [letter, bit, king, rook, side] of rights) {
      if ((castling || '').includes(letter) && this.board[king] === (KING | side) && this.board[rook] === (ROOK | side)) {
        this.castling |= bit;
      }
    }
    this.ep = -1;
    if (/^[a-h][36]$/.test(ep || '')) this.setEnPassant(parseSquare(ep));
    this.half = Math.max(0, parseInt(half, 10) || 0);
    this.full = Math.max(1, parseInt(full, 10) || 1);
    this.computeHash();
  }

  // Only remember en passant when a pawn can really use it, so repetitions compare correctly.
  setEnPassant(square) {
    const pawn = PAWN | (this.turn << 3);
    const back = this.turn === WHITE ? -16 : 16;
    const left = square + back - 1, right = square + back + 1;
    const usable = (!(left & 0x88) && this.board[left] === pawn) || (!(right & 0x88) && this.board[right] === pawn);
    this.ep = usable ? square : -1;
  }

  computeHash() {
    let lo = CASTLE_LO[this.castling], hi = CASTLE_HI[this.castling];
    for (let s = 0; s < 128; s++) {
      if (s & 0x88) { s += 7; continue; }
      const p = this.board[s];
      if (p) { lo ^= KEY_LO[p * 128 + s]; hi ^= KEY_HI[p * 128 + s]; }
    }
    if (this.ep >= 0) { lo ^= EP_LO[this.ep]; hi ^= EP_HI[this.ep]; }
    if (this.turn) { lo ^= TURN_LO; hi ^= TURN_HI; }
    this.lo = lo; this.hi = hi;
  }

  fen() {
    const rows = [];
    for (let r = 7; r >= 0; r--) {
      let row = '', empty = 0;
      for (let f = 0; f < 8; f++) {
        const p = this.board[r * 16 + f];
        if (!p) { empty++; continue; }
        if (empty) { row += empty; empty = 0; }
        const letter = PIECE_LETTERS[p & 7];
        row += p >> 3 ? letter.toLowerCase() : letter;
      }
      rows.push(row + (empty || ''));
    }
    const rights = ['K', 'Q', 'k', 'q'].filter((_, i) => this.castling & (1 << i)).join('') || '-';
    const ep = this.ep >= 0 ? squareName(this.ep) : '-';
    return `${rows.join('/')} ${this.turn ? 'b' : 'w'} ${rights} ${ep} ${this.half} ${this.full}`;
  }

  clone() { return new Position(this.fen()); }

  isAttacked(square, by) {
    const board = this.board, side = by << 3;
    const pawnRow = by === WHITE ? -16 : 16;
    let s = square + pawnRow - 1;
    if (!(s & 0x88) && board[s] === (PAWN | side)) return true;
    s = square + pawnRow + 1;
    if (!(s & 0x88) && board[s] === (PAWN | side)) return true;
    for (let i = 0; i < 8; i++) {
      s = square + KNIGHT_STEPS[i];
      if (!(s & 0x88) && board[s] === (KNIGHT | side)) return true;
      s = square + KING_STEPS[i];
      if (!(s & 0x88) && board[s] === (KING | side)) return true;
    }
    for (let i = 0; i < 4; i++) {
      let step = BISHOP_STEPS[i];
      for (s = square + step; !(s & 0x88); s += step) {
        const p = board[s];
        if (!p) continue;
        if (p === (BISHOP | side) || p === (QUEEN | side)) return true;
        break;
      }
      step = ROOK_STEPS[i];
      for (s = square + step; !(s & 0x88); s += step) {
        const p = board[s];
        if (!p) continue;
        if (p === (ROOK | side) || p === (QUEEN | side)) return true;
        break;
      }
    }
    return false;
  }

  inCheck() { return this.isAttacked(this.kings[this.turn], this.turn ^ 1); }

  // Squares a piece attacks from where it stands (pawn pushes are not attacks).
  attacksFrom(square) {
    const p = this.board[square], type = p & 7, out = [];
    if (!type) return out;
    if (type === PAWN) {
      const up = p >> 3 ? -16 : 16;
      for (const s of [square + up - 1, square + up + 1]) if (!(s & 0x88)) out.push(s);
      return out;
    }
    const slides = type === BISHOP || type === ROOK || type === QUEEN;
    for (const step of STEPS[type]) {
      for (let s = square + step; !(s & 0x88); s += step) {
        out.push(s);
        if (!slides || this.board[s]) break;
      }
    }
    return out;
  }

  // Squares of all pieces of one color that attack the given square.
  attackersOf(square, by) {
    const out = [];
    for (const s of ALL_SQUARES) {
      const p = this.board[s];
      if (p && p >> 3 === by && this.attacksFrom(s).includes(square)) out.push(s);
    }
    return out;
  }

  // Fills `out` with moves that may leave the king in check; returns the count.
  pseudoMoves(out, capturesOnly = false) {
    const board = this.board, us = this.turn, side = us << 3;
    const up = us === WHITE ? 16 : -16, homeRow = us === WHITE ? 1 : 6, lastRow = us === WHITE ? 7 : 0;
    let n = 0;
    for (let from = 0; from < 128; from++) {
      if (from & 0x88) { from += 7; continue; }
      const p = board[from];
      if (!p || p >> 3 !== us) continue;
      const type = p & 7;
      if (type === PAWN) {
        for (let d = -1; d <= 1; d += 2) {
          const to = from + up + d;
          if (to & 0x88) continue;
          if (board[to] ? board[to] >> 3 !== us : to === this.ep) {
            if (to >> 4 === lastRow) for (let q = QUEEN; q >= KNIGHT; q--) out[n++] = encodeMove(from, to, q);
            else out[n++] = encodeMove(from, to, 0, board[to] ? 0 : FLAG_EP);
          }
        }
        const one = from + up;
        if (board[one]) continue;
        if (one >> 4 === lastRow) {
          const least = capturesOnly ? QUEEN : KNIGHT;
          for (let q = QUEEN; q >= least; q--) out[n++] = encodeMove(from, one, q);
        } else if (!capturesOnly) {
          out[n++] = encodeMove(from, one);
          if (from >> 4 === homeRow && !board[one + up]) out[n++] = encodeMove(from, one + up, 0, FLAG_DOUBLE);
        }
        continue;
      }
      const steps = STEPS[type], slides = type > KNIGHT && type < KING;
      for (let i = 0; i < steps.length; i++) {
        const step = steps[i];
        for (let to = from + step; !(to & 0x88); to += step) {
          const target = board[to];
          if (!target) { if (!capturesOnly) out[n++] = encodeMove(from, to); }
          else { if (target >> 3 !== us) out[n++] = encodeMove(from, to); break; }
          if (!slides) break;
        }
      }
      if (type === KING && !capturesOnly) {
        const them = us ^ 1, home = us === WHITE ? 4 : 116;
        const short = us === WHITE ? 1 : 4, long = us === WHITE ? 2 : 8;
        if (from !== home || !(this.castling & (short | long)) || this.isAttacked(home, them)) continue;
        if (this.castling & short && !board[home + 1] && !board[home + 2] && !this.isAttacked(home + 1, them)) {
          out[n++] = encodeMove(home, home + 2, 0, FLAG_CASTLE);
        }
        if (this.castling & long && !board[home - 1] && !board[home - 2] && !board[home - 3] && !this.isAttacked(home - 1, them)) {
          out[n++] = encodeMove(home, home - 2, 0, FLAG_CASTLE);
        }
      }
    }
    return n;
  }

  // Plays a pseudo-legal move. Returns false (with the move still made) if it leaves the king in check.
  make(m) {
    const board = this.board, i = this.ply++, us = this.turn, side = us << 3;
    const from = m & 127, to = (m >> 7) & 127, promo = (m >> 14) & 7, flags = m >> 17;
    const piece = board[from];
    let captured = board[to], lo = this.lo, hi = this.hi;
    this.undoMove[i] = m; this.undoCastling[i] = this.castling; this.undoEp[i] = this.ep;
    this.undoHalf[i] = this.half; this.undoLo[i] = lo; this.undoHi[i] = hi;
    if (this.ep >= 0) { lo ^= EP_LO[this.ep]; hi ^= EP_HI[this.ep]; }
    if (captured) { lo ^= KEY_LO[captured * 128 + to]; hi ^= KEY_HI[captured * 128 + to]; }
    if (flags & FLAG_EP) {
      const s = us === WHITE ? to - 16 : to + 16;
      captured = board[s]; board[s] = 0;
      lo ^= KEY_LO[captured * 128 + s]; hi ^= KEY_HI[captured * 128 + s];
    }
    this.undoCaptured[i] = captured;
    const placed = promo ? promo | side : piece;
    board[from] = 0; board[to] = placed;
    lo ^= KEY_LO[piece * 128 + from] ^ KEY_LO[placed * 128 + to];
    hi ^= KEY_HI[piece * 128 + from] ^ KEY_HI[placed * 128 + to];
    if ((piece & 7) === KING) this.kings[us] = to;
    if (flags & FLAG_CASTLE) {
      const rookFrom = to > from ? to + 1 : to - 2, rookTo = to > from ? to - 1 : to + 1, rook = ROOK | side;
      board[rookFrom] = 0; board[rookTo] = rook;
      lo ^= KEY_LO[rook * 128 + rookFrom] ^ KEY_LO[rook * 128 + rookTo];
      hi ^= KEY_HI[rook * 128 + rookFrom] ^ KEY_HI[rook * 128 + rookTo];
    }
    const rights = this.castling & RIGHTS_MASK[from] & RIGHTS_MASK[to];
    if (rights !== this.castling) {
      lo ^= CASTLE_LO[this.castling] ^ CASTLE_LO[rights];
      hi ^= CASTLE_HI[this.castling] ^ CASTLE_HI[rights];
      this.castling = rights;
    }
    this.half = captured || (piece & 7) === PAWN ? 0 : this.half + 1;
    if (us) this.full++;
    this.turn = us ^ 1;
    this.ep = -1;
    if (flags & FLAG_DOUBLE) {
      this.setEnPassant((from + to) >> 1);
      if (this.ep >= 0) { lo ^= EP_LO[this.ep]; hi ^= EP_HI[this.ep]; }
    }
    this.lo = lo ^ TURN_LO; this.hi = hi ^ TURN_HI;
    return !this.isAttacked(this.kings[us], us ^ 1);
  }

  undo() {
    const i = --this.ply, m = this.undoMove[i];
    this.turn ^= 1;
    this.castling = this.undoCastling[i]; this.ep = this.undoEp[i]; this.half = this.undoHalf[i];
    this.lo = this.undoLo[i]; this.hi = this.undoHi[i];
    if (m === 0) return;
    const board = this.board, us = this.turn, side = us << 3;
    const from = m & 127, to = (m >> 7) & 127, flags = m >> 17;
    const piece = (m >> 14) & 7 ? PAWN | side : board[to];
    if (us) this.full--;
    board[from] = piece; board[to] = 0;
    if (flags & FLAG_EP) board[us === WHITE ? to - 16 : to + 16] = this.undoCaptured[i];
    else board[to] = this.undoCaptured[i];
    if ((piece & 7) === KING) this.kings[us] = from;
    if (flags & FLAG_CASTLE) {
      board[to > from ? to - 1 : to + 1] = 0;
      board[to > from ? to + 1 : to - 2] = ROOK | side;
    }
  }

  // Passes the turn. Used by the search and to ask "what is the opponent threatening?".
  makeNull() {
    const i = this.ply++;
    this.undoMove[i] = 0; this.undoCastling[i] = this.castling; this.undoEp[i] = this.ep;
    this.undoHalf[i] = this.half; this.undoLo[i] = this.lo; this.undoHi[i] = this.hi;
    if (this.ep >= 0) { this.lo ^= EP_LO[this.ep]; this.hi ^= EP_HI[this.ep]; }
    this.ep = -1; this.half = 0; this.turn ^= 1;
    this.lo ^= TURN_LO; this.hi ^= TURN_HI;
  }

  legalMoves() {
    const list = [], out = [];
    const n = this.pseudoMoves(list);
    for (let i = 0; i < n; i++) {
      if (this.make(list[i])) out.push(list[i]);
      this.undo();
    }
    return out;
  }

  // How many times the current position has already occurred.
  repetitions() {
    let count = 0;
    for (let i = this.ply - 2; i >= 0 && i >= this.ply - this.half; i -= 2) {
      if (this.undoLo[i] === this.lo && this.undoHi[i] === this.hi) count++;
    }
    return count;
  }

  hasInsufficientMaterial() {
    let minors = 0;
    for (const s of ALL_SQUARES) {
      const type = this.board[s] & 7;
      if (!type || type === KING) continue;
      if (type !== KNIGHT && type !== BISHOP) return false;
      if (++minors > 1) return false;
    }
    return true;
  }

  // null while the game goes on, otherwise { winner: 0 | 1 | null, reason }.
  outcome() {
    if (!this.legalMoves().length) {
      return this.inCheck() ? { winner: this.turn ^ 1, reason: 'checkmate' } : { winner: null, reason: 'stalemate' };
    }
    if (this.hasInsufficientMaterial()) return { winner: null, reason: 'not enough pieces left to checkmate' };
    if (this.repetitions() >= 2) return { winner: null, reason: 'the same position three times' };
    if (this.half >= 100) return { winner: null, reason: '50 moves without a capture or pawn move' };
    return null;
  }

  findUci(uci) { return this.legalMoves().find((m) => moveToUci(m) === uci) ?? null; }

  san(m) {
    const from = moveFrom(m), to = moveTo(m), type = this.board[from] & 7;
    const legal = this.legalMoves();
    let text;
    if (isCastle(m)) text = to > from ? 'O-O' : 'O-O-O';
    else {
      const takes = this.board[to] !== 0 || isEnPassant(m);
      if (type === PAWN) text = takes ? squareName(from)[0] : '';
      else {
        text = PIECE_LETTERS[type];
        const rivals = legal.filter((o) => moveTo(o) === to && moveFrom(o) !== from && (this.board[moveFrom(o)] & 7) === type);
        if (rivals.length) {
          const name = squareName(from);
          if (!rivals.some((o) => (moveFrom(o) & 7) === (from & 7))) text += name[0];
          else if (!rivals.some((o) => moveFrom(o) >> 4 === from >> 4)) text += name[1];
          else text += name;
        }
      }
      text += (takes ? 'x' : '') + squareName(to);
      if (movePromo(m)) text += '=' + PIECE_LETTERS[movePromo(m)];
    }
    this.make(m);
    if (this.inCheck()) text += this.legalMoves().length ? '+' : '#';
    this.undo();
    return text;
  }

  findSan(san) {
    const plain = (s) => s.replace(/[+#!?]/g, '').replace(/0/g, 'O').replace(/=/g, '');
    const wanted = plain(san);
    return this.legalMoves().find((m) => plain(this.san(m)) === wanted) ?? null;
  }
}

export const ALL_SQUARES = Array.from({ length: 128 }, (_, s) => s).filter((s) => !(s & 0x88));

export function perft(pos, depth) {
  if (depth === 0) return 1;
  const list = [], n = pos.pseudoMoves(list);
  let total = 0;
  for (let i = 0; i < n; i++) {
    if (pos.make(list[i])) total += perft(pos, depth - 1);
    pos.undo();
  }
  return total;
}

const MAX_PGN_LENGTH = 100000, MAX_GAME_PLIES = 600;

// Reads one game from PGN text. Returns { startFen, moves (UCI), tags }. Throws with a readable message.
export function parsePgn(text) {
  if (text.length > MAX_PGN_LENGTH) throw new Error('That text is too long to be one game.');
  const tags = {};
  let body = text.replace(/^\s*\[(\w+)\s+"((?:[^"\\]|\\.)*)"\]\s*$/gm, (_, key, value) => {
    // A repeated tag means a second game started; keep the first game's value.
    if (!(key in tags)) tags[key] = value;
    return '';
  });
  body = body.replace(/\{[^}]*\}/g, ' ').replace(/;[^\n]*/g, ' ');
  while (/\([^()]*\)/.test(body)) body = body.replace(/\([^()]*\)/g, ' ');
  const startFen = tags.FEN || START_FEN;
  const pos = new Position(startFen), moves = [];
  for (const raw of body.split(/\s+/)) {
    const token = raw.replace(/^\d+\.+/, '');
    if (!token || /^\d+$/.test(token) || token.startsWith('$') || /^[.!?]+$/.test(token)) continue;
    if (/^(1-0|0-1|1\/2-1\/2|\*)$/.test(raw)) break;
    const m = pos.findSan(token);
    if (m === null) throw new Error(`I couldn't read move ${pos.full}${pos.turn ? '...' : '.'} "${token.slice(0, 12)}".`);
    moves.push(moveToUci(m));
    pos.make(m);
    if (moves.length > MAX_GAME_PLIES) throw new Error('That game is too long to review.');
  }
  if (!moves.length) throw new Error("I couldn't find any chess moves in that text.");
  return { startFen, moves, tags };
}

// The last capture in `pos`: which piece it was, where it stood and what took it. Null if the last move took nothing.
export function lastCapture(pos) {
  const m = pos.ply ? pos.undoMove[pos.ply - 1] : 0, piece = pos.ply ? pos.undoCaptured[pos.ply - 1] : 0, to = moveTo(m);
  return piece ? { m, piece, square: isEnPassant(m) ? to + (pos.turn ? -16 : 16) : to } : null;
}
