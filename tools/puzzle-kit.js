// What makes a position a puzzle. Every answer is checked with the app's own engine, and every kind by the same rules the
// coach uses, so a puzzle whose point can't be explained is never made.
import { Position, KING, moveFrom, moveTo, moveToUci } from '../src/chess.js';
import { MATE } from '../src/engine.js';
import { chooseMove } from '../src/opponent.js';
import { YARDSTICK_RATINGS } from '../src/player.js';
import { POINTS, capturedType, countMaterial, exchangeGain, findIdea, goodCaptures, lineResult, threatenedSquares, trimLine } from '../src/coach.js';
import { mateInOne } from '../src/mate.js';

const LOOK = 120000, QUICK = 12000, CLEAR = 170, AS_GOOD = 70, MOST_MOVES = 3;
const KINDS = { free: 'free', fork: 'fork', pin: 'pin', discovered: 'open', opencheck: 'open', twostep: 'guard', attack: 'trapped' };

const after = (pos, m, read) => { pos.make(m); try { return read(); } finally { pos.undo(); } };
// What `m` is worth to the side that plays it.
export function scoreOf(engine, pos, m, nodes = LOOK) {
  return after(pos, m, () => {
    const end = pos.outcome();
    return end ? (end.winner === null ? 0 : MATE) : -engine.search(pos, { nodes }).score;
  });
}
// All legal moves with their scores, the best first. The best few get a longer look.
function ranked(engine, pos) {
  const list = pos.legalMoves().map((m) => ({ m, score: scoreOf(engine, pos, m, QUICK) })).sort((a, b) => b.score - a.score);
  for (const item of list.slice(0, 5)) item.score = scoreOf(engine, pos, item.m);
  return list.sort((a, b) => b.score - a.score);
}

// A position someone could meet in a real game: enough on the board, and neither side hopelessly ahead before the move.
export function isLifelike(pos) {
  const count = pos.board.reduce((n, p) => n + (p ? 1 : 0), 0), [white, black] = countMaterial(pos);
  return pos.full >= 4 && count >= 12 && Math.abs(white - black) <= 6;
}

// A quick look first: with two moves about as good, a position can't have one answer.
const isPromising = (engine, pos) => { const [first, second] = engine.scoreMoves(pos, 3); return !second || first.score - second.score >= CLEAR / 2; };

// Is every move of the player the only good one? `line` starts with the player. The last move may be any checkmate.
function isForced(engine, pos, line) {
  let made = 0, isFine = true;
  for (let i = 0; i < line.length && isFine; i += 2) {
    const [first, second] = ranked(engine, pos), score = scoreOf(engine, pos, line[i]);
    const isMate = score >= MATE - 20;
    isFine = score >= first.score - AS_GOOD && (isMate || first.m === line[i] && (!second || first.score - second.score >= CLEAR));
    if (isMate && i === 0 && line.length > 1 && second?.score >= MATE - 20) isFine = false; // two ways to start a checkmate
    for (const m of line.slice(i, i + 2)) { pos.make(m); made++; }
  }
  while (made--) pos.undo();
  return isFine;
}

// The player can win something or give checkmate. `line` may come with the position, otherwise the engine finds it.
export function winningPuzzle(engine, pos, line = null) {
  const side = pos.turn;
  if (!line) {
    if (!isPromising(engine, pos)) return null;
    const { score, pv } = engine.search(pos, { nodes: LOOK });
    if (score < 120) return null;
    line = trimLine(pos, pv, side);
  }
  if (line.length % 2 === 0) line = line.slice(0, -1);
  if (!line.length || line.length > MOST_MOVES * 2 - 1) return null;
  const result = lineResult(pos, line, side), isMate = result.outcome === 'checkmate';
  if (!isMate && result.change < 2) return null;
  const idea = findIdea(pos, line, "your opponent's"), kind = isMate ? `mate${(line.length + 1) / 2}` : KINDS[idea?.tag];
  if (!kind || kind === 'mate3' || !isForced(engine, pos, line)) return null;
  // A free piece is over once it is taken: what follows is another puzzle.
  return { kind, line: kind === 'free' ? line.slice(0, 1) : line };
}

// Something of the player's is attacked, or a checkmate is coming, and there is no win to find instead. `answers` are all
// the moves that deal with it.
export function savingPuzzle(engine, pos) {
  if (pos.inCheck()) return null;
  pos.makeNull();
  const isMated = mateInOne(pos) !== undefined;
  pos.undo();
  const [danger] = threatenedSquares(pos);
  if (!isMated && !(danger?.gain >= 2)) return null;
  const list = ranked(engine, pos), best = list[0].score;
  if (best > 250 || best < -250 || capturedType(pos, list[0].m)) return null;
  const good = list.filter(({ score }) => score >= best - AS_GOOD), bad = list.filter(({ score }) => score < best - CLEAR);
  // Clearly right or clearly wrong, with hardly anything between, and not solved by any move at all.
  if (good.length > list.length / 4 || good.length > 8 || good.length + bad.length < list.length * 0.85) return null;
  return { kind: isMated ? 'nomate' : 'save', answers: good.map(({ m }) => m), about: isMated ? pos.kings[pos.turn] : danger.square };
}

