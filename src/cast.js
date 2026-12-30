// The faces beside the words in the comic look. Pon is the teacher, a pawn in a home-made horse costume. He is only there
// while he has something to teach, unless the player picked him: then he is the one who plays, and teaches too. The player's friend (friends.js) and the rival (rival.js) are the two who play.
import { h } from './dom.js';
import { at, both } from './draw.js';
import { FEELINGS, AROUND, PERKS, HAS_ARMS_UP } from './expressions.js';

const circle = (x, y, r, kind) => `<circle class="${kind}" cx="${x}" cy="${y}" r="${r}"/>`;
// The costume joins in: its ears stand up or drop, and Pon's arms go up when something great happens.
const UP = at('M76 62Q44 26 60 4q30 8 44 42z', 'suit') + at('M74 46Q60 28 65 16q14 6 22 22z', 'cheek');
const FLOPPY = at('M144 42q16-30 42-20 23 10 25 42-19 4-29-10-9 4-18 12z', 'suit') + at('M190 32q12 10 13 25-9 0-14-8-2-10 1-17z', 'cheek');
const EARS = { usual: UP + FLOPPY, up: both(UP), down: both(at('M90 46Q64 22 40 38 18 56 22 88q18 0 30-20 14 0 24-10z', 'suit') + at('M42 50Q31 60 31 76q10-3 14-14z', 'cheek')) };
const ARM = at('M84 194q-22-2-28 14 7 11 19 4 8-5 13-9z', 'skin'), ARMS = both(ARM), POINTING = at('M160 198q26 0 36-20 14-8 20 4-2 28-46 38z', 'skin'), ARMS_UP = both(at('M80 200Q32 196 14 160q4-14 19-9 14 22 46 26z', 'skin'));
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
export const moodOf = (verdict) => (['mistake', 'blunder'].includes(verdict) ? 'gulp' : ['great', 'brilliant'].includes(verdict) ? 'spark' : verdict === 'missed' ? 'think' : 'calm');

export const drawPon = (mood, arms = ARMS) => `${BODY}${arms}${EARS[PERKS[mood] ?? 'usual']}${HEAD}${SCARF}${FEELINGS[mood]}${AROUND[mood] ?? ''}`;
// A stick to point at the words above, held like a teacher who made it from a broom.
const POINTER = at('M203 190L231 70', 'stick back') + at('M203 190L231 70', 'stick');
export const drawFace = (mood, { isTeaching = false } = {}) => {
  const isPointing = isTeaching && !HAS_ARMS_UP.includes(mood) && mood !== 'shock';
  const arms = isPointing ? `${ARM}${POINTER}${POINTING}` : HAS_ARMS_UP.includes(mood) ? ARMS_UP : mood === 'shock' ? '' : ARMS; // in shock the hands are on the cheeks
  return `<svg viewBox="0 0 240 240"><defs><pattern id="tone" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><circle cx="2.500" cy="2.500" r="1.350"/></pattern></defs>${drawPon(mood, arms)}</svg>`;
};

export class Cast {
  constructor() {
    this.teacher = h('div', { class: 'pon' }); this.you = h('div', { class: 'you' }); this.beside = h('div', { class: 'beside' });
    this.drawn = new Map();
    this.el = h('div', { class: 'cast', 'aria-hidden': 'true' }, this.beside, this.you, this.teacher, h('i', { class: 'tail' }));
  }
  // Each is a picture. `other` is the rival, for screens where the two players share the page. `speaker` is 'teacher',
  // 'you' or 'rival': whoever the words belong to is large, and the balloon points at them. The teacher only shows up
  // to talk. `mood` and `power`, from 1 to 3, are how the page around them looks and how hard it hits.
  show({ teacher, you, other = '', speaker, mood, power = 1 }) {
    this.el.className = `cast mood-${mood} power-${power} by-${speaker}`;
    for (const [el, picture] of [[this.teacher, teacher], [this.you, you], [this.beside, other]]) {
      if (this.drawn.get(el) === picture) continue;
      el.innerHTML = picture; this.drawn.set(el, picture);
    }
    this.other = other;
    return this.el;
  }
}
