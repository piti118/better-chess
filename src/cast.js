// The coach's face: an ink-drawn knight for the comic look. The mood follows what the coach has to say.
import { h } from './dom.js';

const at = (d, kind) => `<path class="${kind}" d="${d}"/>`;
// The part of an eye that looks around, and the lid that blinks.
const pupil = (svg) => `<g class="pupil">${svg}</g>`;
const LID = `<g class="lid">${at('M78 74q19-15 37 4 3 24-10 32-19 5-26-11-3-12-1-25z', 'cover')}${at('M78 94q18 12 36 0', 'thick')}</g>`;
const WHITE = at('M80 74q18-13 33 4 3 22-9 31-17 4-24-11-3-12 0-24z', 'paper');
const EYE = `${WHITE}${pupil('<ellipse class="iris" cx="94" cy="93" rx="10" ry="15"/><circle class="shine" cx="90" cy="86" r="4.500"/><circle class="shine" cx="98" cy="100" r="2.200"/>')}${LID}${at('M75 76q21-20 42 4', 'thick')}`;
const BIG_EYE = '<circle class="paper" cx="95" cy="88" r="28"/>', SMALL_PUPIL = pupil('<circle class="iris" cx="92" cy="90" r="6"/>');
const DROP = (x, y) => at(`M${x} ${y}q14 19 0 27-14-8 0-27z`, 'drop');
const FACES = {
  calm: `${EYE}${at('M78 62q16-12 32-4', 'thick')}${at('M46 139q14 8 29-2', 'line')}`,
  think: `${at('M80 78q18-11 33 2 2 20-9 28-17 4-24-10-2-11 0-20z', 'paper')}<ellipse class="iris" cx="90" cy="84" rx="8" ry="10"/><circle class="shine" cx="87" cy="80" r="3"/>${at('M75 80q21-16 42 2', 'thick')}${at('M74 60l34-10', 'thick')}${at('M48 140q10-5 22 0', 'line')}`,
  hum: `${EYE}${at('M76 58q18-14 36-8', 'thick')}<circle class="mouth" cx="50" cy="139" r="5"/>`,
  proud: `${at('M75 98q20-30 42-2', 'thick')}${at('M76 62q16-14 34-8', 'thick')}${at('M42 134q18 15 38-3', 'thick')}`,
  wink: `${at('M80 74l32 14-32 14', 'thick')}${at('M76 58q18-12 36-4', 'thick')}${at('M42 130q18 10 38-4-2 16-14 20-18 0-24-16z', 'mouth')}${at('M50 143q-6 22 8 22 12-2 7-24z', 'red')}`,
  greedy: `${BIG_EYE}${at('M95 64l7 16 17 2-13 11 4 17-15-9-15 9 4-17-13-11 17-2z', 'gold')}${at('M70 54q24-18 50-4', 'thick')}${at('M42 130q18 10 38-4 0 28-18 30-18-4-20-26z', 'mouth')}${DROP(40, 150)}`,
  feast: `${BIG_EYE}<circle class="gold" cx="94" cy="90" r="19"/>${at('M94 78v24M87 84q7-6 14 0M87 97q7 6 14 0', 'line')}${at('M70 54q24-18 50-4', 'thick')}${at('M42 132q18 10 38-4', 'thick')}${at('M52 138q-20 2-22 18 12 8 22-2 6-8 8-14z', 'red')}`,
  side: `${WHITE}${pupil('<circle class="iris" cx="106" cy="97" r="7"/>')}${at('M77 68q20-12 38 6l1 16-39 0z', 'cover')}${at('M74 90h44', 'thick')}${at('M76 60l36 6', 'thick')}${at('M46 142l30-2', 'thick')}`,
  wince: `${at('M112 72L82 88l30 16', 'thick')}${at('M76 62q16-2 32-12', 'thick')}${at('M42 132q18 4 36-4l0 16q-18 8-34 2z', 'teeth')}${at('M54 134v13M66 132v14', 'line')}`,
  gulp: `${BIG_EYE}${SMALL_PUPIL}${LID}${at('M72 52q22-16 46-4', 'thick')}${at('M44 142q8-8 14 0 8 8 16-2', 'thick')}${DROP(146, 54)}`,
  nervous: `${WHITE}${SMALL_PUPIL}${LID}${at('M76 66q16-2 30-14', 'thick')}${at('M42 140l8-6 8 7 8-7 9 6', 'thick')}${DROP(146, 58)}${DROP(66, 62)}`,
  teary: `<circle class="paper" cx="94" cy="90" r="32"/><circle class="iris" cx="94" cy="92" r="21"/><circle class="shine" cx="86" cy="82" r="9"/><circle class="shine" cx="103" cy="98" r="6"/><circle class="shine" cx="88" cy="103" r="4"/>${at('M65 102q14 10 29 4 16-6 30 0-6 22-30 22-24-4-29-26z', 'drop')}${at('M72 52q22 0 38-16', 'thick')}${at('M46 146q6-12 12-2 6 10 12-2 4-6 8 0', 'thick')}${DROP(66, 126)}${DROP(104, 128)}`,
  dizzy: `<circle class="paper" cx="94" cy="90" r="31"/>${at('M94 90q7-8 12 1 1 14-13 14-17-2-16-18 4-20 21-19 23 4 21 25-4 14-14 19', 'line')}${at('M66 54q20 2 44-14', 'thick')}${at('M40 134q20-12 40-6 4 26-16 30-22-2-24-24z', 'mouth')}${at('M46 150q-8 24 8 26 14-2 10-28z', 'red')}`,
  cool: `${at('M66 72h58l-7 34q-22 10-44 0z', 'shades')}${at('M122 80l44-8', 'thick')}${at('M76 80l12 0-8 18z', 'shine')}${at('M42 134q20 12 40-8', 'thick')}`,
  shock: `<ellipse class="paper" cx="92" cy="88" rx="31" ry="35"/><circle class="fill" cx="86" cy="90" r="4.500"/>${at('M66 44q22-18 48-8', 'thick')}${at('M44 136q14-12 30-1 0 24-15 25-15-3-15-24z', 'mouth')}${at('M136 58q13 18 0 26-13-6 0-26z', 'paper')}${at('M118 104v13M125 102v15M132 104v12', 'line')}`,
  spark: `${at('M80 72q18-13 35 4 3 24-10 34-18 4-26-12-3-14 1-26z', 'fill')}${at('M96 76l4 11 11 3-11 4-4 12-4-12-11-4 11-3z', 'shine')}${at('M74 74q22-20 45 4', 'thick')}${at('M76 58q16-14 34-7', 'thick')}${at('M42 132q17 9 36-3-1 24-17 25-16-3-19-22z', 'mouth')}`,
  win: `${at('M76 96q18-24 38-2', 'thick')}${at('M74 66q16-15 36-8', 'thick')}${at('M42 130q18 9 38-4 0 30-18 31-18-4-20-27z', 'mouth')}${at('M50 151q12-8 22 0-8 9-22 0z', 'red')}${at('M116 106l-7 11M126 105l-7 12', 'line')}`,
  lose: `${at('M77 86q18 14 37 0', 'thick')}${at('M80 66l32 4', 'thick')}${at('M46 144q12-12 28-3', 'line')}${at('M86 100q-9 16 1 21 11-4-1-21z', 'paper')}`,
};
const HEAD = [
  at('M176 160q30-16 52-4-14 3-18 10 14 0 22 12-30-8-54 6z', 'scarf'),
  at('M119 40l24-26 0 23 32-14-9 24 34-2-18 20 31 9-25 12 25 20-29 1 17 25-26-6 7 28-30-14z', 'mane'),
  at('M96 200q18-22 9-47-14 7-29 5-19 7-34-6-14-12-6-28 12-32 46-66l13-14 7-32q16 10 22 32 44 6 58 52 9 38 3 104z', 'skin'),
  at('M150 60q36 26 32 140h-28q18-70-4-140z', 'tone'), at('M105 153q18-7 27-24 2 30-21 34z', 'tone'),
  at('M106 26q9 8 11 20-10 1-15 5z', 'fill'),
  at('M122 40q-8 14-32 20 6-7 6-12-10 7-22 9 20-12 28-26z', 'mane'),
  at('M46 116q5-6 9 0', 'thick'),
  at('M94 160q46 18 94-8l5 24q-50 27-103 9z', 'scarf'), at('M112 170q30 8 62-6', 'line'),
  at('M84 198h116q9 1 8 11H76q-1-10 8-11z', 'base'), at('M70 209h144q10 2 9 25H61q-1-23 9-25z', 'base'), at('M168 210h46q9 2 8 23h-42q2-14-12-23z', 'base-tone'), at('M66 221h152', 'line'),
].join('');
const EXTRA = {
  hum: `${at('M20 128V96l16-6v30', 'line')}<circle class="fill" cx="16" cy="129" r="6"/><circle class="fill" cx="32" cy="121" r="6"/>`,
  dizzy: at('M60 14l5 11 12 1-9 8 3 12-11-6-11 6 3-12-9-8 12-1zM150 2l4 9 10 1-7 7 2 10-9-5-9 5 2-10-7-7 10-1z', 'gold'),
  think: '<circle class="fill" cx="28" cy="60" r="5"/><circle class="fill" cx="45" cy="56" r="5"/><circle class="fill" cx="62" cy="52" r="5"/>',
  spark: at('M34 62l5 14 14 5-14 5-5 14-5-14-14-5 14-5zM52 30l3 9 9 3-9 3-3 9-3-9-9-3 9-3z', 'glint'),
  shock: at('M28 92L8 82M36 70L20 52M54 50L46 28', 'thick'),
  win: at('M26 88L6 80M36 64L18 48M56 44L48 22', 'thick'),
};
export const MOODS = Object.keys(FACES);
export const moodOf = (verdict) => (['mistake', 'blunder'].includes(verdict) ? 'shock' : ['great', 'brilliant'].includes(verdict) ? 'spark' : 'calm');

export const drawFace = (mood) => `<svg viewBox="0 0 240 240"><defs><pattern id="tone" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><circle cx="2.500" cy="2.500" r="1.350"/></pattern></defs>${HEAD}${FACES[mood]}${EXTRA[mood] ?? ''}</svg>`;

export class Cast {
  constructor() { this.el = h('div', { class: 'cast', 'aria-hidden': 'true' }); }
  // `power` is how much happened, from 1 to 3.
  // `other` is the rival's picture, for the checkmate scene, where both share the page.
  show(mood, power = 1, other = '') {
    if (mood !== this.mood || other !== this.other) {
      this.mood = mood; this.other = other; this.el.className = `cast mood-${mood} power-${power}`;
      this.el.innerHTML = `${drawFace(mood)}<i class="tail"></i><div class="beside">${other}</div>`;
    }
    return this.el;
  }
}
