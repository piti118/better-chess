// The faces people pick for themselves: Pon, who is everyone's first face, and his friends. They are pawns too, each of another wood, and each is dressed as
// what they would like to be, in what they found around the house. A face keeps its colors in every look, so it is
// always the same person. The keys are saved with the players, so they never change.
import { both } from './draw.js';
import { drawPon } from './cast.js';

const INK = '#14213d', WHITE = '#fff', RED = '#f04438', YELLOW = '#ffc91f', BLUE = '#2f7de1';
const BIRCH = '#fff0d8', MAPLE = '#fbd7a6', CHERRY = '#e0a072', WALNUT = '#a86c47';

const shape = (d, fill) => `<path fill="${fill}" d="${d}"/>`;
const round = (x, y, rx, ry, fill) => `<ellipse fill="${fill}" cx="${x}" cy="${y}" rx="${rx}" ry="${ry}"/>`;
const line = (d) => `<path class="stroke-only" d="${d}"/>`;
const fine = (svg) => `<g class="fine">${svg}</g>`;
const flat = (svg) => `<g class="flat">${svg}</g>`;

const LEFT = 94, RIGHT = 146;
const eyes = (draw) => draw(LEFT) + draw(RIGHT);
const dot = (x, y, r = 8.5) => flat(round(x, y, r, r * 1.35, INK) + round(x - r * 0.35, y - r * 0.6, r * 0.42, r * 0.42, WHITE));
const cheeks = (y, color = '#ff9d9d', x = 74) => flat(both(round(x, y, 11, 7, color)));
const body = (fill) => shape('M88 178q32-10 64 0 4 24 24 34-56 14-112 0 20-10 24-34z', fill);
const base = (fill) => shape('M62 208q58 17 116 0 11 3 11 12 0 11-12 12-57 9-114 0-12-1-12-12 0-9 11-12z', fill);
const opening = (wood) => shape('M120 90c41 0 65 16 65 45 0 31-25 45-65 45s-65-14-65-45c0-29 24-45 65-45z', wood);

// Pon changes his costume with the look, but not here. The words in his drawing become the colors of the first look.
const PAINT = { suit: '#f6f9ff', skin: BIRCH, muzzle: '#c6dcf2', scarf: '#1767d6', base: YELLOW, mane: '#ff8a1f' }, PLAIN = { fill: INK, shine: WHITE, cheek: '#ff9d9d' };
const paint = (svg) => svg.replace(/<g class="lid">.*?<\/g>/g, '').replace(/class="(\w+)"/g, (_, kind) => (kind in PAINT ? `fill="${PAINT[kind]}"`
  : kind in PLAIN ? `style="fill:${PLAIN[kind]};stroke:none"` : kind === 'stitch' ? 'style="fill:none;stroke:#fff;stroke-width:4"' : 'class="stroke-only"'));

