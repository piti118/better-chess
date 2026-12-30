// The player's own figure in a game: the friend they picked, with every feeling. player-faces.js has the still picture for
// the header and the lists. A friend keeps their colors in every look, so they are always the same person.
import { both, pupil } from './draw.js';
import { drawFace } from './cast.js';
import { FEELINGS, AROUND, PERKS, HAS_ARMS_UP } from './expressions.js';

const INK = '#14213d', WHITE = '#fff', YELLOW = '#ffc91f', RED = '#f04438', BLUE = '#2f7de1';
const BIRCH = '#fff0d8', MAPLE = '#fbd7a6', CHERRY = '#e8b084', WALNUT = '#c48a62';
const shape = (d, fill) => `<path fill="${fill}" d="${d}"/>`;
const round = (x, y, rx, ry, fill) => `<ellipse fill="${fill}" cx="${x}" cy="${y}" rx="${rx}" ry="${ry}"/>`;
const line = (d) => `<path class="stroke-only" d="${d}"/>`;
const fine = (svg) => `<g class="fine">${svg}</g>`;
const flat = (svg) => `<g class="flat">${svg}</g>`;
const turned = (x, y, turn, svg) => `<g transform="translate(${x} ${y}) rotate(${turn})">${svg}</g>`;
// Turns a part around the point where it is fastened.
const tilted = (turn, x, y, svg) => `<g transform="rotate(${turn} ${x} ${y})">${svg}</g>`;
const body = (fill) => shape('M88 178q32-10 64 0 4 24 24 34-56 14-112 0 20-10 24-34z', fill);
const base = (fill) => shape('M62 208q58 17 116 0 11 3 11 12 0 11-12 12-57 9-114 0-12-1-12-12 0-9 11-12z', fill);
const opening = (wood) => shape('M120 86c45 0 70 17 70 49 0 35-27 49-70 49s-70-14-70-49c0-32 25-49 70-49z', wood);
// Two arms with a hand of wood: down, up in the air, or with the hands on the cheeks. Those go in front of the face.
function limbs(arms, sleeve, wood) {
  const hand = (x, y) => round(x, y, 11, 11, wood);
  return both({
    down: hand(204, 202) + shape('M164 186q22-4 34 6 8 8 0 18-16 6-36 0z', sleeve),
    up: hand(222, 144) + shape('M168 202q22-10 40-54l22 8q-8 46-54 62z', sleeve),
    cheeks: shape('M174 214q24-18 14-48l-22 0q2 22-10 40z', sleeve) + hand(176, 160),
  }[arms]);
}

// Googly eyes on top of a costume. They have feelings of their own, a little late and a little too much.
function googly(x, y, r, side, mood, perk, lid) {
  const ball = round(x, y, r, r, WHITE), ink = (dx, dy, size) => pupil(flat(round(x + dx, y + dy, size, size * 1.1, INK)));
  if (mood === 'dizzy') return ball + fine(line(`M${x - 8} ${y - 8}l16 16M${x + 8} ${y - 8}l-16 16`));
  if (mood === 'win' || mood === 'proud') return ball + fine(line(`M${x - 9} ${y + 4}q9-14 18 0`));
  if (perk === 'up') return ball + ink(0, 0, r * 0.3);
  const top = perk === 'down' || mood === 'side' || mood === 'cool' ? shape(`M${x - r} ${y + 1}a${r} ${r} 0 0 1 ${r * 2} 0z`, lid) : '';
  return ball + ink(side * 4, perk === 'down' ? 9 : 3, r * 0.44) + top;
}

