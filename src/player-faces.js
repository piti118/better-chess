// The faces people pick for themselves: Pon, who is everyone's first face, and his friends. They are pawns too, and each is
// dressed as what they would like to be, in what they found around the house. A face keeps its colors in every look, so it
// is always the same person. The keys are saved with the players, so they never change.
import { drawPon } from './cast.js';
import { drawFriend } from './friends.js';

const FACES = {
  pon: { name: 'Pon', story: 'Pon is a brave horse, for about four seconds at a time.', back: '#ffd84a' },
  fox: { name: 'Zuzu', story: 'Zuzu is a sly fox. The tail gives everything away.', back: '#bfe6ff' },
  frog: { name: 'Blub', story: 'Blub is a frog who can\'t swim. Yet.', back: '#ffe08a' },
  owl: { name: 'Nod', story: 'Nod is an owl who sleeps at night. And all day.', back: '#ffcf9f' },
  bear: { name: 'Knot', story: 'Knot is a very big bear. Somewhere in there.', back: '#c9f0c4' },
  bunny: { name: 'Peg', story: 'Peg is a bunny with a pair of socks for ears. One never stays up.', back: '#ffe27a' },
  cat: { name: 'Boxy', story: 'Boxy is a cat. Boxy has a box. Boxy is not coming out.', back: '#ffc4cd' },
  dino: { name: 'Gao', story: 'Gao is a huge dinosaur. Gao says sorry after every roar.', back: '#ffd3ec' },
  robot: { name: 'Clonk', story: 'Clonk is a robot from the kitchen. Dinner is late.', back: '#ffe48a' },
};

// The drawings take their colors from the look that is worn. On a disc they always have the ones of the first look.
const INK = '#14213d', SKIN = '#fff0d8';
const FILL = { suit: '#f6f9ff', skin: SKIN, muzzle: '#c6dcf2', scarf: '#1767d6', base: '#ffc91f', mane: '#ff8a1f', teeth: '#fff', drop: '#8fdcff', paper: '#fff', mouth: INK };
const BARE = { fill: INK, shine: '#fff', cheek: '#ff9d9d' }; // without an outline
function paint(svg, skin) {
  return svg.replace(/<g class="lid">.*?<\/g>/g, '').replace(/class="(\w+)"/g, (kept, kind) => {
    if (kind === 'cover') return `style="fill:${skin};stroke:none"`;
    if (kind in FILL) return `fill="${FILL[kind]}"`;
    if (kind in BARE) return `style="fill:${BARE[kind]};stroke:none"`;
    if (kind === 'stitch') return 'style="fill:none;stroke:#fff;stroke-width:4"';
    return ['thick', 'line'].includes(kind) ? 'class="stroke-only"' : kept;
  });
}
const picture = (face) => (face === 'pon' ? paint(drawPon('calm'), SKIN) : paint(drawFriend(face, 'calm'), drawFriend(face, 'calm').match(/--face:(#\w+)/)[1]));

export const FACE_NAMES = Object.keys(FACES);
export const faceName = (face) => FACES[face].name;
export const faceColor = (face) => FACES[face].back;
export const faceStory = (face) => FACES[face].story;
// The ears stand out over the edge of the disc, so a friend can be told by the outline.
export const drawPlayer = (face) => `<svg viewBox="0 0 240 240" aria-hidden="true"><circle class="disc" cx="120" cy="134" r="102" fill="${FACES[face].back}"/><g transform="translate(10 20) scale(.92)">${picture(face)}</g></svg>`;
