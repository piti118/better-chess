// The comic look on the board: speed lines for a move, a burst for a big one, and a splash page for checkmate.
import { h, s } from './dom.js';
import { MateScene, bits, shake } from './drama.js';
import { moveFrom, moveTo } from './chess.js';

export const OPENING = 112; // the round window that keeps the real board around a square in view
const LINES = 84, SIZE = 800, CUT_IN_MS = 1500;
export const page = (...parts) => s('svg', { viewBox: `0 0 ${SIZE} ${SIZE}` }, ...parts);
const turnAround = (el, x, y) => { el.style.transformOrigin = `${x / 8}% ${y / 8}%`; return el; };
const point = (x, y, r, angle) => `${(x + Math.cos(angle) * r).toFixed(1)} ${(y + Math.sin(angle) * r).toFixed(1)}`;

// A star with uneven points, like a hand-drawn burst.
const star = (x, y, inner, outer, points) => `M${bits(points * 2, (i) => point(x, y, i % 2 ? inner : outer * (0.86 + ((i * 37) % 10) / 34), (i / points) * Math.PI)).join('L')}Z`;
// Lines from every side that point at one spot. `seed` makes them uneven in different ways.
export const focusLines = (x, y, seed) => bits(LINES, (i) => {
  const angle = (i / LINES) * Math.PI * 2 + ((i * 53 + seed) % 11) / 160, width = 0.008 + ((i * 31 + seed) % 7) / 260;
  return `M${point(x, y, OPENING + 38 + ((i * 71 + seed * 29) % 60), angle)}L${point(x, y, 1300, angle - width)}L${point(x, y, 1300, angle + width)}Z`;
}).join('');

export function popBurst(layer, [x, y], inner, outer, duration) {
  const el = turnAround(page(s('path', { class: 'burst', d: star(x, y, inner, outer, 15) })), x, y);
  layer.prepend(el);
  el.animate([{ transform: 'scale(.4)', opacity: 1 }, { transform: 'scale(1.05)', opacity: 1, offset: 0.4 }, { transform: 'scale(1.1)', opacity: 0 }], { duration, easing: 'steps(6)', fill: 'forwards' });
}

// An ordinary move: a few frames and short speed lines behind the piece.
export function comicSlide(board, svg, m) {
  const [x1, y1] = board.center(moveFrom(m)), [x2, y2] = board.center(moveTo(m)), dx = x1 - x2, dy = y1 - y2, length = Math.hypot(dx, dy), nx = -dy / length, ny = dx / length;
  svg.animate([{ transform: `translate(${dx}%, ${dy}%)` }, { transform: 'none' }], { duration: 240, easing: 'steps(4)' });
  const lines = page(...[-24, -6, 12, 28].map((off, i) => { const end = i % 2 ? 0.4 : 0.25; return s('path', { d: `M${x1 + nx * off} ${y1 + ny * off}L${x2 + nx * off + dx * end} ${y2 + ny * off + dy * end}`, 'stroke-width': i % 2 ? 8 : 4 }); }));
  lines.classList.add('streaks');
  board.el.append(lines);
  setTimeout(() => lines.remove(), 420);
  lines.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 420, easing: 'steps(3)', fill: 'forwards' });
}

export const comicAccent = (board, layer, q) => popBurst(layer, board.center(q), 62, 112, 560);

// A strip across the board with the rival's face, away from the square that matters. It never holds the player up.
export function comicCutIn(board, face, q) {
  const layer = h('div', { class: 'drama', 'aria-hidden': 'true' }), strip = h('div', { class: `cut-in ${board.center(q)[1] < SIZE / 2 ? 'low' : 'high'}` });
  strip.innerHTML = face;
  layer.append(strip); board.el.append(layer);
  const timing = { duration: CUT_IN_MS, easing: 'steps(30)', fill: 'both' };
  strip.animate([{ clipPath: 'polygon(0 50%,100% 50%,100% 50%,0 50%)' }, { clipPath: 'polygon(0 14%,100% 0,100% 86%,0 100%)', offset: 0.1 }, { clipPath: 'polygon(0 14%,100% 0,100% 86%,0 100%)', offset: 0.88 }, { clipPath: 'polygon(0 50%,100% 50%,100% 50%,0 50%)' }], timing);
  strip.firstChild.animate([{ transform: 'translateX(120%)' }, { transform: 'translateX(-6%)', offset: 0.14 }, { transform: 'none', offset: 0.2 }, { transform: 'translateX(4%)' }], timing);
  setTimeout(() => layer.remove(), CUT_IN_MS + 20);
}

