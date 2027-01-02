// Builds elements. Text always goes in as text, never as markup, so names from imported games are harmless.
export function h(tag, props = {}, ...children) {
  const el = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (value === undefined || value === null || value === false) continue;
    if (key.startsWith('on')) el.addEventListener(key.slice(2), value);
    else if (key === 'class') el.className = value;
    else el.setAttribute(key, value === true ? '' : value);
  }
  el.append(...children.flat(3).filter((c) => c !== null && c !== undefined && c !== false));
  return el;
}

const SVG = 'http://www.w3.org/2000/svg';
export function s(tag, props = {}, ...children) {
  const el = document.createElementNS(SVG, tag);
  for (const [key, value] of Object.entries(props)) el.setAttribute(key, value);
  el.append(...children.flat());
  return el;
}

export const button = (label, onclick, kind = '') => h('button', { type: 'button', class: `btn ${kind}`, onclick }, label);

const ICONS = {
  hint: 'M9 18h6M10 21h4M12 3a6 6 0 0 0-3.500 10.900c.6.5 1 1.200 1 2.100h5c0-.9.4-1.600 1-2.100A6 6 0 0 0 12 3z',
  danger: 'M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6zM12 8v4M12 15.500v.01',
  play: 'M8 5v14l11-7z',
  undo: 'M9 5L4 10l5 5M4 10h10a5 5 0 0 1 0 10h-3',
  more: 'M5 12h.01M12 12h.01M19 12h.01',
  explain: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM9.500 9.500a2.500 2.500 0 1 1 3.500 2.300c-.7.3-1 .8-1 1.700M12 16.700v.01',
  replay: 'M4 12a8 8 0 1 0 2.500-5.800L4 8M4 3v5h5',
  look: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7-10-7-10-7zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z',
  back: 'M15 5l-7 7 7 7', next: 'M9 5l7 7-7 7', down: 'M6 9l6 6 6-6', close: 'M6 6l12 12M18 6L6 18',
};
export const icon = (name) => s('svg', { class: `icon i-${name}`, viewBox: '0 0 24 24', 'aria-hidden': 'true' }, s('path', { d: ICONS[name] }));
// The speed of moves that play by themselves. Its words change, its size never does.
export function speedButton(onclick) {
  const name = h('span'), arrows = [5, 15, 25].map((x) => s('path', { d: `M${x} 2l6 5-6 5` }));
  const el = h('button', { type: 'button', class: 'speed', onclick }, s('svg', { viewBox: '0 0 36 14', 'aria-hidden': 'true' }, arrows), name);
  return { el, show(label, level) {
    name.textContent = label; el.setAttribute('aria-label', `Speed: ${label}`);
    arrows.forEach((arrow, i) => arrow.classList.toggle('on', i < level));
  } };
}
// A quiet button: a small picture with its name under it.
export const tool = (name, label, onclick, isOff = false) => h('button', { type: 'button', class: `tool ${isOff ? 'off' : ''}`, disabled: Boolean(isOff), onclick }, icon(name), h('span', {}, label));
