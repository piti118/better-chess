// Turns engine lines into plain words. Rule of the house: every sentence here is checked on the board
// before it is said. When no known pattern fits, the coach shows the line and says so. It never invents a reason.
import {
  ALL_SQUARES, PAWN, KNIGHT, BISHOP, ROOK, QUEEN, KING,
  moveFrom, moveTo, movePromo, isCastle, isEnPassant, squareName,
  lastCapture,
} from './chess.js';
import { Engine, MATE, mateIn } from './engine.js';
import { isStalemating, shortMate } from './mate.js';
import { moveLoss, winChance } from './player.js';

export const NAMES = ['', 'pawn', 'knight', 'bishop', 'rook', 'queen', 'king'];
export const POINTS = [0, 1, 3, 3, 5, 9, 0];
const CENTER = [51, 52, 67, 68]; // d4, e4, d5, e5
const RISK = [0, 1, 3, 3, 5, 9, 100]; // for "is this target worth more than the attacker?"

const typeAt = (pos, s) => pos.board[s] & 7;
const colorAt = (pos, s) => pos.board[s] >> 3;
export const nameAt = (pos, s) => NAMES[typeAt(pos, s)];
export const listWords = (words) => (words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')} and ${words.at(-1)}`);
export const capital = (text) => text.charAt(0).toUpperCase() + text.slice(1);
const aPiece = (type) => `a ${NAMES[type]}`;
// Values are given in pawns, the unit every beginner can picture.
const worth = (more, less) => (POINTS[more] > POINTS[less] && more !== PAWN ? `, and a ${NAMES[more]} is worth about ${POINTS[more]} pawns` : '');
export const capturedType = (pos, m) => (isEnPassant(m) ? PAWN : typeAt(pos, moveTo(m)));

// "knight takes pawn on e5"
// What the last move of `pos` took, in words, for the player whose piece it was. Null if it took nothing.
export function lossWords(pos) {
  const m = pos.ply ? pos.undoMove[pos.ply - 1] : 0, taken = pos.ply ? pos.undoCaptured[pos.ply - 1] & 7 : 0;
  if (!taken) return null;
  const by = movePromo(m) ? PAWN : pos.board[moveTo(m)] & 7;
  return isEnPassant(m) ? `Your pawn jumped to ${squareName(lastCapture(pos).square)}, past theirs, so they could take it in passing.` : `Their ${NAMES[by]} took your ${NAMES[taken]} on ${squareName(moveTo(m))}.`;
}

export function describeMove(pos, m) {
  if (isCastle(m)) return moveTo(m) > moveFrom(m) ? 'castles kingside' : 'castles queenside';
  const captured = capturedType(pos, m), piece = nameAt(pos, moveFrom(m)), to = squareName(moveTo(m));
  const base = captured ? `${piece} takes ${NAMES[captured]} on ${to}` : `${piece} to ${to}`;
  return movePromo(m) ? `${base} and becomes a ${NAMES[movePromo(m)]}` : base;
}

export function countMaterial(pos) {
  const total = [0, 0];
  for (const s of ALL_SQUARES) if (pos.board[s]) total[colorAt(pos, s)] += POINTS[typeAt(pos, s)];
  return total;
}
const balance = (pos, side) => { const m = countMaterial(pos); return m[side] - m[side ^ 1]; };

// How many of each type, in words: "a knight and two pawns".
export const listPieces = (counts) => listWords(counts.map((n, t) => (!n ? null : n === 1 ? `a ${NAMES[t]}` : `${['', '', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight'][n] ?? n} ${NAMES[t]}s`)).reverse().filter(Boolean));

// What a line of moves wins for one side, in pieces: "a pawn", or "a knight for a pawn". null if it wins nothing.
export function winnings(before, after, side) {
  const net = (who, type) => countPieces(before, who)[type] - countPieces(after, who)[type]; // how many of these they lost
  const won = [0, 0, 0, 0, 0, 0], paid = [0, 0, 0, 0, 0, 0];
  for (let t = QUEEN; t >= PAWN; t--) {
    const n = net(side ^ 1, t) - net(side, t);
    (n > 0 ? won : paid)[t] = Math.abs(n);
  }
  return balance(after, side) > balance(before, side) ? `${listPieces(won)}${paid.some(Boolean) ? ` for ${listPieces(paid)}` : ''}` : null;
}
const lineWinnings = (pos, line, side) => { const start = pos.clone(); return withMoves(pos, line, () => winnings(start, pos, side)); };

function withMoves(pos, moves, read) {
  for (const m of moves) pos.make(m);
  try { return read(); } finally { for (let i = 0; i < moves.length; i++) pos.undo(); }
}

function withPass(pos, read) {
  pos.makeNull();
  try { return read(); } finally { pos.undo(); }
}

const capturesOn = (pos, square) => pos.legalMoves().filter((m) => moveTo(m) === square && capturedType(pos, m) && !isEnPassant(m));

// Points the side to move wins by starting an exchange on a square (0 if it is not worth it). Only legal captures count.
export function exchangeGain(pos, square) {
  const target = typeAt(pos, square);
  if (!target || target === KING) return 0;
  const cheapest = cheapestCapture(pos, square);
  return cheapest === null ? 0 : Math.max(0, exchangeAfter(pos, cheapest));
}

function cheapestCapture(pos, square) {
  let cheapest = null;
  for (const m of capturesOn(pos, square)) {
    if (movePromo(m) && movePromo(m) !== QUEEN) continue;
    if (cheapest === null || RISK[typeAt(pos, moveFrom(m))] < RISK[typeAt(pos, moveFrom(cheapest))]) cheapest = m;
  }
  return cheapest;
}

// Net points of playing this exact capture, if the other side then answers on the same square as well as it can.
function exchangeAfter(pos, m) {
  const gain = POINTS[capturedType(pos, m)] + (movePromo(m) ? POINTS[movePromo(m)] - 1 : 0);
  return withMoves(pos, [m], () => gain - exchangeGain(pos, moveTo(m)));
}

// The opponent of the side to move could win material on these squares if it were their turn.
export function threatenedSquares(pos) {
  if (pos.inCheck()) return [];
  const us = pos.turn;
  return withPass(pos, () => ALL_SQUARES
    .filter((s) => pos.board[s] && colorAt(pos, s) === us && typeAt(pos, s) !== KING)
    .map((square) => ({ square, gain: exchangeGain(pos, square) }))
    .filter(({ gain }) => gain > 0)
    .sort((a, b) => b.gain - a.gain));
}

// Every way to take on this square that pays off for the side to move, the cheapest taker first.
export const goodCaptures = (pos, square) => capturesOn(pos, square).filter((m) => [0, QUEEN].includes(movePromo(m)) && exchangeAfter(pos, m) > 0)
  .sort((a, b) => RISK[typeAt(pos, moveFrom(a))] - RISK[typeAt(pos, moveFrom(b))]);

// Says that `m` takes a piece, and what the other side can do about it. `owner` and `taker` are 'Your' and 'their', or the other way around.
export function captureWords(pos, m, owner, taker) {
  const square = moveTo(m), by = moveFrom(m), guarded = withMoves(pos, [m], () => capturesOn(pos, square).length > 0);
  const held = guarded ? null : noTakingBack(pos, m, taker === 'your');
  return { guarded, text: `${owner} ${nameAt(pos, square)} on ${squareName(square)} can be taken by ${taker} ${nameAt(pos, by)} on ${squareName(by)}${guarded
    ? '. It is protected, but taking still pays off.' : held ? `. ${held.text}` : ', and nothing can take back.'}` };
}

// Every piece that can be taken for a gain right now: `mine` belong to the side to move, `theirs` to the opponent.
export function dangerCheck(pos) {
  const us = pos.turn, inCheck = pos.inCheck();
  const list = (side, owner, taker) => ALL_SQUARES.filter((s) => pos.board[s] && colorAt(pos, s) === side && exchangeGain(pos, s) > 0).map((square) => {
    const m = cheapestCapture(pos, square), by = moveFrom(m), { guarded, text } = captureWords(pos, m, owner, taker);
    return { square, name: squareName(square), by, gain: exchangeGain(pos, square), guarded, text };
  }).sort((a, b) => b.gain - a.gain);
  // In check there is no "if it were their turn": the king comes first.
  return { inCheck, mine: inCheck ? [] : withPass(pos, () => list(us, 'Your', 'their')), theirs: list(us ^ 1, 'Their', 'your') };
}

// After `m`, which enemy pieces does the moved piece attack that would really cost something?
function forkTargets(pos, m) {
  const to = moveTo(m), us = pos.turn;
  return withMoves(pos, [m], () => {
    const attacker = typeAt(pos, to);
    const targets = pos.attacksFrom(to).filter((s) => pos.board[s] && colorAt(pos, s) !== us && typeAt(pos, s) !== PAWN);
    const real = targets.filter((s) => typeAt(pos, s) === KING || RISK[typeAt(pos, s)] > RISK[attacker]
      || (!pos.inCheck() ? withPass(pos, () => exchangeGain(pos, s) > 0) : !pos.attackersOf(s, us ^ 1).length));
    // A fork only works if the forking piece cannot simply be taken for profit.
    return real.length >= 2 && exchangeGain(pos, to) === 0 ? real : [];
  });
}

const SLIDES = { [BISHOP]: [-17, -15, 15, 17], [ROOK]: [-16, -1, 1, 16], [QUEEN]: [-17, -15, 15, 17, -16, -1, 1, 16] };

// Two enemy pieces in a row, attacked by the piece on `from`: a pin (the one behind matters more) or a skewer.
function linedUp(pos, from) {
  const us = colorAt(pos, from), attacker = typeAt(pos, from);
  for (const step of SLIDES[attacker] ?? []) {
    const hit = [];
    for (let s = from + step; !(s & 0x88) && hit.length < 2; s += step) {
      if (!pos.board[s]) continue;
      if (colorAt(pos, s) === us) break;
      hit.push(s);
    }
    if (hit.length < 2) continue;
    const [front, back] = hit, frontRisk = RISK[typeAt(pos, front)], backRisk = RISK[typeAt(pos, back)];
    if (typeAt(pos, front) !== PAWN && backRisk > frontRisk && backRisk > RISK[attacker]) return { kind: 'pin', front, back };
    if (frontRisk > backRisk && frontRisk > RISK[attacker] && typeAt(pos, back) !== PAWN) return { kind: 'skewer', front, back };
  }
  return null;
}

// A sliding piece other than the one that moved now attacks something valuable through the vacated square.
function discoveredTarget(pos, m) {
  const us = pos.turn, from = moveFrom(m);
  const before = new Map(ALL_SQUARES.filter((s) => pos.board[s] && colorAt(pos, s) === us && SLIDES[typeAt(pos, s)]).map((s) => [s, new Set(pos.attacksFrom(s))]));
  return withMoves(pos, [m], () => {
    for (const [s, seen] of before) {
      if (s === from || !pos.board[s]) continue;
      for (const t of pos.attacksFrom(s)) {
        if (seen.has(t) || !pos.board[t] || colorAt(pos, t) === us) continue;
        if (RISK[typeAt(pos, t)] > RISK[typeAt(pos, s)]) return { attacker: s, target: t };
      }
    }
    return null;
  });
}

// Plays the line on, then finishes any capture still hanging in the air, and reports the material result.
export function lineResult(pos, line, side) {
  const start = balance(pos, side);
  return withMoves(pos, line, () => {
    const outcome = pos.legalMoves().length ? null : pos.inCheck() ? 'checkmate' : 'stalemate';
    let pending = 0;
    if (!outcome) {
      for (const s of ALL_SQUARES) {
        if (pos.board[s] && colorAt(pos, s) !== pos.turn) pending = Math.max(pending, exchangeGain(pos, s));
      }
    }
    return { change: balance(pos, side) - start + (pos.turn === side ? pending : -pending), outcome };
  });
}

// The first few moves of a line that carry its point: stop when the material has settled, or at mate.
// `need` is how much the line has to win to explain what the engine saw. A line that wins less is followed further,
// as far as the engine gave it, because the point may come late.
const SHORT_LINE = 7;
export function trimLine(pos, line, side, need = 0) {
  if (withMoves(pos, line, () => !pos.legalMoves().length)) return line;
  let limit = Math.min(SHORT_LINE, line.length), goal = lineResult(pos, line.slice(0, limit), side).change;
  for (let n = limit + 1; n <= line.length && goal < need; n++) {
    const { change } = lineResult(pos, line.slice(0, n), side);
    if (change > goal) [limit, goal] = [n, change];
  }
  const start = balance(pos, side);
  if (goal === 0) return line.slice(0, Math.min(3, line.length));
  // Stop when it is really off the board, even if that takes a move or two more. A gain that is given back on the way is
  // only half of a trade.
  const isKept = (from) => { for (let k = from + 1; k <= limit; k++) if (lineResult(pos, line.slice(0, k), side).change * Math.sign(goal) < Math.abs(goal) / 2) return false; return true; };
  for (let n = 1; n <= line.length; n++) {
    const reached = withMoves(pos, line.slice(0, n), () => balance(pos, side) - start);
    if (reached === goal && lineResult(pos, line.slice(0, n), side).change === goal && isKept(n)) return line.slice(0, n);
  }
  return line.slice(0, limit);
}

function backRankMate(pos, line) {
  return withMoves(pos, line, () => {
    if (pos.legalMoves().length || !pos.inCheck()) return false;
    const loser = pos.turn, king = pos.kings[loser], home = loser ? 7 : 0, up = loser ? -16 : 16;
    const checkers = pos.attackersOf(king, loser ^ 1);
    const alongRank = checkers.every((s) => s >> 4 === home && [ROOK, QUEEN].includes(typeAt(pos, s)));
    const ahead = [king + up - 1, king + up, king + up + 1].filter((s) => !(s & 0x88));
    return king >> 4 === home && alongRank && ahead.filter((s) => pos.board[s] && colorAt(pos, s) === loser).length >= 2;
  });
}

// Why a puzzle answer is wrong, from the board alone.
export function puzzleFeedback(pos, m, kind) {
  if (kind === 'mate') {
    return withMoves(pos, [m], () => (pos.inCheck()
      ? `That is check, but they can answer with ${describeMove(pos, pos.legalMoves()[0])}.`
      : "That isn't check, so their king is not under attack."));
  }
  if (!capturedType(pos, m)) return "That doesn't take anything. Look for a piece that nothing protects.";
  return exchangeAfter(pos, m) > 0 ? 'That wins something, but there is a better piece to take.' : `That one is protected. They can take your ${nameAt(pos, moveFrom(m))} back.`;
}

// Why the right answer to a puzzle works.
export function puzzleReason(pos, m, kind) {
  if (kind === 'mate') return findIdea(pos, [m], "your opponent's").text;
  return dangerCheck(pos).theirs.find(({ square }) => square === moveTo(m)).text;
}

// What it is called, what to do about it, and the same in one line.
export const HABITS = {
  hanging: ['Leaving a piece unprotected', 'Before you let go of a piece, ask: "Can anything take it? Is anything I just left alone now free?"', 'Before you let go of a piece, ask: can anything take it?'],
  ignored: ['Missing what was attacked', 'After every move your opponent makes, ask: "What does that attack?" before thinking about your own plan.', 'After each of their moves, ask: what does it attack?'],
  badtrade: ['Giving up more than you get', 'Before you capture, count it out: what do I take, what takes back, and which is worth more?', 'Before you take something, count what you lose for it.'],
  fork: ['Walking into double attacks', 'Look for squares where one enemy piece, often a knight, could hit two of yours at once.', 'Look for squares where one piece could hit two of yours.'],
  pin: ['Pieces stuck in a line', 'Watch for your pieces standing in a row with an enemy bishop, rook or queen looking down that row.', 'Keep your pieces out of line with their rooks, bishops and queen.'],
  mated: ['Leaving the king open', 'Before each move, check every way your opponent could give check next.', 'Before each move, look for ways they could give check.'],
  backrank: ['King stuck on the back row', 'Once you castle, give your king an escape square by moving one pawn in front of it when you have time.', 'Give your castled king a way out: move a pawn in front of it.'],
  stalemate: ['Stalemate in a won game', 'If they have no move and are not in check, it is a draw. When you are far ahead, ask before every move: is it check, or can they still move?', 'Far ahead? Give check, or leave them a move.'],
  missedmate: ['Missing checkmate', 'When the enemy king is short of squares, look at every check you have first.', 'Look at every check you have first.'],
  missedwin: ['Missing free pieces', 'Each turn, scan for enemy pieces that nobody is protecting.', 'Each turn, look for pieces that nobody protects.'],
  line: ['Not looking ahead', 'Before each move, look at the checks first, then at what can be taken, then at what can be attacked. Yours and theirs.', 'Look at the checks first, then at what can be taken.'],
};

const mark = (...squares) => squares.filter((s) => s !== undefined && s >= 0).map(squareName);
const arrow = (m) => [squareName(moveFrom(m)), squareName(moveTo(m))];

// "Why can't they just take it?" After `m`, an enemy piece may look able to take the piece that moved. Says what is
// really true of that, checked on the board, or null if nothing even looks able to. `isMe` says whose move `m` is.
//   kind 'illegal'    the capture is against the rules: check, a pin, or a king next to a protected piece
//   kind 'trade'      it can be taken back, which is even or better
//   kind 'paid'       the move has already won enough
//   kind 'tactic'     taking it loses to something else; `line` plays that out, starting with the capture
//   kind 'unclear'    none of these: the move is not explained
export function whyNotTake(pos, m, isMe = true) {
  if (isCastle(m)) return null;
  const us = pos.turn, to = moveTo(m), won = capturedType(pos, m), [mine, they, their] = isMe ? ['your', 'they', 'their'] : ['their', 'you', 'your'];
  const gained = POINTS[won] + (movePromo(m) ? POINTS[movePromo(m)] - 1 : 0);
  return withMoves(pos, [m], () => {
    const takers = pos.attackersOf(to, us ^ 1), piece = `${nameAt(pos, to)} on ${squareName(to)}`, at = (s) => `${nameAt(pos, s)} on ${squareName(s)}`;
    if (!takers.length || !pos.legalMoves().length) return null;
    const c = cheapestCapture(pos, to);
    if (c === null) {
      const king = pos.kings[us ^ 1], checkers = pos.attackersOf(king, us), others = checkers.filter((s) => s !== to);
      const say = (text, squares) => ({ kind: 'illegal', text, squares: mark(...squares) });
      if (checkers.length > 1) return say(`${capital(they)} can't take the ${piece}, because it is check from two pieces at once, and then only the king can move.`, checkers);
      if (others.length) return say(`${capital(they)} can't take the ${piece}, because ${they} have to answer the check from ${mine} ${at(others[0])} first.`, [others[0], king]);
      const reasons = takers.map((s) => {
        const holder = heldBy(pos, s, to);
        if (holder === undefined) return null;
        return { squares: [s, holder], text: s === king ? `${capital(their)} king can't take the ${piece}, because ${mine} ${at(holder)} protects it.`
          : `${capital(their)} ${at(s)} can't take the ${piece}, because that would open the way from ${mine} ${at(holder)} to ${their} king.` };
      }).filter(Boolean);
      return reasons.length ? say(reasons.slice(0, 2).map((r) => r.text).join(' '), reasons.flatMap((r) => r.squares)) : null;
    }
    const taker = nameAt(pos, moveFrom(c)), lost = typeAt(pos, to), price = typeAt(pos, moveFrom(c)), cost = exchangeAfter(pos, c);
    if (cost <= 0) {
      const back = withMoves(pos, [c], () => { const r = cheapestCapture(pos, to); return r === null ? null : at(moveFrom(r)); });
      if (back) {
        const end = POINTS[price] > POINTS[lost] ? `${they} lose ${aPiece(price)} for ${aPiece(lost)}` : 'that is an even trade';
        return { kind: 'trade', text: `If ${their} ${taker} takes the ${piece}, ${mine} ${back} takes back, and ${end}.` };
      }
    }
    // A new queen that is taken cost no more than the pawn it was.
    const avenger = movePromo(m) && !won && gained > cost ? withMoves(pos, [c], () => { const r = cheapestCapture(pos, to); return r === null ? null : at(moveFrom(r)); }) : null;
    if (avenger) return { kind: 'trade', text: `If ${their} ${taker} takes the new ${piece}, ${mine} ${avenger} takes back, and that is ${aPiece(price)} for a pawn.` };
    if (won && gained >= cost) return { kind: 'paid', text: `${capital(their)} ${taker} can take the ${piece}, but ${isMe ? 'you' : 'they'} already got ${aPiece(won)} for it.` };
    return punishTaking(pos, c, { us, gained, isMe, start: `If ${their} ${taker} takes the ${piece}, ` }) ?? { kind: 'unclear', text: `${capital(their)} ${taker} can take the ${piece}. I still think this move is best, but I can't show you a simple reason.` };
  });
}

// Which piece of ours makes it illegal for the piece on `s` to take on `to`? undefined if none does.
function heldBy(pos, s, to) {
  const taker = pos.board[s], target = pos.board[to], us = target >> 3, king = (taker & 7) === KING ? to : pos.kings[us ^ 1];
  pos.board[s] = 0; pos.board[to] = taker;
  const [holder] = pos.attackersOf(king, us);
  pos.board[s] = taker; pos.board[to] = target;
  return holder;
}

// They take, and then? A short search looks for the answer. It counts only if the board shows the gain at the end.
const TAKE_NODES = 12000;
let quickEngine = null;
function punishTaking(pos, c, { us, gained, isMe, start }) {
  quickEngine ??= new Engine();
  const { pv } = withMoves(pos, [c], () => quickEngine.search(pos.clone(), { nodes: TAKE_NODES })), line = trimLine(pos, [c, ...pv], us);
  if (line.length < 2) return null;
  const { change, outcome } = lineResult(pos, line, us), net = change + gained, answer = withMoves(pos, [c], () => describeMove(pos, line[1]));
  const you = isMe ? 'you' : 'they', isWon = outcome === 'checkmate' && line.length % 2 === 0;
  if (!isWon && (outcome || net < 0)) return null;
  // Name what is won only when it is already off the board by the end of the line.
  const prize = isWon ? null : lineWinnings(pos, line, us);
  if (!isWon && net > 0 && !prize) return null;
  const end = isWon ? (line.length === 2 ? 'is checkmate' : `leads to checkmate in ${line.length / 2} moves`) : net > 0 ? `wins ${prize}` : `gets ${you === 'you' ? 'your' : 'their'} piece's worth back`;
  return { kind: 'tactic', text: `${start}${you} answer with ${answer}, which ${end}.`, line };
}
// "But then they can just take that!" The capture a player worries about after their move `m`: `r`, the one that hurt
// before, or else the best one of a piece left behind. The answer is told and shown only up to where it pays off, so
// it ends with a move of the player. `line` is null when that piece is really lost. null when nothing looks free.
const TEMPT_NODES = 60000;
export function answerTempting(pos, m, r) {
  const us = pos.turn;
  return withMoves(pos, [m], () => {
    const captures = pos.legalMoves().filter((c) => capturedType(pos, c) && moveTo(c) !== moveTo(m)), looksFree = captures.map((c) => [c, exchangeAfter(pos, c)]).filter(([, gain]) => gain > 0).sort((a, b) => b[1] - a[1]);
    const c = captures.includes(r) ? r : looksFree[0]?.[0];
    if (c === undefined) return null;
    const to = moveTo(c), taker = nameAt(pos, moveFrom(c)), prey = nameAt(pos, to), start = `If their ${taker} takes the ${prey} on ${squareName(to)}`;
    if (exchangeAfter(pos, c) <= 0) {
      const back = withMoves(pos, [c], () => cheapestCapture(pos, to)), isEven = POINTS[typeAt(pos, moveFrom(c))] === POINTS[capturedType(pos, c)];
      const by = withMoves(pos, [c], () => nameAt(pos, moveFrom(back)));
      return { text: `${start}, your ${by} takes back, and ${isEven ? 'that is an even trade' : `they lose ${aPiece(typeAt(pos, moveFrom(c)))} for ${aPiece(capturedType(pos, c))}`}.`, line: [c, back], prey };
    }
    quickEngine ??= new Engine();
    const { pv } = withMoves(pos, [c], () => quickEngine.search(pos.clone(), { nodes: TEMPT_NODES })), line = trimLine(pos, [c, ...pv], us);
    if (line.length % 2) line.pop();
    const { change, outcome } = lineResult(pos, line, us), prize = lineWinnings(pos, line, us);
    if (!line.length || outcome || change < 0 || change > 0 && !prize) return { text: `Their ${taker} can still take your ${prey} on ${squareName(to)}.`, line: null, prey };
    const also = withMoves(pos, [c], () => (pos.inCheck() ? undefined : withPass(pos, () => pos.attacksFrom(to).find((s) => pos.board[s] && colorAt(pos, s) === us && POINTS[typeAt(pos, s)] >= POINTS[KNIGHT] && exchangeGain(pos, s) > 0))));
    const [answer, chases] = withMoves(pos, [c], () => [describeMove(pos, line[1]), withMoves(pos, [line[1]], () => pos.attacksFrom(moveTo(line[1])).includes(to))]);
    return { text: `${start}${also === undefined ? '' : ` and attacks your ${nameAt(pos, also)}`}, you answer with ${answer}${chases ? `, which attacks that ${taker}` : ''}. ${change > 0 ? `In all, you win ${prize}.` : 'In the end, you get as much back.'}`, line, prey };
  });
}

// What a move did for the piece on `square` that would have been lost, when it is safe now. null when it isn't.
export function explainRescue(pos, m, square) {
  const us = pos.turn, name = nameAt(pos, square), hasMoved = moveFrom(m) === square, at = hasMoved ? moveTo(m) : square;
  return withMoves(pos, [m], () => {
    if (exchangeGain(pos, at) > 0) return null;
    // A pawn or piece they were looking at, and that this piece now guards.
    const guarded = hasMoved && pos.attacksFrom(at).find((s) => pos.board[s] && colorAt(pos, s) === us && typeAt(pos, s) !== KING && capturesOn(pos, s).length && exchangeGain(pos, s) === 0);
    return { title: `Your ${name} is safe`, text: `${hasMoved ? `Your ${name} moved out of danger.` : `Your ${name} on ${squareName(square)} is protected.`}${guarded === false || guarded === undefined ? '' : ` It also protects your ${nameAt(pos, guarded)} on ${squareName(guarded)}.`}` };
  });
}

// Does `line` only win or lose what it does because the losing side goes along with it? The engine's line is one
// story of many. So at each turn of the loser, the other sensible moves are tried: if one gives away at most half as
// much, and less than a piece, nobody has to lose this, and the coach must not say so. The change is counted for `side`, from `pos` on.
const DOUBT_NODES = 3000, SENSIBLE = 80, AS_GOOD = 40, MOST_TRIED = 4, LOOK_ON = 7;
export function isAvoidable(pos, line, side) {
  const claim = lineResult(pos, line, side), winner = claim.change < 0 ? side ^ 1 : side, loser = winner ^ 1, size = Math.abs(claim.change);
  if (claim.outcome || !size) return false;
  // Something that can simply be taken right now is a plain fact. It only stops counting if it all comes back.
  const first = pos.turn === winner ? 0 : 1, taking = line[first];
  const isPlain = taking !== undefined && withMoves(pos, line.slice(0, first), () => Boolean(capturedType(pos, taking)) && exchangeAfter(pos, taking) > 0);
  quickEngine ??= new Engine();
  // Counted at the last few moves, because a trade may be half done at any one of them.
  const costOfLine = (moves, least) => Math.max(...[0, 1, 2].filter((cut) => moves.length - cut >= least).map((cut) => { const end = lineResult(pos, moves.slice(0, moves.length - cut), winner); return end.outcome === 'checkmate' ? Infinity : end.change; }));
  // The first move is the one being judged or suggested, so it stays. For a plain fact only the direct answer counts.
  const last = isPlain ? first + 1 : line.length;
  for (let n = 1; n <= last; n++) {
    const played = line.slice(0, n), hasWayOut = withMoves(pos, played, () => {
      if (pos.turn !== loser) return null;
      const quick = quickEngine.scoreMoves(pos.clone(), 2), tried = quick.filter(({ score }) => score >= quick[0]?.score - SENSIBLE).slice(0, MOST_TRIED).map(({ move }) => move);
      if (line[n] !== undefined && !tried.includes(line[n])) tried.push(line[n]);
      return tried.map((move) => withMoves(pos, [move], () => { const { score, pv } = quickEngine.search(pos.clone(), { nodes: DOUBT_NODES }); return { move, score: -score, pv }; }));
    });
    if (!hasWayOut) continue;
    const top = Math.max(...hasWayOut.map(({ score }) => score));
    if (hasWayOut.some(({ move, score, pv }) => move !== line[n] && score >= top - AS_GOOD && costOfLine([...played, move, ...pv].slice(0, n + LOOK_ON), n + 1) <= (isPlain ? 0 : Math.min(size / 2, POINTS[KNIGHT] - 1)))) return true;
  }
  return false;
}

// "nothing can take back", unless something looks able to. Then it says why that piece can't.
function noTakingBack(pos, m, isMe) {
  const note = whyNotTake(pos, m, isMe);
  return note?.kind === 'illegal' ? note : null;
}

// How far away a checkmate is that can't be stopped, after the move that was just named.
const countdown = (left) => (left === 1 ? 'After that, the very next move is checkmate, whatever the other side does.' : `After that, it is ${left} more moves to checkmate, and nothing can stop it.`);

// The same news for the player whose checkmate it is. `left`: how many more moves of their own they need.
export const mateNews = (left) => (left === 1 ? 'Whatever they do now, you can checkmate them on your next move.' : `They can't stop it now. Find ${left} more good moves and it is checkmate, or sooner if they slip.`);

// What makes the first move of `line` strong for the side to move? null when no known pattern is confirmed.
// The wording is a clause in the third person: "it attacks your king and your rook at the same time".
export function findIdea(pos, line, ownerOfVictim) {
  const [m] = line;
  if (m === undefined) return null;
  const us = pos.turn, to = moveTo(m), piece = nameAt(pos, moveFrom(m)), isMe = ownerOfVictim !== 'your';
  const result = lineResult(pos, line, us);
  if (result.outcome === 'checkmate' && line.length % 2 === 1) {
    const left = (line.length - 1) / 2;
    if (backRankMate(pos, line)) {
      return { tag: 'backrank', text: `The king is stuck behind its own pawns on the back row, so a rook or queen landing there is checkmate.${left ? ` ${countdown(left)}` : ''}`, squares: mark(withMoves(pos, line, () => pos.kings[us ^ 1])) };
    }
    return { tag: 'mate', text: line.length === 1 ? `It is checkmate: the king is attacked and has nowhere to go.` : countdown(left), squares: mark(pos.kings[us ^ 1]) };
  }
  if (result.change <= 0) return null;
  const captured = capturedType(pos, m);
  if (captured && exchangeAfter(pos, m) > 0) {
    const guarded = withMoves(pos, [m], () => capturesOn(pos, to).length > 0);
    const isTrade = guarded && POINTS[captured] <= POINTS[typeAt(pos, moveFrom(m))];
    const text = isTrade
      ? `${capital(ownerOfVictim)} ${NAMES[captured]} on ${squareName(to)} looks protected, but taking it still pays off.`
      : guarded
      ? `${capital(ownerOfVictim)} ${NAMES[captured]} on ${squareName(to)} is protected, but it is worth more than the ${piece} that takes it${worth(captured, typeAt(pos, moveFrom(m)))}.`
      : `${capital(ownerOfVictim)} ${NAMES[captured]} on ${squareName(to)} can be taken for free${noTakingBack(pos, m, isMe) ? '' : ', because nothing can take back'}.`;
    return { tag: 'free', text, squares: mark(to), isCovered: guarded && !isTrade };
  }
  const opened = discoveredCheck(pos, line, isMe);
  if (opened) return opened;
  // A pattern is only the reason if the line goes on to take one of the pieces it names.
  const taken = takenOn(pos, line), pays = (...squares) => squares.some((s) => taken.has(s));
  const targets = forkTargets(pos, m);
  if (targets.length && pays(...targets)) {
    const names = targets.map((s) => `the ${nameAt(pos, s)} on ${squareName(s)}`);
    return { tag: 'fork', text: `This is called a fork: the ${piece} on ${squareName(to)} attacks ${listWords(names)} at the same time, and only one can be saved.`, squares: mark(to, ...targets) };
  }
  const row = withMoves(pos, [m], () => linedUp(pos, to));
  if (row && pays(row.front, row.back)) {
    const [front, back] = [row.front, row.back].map((s) => `${nameAt(pos, s)} on ${squareName(s)}`);
    const text = row.kind === 'pin'
      ? `This is called a pin: ${typeAt(pos, row.back) === KING ? `the ${front} can't move away, because that would leave the ${back} under attack` : `if the ${front} moves away, the ${back} behind it can be taken`}.`
      : `This is called a skewer: the ${front} is attacked, and when it moves, the ${back} behind it can be taken.`;
    return { tag: 'pin', text, squares: mark(to, row.front, row.back) };
  }
  const uncovered = discoveredTarget(pos, m);
  if (uncovered && pays(uncovered.target)) {
    return { tag: 'discovered', text: `Moving the ${piece} opens the way for the ${nameAt(pos, uncovered.attacker)} on ${squareName(uncovered.attacker)}, which now attacks the ${nameAt(pos, uncovered.target)} on ${squareName(uncovered.target)}.`, squares: mark(uncovered.attacker, uncovered.target) };
  }
  if (movePromo(m)) return { tag: 'promotion', text: `The pawn reaches the last row and becomes a ${NAMES[movePromo(m)]}.`, squares: mark(to) };
  const prey = withMoves(pos, [m], () => (pos.inCheck() ? [] : withPass(pos, () => pos.attacksFrom(to)
    .filter((s) => pos.board[s] && colorAt(pos, s) !== us && typeAt(pos, s) !== KING && exchangeGain(pos, s) > 0))));
  const lost = prey.find((s) => taken.has(s));
  if (lost !== undefined) {
    return { tag: 'attack', prey: nameAt(pos, lost), text: `It attacks the ${nameAt(pos, lost)} on ${squareName(lost)}, which has no good way out.`, squares: mark(to, lost) };
  }
  return twoStep(pos, line, ownerOfVictim);
}

// Does `line` win something within three moves of `side`, not counting its checks, because those have to be answered?
// A gain that needs more than that is too far away to ask of a beginner, and so is one that gives up a piece first and
// takes more than three moves with the checks. What is taken straight back is no gain yet.
const IN_SIGHT = 3;
export function comesSoon(pos, line, side) {
  let calm = 0, mine = 0, isDown = false;
  for (let n = 1; n <= line.length; n++) {
    const moved = withMoves(pos, line.slice(0, n), () => (pos.turn === side ? null : pos.inCheck() ? 'check' : 'calm'));
    if (moved) mine++;
    if (moved === 'calm') calm++;
    if (calm > IN_SIGHT || isDown && mine > IN_SIGHT) return false;
    const { outcome, change } = lineResult(pos, line.slice(0, n), side);
    if (change <= -POINTS[KNIGHT]) isDown = true;
    if (pos.turn === side && n % 2 && (outcome || change > 0 && (n === line.length || lineResult(pos, line.slice(0, n + 1), side).change > 0))) return true;
  }
  return false;
}

// The squares where the side that starts `line` takes a piece that stands there now.
function takenOn(pos, line) {
  const squares = new Set(), moved = new Set();
  let played = 0;
  for (const m of line) {
    const to = moveTo(m);
    if (played % 2 === 0 && capturedType(pos, m) && !moved.has(to)) squares.add(to);
    moved.add(moveFrom(m)).add(to);
    pos.make(m); played++;
  }
  while (played--) pos.undo();
  return squares;
}

// Moving one piece opens the line for another one, which gives check. That check is what makes the move work, so it
// is said before anything else the move does.
function discoveredCheck(pos, line, isMe) {
  const [m, r, c] = line, us = pos.turn, to = moveTo(m), piece = nameAt(pos, moveFrom(m)), [mine, their, they] = isMe ? ['your', 'their', 'They'] : ['their', 'your', 'You'];
  if (isCastle(m)) return null;
  const { king, checkers } = withMoves(pos, [m], () => ({ king: pos.kings[us ^ 1], checkers: pos.attackersOf(pos.kings[us ^ 1], us) })), checker = checkers.find((s) => s !== to);
  if (checker === undefined) return null;
  const isDouble = checkers.length > 1, name = `${mine} ${nameAt(pos, checker)} on ${squareName(checker)}`;
  const text = [`This is called a ${isDouble ? 'double' : 'discovered'} check: the ${piece} steps aside, and ${name} attacks ${their} king${isDouble ? `. The ${piece} gives check too` : ''}.`];
  const takes = withMoves(pos, [m], () => pos.attackersOf(to, us ^ 1).length > 0 && cheapestCapture(pos, to) === null);
  if (isDouble) text.push(`Only the king can move${takes ? `, so nothing else can take the ${piece}` : ''}.`);
  else text.push(`${they} must answer that first${takes ? `, so ${isMe ? 'they' : 'you'} can't take the ${piece}` : ''}.`);
  const next = c === undefined ? null : withMoves(pos, [m, r], () => (capturedType(pos, c) || movePromo(c) ? describeMove(pos, c) : null));
  if (next) text.push(`If ${isMe ? 'they' : 'you'} answer with ${withMoves(pos, [m], () => describeMove(pos, r))}, ${mine} ${next}.`);
  return { tag: 'opencheck', text: text.join(' '), squares: mark(to, checker, king), line: [checker, king].map(squareName), isCovered: takes || r !== undefined && moveTo(r) === to };
}

// One move to prepare, then the piece that was loose all along falls: chase a guard away, take a guard, or check first.
function twoStep(pos, [m, r, c], ownerOfVictim) {
  if (c === undefined) return null;
  const us = pos.turn, them = us ^ 1, prize = moveTo(c), runner = moveFrom(r), isMe = ownerOfVictim !== 'your';
  const later = withMoves(pos, [m, r], () => (capturedType(pos, c) && !isEnPassant(c) && exchangeAfter(pos, c) > 0
    ? { taker: nameAt(pos, moveFrom(c)), isFree: withMoves(pos, [c], () => !capturesOn(pos, prize).length) } : null));
  // The prize must be the same piece that stands there now, not one that walks into it.
  if (!later || !pos.board[prize] || colorAt(pos, prize) !== them || moveTo(m) === prize || moveTo(r) === prize) return null;
  const [mine, their] = isMe ? ['your', 'their'] : ['their', 'your'], piece = `the ${nameAt(pos, prize)} on ${squareName(prize)}`;
  const finish = `${mine} ${later.taker} takes ${piece}${later.isFree ? ', and nothing can take back' : ''}.`, squares = mark(moveTo(m), prize);
  const wasGuard = (s) => pos.attackersOf(prize, them).includes(s);
  if (capturedType(pos, m) && moveTo(r) === moveTo(m) && wasGuard(moveTo(m))) {
    return { tag: 'twostep', text: `${capital(their)} ${nameAt(pos, moveTo(m))} was protecting ${piece}. With it gone, ${finish}`, squares };
  }
  const isCheck = withMoves(pos, [m], () => pos.inCheck());
  if (isCheck) {
    const answer = withMoves(pos, [m], () => describeMove(pos, r));
    return { tag: 'twostep', text: `It is check, so ${isMe ? 'they' : 'you'} have to deal with that first. After ${answer}, ${finish}`, squares };
  }
  const isChased = withMoves(pos, [m], () => threatenedSquares(pos).some(({ square }) => square === runner));
  if (!isChased) return null;
  const name = nameAt(pos, runner), gone = `If the ${name} goes to ${squareName(moveTo(r))}, ${finish}`;
  if (wasGuard(runner)) return { tag: 'twostep', text: `It attacks ${their} ${name}, which is protecting ${piece}. ${gone}`, squares: mark(moveTo(m), runner, prize) };
  // Why not take at once? Only said when that same capture is possible now and the chased piece then wins something.
  const now = isMe ? pos.legalMoves().find((x) => moveTo(x) === prize && moveFrom(x) === moveFrom(c)) : undefined;
  const revenge = now === undefined ? null : withMoves(pos, [now], () => {
    const hit = pos.legalMoves().find((x) => moveFrom(x) === runner && capturedType(pos, x) && moveTo(x) !== prize && exchangeAfter(pos, x) > 0);
    return hit === undefined ? null : `${NAMES[capturedType(pos, hit)]} on ${squareName(moveTo(hit))}`;
  });
  return { tag: 'twostep', squares: mark(moveTo(m), runner, prize),
    text: `${name === 'pawn' ? `It attacks ${their} pawn` : `It chases ${their} ${name} away`} first. ${revenge ? `If you took ${piece} straight away, that ${name} would take your ${revenge}. ` : ''}${gone}` };
}

const MOST_STEPS = 5;
// The moves of a line told in order, for when no single pattern explains it: trades, checks, and what each move hits.
// The side to move is the one the line works out for. Everything said is read off the board.
export function tellLine(pos, line, side) {
  const isMe = pos.turn === side, [mine, their] = isMe ? ['your', 'their'] : ['their', 'your'], us = pos.turn;
  const prize = lineWinnings(pos, line, us), steps = [], moved = new Map();
  let checks = 0, lead = '', i = 0;
  const step = (m) => { moved.set(moveFrom(m), nameAt(pos, moveFrom(m))); pos.make(m); i++; };
  while (i < line.length) {
    const m = line[i], next = line[i + 1], name = describeMove(pos, m), opened = openedBy(m, moved);
    if (next !== undefined && capturedType(pos, m) && moveTo(next) === moveTo(m)) {
      const taker = withMoves(pos, [m], () => nameAt(pos, moveFrom(next)));
      steps.push({ lead, isKey: true, said: i ? `${mine} ${name}, and ${their} ${taker} takes back.` : `${isMe ? 'you could start with' : 'they can start with'} ${name}. ${capital(their)} ${taker} takes back.` });
      step(m); step(next); lead = '';
      continue;
    }
    // Which piece does this move attack that the line takes later, where it stands?
    const later = line.slice(i + 2).filter((_, k) => k % 2 === 0).map(moveTo), standing = takenOn(pos, line.slice(i));
    step(m);
    const isCheck = pos.inCheck(), isMate = isCheck && !pos.legalMoves().length;
    const prey = pos.attacksFrom(moveTo(m)).find((s) => later.includes(s) && standing.has(s) && pos.board[s] && colorAt(pos, s) !== us);
    const facts = [isMate ? 'is checkmate' : isCheck ? `is check${checks++ ? ' again' : ''}` : null, prey === undefined ? null : `${isCheck ? 'also ' : ''}attacks ${their} ${nameAt(pos, prey)} on ${squareName(prey)}`].filter(Boolean).join(' and ');
    const why = opened ? `with the ${opened.name} gone from ${squareName(opened.square)}, ` : '';
    const isCapture = / takes /.test(name), what = isCapture || !facts ? `${mine} ${isCastle(m) ? 'king castles' : name.replace(/^(\w+) to /, '$1 goes to ')}` : name;
    const said = facts ? (isCapture ? `${what}, which ${facts}` : `${what} ${facts}`) : what;
    const isKey = i === 1 || i === line.length || prey !== undefined || isCapture && Boolean(facts);
    steps.push({ lead, isKey, isDull: !isKey && !facts && !isCapture, said: i === 1 ? `${isMe ? 'you could start with' : 'they can start with'} ${name}${facts ? `, which ${facts}` : ''}.` : `${why}${said}.` });
    lead = '';
    if (next !== undefined) { lead = `after ${describeMove(pos, next)}, `; step(next); }
  }
  while (i--) pos.undo();
  // A long line keeps the moves that matter. The button beside the words plays all of it.
  const kept = steps.filter(({ isKey, isDull }) => isKey || !isDull && steps.length <= MOST_STEPS);
  const text = kept.map((one, k) => capital(`${k && steps.indexOf(kept[k - 1]) < steps.indexOf(one) - 1 ? 'a little later, ' : one.lead}${one.said}`));
  return [...text, prize ? `In all, ${isMe ? 'you win' : 'they win'} ${prize}.` : ''].filter(Boolean).join(' ');
}

// The piece whose earlier move cleared the way for this one, if it stood between here and there.
function openedBy(m, moved) {
  const from = moveFrom(m), to = moveTo(m), rows = (to >> 4) - (from >> 4), files = (to & 7) - (from & 7);
  if (rows && files && Math.abs(rows) !== Math.abs(files)) return null;
  const step = Math.sign(rows) * 16 + Math.sign(files);
  for (let s = from + step; s !== to; s += step) if (moved.has(s)) return { square: s, name: moved.get(s) };
  return null;
}

// "But it was protected! Why can't I just take back?" The side to move has just lost something on `square`. Says why
// taking back doesn't help, with the two moves that show it. null when taking back is fine, or not possible.
function whyNotTakeBack(pos, square, lost) {
  const c = cheapestCapture(pos, square);
  if (c === null || exchangeAfter(pos, c) > 0) return null;
  const mine = nameAt(pos, moveFrom(c)), taker = typeAt(pos, square), isEven = POINTS[typeAt(pos, moveFrom(c))] === POINTS[taker];
  return withMoves(pos, [c], () => {
    const x = cheapestCapture(pos, square), theirs = nameAt(pos, moveFrom(x)), isOver = withMoves(pos, [x], () => !capturesOn(pos, square).length);
    return { line: [c, x], text: `If your ${mine} takes back, their ${theirs} takes ${!isOver ? 'again, and the trades there leave you behind' : `your ${mine}. ${isEven ? `That only swaps ${mine === NAMES[taker] ? `the ${mine}s` : `your ${mine} for their ${NAMES[taker]}`}, and your ${lost} is still gone` : `Then you lose a ${mine} for ${aPiece(taker)} as well`}`}.` };
  });
}

// What the piece that just took on `square` attacks next, if it could win that too. The side to move is the one that lost.
function alsoAttacks(pos, square) {
  if (pos.inCheck()) return '';
  const prey = withPass(pos, () => pos.attacksFrom(square).find((s) => typeAt(pos, s) > PAWN && typeAt(pos, s) < KING && capturesOn(pos, s).some((m) => moveFrom(m) === square && exchangeAfter(pos, m) > 0)));
  return prey === undefined ? '' : `From there their ${nameAt(pos, square)} also attacks your ${nameAt(pos, prey)} on ${squareName(prey)}.`;
}

// "But my move attacked that piece!" Yes, and it got away by taking something. '' when `m` doesn't attack it.
function dodge(pos, m, r) {
  return withMoves(pos, [m], () => {
    if (!pos.attacksFrom(moveTo(m)).includes(moveFrom(r))) return '';
    const what = `Your ${nameAt(pos, moveTo(m))} attacks that ${nameAt(pos, moveFrom(r))}, but it gets away by taking your ${NAMES[capturedType(pos, r)]}`;
    return withMoves(pos, [r], () => (pos.inCheck() ? `${what} with check.` : `${what}.`));
  });
}

// The better move doesn't move or protect that piece either: then say why taking it fails, or what the move does instead.
// '' when it does save it.
function leavesToo(pos, b, r) {
  const better = describeMove(pos, b);
  const got = exchangeAfter(pos, b) > 0 ? capturedType(pos, b) : 0, name = capital(better), us = pos.turn;
  return withMoves(pos, [b], () => {
    if (pos.inCheck() || !pos.legalMoves().includes(r) || exchangeAfter(pos, r) <= 0) return '';
    const trap = punishTaking(pos, r, { us, gained: 0, isMe: true, start: `${capital(better)} is better: if their ${nameAt(pos, moveFrom(r))} takes it then, ` });
    if (trap && withMoves(pos, [r], () => capturedType(pos, trap.line[1])) && lineResult(pos, trap.line, us).change > 0) return trap.text;
    const pays = (s) => capturesOn(pos, s).some((m) => moveFrom(m) === moveTo(b) && exchangeAfter(pos, m) > 0);
    const [prey] = withPass(pos, () => pos.attacksFrom(moveTo(b)).filter((s) => pos.board[s] && colorAt(pos, s) !== us && typeAt(pos, s) > PAWN && typeAt(pos, s) !== KING && pays(s))
      .sort((s, t) => POINTS[typeAt(pos, t)] - POINTS[typeAt(pos, s)]));
    const gains = [got ? `wins ${aPiece(got)}` : null, prey === undefined ? null : `attacks their ${nameAt(pos, prey)} on ${squareName(prey)}`].filter(Boolean);
    return gains.length ? `${name} leaves it in danger too, but it ${gains.join(' and ')}.` : '';
  });
}

// The first thing to say about a move that forces matters: a check, or a piece it attacks. null for a calm move.
export function forcingNote(pos, m) {
  const us = pos.turn, name = capital(describeMove(pos, m)), isCapture = Boolean(capturedType(pos, m));
  return withMoves(pos, [m], () => {
    if (!pos.legalMoves().length) return pos.inCheck() ? `${name} is checkmate.` : null;
    if (pos.inCheck()) return `${name} is check, so they have to answer that first.`;
    if (isCapture) return null;
    const prey = withPass(pos, () => pos.attacksFrom(moveTo(m)).find((s) => pos.board[s] && colorAt(pos, s) !== us && typeAt(pos, s) !== KING && exchangeGain(pos, s) > 0));
    return prey === undefined ? null : `${name} attacks their ${nameAt(pos, prey)} on ${squareName(prey)}.`;
  });
}

// A sound idea even when there was something better: ahead in pieces, `m` trades one piece for another of the same worth.
export function isGoodTrade(pos, m, [r]) {
  const us = pos.turn, to = moveTo(m), mine = POINTS[typeAt(pos, moveFrom(m))], got = POINTS[capturedType(pos, m)];
  if (balance(pos, us) < 2 || mine < POINTS[KNIGHT] || r === undefined || moveTo(r) !== to) return false;
  if (got) return got === mine;
  return withMoves(pos, [m], () => POINTS[typeAt(pos, moveFrom(r))] === mine && withMoves(pos, [r], () => capturesOn(pos, to).length > 0));
}

// tellLine has already said what happens when the piece that just moved is taken.
const SOON = 4, AHEAD = 100;
const takesBack = ([m, r]) => r !== undefined && moveTo(m) === moveTo(r);
const ideaExtras = ({ line, isCovered = false }) => ({ line, isCovered });

// Why was the user's move `m` bad? `reply` is the engine line after it, `best` the line it should have started.
function explainLoss(pos, m, best, reply, before, after, isBig) {
  const us = pos.turn, to = moveTo(m), piece = nameAt(pos, moveFrom(m));
  const opponentMate = mateIn(after) < 0 ? -mateIn(after) : 0, ownMate = mateIn(before) > 0 ? mateIn(before) : 0;
  const [r] = reply, [b] = best;
  const afterMove = (read) => withMoves(pos, [m], read);
  const played = lineResult(pos, [m, ...reply], us), wanted = lineResult(pos, best, us);
  const out = (tag, title, text, squares, certain = true) => ({ tag, title, text, squares, certain, side: 'reply', isCovered: ['hanging', 'ignored', 'badtrade'].includes(tag) });

  if (winChance(before) >= 75 && isStalemating(pos, m)) {
    const win = tellShortMate(pos);
    return out('stalemate', 'Stalemate threw the win away', `After ${describeMove(pos, m)} they have no legal move, and their king is not in check. That is a draw. ${win ?? `You were winning. ${capital(describeMove(pos, b))} keeps the win.`}`, mark(pos.kings[us ^ 1]));
  }
  if (opponentMate && r !== undefined) {
    const line = reply.slice(0, opponentMate * 2 - 1);
    const reply1 = afterMove(() => describeMove(pos, r));
    const back = afterMove(() => backRankMate(pos, line));
    const text = opponentMate === 1
      ? `Your opponent can checkmate you right away: ${reply1}.`
      : `Your opponent can now checkmate you in ${opponentMate} moves, and you can't stop it. It starts with ${reply1}.`;
    return back
      ? out('backrank', 'Checkmate on the back row', `${text} Your king is boxed in by its own pawns on the back row.`, mark(pos.kings[us]))
      : out('mated', 'Now they can checkmate you', text, mark(afterMove(() => pos.kings[us])));
  }
  if (ownMate && (ownMate <= NEAR_MATE || isBig) && isMateSlower(ownMate, mateIn(after))) {
    const text = ownMate === 1 ? `You had checkmate on the board: ${describeMove(pos, b)}.` : `You could checkmate them in ${ownMate} moves, and they couldn't stop it. It starts with ${movePromo(b) ? `the pawn that becomes a ${NAMES[movePromo(b)]} on ${squareName(moveTo(b))}` : describeMove(pos, b)}.`;
    return { ...out('missedmate', 'You missed checkmate', text, mark(pos.kings[us ^ 1])), side: 'best' };
  }

  // A loss or a win is only named when nobody can sidestep it, and for a small slip only when it comes soon.
  const isReal = (line) => (isBig || lineResult(pos, line.slice(0, SOON), us).change * lineResult(pos, line, us).change > 0) && !isAvoidable(pos, line, us);
  // Nobody missed a pawn who just took one: what the move won itself is not something it gave up.
  const taken = capturedType(pos, m) ? exchangeAfter(pos, m) : 0;
  const loss = -played.change, isWon = b !== undefined && wanted.change > Math.max(0, played.change, taken) && isReal(best);
  // Still ahead, and the missed gain is bigger than the little that goes: then the story is the chance, not the loss.
  const soon = -lineResult(pos, [m, ...reply].slice(0, SHORT_LINE), us).change;
  const isChance = isWon && after >= AHEAD && soon < POINTS[KNIGHT] && wanted.change > soon;
  const isLost = !isChance && r !== undefined && loss > 0 && isReal([m, ...reply]);
  if (isLost && wanted.change - played.change > 0) {
    const victimSquare = moveTo(r);
    const threat = afterMove(() => {
      const captured = capturedType(pos, r);
      return captured && exchangeAfter(pos, r) > 0 ? { captured, taker: nameAt(pos, moveFrom(r)), takerType: typeAt(pos, moveFrom(r)), guarded: withMoves(pos, [r], () => capturesOn(pos, victimSquare).length > 0), held: noTakingBack(pos, r, false)?.text,
        back: withMoves(pos, [r], () => whyNotTakeBack(pos, victimSquare, NAMES[captured])), next: withMoves(pos, [r], () => alsoAttacks(pos, victimSquare)) } : null;
    });
    // A piece that gets its own worth back is traded, not lost. What the line costs is something else then.
    const isTraded = threat?.guarded && !threat.back && POINTS[threat.captured] <= POINTS[threat.takerType];
    if (threat && !isTraded) {
      const { captured, taker, takerType, guarded, held, back, next } = threat, victim = NAMES[captured], where = squareName(victimSquare);
      const together = (...parts) => parts.filter(Boolean).join(' '), noBack = together(held ?? 'Nothing of yours can take back.', next);
      const price = back ? together(next, back.text) : `You would give ${aPiece(captured)} for ${aPiece(takerType)}${worth(captured, takerType)}.`;
      const swap = guarded && !back && POINTS[takerType] * 2 >= POINTS[captured] ? `${aPiece(captured)} for ${aPiece(takerType)}` : null; // both sides lose a lot
      const total = loss > POINTS[captured] ? afterMove(() => lineWinnings(pos, reply, us ^ 1)) : null; // more goes than that one piece
      const lost = (tag, title, text, square, better) => ({ ...out(tag, title, together(text, total && `In all, they win ${total}.`, better), mark(square)), ...(back && { takeBack: [m, r, ...back.line] }) });
      if (victimSquare === to) {
        const got = capturedType(pos, m);
        if (got) {
          return out('badtrade', 'You gave more than you got', `Your ${piece} took a ${NAMES[got]}, but the ${taker} takes back. You lose ${aPiece(captured)} for ${aPiece(got)}${worth(captured, got)}.`, mark(to));
        }
        const text = guarded
          ? `Your ${victim} on ${where} is protected, but their ${taker} can take it. ${price}`
          : `There your opponent's ${taker} can simply take your ${piece}. ${noBack}`;
        return lost('hanging', swap ? `This gives ${swap}` : `This gives away your ${victim} on ${where}`, text, to);
      }
      const wasAttacked = threatenedSquares(pos).some(({ square }) => square === victimSquare);
      const wasGuarded = pos.board[victimSquare] && pos.attackersOf(victimSquare, us).includes(moveFrom(m));
      const stillGuarded = afterMove(() => pos.attackersOf(victimSquare, us).includes(to));
      const cost = guarded ? `It is protected, but that doesn't save it. ${price}` : noBack;
      if (wasAttacked) {
        return lost('ignored', swap ? `They can win ${swap}` : `Your ${victim} was already in danger`, `Your opponent's ${taker} was already attacking your ${victim} on ${where}, and it still is. ${together(dodge(pos, m, r), cost)}`, victimSquare, leavesToo(pos, b, r));
      }
      if (wasGuarded && !stillGuarded) {
        return lost('hanging', swap ? `They can win ${swap}` : `Your ${victim} was left unprotected`, `Your ${piece} was protecting the ${victim} on ${where}. Once it moved away, your opponent's ${taker} can take that ${victim}. ${cost}`, victimSquare);
      }
      return lost('hanging', swap ? `They can win ${swap}` : `Your ${victim} can now be taken`, `After your move, your opponent's ${taker} can take your ${victim} on ${where}. ${cost}`, victimSquare);
    }
    const idea = isTraded ? null : afterMove(() => findIdea(pos, reply, 'your'));
    if (idea) {
      const title = { fork: 'Now one piece attacks two of yours', pin: 'Your pieces are lined up', discovered: 'Now a hidden piece attacks you', opencheck: 'Now they have a hidden check', promotion: 'A pawn gets through', attack: `Your ${idea.prey} can't be saved` }[idea.tag] ?? `This ends up costing ${afterMove(() => lineWinnings(pos, reply, us ^ 1)) ?? 'something'}`;
      const tag = idea.tag === 'fork' || idea.tag === 'pin' ? idea.tag : 'line';
      const total = idea.tag === 'opencheck' ? afterMove(() => lineWinnings(pos, reply, us ^ 1)) : null;
      return { ...out(tag, title, `Your opponent plays ${afterMove(() => describeMove(pos, r))}. ${idea.text}${total ? ` In all, they win ${total}.` : ''}`, idea.squares), ...ideaExtras(idea) };
    }
  }
  if (b !== undefined && moveTo(b) === to && moveFrom(b) !== moveFrom(m) && capturedType(pos, m)) {
    const own = explainPlacement(pos, m, b);
    if (!isBig || wanted.change > played.change) return { ...out(isBig ? 'line' : 'quiet', 'Right idea, different piece', `Taking on ${squareName(to)} was right, but take with the ${nameAt(pos, moveFrom(b))} instead. ${own ? own.text : tellLine(pos, best, us)}`, mark(moveFrom(b), to)), side: 'best' };
  }
  if (isWon) {
    const idea = findIdea(pos, best, "your opponent's"), prize = lineWinnings(pos, best, us) ?? 'something';
    if (idea) {
      const title = idea.tag === 'free' ? `You missed a ${NAMES[capturedType(pos, b)]}` : idea.tag === 'fork' ? 'One move could attack two pieces' : idea.tag === 'opencheck' ? 'You missed a hidden check' : `There was a way to win ${prize}`;
      return { ...out('missedwin', title, `You could play ${describeMove(pos, b)}. ${idea.text}`, idea.squares), side: 'best', ...ideaExtras(idea) };
    }
  }
  if (isLost && wanted.change > played.change) {
    const cost = afterMove(() => lineWinnings(pos, reply, us ^ 1)), prize = taken > 0 ? `You won the ${NAMES[capturedType(pos, m)]} on ${squareName(to)}, but it costs more than it gives. ` : '';
    return { ...out('line', `This ends up costing ${cost ?? 'something'}`, prize + afterMove(() => tellLine(pos, reply, us)), [], false), isCovered: takesBack(reply) };
  }
  if (isWon && comesSoon(pos, best, us)) {
    return { ...out('line', `There was a way to win ${lineWinnings(pos, best, us) ?? 'something'}`, tellLine(pos, best, us), [], false), side: 'best', isCovered: takesBack(best) };
  }
  // General advice can't be the reason for a big drop. Then it is better to say that there is no simple one.
  if (isBig) {
    return hardToSee(pos, b);
  }
  const position = explainPlacement(pos, m, b);
  if (position) return { ...out('quiet', position.title, position.text, position.squares), side: 'best' };
  if (isLost) {
    return { ...out('subtle', 'You were losing something either way', `Even the best move, ${describeMove(pos, b)}, loses something here. The real problem started a few moves earlier.`, [], false), side: 'best' };
  }
  return { ...out('subtle', 'Don\'t worry about this one', `Nothing gets lost right away. ${capital(describeMove(pos, b))} is a little better, but the reason is many moves away and I can't show you a clear one.`, [], false), side: 'best' };
}

// Quiet reasons a beginner can use. Each compares facts about the two moves, not engine opinion.
function explainPlacement(pos, m, b) {
  if (b === undefined) return null;
  const us = pos.turn, back = us ? 7 : 0, piece = typeAt(pos, moveFrom(m));
  const bestPiece = typeAt(pos, moveFrom(b));
  if (piece === KING && !isCastle(m) && pos.castling & (us ? 12 : 3) && pos.full < 20) {
    return { title: 'Your king can no longer castle', text: `Once the king moves, castling is gone for the whole game. Castling tucks the king into the corner, away from the middle where the fighting happens.`, squares: mark(moveTo(m)) };
  }
  const knightHome = back * 16 + 6, knightSquare = (us ? 5 : 2) * 16 + 5;
  if (pos.full <= 8 && piece === PAWN && moveTo(m) === knightSquare && pos.board[knightHome] === (KNIGHT | (us << 3))) {
    const isOpen = pos.kings[us] === back * 16 + 4;
    return { title: 'That square was for your knight', text: `Your knight on ${squareName(knightHome)} likes to go to ${squareName(knightSquare)}, and now a pawn is in the way.${isOpen ? ' This pawn also helped to cover your king.' : ''} ${capital(describeMove(pos, b))} was a better use of the turn.`, squares: mark(knightSquare, knightHome) };
  }
  if (isCastle(b)) return { title: 'It was a good time to castle', text: `Castling moves your king out of the middle and brings a rook into play in a single turn.`, squares: mark(moveTo(b)) };
  if (pos.full <= 6 && bestPiece === PAWN && CENTER.includes(moveTo(b)) && !(piece === PAWN && CENTER.includes(moveTo(m)))) {
    return { title: 'The center was free', text: `A pawn on ${squareName(moveTo(b))} would hold the middle of the board and open the way for your bishop. The side that holds the center has more room for every piece.`, squares: mark(moveTo(b)) };
  }
  const undeveloped = (s, type) => s >> 4 === back && (type === KNIGHT || type === BISHOP);
  if (pos.full <= 12 && undeveloped(moveFrom(b), bestPiece) && !undeveloped(moveFrom(m), piece)) {
    return { title: 'A new piece could join in', text: `Early on, each move should bring a new piece into the game. Your ${NAMES[bestPiece]} on ${squareName(moveFrom(b))} is still on its starting square, and ${describeMove(pos, b)} wakes it up.`, squares: mark(moveFrom(b), moveTo(b)) };
  }
  return null;
}

// No pawn of theirs stands in front of the pawn on `square`, or can take it on the way.
const isPassed = (pos, square, us) => !ALL_SQUARES.some((s) => pos.board[s] === (PAWN | ((us ^ 1) << 3)) && Math.abs((s & 7) - (square & 7)) <= 1 && (us ? s < square - 7 : s > square + 7));

// Taking something that pays off right there. It names what this one capture brings, and not what may follow later.
// `shows`: how many moves it takes to see that, so nobody has to watch the rest.
function explainTaking(pos, m, { text, squares, isCovered }) {
  const to = moveTo(m), got = capturedType(pos, m), facts = { text, squares, strong: true, idea: 'free', isCovered };
  const last = pos.ply ? pos.undoMove[pos.ply - 1] : 0, gone = last && moveTo(last) === to ? pos.undoCaptured[pos.ply - 1] & 7 : 0;
  // A new queen that they had to take was still a pawn a moment ago.
  const lost = gone && pos.ply > 1 && movePromo(pos.undoMove[pos.ply - 2]) && moveTo(pos.undoMove[pos.ply - 2]) === to ? PAWN : gone;
  if (lost && POINTS[lost] >= POINTS[got]) return { title: POINTS[lost] === POINTS[got] ? 'An even trade' : 'You took back', text: `They took your ${NAMES[lost]}, and you took their ${NAMES[got]} back.`, squares, isCovered: true };
  const swap = withMoves(pos, [m], () => { const c = cheapestCapture(pos, to); return c !== null && exchangeAfter(pos, c) > 0 ? c : null; });
  const paid = lost || (swap === null ? 0 : typeAt(pos, moveFrom(m)));
  return { ...facts, title: `This wins ${aPiece(got)}${paid && POINTS[paid] < POINTS[got] ? ` for ${aPiece(paid)}` : ''}`, shows: swap === null ? 1 : 2 };
}

// What did a good move do? Always at least one concrete, checked fact.
function explainGood(pos, m, line, before) {
  const us = pos.turn, to = moveTo(m), piece = nameAt(pos, moveFrom(m));
  const found = findIdea(pos, line, "your opponent's"), idea = found && ['mate', 'backrank'].includes(found.tag) || !isAvoidable(pos, line, us) ? found : null;
  if (idea?.tag === 'mate' || idea?.tag === 'backrank') {
    const left = (line.length - 1) / 2, facts = { squares: idea.squares, strong: true, idea: idea.tag };
    if (!left) return { ...facts, title: 'Checkmate!', text: idea.text };
    // `mate`: how many more moves of their own the player needs.
    return { ...facts, mate: left, title: left === 1 ? 'Checkmate is one move away!' : `Checkmate in ${left} more moves!`, text: mateNews(left) };
  }
  const saved = threatenedSquares(pos);
  const stillInDanger = withMoves(pos, [m], () => ALL_SQUARES.filter((s) => pos.board[s] && colorAt(pos, s) === us && exchangeGain(pos, s) > 0));
  if (idea?.tag === 'free') return explainTaking(pos, m, idea);
  if (idea) return { title: idea.tag === 'fork' ? 'Two attacks in one move!' : idea.tag === 'opencheck' ? 'A hidden check!' : lineWinnings(pos, line, us) ? `This wins ${lineWinnings(pos, line, us)}` : 'A strong move', text: idea.text, squares: idea.squares, strong: true, idea: idea.tag, prey: idea.prey, ...ideaExtras(idea) };
  const captured = capturedType(pos, m);
  if (saved.length && !stillInDanger.length) {
    const { square } = saved[0], name = nameAt(pos, square), where = squareName(square);
    if (square === moveFrom(m)) return { title: 'You saved your ' + name, text: `Your ${name} on ${where} was under attack, and you moved it to safety.`, squares: mark(to) };
    return { title: `You protected your ${name}`, text: `Your ${name} on ${where} was in danger. After this move, taking it no longer pays off.`, squares: mark(square) };
  }
  if (isCastle(m)) return { title: 'Your king is safer now', text: 'Castling moved the king out of the middle and brought a rook toward the action.', squares: mark(to) };
  if (captured) return { title: 'An even trade', text: `You took a ${NAMES[captured]}, and it did not cost you more than you gained.`, squares: mark(to) };
  if (withMoves(pos, [m], () => pos.inCheck())) return { title: 'Check', text: `Your ${piece} attacks the king, so your opponent has to deal with that first.`, squares: mark(to) };
  const threat = withMoves(pos, [m], () => withPass(pos, () => pos.attacksFrom(to).find((s) => pos.board[s] && colorAt(pos, s) !== us && typeAt(pos, s) !== KING && exchangeGain(pos, s) > 0)));
  if (threat !== undefined) return { title: 'You made a threat', text: `Your ${piece} now attacks the ${nameAt(pos, threat)} on ${squareName(threat)}. If your opponent ignores it, you can take it.`, squares: mark(to, threat), threat: true };
  const type = typeAt(pos, moveFrom(m)), home = us ? 7 : 0;
  if ((type === KNIGHT || type === BISHOP) && moveFrom(m) >> 4 === home) return { title: 'A new piece joins in', text: `Your ${piece} left its starting square and now has a say in the game.`, squares: mark(to) };
  if (type === PAWN && CENTER.includes(to)) return { title: 'You took space in the center', text: 'A pawn in the middle gives your pieces room and keeps enemy pieces out.', squares: mark(to) };
  const steps = us ? to >> 4 : 7 - (to >> 4);
  if (type === PAWN && steps <= 2 && isPassed(pos, to, us) && !stillInDanger.length) return { title: 'Your pawn runs for a queen', text: `${steps === 1 ? 'One more step' : 'Two more steps'} and it becomes a queen, so they have to stop it.`, squares: mark(to) };
  return { title: 'A safe move', text: 'It leaves nothing of yours free to take. There was no big chance here to miss.', squares: [], safe: !stillInDanger.length };
}

export const VERDICTS = {
  brilliant: 'Brilliant', great: 'Great move', best: 'Best move', hard: 'Hard to see', good: 'Good move', okay: 'Okay move', slip: 'Small slip', missed: 'Missed chance', mistake: 'Mistake', blunder: 'Blunder', book: 'Known opening move',
};

// Losing a whole piece is worth a lesson even when the game is already decided.
const PIECE_SWING = 250;
// The lines on the board should account for a good part of what the engine saw, and never need more than a queen.
export const EXPLAINS = 0.4;
const MOST_SHOWN = 900;
const clamp = (score) => Math.max(-1500, Math.min(1500, score));

// A drop that needs a real reason: one that shows on the graph, or a whole piece in a game that is decided anyway.
// It sits well above the limit for a mistake. Two looks at the same move differ by a few percent, and that alone must not
// turn a calm move that loses nothing into something serious.
const BIG_DROP = 15;
export const costOf = ({ scoreBefore, scoreAfter }) => Math.min(MOST_SHOWN, clamp(scoreBefore) - clamp(scoreAfter)) / 100;
export const isCostly = ({ loss, scoreBefore, scoreAfter }) => loss >= BIG_DROP || clamp(scoreBefore) - clamp(scoreAfter) >= PIECE_SWING;
export const hardToSee = (pos, better) => ({ tag: 'hard', title: 'This one is hard to see', squares: [], side: 'best',
  text: `Your chances dropped here, but the reason is many moves away and I can't show you a simple one.${better === undefined ? '' : ` The best move was ${describeMove(pos, better)}.${forcingNote(pos, better) ? ` ${forcingNote(pos, better)}` : ''}`}` });

// Praise has to be earned. "Great" is the best move with a tactic behind it that still needs following through.
export const FAR_AHEAD = 500;
const TACTICS = ['mate', 'backrank', 'fork', 'pin', 'discovered', 'opencheck', 'attack'];
const DECIDED = 900, NEAR_MATE = 3;
// "Brilliant" is the best move when it offers a piece on purpose and the player still stands at least level.
function offersPiece(pos, m, scoreAfter) {
  const given = -exchangeAfter(pos, m);
  return typeAt(pos, moveFrom(m)) !== PAWN && given >= 2 && scoreAfter >= 0
    && !threatenedSquares(pos).some(({ square }) => square === moveFrom(m));
}

// A checkmate worth a word when it was missed in a game that stays won: one right now, or one in two moves,
// or in three that are all checks, that is gone or further away than before. `left` is how far it is after the move. Finding those is what a beginner should learn.
const isMateSlower = (mate, left) => mate === 1 || !(left > 0) || left > mate;
function missesMate(pos, line, mate, left) {
  if (!(mate > 0) || mate > NEAR_MATE || !isMateSlower(mate, left)) return false;
  return mate < NEAR_MATE || line.length === mate * 2 - 1 && line.every((_, i) => i % 2 || withMoves(pos, line.slice(0, i + 1), () => pos.inCheck()));
}

function verdictFor(loss, isBest, missedQuickMate, bigSwing) {
  if (isBest) return 'best';
  if (loss >= 20) return 'blunder';
  if (loss >= 10) return 'mistake';
  if (loss >= 5.5 || missedQuickMate || bigSwing) return 'slip';
  return 'good';
}

// Reviews one move of the user. `before`/`after` are engine results for the positions around it.
// Returns everything the screen needs, with moves as integers.
export function reviewMove(pos, m, before, after, { inBook = false } = {}) {
  const scoreBefore = before.score, scoreAfter = -after.score;
  // Checkmate ends the game, so no other move can be better, whichever one the engine had in mind.
  const isBest = before.pv[0] === m || scoreAfter === MATE;
  const loss = isBest ? 0 : moveLoss(scoreBefore, scoreAfter);
  const mate = mateIn(scoreBefore);
  let verdict = verdictFor(loss, isBest, missesMate(pos, before.pv, mate, mateIn(scoreAfter)), clamp(scoreBefore) - clamp(scoreAfter) >= PIECE_SWING);
  if (inBook && verdict !== 'mistake' && verdict !== 'blunder') verdict = 'book';
  let isBad = verdict === 'slip' || verdict === 'mistake' || verdict === 'blunder';
  // Play the punishing line far enough to show the damage; the verdict text is based on that same line.
  const taken = POINTS[capturedType(pos, m)], need = isBad ? costOf({ scoreBefore, scoreAfter }) * EXPLAINS : 0;
  const reply = withMoves(pos, [m], () => trimLine(pos, after.pv, pos.turn, need + taken));
  const played = lineResult(pos, [m, ...reply], pos.turn).change;
  const best = trimLine(pos, before.pv, pos.turn, need + played);
  let why = isBad ? explainLoss(pos, m, best, reply, scoreBefore, scoreAfter, isCostly({ loss, scoreBefore, scoreAfter })) : explainGood(pos, m, trimLine(pos, [m, ...after.pv], pos.turn));
  // Whoever wins a whole piece in a game that is won anyway made no slip, even if there was more to take. And nobody
  // who stays far ahead is told off for a checkmate that was a long way off.
  const isRich = scoreAfter >= DECIDED && Math.min(taken, played) >= POINTS[KNIGHT] && why.tag !== 'missedmate';
  const isFarMate = mate > NEAR_MATE && scoreAfter >= FAR_AHEAD && played > -POINTS[KNIGHT];
  // The same goes for a drop without a reason: nobody's chances dropped who is still winning by far.
  const isStillWon = why.tag === 'hard' && scoreAfter >= FAR_AHEAD;
  if (verdict === 'slip' && why.side === 'best' && (isRich || isFarMate) || isStillWon) {
    verdict = 'good'; isBad = false;
    why = explainGood(pos, m, trimLine(pos, [m, ...after.pv], pos.turn));
  }
  if (isBest && scoreBefore < DECIDED || isBest && mate > 1) {
    if (offersPiece(pos, m, scoreAfter)) {
      verdict = 'brilliant';
      const piece = nameAt(pos, moveFrom(m)), tactic = why.strong ? ` ${why.text}` : '';
      Object.assign(why, { title: `You offered your ${piece}`, text: `They can take your ${piece} on ${squareName(moveTo(m))}, but it doesn't help them.${tactic}`, squares: mark(moveTo(m)), strong: true, isCovered: false });
    } else if (TACTICS.includes(why.idea) && why.prey !== NAMES[PAWN] && reply.length > 1) verdict = 'great';
  }
  // Without a reason a beginner could use there is nothing to learn, and the engine may simply be wrong.
  if (isBad && why.tag === 'subtle') verdict = 'okay';
  if (why.tag === 'hard') verdict = 'hard';
  if (!isBad && !why.strong && why.safe === false) why.text = 'I see no real harm in it. There was no big chance here to miss.';
  const tests = isBad ? {} : withMoves(pos, [m], () => ({
    // The opponent can take the piece that just moved: worth showing why that is fine.
    bait: exchangeGain(pos, moveTo(m)) > 0 ? capturesOn(pos, moveTo(m)).sort((a, b) => typeAt(pos, moveFrom(a)) - typeAt(pos, moveFrom(b)))[0] : null,
    threat: Boolean(why.threat),
  }));
  answerTaking(pos, m, why, { isBad: isBad && !['subtle', 'hard'].includes(why.tag), best, reply, verdict });
  return { verdict, loss, why, reply, best, scoreBefore, scoreAfter, ...tests };
}

// If the move that the reason is about can apparently just be taken, the reason must say why that fails.
// `why.taking` keeps the answer, so that judge.js can drop a reason that has none.
function answerTaking(pos, m, why, { isBad, best, reply, verdict }) {
  if (!isBad && !why.strong && verdict !== 'best') return;
  if (why.isCovered) return;
  const isReply = isBad && why.side === 'reply', move = isReply ? reply[0] : isBad ? best[0] : m;
  if (move === undefined) return;
  const taking = isReply ? withMoves(pos, [m], () => whyNotTake(pos, move, false)) : whyNotTake(pos, move);
  if (!taking) return;
  why.taking = { ...taking, move, isReply };
  why.text = `${why.text} ${taking.text}`;
}

// "You're ahead" always comes with a reason and a next goal. `score` is from the user's side.
export function explainStanding(pos, side, score) {
  const chance = winChance(score), lead = balance(pos, side), mate = mateIn(score);
  const mine = countPieces(pos, side), theirs = countPieces(pos, side ^ 1);
  const extra = listDifference(mine, theirs), missing = listDifference(theirs, mine);
  if (mate > 0) return { state: 'winning', text: mate === 1 ? 'You can checkmate them on your next move.' : `You can checkmate them in ${mate} moves, and they can't stop it.`, goal: mate === 1 ? 'Look at every check.' : 'Look for checks, and for moves that leave their king fewer squares.' };
  if (mate < 0) return { state: 'losing', text: mate === -1 ? 'Your opponent can checkmate you on their next move.' : `Your opponent can checkmate you in ${-mate} moves.`, goal: 'Look for a move that gives your king an escape square or blocks the attack.' };
  const trade = theirs.reduce((a, n, t) => a + (t > PAWN && t < KING ? n : 0), 0) > 0
    ? 'Swap pieces one for one when you can. The fewer pieces are left, the more your extra ones count.'
    : 'Walk your king up the board and push a pawn to the last row to get a new queen.';
  if (chance >= 65) {
    if (lead > 0) return { state: chance >= 85 ? 'winning' : 'ahead', text: `You are ahead because you have ${extra}${missing ? ` for ${missing}` : ''}.`, goal: trade };
    const reason = kingReason(pos, side ^ 1, 'Their');
    return { state: 'ahead', text: reason ? `${lead === 0 ? 'Your pieces are worth the same as theirs' : 'They have more in pieces'}, but ${reason}` : `You look a little better here, but not because of pieces. It takes strong moves to make it count, so play as if the game is even.`, goal: reason ? 'Bring more pieces toward their king and look for checks.' : 'Look at your checks first, then at what you can take, then at what you can attack.', fragile: !reason };
  }
  if (chance <= 35) {
    if (lead < 0) return { state: chance <= 15 ? 'losing' : 'behind', text: `You are behind because your opponent has ${missing}${extra ? ` for ${extra}` : ''}.`, goal: 'Don\'t swap pieces one for one. Keep yours protected, and look for checks and for moves that attack two pieces at once.' };
    const reason = kingReason(pos, side, 'your');
    return { state: 'behind', text: reason ? `Your pieces are worth the same as theirs, but ${reason}` : 'Your opponent looks a little better here, but not because of pieces. They need strong moves to make it count.', goal: 'Check what your opponent threatens before each move.', fragile: !reason };
  }
  return { state: 'even', text: lead === 0 ? 'The game is about even, and both sides have pieces worth the same.' : lead > 0 ? `You have ${extra}, but that alone doesn't decide it. The game is still about even.` : `Your opponent has ${missing}, but that alone doesn't decide it. The game is still about even.`, goal: 'Bring every piece into play and keep them protected.' };
}

export function countPieces(pos, side) {
  const count = [0, 0, 0, 0, 0, 0, 0];
  for (const s of ALL_SQUARES) if (pos.board[s] && colorAt(pos, s) === side) count[typeAt(pos, s)]++;
  return count;
}

function listDifference(a, b) {
  const words = [];
  for (let t = QUEEN; t >= PAWN; t--) {
    const n = a[t] - b[t];
    if (n > 0) words.push(n === 1 ? `an extra ${NAMES[t]}` : `${n} extra ${NAMES[t]}s`);
  }
  return listWords(words);
}

// A claim about king safety is only made when it can be counted: enemy pieces aiming at squares around the king.
function kingReason(pos, side, owner) {
  const king = pos.kings[side], around = pos.attacksFrom(king);
  const attackers = new Set(around.flatMap((s) => pos.attackersOf(s, side ^ 1)).filter((s) => typeAt(pos, s) !== PAWN && typeAt(pos, s) !== KING));
  if (attackers.size < 2) return null;
  return `${owner.toLowerCase()} king is in danger: ${attackers.size} enemy pieces are aimed at the squares right next to it.`;
}

// Hints get more specific each time they are asked for.
export function hintsFor(pos, line) {
  const [m] = line;
  const idea = findIdea(pos, trimLine(pos, line, pos.turn), "your opponent's");
  const isCheck = withMoves(pos, [m], () => pos.inCheck()), isNow = withMoves(pos, [m], () => !pos.legalMoves().length);
  const mate = isNow ? 'You can checkmate them right now. Look at every check.' : `You can checkmate them soon, and they can't stop it. ${isCheck ? 'Start with a check.' : 'The first move is not a check yet. It gets the checkmate ready.'}`;
  const nudge = { mate, backrank: 'Their king is stuck behind its own pawns. Look at the back row.', free: 'Something can be taken.', fork: 'One piece can attack two things at once.', pin: 'Look for enemy pieces standing in a line.', discovered: 'Moving one piece can uncover another.', opencheck: 'Moving one piece can open a check from another.', twostep: 'Something is almost free, but one move has to come first.' }[idea?.tag];
  const danger = threatenedSquares(pos)[0];
  const first = nudge ?? (danger ? `Your ${nameAt(pos, danger.square)} on ${squareName(danger.square)} is in danger.` : 'Which of your pieces is doing the least?');
  return [
    { text: first, squares: [] },
    { text: `Try moving your ${nameAt(pos, moveFrom(m))} on ${squareName(moveFrom(m))}.`, squares: mark(moveFrom(m)) },
    { text: `The move is ${describeMove(pos, m)}.`, squares: mark(moveFrom(m), moveTo(m)), arrow: arrow(m) },
  ];
}

// Why the game is over, once it is. For checkmate: who attacks the king, and why it cannot get away.
// `covered` are the empty or enemy squares next to the king that it could not step to.
// "You had checkmate in 2", with the moves, or null when there is no win that short.
function tellShortMate(pos) {
  const line = shortMate(pos);
  if (!line) return null;
  const [m, r, c] = line, name = describeMove(pos, m);
  if (c === undefined) return `You had checkmate in 1: ${name}.`;
  return `You had checkmate in 2: ${name}${withMoves(pos, [m], () => pos.inCheck()) ? ', check' : ''}. After ${withMoves(pos, [m], () => describeMove(pos, r))}, ${withMoves(pos, [m, r], () => describeMove(pos, c))} is checkmate.`;
}

// Before a move is played: does it throw a won game away by stalemate? Read off the board, so there is no wait.
// null if not, or if there is no other move.
const WINNING_LEAD = 3;
export function stalemateWarning(pos, m) {
  const us = pos.turn;
  if (!isStalemating(pos, m) || withMoves(pos, [m], () => balance(pos, us)) < WINNING_LEAD || pos.legalMoves().every((x) => isStalemating(pos, x))) return null;
  return { m, king: pos.kings[us ^ 1], title: 'That would be a draw', text: `After ${describeMove(pos, m)} they can't move and aren't in check. That is stalemate. Give check, or leave their king a square.` };
}

export function explainEnd(pos, side) {
  const { reason } = pos.outcome(), loser = pos.turn, isMe = loser === side;
  if (reason === 'stalemate') {
    const isWaste = !isMe && balance(pos, side) >= WINNING_LEAD;
    let win = null;
    if (isWaste && pos.ply) { const m = pos.undoMove[pos.ply - 1]; pos.undo(); win = tellShortMate(pos); pos.make(m); }
    return { title: 'Stalemate, a draw', covered: [], checkers: [], king: pos.kings[loser],
      text: `${isMe ? 'You have' : 'They have'} no legal move, but the king is not in check. That makes it a draw.${win ? ` ${win}` : ''}${isWaste ? ' When you are far ahead, check that they still have a move.' : ''}` };
  }
  if (reason !== 'checkmate') return { title: 'A draw', text: `Why it ended: ${reason}.`, covered: [], checkers: [], king: pos.kings[loser] };
  const king = pos.kings[loser], checkers = pos.attackersOf(king, loser ^ 1), [mine, theirs] = isMe ? ['your', 'their'] : ['their', 'your'];
  const around = pos.attacksFrom(king), own = around.filter((s) => pos.board[s] && colorAt(pos, s) === loser);
  // Lift the king off the board first: a rook or queen also covers the square straight behind it.
  const lifted = pos.board[king];
  pos.board[king] = 0;
  const guards = (s) => pos.attackersOf(s, loser ^ 1), covered = around.filter((s) => !own.includes(s) && !checkers.includes(s) && guards(s).length);
  const guard = checkers.length === 1 && around.includes(checkers[0]) ? guards(checkers[0])[0] : undefined;
  pos.board[king] = lifted;
  const checker = checkers[0], name = nameAt(pos, checker), text = [];
  const hasHelpers = countOthers(pos, loser) > 0, isFar = [BISHOP, ROOK, QUEEN].includes(typeAt(pos, checker)) && !around.includes(checker);
  if (checkers.length > 1) text.push(`${capital(theirs)} ${listWords(checkers.map((s) => `${nameAt(pos, s)} on ${squareName(s)}`))} attack ${mine} king at the same time, so stopping one is not enough.`);
  else text.push(`${capital(theirs)} ${name} on ${squareName(checker)} attacks ${mine} king.`);
  if (guard !== undefined) text.push(`The king can't take it, because ${theirs} ${nameAt(pos, guard)} on ${squareName(guard)} protects it.`);
  if (checkers.length === 1 && hasHelpers) text.push(isFar ? 'Nothing can take it or step in between.' : `Nothing ${guard === undefined ? '' : 'else '}can take it.`);
  if (covered.length) text.push(`The red ${covered.length === 1 ? 'square is' : 'squares are'} covered${own.length ? `, and ${mine} own pieces are in the way of the rest` : ', so there is nowhere to go'}.`);
  else if (own.length) text.push(`${capital(mine)} own pieces block every way out.`);
  return { title: isMe ? 'Checkmate, you lost' : 'Checkmate, you won!', text: text.join(' '), covered, checkers, king };
}
const countOthers = (pos, side) => ALL_SQUARES.filter((s) => pos.board[s] && colorAt(pos, s) === side && typeAt(pos, s) !== KING).length;
