// The computer opponent. One number, `skill` from 0 to 1, sets how well it plays. Its mistakes come from
// looking too little, as a person's do, not from perfect play with random blunders mixed in.
import { Position, moveFrom, moveTo } from './chess.js';
import { evaluate } from './engine.js';

const mix = (from, to, t) => from + (to - from) * t;

export function habits(skill) {
  const t = Math.min(1, Math.max(0, skill));
  return {
    depth: mix(1, 5, t ** 1.3), // how many half-moves it looks ahead
    tunnel: 0.75 * (1 - t) ** 2, // chance of a turn spent only on its own idea, blind to the reply
    overlook: 0.45 * (1 - t) ** 1.5, // chance of missing a long-range or backward move
    slip: mix(180, 6, Math.sqrt(t)), // how loosely it picks between similar moves, in centipawns
  };
}

const isHardToSee = (pos, m) => {
  const rows = (moveTo(m) >> 4) - (moveFrom(m) >> 4), files = (moveTo(m) & 7) - (moveFrom(m) & 7);
  const backward = pos.turn ? rows > 1 : rows < -1;
  return backward || Math.max(Math.abs(rows), Math.abs(files)) >= 4;
};

export function chooseMove(engine, pos, skill, random = Math.random) {
  const { depth, tunnel, overlook, slip } = habits(skill);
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
