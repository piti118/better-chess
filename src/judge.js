// The only way for the coach to have an opinion about a move. The screens never see a raw review.
// Every judgement comes with `proofs`: moves that can be played out on the board and that end the way the words
// say. A criticism without such a proof is dropped here, so no screen can show one.
import { NAMES, comesSoon, countMaterial, capturedType, capital, isGoodTrade, isAvoidable, whyNotTake, forcingNote, hardToSee, isCostly, costOf, EXPLAINS, FAR_AHEAD, POINTS, lineResult, reviewMove, winnings, describeMove, trimLine, findIdea, tellLine, explainStanding, answerTempting, explainRescue, notMateYet, threatenedSquares } from './coach.js';
import { MATE, mateIn } from './engine.js';
import { moveFrom, moveTo, moveToUci, squareName } from './chess.js';
import { winChance } from './player.js';
import { standing } from './standing.js';
import { isStalemating } from './mate.js';

export const isBad = (judgement) => ['slip', 'missed', 'mistake', 'blunder'].includes(judgement?.verdict);
// Anything that lost ground, also when the coach can't show why.
export const isDrop = (judgement) => isBad(judgement) || judgement?.verdict === 'hard';
// A quick look is not enough to criticise a move, nor to wave away one that seems to cost a lot.
export const needsCare = (judgement) => isDrop(judgement) || judgement.loss >= 10;
export const isSpecial = (judgement) => ['brilliant', 'great'].includes(judgement?.verdict);

// What someone sees at the end of a line on the board: who is checkmated, or what `side` has won or lost by then.
function endOf(pos, line, side) {
  const end = pos.clone();
  for (const m of line) {
    if (!end.legalMoves().includes(m)) return { isLegal: false };
    end.make(m);
  }
  const isMate = end.inCheck() && !end.legalMoves().length;
  return { isLegal: true, wins: isMate && end.turn !== side, loses: isMate && end.turn === side, won: winnings(pos, end, side), lost: winnings(pos, end, side ^ 1) };
}

// Does playing the lines out show what the reason claims?
function isProven(pos, m, { why, best, reply }) {
  const side = pos.turn, good = endOf(pos, best, side), bad = endOf(pos, [m, ...reply], side);
  if (!best.length || best[0] === m || !good.isLegal || !bad.isLegal) return false;
  // "But they can just take it!" A suggestion that leaves this open is not explained.
  if (why.side === 'best' && why.taking?.kind === 'unclear') return false;
  if (why.tag === 'stalemate') return isStalemating(pos, m);
  if (why.tag === 'missedmate') return good.wins;
  if (why.tag === 'mated' || why.tag === 'backrank') return bad.loses;
  if (why.tag === 'quiet') return true; // compares two moves on the board now, and promises nothing
  if (why.side === 'best') return Boolean(good.won || good.wins);
  return Boolean(bad.lost || bad.loses);
}

// Do the lines on the board account for a good part of what the engine saw?
function isFullStory(pos, m, { best, reply, ...scores }) {
  const good = lineResult(pos, best, pos.turn), bad = lineResult(pos, [m, ...reply], pos.turn);
  return good.outcome === 'checkmate' || bad.outcome === 'checkmate' || good.change - bad.change >= costOf(scores) * EXPLAINS;
}

// Does what goes after the move itself make up most of the drop?
const isMostlyLoss = (pos, m, { reply, ...scores }) => -lineResult(pos, [m, ...reply], pos.turn).change >= costOf(scores) * EXPLAINS;

const STILL_AHEAD = 150, PIECE = 3;
const unclear = (pos, best) => ({ tag: 'unclear', title: 'Nothing clear to learn here', squares: [], side: 'best',
  text: `${capital(describeMove(pos, best[0]))} is a little better, but there is no simple reason I can show you. Don't worry about this move.` });

// For someone who was told that a checkmate is coming. "I can't see one" is all that is certain.
const lostMate = { tag: 'lostmate', squares: [], side: 'best', title: 'The checkmate got away',
  text: "Before this move, you had a checkmate they couldn't stop. Now I can't see one. Take the move back if you want another try." };

// What there is to say about the better move when its button is used: that it is a check or a threat, and why it is safe.
function noteOn(pos, m) {
  const taking = whyNotTake(pos, m)?.text;
  return [forcingNote(pos, m), taking].filter(Boolean).join(' ') || null;
}

