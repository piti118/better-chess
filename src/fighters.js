// The pieces as fighters for the battle scenes, seen from the side. Every fighter stands in a square of 240 by 240 and
// looks to the right, on the base of a real chess piece: they have no legs, so they hop. What each side wears is in
// its own color, because white and black don't say whose piece it is.
import { at } from './draw.js';
import { PAWN, KNIGHT } from './chess.js';

const circle = (x, y, r, kind) => `<circle class="${kind}" cx="${x}" cy="${y}" r="${r}"/>`;
const oval = (x, y, rx, ry, kind) => `<ellipse class="${kind}" cx="${x}" cy="${y}" rx="${rx}" ry="${ry}"/>`;
const eye = (x, y, r, look = [0, 0], inner = r * 0.5) => `${circle(x, y, r, 'white')}${circle(x + look[0], y + look[1], inner, 'black')}${circle(x + look[0] - inner * 0.35, y + look[1] - inner * 0.4, inner * 0.32, 'glint')}`;
const swirl = (x, y) => `${circle(x, y, 17, 'white')}${at(`M${x} ${y}q4-5 7 1 1 8-7 8-10-1-9-10 2-12 12-11 12 2 12 14`, 'spiral')}`;
// A shape with a rim of paper around it, so it stands out on any background.
const solid = (d, kind = 'body') => `${at(d, 'rim')}${at(d, kind)}`;

const BASE = 'M66 198q54 14 108 0 6 6 8 14 12 3 11 20H47q-1-17 11-20 2-8 8-14z';

// ---------- the pawn: a pot lid, a fork, and no idea how it got here ----------
const FORK = (turn) => `<g transform="rotate(${turn} 178 158)">${solid('M174 206V104q-15-4-15-22V52h7v26h7V50h8v28h7V52h7v30q0 18-13 22v102z', 'steel')}</g>`;
const PAWN_BODY = `${solid('M98 118h44q2 48 28 84H70q26-36 28-84z')}${solid(BASE)}${at('M150 136q4 34 18 60M72 220h34', 'shade')}`;
const PAWN_HEAD = `${circle(120, 78, 51, 'rim')}${circle(120, 78, 51, 'body')}${at('M84 50q12-16 30-19', 'shade')}`;
const KERCHIEF = `${solid('M78 120q42 20 84 0l6 15q-48 25-96 0z', 'team')}${solid('M80 128q-26-6-38 8 10 4 12 11-9 6-9 14 27 4 44-22z', 'team')}`;
const LID = `${oval(100, 166, 28, 34, 'rim')}${oval(100, 166, 28, 34, 'steel')}${oval(100, 166, 17, 22, 'steel-line')}${circle(100, 166, 7, 'body')}`;
const PAWN_FACES = {
  ready: `${eye(118, 78, 15, [5, 1], 7)}${eye(154, 78, 13, [4, 1], 6.5)}${at('M100 56l24 8M168 60l-20 6', 'ink bold')}${at('M126 106q12-7 24-1', 'ink bold')}`,
  scared: `${eye(116, 74, 19, [2, -10], 5)}${eye(154, 74, 17, [2, -9], 5)}${at('M98 46q10-8 20-7M150 38q10 0 18 8', 'ink')}${at('M124 110q3-10 13-9 10 0 11 10-12 6-24-1z', 'mouth')}${at('M74 56q-14 18-1 22 13-3 1-22z', 'drop')}`,
};
const PANCAKE = `${solid('M20 214q-22-6-16-18 14-6 28 8zM220 214q22-6 16-18-14-6-28 8z')}${solid('M10 218q2-28 110-28t110 28q0 18-110 18T10 218z')}${solid('M60 229q60 10 120 0l4 6q-64 9-128 0z', 'team')}${swirl(100, 209)}${swirl(142, 209)}${at('M112 227q9-6 18 0', 'ink')}`;
const WHITE_FLAG = `${solid('M196 204L190 122h7l7 82z', 'steel')}${solid('M190 122q-20-12-36 0t-32-2l4 38q16 10 32 0t36 0z', 'flag')}`;
const pawn = {
  ready: `${FORK(8)}${PAWN_BODY}${KERCHIEF}${PAWN_HEAD}${PAWN_FACES.ready}${LID}${circle(178, 160, 12, 'rim')}${circle(178, 160, 12, 'body')}`,
  scared: `${FORK(38)}${PAWN_BODY}${KERCHIEF}${PAWN_HEAD}${PAWN_FACES.scared}${LID}${circle(178, 160, 12, 'rim')}${circle(178, 160, 12, 'body')}`,
  // Hit from above: a pancake with a face.
  flat: PANCAKE, flag: `${WHITE_FLAG}${PANCAKE}`,
};

// ---------- the knight: jumps in an L, sits down on whoever is there ----------
const HORSE = 'M72 202C50 158 52 100 84 68L82 30Q104 34 114 54C138 52 158 66 174 88Q214 104 220 128C224 150 206 162 188 156Q164 158 150 152C142 162 156 184 170 202Z';
const MANE = 'M86 50Q58 60 54 84 34 92 40 114 24 126 36 144 24 162 42 176 40 192 62 202L82 200Q60 150 84 100 92 80 112 72 104 54 86 50Z';
const PLUME = (lift) => solid(`M100 46Q92 ${18 - lift} 62 ${12 - lift} 30 ${10 - lift} 16 ${40 - lift} 34 ${34 - lift} 40 ${46 - lift} 24 ${54 - lift} 24 ${70 - lift} 48 ${54 - lift} 64 60 84 66 100 46Z`, 'team');
const BRIDLE = at('M178 92Q170 122 184 156M172 104Q136 102 108 128', 'strap');
const knightWith = (face, lift = 0) => `${solid(MANE, 'hair')}${solid(HORSE)}${solid(BASE)}${at('M88 34q10 6 14 20', 'shade')}${at('M72 220h34', 'shade')}${BRIDLE}${PLUME(lift)}${oval(207, 124, 5, 7, 'nose')}${face}`;
const knight = {
  ready: knightWith(`${eye(138, 88, 17, [6, 2], 8)}${at('M114 66l38 10', 'ink bold')}${at('M176 146q14 2 24-6', 'ink')}${at('M224 116q10-4 9-14M230 132q12 1 17-6', 'puff')}`),
  leap: knightWith(`${eye(138, 88, 19, [4, 7], 8)}${at('M112 62q16-8 32 0', 'ink bold')}${at('M168 140q22 10 40 0-6 18-20 17-16 0-20-17z', 'mouth')}`, -14),
  proud: knightWith(`${at('M120 92q18-20 36 0', 'ink bold')}${at('M164 138q22 14 44-4-2 24-20 24-18-2-24-20z', 'teeth')}${at('M176 148l24-6', 'ink')}`, 6),
};

const FIGHTERS = { [PAWN]: pawn, [KNIGHT]: knight };
export const canFight = (type) => type in FIGHTERS;
// `isMine` decides the color of what it wears.
export const drawFighter = (piece, isMine, pose) => `<svg class="fighter ${piece >> 3 ? 'dark-one' : 'light-one'} ${isMine ? 'of-mine' : 'of-theirs'}" viewBox="0 0 240 240">${FIGHTERS[piece & 7][pose]}</svg>`;
