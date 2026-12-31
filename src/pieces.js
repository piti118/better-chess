// Piece drawings made for this app. Each fits a 100 x 100 box; colors come from CSS (.w / .b).
const BASE = '<path class="p" d="M24 90q-2-11 9-13h34q11 2 9 13z"/>';
const SHAPES = [
  '',
  `<path class="p" d="M36 78q8-12 8-26h12q0 14 8 26z"/><circle class="p" cx="50" cy="38" r="15"/><path class="p" d="M37 51h26q3 0 3 3.500t-3 3.500H37q-3 0-3-3.500t3-3.500z"/>${BASE}`,
  `<path class="p" d="M33 78c-1-17 14-22 16-34-5 3-9 6-15 7-3 5-9 7-13 3-4-3-3-8 0-12 6-8 8-17 17-22l1-10 9 7c18 1 29 16 28 36-1 11-6 17-6 25z"/><circle class="d" cx="43" cy="31" r="3"/><path class="l" d="M60 27c7 8 9 19 6 31"/>${BASE}`,
  `<path class="p" d="M38 78q5-7 5-14h14q0 7 5 14z"/><path class="p" d="M50 18c12 9 18 19 18 29 0 9-7 15-18 15s-18-6-18-15c0-10 6-20 18-29z"/><circle class="p" cx="50" cy="15" r="6"/><path class="l" d="M50 32v18M42 41h16"/><path class="p" d="M36 60h28q3 0 3 3.500t-3 3.500H36q-3 0-3-3.500t3-3.500z"/>${BASE}`,
  `<path class="p" d="M34 78l4-36h24l4 36z"/><path class="p" d="M27 20h11v8h7v-8h10v8h7v-8h11v18q0 5-5 5H32q-5 0-5-5z"/>${BASE}`,
  `<path class="p" d="M31 78L19 34l15 14 5-24 11 22 11-22 5 24 15-14-12 44z"/><circle class="p" cx="19" cy="30" r="5.500"/><circle class="p" cx="39" cy="20" r="5.500"/><circle class="p" cx="61" cy="20" r="5.500"/><circle class="p" cx="81" cy="30" r="5.500"/><path class="l" d="M34 68h32"/>${BASE}`,
  `<path class="p" d="M46 8h8v8h8v8h-8v9h-8v-9h-8v-8h8z"/><path class="p" d="M32 78C20 66 16 56 20 46c4-11 20-13 30-1 10-12 26-10 30 1 4 10 0 20-12 32z"/><path class="l" d="M50 46v20M34 68h32"/>${BASE}`,
];

// Brush strokes for the comic look: shadow on the white pieces, shine on the black ones.
const STROKES = ['', 'M58 31q5 7 1 14M60 70l5 6M62 84h8', 'M64 40q5 12 1 26M58 84h12', 'M60 32q6 10 1 20M62 84h8', 'M60 34h7M59 50l2 22M62 84h8', 'M66 58l-4 14M62 84h8', 'M70 48q3 9-4 18M62 84h8'];

// One piece as part of a bigger picture. `color` is 'w' or 'b'.
export const pieceShape = (type, color, place = '') => `<g class="${color}" transform="${place}">${SHAPES[type]}</g>`;

// The halo and the strokes only show in looks that use them.
export const pieceSvg = (piece) =>
  `<svg class="pc ${piece >> 3 ? 'b' : 'w'}" viewBox="0 0 100 100" aria-hidden="true"><g class="halo">${SHAPES[piece & 7]}</g>${SHAPES[piece & 7]}<path class="stroke" d="${STROKES[piece & 7]}"/></svg>`;
