// The player's own figure in a game: the friend they picked, with every feeling. friend-costumes.js has the drawings, and
// player-faces.js puts them on a disc for the header and the lists. A friend keeps their colors in every look, so they are
// always the same person.
import { drawFace } from './cast.js';
import { FEELINGS, AROUND, PERKS, HAS_ARMS_UP } from './expressions.js';
import { COSTUMES } from './friend-costumes.js';
import { MOMENTS } from './friend-moments.js';

const armsOf = (mood) => (HAS_ARMS_UP.includes(mood) ? 'up' : mood === 'shock' ? 'cheeks' : 'down');
// Pon's hands are part of the shared shocked face. The friends have hands of their own.
const sharedFace = (mood) => (mood === 'shock' ? FEELINGS.shock.split('<path class="skin"')[0] : FEELINGS[mood]);
const layer = (parts) => `<g class="costume">${parts.join('')}</g>`;
// `mood` is a feeling, or a big moment that asks for more than a face.
export function drawFriend(face, mood) {
  const moment = MOMENTS[mood]?.[face] ?? { mood }, feeling = moment.mood;
  const { wood, behind, head, front = [], over, tilt, place, size = '', whole = 1, face: own = sharedFace(feeling) } = COSTUMES[face]({ mood: feeling, perk: PERKS[feeling], arms: armsOf(feeling) });
  const figure = `${layer(behind)}<g transform="${size} rotate(${tilt} 120 176)">${layer(head)}<g transform="${place}">${own}</g>${layer([moment.inside ?? '', ...front])}</g>${layer(over)}`;
  return `<svg viewBox="0 0 240 240" class="friend" style="--face:${wood}">${layer([moment.behind ?? ''])}<g transform="translate(120 ${228 + (moment.lift ?? 0)}) scale(${whole}) translate(-120 -228)">${figure}</g>${AROUND[feeling] ?? ''}${layer([moment.front ?? ''])}</svg>`;
}

// Whoever is playing now, like the look that is worn. Pon has his own drawing, because he teaches too.
const PON = 'pon';
let picked = PON;
export const pickFriend = (face) => { picked = Object.hasOwn(COSTUMES, face ?? '') ? face : PON; };
export const isPon = () => picked === PON;
function drawPonWith(mood, options) {
  const moment = MOMENTS[mood]?.[PON];
  if (!moment) return drawFace(mood === 'castled' ? 'cool' : mood, options); // safe behind a wall, he puts on sunglasses
  return drawFace(moment.mood, { ...options, ...moment.options }).replace('</defs>', `</defs>${layer([moment.behind ?? ''])}`).replace(/<\/svg>$/, `${layer([moment.front])}</svg>`);
}
export const drawYou = (mood, options) => (isPon() ? drawPonWith(mood, options) : drawFriend(picked, mood));
