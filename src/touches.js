// The small touches between the big moments: a piece lands, a taken one chips, a refused one shakes its head.
// Each is over within half a second, holds nobody up and lies on top of the true board. Only transforms and opacity
// move, so it stays smooth on a phone. With reduced motion there are none.
import { h } from './dom.js';
import { bits, reducedMotion } from './drama.js';

const STEPS = 'steps(6)', LAND_MS = 190, PUFF_MS = 340, CHIP_MS = 460, TWINKLE_MS = 480, ARRIVED_MS = 260, COUNT_MS = 800, COUNT_STEPS = 16, PARTY_BITS = 18;
const PUFFS = [[-30, -70, 1], [-20, -46, 0.65], [30, 70, 1], [20, 46, 0.65]]; // where each starts and ends, in % of a square, and its size
const CHIPS = [[-95, -60], [-55, -105], [5, -125], [62, -98], [100, -48], [-70, 35], [74, 40]]; // how far each flies, in % of a square
const TWINKLES = [[-46, -34, 1], [40, 36, 0.8], [-38, 44, 0.6], [2, -58, 0.7]]; // clear of the top right corner, where the coach's mark is

// Bits on the square `q`. `make` gives each one its class, its place in % of a square and its frames.
function scatter(board, q, delay, duration, list, make) {
  const [x, y] = board.center(q), layer = h('div', { class: 'touch', 'aria-hidden': 'true' });
  const all = list.map((item, i) => {
    const { name, at: [left, top], size, frames, wait = 0 } = make(item, i), el = h('i', { class: name, style: `left:${(x + left) / 8}%;top:${(y + top) / 8}%;--size:${size}` });
    layer.append(el);
    return el.animate(frames.map((x) => ({ opacity: 1, ...x })), { duration, delay: delay + wait, easing: STEPS }); // out of sight before and after
  });
  board.el.append(layer);
  Promise.allSettled(all.map((x) => x.finished)).then(() => layer.remove());
}
const moved = (dx, dy, rest = '') => `translate(-50%,-50%) translate(${dx}cqw,${dy}cqw) ${rest}`;
const SQUARE = 12.5 / 100; // one % of a square, in % of the board

// A piece sets down with a little weight. `delay`: it is still on its way. `taken`: what stood there, on which square.
export function landPiece(board, svg, q, delay, taken) {
  if (reducedMotion()) return;
  svg.animate([{ transform: 'translateY(7%) scale(1.13,.85)' }, { transform: 'translateY(-3%) scale(.95,1.06)', offset: 0.55 }, { transform: 'none' }], { duration: LAND_MS, delay, easing: 'steps(5)' });
  if (taken) return chip(board, taken.square, delay, taken.piece >> 3 ? 'black' : 'white');
  scatter(board, q, delay, PUFF_MS, PUFFS, ([from, to, size]) => ({ name: 'puff', at: [from, 38], size, frames: [
    { transform: moved(0, 0, 'scale(.4)') }, { transform: moved((to - from) * SQUARE * 0.8, -6 * SQUARE, 'scale(1)'), offset: 0.6 }, { transform: moved((to - from) * SQUARE, -10 * SQUARE, 'scale(.5)'), opacity: 0 }] }));
}

const chip = (board, q, delay, color) => scatter(board, q, delay, CHIP_MS, CHIPS, ([dx, dy], i) => ({ name: `chip ${color}`, at: [0, 0], size: 1 - (i % 3) * 0.2, frames: [
  { transform: moved(0, 0), opacity: 0 }, { transform: moved(dx * 0.3 * SQUARE, dy * 0.4 * SQUARE, `rotate(${i * 50}deg)`), offset: 0.1 },
  { transform: moved(dx * SQUARE * 0.8, dy * SQUARE, `rotate(${i * 50 + dx}deg)`), offset: 0.6 }, { transform: moved(dx * SQUARE, (dy + 70) * SQUARE, `rotate(${i * 50 + dx * 2}deg) scale(.6)`), opacity: 0 }] }));

// Stars that come and go around a great move, or an answer that was right, once the piece has arrived.
export function twinkle(board, q) {
  if (reducedMotion()) return;
  scatter(board, q, ARRIVED_MS, TWINKLE_MS, TWINKLES, ([x, y, size], i) => ({ name: 'twinkle', at: [x, y], size, wait: i * 90, frames: [
    { transform: moved(0, 0, 'scale(0) rotate(-40deg)') }, { transform: moved(0, 0, 'scale(1.15)'), offset: 0.4 }, { transform: moved(0, 0, 'scale(.9)'), offset: 0.65 }, { transform: moved(0, 0, 'scale(0) rotate(40deg)') }] }));
}

// "Not there": the piece shakes its head. `delay` lets one that was dragged get back first.
export function shakeHead(svg, delay = 0) {
  if (!svg || reducedMotion()) return;
  svg.animate([0, -9, 8, -6, 4, 0].map((x) => ({ transform: `translateX(${x}%)` })), { duration: 300, delay });
}
// A piece that was dropped where it can't go returns to its square instead of jumping there.
export const BACK_MS = 130;
export const glideBack = (svg, dx, dy) => { if (!reducedMotion()) svg.animate([{ transform: `translate(${dx}px, ${dy}px) scale(1.15)` }, { transform: 'none' }], { duration: BACK_MS, easing: 'ease-out' }); };
export const popIn = (el) => { if (!reducedMotion()) el.animate([{ transform: 'translate(-50%,-50%) scale(.2)' }, { transform: 'translate(-50%,-50%) scale(1.18)', offset: 0.6 }, { transform: 'translate(-50%,-50%)' }], { duration: 230, easing: 'steps(5)' }); };

// A number that has already changed counts from what it was. `isBest` adds a handful of confetti.
export function countUp(el, from, to, isBest) {
  if (reducedMotion()) return;
  let step = 0;
  const timer = setInterval(() => { step++; el.textContent = Math.round(from + (to - from) * (step / COUNT_STEPS)); if (step === COUNT_STEPS) { clearInterval(timer); if (isBest) party(el); } }, COUNT_MS / COUNT_STEPS);
  el.textContent = from;
}
function party(el) {
  const { left, top, width } = el.getBoundingClientRect();
  if (!width) return;
  bits(PARTY_BITS, (i) => {
    const angle = Math.PI * (1.1 + (0.8 * i) / PARTY_BITS), far = 60 + ((i * 37) % 60), dx = Math.cos(angle) * far, dy = Math.sin(angle) * far;
    const bit = h('i', { class: `party c${i % 4}`, 'aria-hidden': 'true', style: `left:${left + width / 2}px;top:${top}px` });
    document.body.append(bit);
    bit.animate([{ transform: 'none', easing: 'ease-out' }, { transform: `translate(${dx}px,${dy}px) rotate(${i * 70}deg)`, opacity: 1, offset: 0.4, easing: 'ease-in' }, { transform: `translate(${dx * 1.3}px,${dy + 130}px) rotate(${i * 160}deg)`, opacity: 0 }], { duration: 1100, fill: 'both' }).finished.finally(() => bit.remove());
  });
}
