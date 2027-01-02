// The player's level over their last games, with a dot for each game in the color of its result. Tap or drag to read one.
import { h, s } from './dom.js';
import { opponentRating, FEELS, MIN_RATING, MAX_RATING } from './player.js';

const SHOWN = 40; // more dots than this would be too close for a finger
const FINDING = 5; // the level still moves a lot in the first games, because the app is only getting to know the player
const STEPS = [10, 20, 50, 100, 200, 500], MOST_LINES = 5, EDGE = 2; // EDGE: room beside the first and the last dot, in percent
const DRAG = 5; // a finger that moved this far sideways is reading the graph, not scrolling the page
const RESULTS = { 1: ['won', 'Won'], 0.5: ['draw', 'Draw'], 0: ['lost', 'Lost'] };

export const resultTag = (result) => { const [name, word] = RESULTS[result]; return h('span', { class: `badge ${name}` }, word); };
export const shortDate = (date, now = Date.now()) => {
  const day = new Date(date), isThisYear = day.getFullYear() === new Date(now).getFullYear();
  return day.toLocaleDateString(undefined, { month: 'short', day: 'numeric', ...(isThisYear ? {} : { year: 'numeric' }) });
};

const isCounted = (g) => Boolean(g.kind === 'play' && g.counted && !g.isGuided && !g.takebacks && FEELS[g.feel] && g.feel !== 'gentle' && RESULTS[g.result]);

// Which game belongs to each level in `history` (oldest first), or null where that isn't known: the game is no longer kept,
// or the level came from a placement test. Games (newest first) say from which level to which they went. Older ones only
// know their opponent, who was picked by the level of the moment, so that has to fit exactly.
export function gamesBehind(history, games) {
  const counted = games.filter(isCounted).reverse();
  const fits = (i, { level, opponent, feel }) => {
    if (level) return history[i] === level[1] && (i === 0 || history[i - 1] === level[0]);
    return i > 0 && opponent > MIN_RATING && opponent < MAX_RATING && opponentRating({ rating: history[i - 1] }, feel) === opponent;
  };
  // The most pairs that keep both in order.
  const pairs = Array.from({ length: history.length + 1 }, () => new Array(counted.length + 1).fill(0));
  for (let i = 1; i <= history.length; i++) for (let j = 1; j <= counted.length; j++) {
    pairs[i][j] = Math.max(pairs[i - 1][j], pairs[i][j - 1], fits(i - 1, counted[j - 1]) ? pairs[i - 1][j - 1] + 1 : 0);
  }
  const found = new Array(history.length).fill(null);
  for (let i = history.length, j = counted.length; i > 0 && j > 0;) {
    if (fits(i - 1, counted[j - 1]) && pairs[i][j] === pairs[i - 1][j - 1] + 1) found[--i] = counted[--j];
    else if (pairs[i][j] === pairs[i][j - 1]) j--;
    else i--;
  }
  return found;
}

// The one thing someone may wonder about right now, or null. Games are newest first.
// The level means what the player can do alone, so a line that stays flat would puzzle someone who plays with help.
export function levelNote(history, games) {
  const last = games.find((g) => g.kind === 'play' && g.result !== null);
  if (last && !isCounted(last)) return 'Only games without help count.';
  return history.length > 1 && history.length < FINDING ? 'Still finding your level.' : null;
}

// Round levels for the lines behind the graph, from `low` to `high`.
export function roundLevels(low, high) {
  const levels = (step) => { const list = []; for (let x = Math.ceil(low / step) * step; x <= high; x += step) list.push(x); return list; };
  return levels(STEPS.find((step) => levels(step).length <= MOST_LINES) ?? STEPS.at(-1));
}

const changeWords = (change) => (change > 0 ? `, up ${change}` : change < 0 ? `, down ${-change}` : ', no change');

