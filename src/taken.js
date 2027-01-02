// A taken piece never just disappears: it is knocked up, shows itself for a moment, and flies to the pile at the top.
// The board already shows the true position, so this is only a picture on top of it.
import { h } from './dom.js';
import { pieceSvg } from './pieces.js';
import { reducedMotion } from './drama.js';

const HIT_MS = 230; // the taking piece is on its way for about this long
const YOURS_MS = 1000, THEIRS_MS = 650; // the player's own losses are slower, because those are the ones to notice

export class Taken {
  // `pile` has slot(), where the newest piece goes, and wait(isWaiting), which leaves that place empty until it lands.
  constructor(board, pile) { Object.assign(this, { board, pile, flight: null, landed: Promise.resolve() }); }

  // `landed` resolves once the piece is in the pile, or its flight was stopped.
  // `isLoss`: it was the player's own piece. `wasDropped`: the player put the taking piece there by hand.
  // `room`: the time until the next move. The piece is in the pile by then.
  fly({ piece, square }, { isLoss, wasDropped, room = Infinity }) {
    this.stop();
    if (reducedMotion()) return;
    const from = this.board.squares.get(square).getBoundingClientRect(), delay = wasDropped ? 0 : Math.min(HIT_MS, room * 0.3), flight = Math.min(isLoss ? YOURS_MS : THEIRS_MS, room * 0.6);
    const el = h('div', { class: 'taken', 'aria-hidden': 'true', style: `left:${from.left}px;top:${from.top}px;width:${from.width}px;height:${from.height}px` });
    el.innerHTML = pieceSvg(piece);
    document.body.append(el);
    this.flight = el; this.pile.wait(true);
    this.landed = new Promise((resolve) => { this.finish = resolve; });
    // The pile is drawn right after the board, so its place is known only once the piece takes off.
    this.timer = setTimeout(() => {
      const slot = this.pile.slot()?.getBoundingClientRect(), up = 'translate(0, -34%) scale(1.45)';
      const end = slot?.width ? `translate(${slot.left + slot.width / 2 - from.left - from.width / 2}px, ${slot.top + slot.height / 2 - from.top - from.height / 2}px) scale(${slot.height / from.height})` : 'translate(0, -80%) scale(1)';
      el.animate([{ transform: 'none', easing: 'ease-out' }, { transform: `${up} rotate(-9deg)`, offset: 0.22 }, { transform: `${up} rotate(5deg)`, offset: isLoss ? 0.55 : 0.35, easing: 'ease-in' }, { transform: end, opacity: slot?.width ? 1 : 0 }], { duration: flight, fill: 'forwards' })
        .onfinish = () => { this.stop(); this.pile.land(); };
    }, delay);
  }

  stop() {
    clearTimeout(this.timer); this.flight?.remove(); this.flight = null;
    this.pile.wait(false); this.finish?.();
  }
}