// costume(): what is behind the face and what is in front of it. `wood` is the one inside.
const FRIENDS = {
  fox: {
    wood: MAPLE,
    costume(mood, perk, arms) {
      const orange = '#ff8a2a', ear = tilted({ up: 5, down: 38 }[perk] ?? 14, 186, 52, shape('M150 50L196-12q12 34 10 84z', orange) + fine(shape('M172 46l20-32q5 22 4 44z', INK)));
      const tail = tilted({ up: -12, down: 26 }[perk] ?? 0, 176, 206, shape('M168 214q50 4 48-34 24-24 8-62-10 12-20 10-4 14-18 18 2 14-10 22 0 14-8 46z', orange) + shape('M224 118q-10 12-20 10-3 9-9 13 14 3 18 11 10 0 15 8 6-20-4-42z', WHITE));
      const limb = limbs(arms, orange, this.wood), look = { up: 5, down: 0 }[perk] ?? 3;
      return {
        behind: [tail, arms === 'cheeks' ? '' : limb, body('#ffb066'), base('#c5502a'), both(ear),
          shape('M42 186L34 74l4-34 20 10 14-12 16 14 16-12 16 12 16-12 16 14 14-10 14 8 24-12 2 34-8 112q-78 16-156 0z', orange), fine(line('M50 96l-4 54M190 94l4 42')),
          opening(this.wood), fine(shape('M158 48l32-10 6 18-32 10z', '#fff3b8')), flat(round(120, 76, 11, 8, INK)),
          fine(both(round(144, 60, 9, look + 2, WHITE))), pupil(flat(both(round(145, 60, 4, Math.min(5, look + 1), INK)))), fine(both(line('M142 74l22-4M142 81l20 3')))].join(''),
        front: arms === 'cheeks' ? limb : '',
      };
    },
  },
  frog: {
    wood: CHERRY,
    costume(mood, perk, arms) {
      const green = '#7ccb3f', dark = '#3f9a45', limb = limbs(arms, green, this.wood), ring = 'M120 180c50 0 80 8 80 23s-30 27-80 27-80-12-80-27 30-23 80-23z';
      // One eye has come loose and hangs by its thread. It swings with the mood.
      const swing = tilted({ up: -48, down: 14 }[perk] ?? 0, 178, 46, fine(line('M178 46q34 4 36 46')) + googly(214, 108, 21, 1, mood, perk, dark));
      return {
        behind: [body('#8ed14b'), base('#2f8f4e'), shape('M120 34c56 0 86 30 86 76 0 52-32 78-86 78s-86-26-86-78c0-46 30-76 86-76z', green),
          googly(74, 40, 27, -1, mood, perk, dark), swing, fine(line('M150 38l14 12M164 36l-12 16')), flat(round(110, 70, 4, 5, INK) + round(130, 70, 4, 5, INK)), opening(this.wood)].join(''),
        front: [arms === 'cheeks' ? '' : limb, shape(ring, RED), flat(both(shape('M178 184l-20-4-6 21 18 22q26-6 28-18z', WHITE)) + shape('M108 180h24l2 49h-28z', WHITE)), line(ring), arms === 'cheeks' ? limb : ''].join(''),
      };
    },
  },
  owl: {
    wood: BIRCH,
    costume(mood, perk, arms) {
      const purple = '#7d5bd0', limb = limbs(arms, '#9a7be0', this.wood), tuft = tilted({ up: -14, down: 34 }[perk] ?? 0, 186, 44, shape('M146 34q28-4 60-28 4 34-6 64z', purple));
      return {
        behind: [body('#b9a3f0'), base('#f2a21b'), both(tuft), arms === 'cheeks' ? '' : limb,
          shape('M52 40q68-26 136 0 18 34 20 86 2 38-12 60-14-10-26 4-10-10-18-1-16-10-32 1-16-11-32-1-8-9-18 1-12-14-26-4-14-22-12-60 2-52 20-86z', purple),
          fine(shape('M34 150l18 2-2 38-16-6z', '#ffd35c') + shape('M192 150l16-4 0 34-14 8z', '#f58fb8')),
          opening(this.wood), googly(86, 58, 29, -1, mood, perk, '#5b3fae'), round(150, 58, 25, 25, '#bfeee4'), googly(150, 58, 19, 1, mood, perk, '#5b3fae'), shape('M107 78h26q-2 15-13 22-11-7-13-22z', YELLOW)].join(''),
        front: arms === 'cheeks' ? limb : '',
      };
    },
  },
  bear: {
    wood: WALNUT,
    costume(mood, perk, arms) {
      const brown = '#b9713c', limb = limbs(arms, brown, this.wood), drop = { up: -7, down: 9 }[perk] ?? 0;
      const ear = round(192, 42 + drop, 29, 29, brown) + round(192, 44 + drop, 13, 13, '#f3bd84'), swing = tilted({ up: -34, down: 12 }[perk] ?? 0, 190, 178, fine(line('M190 178q14 26 22 10')) + round(216, 192, 19, 19, YELLOW) + fine(line('M202 184q17 0 27 18M208 175q16 4 23 23')));
      return {
        behind: [base('#6b3d22'), both(ear),
          shape('M120 20q18-8 32 6 20-2 28 16 20 4 22 24 14 12 8 32 12 16 2 34 8 18-6 34 2 20-16 28-4 18-24 20-14 12-30 4-22 10-32 0-10 10-32 0-16 8-30-4-20-2-24-20-18-8-16-28-14-16-6-34-10-18 2-34-6-20 8-32 2-20 22-24 8-18 28-16 14-14 32-6z', brown),
          fine(line('M92 42l8 9 8-9M132 42l8 9 8-9M52 82l8 9 8-9M172 82l8 9 8-9M112 62l8 9 8-9')), opening(this.wood)].join(''),
        front: [shape('M60 178q60 18 120 0 12 11 0 25-60 17-120 0-12-14 0-25z', YELLOW), fine(line('M76 188l6 9M94 192l6 9M112 194l5 9M131 194l-2 9M150 191l-4 9')), swing, limb].join(''),
      };
    },
  },
  bunny: {
    wood: BIRCH,
    costume(mood, perk, arms) {
      const pale = '#bfe9ff', limb = limbs(arms, pale, this.wood), spots = [[158, 6], [180, 12], [198, 36], [214, 62], [152, 30], [224, 88]].map(([x, y]) => round(x, y, 5, 5, WHITE)).join('');
      const striped = tilted({ up: 8, down: -34 }[perk] ?? 0, 86, 60, shape('M62 66Q44-4 72-12q34-6 38 78z', WHITE) + flat(shape('M55 18l49-8 3 15-50 9zM59 46l49-9 1 13-47 12z', '#ff5f9e')) + line('M62 66Q44-4 72-12q34-6 38 78z'));
      const other = perk === 'up' ? tilted(8, 154, 60, shape('M132 64Q124-14 156-18q34 0 26 84z', BLUE) + flat(round(148, 6, 5, 5, WHITE) + round(164, 20, 5, 5, WHITE) + round(148, 38, 5, 5, WHITE)))
        : tilted(perk === 'down' ? 12 : 0, 154, 50, shape('M132 62Q124-10 164-10q42 0 60 54 14 36 8 58-6 14-22 8-12-8-16-36-8-26-20-30-8 6-6 22z', BLUE) + flat(spots));
      return {
        behind: [arms === 'cheeks' ? '' : limb, body('#dff4ff'), base('#e8488a'), striped, other, shape('M120 40c56 0 86 26 86 72 0 52-32 76-86 76s-86-24-86-76c0-46 30-72 86-72z', pale),
          fine(shape('M82 60l30-7 4 16-30 7z', '#ffd9ae') + line('M97 60v4')), fine(shape('M150 40l12-2 6 40-14 2zM164 38l12 0-4 40-10 1z', '#eebf7d') + line('M154 56l20-2')), opening(this.wood)].join(''),
        front: arms === 'cheeks' ? limb : '',
      };
    },
  },
  cat: {
    wood: MAPLE,
    costume(mood, perk, arms) {
      const navy = '#4a5790', box = '#d3924f', limb = limbs(arms, navy, this.wood), ear = tilted({ up: -4, down: 34 }[perk] ?? 6, 186, 58, shape('M150 48L204 6q8 34 2 76z', navy) + fine(shape('M174 50l20-16q4 18 2 34z', '#ff9db0')));
      const tail = tilted({ up: -10, down: 24 }[perk] ?? 0, 190, 200, shape(perk === 'up' ? 'M186 196q34-20 20-62-12-34 6-42 20-6 22 14-12 2-6 24 14 60-26 78z' : 'M188 196q36-14 32-60-3-20-19-17-14 5-6 17 9 28-19 44z', navy));
      return {
        behind: [tail, arms === 'up' ? limb : '', both(ear), shape('M36 118q-6-46 22-68 62-26 124 0 28 22 22 68-2 74-84 74t-84-74z', navy),
          fine(line('M106 48v18M120 45v25M134 48v18')), opening(this.wood), fine(both(line('M196 134l26-6M196 145l26 5')))].join(''),
        front: [both(shape('M196 180l32 8-10 20-28-6z', '#e7b271')), shape('M44 178q76 14 152 0l-8 52q-68 10-136 0z', box), flat(shape('M108 186h24v48h-24z', '#f6dca6')), line('M44 178q76 14 152 0l-8 52q-68 10-136 0z'),
          fine(line('M64 222v-18M58 210l6-7 6 7M80 224v-18M74 212l6-7 6 7')), arms === 'up' ? '' : arms === 'down' ? both(round(176, 184, 14, 11, navy) + fine(line('M172 186v7M180 186v7'))) : limb].join(''),
      };
    },
  },
  dino: {
    wood: BIRCH,
    costume(mood, perk, arms) {
      const teal = '#1fb3a6', dark = '#0d7f86', light = '#8fe3d2', size = { up: 1.28, down: 0.72 }[perk] ?? 1, droop = perk === 'down' ? 22 : 0;
      const spikes = [[166, 8, 24], [202, 38, 52], [218, 84, 82], [214, 132, 108]].map(([x, y, turn]) => turned(x, y, turn + droop, `<g transform="scale(${size})">${shape('M-22 18Q-16-22 0-22T22 18z', YELLOW)}</g>`)).join('');
      const claw = fine(shape('M-3-8l17 2-13 9zM-3 4l16 8-17 3z', WHITE));
      const arm = {
        down: `${shape('M168 190q24-8 38 8 5 9-4 14-18 6-34-4z', teal)}${turned(203, 200, 20, claw)}`,
        up: `${shape('M168 200q24-6 32-42 10-12 22-2 6 40-44 58z', teal)}${turned(214, 152, -70, claw)}`,
        cheeks: `${shape('M176 212q28-14 16-52-10-10-22 0-4 26-14 40z', teal)}${turned(178, 160, -110, claw)}`,
      }[arms];
      return {
        behind: [spikes, shape('M66 220q-50 8-58-40 24 18 62 8z', teal), arms === 'cheeks' ? '' : both(arm),
          shape('M88 178q32-10 64 0 4 24 24 34-56 14-112 0 20-10 24-34z', light), shape('M62 208q58 17 116 0 11 3 11 12 0 11-12 12-57 9-114 0-12-1-12-12 0-9 11-12z', dark),
          shape('M36 142Q18 92 38 66 40 10 92 12q24-8 46 4 72 8 72 86 0 54-20 74-70 28-140 0-12-10-14-34z', teal),
          fine(line('M190 104q8 4 6 14M196 130q7 4 4 13M58 58q4-10 12-14')),
          googly(84, 36, 18, -1, mood, perk, dark), googly(140, 36, 18, 1, mood, perk, dark), flat(round(101, 66, 4, 5, INK) + round(123, 66, 4, 5, INK)),
          shape('M44 88q76-20 152 0 9 78-22 90-54 14-108 0-31-12-22-90z', this.wood)].join(''),
        // Paper teeth above and below, so the face looks out of the dinosaur's mouth.
        front: [fine(shape('M46 87q74-19 148 0l-12 15-13-18-12 14-13-17-12 15-12-16-12 16-12-15-13 17-12-14-13 18z', WHITE)),
          fine(shape('M46 186l14-15 11 17 12-13 12 17 12-13 13 15 13-15 12 13 12-17 12 13 11-17 14 15-12 13q-56 18-124 0z', WHITE)), arms === 'cheeks' ? both(arm) : ''].join(''),
        fang: true,
      };
    },
  },
  robot: {
    wood: CHERRY, room: 22, // for the spoon on top
    costume(mood, perk, arms) {
      const tin = '#dfe7f5', pan = '#a9b9d6', limb = limbs(arms, tin, this.wood), glow = { up: YELLOW, down: '#5b6b8f' }[perk] ?? RED;
      const spoon = tilted({ up: 10, down: -52 }[perk] ?? 0, 96, 38, line('M96 38V8') + round(96, -2, 17, 21, tin) + flat(round(91, -7, 5, 8, WHITE)));
      // The pan jumps when something great happens and slides down when it hurts.
      const lid = tilted({ up: 7, down: -5 }[perk] ?? 0, 60, 70, spoon + shape('M194 54h36q12 0 12 11t-12 11h-36z', INK) + shape('M44 36q76-16 152 0 12 28 6 54-82 18-164 0-4-28 6-54z', pan) + flat(shape('M57 46q14-5 27-6l-5 42q-13-1-24-4-3-18 2-32z', tin))
        + shape('M32 82q88 20 176 0l3 14q-91 21-182 0z', '#7f90b5'));
      return {
        behind: [arms === 'cheeks' ? '' : limb, shape('M74 172h92v44H74z', tin), base('#5b6b8f'), fine(line('M74 192h92') + round(146, 202, 7, 7, glow) + round(94, 202, 7, 7, perk === 'down' ? '#5b6b8f' : YELLOW)),
          shape('M120 60c56 0 80 28 80 66 0 44-30 62-80 62s-80-18-80-62c0-38 24-66 80-66z', this.wood), both(round(200, 132, 9, 15, pan))].join(''),
        front: [`<g transform="translate(0 ${perk === 'up' ? -12 : 0})">${lid}</g>`, arms === 'cheeks' ? limb : ''].join(''),
      };
    },
  },
};
// One paper tooth, in every mouth that is open wide enough to show it.
const FANG = fine(shape('M103 149l6 12 8-11z', WHITE));
const SHOWS_FANG = ['greedy', 'spark', 'win'];

export function drawFriend(face, mood) {
  const friend = FRIENDS[face], arms = HAS_ARMS_UP.includes(mood) ? 'up' : mood === 'shock' ? 'cheeks' : 'down';
  const { behind, front, fang } = friend.costume(mood, PERKS[mood], arms), inner = fang && SHOWS_FANG.includes(mood) ? FANG : '';
  const room = friend.room ?? 0, size = 240 + room;
  return `<svg viewBox="${-room / 2} ${-room} ${size} ${size}" class="friend" style="--face:${friend.wood}"><g class="costume">${behind}</g>${FEELINGS[mood]}<g class="costume">${inner}${front}</g>${AROUND[mood] ?? ''}</svg>`;
}

// Whoever is playing now, like the look that is worn. Pon has his own drawing, because he teaches too.
const PON = 'pon';
let picked = PON;
export const pickFriend = (face) => { picked = Object.hasOwn(FRIENDS, face ?? '') ? face : PON; };
export const isPon = () => picked === PON;
export const drawYou = (mood, options) => (isPon() ? drawFace(mood, options) : drawFriend(picked, mood));