// `openGame` goes to the game that is being read. The graph and the line below it have one size, so nothing moves.
export function levelChart({ history, games, openGame }) {
  const start = Math.max(0, history.length - SHOWN), linked = gamesBehind(history, games).slice(start);
  const points = history.slice(start).map((level, i) => ({ level, game: linked[i], change: start + i ? level - history[start + i - 1] : null })), n = points.length;
  const levels = points.map((p) => p.level), room = Math.max(20, (Math.max(...levels) - Math.min(...levels)) * 0.08), low = Math.max(MIN_RATING, Math.min(...levels) - room), high = Math.max(...levels) + room;
  const x = (i) => EDGE + (i / (n - 1)) * (100 - 2 * EDGE), y = (level) => 100 - ((level - low) / (high - low)) * 100;
  const found = Math.max(0, Math.min(n - 1, FINDING - 1 - start)); // the last dot of the search
  const line = (from, to, name) => (to > from ? s('polyline', { class: name, points: points.slice(from, to + 1).map((p, i) => `${x(from + i).toFixed(2)},${y(p.level).toFixed(2)}`).join(' ') }) : null);
  const dots = points.map(({ level, game }, i) => h('i', { class: `spot ${game ? RESULTS[game.result][0] : ''}`, style: `left:${x(i)}%;top:${y(level)}%` }));
  const at = h('i', { class: 'at', hidden: true });
  const reading = h('div', { class: 'reading' }, h('p', { class: 'quiet' }, 'Tap the graph to see a game.'));
  const wordsFor = ({ level, change }) => `Level ${level}${change === null ? '' : changeWords(change)}`;

  let shown = n - 1;
  function read(i) {
    dots[shown].classList.remove('on'); dots[i].classList.add('on');
    shown = i; at.hidden = false; at.style.left = `${x(i)}%`; slider.value = i;
    const { game } = points[i], words = h('strong', {}, h('span', { class: 'unit' }, 'Level '), wordsFor(points[i]).slice('Level '.length));
    reading.replaceChildren(game ? h('button', { type: 'button', onclick: () => openGame(game) }, resultTag(game.result), words, h('span', {}, shortDate(game.date))) : h('p', {}, words));
    describe();
  }
  const describe = () => { const { game } = points[shown]; slider.setAttribute('aria-valuetext', [wordsFor(points[shown]), game && RESULTS[game.result][1], game && shortDate(game.date)].filter(Boolean).join('. ')); };
  // The keyboard and screen readers use the slider. A finger or mouse can start anywhere, and takes the nearest game.
  const slider = h('input', { type: 'range', min: 0, max: n - 1, value: n - 1, 'aria-label': 'Game', oninput: () => read(Number(slider.value)) });
  let finger = null, isDragging = false, startX = 0;
  const follow = (e) => {
    const { left, width } = plot.getBoundingClientRect(), share = ((e.clientX - left) / width) * 100;
    const i = Math.max(0, Math.min(n - 1, Math.round(((share - EDGE) / (100 - 2 * EDGE)) * (n - 1))));
    if (i !== shown || at.hidden) read(i);
  };
  const plot = h('div', { class: 'plot',
    onpointerdown: (e) => {
      if (e.button || finger !== null) return;
      finger = e.pointerId; startX = e.clientX; isDragging = false; plot.setPointerCapture(finger);
    },
    onpointermove: (e) => { if (e.pointerId === finger && (isDragging ||= Math.abs(e.clientX - startX) > DRAG)) follow(e); },
    onpointerup: (e) => { if (e.pointerId === finger) { finger = null; follow(e); } },
    onpointercancel: (e) => { if (e.pointerId === finger) finger = null; }, // the page scrolls instead
  }, h('div', { class: 'lines', 'aria-hidden': 'true' }, roundLevels(low, high).map((level) => h('span', { style: `top:${y(level)}%` }, String(level)))),
  s('svg', { viewBox: '0 0 100 100', preserveAspectRatio: 'none', 'aria-hidden': 'true' }, [line(0, found, 'finding'), line(found, n - 1, '')].filter(Boolean)), at, dots, slider);
  describe();
  return h('div', { class: 'chart level' }, h('span', { class: 'now' }, `Your level: ${history.at(-1)}`), plot, reading);
}
