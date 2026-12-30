// A game as text to paste into a chat: the moves as PGN, with what the coach said about them as comments. "Bring in a
// game" reads it again, and tools/check-game.js checks what the coach said. It never holds a name.
import { Position, START_FEN } from './chess.js';
import { VERDICTS } from './coach.js';
import { isDrop, isSpecial } from './judge.js';
import { sansOf, chanceAfter } from './review.js';

const clean = (text) => String(text ?? '').replace(/["{}\\\n]/g, ' ').trim();

function lineWords(pos, moves) {
  const at = pos.clone();
  return moves.map((m) => { const san = at.san(m); at.make(m); return san; }).join(' ');
}

// What the coach said, with its lines, which start at `base`.
function remark(judgement, base, number) {
  const { verdict, why, proofs } = judgement;
  return `{${[`${number ? `#${number} ` : ''}${verdict ? VERDICTS[verdict] : 'Chance'}: ${why.title}`, why.text, ...proofs.map(({ title, moves }) => `${title}: ${lineWords(base, moves)}`)].map(clean).join(' | ')}}`;
}

// Which help was used, and before which move: "2 (hint 5w, takeback 9w)". Older games only know how often.
const HELP_KINDS = ['takeback', 'hint', 'check', 'plan'];
function helpWords({ takebacks, help = [] }, first, startNumber) {
  const used = help.filter(({ kind }) => HELP_KINDS.includes(kind)).map(({ kind, ply }) => `${kind} ${startNumber + ((first + ply) >> 1)}${(first + ply) % 2 ? 'b' : 'w'}`);
  return used.length ? `${takebacks} (${used.join(', ')})` : takebacks;
}

// `reviews` and `highlights` come from review.js. While a game is still going there are only the remarks in `reviews`.
// `viewing` is the ply that is on the screen, because a complaint is most likely about that one.
export function writeGameLog({ game, reviews, highlights = [], viewing = null, version = '', coach = '' }) {
  const sans = sansOf(game), pos = new Position(game.startFen), first = pos.turn, startNumber = pos.full, isDone = Boolean(game.scores);
  const number = () => `${pos.full}${pos.turn ? '...' : '.'}`, body = [];
  let seen = '', isBroken = true;
  game.moves.forEach((uci, ply) => {
    const base = pos.clone(), review = reviews[ply], at = highlights.findIndex((x) => x.ply === ply) + 1;
    body.push(`${pos.turn === 0 || isBroken ? `${number()} ` : ''}${sans[ply]}`);
    if (ply === viewing) seen = `${number()} ${sans[ply]}`;
    pos.make(pos.findUci(uci));
    const isTheirs = base.turn !== game.side, chance = isDone && isTheirs && !pos.outcome() ? chanceAfter(game, ply, pos) : null;
    const said = chance ? remark(chance, pos, at) : review && (at || isDrop(review) || isSpecial(review) || !isDone) ? remark(review, base, at) : null;
    if (said) body.push(said);
    isBroken = Boolean(said);
  });
  const result = game.result === null ? '*' : game.result === 0.5 ? '1/2-1/2' : (game.result === 1) === (game.side === 0) ? '1-0' : '0-1';
  const tags = { Event: 'Better Chess game log', Version: version || 'unknown', White: game.side ? 'Opponent' : 'Player', Black: game.side ? 'Player' : 'Opponent', Result: result,
    PlayerSide: game.side ? 'Black' : 'White', Ended: game.reason, Coach: coach, Feel: game.kind === 'import' ? 'brought in' : game.feel, Level: game.opponent, Help: helpWords(game, first, startNumber), Viewing: seen,
    FEN: game.startFen === START_FEN ? '' : game.startFen, Scores: isDone ? game.scores.map(({ score }, ply) => ((first + ply) % 2 === game.side ? score : -score)).join(' ') : '' };
  return `${Object.entries(tags).filter(([, value]) => clean(value)).map(([key, value]) => `[${key} "${clean(value)}"]`).join('\n')}\n\n${body.join(' ')} ${result}\n`;
}
