// The graph of the game: the top half means you were ahead, the bottom half means they were, whichever color you had.
// It is also the way through the game: tap or drag to go to a move.
import { h, s } from './dom.js';
import { winChance } from './player.js';

const AHEAD = 65, BEHIND = 35, SNAP = 0.03; // a tap this close to a highlight lands on it

// The player's winning chances after each move.
export function chancesOf(scores, firstTurn, side) {
  return scores.slice(1).map(({ score }, ply) => winChance((firstTurn + ply + 1) % 2 === side ? score : -score));
}

// Adds the points where the line crosses the middle, so each half can be filled on its own.
function withCrossings(points) {
  return points.flatMap(([x, y], i) => {
    const [px, py] = points[i - 1] ?? [x, y];
    return (py - 50) * (y - 50) < 0 ? [[px + ((50 - py) / (y - py)) * (x - px), 50], [x, y]] : [[x, y]];
  });
}

// `highlights` are [{ply, kind}], `labels` maps a ply to the words for a big swing.
export function gameGraph({ chances, highlights, labels, dot, moveNumber, goTo }) {
  const n = chances.length, x = (ply) => (n > 1 ? (ply / (n - 1)) * 100 : 0), y = (ply) => 100 - chances[ply];
  const line = withCrossings(chances.map((_, ply) => [x(ply), y(ply)])), points = (list) => list.map(([a, b]) => `${a.toFixed(2)},${b.toFixed(2)}`).join(' ');
  const half = (name, clamp) => s('polygon', { class: name, points: points([[0, 50], ...line.map(([a, b]) => [a, clamp(b, 50)]), [100, 50]]) });
  const now = h('i', { class: 'at' });
  const marks = highlights.map(({ ply, kind }) => { const mark = dot(kind); mark.style.left = `${x(ply)}%`; mark.style.top = `${y(ply)}%`; return mark; });
  const describe = (ply) => labels.get(ply) ?? (chances[ply] >= AHEAD ? 'You are ahead' : chances[ply] <= BEHIND ? 'They are ahead' : 'About even');
  const land = () => {
    const value = Number(slider.value), near = [...highlights].sort((a, b) => Math.abs(a.ply - value) - Math.abs(b.ply - value))[0];
    if (near && near.ply !== value && Math.abs(near.ply - value) <= Math.max(1, Math.round(n * SNAP))) goTo(near.ply);
  };
  const slider = h('input', { type: 'range', id: 'ply', min: 0, max: n - 1, 'aria-label': 'Move', oninput: () => goTo(Number(slider.value)), onpointerup: land });
  const words = h('p', { class: 'swing' });
  const el = h('div', { class: 'graph' },
    h('div', { class: 'sides', 'aria-hidden': 'true' }, h('span', {}, 'You lead'), h('span', {}, 'They lead')),
    h('div', { class: 'timeline' }, h('div', { class: 'marks', 'aria-hidden': 'true' },
      s('svg', { viewBox: '0 0 100 100', preserveAspectRatio: 'none' }, half('up', Math.min), half('down', Math.max), s('line', { x1: 0, x2: 100, y1: 50, y2: 50 }), s('polyline', { points: points(line) })),
      now, marks), slider),
    words);
  return { show(ply) {
    now.style.left = `${x(ply)}%`;
    slider.value = ply;
    words.textContent = describe(ply);
    words.classList.toggle('named', labels.has(ply));
    slider.setAttribute('aria-valuetext', `Move ${moveNumber(ply)}. ${describe(ply)}`);
    marks.forEach((mark, i) => mark.classList.toggle('on', highlights[i].ply === ply));
    return el;
  } };
}
