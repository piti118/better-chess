// The screens of the first lesson. The steps and their rules are in lesson.js.
import { h, button, tool } from './dom.js';
import { lettered } from './coachbox.js';
import { shakeHead, twinkle, BACK_MS } from './touches.js';
import { pieceShape } from './pieces.js';
import { PAWN, KNIGHT, BISHOP, ROOK, QUEEN, KING, Position, moveFrom, moveTo, squareName } from './chess.js';
import { STEPS, PARTS, LessonTask } from './lesson.js';

const REPLY_MS = 650; // before Black answers, so the player's own move is seen first
const WITH_RIVAL = ['check', 'escape', 'mate', 'finish'];
// What each part is about, for the list: a piece, its color and how it stands.
const PART_PIECES = { Rook: [ROOK, 'w'], Bishop: [BISHOP, 'w'], Queen: [QUEEN, 'w'], Knight: [KNIGHT, 'w'], Pawn: [PAWN, 'w'], King: [KING, 'w'], 'Look first': [PAWN, 'b'], Check: [KING, 'b'], Checkmate: [KING, 'b', 'rotate(-90 50 54)'], 'Your win': [ROOK, 'b'] };
function partPicture(part) {
  const picture = h('span', { class: 'part-picture', 'aria-hidden': 'true' });
  picture.innerHTML = `<svg viewBox="0 0 100 100">${pieceShape(...PART_PIECES[part])}</svg>`;
  return picture;
}
const GO_ON = 'The king backs off. Now the other rook, one row further.';

