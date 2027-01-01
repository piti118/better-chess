// What makes a position from a real game a puzzle. Every answer is checked with the app's own engine, and every kind by the
// same rules the coach uses, so a puzzle whose point the coach can't explain is never made.
import { Position, KING, moveFrom, moveTo, moveToUci } from '../src/chess.js';
import { MATE } from '../src/engine.js';
import { capturedType, countMaterial, exchangeGain, findIdea, goodCaptures, lineResult, threatenedSquares, trimLine } from '../src/coach.js';
import { mateInOne } from '../src/mate.js';
import { judgePuzzle, judgeWithCare } from '../src/judge.js';
import { lookNodes, REVIEW_NODES } from '../src/brain.js';

const LOOK = 100000, QUICK = 12000, CLEAR = 170, AS_GOOD = 70, MOST_MOVES = 3;
const KINDS = { free: 'free', fork: 'fork', pin: 'pin', discovered: 'open', opencheck: 'open', twostep: 'guard', attack: 'trapped' };

const after = (pos, m, read) => { pos.make(m); try { return read(); } finally { pos.undo(); } };
// What `m` is worth to the side that plays it.
function scoreOf(engine, pos, m, nodes = LOOK) {
  return after(pos, m, () => {
    const end = pos.outcome();
    return end ? (end.winner === null ? 0 : MATE) : -engine.search(pos, { nodes }).score;
  });
}

// Enough on the board to look like a game, and nobody hopelessly ahead.
function isLifelike(pos) {
  const count = pos.board.reduce((n, p) => n + (p ? 1 : 0), 0), [white, black] = countMaterial(pos);
  return count >= 10 && Math.abs(white - black) <= 8;
}

// Does the app's engine agree with every move of the player?
function isAgreed(engine, pos, line) {
  let isFine = true, made = 0;
  for (; made < line.length && isFine; made++) {
    if (made % 2 === 0) { const { score, pv } = engine.search(pos, { nodes: LOOK }); isFine = pv[0] === line[made] || scoreOf(engine, pos, line[made]) >= score - AS_GOOD; }
    pos.make(line[made]);
  }
  while (made--) pos.undo();
  return isFine;
}

// The rival has just slipped, and the player can win something or give checkmate. `line` starts with the player.
function winning(engine, pos, line) {
  if (line.length > MOST_MOVES * 2 - 1) return null;
  const result = lineResult(pos, line, pos.turn), isMate = result.outcome === 'checkmate';
  if (!isMate && result.change < 2) return null;
  const idea = findIdea(pos, line, "your opponent's"), kind = isMate ? `mate${(line.length + 1) / 2}` : KINDS[idea?.tag];
  if (!kind || kind === 'mate3') return null;
  // A free piece is over once it is taken: what follows is another puzzle.
  const moves = kind === 'free' ? line.slice(0, 1) : line;
  return isAgreed(engine, pos, moves) ? { kind, moves } : null;
}

// It looks dangerous to take, because something guards it, and it is fine.
function gift(engine, pos, line) {
  const m = line[0], us = pos.turn;
  if (pos.inCheck() || !capturedType(pos, m) || (pos.board[moveFrom(m)] & 7) === KING || exchangeGain(pos, moveTo(m)) < 1) return null;
  const isGuarded = after(pos, m, () => pos.attackersOf(moveTo(m), us ^ 1).length > 0), won = trimLine(pos, line, us);
  return isGuarded && lineResult(pos, won, us).change >= 2 && isAgreed(engine, pos, line.slice(0, 1)) ? { kind: 'bait', moves: won, isTrap: false } : null;
}

// The same moment for the other side: here someone really took the bait, and `punishment` is what happened to them.
function trap(engine, pos, m, punishment) {
  if (pos.inCheck() || !capturedType(pos, m) || (pos.board[moveFrom(m)] & 7) === KING || !goodCaptures(pos, moveTo(m)).includes(m)) return null;
  const { score, pv } = engine.search(pos, { nodes: LOOK });
  if (score < -150 || pv[0] === m || scoreOf(engine, pos, m) > score - CLEAR) return null;
  const line = trimLine(pos, [m, ...punishment], pos.turn, 2), { change, outcome } = lineResult(pos, line, pos.turn);
  return line.length > 1 && (outcome === 'checkmate' || change <= -2) ? { kind: 'bait', moves: line, isTrap: true, better: pv[0] } : null;
}

