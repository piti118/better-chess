// Plays a line of moves out on the board, step by step, with each step in words.
import { h, button, icon } from './dom.js';
import { moveFrom, moveTo } from './chess.js';
import { describeMove, winnings } from './coach.js';
import { isStalemate } from './mate.js';
import { paced } from './pace.js';

const STEP_MS = 1100;
export const PASS = 0;

export function playOn(pos, m) { if (m === PASS) pos.makeNull(); else pos.make(m); }

// The arrows only step through this line, so they don't share a word with the buttons that walk through the game.
const step = (name, label, onclick) => button([icon(name), h('span', { class: 'sr' }, label)], onclick, 'small step');

export class LinePlayer {
  // `start` is a position that this object may keep. `side` is the player's color.
  // `note` is a sentence to show with the line, and `history` a position that remembers the game up to `start`.
  constructor({ start, moves, side, label, kind, note, history, onChange }) {
    Object.assign(this, { start, moves, side, label, kind, note, history, onChange, index: 0 });
    this.words = [];
    const pos = start;
    for (const m of moves) {
      const who = pos.turn === side ? 'You' : 'They';
      const words = m === PASS ? `${who} do something else` : `${who}: ${describeMove(pos, m)}`;
      playOn(pos, m);
      this.words.push(m !== PASS && pos.inCheck() ? `${words}, ${pos.legalMoves().length ? 'check' : 'checkmate'}` : words);
    }
    const end = pos.clone(), mate = pos.inCheck() && !pos.legalMoves().length;
    this.matedSide = mate ? pos.turn : null; this.isDraw = isStalemate(pos);
    for (let i = 0; i < moves.length; i++) pos.undo();
    this.won = winnings(pos, end, side); this.lost = winnings(pos, end, side ^ 1);
  }

  position() {
    const pos = this.start.clone();
    for (const m of this.moves.slice(0, this.index)) playOn(pos, m);
    return pos;
  }

  boardView() {
    const next = this.moves[this.index], pos = this.position(), last = this.index ? this.moves[this.index - 1] : 0, king = pos.kings[pos.turn];
    // A check that comes from another piece than the one that moved is easy to miss, so draw it.
    const opened = last ? pos.attackersOf(king, pos.turn ^ 1).filter((s) => s !== moveTo(last)) : [];
    return {
      pos, last, history: this.history,
      arrows: [...opened.map((from) => ({ from, to: king, kind: 'check' })), ...(next ? [{ from: moveFrom(next), to: moveTo(next), kind: this.kind }] : [])],
    };
  }

  go(index) { this.stop(); this.index = Math.max(0, Math.min(this.moves.length, index)); this.onChange(); }
  play() {
    this.stop();
    if (this.index >= this.moves.length) this.index = 0;
    this.wait();
    this.onChange();
  }
  wait() {
    this.timer = setTimeout(() => {
      this.index++;
      if (this.index < this.moves.length) this.wait(); else this.stop();
      this.onChange();
    }, paced(STEP_MS));
  }
  stop() { clearTimeout(this.timer); this.timer = null; }
  // The player picked another speed: the step that is waiting starts over with it.
  repace() { if (this.timer) { this.stop(); this.wait(); } }
  // A tap on the board holds the line, and another one goes on.
  pause() { if (this.timer) { this.stop(); this.onChange(); } else if (this.index < this.moves.length) this.play(); }

  result() {
    if (this.matedSide !== null) return this.matedSide === this.side ? 'You are checkmated.' : 'You checkmate them.';
    if (this.isDraw) return 'Stalemate. The game is a draw.';
    return this.won ? `You win ${this.won}.` : this.lost ? `You lose ${this.lost}.` : 'The pieces stay level.';
  }

  render() {
    const done = this.index >= this.moves.length;
    return h('section', { class: `line ${this.kind}` },
      h('h3', {}, this.label), this.note ? h('p', {}, this.note) : null,
      h('ol', {}, this.words.map((text, i) => h('li', {}, h('button', { type: 'button', class: i < this.index ? 'done' : '', 'aria-current': i === this.index - 1 ? 'step' : null, onclick: () => this.go(i + 1) }, text)))),
      h('p', { class: `result ${done ? 'shown' : ''}` }, done ? this.result() : !this.index ? 'It starts here.' : `Step ${this.index} of ${this.moves.length}`),
      h('div', { class: 'row' },
        step('back', 'One step back', () => this.go(this.index - 1)),
        this.timer ? button('Pause', () => { this.stop(); this.onChange(); }, 'small') : button(done ? 'Watch again' : 'Continue', () => this.play(), 'small'),
        step('next', 'One step on', () => this.go(this.index + 1))));
  }
}