// `app` lends what the screens share: { store, board, sound, open, draw, isOpen, say, actions, endMarks, playFirstGame }.
export function lessonScreens({ store, board, sound, open, draw, isOpen, say, actions, endMarks, playFirstGame }) {
  const stepAt = () => Math.max(0, STEPS.findIndex(({ id }) => id === store.data.lesson.at));
  const isStarted = () => STEPS.some(({ id }) => id === store.data.lesson.at);
  const start = (back, leaveTo) => open(lessonScreen(stepAt(), back, leaveTo));

  function lessonScreen(first, back, leaveTo) {
    // stage: 'try', 'wait' while Black answers, 'wrong' until the player tries again, 'right' when the step is done.
    let index, task, stage, text, shown = 0, arrows = [], marks = [], result = null, timer = 0;
    const step = () => STEPS[index], isMated = () => stage === 'right' && ['mate', 'finish'].includes(step().kind);
    function load(i) {
      index = i; task = new LessonTask(step()); stage = 'try'; text = step().text; clear();
      store.data.lesson.at = step().id; store.save();
    }
    const clear = () => { shown = 0; arrows = []; marks = []; };
    const next = () => { if (index + 1 < STEPS.length) { load(index + 1); draw(me); } else finish(); };
    function finish() {
      store.data.lesson = { at: '', isDone: true }; store.save();
      open(doneScreen(back));
    }
    const me = {
      tab: 'play', leave: () => back(), leaveTo, where: () => `${index + 1} of ${STEPS.length}`, close: () => clearTimeout(timer),
      get form() { return WITH_RIVAL.includes(step().kind) ? 'gentle' : null; },
      feelings: () => {
        const isAttacked = step().kind === 'escape';
        return { you: { mood: { wrong: 'wince', right: isMated() ? 'win' : 'proud' }[stage] ?? (isAttacked ? 'gulp' : 'calm') },
          rival: { mood: { wrong: 'smug', right: isMated() ? 'meltdown' : 'wince' }[stage] ?? (isAttacked ? 'smug' : step().kind === 'check' ? 'calm' : 'sweat') } };
      },
      view: () => {
        const isTrying = stage === 'try';
        if (isTrying && task.picked >= 0) board.selected = task.picked; // its dots are the lesson
        return { pos: task.pos, last: task.last, canMove: isTrying, onMove: play, stars: task.stars, covered: stage === 'right' ? [] : task.covered,
          marks: marks.map(squareName), arrows: [...(shown ? [{ from: moveFrom(shown), to: moveTo(shown), kind: 'best' }] : []), ...arrows.map(([from, to]) => ({ from, to, kind: 'check' }))],
          ...(isMated() ? endMarks(task.pos, 0) : {}) };
      },
      panel: () => {
        if (stage === 'right') return [h('h2', {}, isMated() ? lettered('Checkmate!') : 'Yes!'), h('p', {}, step().done), actions(button(index + 1 < STEPS.length ? 'Next' : 'Finish', next, 'main'))];
        if (stage === 'wrong') return [h('h2', {}, 'Not quite'), h('p', {}, text), actions(button('Try again', retry, 'main'))];
        return [h('h2', {}, lettered(step().title)), h('p', {}, text), actions(tool('look', 'Show me', show, stage === 'wait' || shown), tool('next', 'Skip', next, stage === 'wait'))];
      },
      // A move that isn't possible: say how the piece moves instead.
      onRefused: (from, to, isTap) => {
        const { pos } = task, isSwitch = !isTap && pos.board[to] > 0 && pos.board[to] >> 3 === 0;
        const why = stage === 'try' && !isSwitch ? task.refuse(from, to) : null;
        if (!why) return;
        clear(); ({ text, squares: marks, arrows } = why);
        board.selected = from; say(text); draw(me);
        if (from >= 0) shakeHead(board.squares.get(from).firstElementChild, isTap ? 0 : BACK_MS);
      },
    };
    function play(m) {
      clear(); text = step().text;
      result = task.play(m);
      if (result.reply) {
        stage = 'wait'; draw(me);
        timer = setTimeout(() => { if (!isOpen(me)) return; task.reply(result.reply); settle(); }, REPLY_MS);
      } else settle();
    }
    function settle() {
      const { state } = result;
      stage = { done: 'right', wrong: 'wrong' }[state] ?? 'try';
      if (state === 'reply') text = GO_ON;
      if (state === 'wrong') { ({ text } = result); sound.play('wrong'); }
      if (state === 'done' && !isMated()) { sound.play('right'); if (task.last) twinkle(board, moveTo(task.last)); } // a checkmate has its own scene
      if (state !== 'more') say(state === 'done' ? `Yes! ${step().done}` : text);
      draw(me);
    }
    function retry() { task.retry(result.isStuck); stage = 'try'; text = step().text; draw(me); }
    function show() { clear(); shown = task.hint() ?? 0; draw(me); }
    load(first);
    return me;
  }

  // The full board, so the start of a real game is no surprise.
  function doneScreen(back) {
    return { tab: 'play', leave: back, mood: () => 'win', view: () => ({ pos: new Position() }), panel: () => [
      h('h2', {}, 'You can play chess!'), h('p', {}, 'Every game starts like this. White moves first, then you take turns. Trap their king to win.'),
      store.data.current ? actions(button('Back to your game', back, 'main')) : actions(button('Play a gentle game', playFirstGame, 'main'), button('Later', back))] };
  }

  // Every part of the lesson, to look something up again.
  function listScreen(back) {
    const from = (part) => () => open(lessonScreen(STEPS.findIndex((x) => x.part === part), () => open(listScreen(back)), 'Lessons'));
    return { tab: 'fix', plain: true, idle: () => true, view: () => ({ pos: new Position() }), panel: () => [
      h('h2', {}, 'How the pieces move'),
      button(isStarted() ? 'Carry on' : 'Start from the beginning', () => start(() => open(listScreen(back)), 'Lessons'), 'main wide'),
      h('ul', { class: 'games parts' }, PARTS.map((part) => h('li', {}, h('button', { type: 'button', onclick: from(part) }, partPicture(part), h('strong', {}, part))))),
      button('Back to practice', back, 'wide')] };
  }
  return { start, isStarted, openList: (back) => open(listScreen(back)) };
}
