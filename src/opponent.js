// The computer opponent. One number, `skill` from 0 to 1, sets how well it plays. Its mistakes come from
// looking too little, as a person's do, not from perfect play with random blunders mixed in.
import { PAWN, KING, moveFrom, moveTo } from './chess.js';
import { evaluate } from './engine.js';
import { mateInOne } from './mate.js';

const mix = (from, to, t) => from + (to - from) * t;

// With fewer pieces there is less to look at, so people see further and choose with more care. Without this it
// wanders in endings: what counts there is a king one step closer, which is far smaller than a slip.
// `late` goes from 0 (most pieces still on) to 1 (an ending). More help than this would have to be paid for with a
// sloppier opening at the same level. Total beginners (skill 0) get no such help.
const EXTRA_DEPTH = 1, CARE = 0.7, CAUTION = 0.7, HELP_FROM = 0.2;
export function habits(skill, late = 0) {
  const t = Math.min(1, Math.max(0, skill)), focus = late * Math.min(1, t / HELP_FROM);
  return {
    depth: mix(1, 5, t ** 1.3) + EXTRA_DEPTH * focus, // how many half-moves it looks ahead
    tunnel: 0.75 * (1 - t) ** 2 * (1 - CAUTION * focus), // chance of a turn spent only on its own idea, blind to the reply
    overlook: 0.45 * (1 - t) ** 1.5 * (1 - CAUTION * focus), // chance of missing a long-range or backward move
    slip: mix(180, 6, Math.sqrt(t)) * (1 - CARE * focus), // how loosely it picks between similar moves, in centipawns
  };
}

const MANY_PIECES = 6, FEW_PIECES = 2;
export function lateness(pos) {
  const count = pos.board.reduce((n, p) => n + ((p & 7) > PAWN && (p & 7) < KING ? 1 : 0), 0);
  return Math.min(1, Math.max(0, (MANY_PIECES - count) / (MANY_PIECES - FEW_PIECES)));
}

// The other side is down to a king, or to a king and pawns, and there is enough left to checkmate it. Such a game is
// decided, and wandering about does not make it easier, only longer. So here the opponent looks properly, whatever its
// level: it closes in, and the engine counts a repeated position as a draw, so it never goes around in circles.
const VALUES = [0, 1, 3, 3, 5, 9, 0], ENOUGH = 5, FINISH_NODES = 40000;
export function isDecided(pos, canHavePawns = true) {
  const us = pos.turn;
  let lead = 0;
  for (const p of pos.board) {
    const type = p & 7, isOurs = p >> 3 === us;
    if (!type || type === KING) continue;
    if (!isOurs && (type > PAWN || !canHavePawns)) return false;
    lead += isOurs ? VALUES[type] : -VALUES[type];
  }
  return lead >= ENOUGH;
}
const finish = (engine, pos) => mateInOne(pos) ?? engine.search(pos, { nodes: FINISH_NODES, avoidsRepeats: true }).pv[0];

const isHardToSee = (pos, m) => {
  const rows = (moveTo(m) >> 4) - (moveFrom(m) >> 4), files = (moveTo(m) & 7) - (moveFrom(m) & 7);
  const backward = pos.turn ? rows > 1 : rows < -1;
  return backward || Math.max(Math.abs(rows), Math.abs(files)) >= 4;
};

// For someone who has just learned the moves, since even skill 0 beats them most of the time. It mostly wanders,
// now and then plays a real move, and does not give checkmate early on. tools/gentle.js measures it.
export const GENTLE = -1;
const GENTLE_LOOKS = 0.15, GENTLE_PLIES = 80;
function chooseGentle(engine, pos, random) {
  if (isDecided(pos, false)) return finish(engine, pos);
  const moves = pos.legalMoves(), givesMate = (m) => { pos.make(m); const isMate = pos.inCheck() && !pos.legalMoves().length; pos.undo(); return isMate; };
  const kind = pos.ply < GENTLE_PLIES ? moves.filter((m) => !givesMate(m)) : moves, options = kind.length ? kind : moves;
  const seen = random() < GENTLE_LOOKS ? chooseMove(engine, pos, 0, random) : 0;
  return options.includes(seen) ? seen : options[Math.floor(random() * options.length)];
}

// `late` is null for the first version of the opponent, which the levels are measured against.
export function chooseMove(engine, pos, skill, random = Math.random, late = lateness(pos)) {
  if (skill === GENTLE) return chooseGentle(engine, pos, random);
  if (late !== null && isDecided(pos, skill > 0)) return finish(engine, pos);
  // In an ending nobody but a total beginner walks past a checkmate.
  const mate = late > 0 && skill > 0 ? mateInOne(pos) : undefined;
  if (mate !== undefined) return mate;
  const { depth, tunnel, overlook, slip } = habits(skill, late);
  let scored;
  if (random() < tunnel) {
    scored = pos.legalMoves().map((move) => {
      pos.make(move);
      const score = -evaluate(pos);
      pos.undo();
      return { move, score };
    }).sort((a, b) => b.score - a.score);
  } else {
    scored = engine.scoreMoves(pos, Math.floor(depth) + (random() < depth % 1 ? 1 : 0));
  }
  const seen = scored.filter(({ move }) => !(isHardToSee(pos, move) && random() < overlook));
  const options = seen.length ? seen : scored;
  const weights = options.map(({ score }) => Math.exp((score - options[0].score) / slip));
  let ticket = random() * weights.reduce((a, b) => a + b, 0);
  return (options[weights.findIndex((w) => (ticket -= w) <= 0)] ?? options[0]).move;
}
