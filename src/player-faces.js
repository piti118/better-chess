// The faces people pick for themselves. A face keeps its colors in every look, so it is always the same person.
// Drawn like the characters: a square of 240 by 240 with ink outlines.
import { both } from './draw.js';

const shape = (d, fill) => `<path fill="${fill}" d="${d}"/>`;
const round = (x, y, rx, ry, fill) => `<ellipse fill="${fill}" cx="${x}" cy="${y}" rx="${rx}" ry="${ry}"/>`;
const stroke = (d) => `<path class="stroke-only" d="${d}"/>`;
const INK = '#14213d', WHITE = '#fff', CREAM = '#fff3dd', BLUSH = '#ff9fb0';
const eye = (x, y, r = 11) => `<g class="flat">${round(x, y, r, r * 1.25, INK)}${round(x - r * 0.3, y - r * 0.45, r * 0.38, r * 0.38, WHITE)}</g>`;
const eyes = (x, y, r) => eye(x, y, r) + eye(240 - x, y, r);
const cheeks = (x, y) => `<g class="flat">${both(round(x, y, 13, 8, BLUSH))}</g>`;
const HEAD = 'M120 52c58 0 86 32 86 78 0 50-34 76-86 76s-86-26-86-76c0-46 28-78 86-78z';
const nose = (y) => shape(`M108 ${y}h24q-2 12-12 14-10-2-12-14z`, INK);
const smile = (y) => stroke(`M100 ${y}q10 14 20 0 10 14 20 0`);

const FACES = {
  fox: ['Fox', '#bfe6ff', () => `${both(shape('M48 104L38 26q36 8 62 40z', '#ff9838') + shape('M58 82l-6-34q18 8 30 24z', INK))}${shape(HEAD, '#ff9838')}${both(shape('M37 146q46-14 83 42v18c-46 0-78-20-83-60z', CREAM))}${eyes(82, 124)}${cheeks(66, 158)}${nose(164)}`],
  frog: ['Frog', '#ffe08a', () => `${both(round(72, 66, 32, 32, '#6cc75a'))}${shape(HEAD, '#6cc75a')}<g class="flat">${both(round(74, 78, 24, 22, '#6cc75a'))}</g>${both(round(72, 64, 19, 19, WHITE))}${eyes(74, 65, 9)}${cheeks(60, 146)}${stroke('M72 142q48 46 96 0')}<g class="flat">${both(round(110, 118, 3.5, 3.5, INK))}</g>`],
  owl: ['Owl', '#ffd3a8', () => `${both(shape('M46 100L42 30q34 6 58 34z', '#8f6bd1'))}${shape(HEAD, '#8f6bd1')}${both(round(84, 122, 35, 35, CREAM))}${eyes(88, 122, 14)}${shape('M104 140h32q-2 24-16 32-14-8-16-32z', '#ffc21f')}${stroke('M84 184q9 9 18 0M138 184q9 9 18 0')}`],
  bear: ['Bear', '#c9f0c4', () => `${both(round(60, 66, 29, 29, '#a86a3d') + round(60, 66, 13, 13, '#e9b98a'))}${shape(HEAD, '#a86a3d')}${round(120, 162, 40, 31, '#f3cfa3')}${eyes(82, 122)}${cheeks(58, 152)}${nose(143)}${smile(166)}`],
  bunny: ['Bunny', '#cfc6ff', () => `${both(shape('M66 92Q34 10 64 6q34 2 40 74z', '#ffc4dc') + shape('M74 76Q56 28 68 24q16 8 20 48z', '#ff8fbb'))}${shape(HEAD, '#ffc4dc')}${eyes(80, 128)}${cheeks(60, 158)}${shape('M110 144h20q-2 10-10 12-8-2-10-12z', '#ff6fa6')}${stroke('M120 156v8M104 162q8 10 16 2 8 8 16-2')}${shape('M111 170h18v17q-9 4-18 0z', WHITE)}`],
  cat: ['Cat', '#ffc4c9', () => `${both(shape('M44 106L46 28q36 12 54 40z', '#8d9bb5') + shape('M58 78l1-26q16 8 24 20z', '#ffb7c6'))}${shape(HEAD, '#8d9bb5')}<g class="flat">${shape('M108 54h24l-5 32h-14z', '#5d6c88')}${both(shape('M80 60l16-4 3 22z', '#5d6c88'))}</g>${eyes(80, 126, 12)}${cheeks(62, 158)}${nose(146)}${smile(162)}${both(stroke('M46 140L14 132M46 156l-32 6'))}`],
  dino: ['Dino', '#ffd9ef', () => `${shape('M66 74L70 30l28 18 22-36 22 36 28-18 4 44z', '#ffb02e')}${shape(HEAD, '#2fb7b0')}${shape('M52 160q68-34 136 0-16 42-68 44-52-2-68-44z', '#a9ebe2')}${eyes(80, 118)}${cheeks(54, 146)}<g class="flat">${both(round(108, 158, 4.5, 5.5, INK))}</g>${stroke('M84 176q36 20 72 0')}${both(shape('M96 181l6 12 9-9z', WHITE))}`],
  robot: ['Robot', '#ffe9a3', () => `${stroke('M120 56V30')}${round(120, 24, 13, 13, '#ffc21f')}${both(shape('M36 112H20q-6 0-6 8v32q0 8 6 8h16z', '#7f8fae'))}${shape('M62 54h116q28 0 28 28v94q0 28-28 28H62q-28 0-28-28V82q0-28 28-28z', '#c3d0e6')}${shape('M70 82h100q14 0 14 14v36q0 14-14 14H70q-14 0-14-14V96q0-14 14-14z', INK)}<g class="flat">${both(round(88, 113, 13, 16, '#7df0d8') + round(84, 107, 4, 5, WHITE))}</g>${shape('M84 164h72v22H84z', WHITE)}${stroke('M102 164v22M120 164v22M138 164v22')}`],
};

export const FACE_NAMES = Object.keys(FACES);
export const faceName = (face) => FACES[face][0];
export const drawPlayer = (face) => { const [, back, draw] = FACES[face]; return `<svg viewBox="0 0 240 240" aria-hidden="true"><circle class="disc" cx="120" cy="120" r="116" fill="${back}"/><g transform="translate(10 13) scale(.92)">${draw()}</g></svg>`; };
