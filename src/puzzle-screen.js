// The screens of the daily puzzles. Which one comes next is decided in daily.js, and what is said about a move in judge.js.
// A puzzle opens like a game: the rival makes his move on the board, the player answers, and he answers back.
import { h, button, tool } from './dom.js';
import { coachBox, lettered, playProof } from './coachbox.js';
import { twinkle } from './touches.js';
import { Position, moveFrom, moveTo, moveToUci, parseSquare } from './chess.js';
import { replay } from './engine.js';
import { capturedType, describeMove, hintsFor, threatenedSquares, winnings, NAMES, nameAt } from './coach.js';
import { judgePuzzle } from './judge.js';
import { feelingsOf } from './feelings.js';
import { DAILY_SIZE, DailySet, puzzleLevel } from './daily.js';

const LEAD_MS = 800, REPLY_MS = 700; // the board is seen first, then the rival moves
const READ_MS = 1800; // how long the end of an answer stands before the words come back

// `app` lends what the screens share. `judge` and `analyze` ask the engine, and `settled()` waits for a scene on the board.
export function puzzleScreens({ store, board, sound, open, draw, isOpen, say, actions, endMarks, judge, analyze, settled, leave, playGame }) {
  const startDaily = () => open(puzzleScreen(new DailySet(store)));

  function puzzleScreen(set) {
    // stage: 'lead' while the rival moves, 'try', 'checking', 'wrong' until the player tries again, 'right' and 'shown' at the end.
    let puzzle, startFen, played, pos, side, last, stage, step, hint, result, said, line, timer = 0, gained = 0;
    const isBait = () => puzzle.kind === 'bait', isOver = () => stage === 'right' || stage === 'shown';
    const planned = () => puzzle.moves.slice(puzzle.before ? 1 : 0), leadLength = () => puzzle.moves.length - planned().length;
    const moveAt = (uci, at = pos) => at.findUci(uci), toLine = (ucis, at) => { const walk = at.clone(); return ucis.map((uci) => { const m = walk.findUci(uci); walk.make(m); return m; }); };
    const questionAt = () => replay(startFen, puzzle.moves.slice(0, leadLength())); // the position the puzzle is about
    // What judgePuzzle needs to know. Puzzles of the first version have no move of the rival in front.
    const asked = (at = step) => ({ ...puzzle, moves: puzzle.before ? puzzle.moves : ['', ...puzzle.moves], step: at });

    function load() {
      puzzle = set.next(); startFen = puzzle.before ?? puzzle.fen;
      pos = new Position(startFen); played = []; last = 0; step = 0; hint = -1; result = 'first'; said = null; line = null;
      side = puzzle.before ? pos.turn ^ 1 : pos.turn; me.side = side; stage = puzzle.before ? 'lead' : 'try';
      if (puzzle.before) timer = setTimeout(() => { make(puzzle.moves[0]); stage = 'try'; draw(me); }, LEAD_MS);
      // Worked out while the player is thinking, so the answer doesn't keep them waiting.
      const lead = puzzle.moves.slice(0, leadLength()), first = puzzle.answers?.[0] ?? planned()[0];
      analyze(startFen, lead); judge(startFen, [...lead, first]).catch(() => {});
    }
    function make(uci) { last = moveAt(uci); pos.make(last); played.push(uci); }

    const me = {
      tab: 'fix', leaveTo: 'Practice', form: 'challenging', side: 0, leave, where: () => `${Math.min(set.index + (isOver() ? 0 : 1), DAILY_SIZE)} of ${DAILY_SIZE}`,
      start: load, close: () => { clearTimeout(timer); line?.stop(); },
      feelings: () => {
        const both = feelingsOf({ pos, side, coach: 'full', verdict: stage === 'right' ? 'great' : stage === 'wrong' ? 'mistake' : undefined, isSettled: false });
        return { ...both, teacher: { mood: { right: 'spark', wrong: 'shock', shown: 'calm', lead: 'calm' }[stage] ?? 'think' } };
      },
      view: () => {
        const flip = side === 1;
        if (line) return { ...line.boardView(), flip };
        if (pos.outcome()) return { pos, last, flip, ...endMarks(pos, side) };
        const first = isBait() && stage === 'try' || !isBait() && stage === 'shown' ? moveAt(puzzle.answers?.[0] ?? planned()[0], questionAt()) : 0, clue = stage === 'try' && hint >= 0 ? hints()[hint] : null;
        return { pos, last, flip, isLive: true, canMove: stage === 'try' && !isBait(), onMove: tryMove, marks: clue?.squares ?? [],
          arrows: first ? [{ from: moveFrom(first), to: moveTo(first), kind: 'best' }] : clue?.arrow ? [{ from: parseSquare(clue.arrow[0]), to: parseSquare(clue.arrow[1]), kind: 'best' }] : [] };
      },
      panel: () => {
        if (stage === 'lead') return [h('h2', {}, 'They are about to move'), h('p', {}, youPlay()), actions(tool('hint', 'Hint', () => {}, true))];
        if (stage === 'try') return [h('h2', {}, lettered(step ? 'Good. What now?' : title())), h('p', hint >= 0 ? { class: 'hint' } : {}, hint >= 0 ? hints()[hint].text : intro()), isBait() ? baitButtons() : tryTools()];
        if (stage === 'reply' || stage === 'checking') return [h('h2', {}, stage === 'reply' ? 'Good. Watch their answer' : 'Let me look at that'), tryTools(true)];
        const box = said && coachBox(said.judged, { did: said.did, onShow: (proof) => show(proof, said.from), shown: line?.label });
        if (stage === 'wrong') return [box, line?.render(), actions(tool('look', 'Show me', giveUp), button('Try again', tryAgain, 'main'))];
        return [box, line?.render(), h('p', { class: 'quiet level' }, levelWords()), actions(button(set.isOver ? 'Finish' : 'Next', () => { line?.stop(); if (set.isOver) return open(doneScreen(set)); load(); draw(me); }, 'main'))];
      },
    };

    // ---------- words ----------
    const youPlay = () => `You play ${side ? 'Black' : 'White'}.`;
    const levelWords = () => `Puzzle level ${puzzleLevel(store)}${gained ? `, ${gained > 0 ? 'up' : 'down'} ${Math.abs(gained)}` : ''}.`;
    function title() {
      const { kind } = puzzle;
      if (kind === 'mate1') return 'Checkmate in one move';
      if (kind === 'mate2') return 'Checkmate in two moves';
      if (kind === 'nomate') return 'They are ready to checkmate you';
      if (kind === 'save') return `Your ${nameAt(pos, threatenedSquares(pos)[0].square)} is in danger`;
      if (isBait()) return `Take the ${NAMES[capturedType(pos, moveAt(planned()[0]))]}?`;
      const end = pos.clone();
      for (const m of toLine(planned(), pos)) end.make(m);
      return `You can win ${winnings(pos, end, side) ?? 'something'}`;
    }
    function intro() {
      if (step) return `They played ${lastWords()}.`;
      if (puzzle.card) return `${youPlay()} You missed this one before.`;
      return `${puzzle.before ? `They played ${lastWords()}. ` : ''}${youPlay()}`;
    }
    const lastWords = () => describeMove(replay(startFen, played.slice(0, -1)), last);
    // The danger is in the title already, so there the first hint is which piece to look at.
    const hints = () => { const all = hintsFor(pos, toLine(puzzle.answers ? [puzzle.answers[0]] : planned().slice(step * 2), pos)); return puzzle.answers ? all.slice(1) : all; };
    const tryTools = (isOff = false) => actions(tool('hint', hint < 0 ? 'Hint' : 'More help', () => { hint++; result = hint >= hints().length - 1 ? 'help' : 'second'; draw(me); }, isOff || hint >= 0 && hint >= hints().length - 1), tool('look', 'Show me', giveUp, isOff));
    const baitButtons = () => actions(button('Take it', () => answerBait(true), 'main'), button('Leave it', () => answerBait(false), 'main'));

    // ---------- answers ----------
    function settle(how) {
      const before = puzzleLevel(store);
      result = how; set.grade(how); gained = puzzleLevel(store) - before;
    }
    async function look(moves, at) {
      const here = puzzle, review = await judge(startFen, moves);
      return isOpen(me) && puzzle === here ? { judged: judgePuzzle(review, asked(at)), did: `You played ${describeMove(review.base, review.m)}.`, from: review.base } : null;
    }
    // Any other move that does the job counts too, and ends the puzzle there.
    async function tryMove(m) {
      const uci = moveToUci(m), isPlanned = uci === planned()[step * 2], isDone = !isPlanned || step * 2 + 1 >= planned().length;
      make(uci); hint = -1;
      if (!isDone) return goOn();
      stage = 'checking'; draw(me);
      // A win is explained by the move that set it up, a checkmate by the move that gives it.
      const [found] = await Promise.all([look([...played], step), settled()]);
      if (!found) return;
      if (!found.judged.isRight) return fail(found);
      const isAboutFirst = step > 0 && isPlanned && !puzzle.kind.startsWith('mate');
      said = isAboutFirst ? { ...await look(puzzle.moves.slice(0, leadLength() + 1), 0), did: 'You found every move.' } : found;
      if (!isOpen(me) || !said.judged) return;
      settle(result); stage = 'right';
      if (!pos.outcome()) { sound.play('right'); twinkle(board, moveTo(m)); }
      say(said.judged.why.title); draw(me);
    }
    async function goOn() {
      stage = 'reply'; draw(me); await settled();
      timer = setTimeout(() => { make(planned()[step * 2 + 1]); step++; stage = 'try'; draw(me); }, REPLY_MS);
    }
    function fail(found) {
      if (result === 'first') result = 'second';
      said = found; stage = 'wrong'; sound.play('wrong'); say(found.judged.why.title);
      const [proof] = found.judged.proofs;
      if (proof) show(proof, found.from); else draw(me);
    }
    function tryAgain() { line?.stop(); line = null; played.pop(); pos = replay(startFen, played); last = played.length ? pos.undoMove[pos.ply - 1] : 0; stage = 'try'; draw(me); }
    async function giveUp() {
      if (stage === 'wrong') tryAgain();
      const from = questionAt(), moves = toLine(puzzle.answers ? [puzzle.answers[0]] : planned(), from), at = puzzle.kind.startsWith('mate') ? moves.length - 1 : 0;
      stage = 'checking'; draw(me);
      const found = await look([...puzzle.moves.slice(0, leadLength()), ...(puzzle.answers ? [puzzle.answers[0]] : planned().slice(0, at + 1))], at / 2);
      if (!found) return;
      const answer = { label: 'Show the answer', title: 'The answer', kind: 'best', moves };
      said = { judged: { ...found.judged, proofs: [answer, ...found.judged.proofs.slice(1)] }, did: 'The answer:', from };
      settle('help'); stage = 'shown';
      show(answer, from);
    }
    // One question, one answer: a second try would only be the other button.
    async function answerBait(isTaking) {
      const capture = planned()[0], from = questionAt(), isRight = isTaking !== puzzle.isTrap;
      if (isTaking) make(capture);
      stage = 'checking'; draw(me);
      const [found] = await Promise.all([look([...puzzle.moves.slice(0, leadLength()), capture], 0), settled()]);
      if (!found) return;
      const { why, proofs } = found.judged, trap = { label: 'Show the trap', title: 'The trap', kind: 'bad', moves: toLine(planned(), from) };
      said = { did: isRight ? 'Yes!' : 'Not this time.', from, judged: { isRight, why: puzzle.isTrap ? { ...why, title: 'It was a trap' } : { ...why, title: isRight ? why.title : 'It was safe to take' }, proofs: puzzle.isTrap ? [trap] : proofs } };
      settle(isRight ? 'first' : 'help'); stage = isRight ? 'right' : 'shown';
      sound.play(isRight ? 'right' : 'wrong'); say(said.judged.why.title);
      if (isRight) { twinkle(board, moveTo(moveAt(capture, from))); draw(me); } else if (puzzle.isTrap) show(trap, from); else draw(me);
    }
    function show(proof, start) {
      const isShown = line?.label === proof.title;
      line?.stop(); line = isShown ? null : playProof(proof, { start, side, onChange: () => { draw(me); backToWords(); } });
      draw(me);
    }
    // A small phone has no room for the line and the words, so once an answer was watched the words return.
    function backToWords() {
      const shown = line, isAtEnd = () => stage === 'shown' && shown && line === shown && shown.index === shown.moves.length;
      clearTimeout(timer);
      if (isAtEnd()) timer = setTimeout(() => { if (isAtEnd()) { line = null; draw(me); } }, READ_MS);
    }
    return me;
  }

  function doneScreen(set) {
    const first = set.results.filter((result) => result === 'first').length, now = puzzleLevel(store), change = now - set.from;
    return { tab: 'fix', plain: true, view: () => ({ pos: new Position() }), panel: () => [
      h('h2', {}, 'Done for today'),
      h('p', {}, `You solved ${first} of ${DAILY_SIZE} on the first try.`),
      h('p', {}, `Your puzzle level is ${now}${change ? `, ${change > 0 ? 'up' : 'down'} ${Math.abs(change)}` : ''}.`),
      h('div', { class: 'row pair' }, button('Play a game', playGame, 'main'), button(`Do ${DAILY_SIZE} more`, startDaily))] };
  }
  return { startDaily };
}