// `before` and `after` are engine results for the positions around the move. `isChasing`: the player knows of a checkmate.
export function judgeMove(pos, m, before, after, options) {
  const review = reviewMove(pos, m, before, after, options), { best, reply, why } = review;
  const better = best.length && best[0] !== m ? [{ label: 'Show better move', title: 'The better move', kind: 'best', moves: best, note: noteOn(pos, best[0]) }] : [];
  const shown = why.shows ? reply.slice(0, why.shows - 1) : reply;
  const played = (label, title, kind) => ({ label, title, kind, moves: [m, ...shown] });
  // Without a proof there is no criticism. But a big drop is on the graph for everyone to see, so then the coach says
  // that something went wrong and that it can't show why. Only a small one is waved away.
  if (isBad(review) && !isProven(pos, m, review)) {
    if (isCostly(review) && review.scoreAfter < FAR_AHEAD) Object.assign(review, { verdict: 'hard', why: hardToSee(pos, best[0]) });
    else Object.assign(review, { verdict: 'okay', why: better.length ? unclear(pos, best) : { ...why, tag: 'unclear' } });
  }
  // True, but too small to be the whole story: say that too.
  if (isBad(review) && isCostly(review) && why.tag !== 'stalemate' && !isFullStory(pos, m, review)) why.text = `${why.text} ${why.side === 'best' ? 'It was worth more' : 'It hurts more'} than the pieces alone show.`;
  // Most of the drop is what the better move would have won, so that is said as well.
  const missed = isBad(review) && isCostly(review) && why.side === 'reply' && !isMostlyLoss(pos, m, review) && !why.text.includes(`${capital(describeMove(pos, best[0]))} is better`) ? forcingNote(pos, best[0]) : null;
  if (missed) why.text = `${why.text} You also missed something bigger. ${missed}`;
  // General advice is for small things. explainLoss never gives it for a big drop.
  if (isBad(review) && why.tag === 'quiet') review.verdict = 'slip';
  // A whole piece for nothing is a mistake, also when the game stays won.
  if (review.verdict === 'slip' && review.scoreAfter >= 0 && why.side === 'reply' && lineResult(pos, [m, ...review.reply], pos.turn).change <= -PIECE) review.verdict = 'mistake';
  // Nothing was thrown away, there was just more to get. That is a missed chance, and not a mistake.
  if (['mistake', 'blunder'].includes(review.verdict) && why.side === 'best' && review.scoreAfter >= 0) {
    review.verdict = 'missed';
    if (review.scoreAfter >= STILL_AHEAD && isGoodTrade(pos, m, reply)) {
      Object.assign(why, { title: 'A fair trade, but you could win more', text: `Trading pieces while you are ahead is a good idea, but there was something even better. ${why.text}` });
    } else if (review.scoreAfter >= STILL_AHEAD) why.text = `${why.text} You are still ahead, but there was more to win.`;
  }
  if (review.verdict === 'slip' && why.tag === 'missedmate' && review.scoreAfter >= STILL_AHEAD) {
    review.verdict = 'missed';
    why.text = `${why.text} You are still ahead, so nothing is lost.`;
  }
  // A better move that is a check or a threat is introduced as one, unless the reason says so already.
  if (isBad(review) && why.side === 'best' && better.length) {
    const forcing = forcingNote(pos, best[0]);
    if (forcing && (/ is check/.test(forcing) || !why.text.includes('In all,')) && !(/ is check/.test(forcing) ? /\bcheck/i : /\battack|chase|threat/i).test(why.text)) why.text = `${why.text} ${forcing}`;
  }
  // After a loss, the better move has to show that it stops the loss, and nothing after that. Moves that force nothing prove nothing.
  if (isBad(review) && why.side === 'reply' && better.length) {
    const tempting = answerTempting(pos, best[0], reply[0]);
    if (tempting?.line) Object.assign(better[0], { moves: [best[0], ...tempting.line], note: [better[0].note, tempting.text].filter(Boolean).join(' ') });
    else if (!endOf(pos, best, pos.turn).won) better[0].moves = best.slice(0, 1);
  }
  if (isBad(review)) review.proofs = why.side === 'reply' ? [played('Show mistake', `After ${describeMove(pos, m)}`, 'bad'), ...better] : better;
  else if (review.verdict === 'hard') review.proofs = [...(reply.length > 1 ? [played('Show what happens next', 'What happens next', 'bad')] : []), ...better];
  else if (review.verdict === 'okay') review.proofs = better;
  else review.proofs = why.strong && shown.length ? [why.mate ? played('Show me the moves', 'The way to checkmate', 'best') : played('Show how it works', 'How it works', 'best')] : [];
  // Praise for a plan needs the plan, and an answer to "but they can just take it".
  if (isSpecial(review) && (!review.proofs.length || review.why.taking?.kind === 'unclear')) review.verdict = 'best';
  // When taking loses to something else, that can be played out too: from the move itself, or from the better one.
  const { taking, text } = review.why;
  if (taking?.kind === 'tactic' && !taking.isReply) review.proofs.push({ label: 'If they take it', title: 'If they take it', kind: 'best', moves: [taking.move, ...taking.line] });
  // The question of whoever had a guard there: why not just take back?
  if (isBad(review) && review.why.takeBack) review.proofs.splice(1, 0, { label: 'If you take back', title: 'If you take back', kind: 'bad', moves: review.why.takeBack });
  if (options?.isChasing && better.length && !why.mate && ['good', 'okay'].includes(review.verdict) && mateIn(before.score) > 0 && !(mateIn(after.score) < 0)) {
    Object.assign(review, { verdict: 'okay', why: lostMate, proofs: better });
  }
  for (const proof of review.proofs) if (proof.note && text.includes(proof.note)) proof.note = null; // said already
  return Object.assign(review, { m, base: pos.clone(), before });
}

