// The graph of the game, with one bar for each move: up when you were ahead, down when they were, whichever color you had.
// It is also the way through the game: tap or drag to go to a move.
import { h, s } from './dom.js';
import { winChance } from './player.js';

const AHEAD = 65, BEHIND = 35, SNAP = 0.03; // a tap this close to a highlight lands on it
const LEAST = 3, MOST_TICKS = 8, SHORT_GAME = 8; // the smallest bar in percent; the most move numbers; too short to have turned
const FEW_LEFT = 65; // from here on, in percent, the turning point's tag goes before it
const SIGNS = { bad: '?', great: '!' }; // the same marks as on the board
export const KINDS = { bad: 'Your mistake', great: 'Well played' };
export const sign = (kind) => h('b', { class: `sign ${kind}`, 'aria-hidden': 'true' }, SIGNS[kind]);


// The player's winning chances after each move.
export function chancesOf(scores, firstTurn, side) {
  return scores.slice(1).map(({ score }, ply) => winChance((firstTurn + ply + 1) % 2 === side ? score : -score));
}

const leaderOf = (chance) => (chance >= AHEAD ? 1 : chance <= BEHIND ? -1 : 0);
// Where the game turned: the move from which the side that was ahead at the end stayed ahead. -1 if it never did.
export function turningPoint(chances) {
  const leader = leaderOf(chances.at(-1) ?? 50), before = chances.findLastIndex((chance) => leaderOf(chance) !== leader);
  return leader && before >= 0 && chances.length >= SHORT_GAME ? before + 1 : -1;
}
// Small leads are drawn a little larger than they are, or most of a close game would look flat.
const heightOf = (chance) => Math.max(LEAST, 50 * (Math.abs(chance - 50) / 50) ** 0.75);

// `highlights` are [{ply, kind}], `labels` maps a ply to the words for a big swing, `faces` are pictures of both players.
export function gameGraph({ chances, highlights, labels, moveNumber, goTo, faces = {} }) {
  const n = chances.length, x = (ply) => ((ply + 0.5) / n) * 100, turn = turningPoint(chances);
  const bars = chances.map((chance, ply) => {
    const height = heightOf(chance), leader = leaderOf(chance);
    return s('rect', { class: `${chance >= 50 ? 'up' : 'down'}${leader ? '' : ' even'}`, x: ply + 0.08, width: 0.84, y: chance >= 50 ? 50 - height : 50, height });
  });
  const now = h('i', { class: 'at' }), at = (el, ply) => { el.style.left = `${x(ply)}%`; return el; };
  now.style.width = `max(${100 / n}%, 5px)`;
  const marks = highlights.map(({ ply, kind }) => at(sign(kind), ply));
  // The tag goes where there are no big bars: after the turn in the other player's half, or before it in the new leader's.
  const turned = turn < 0 ? null : at(h('span', { class: `turned ${(chances[turn] >= 50) === (x(turn) > FEW_LEFT) ? 'above' : 'below'} ${x(turn) > FEW_LEFT ? 'before' : ''}` }, 'Turned here'), turn);
  const lastMove = moveNumber(n - 1), step = [1, 2, 5, 10, 20, 50].find((size) => lastMove / size <= MOST_TICKS) ?? 100, numbered = new Set();
  const ticks = chances.flatMap((_, ply) => {
    const move = moveNumber(ply);
    if (numbered.has(move) || move !== 1 && move % step) return [];
    numbered.add(move);
    return [at(h('span', {}, String(move)), ply)];
  });
  const describe = (ply) => labels.get(ply) ?? ['They are ahead', 'About even', 'You are ahead'][leaderOf(chances[ply]) + 1];
  const land = () => {
    const value = Number(slider.value), near = [...highlights].sort((a, b) => Math.abs(a.ply - value) - Math.abs(b.ply - value))[0];
    if (near && near.ply !== value && Math.abs(near.ply - value) <= Math.max(1, Math.round(n * SNAP))) goTo(near.ply);
  };
  const slider = h('input', { type: 'range', id: 'ply', min: 0, max: n - 1, 'aria-label': 'Move', oninput: () => goTo(Number(slider.value)), onpointerup: land });
  slider.style.setProperty('--half-bar', `${50 / n}%`);
  const which = h('b', {}), words = h('span', { class: 'swing' }), caption = h('p', { class: 'caption' }, which, ' ', words);
  const player = (name, text) => { const el = h('div', {}, h('span', {}, text)); if (faces[name]) el.insertAdjacentHTML('afterbegin', `<i class="mini">${faces[name]}</i>`); return el; };
  const el = h('div', { class: 'graph' }, caption,
    h('div', { class: 'sides', 'aria-hidden': 'true' }, player('you', 'You lead'), player('them', 'They lead')),
    h('div', { class: 'timeline' }, h('div', { 'aria-hidden': 'true' },
      h('div', { class: 'marks' }, now, s('svg', { viewBox: `0 0 ${n} 100`, preserveAspectRatio: 'none' }, bars), turned),
      h('div', { class: 'signs' }, marks), h('div', { class: 'ticks' }, ticks)), slider),
    h('span', { class: 'axis', 'aria-hidden': 'true' }, 'Move'),
    h('p', { class: 'legend', 'aria-hidden': 'true' }, [...new Set(highlights.map(({ kind }) => kind))].map((kind) => h('span', {}, sign(kind), KINDS[kind]))));
  return { show(ply) {
    at(now, ply);
    // The caption slides along with the move and never leaves the graph.
    caption.style.left = `${x(ply)}%`; caption.style.transform = `translateX(-${x(ply)}%)`;
    slider.value = ply;
    which.textContent = `Move ${moveNumber(ply)}`; words.textContent = describe(ply);
    caption.classList.toggle('named', labels.has(ply));
    slider.setAttribute('aria-valuetext', `Move ${moveNumber(ply)}. ${describe(ply)}`);
    marks.forEach((mark, i) => mark.classList.toggle('on', highlights[i].ply === ply));
    return el;
  } };
}
