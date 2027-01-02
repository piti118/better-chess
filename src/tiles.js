// Big colorful buttons with a picture, for pages where the player picks what to do. The whole tile is the button.
import { h } from './dom.js';
import { at } from './draw.js';
import { pieceShape } from './pieces.js';

const [PAWN, KNIGHT, QUEEN, KING] = [1, 2, 5, 6];
const DROP = 'M0-9q8 10 8 15a8 8 0 0 1-16 0q0-5 8-15z';
// Each fits a box of 140 by 110.
const PICTURES = {
  // A piece of a jigsaw puzzle.
  daily: `<g transform="rotate(-8 70 58)">${at('M34 30h26q-8-22 10-22t10 22h26v26q22-8 22 10t-22 10v28H80q8-20-10-20T60 104H34z', 'jigsaw')}<text class="big" x="68" y="80">5</text></g>`,
  // A king with nowhere to go, and a queen who knows it.
  endings: `${at('M66 2h72v106H66z', 'square')}${at('M66 2h36v35H66zM102 37h36v36h-36zM66 73h36v35H66z', 'square dark')}${at('M66 2h72v106H66z', 'frame')}${pieceShape(KING, 'b', 'translate(66 26) scale(.74)')}<g transform="translate(128 24) scale(.8)">${at(DROP, 'drop')}</g>${pieceShape(QUEEN, 'w', 'translate(-6 10)')}`,
  // A pawn that got hurt, and is looked after.
  mistakes: `${pieceShape(PAWN, 'w', 'translate(14 -10) scale(1.16)')}${at('M55 26l33-9 4 12-34 11z', 'bandage')}${at('M62 88l30-14 6 11-30 14z', 'bandage')}${at('M71 24l3 9M77 22l3 9M78 82l5 10M84 79l5 10', 'thin')}<g transform="translate(116 34) rotate(14)">${at('M0-20l6 12 13-3-7 12 9 10-13 1-2 14-9-10-11 7 2-13-13-4 11-8-5-12 12 4z', 'ouch')}</g>`,
  // A knight in the middle of its jump over a pawn.
  lesson: `${at('M14 100Q34 2 84 26', 'jump')}${pieceShape(PAWN, 'b', 'translate(20 52) scale(.58)')}${pieceShape(KNIGHT, 'w', 'translate(52 -4) rotate(12 50 50)')}`,
};

export const tilePicture = (picture) => `<svg viewBox="0 0 140 110">${PICTURES[picture]}</svg>`;

// `fact` is one short thing worth knowing before the tap. A slim tile is one row high, for the top of another page. A tile that is `isOff` has nothing to open.
// The pieces to win with, side by side.
export function drawingOf(pieces) {
  const places = pieces.length === 1 ? ['translate(20 5)'] : ['translate(-16 5)', 'translate(56 5)'];
  return `<svg viewBox="0 0 140 110">${pieces.map((type, i) => pieceShape(type, 'w', places[i])).join('')}</svg>`;
}

// `drawing` is for a picture that isn't in the list above.
export function tile({ picture, drawing: svg = tilePicture(picture), name, fact, onOpen, isWide = false, isSlim = false, isOff = false }) {
  const drawing = h('span', { class: 'tile-picture', 'aria-hidden': 'true' });
  drawing.innerHTML = svg;
  return h('button', { type: 'button', class: `tile ${picture} ${isWide || isSlim ? 'wide' : ''} ${isSlim ? 'slim' : ''}`, disabled: isOff, onclick: onOpen }, drawing, h('span', { class: 'tile-words' }, h('strong', {}, name), h('span', {}, fact)));
}
export const tiles = (...list) => h('div', { class: 'tiles' }, list);