// Judges a move with the engine. Anything the coach would criticise gets a second, longer look first, because a
// quick look can miss something. `look(moves, isLong)` returns the engine's view of the position after those moves.
export async function judgeWithCare(pos, moves, look, options) {
  const m = pos.findUci(moves.at(-1)), views = (isLong) => Promise.all([look(moves.slice(0, -1), isLong), look(moves, isLong)]);
  const first = judgeMove(pos, m, ...await views(false), options);
  return needsCare(first) || first.why.tag === 'lostmate' ? judgeMove(pos, m, ...await views(true), options) : first;
}

// The one whole piece that is lost after a bad move, by the square it stood on, or null when it isn't about just one.
export function lostPiece(judgement) {
  if (!isBad(judgement) || judgement.why.side !== 'reply') return null;
  const pos = judgement.base.clone(), side = pos.turn, home = new Map(), lost = [];
  for (const move of [judgement.m, ...judgement.reply]) {
    const from = moveFrom(move), to = moveTo(move);
    if (pos.turn !== side && POINTS[capturedType(pos, move)] >= PIECE) lost.push(home.get(to) ?? to);
    if (pos.turn === side) { home.set(to, home.get(from) ?? from); home.delete(from); }
    pos.make(move);
  }
  return lost.length === 1 ? lost[0] : null;
}

// The same piece on the same `square` was lost already after the move of `earlier`, and nobody noticed. That is a
// reminder and no new mistake.
export function judgeAgain(judgement, earlier, square) {
  const { base, verdict, why } = judgement, piece = NAMES[base.board[square] & 7];
  return { ...judgement, verdict: verdict === 'blunder' ? verdict : 'slip', why: { ...why, isRepeat: true, title: `Your ${piece} on ${squareName(square)} is in danger again`, text: `It was the same after ${describeMove(earlier.base, earlier.m)} on move ${earlier.base.full}. ${why.text}` } };
}

// Practice: did `attempt` solve what went wrong with the move of `mistake`? Returns what to say about it, or null.
// The task was not to lose that piece, so every move that saves it and stays ahead counts, also when another is stronger.
export function judgePractice(attempt, mistake) {
  const { base, m, why } = attempt, isLoss = isBad(mistake) && mistake.why.side === 'reply', isBest = attempt.best[0] === m || mistake.best[0] === m;
  if (m === mistake.m || isDrop(attempt) && !(isLoss && why.side === 'best' && attempt.scoreAfter >= STILL_AHEAD && !['stalemate', 'missedmate', 'hard'].includes(why.tag))) return null;
  if (!isLoss || isSpecial(attempt)) return attempt;
  const square = lostPiece(mistake), rescue = square === null ? null : explainRescue(base, m, square), tempting = answerTempting(base, m, mistake.reply[0]);
  if (!rescue && !tempting) return attempt;
  const stronger = isBest ? null : mistake.proofs.find(({ title }) => title === 'The better move');
  return { ...attempt, verdict: isBest ? 'best' : 'good', badge: isBest ? null : 'That works',
    why: { squares: why.squares, tag: 'solved', title: rescue?.title ?? 'That solves it', text: [rescue?.text, tempting?.text, stronger && `Even stronger: ${describeMove(base, stronger.moves[0])}.`].filter(Boolean).join(' ') },
    proofs: [...(tempting?.line ? [{ label: `If they take the ${tempting.prey}`, title: `If they take the ${tempting.prey}`, kind: 'best', moves: [m, ...tempting.line] }] : []), ...(stronger ? [stronger] : [])] };
}

