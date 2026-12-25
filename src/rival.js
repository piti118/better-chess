// The opponent's face for the comic look: Baron Brick, a rook who thinks very highly of himself.
// `form` follows how hard the game is, `mood` follows what happened on the board.
import { h } from './dom.js';

const at = (d, kind) => `<path class="${kind}" d="${d}"/>`;
const both = (svg) => `${svg}<g transform="matrix(-1 0 0 1 240 0)">${svg}</g>`; // the same on the other side of the face
const pupil = (svg) => `<g class="pupil">${svg}</g>`;
const LID = `<g class="lid">${at('M58 114q24-18 54 2 2 28-12 38-22 6-36-9-6-14-6-31z', 'stone-flat')}${at('M60 138q24 12 48 0', 'thick')}</g>`;
const STAR = 'M84 102l8 17 19 2-14 13 4 19-17-10-17 10 4-19-14-13 19-2z';
const eye = (pupil, lid) => `${at('M62 118q20-18 46 2 2 26-10 34-20 6-32-8-6-14-4-28z', 'paper')}${pupil}${lid}`;
const EYES = {
  calm: both(eye(pupil('<ellipse class="glare" cx="90" cy="134" rx="9" ry="12"/>'), `${at('M58 112q26-14 54 4l0 12q-26-10-56 0z', 'stone')}${LID}${at('M56 128q28-10 56 0', 'thick')}`)),
  think: `${both(eye('', ''))}<ellipse class="glare" cx="76" cy="126" rx="9" ry="11"/><ellipse class="glare" cx="146" cy="126" rx="9" ry="11"/>${at('M54 116q28-14 58 2', 'thick')}${at('M130 100q28-16 54 0', 'thick')}`,
  smug: both(eye('<ellipse class="glare" cx="92" cy="136" rx="9" ry="10"/>', `${at('M50 98l64 24v8l-60-10z', 'stone')}${at('M50 104l64 26', 'brow')}`)),
  sweat: both(`<ellipse class="paper" cx="86" cy="130" rx="24" ry="25"/>${pupil('<circle class="glare" cx="92" cy="134" r="6"/>')}${LID}${at('M56 104q20-14 44-18', 'thick')}`),
  side: `${both(eye('', ''))}${pupil('<circle class="glare" cx="72" cy="136" r="8"/><circle class="glare" cx="142" cy="136" r="8"/>')}${both(`${at('M58 112q26-14 54 4l0 14h-56z', 'stone')}${at('M54 130h58', 'thick')}`)}`,
  wince: both(`${at('M62 112l38 20-38 20', 'thick')}${at('M54 100q20 0 42 12', 'brow')}`),
  teary: both(`<circle class="paper" cx="84" cy="128" r="30"/><circle class="glare" cx="84" cy="130" r="19"/><circle class="shine" cx="77" cy="121" r="8"/><circle class="shine" cx="92" cy="136" r="5"/>${at('M56 138q14 9 28 3 14-6 28 0-6 20-28 20-22-4-28-23z', 'drop')}${at('M52 100q22-2 44-22', 'thick')}`),
  greedy: both(`<circle class="paper" cx="84" cy="128" r="29"/>${at(STAR, 'gold')}${at('M50 96q26-8 54 8', 'brow')}`),
  stunned: both(`<circle class="paper" cx="84" cy="128" r="31"/><circle class="fill" cx="86" cy="130" r="3.500"/>${at('M54 86q22-20 48-10', 'brow')}`),
  meltdown: both(`<circle class="paper" cx="84" cy="126" r="29"/>${at('M84 126q6-7 10 1 1 12-11 12-15-1-14-15 3-18 18-17 20 3 18 21', 'line')}${at('M52 92q18 4 42-14', 'brow')}`),
  gloat: both(`${at('M58 138q24-36 52-4', 'brow')}${at('M54 104l54 12', 'thick')}`),
};
const TEETH = 'M74 176q46 12 92 0l-4 14q-42 12-84 0z';
const MOUTHS = {
  calm: at('M96 194q24-7 48 0', 'thick'), think: at('M104 194q10-8 30 2', 'thick'),
  smug: `${at('M82 184q46 16 84-10 2 30-34 36-40 0-50-26z', 'mouth')}${at('M88 187q42 12 73-6l-3 11q-34 14-64 4z', 'teeth')}`,
  sweat: at('M80 194l12-9 13 11 14-11 14 11 13-11 14 9', 'thick'),
  side: at('M98 194h40', 'thick'),
  wince: `${at('M84 182h72l-4 24H88z', 'teeth')}${at('M102 183v22M120 183v22M138 183v22', 'line')}`,
  teary: at('M88 200q10-16 20-2 12 14 22-2 10-14 22 2', 'thick'),
  greedy: `${at('M76 178q46 18 88 0 0 50-44 52-42-6-44-52z', 'mouth')}${at('M108 212q-6 34 14 34 18-2 12-34z', 'tongue')}`,
  stunned: `${at('M86 176q34-16 68 0 8 60-34 62-42-2-34-62z', 'mouth')}${at('M98 222q22-18 44 0-20 18-44 0z', 'tongue')}`,
  meltdown: `${at('M74 184q46-30 92 0 12 50-20 48-26-10-52 0-32 2-20-48z', 'mouth')}${at('M84 184q36-20 72 0l-4 8q-32-12-64 0z', 'teeth')}${at('M98 222q22-16 44 0-20 12-44 0z', 'tongue')}`,
  gloat: `${at('M66 168q54 18 108 0 6 62-54 66-60-4-54-66z', 'mouth')}${at(TEETH.replace('74 176', '72 174'), 'teeth')}${at('M94 220q26-20 52 0-26 20-52 0z', 'tongue')}`,
};
const MARKS = {
  think: '<circle class="fill" cx="206" cy="66" r="6"/><circle class="fill" cx="222" cy="52" r="6"/>',
  sweat: `${at('M204 84q16 24 0 32-16-8 0-32z', 'drop')}${at('M32 104q13 20 0 27-13-7 0-27z', 'drop')}${at('M222 124q11 17 0 23-11-6 0-23z', 'drop')}`,
  stunned: at('M22 60L4 48M34 34L22 14M206 34l14-20M218 60l18-12', 'brow'),
  meltdown: `${both(at('M58 148q-14 44-34 92h38q8-50 18-86z', 'drop'))}${at('M24 22l22-8 8 20-22 8zM196 8l20 10-9 19-20-9zM112 0l20 4-4 18-20-4z', 'stone')}`,
  gloat: at('M20 92L2 86M24 120L4 126M220 92l18-6M216 120l20 6', 'thick'),
};
const COLLAR = `${both(at('M112 240L52 196 14 140 4 240z', 'cape'))}`;
const TOWER = `${at('M46 90h148l12 150H34z', 'stone')}${at('M160 92h34l12 150h-50q14-76 4-150z', 'stone-shade')}${at('M46 90h148l12 150H34z', 'line')}`;
const CROWN = `${at('M32 34h40v20h26V34h44v20h26V34h40l-8 62q-80 16-160 0z', 'top')}${at('M44 74q76 14 152 0', 'line')}`;
const CRACKED_CROWN = `${at('M32 50l22-6 18 22 26 2 8-20 30 4 8 16 24-14 40 0-8 42q-80 16-160 0z', 'top')}${at('M120 58l-8 16 14 8-6 18M66 66l10 12-6 14', 'line')}`;
const MUSTACHE = both(at('M120 166q-16-14-34 0-14 12-32-4 2 24 28 26 24 2 38-14z', 'fill'));
const FLAMES = at('M30 120L2 76l24 6L14 26l32 26L58 0l26 34L120-12l36 46L182 0l12 52 32-26-12 56 24-6-28 44z', 'aura');
const HORNS = both(at('M40 66Q8 56 6 14q22 26 52 22z', 'horn'));
const FORMS = {
  easy: { back: '', front: `${at('M120 34V2', 'thick')}${at('M122 2l34 9-34 11z', 'cape')}${at('M150 158l34-10 4 13-34 10z', 'paper')}` },
  challenging: { back: COLLAR, front: MUSTACHE },
  hard: { back: `${FLAMES}${COLLAR}${HORNS}`, front: `${MUSTACHE}${at('M166 98l-14 58M150 116l20 6M146 134l20 6', 'line')}` },
};

export const RIVAL_MOODS = Object.keys(EYES), RIVAL_FORMS = Object.keys(FORMS);
export const drawRival = (form, mood) => {
  const { back, front } = FORMS[form];
  return `<svg class="rival-face ${form}" viewBox="0 0 240 240" aria-hidden="true">${back}${TOWER}${mood === 'meltdown' ? CRACKED_CROWN : CROWN}${EYES[mood]}${MOUTHS[mood]}${front}${MARKS[mood] ?? ''}</svg>`;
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
