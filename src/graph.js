// The graph of the game, with one bar for each move: up when you were ahead, down when they were, whichever color you had.
// It is also the way through the game: tap or drag to go to a move.
import { h, s } from './dom.js';
import { winChance } from './player.js';

const AHEAD = 65, BEHIND = 35, LEAST = 3; // the smallest bar in percent
const ROOM_FOR_LETTERS = 50; // in a longer game a mark is too small for its ? or !
const LEADERS = ['They are ahead', 'About even', 'You are ahead'];
const SIGNS = { bad: '?', missed: '?!', great: '!' }; // the same marks as on the board
export const KINDS = { bad: 'Your mistake', missed: 'Missed chance', great: 'Well played' };
export const sign = (kind) => h('b', { class: `sign ${kind}`, 'aria-hidden': 'true' }, SIGNS[kind]);

// The player's winning chances after each move.
export function chancesOf(scores, firstTurn, side) {
  return scores.slice(1).map(({ score }, ply) => winChance((firstTurn + ply + 1) % 2 === side ? score : -score));
}

const leaderOf = (chance) => (chance >= AHEAD ? 1 : chance <= BEHIND ? -1 : 0);
// Small leads are drawn a little larger than they are, or most of a close game would look flat.
const heightOf = (chance) => Math.max(LEAST, 50 * (Math.abs(chance - 50) / 50) ** 0.75);

// `highlights` are [{ply, kind}]: a mistake or missed chance sits on the lower edge of the strip, a move played well on the upper one.
// `labels` maps a ply to the words for a big swing, `faces` are pictures of both players, `beside` stands at the right end. goTo(ply) runs while a finger is
// on the strip as well, between onHold(true) and onHold(false). The strip has one size, so a spot on it is always the same move.
export function gameGraph({ chances, highlights, labels, moveNumber, goTo, onHold, faces = {}, beside = null }) {
  const n = chances.length, now = h('i', { class: 'at' });
  const bars = chances.map((chance, ply) => {
    const height = heightOf(chance), leader = leaderOf(chance);
    return s('rect', { class: `${chance >= 50 ? 'up' : 'down'}${leader ? '' : ' even'}`, x: ply + 0.08, width: 0.84, y: chance >= 50 ? 50 - height : 50, height });
  });
  now.style.width = `max(${100 / n}%, 5px)`;
  // All highlights are the player's own moves, so two of them are at least two bars apart. That is the room a mark gets.
  const marks = highlights.map(({ ply, kind }) => { const el = sign(kind); el.classList.add('pin'); el.style.left = `${((ply + 0.5) / n) * 100}%`; el.style.setProperty('--room', `${200 / n}%`); if (n > ROOM_FOR_LETTERS) el.textContent = ''; return el; });
  const kindAt = new Map(highlights.map(({ ply, kind }) => [ply, KINDS[kind]]));
  // The few words for a move: what its mark means, or who leads.
  const brief = (ply) => kindAt.get(ply) ?? LEADERS[leaderOf(chances[ply]) + 1];
  // The keyboard and screen readers use the slider. A finger or mouse uses the strip itself: it can start anywhere, and
  // slide off above or below without losing its hold.
  const slider = h('input', { type: 'range', id: 'ply', min: 0, max: n - 1, 'aria-label': 'Move', oninput: () => goTo(Number(slider.value)) });
  let shown = 0, finger = null;
  const follow = (e) => {
    const { left, width } = strip.getBoundingClientRect(), ply = Math.max(0, Math.min(n - 1, Math.floor(((e.clientX - left) / width) * n)));
    if (ply !== shown) goTo(ply);
  };
  const release = (e) => {
    if (e.pointerId !== finger) return;
    finger = null; onHold(false);
  };
  const strip = h('div', { class: 'timeline',
    onpointerdown: (e) => {
      if (e.button || finger !== null) return;
      e.preventDefault(); // no text gets selected
      finger = e.pointerId; strip.setPointerCapture(finger); slider.focus({ preventScroll: true });
      onHold(true); follow(e);
    },
    onpointermove: (e) => { if (e.pointerId === finger) follow(e); },
    onpointerup: release, onpointercancel: release, onlostpointercapture: release,
  }, h('div', { class: 'marks', 'aria-hidden': 'true' }, now, s('svg', { viewBox: `0 0 ${n} 100`, preserveAspectRatio: 'none' }, bars), marks), slider);
  const player = (name, text) => { const el = h('div', {}, faces[name] ? null : text); if (faces[name]) el.innerHTML = `<i class="mini">${faces[name]}</i>`; return el; };
  const el = h('div', { class: 'graph' }, h('div', { class: 'sides', 'aria-hidden': 'true' }, player('you', 'You'), player('them', 'They')), strip, beside);
  return { brief, show(ply) {
    shown = ply; now.style.left = `${((ply + 0.5) / n) * 100}%`; slider.value = ply;
    slider.setAttribute('aria-valuetext', `Move ${moveNumber(ply)}. ${kindAt.has(ply) ? `${brief(ply)}. ` : ''}${labels.get(ply) ?? LEADERS[leaderOf(chances[ply]) + 1]}`);
    return el;
  } };
}
