// The coach's face: an ink-drawn knight for the comic look. The mood follows what the coach has to say.
import { h } from './dom.js';

const at = (d, kind) => `<path class="${kind}" d="${d}"/>`;
const EYE = `${at('M80 74q18-13 33 4 3 22-9 31-17 4-24-11-3-12 0-24z', 'paper')}<ellipse class="iris" cx="94" cy="93" rx="10" ry="15"/><circle class="shine" cx="90" cy="86" r="4.500"/><circle class="shine" cx="98" cy="100" r="2.200"/>${at('M75 76q21-20 42 4', 'thick')}`;
const FACES = {
  calm: `${EYE}${at('M78 62q16-12 32-4', 'thick')}${at('M46 139q14 8 29-2', 'line')}`,
  think: `${at('M80 78q18-11 33 2 2 20-9 28-17 4-24-10-2-11 0-20z', 'paper')}<ellipse class="iris" cx="90" cy="84" rx="8" ry="10"/><circle class="shine" cx="87" cy="80" r="3"/>${at('M75 80q21-16 42 2', 'thick')}${at('M74 60l34-10', 'thick')}${at('M48 140q10-5 22 0', 'line')}`,
  shock: `<ellipse class="paper" cx="95" cy="90" rx="20" ry="24"/><circle class="fill" cx="92" cy="91" r="4.500"/>${at('M76 56q18-14 38-6', 'thick')}${at('M44 136q14-12 30-1 0 24-15 25-15-3-15-24z', 'mouth')}${at('M136 58q13 18 0 26-13-6 0-26z', 'paper')}${at('M118 104v13M125 102v15M132 104v12', 'line')}`,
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
  show(mood) {
    if (mood !== this.mood) {
      this.mood = mood; this.el.className = `cast mood-${mood}`;
      this.el.innerHTML = `${drawFace(mood)}<i class="tail"></i>`;
    }
    return this.el;
  }
}
