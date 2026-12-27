// The coach for the comic look: Pon, a pawn in a home-made horse costume. The mood follows what the coach has to say.
import { h } from './dom.js';
import { at, both, pupil } from './draw.js';

const LEFT = 92, RIGHT = 148; // where the eyes are, 128 from the top
const eyes = (draw) => draw(LEFT) + draw(RIGHT);
const circle = (x, y, r, kind) => `<circle class="${kind}" cx="${x}" cy="${y}" r="${r}"/>`;
const drop = (x, y) => at(`M${x} ${y}q12 17 0 24-12-7 0-24z`, 'drop');
const cheeks = (r = 11) => both(`<ellipse class="cheek" cx="73" cy="149" rx="${r}" ry="${r * 0.65}"/>`);
const LIDS = `<g class="lid">${eyes((x) => `<ellipse class="cover" cx="${x}" cy="128" rx="19" ry="20"/>${at(`M${x - 10} 130q10 7 20 0`, 'thick')}`)}</g>`;
const dot = (x, y = 128) => `<ellipse class="fill" cx="${x}" cy="${y}" rx="8.500" ry="11.500"/>${circle(x - 3, y - 5, 3.5, 'shine')}`;
const DOTS = `${eyes((x) => pupil(dot(x)))}${LIDS}`;
const HAPPY = eyes((x) => at(`M${x - 13} 133q13-20 26 0`, 'thick'));
const wide = (r, inner) => eyes((x) => `${circle(x, 126, r, 'paper')}${pupil(circle(x + (120 - x) * 0.08, 127, inner, 'fill'))}`);
const OPEN = at('M102 148q18 7 36 0-1 25-18 25t-18-25z', 'mouth'), TONGUE = at('M109 166q11-9 22 0-10 9-22 0z', 'red');
const FACES = {
  calm: `${cheeks()}${DOTS}${at('M111 149q9 9 18 0', 'thick')}`,
  think: `${cheeks()}${eyes((x) => dot(x + 3, 122))}${at('M78 106l22-3M138 100q12-8 23 1', 'thick')}${at('M111 154q8-7 18-2', 'thick')}`,
  hum: `${cheeks()}${DOTS}${circle(116, 153, 5, 'mouth')}`,
  proud: `${cheeks()}${HAPPY}${at('M104 148q16 14 32 0', 'thick')}`,
  grin: `${cheeks()}${eyes((x) => `${circle(x, 128, 18, 'paper')}${pupil(`${circle(x + 1, 131, 9, 'fill')}${circle(x - 2, 128, 3, 'shine')}`)}${at(`M${x - 22} 106h44v16h-44z`, 'cover')}${at(`M${x - 19} 122h38`, 'thick')}`)}${at('M74 106q12-7 24-1M136 101q14-12 28 0', 'thick')}${at('M99 149q23 10 46-7 1 28-21 28t-25-21z', 'teeth')}${at('M103 160q20 6 39-5', 'line')}`,
  wink: `${cheeks()}${pupil(dot(LEFT))}${at('M162 116l-24 12 24 10', 'thick')}${at('M104 149q16 8 32-2', 'thick')}${at('M116 154q-2 18 9 18 10-2 7-19z', 'red')}`,
  greedy: `${eyes((x) => `${circle(x, 126, 21, 'paper')}${at(`M${x} 111l5 9 10 2-7 8 1 10-9-4-9 4 1-10-7-8 10-2z`, 'gold')}`)}${OPEN}${TONGUE}${drop(140, 158)}`,
  feast: `${both('<ellipse class="cheek full" cx="78" cy="152" rx="18" ry="15"/>')}${eyes((x) => at(`M${x - 12} 124q12-16 24 0`, 'thick'))}${at('M106 150q7 8 14 0 7 8 14 0', 'thick')}${circle(110, 170, 4, 'crumb')}${circle(124, 167, 3, 'crumb')}${circle(135, 172, 4, 'crumb')}`,
  side: `${eyes((x) => `${circle(x, 128, 17, 'paper')}${pupil(circle(x + 8, 133, 5.5, 'fill'))}${at(`M${x - 21} 107h42v20h-42z`, 'cover')}${at(`M${x - 18} 126h36`, 'thick')}`)}${at('M108 157l22-4', 'thick')}`,
  wince: `${cheeks()}${both(at('M80 116l24 12-24 11', 'thick'))}${at('M100 149h40l-3 16h-34z', 'teeth')}${at('M113 150v14M127 150v14', 'line')}`,
  gulp: `${wide(21, 5)}${LIDS}${at('M106 158q7-9 14-1 7 8 14-1', 'thick')}${drop(182, 92)}`,
  nervous: `${wide(18, 5)}${LIDS}${both(at('M78 106q12 0 20-9', 'thick'))}${at('M102 157l7-6 7 7 7-7 7 7 8-6', 'thick')}${drop(182, 92)}${drop(54, 118)}`,
  teary: `${eyes((x) => `${circle(x, 126, 22, 'fill')}${circle(x - 7, 117, 8, 'shine')}${circle(x + 8, 131, 5, 'shine')}${at(`M${x - 24} 136q12 9 24 2t24-1q-4 20-24 20t-24-21z`, 'drop')}`)}${both(at('M74 100q14-2 22-10', 'thick'))}${at('M107 165q6-10 13-2 7 7 13-2', 'thick')}`,
  dizzy: `${eyes((x) => `${circle(x, 126, 22, 'paper')}${at(`M${x} 126q5-6 8 1 1 9-9 9-12-1-11-12 3-14 15-13 15 3 14 17-3 10-10 13`, 'line')}`)}${at('M103 159q17-14 34 0 0 14-17 14t-17-14z', 'mouth')}${at('M113 166q-4 16 7 17 11-1 8-17z', 'red')}`,
  cool: `${cheeks()}${at('M62 112q58-7 116 0l-5 17q-9 15-26 14-17-1-21-19h-12q-4 18-21 19-17 1-26-14z', 'shades')}${both(at('M76 117h12l-9 14z', 'shine'))}${at('M106 155q17 9 30-6', 'thick')}`,
  shock: `${wide(24, 4)}${at('M106 168q0-18 14-18t14 18q0 9-14 9t-14-9z', 'mouth')}${both(at('M66 208q-18-20-8-44 14-9 20 6-1 18 8 30z', 'skin'))}`,
  spark: `${cheeks()}${eyes((x) => `${circle(x, 125, 21, 'fill')}${at(`M${x} 108l4 13 13 4-13 4-4 13-4-13-13-4 13-4z`, 'shine')}`)}${OPEN}${TONGUE}`,
  win: `${cheeks()}${HAPPY}${at('M98 145q22 9 44 0-1 30-22 30t-22-30z', 'mouth')}${at('M107 167q13-11 26 0-12 10-26 0z', 'red')}`,
  lose: `${eyes((x) => `${at(`M${x - 8} 128h16v36q-8 8-16 0z`, 'drop')}${at(`M${x - 14} 122q14 11 28 0`, 'thick')}`)}${both(at('M74 105q14-1 22-10', 'thick'))}${at('M108 162q12-11 24 0', 'thick')}`,
};
// The costume joins in: its ears stand up or drop, and Pon's arms go up when something great happens.
const UP = at('M76 62Q44 26 60 4q30 8 44 42z', 'suit') + at('M74 46Q60 28 65 16q14 6 22 22z', 'cheek');
const FLOPPY = at('M144 42q16-30 42-20 23 10 25 42-19 4-29-10-9 4-18 12z', 'suit') + at('M190 32q12 10 13 25-9 0-14-8-2-10 1-17z', 'cheek');
const EARS = { usual: UP + FLOPPY, up: both(UP), down: both(at('M90 46Q64 22 40 38 18 56 22 88q18 0 30-20 14 0 24-10z', 'suit') + at('M42 50Q31 60 31 76q10-3 14-14z', 'cheek')) };
const EARS_OF = { grin: 'up', greedy: 'up', shock: 'up', spark: 'up', win: 'up', wince: 'down', teary: 'down', dizzy: 'down', lose: 'down', nervous: 'down' };
const ARMS = both(at('M84 194q-22-2-28 14 7 11 19 4 8-5 13-9z', 'skin')), ARMS_UP = both(at('M80 200Q32 196 14 160q4-14 19-9 14 22 46 26z', 'skin'));
const HAS_ARMS_UP = ['greedy', 'spark', 'win'];
const BODY = `${at('M160 184q28-7 40 6-10 5-11 11 10 2 14 11-27 4-46-10z', 'scarf')}${at('M86 184q34-14 68 0 5 22 25 34-59 16-118 0 20-12 25-34z', 'skin')}${at('M58 212q62 18 124 0 11 3 11 13 0 11-12 12-61 9-122 0-12-1-12-12 0-10 11-13z', 'base')}`;
const HEAD = [
  at('M182 64q30 8 21 32 21 6 9 27 14 15-4 29-9 16-28 9z', 'mane'),
  at('M120 32c52 0 84 28 84 75 0 49-33 75-84 75S36 156 36 107c0-47 32-75 84-75z', 'suit'),
  at('M103 40Q97 15 114 2q0 11 7 15 6-15 22-16-5 11 1 18 9-6 18-1-14 9-15 26-21 11-44-4z', 'mane'),
  at('M120 45c22 0 25 11 32 23 9 18-6 25-32 25s-41-7-32-25c7-12 10-23 32-23z', 'muzzle'),
  '<ellipse class="fill" cx="106" cy="70" rx="4.500" ry="6"/><ellipse class="fill" cx="134" cy="70" rx="4.500" ry="6"/>',
  both(`${circle(66, 74, 12, 'scarf')}${at('M62 70l8 8M70 70l-8 8', 'stitch')}`),
  at('M120 85c40 0 65 17 65 47 0 31-26 45-65 45s-65-14-65-45c0-30 25-47 65-47z', 'skin'),
].join('');
const SCARF = at('M76 175q44 22 88 0l5 18q-49 25-98 0z', 'scarf');
const EXTRA = {
  hum: `${at('M12 108V80l18-6v28', 'line')}${circle(8, 109, 6, 'fill')}${circle(26, 102, 6, 'fill')}`,
  dizzy: at('M22 8l5 11 12 1-9 8 3 12-11-6-11 6 3-12-9-8 12-1zM214 4l4 9 10 1-7 7 2 10-9-5-9 5 2-10-7-7 10-1z', 'gold'),
  think: `${circle(12, 62, 5, 'fill')}${circle(26, 48, 5, 'fill')}${circle(42, 36, 5, 'fill')}`,
  spark: at('M20 44l5 14 14 5-14 5-5 14-5-14-14-5 14-5zM222 34l4 11 11 4-11 4-4 11-4-11-11-4 11-4z', 'glint'),
  shock: both(at('M24 88L6 82M32 60L16 48', 'thick')),
  win: both(at('M22 96L4 90M28 64L12 52', 'thick')),
};
export const MOODS = Object.keys(FACES);
export const moodOf = (verdict) => (['mistake', 'blunder'].includes(verdict) ? 'shock' : ['great', 'brilliant'].includes(verdict) ? 'spark' : verdict === 'missed' ? 'think' : 'calm');

