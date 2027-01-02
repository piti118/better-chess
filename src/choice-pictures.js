// The small pictures on what a player can choose for a game: the pieces, and how much the coach says.
import { h } from './dom.js';
import { at } from './draw.js';
import { drawPon, drawFace } from './cast.js';
import { pieceShape } from './pieces.js';

const KING = 6;
const sides = {
  0: pieceShape(KING, 'w'),
  random: pieceShape(KING, 'b', 'translate(28 0)') + pieceShape(KING, 'w', 'translate(-16 0)'),
  1: pieceShape(KING, 'b'),
};
// Two strips of tape over the mouth, put on by Pon himself. Nobody made him.
const TAPE = '<g transform="translate(120 153)">' + at('M-32-20l10-10 54 50-10 10z', 'paper') + at('M32-20l-10-10-54 50 10 10z', 'paper') + '</g>';
const MARK = `<g transform="translate(206 60)">${at('M0-40l10 20 22-9-9 22 20 10-20 10 9 22-22-9-10 20-10-20-22 9 9-22-20-10 20-10-9-22 22 9z', 'mark')}${at('M0-16v20M0 15v1', 'mark-sign')}</g>`;
const HEAD = '18 0 226 196';
const coaches = {
  full: drawFace('proud', { isTeaching: true }).replace('0 0 240 240', HEAD),
  marks: `<svg viewBox="${HEAD}">${drawPon('calm')}${MARK}</svg>`,
  off: `<svg viewBox="${HEAD}">${drawPon('calm')}${TAPE}</svg>`,
};
const picture = (kind, svg) => {
  const el = h('span', { class: `choice-picture ${kind}`, 'aria-hidden': 'true' });
  el.innerHTML = svg;
  return el;
};
export const sidePicture = (side) => picture(`side-picture ${side === 'random' ? 'both' : ''}`, `<svg viewBox="0 0 ${side === 'random' ? 112 : 100} 100">${sides[side]}</svg>`);
export const coachPicture = (coach) => picture('coach-picture', coaches[coach]);
