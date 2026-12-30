// The pieces as fighters for the battles. Every fighter stands in a square of 240 by 240 and
// looks to the right, on the base of a real chess piece: they have no legs, so they hop. What each side wears is in
// its own color, because white and black don't say whose piece it is.
import { at } from './draw.js';
import { PAWN, KNIGHT, BISHOP, ROOK, QUEEN, KING } from './chess.js';

const circle = (x, y, r, kind) => `<circle class="${kind}" cx="${x}" cy="${y}" r="${r}"/>`;
const oval = (x, y, rx, ry, kind) => `<ellipse class="${kind}" cx="${x}" cy="${y}" rx="${rx}" ry="${ry}"/>`;
const eye = (x, y, r, look = [0, 0], inner = r * 0.5) => `${circle(x, y, r, 'white')}${circle(x + look[0], y + look[1], inner, 'black')}${circle(x + look[0] - inner * 0.35, y + look[1] - inner * 0.4, inner * 0.32, 'glint')}`;
const swirl = (x, y) => `${circle(x, y, 17, 'white')}${at(`M${x} ${y}q4-5 7 1 1 8-7 8-10-1-9-10 2-12 12-11 12 2 12 14`, 'spiral')}`;
// A shape with a rim of paper around it, so it stands out on any background.
const solid = (d, kind = 'body') => `${at(d, 'rim')}${at(d, kind)}`;

const BASE = 'M66 198q54 14 108 0 6 6 8 14 12 3 11 20H47q-1-17 11-20 2-8 8-14z';

// ---------- the pawn: a pot lid, a fork, and no idea how it got here ----------
const FORK = (turn) => `<g transform="rotate(${turn} 178 158)">${solid('M174 206V104q-15-4-15-22V52h7v26h7V50h8v28h7V52h7v30q0 18-13 22v102z', 'steel')}</g>`;
const POKE = `<g transform="translate(62 -26) rotate(82 178 158)">${solid('M174 206V104q-15-4-15-22V52h7v26h7V50h8v28h7V52h7v30q0 18-13 22v102z', 'steel')}</g>`;
const PAWN_BODY = `${solid('M98 118h44q2 48 28 84H70q26-36 28-84z')}${solid(BASE)}${at('M150 136q4 34 18 60M72 220h34', 'shade')}`;
const PAWN_HEAD = `${circle(120, 78, 51, 'rim')}${circle(120, 78, 51, 'body')}${at('M84 50q12-16 30-19', 'shade')}`;
const KERCHIEF = `${solid('M78 120q42 20 84 0l6 15q-48 25-96 0z', 'team')}${solid('M80 128q-26-6-38 8 10 4 12 11-9 6-9 14 27 4 44-22z', 'team')}`;
const LID = `${oval(100, 166, 28, 34, 'rim')}${oval(100, 166, 28, 34, 'steel')}${oval(100, 166, 17, 22, 'steel-line')}${circle(100, 166, 7, 'body')}`;
// Hit from above, everyone is a pancake with a face. The hat still says who it was.
const pancake = (hat = '') => `${hat}${solid('M20 214q-22-6-16-18 14-6 28 8zM220 214q22-6 16-18-14-6-28 8z')}${solid('M10 218q2-28 110-28t110 28q0 18-110 18T10 218z')}${solid('M60 229q60 10 120 0l4 6q-64 9-128 0z', 'team')}${swirl(100, 209)}${swirl(142, 209)}${at('M112 227q9-6 18 0', 'ink')}`;
// A face around (x, y), `r` wide. `go` is for striking, `proud` for afterwards.
const FACES = {
  go: (x, y, r) => `${eye(x - r * 0.42, y, r * 0.3, [r * 0.08, 2], r * 0.15)}${eye(x + r * 0.42, y, r * 0.28, [r * 0.08, 2], r * 0.15)}${at(`M${x - r * 0.85} ${y - r * 0.5}l${r * 0.6} ${r * 0.2}M${x + r * 0.85} ${y - r * 0.5}l${-r * 0.6} ${r * 0.2}`, 'ink bold')}${at(`M${x - r * 0.25} ${y + r * 0.55}q${r * 0.25} ${-r * 0.2} ${r * 0.5} 0`, 'ink bold')}`,
  scared: (x, y, r) => `${eye(x - r * 0.42, y, r * 0.37, [2, -r * 0.18], r * 0.1)}${eye(x + r * 0.42, y, r * 0.34, [2, -r * 0.17], r * 0.1)}${oval(x, y + r * 0.62, r * 0.24, r * 0.17, 'mouth')}${at(`M${x - r} ${y - r * 0.5}q-14 18-1 22 13-3 1-22z`, 'drop')}`,
  proud: (x, y, r) => `${at(`M${x - r * 0.7} ${y + 4}q${r * 0.28} ${-r * 0.42} ${r * 0.56} 0M${x + r * 0.14} ${y + 4}q${r * 0.28} ${-r * 0.42} ${r * 0.56} 0`, 'ink bold')}${at(`M${x - r * 0.4} ${y + r * 0.38}q${r * 0.4} ${r * 0.22} ${r * 0.8} 0-${r * 0.1} ${r * 0.42}-${r * 0.4} ${r * 0.42}t-${r * 0.4}-${r * 0.42}z`, 'teeth')}`,
  dizzy: (x, y, r) => `${swirl(x - r * 0.44, y - 2)}${swirl(x + r * 0.44, y - 2)}${oval(x, y + r * 0.62, r * 0.22, r * 0.15, 'mouth')}`,
};
const each = (draw) => Object.fromEntries(Object.keys(FACES).map((mood) => [mood, draw(mood)]));
const hand = (x, y) => `${circle(x, y, 12, 'rim')}${circle(x, y, 12, 'body')}`;