export const drawFace = (mood) => {
  const arms = HAS_ARMS_UP.includes(mood) ? ARMS_UP : mood === 'shock' ? '' : ARMS; // in shock the hands are on the cheeks
  return `<svg viewBox="0 0 240 240"><defs><pattern id="tone" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><circle cx="2.500" cy="2.500" r="1.350"/></pattern></defs>${BODY}${arms}${EARS[EARS_OF[mood] ?? 'usual']}${HEAD}${SCARF}${FACES[mood]}${EXTRA[mood] ?? ''}</svg>`;
};

export class Cast {
  constructor() {
    this.face = h('div', { class: 'pon' }); this.beside = h('div', { class: 'beside' });
    this.el = h('div', { class: 'cast', 'aria-hidden': 'true' }, this.beside, this.face, h('i', { class: 'tail' }));
  }
  // `power` is how much happened, from 1 to 3. `other` is the rival's picture, for screens where both share the page.
  // `speaker` is 'coach' or 'rival': whoever talks is large, and the balloon points at them.
  show(mood, { power = 1, other = '', speaker = 'coach' } = {}) {
    this.el.className = `cast mood-${mood} power-${power} by-${speaker}`;
    if (mood !== this.mood) this.face.innerHTML = drawFace(mood);
    if (other !== this.other) this.beside.innerHTML = other;
    this.mood = mood; this.other = other;
    return this.el;
  }
}
