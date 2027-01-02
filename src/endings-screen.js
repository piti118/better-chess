// The page where the player picks which pieces to win with, and the short demonstration of the known method.
// Playing it out is finishScreen in app.js.
import { h, button, tool } from './dom.js';
import { tile, tiles, drawingOf } from './tiles.js';
import { Position, moveFrom, moveTo } from './chess.js';
import { ENDINGS, demoOf, freshEnding, isWon, ownEnding } from './endings.js';
import { hasBox, roomOf } from './ending-method.js';
import { paced } from './pace.js';

const READ_MS = 1500, STEP_MS = 1100; // time to read before the first move of a step, and between two moves

// `app` lends what the screens share. `play(ending)` opens the board to play one out.
export function endingScreens({ store, open, draw, isOpen, say, actions, play, leave }) {
  const openList = () => open(listScreen());

  // Someone who hasn't won it yet sees how it works first.
  const start = (ending) => (isWon(store, ending) ? play(freshEnding(ending)) : openDemo(ending, () => play(freshEnding(ending))));
  const openDemo = (ending, onDone) => open(demoScreen(ending, onDone));

  function listScreen() {
    const own = ownEnding(store);
    const endingTile = (ending) => {
      const won = isWon(store, ending), isLast = ending === ENDINGS.at(-1);
      return tile({ picture: `ending ${ending.level.toLowerCase().replace(' ', '-')} ${won ? 'won' : ''}`, drawing: drawingOf(ending.pieces), name: ending.name, fact: won ? `${ending.level}, won` : ending.level, onOpen: () => start(ending), isSlim: isLast });
    };
    return {
      tab: 'fix', plain: true, idle: () => true, view: () => ({ pos: new Position() }),
      panel: () => [
        h('h2', {}, 'Endings'),
        own ? tiles(tile({ picture: 'endings', name: own.name, fact: 'Win it this time', onOpen: () => play(own), isSlim: true })) : null,
        h('div', { class: 'tiles three' }, ENDINGS.map(endingTile)),
        h('p', { class: 'quiet' }, 'Two knights? Not enough. Their king can always slip away.'),
        actions(button('Back to practice', leave, 'wide')),
      ],
    };
  }

  // One step is a sentence, and the moves that do what it says.
  function demoScreen(ending, onDone) {
    const { start: from, steps } = demoOf(ending);
    let at = 0, shown = 0, timer = 0;
    const isLast = () => at === steps.length - 1;
    const position = () => {
      const pos = from.clone();
      for (const m of [...steps.slice(0, at).flatMap(({ moves }) => moves), ...steps[at].moves.slice(0, shown)]) pos.make(m);
      return pos;
    };
    function goTo(step) {
      clearTimeout(timer);
      at = step; shown = 0;
      say(steps[at].say); draw(me);
      wait(READ_MS);
    }
    function wait(ms) {
      if (shown >= steps[at].moves.length) return;
      timer = setTimeout(() => { if (!isOpen(me)) return; shown++; draw(me); wait(STEP_MS); }, paced(ms));
    }
    const me = {
      tab: 'fix', leaveTo: 'Endings', leave: openList, side: 0, start: () => goTo(0), close: () => clearTimeout(timer),
      where: () => `${at + 1} of ${steps.length}`, mood: () => (isLast() ? 'win' : 'calm'),
      view: () => {
        const pos = position(), next = steps[at].moves[shown];
        return { pos, last: shown ? steps[at].moves[shown - 1] : 0, room: hasBox(pos, 0) && !pos.outcome() ? roomOf(pos, 0) : [],
          arrows: next && !pos.turn ? [{ from: moveFrom(next), to: moveTo(next), kind: 'best' }] : [] };
      },
      panel: () => [
        h('h2', {}, ending.name), h('p', {}, steps[at].say),
        actions(tool('back', 'Previous', () => goTo(at - 1), at === 0), isLast() ? tool('replay', 'Watch again', () => goTo(0)) : button('Skip', onDone),
          isLast() ? button('Let me try', onDone, 'main') : button('Next', () => goTo(at + 1), 'main')),
      ],
    };
    return me;
  }

  return { openList, openDemo };
}