const pawn = {
  ...each((mood) => `${mood === 'dizzy' ? '' : mood === 'go' ? POKE : FORK(mood === 'scared' ? 38 : 8)}${PAWN_BODY}${KERCHIEF}${PAWN_HEAD}${FACES[mood](134, 76, 46)}${LID}${mood === 'go' ? hand(170, 152) : hand(178, 160)}`),
  flat: pancake(),
};

// ---------- the knight: jumps in an L, sits down on whoever is there ----------
const HORSE = 'M72 202C50 158 52 100 84 68L82 30Q104 34 114 54C138 52 158 66 174 88Q214 104 220 128C224 150 206 162 188 156Q164 158 150 152C142 162 156 184 170 202Z';
const MANE = 'M86 50Q58 60 54 84 34 92 40 114 24 126 36 144 24 162 42 176 40 192 62 202L82 200Q60 150 84 100 92 80 112 72 104 54 86 50Z';
const PLUME = (lift) => solid(`M100 46Q92 ${18 - lift} 62 ${12 - lift} 30 ${10 - lift} 16 ${40 - lift} 34 ${34 - lift} 40 ${46 - lift} 24 ${54 - lift} 24 ${70 - lift} 48 ${54 - lift} 64 60 84 66 100 46Z`, 'team');
const BRIDLE = at('M178 92Q170 122 184 156M172 104Q136 102 108 128', 'strap');
const knightWith = (face, lift = 0) => `${solid(MANE, 'hair')}${solid(HORSE)}${solid(BASE)}${at('M88 34q10 6 14 20', 'shade')}${at('M72 220h34', 'shade')}${BRIDLE}${PLUME(lift)}${oval(207, 124, 5, 7, 'nose')}${face}`;
const knight = {
  leap: knightWith(`${eye(138, 88, 19, [4, 7], 8)}${at('M112 62q16-8 32 0', 'ink bold')}${at('M168 140q22 10 40 0-6 18-20 17-16 0-20-17z', 'mouth')}`, -14),
  scared: knightWith(`${eye(138, 88, 21, [2, -9], 6)}${at('M116 58q16-10 32 0', 'ink bold')}${at('M170 142q20 8 38-2-6 20-20 18-14 0-18-16z', 'mouth')}${at('M92 74q-14 18-1 22 13-3 1-22z', 'drop')}`, -8),
  dizzy: knightWith(`${swirl(138, 88)}${at('M168 140q22 10 40 0-6 18-20 17-16 0-20-17z', 'mouth')}`, 16),
  flat: pancake(`<g transform="translate(38 134)">${PLUME(-6)}</g>`),
  proud: knightWith(`${at('M120 92q18-20 36 0', 'ink bold')}${at('M164 138q22 14 44-4-2 24-20 24-18-2-24-20z', 'teeth')}${at('M176 148l24-6', 'ink')}`, 6),
};

// ---------- the bishop: slides on a diagonal like on ice, pointed hat first ----------
const MITRE = 'M120 20C158 46 178 82 172 112 166 138 144 146 120 146S74 138 68 112C62 82 82 46 120 20Z';
const bishop = {
  ...each((mood) => `${PAWN_BODY}${KERCHIEF}${solid(MITRE)}${circle(120, 18, 11, 'rim')}${circle(120, 18, 11, 'team')}${at('M146 40L122 70', 'strap')}${at('M84 70q6-14 18-26', 'shade')}${FACES[mood](126, 98, 44)}`),
  flat: pancake(`${solid('M120 128C146 146 152 168 150 200H90C88 168 94 146 120 128Z')}${circle(120, 126, 10, 'team')}${at('M136 150l-18 20', 'strap')}`),
};