// A puzzle: does `attempt` answer it, and what is there to say? `puzzle` has `kind`, `moves` with the rival's move first,
// `step` (which of the player's moves this is), `answers` where several moves are right, and `isTrap` where the move to judge is bait.
// A wrong move gets its punishment shown, and never the answer, because the player gets another try.
const SAME_WORTH = 70;
export function judgePuzzle(attempt, { kind, moves, answers, step = 0, isTrap = false }) {
  const { base, m, why, verdict } = attempt, uci = moveToUci(m), left = (moves.length >> 1) - step, mate = mateIn(attempt.scoreAfter);
  const isMate = attempt.scoreAfter === MATE, isMating = kind.startsWith('mate');
  const isPlanned = uci === moves[step * 2 + 1], isRight = !isTrap && (isPlanned || isMate || (answers ? answers.includes(uci) : isMating ? mate > 0 && mate < left : !isDrop(attempt) && attempt.scoreAfter >= attempt.scoreBefore - SAME_WORTH));
  if (isRight) {
    const danger = kind === 'save' ? threatenedSquares(base)[0] : undefined, rescue = danger ? explainRescue(base, m, danger.square) : null;
    const said = rescue ?? (kind === 'nomate' ? { title: 'No checkmate today', text: why.strong ? why.text : 'After that, they have no checkmate on the next move.' } : why.strong ? why : { title: 'That works', text: '' });
    return { isRight, isPlanned, isExplained: Boolean(rescue) || kind === 'nomate' || Boolean(why.strong), why: { squares: [], ...said }, proofs: kind === 'save' || kind === 'nomate' ? [] : attempt.proofs.filter(({ kind: way }) => way === 'best') };
  }
  const shown = isBad(attempt) && why.side === 'reply' ? attempt.proofs.filter(({ kind: way }) => way === 'bad').slice(0, 1) : [];
  if (shown.length) return { isRight, verdict, why, proofs: shown };
  if (isMating) return { isRight, why: { title: 'Not checkmate yet', text: notMateYet(base, m), squares: [] }, proofs: [] };
  return { isRight, why: { title: answers ? 'Not quite' : 'There is more to win', text: answers ? 'There is a better way out of this.' : 'That loses nothing, but you can win something here.', squares: [] }, proofs: [] };
}

// One missed checkmate is a lesson, a row of them on the way to the win is not. The quicker way can still be looked at.
export const isSpareMate = (judgement) => judgement.verdict === 'missed' && judgement.why.tag === 'missedmate';
export const judgeStillWon = (judgement) => ({ ...judgement, verdict: 'good', why: { title: 'Still winning', text: 'There was a quicker checkmate again, but you are still winning.', squares: [] } });

// The opponent gave something away: what could be done about it? null if there is no gain to show.
export function judgeChance(pos, { pv }) {
  const side = pos.turn, whole = trimLine(pos, pv, side), prize = capturedType(pos, whole[0] ?? 0);
  // One piece that can simply be taken is the chance, also when a little more could follow.
  const isPlain = whole.length > 1 && prize && findIdea(pos, whole, "your opponent's")?.tag === 'free' && lineResult(pos, whole, side).change <= POINTS[prize] * 2 && endOf(pos, whole.slice(0, 1), side).won && !isAvoidable(pos, whole.slice(0, 1), side);
  const moves = isPlain ? whole.slice(0, 1) : whole, end = endOf(pos, moves, side);
  if (!moves.length || !end.isLegal || !(end.won || end.wins)) return null;
  // They can sidestep it, so it is not a chance to point at.
  if (!end.wins && isAvoidable(pos, moves, side)) return null;
  // The words about the first piece only fit when that piece is what the line wins.
  const first = findIdea(pos, moves, "your opponent's");
  if (!first && !end.wins && !comesSoon(pos, moves, side)) return null;
  const idea = first?.tag === 'free' && !end.wins && !end.won.startsWith(`a ${NAMES[capturedType(pos, moves[0])]}`) ? null : first, taking = idea?.isCovered ? null : whyNotTake(pos, moves[0]);
  if (taking?.kind === 'unclear') return null;
  return {
    why: { title: end.wins ? 'You can checkmate them from here' : `You can win ${end.won} here`, text: `${idea ? `You can answer with ${describeMove(pos, moves[0])}. ${idea.text}` : tellLine(pos, moves, side)}${taking ? ` ${taking.text}` : ''}`, line: idea?.line },
    proofs: [{ label: 'Show your chance', title: 'Your chance', kind: 'best', moves }],
  };
}

