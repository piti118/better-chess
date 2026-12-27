// The opponent for the comic look: Baron Brick, a castle the size of a teacup who thinks he is the biggest thing on
// the board. His gate is his mouth, and his tongue is the carpet he rolls out for himself.
// `form` follows how hard the game is, `mood` follows what happened on the board.
import { h } from './dom.js';
import { at, both, pupil } from './draw.js';

const LEFT = 86, RIGHT = 154; // where the eyes are, 126 from the top
const eyes = (draw) => draw(LEFT) + draw(RIGHT);
const circle = (x, y, r, kind) => `<circle class="${kind}" cx="${x}" cy="${y}" r="${r}"/>`;
const drop = (x, y) => at(`M${x} ${y}q15 21 0 30-15-9 0-30z`, 'drop');
const LIDS = `<g class="lid">${eyes((x) => `<ellipse class="stone-flat" cx="${x}" cy="126" rx="21" ry="21"/>${at(`M${x - 13} 129q13 8 26 0`, 'thick')}`)}</g>`;
const dot = (x, y = 126) => `<ellipse class="fill" cx="${x}" cy="${y}" rx="10" ry="13"/>${circle(x - 3, y - 5, 4, 'shine')}`;
const halfShut = (shift = 0) => eyes((x) => `${pupil(dot(x + shift, 128))}${at(`M${x - 22} 104h44v18h-44z`, 'stone-flat')}${at(`M${x - 18} 122h36`, 'thick')}`);
const wide = (r, inner) => `${eyes((x) => `${circle(x, 122, r, 'paper')}${pupil(circle(x, 124, inner, 'fill'))}`)}`;
const EYES = {
  calm: `${halfShut()}${LIDS}`,
  think: `${eyes((x) => dot(x - 4, 120))}${at('M68 104l28 4M138 98q16-9 30 3', 'thick')}`,
  grin: `${halfShut()}${at('M60 104l34 6M144 98q18-16 36 2', 'brow')}`,
  smug: `${halfShut()}${both(at('M62 100l36 14', 'brow'))}`,
  sweat: `${wide(20, 5)}${LIDS}${both(at('M60 104q18-4 30-14', 'thick'))}`,
  side: halfShut(-9),
  wince: both(at('M72 112l28 14-28 13', 'thick')),
  teary: `${eyes((x) => `${circle(x, 122, 24, 'fill')}${circle(x - 8, 112, 9, 'shine')}${circle(x + 9, 127, 5.5, 'shine')}${at(`M${x - 26} 131q13 10 26 2t26-1q-4 23-26 23t-26-24z`, 'drop')}`)}${both(at('M58 100q18-2 28-12', 'thick'))}`,
  greedy: eyes((x) => `${circle(x, 122, 24, 'paper')}${at(`M${x} 104l6 11 12 2-9 9 2 12-11-6-11 6 2-12-9-9 12-2z`, 'gold')}`),
  stunned: wide(28, 4),
  meltdown: eyes((x) => `${circle(x, 122, 24, 'paper')}${at(`M${x} 122q6-7 10 1 1 11-11 11-14-1-13-14 4-17 18-16 18 4 17 21`, 'line')}`),
  gloat: `${eyes((x) => at(`M${x - 18} 130q18-28 36 0`, 'thick'))}${both(at('M62 98l34 12', 'brow'))}`,
};
// The gate: shut like clenched teeth, or open with its spikes showing.
const GATE = 'M96 214v-34q0-22 24-22t24 22v34z', SPIKES = at('M97 174h46v6l-6 10-6-10-5 10-6-10-6 10-5-10-6 10-6-10z', 'teeth');
const SHUT = `${at(GATE, 'mouth')}${at('M108 164v48M120 160v52M132 164v48M98 182h44M98 198h44', 'bars')}`;
const OPEN = `${at(GATE, 'mouth')}${SPIKES}`;
const CARPET = `${at('M104 200h32l14 38q-30 6-60 0z', 'carpet')}${at('M111 204l-9 32M129 204l9 32', 'trim')}`;
const MOUTHS = {
  grin: `${at('M80 172q40 14 80 0-2 38-40 38t-40-38z', 'teeth')}${at('M84 188q36 12 72 0M102 178v28M120 180v30M138 178v28', 'line')}`,
  sweat: `${at(GATE, 'mouth')}${at('M97 180l8 8 8-8 7 8 7-8 8 8 8-8v18l-8-8-8 8-7-8-7 8-8-8-8 8z', 'teeth')}`,
  greedy: `${OPEN}${CARPET}`, gloat: `${OPEN}${CARPET}`, meltdown: OPEN,
  stunned: `${at('M88 216v-34q0-26 32-26t32 26v34z', 'mouth')}${SPIKES}`,
};
const MUSTACHES = {
  usual: both(at('M120 144q-14-11-29 0-14 9-31-5 3 29 28 30 21 0 32-13z', 'fill')),
  proud: both(at('M120 145q-14-11-29 1-19 12-27-17-13 38 21 42 23 1 35-14z', 'fill')),
  sad: both(at('M120 144q-16-8-29 4-9 13-29 27 28 10 42-5 9-9 16-12z', 'fill')),
};
const MUSTACHE_OF = { grin: 'proud', smug: 'proud', gloat: 'proud', greedy: 'proud', sweat: 'sad', teary: 'sad', meltdown: 'sad', wince: 'sad' };
const WALLS = 'M54 84h132q18 46 16 96 0 34-34 37-48 6-96 0-34-3-34-37-2-50 16-96z';
const BODY = `${both(at('M66 206h38q12 22-6 29H70q-18-6-4-29z', 'top'))}${at(WALLS, 'stone')}${at('M170 86h15q18 46 16 94 0 34-34 37l-20 2q40-36 23-133z', 'stone-shade')}${at(WALLS, 'line')}${at('M52 190h18M62 190v11M184 186h-16M176 186v-11', 'brick')}${both('<ellipse class="cheek" cx="58" cy="150" rx="11" ry="7"/>')}`;
const ARMS = both(at('M46 152q-32 4-34 24 2 20 30 16 12-4 8-14-10-2-14-6 4-6 14-8z', 'stone')), ARMS_UP = both(at('M44 168Q8 154 4 118q8-14 20-2 6 20 26 26z', 'stone'));
const HAS_ARMS_UP = ['gloat', 'stunned', 'meltdown', 'greedy'];
// The crown is too big for him, so it sits crooked, and it jumps when he is startled.
const CROWN = `${at('M26 30q0-11 11-11h22q11 0 11 11v12h25V30q0-11 11-11h28q11 0 11 11v12h25V30q0-11 11-11h22q11 0 11 11l-8 57q-86 19-172 0z', 'top')}${at('M33 72q87 19 174 0', 'line')}${circle(120, 62, 8, 'gold')}`;
const CRACKED_CROWN = `${at('M26 46q2-10 12-9l14 1 18 24 25 2 8-16 34 4 8 16 26-16 24-1q12 0 10 11l-3 25q-86 19-172 0z', 'top')}${at('M122 54l-9 15 14 8-6 18M62 60l10 12-6 14', 'line')}`;
const TILT = { stunned: 'translate(0 -16) rotate(9 120 60)', wince: 'translate(0 8) rotate(-4 120 60)', teary: 'translate(0 6) rotate(6 120 60)', meltdown: 'rotate(5 120 60)' };
const MARKS = {
  think: `${circle(216, 100, 5, 'fill')}${circle(228, 84, 5, 'fill')}`,
  sweat: `${drop(210, 92)}${drop(26, 104)}`,
  stunned: both(at('M20 92L2 84M24 74L10 62', 'thick')),
  meltdown: `${both(at('M74 134h22v52q-11 10-22 0z', 'drop'))}${at('M14 34l20-8 8 18-20 8zM206 12l20 10-9 18-20-9zM110 6l19 4-4 17-19-4z', 'stone')}`,
  gloat: both(at('M18 92L4 84M26 74L16 62', 'thick')),
};
const CAPE = both(at('M62 88Q16 130 10 222q42 16 84-8z', 'cape'));
const FLAMES = at('M22 150L2 98l22 8L6 40l34 26L58-6l28 36L120-22l34 52L182-6l18 72 34-26-18 66 22-8-20 52z', 'aura');
const HORNS = both(at('M36 60Q2 52 0 10q20 24 46 20z', 'horn'));
const FORMS = {
  gentle: { back: '', crown: '', front: at('M196 74h20l-20 24h20M218 34h14l-14 17h14', 'thick') }, // half asleep
  easy: { back: '', crown: `${at('M120 20V-8', 'thick')}${at('M122-8l34 9-34 11z', 'cape')}`, front: at('M160 188l24-7 4 12-24 7z', 'paper') },
  challenging: { back: CAPE, crown: '', front: '' },
  hard: { back: `${FLAMES}${CAPE}`, crown: HORNS, front: at('M186 92l-5 26M175 100l14 4M174 109l14 4', 'line') },
};

export const RIVAL_MOODS = Object.keys(EYES), RIVAL_FORMS = Object.keys(FORMS);
export const drawRival = (form, mood) => {
  const { back, crown, front } = FORMS[form];
  return `<svg class="rival-face ${form}" viewBox="0 0 240 240" aria-hidden="true">${back}${BODY}${HAS_ARMS_UP.includes(mood) ? ARMS_UP : ARMS}${EYES[mood]}${MOUTHS[mood] ?? SHUT}${MUSTACHES[MUSTACHE_OF[mood] ?? 'usual']}${front}<g transform="${TILT[mood] ?? 'rotate(-6 120 60)'}">${crown}${mood === 'meltdown' ? CRACKED_CROWN : CROWN}</g>${MARKS[mood] ?? ''}</svg>`;
};

export class Rival {
  constructor() { this.el = h('div', { class: 'rival', 'aria-hidden': 'true', hidden: true }); }
  // `form` is empty on screens without an opponent.
  show(form, mood = 'calm', power = 1) {
    this.el.hidden = !form;
    const face = form ? `${form} ${mood}` : '';
    if (face === this.face) return;
    this.face = face; this.el.className = `rival power-${power}`;
    this.el.innerHTML = form ? drawRival(form, mood) : '';
  }
}