// A page of rays around one spot, with a round hole to see the board through.
export function splashPage(layer, x, y) {
  const el = page(s('path', { class: 'ground', 'fill-rule': 'evenodd', d: `M-10 -10H810V810H-10ZM${x - OPENING} ${y}a${OPENING} ${OPENING} 0 1 0 ${OPENING * 2} 0a${OPENING} ${OPENING} 0 1 0 ${-OPENING * 2} 0Z` }), s('path', { class: 'focus-lines', d: focusLines(x, y, 1) }), s('path', { class: 'focus-lines', d: focusLines(x, y, 5) }));
  layer.append(el);
  el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 120, easing: 'steps(2)' });
}

export class ComicScene extends MateScene {
  add(...parts) { const el = page(...parts); this.layer.append(el); return el; }

  land(q) { this.keep(shake(this.board, 11)); popBurst(this.layer, this.board.center(q), 78, 185, 430); }

  // A jagged bolt from the attacker to the king.
  beams() {
    const { board, mate } = this, [x2, y2] = board.center(mate.king);
    for (const q of mate.checkers) {
      const [x1, y1] = board.center(q), length = Math.hypot(x2 - x1, y2 - y1), nx = -(y2 - y1) / length, ny = (x2 - x1) / length;
      const p = (along, off) => `${x1 + (x2 - x1) * along + nx * off} ${y1 + (y2 - y1) * along + ny * off}`;
      const bolt = turnAround(this.add(s('path', { class: 'bolt', d: `M${p(0.1, 26)}L${p(0.5, 8)}L${p(0.46, 26)}L${p(1.05, 0)}L${p(0.5, -26)}L${p(0.56, -8)}L${p(0.1, -26)}Z` })), x1, y1);
      bolt.animate([{ transform: 'scale(.1)' }, { transform: 'none' }], { duration: 180, easing: 'steps(4)', fill: 'both' });
    }
  }

  // Each way out is crossed off with two strokes.
  close(q) {
    const [x, y] = this.board.center(q);
    this.add(...[`M${x - 33} ${y - 30}L${x + 32} ${y + 34}`, `M${x + 34} ${y - 32}L${x - 31} ${y + 31}`].map((d, i) => {
      const stroke = s('path', { class: 'cross', d, 'stroke-dasharray': 95 });
      stroke.animate([{ strokeDashoffset: 95 }, { strokeDashoffset: 0 }], { duration: 70, delay: i * 60, easing: 'steps(3)', fill: 'both' });
      return stroke;
    }));
  }

  // The splash page: every line points at the king.
  word() {
    const { board, layer, mate, sound } = this, [x, y] = board.center(mate.king);
    splashPage(layer, x, y);
    const word = h('b', { class: `word ${y < SIZE / 2 ? 'low' : 'high'}` }, h('span', {}, 'CHECK'), h('span', {}, mate.won ? 'MATE!!' : 'MATE…'));
    layer.append(word);
    [...word.children].forEach((el, i) => el.animate([{ transform: 'scale(2.6)', opacity: 0 }, { transform: 'scale(.94)', opacity: 1, offset: 0.6 }, { transform: 'none', opacity: 1 }], { duration: 230, delay: 120 + i * 210, easing: 'steps(5)', fill: 'backwards' }));
    for (const ms of [260, 470]) this.at(ms, () => this.keep(shake(board, 9)));
    this.at(470, () => sound.play(mate.won ? 'triumph' : 'defeat'));
  }
}
