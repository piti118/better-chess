// Goes over a copied game log with today's coach, and plays every claim out with a longer look of the engine.
//   node tools/check-game.js tests/games/some-game.pgn
// A log can carry [Wrong "19b gives away your knight | 7w fork"]: words the coach must not say about that move again.
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { Engine, replay } from '../src/engine.js';
import { REVIEW_NODES, lookNodes } from '../src/brain.js';
import { parsePgn } from '../src/chess.js';
import { VERDICTS, describeMove, lineResult } from '../src/coach.js';
import { moveLoss } from '../src/player.js';
import { isBad, isDrop, isSpecial } from '../src/judge.js';
import { reviewMoves, chanceAfter, pickHighlights } from '../src/review.js';

const POINTS = { pawn: 1, knight: 3, bishop: 3, rook: 5, queen: 9 }, LOOK_ON = 8;
const LOSES = /(?:gives away your|^Your) (pawn|knight|bishop|rook|queen) (?:on|was|can)/;

// `nodes`: the coach's normal look. Its second look and the check are longer, like in the app.
// A few reported moves get the looks they had in the app. A whole game gets shorter ones, to stay quick.
export async function checkGame(text, options = {}) {
  const { startFen, moves, tags } = parsePgn(text), { nodes = moves.length < 10 ? REVIEW_NODES : 40000 } = options, side = tags.PlayerSide === 'Black' ? 1 : 0, engine = new Engine(), judgeEngine = new Engine();
  const look = (ply, isLong) => {
    const pos = replay(startFen, moves.slice(0, ply)), end = pos.outcome();
    if (end?.winner === null) return { score: 0, pv: [] };
    const { score, pv } = engine.search(pos, { nodes: lookNodes(pos, nodes, isLong) });
    return { score, pv: pv.slice(0, 12) };
  };
  const isWin = tags.Result === (side ? '0-1' : '1-0'), game = { startFen, moves, side, result: isWin ? 1 : 0, reason: tags.Ended };
  const { scores, reviews } = await reviewMoves(game, { look: async (ply, isLong) => look(ply, isLong) }), highlights = pickHighlights(Object.assign(game, { scores }), reviews), remarks = [], problems = [];
  const wrong = (tags.Wrong ?? '').split('|').map((x) => x.trim().match(/^(\d+)([wb]) (.+)$/)).filter(Boolean);
  // What really comes of `line` when both sides play on from its first move, with a longer look.
  const outcomeOf = (pos, m) => {
    const after = pos.clone(); after.make(m);
    if (after.outcome()) return { score: after.inCheck() ? 30000 : 0, change: lineResult(pos, [m], side).change };
    const { score, pv } = judgeEngine.search(after, { nodes: lookNodes(after, nodes, true) * 2 }), line = [m, ...pv];
    return { score: -score, changes: [LOOK_ON, LOOK_ON - 1, LOOK_ON - 2].map((n) => lineResult(pos, line.slice(0, n), side).change) };
  };
  moves.forEach((uci, ply) => {
    const pos = replay(startFen, moves.slice(0, ply)), m = pos.findUci(uci), name = `${pos.full}${pos.turn ? 'b' : 'w'}`, after = replay(startFen, moves.slice(0, ply + 1));
    const judgement = pos.turn === side ? reviews[ply] : after.outcome() ? null : chanceAfter(game, ply, after);
    if (!judgement) return;
    const { verdict, why, best, reply } = judgement, said = `${why.title}. ${why.text}`, complain = (text) => problems.push(`${name} ${describeMove(pos, m)}: ${text} ("${why.title}")`);
    if (pos.turn !== side || isDrop(judgement) || isSpecial(judgement)) remarks.push(`${name}${highlights.some((x) => x.ply === ply) ? ' *' : ''} ${describeMove(pos, m)} [${VERDICTS[verdict] ?? 'Chance'}] ${said}`);
    for (const [, number, color, words] of wrong) if (name === `${number}${color}` && said.toLowerCase().includes(words.toLowerCase())) complain(`says "${words}" again`);
    if (!isBad(judgement) || ['stalemate', 'quiet', 'missedmate'].includes(why.tag)) return; // a checkmate is proven already
    const played = outcomeOf(pos, m), better = outcomeOf(pos, best[0]);
    if (moveLoss(better.score, played.score) < 2 && better.score - played.score < 150) return complain('a longer look finds nothing wrong with this move');
    if (!played.changes || !better.changes || ['mated', 'backrank'].includes(why.tag)) return;
    if (why.side === 'best') {
      const claimed = lineResult(pos, best, side).change, real = Math.max(...better.changes);
      if (real < claimed / 2 && better.score < 20000) complain(`promises ${claimed} points, a longer look finds ${real}`);
    } else {
      const claimed = -lineResult(pos, [m, ...reply], side).change, real = -Math.min(...played.changes), piece = POINTS[why.title.match(LOSES)?.[1]] ?? 0;
      if (real < Math.max(claimed / 2, piece - 1)) complain(`warns of ${Math.max(claimed, piece)} points, a longer look finds ${real}`);
    }
  });
  return { remarks, problems };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const { remarks, problems } = await checkGame(readFileSync(process.argv[2], 'utf8'), { nodes: 150000 });
  console.log(`${remarks.join('\n')}\n\n${problems.length ? `To look at:\n${problems.join('\n')}` : 'Every claim holds.'}`);
}