const FACES = {
  pon: { name: 'Pon', story: 'Pon is a brave horse, for about four seconds at a time.', back: '#ffd84a', draw: () => [paint(drawPon('calm'))] },
  // An orange paper bag with the ears cut out of it. The tail is a feather duster.
  fox: { name: 'Zuzu', story: 'Zuzu is a sly fox in a paper bag. The tail is for dusting.', back: '#bfe6ff', draw: () => [
    shape('M168 214q50 4 48-34 24-24 8-62-10 12-20 10-4 14-18 18 2 14-10 22 0 14-8 46z', '#ff8a2a'), shape('M224 118q-10 12-20 10-3 9-9 13 14 3 18 11 10 0 15 8 6-20-4-42z', WHITE),
    body('#ffb066'), base('#c5502a'),
    shape('M44 186L36 74 34 12l44 34 12-10 14 12 16-12 16 12 14-12 12 10 44-34-2 62-8 112q-76 16-152 0z', '#ff8a2a'),
    fine(both(shape('M48 36l1 32 17-16z', INK)) + line('M52 90l-4 60M188 88l4 40')),
    opening(MAPLE), fine(shape('M150 56l34-10 6 18-34 10z', '#fff3b8')), flat(round(120, 72, 10, 7, INK)), fine(both(line('M100 70L78 66M100 77l-20 4'))),
    cheeks(156), eyes((x) => flat(round(x, 134, 16, 13, WHITE) + round(x + 7, 135, 6.5, 8, INK))), line('M78 126h32M130 126h32M132 106q14-9 28 1'), line('M104 157q20 10 34-7'),
  ] },
  // Ping-pong balls for eyes, and one has come loose. The ring is there because this frog can't swim.
  frog: { name: 'Blub', story: 'Blub is a frog who can\'t swim. Yet.', back: '#ffe08a', draw: () => [
    body('#8ed14b'), base('#2f8f4e'),
    shape('M120 34c54 0 84 28 84 74 0 50-32 74-84 74s-84-24-84-74c0-46 30-74 84-74z', '#7ccb3f'),
    round(76, 38, 28, 28, WHITE), flat(round(82, 40, 11, 12, INK) + round(78, 35, 4, 4, WHITE)),
    fine(line('M160 46q46-6 50 58')), round(210, 124, 26, 26, WHITE), flat(round(214, 135, 10, 11, INK) + round(210, 131, 4, 4, WHITE)), fine(line('M152 40l14 12M166 38l-12 16')),
    opening(CHERRY), cheeks(150, '#f0705f'), eyes((x) => line(`M${x - 12} 130q12 11 24 0`)), line('M88 150q32 18 64 0'), shape('M122 158q-3 21 9 22 13-1 9-26-8 4-18 4z', '#ff6f7d'),
    shape('M120 176c50 0 82 9 82 25s-32 27-82 27-82-11-82-27 32-25 82-25z', RED), flat(both(shape('M60 183l22-5 6 22-18 22q-26-6-29-18z', WHITE))), shape('M112 176h20l2 52h-24z', WHITE),
    line('M120 176c50 0 82 9 82 25s-32 27-82 27-82-11-82-27 32-25 82-25z'),
  ] },
  // The costume is wide awake and the one inside it is not.
  owl: { name: 'Nod', story: 'Nod is an owl who sleeps at night. And all day.', back: '#ffcf9f', draw: () => [
    base('#f2a21b'),
    shape('M34 14q24 18 44 20 42-12 84 0 20-2 44-20 2 34-8 54 16 32 20 82 4 36-12 58-14-10-26 4-14-12-28 2-16-12-32 0-16-12-32 0-14-14-28-2-12-14-26-4-16-22-12-58 4-50 20-82-10-20-8-54z', '#7d5bd0'),
    fine(shape('M30 156l30 4-2 32-32-4z', '#ffd35c') + shape('M184 164l28-8 6 30-30 6z', '#f58fb8') + line('M36 170l16 2M192 176l18-4')),
    round(82, 62, 33, 33, BIRCH), round(156, 62, 28, 28, '#bfeee4'), flat(round(84, 64, 15, 16, INK) + round(78, 57, 6, 6, WHITE) + round(152, 64, 11, 12, INK) + round(148, 58, 4.5, 4.5, WHITE)),
    opening(BIRCH), shape('M108 82h28q-2 18-14 26-12-8-14-26z', YELLOW),
    cheeks(156), eyes((x) => line(`M${x - 13} 137q13 10 26 0`)), flat(round(118, 162, 7, 5, INK)), round(148, 162, 17, 17, '#c9efff'), flat(round(142, 156, 4.5, 4.5, WHITE)),
  ] },
  // Everything about the coat is big, except who is in it.
  bear: { name: 'Knot', story: 'Knot is a very big bear. Please don\'t pull the thread.', back: '#c9f0c4', draw: () => [
    base('#6b3d22'),
    round(50, 44, 30, 30, '#b9713c') + round(50, 46, 13, 13, '#f3bd84'), round(190, 44, 30, 30, '#b9713c') + round(190, 46, 13, 13, '#f3bd84'),
    shape('M120 18q18-8 32 6 20-2 28 16 20 4 22 24 16 12 10 32 14 16 4 34 10 18-4 34 4 20-14 30-2 20-22 24-14 14-32 6-24 10-48 0-18 8-32-6-20-4-22-24-18-10-14-30-14-16-4-34-10-18 4-34-6-20 10-32 2-20 22-24 8-18 28-16 14-14 32-6z', '#b9713c'),
    fine(line('M58 88l9 9 9-9M50 128l9 9 9-9M172 88l9 9 9-9M176 128l9 9 9-9M66 178l9 9 9-9M112 188l9 9 9-9M158 178l9 9 9-9M100 40l9 9 9-9M126 40l9 9 9-9')),
    shape('M120 80c34 0 54 14 54 38 0 25-20 44-54 44s-54-19-54-44c0-24 20-38 54-38z', WALNUT),
    flat(both(round(82, 134, 9, 6, '#e8785f'))), flat([100, 140].map((x) => round(x, 119, 12, 15, INK) + round(x - 4, 112, 5, 5, WHITE) + round(x + 4, 125, 2.5, 2.5, WHITE)).join('')), line('M86 100l14-4M154 100l-14-4M112 145q4-5 8 0t8 0'),
    shape('M146 172l28-8 14 42-30 10z', YELLOW), fine(line('M190 206q14 22 20-2')), round(218, 196, 21, 21, YELLOW), fine(line('M202 188q18 0 30 20M208 178q18 4 26 18')),
    shape('M62 154q58 18 116 0 12 13 0 29-58 18-116 0-12-16 0-29z', YELLOW), fine(line('M76 166l7 9M94 170l6 9M112 172l5 9M131 172l-2 9M150 169l-4 9')),
  ] },
  // Two socks that don't match. The peg keeps one of them up, more or less.
  bunny: { name: 'Peg', story: 'Peg is a bunny with two left socks for ears.', back: '#ffd23f', draw: () => [
    body('#dff4ff'), base('#e8488a'),
    shape('M64 66Q46-2 74-10q34-6 36 66z', WHITE), flat(shape('M56 16l49-8 3 15-50 9zM61 45l49-9 1 13-46 12z', '#ff5f9e') + shape('M62-3Q74-14 92-6l4 4-39 10q1-7 5-11z', '#ff5f9e')), line('M64 66Q46-2 74-10q34-6 36 66z'),
    shape('M134 60Q126-10 166-10q42 0 60 54 14 36 8 58-6 14-22 8-12-8-16-36-8-26-20-30-8 6-6 22z', BLUE), flat(round(152, 24, 5, 5, WHITE) + round(174, 18, 5, 5, WHITE) + round(190, 42, 5, 5, WHITE) + round(212, 66, 5, 5, WHITE) + round(222, 92, 5, 5, WHITE) + round(150, 46, 5, 5, WHITE)),
    shape('M120 42c52 0 82 24 82 68 0 49-32 72-82 72s-82-23-82-72c0-44 30-68 82-68z', '#bfe9ff'),
    fine(shape('M88 58l30-7 4 16-30 7z', '#ffd9ae') + line('M103 58v4')), fine(shape('M160-22l12-2 6 48-14 2zM174-24l12 0-4 48-10 1z', '#eebf7d') + line('M164-2l20-2')),
    opening(BIRCH), cheeks(154), eyes((x) => dot(x, 130, 10)), line('M80 108l14-6M160 108l-14-6'), shape('M98 146q22 9 44 0 0 27-22 27t-22-27z', '#8e1f3f'), fine(shape('M109 149h11v14h-11zM120 149h11v14h-11z', WHITE)),
  ] },
  // Found a box, and that was that.
  cat: { name: 'Boxy', story: 'Boxy is a cat. Boxy has a box. Boxy is not coming out.', back: '#ffb9c4', draw: () => [
    `<g>${line('M196 176q34-10 24-50-4-18-18-12')}</g>`, shape('M190 186q38-14 34-58-3-20-19-17-14 5-6 17 9 28-21 42z', '#3f4a78'),
    shape('M38 116L32 22q30 8 52 32 36-10 72 0 9-11 20-18l4 14 14-8q8-10 14-14l-6 88q-2 60-82 60t-82-60z', '#3f4a78'), fine(shape('M48 60l-2-20q12 6 22 18z', '#ff9db0') + line('M108 58v18M120 56v24M132 58v18')),
    shape('M120 84c42 0 65 16 65 44 0 32-25 46-65 46s-65-14-65-46c0-28 23-44 65-44z', MAPLE),
    cheeks(148), eyes((x) => flat(round(x, 124, 17, 16, WHITE) + round(x, 128, 6, 9, INK)) + flat(shape(`M${x - 20} 104h40v17h-40z`, MAPLE))), line('M76 121h36M128 121h36'), line('M111 148q9-7 18 0'), fine(both(line('M62 136l-26-6M62 146l-26 4'))),
    shape('M44 164l-34 12 12 20 30-8zM196 164l34 12-12 20-30-8z', '#e7b271'), shape('M42 164q78 14 156 0l-8 66q-70 10-140 0z', '#d3924f'), flat(shape('M108 172h24v60h-24z', '#f6dca6')), line('M42 164q78 14 156 0l-8 66q-70 10-140 0z'), fine(line('M62 214v-18M56 202l6-7 6 7M78 214v-18M72 202l6-7 6 7')),
  ] },
  // The loudest roar of all of them, followed by an apology.
  dino: { name: 'Gao', story: 'Gao is a huge dinosaur. Gao says sorry after every roar.', back: '#ffd3ec', draw: () => [
    [[166, 6, 24], [202, 38, 52], [218, 84, 82], [214, 134, 108]].map(([x, y, turn]) => `<g transform="translate(${x} ${y}) rotate(${turn})">${shape('M-22 18Q-16-20 0-20T22 18z', YELLOW)}</g>`).join(''),
    body('#8fe3d2'), base('#0d7f86'),
    shape('M36 142Q18 92 38 66 40 10 92 12q24-8 46 4 72 8 72 86 0 50-20 66-70 28-140 0-12-8-14-26z', '#1fb3a6'),
    round(84, 36, 17, 17, WHITE) + round(140, 36, 17, 17, WHITE), flat(round(80, 38, 7, 8, INK) + round(144, 38, 7, 8, INK) + round(100, 66, 4, 5, INK) + round(122, 66, 4, 5, INK)),
    shape('M44 88q76-20 152 0 8 74-22 84-54 16-108 0-30-10-22-84z', BIRCH), fine(shape('M46 87q74-19 148 0l-12 17-13-20-12 16-13-19-12 17-12-18-12 18-12-17-13 19-12-16-13 20z', WHITE)),
    cheeks(152, '#ff9d9d', 70), eyes((x) => dot(x, 128)), line('M78 107l24 9M162 107l-24 9'), shape('M94 148q26-12 52 0 2 32-26 32t-26-32z', '#8e1f3f'), fine(shape('M103 146l6 13 7-15z', WHITE)), flat(round(121, 171, 13, 6, '#ff6f7d')), shape('M173 128q12 17 0 24-12-7 0-24z', '#8fdcff'),
    fine(shape('M48 172l12-14 11 18 12-14 12 18 12-14 13 16 13-16 12 14 12-18 12 14 11-18 12 14-10 14q-56 18-114 0z', WHITE)),
  ] },
  // A saucepan, a spoon and a tin can. It rattles, so nobody is ever surprised.
  robot: { name: 'Clonk', story: 'Clonk is a robot from the kitchen. Dinner is late.', back: '#ffe48a', draw: () => [
    line('M96 34V6'), round(96, -2, 17, 21, '#dfe7f5'), flat(round(91, -7, 5, 8, WHITE)),
    shape('M74 172h92v44H74z', '#dfe7f5'), base('#5b6b8f'), fine(line('M74 184h92') + round(146, 200, 8, 8, RED) + round(94, 200, 8, 8, YELLOW)),
    shape('M120 66c52 0 74 26 74 60 0 40-28 56-74 56s-74-16-74-56c0-34 22-60 74-60z', CHERRY),
    shape('M196 50h38q12 0 12 11t-12 11h-38z', INK), shape('M46 34q74-16 148 0 10 28 6 60-80 18-160 0-4-32 6-60z', '#a9b9d6'), flat(shape('M58 44q14-5 26-6l-4 48q-13-1-24-4-3-20 2-38z', '#dfe7f5')), shape('M34 86q86 20 172 0l3 15q-89 22-178 0z', '#7f90b5'),
    cheeks(160, '#f0705f', 66), line('M50 128l18 2M172 130l18-2M113 130h10'), round(90, 132, 23, 23, '#d6fbff'), round(145, 132, 20, 20, '#d6fbff'), dot(92, 133, 8), dot(143, 133, 7),
    shape('M100 160h40q0 15-20 15t-20-15z', WHITE), fine(line('M113 161v12M127 161v12')),
  ] },
};

export const FACE_NAMES = Object.keys(FACES);
export const faceName = (face) => FACES[face].name;
export const faceStory = (face) => FACES[face].story;
// The ears stand out over the edge of the disc, so a friend can be told by the outline.
export const drawPlayer = (face) => `<svg viewBox="0 0 240 240" aria-hidden="true"><circle class="disc" cx="120" cy="134" r="102" fill="${FACES[face].back}"/><g transform="translate(10 20) scale(.92)">${FACES[face].draw().join('')}</g></svg>`;