// Something can be taken. Is it a present or a trap? `line` starts with the capture and shows which.
export function baitPuzzle(engine, pos) {
  if (pos.inCheck()) return null;
  // It has to look tempting: a piece that seems to be free, or worth more than what takes it.
  const tempting = pos.legalMoves().filter((m) => capturedType(pos, m) && POINTS[capturedType(pos, m)] >= 1 && (pos.board[moveFrom(m)] & 7) !== KING && goodCaptures(pos, moveTo(m)).includes(m));
  for (const m of tempting) {
    const { score, pv } = engine.search(pos, { nodes: LOOK }), taken = scoreOf(engine, pos, m);
    if (taken > score - CLEAR || taken > 50 || score < -150) continue;
    const reply = after(pos, m, () => engine.search(pos, { nodes: LOOK }).pv), line = trimLine(pos, [m, ...reply], pos.turn, 2), { change, outcome } = lineResult(pos, line, pos.turn);
    if (line.length < 2 || line.length > 6 || !(outcome === 'checkmate' || change <= -2)) continue;
    return { kind: 'bait', isTrap: true, line, better: pv[0] };
  }
  return null;
}
// The other half: it looks dangerous to take, because something guards it or points at the piece that takes, and it is fine.
export function giftPuzzle(engine, pos) {
  if (pos.inCheck() || !isPromising(engine, pos)) return null;
  const us = pos.turn, { score, pv } = engine.search(pos, { nodes: LOOK }), m = pv[0];
  if (m === undefined || !capturedType(pos, m) || score > 900) return null;
  const looksRisky = after(pos, m, () => pos.attackersOf(moveTo(m), us ^ 1).length > 0), gain = exchangeGain(pos, moveTo(m));
  const line = trimLine(pos, pv, us), { change } = lineResult(pos, line, us);
  if (!looksRisky || change < 2 || gain < 1 || line.length > 5 || (pos.board[moveFrom(m)] & 7) === KING) return null;
  const others = ranked(engine, pos);
  if (others[0].m !== m || others[1] && others[0].score - others[1].score < CLEAR) return null;
  return { kind: 'bait', isTrap: false, line, better: m };
}

// How often the app's opponent solves it at skill 0.0, 0.1, ... 1.0. People are measured on the same scale.
const SAMPLES = 80, SKILLS = Array.from({ length: 11 }, (_, i) => i / 10);
const isCheckmate = (pos, m) => after(pos, m, () => pos.inCheck() && !pos.legalMoves().length);
export function measure(engine, start, { kind, line, answers, isTrap }, random) {
  const steps = [], pos = new Position(start.fen());
  if (kind === 'bait') steps.push([pos.fen(), (m) => (m === line[0]) !== isTrap]);
  else if (answers) steps.push([pos.fen(), (m) => answers.includes(m)]);
  else line.forEach((right, i) => { if (i % 2 === 0) steps.push([pos.fen(), (m, here) => m === right || isCheckmate(here, m)]); pos.make(right); });
  const odds = SKILLS.map(() => 1);
  for (const [fen, isRight] of steps) {
    // Each search depth is worked out once; the samples then only differ in what the opponent overlooks.
    const here = new Position(fen), cache = new Map(), cached = { scoreMoves: (p, d) => { if (!cache.has(d)) cache.set(d, engine.scoreMoves(p, d)); return cache.get(d); } };
    SKILLS.forEach((skill, i) => {
      let solved = 0;
      for (let n = 0; n < SAMPLES; n++) if (isRight(chooseMove(cached, here, skill, random, null), here)) solved++;
      odds[i] *= solved / SAMPLES;
    });
  }
  return odds;
}

// The level where the odds reach a half, read between two steps.
export function levelOf(odds) {
  const i = odds.findIndex((p) => p >= 0.5);
  if (i < 0) return YARDSTICK_RATINGS.at(-1);
  if (i === 0) return Math.round(-300 * (odds[0] - 0.5));
  const [low, high] = [YARDSTICK_RATINGS[i - 1], YARDSTICK_RATINGS[i]];
  return Math.round(low + (high - low) * (0.5 - odds[i - 1]) / (odds[i] - odds[i - 1]));
}
export const uciOf = (line) => line.map(moveToUci);