// Who stands better and why. `view` is the engine's look at `pos`. A forced checkmate can be played out.
export function judgeStanding(pos, side, { score, pv }) {
  const standing = explainStanding(pos, side, pos.turn === side ? score : -score), isMate = mateIn(score) !== 0 && pv.length > 0;
  return { ...standing, proofs: isMate ? [{ label: 'The checkmate', title: 'The way to checkmate', kind: standing.state === 'winning' ? 'best' : 'bad', moves: pv }] : [] };
}

// What counting the pieces leaves out, or null when the count tells enough. `view` is the engine's look at `pos`.
// It says that something is there and never what, because finding it is the player's part.
const REAL_LEAD = 3;
export function judgeCount(pos, side, { score }) {
  const mine = pos.turn === side ? score : -score, mate = mateIn(mine), chance = winChance(mine), total = countMaterial(pos), lead = total[side] - total[side ^ 1];
  if (mate) return mate > 0 ? { title: 'You can checkmate them', text: "They can't stop it." } : { title: 'They can checkmate you' };
  if (lead >= 0 && chance <= 35) return { text: "But right now, they are better." };
  if (lead <= 0 && chance >= 65) return { text: "But right now, you are better." };
  if (Math.abs(lead) >= REAL_LEAD && chance > 35 && chance < 65 && !standing(pos, side).isHard) return { text: "But it's closer than it looks." };
  return null;
}

// A few words for a move that swung the game, or null when nothing on the board shows what it was about.
// `judgement` is what this file said about the move: a criticism of yours, or your chance after one of theirs.
// `moves` are the moves that were really played from `pos` on. It only says "lost" when that really happened.
export function judgeSwing(pos, moves, side, judgement) {
  const isMine = pos.turn === side, after = pos.clone();
  after.make(moves[0]);
  if (after.inCheck() && !after.legalMoves().length) return isMine ? 'You checkmated them here' : 'They checkmated you here';
  if (!judgement?.proofs.length || isMine && !isBad(judgement)) return null;
  const loser = pos.turn, winner = loser ^ 1, moments = [moves.slice(0, 3), moves.slice(0, 5)].map((played) => endOf(pos, played, winner));
  const lost = moments.every(({ won }) => won) ? moments[0].won : null;
  if (!isMine) {
    const end = endOf(after, judgement.proofs[0].moves, side);
    return end.wins ? 'Here you could checkmate them' : lost ? `They lost ${lost} here` : `Here you could win ${end.won}`;
  }
  const { why: { tag, side: from }, best, reply } = judgement;
  if (tag === 'stalemate') return 'Stalemate threw the win away here';
  if (tag === 'missedmate') return 'You missed a checkmate here';
  if (tag === 'quiet' || tag === 'unclear') return null;
  if (from === 'best') { const end = endOf(pos, best, side); return end.wins ? 'You missed a checkmate here' : `Here you could win ${end.won}`; }
  const bad = endOf(pos, [moves[0], ...reply], side);
  return bad.loses ? 'Here they could checkmate you' : lost ? `You lost ${lost} here` : `This could cost you ${bad.lost}`;
}

// The one step that turns a won pawn ending into a draw. That is known exactly (src/pawn-table.js), so no second look is
// needed. `line` is how the pawn becomes a queen.
export const judgePawnSlip = (base, m, line) => ({ base, m, isExact: true, verdict: 'blunder', badge: null,
  why: { squares: [], side: 'best', tag: 'line', title: 'Now the pawn can\'t get through', text: 'Their king can stop it from here, and that makes it a draw.' },
  proofs: [{ label: 'Show better move', title: 'The better move', kind: 'best', moves: line }] });