// Someone overlooked that this piece was attacked, or that a checkmate was coming. `answers` are all the moves that help.
function saving(engine, pos, m, punishment) {
  if (pos.inCheck()) return null;
  pos.makeNull();
  const isMated = mateInOne(pos) !== undefined;
  pos.undo();
  const [danger] = threatenedSquares(pos);
  if (isMated ? punishment.length > 1 : !(danger?.gain >= 2) || moveTo(punishment[0]) !== danger.square || moveFrom(m) === danger.square) return null;
  const list = pos.legalMoves().map((x) => ({ x, score: scoreOf(engine, pos, x, QUICK) })).sort((a, b) => b.score - a.score), close = list.filter(({ score }) => score >= list[0].score - CLEAR * 2);
  if (close.length > list.length / 3) return null;
  for (const item of close) item.score = scoreOf(engine, pos, item.x);
  const best = Math.max(...close.map(({ score }) => score)), good = list.filter(({ score }) => score >= best - AS_GOOD), between = list.filter(({ score }) => score < best - AS_GOOD && score > best - CLEAR);
  // Clearly right or clearly wrong, with hardly anything between.
  if (best > 300 || best < -300 || good.length > 8 || between.length > 3 || good.some(({ x }) => x === m) || good.some(({ x }) => capturedType(pos, x))) return null;
  return { kind: isMated ? 'nomate' : 'save', moves: [], answers: good.map(({ x }) => x) };
}

// Would the coach have something to say about it in the app?
async function isExplained(engine, start, puzzle) {
  const base = new Position(start.fen()), kept = new Map(), { kind, moves, answers, isTrap } = puzzle;
  const look = (played, isLong) => {
    const key = `${isLong} ${played}`, pos = base.clone();
    for (const uci of played) pos.make(pos.findUci(uci));
    if (!kept.has(key)) kept.set(key, pos.outcome()?.winner === null ? { score: 0, pv: [] } : engine.search(pos, { nodes: lookNodes(pos, REVIEW_NODES, isLong) }));
    return kept.get(key);
  };
  for (const first of answers ?? [moves[0]]) {
    const judged = judgePuzzle(await judgeWithCare(base, [moveToUci(first)], look), { kind, moves: ['', ...moves.map(moveToUci)], answers: answers?.map(moveToUci), isTrap });
    if (isTrap ? judged.isRight || !judged.proofs.length : !judged.isRight || !judged.isExplained) return false;
  }
  return true;
}

// All puzzles in one row of the Lichess puzzle database: { id, kind, rating, before, lead, moves, answers?, isTrap?, better? }.
// `before` is the position before the slip, and `lead` the slip, or null where the player stands in the shoes of whoever slipped.
// The rating says how hard it is for people to see what `moves` does, and that is the same from both sides.
export async function puzzlesIn(engine, row) {
  const [id, before, moves, rating] = row.split(','), ucis = moves.split(' '), start = new Position(before), walk = start.clone(), line = [];
  for (const uci of ucis) { const m = walk.findUci(uci); if (m === null) return []; line.push(m); walk.make(m); }
  if (!isLifelike(start)) return [];
  const [slip, ...rest] = line, pos = start.clone();
  pos.make(slip);
  const here = new Position(pos.fen()), found = [];
  for (const [at, lead, puzzle] of [[here, ucis[0], winning(engine, here, rest)], [here, ucis[0], gift(engine, here, rest)], [start, null, trap(engine, start, slip, rest)], [start, null, saving(engine, start, slip, rest)]]) {
    if (!puzzle || !await isExplained(engine, at, puzzle)) continue;
    const { kind, isTrap, better, answers } = puzzle;
    found.push({ id: `${id}${kind === 'bait' ? (isTrap ? 't' : 'g') : answers ? 's' : ''}`, kind, rating: Number(rating), before, lead, moves: puzzle.moves.map(moveToUci), ...(answers && { answers: answers.map(moveToUci) }), ...(kind === 'bait' && { isTrap }), ...(better && { better: moveToUci(better) }) });
  }
  return found;
}