// ---------- the rook: a wall that comes at you in a straight line ----------
const TOWER = 'M74 198L82 96H62V42H90V60H106V42H134V60H150V42H178V96H158L166 198Z';
const PENNANT = `${solid('M117 44V4h7v40z', 'steel')}${solid('M124 4l46 13-46 15z', 'team')}`;
const rook = {
  ...each((mood) => `${PENNANT}${solid(TOWER)}${solid(BASE)}${at('M84 96h72', 'shade')}${at('M88 182h18M136 182h18M72 220h34', 'shade')}${solid('M78 182q42 14 84 0l2 14q-44 14-88 0z', 'team')}${FACES[mood](122, 128, 42)}`),
  flat: pancake(`<g transform="translate(0 122)">${solid('M62 84V42H90V60H106V42H134V60H150V42H178V84Z')}</g>`),
};

// ---------- the queen: whirls across the board, slipper in hand ----------
const CROWN = 'M70 60L58 14 88 38 104 6 120 34 136 6 152 38 182 14 170 60Q120 76 70 60Z';
const SLIPPER = (turn) => `<g transform="rotate(${turn} 182 158)">${solid('M172 160V88q-10-40 12-46 24 0 20 36l-12 82z', 'team')}${at('M172 78q14-14 31 0', 'ink')}</g>`;
const ROUND_HEAD = `${circle(120, 92, 48, 'rim')}${circle(120, 92, 48, 'body')}`;
const RUFF = solid('M74 134q8-14 20-4 8-12 18-1 8-12 18 0 10-12 18 1 14-9 20 5 0 16-14 13-6 11-18 5-8 11-18 2-10 9-18-2-12 6-16-5-13 2-10-14z', 'white');
const LASHES = at('M76 78l-10-8M170 78l10-8', 'ink');
const queen = {
  ...each((mood) => `${['go', 'proud'].includes(mood) ? SLIPPER(mood === 'go' ? 40 : 6) : ''}${PAWN_BODY}${at('M96 194q6-26 14-44M128 196q0-24-2-46', 'shade')}${RUFF}${ROUND_HEAD}${FACES[mood](126, 94, 44)}${mood === 'proud' ? LASHES : ''}<g${mood === 'dizzy' ? ' transform="rotate(16 120 60)"' : ''}>${solid(CROWN, 'team')}</g>${['go', 'proud'].includes(mood) ? hand(180, 160) : ''}`),
  flat: pancake(`<g transform="translate(0 140)">${solid(CROWN, 'team')}</g>`),
};

// ---------- the king: one small step, one finger. It is beneath him ----------
const KINGS_CROWN = `${solid('M115 34V22h-9v-9h9V3h10v10h9v9h-9v12z', 'steel')}${solid('M70 62L64 30Q92 44 120 28 148 44 176 30L170 62Q120 78 70 62Z', 'team')}`;
const BEARD = solid('M78 106q16 12 42 4 26 8 42-4 6 48-42 62-48-14-42-62z', 'hair');
const POINTING = solid('M150 162q22-14 42-10l32-3q8 6 0 12l-28 5q-2 16-22 16-18-2-24-20z');
// Nobody ever takes him, so he only strikes and is pleased with himself.
const kingWith = (face, arm = '') => `${PAWN_BODY}${solid('M80 136q40 20 80 0l22 50q-62 22-124 0z', 'team')}${ROUND_HEAD}${BEARD}${face}<g transform="translate(0 -9)">${KINGS_CROWN}</g>${arm}`;
const king = {
  go: kingWith(`${eye(106, 88, 15, [5, 2], 7)}${eye(145, 88, 14, [5, 2], 7)}${at('M112 124q8 5 16 0', 'ink bold')}`, POINTING),
  proud: kingWith(at('M92 90q14 10 28 0M130 90q13 10 26 0M106 122q14 14 28 0', 'ink bold')),
};

const FIGHTERS = { [PAWN]: pawn, [KNIGHT]: knight, [BISHOP]: bishop, [ROOK]: rook, [QUEEN]: queen, [KING]: king };
// `isMine` decides the color of what it wears.
export const drawFighter = (piece, isMine, pose) => `<svg class="fighter ${piece >> 3 ? 'dark-one' : 'light-one'} ${isMine ? 'of-mine' : 'of-theirs'}" viewBox="0 0 240 240">${FIGHTERS[piece & 7][pose]}</svg>`;
