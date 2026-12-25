// Plays made-up beginners, who only just know the moves, against Easy at its weakest and against Gentle.
// Usage: node tools/gentle.js [games, 40 by default]. Takes about half a minute.
import { Position, moveTo } from '../src/chess.js';
import { Engine } from '../src/engine.js';
import { chooseMove, GENTLE } from '../src/opponent.js';

const MAX_PLIES = 300, GAMES = Number(process.argv[2]) || 40;
// `mate`: how often they see a checkmate in one. `take`: how often they take the biggest piece they can, guarded or not.
const BEGINNERS = { lost: { mate: 0.3, take: 0.3 }, usual: { mate: 0.6, take: 0.6 }, keen: { mate: 0.9, take: 0.85 } };
const engine = new Engine(), pick = (list) => list[Math.floor(Math.random() * list.length)];
const isMate = (pos, m) => { pos.make(m); const end = pos.outcome(); pos.undo(); return end?.reason === 'checkmate'; };

function beginnerMove(pos, { mate, take }) {
  const moves = pos.legalMoves(), worth = (m) => pos.board[moveTo(m)] & 7;
  const win = Math.random() < mate ? moves.find((m) => isMate(pos, m)) : undefined;
  const catches = Math.random() < take ? moves.filter(worth).sort((a, b) => worth(b) - worth(a)) : [];
  return win ?? catches[0] ?? pick(moves);
}
for (const [name, beginner] of Object.entries(BEGINNERS)) for (const [feel, skill] of [['easy', 0], ['gentle', GENTLE]]) {
  const count = { win: 0, draw: 0, loss: 0, 'too long': 0 };
  let plies = 0;
  for (let i = 0; i < GAMES; i++) {
    const pos = new Position();
    while (!pos.outcome() && pos.ply < MAX_PLIES) pos.make(pos.turn ? chooseMove(engine, pos, skill) : beginnerMove(pos, beginner));
    const end = pos.outcome();
    count[!end ? 'too long' : end.winner === null ? 'draw' : end.winner ? 'loss' : 'win']++; plies += pos.ply;
  }
  console.log(name.padEnd(6), feel.padEnd(7), JSON.stringify(count), `${Math.round(plies / 2 / GAMES)} moves`);
}
