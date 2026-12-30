// The player's own figure in a game: the friend they picked, with every feeling. friend-costumes.js has the drawings, and
// player-faces.js puts them on a disc for the header and the lists. A friend keeps their colors in every look, so they are
// always the same person.
import { drawFace } from './cast.js';
import { FEELINGS, AROUND, PERKS, HAS_ARMS_UP } from './expressions.js';
import { COSTUMES } from './friend-costumes.js';

const armsOf = (mood) => (HAS_ARMS_UP.includes(mood) ? 'up' : mood === 'shock' ? 'cheeks' : 'down');
// Pon's hands are part of the shared shocked face. The friends have hands of their own.
const sharedFace = (mood) => (mood === 'shock' ? FEELINGS.shock.split('<path class="skin"')[0] : FEELINGS[mood]);
const layer = (parts) => `<g class="costume">${parts.join('')}</g>`;
export function drawFriend(face, mood) {
  const { wood, behind, head, front = [], over, tilt, place, size = '', whole = 1, face: own = sharedFace(mood) } = COSTUMES[face]({ mood, perk: PERKS[mood], arms: armsOf(mood) });
  const figure = `${layer(behind)}<g transform="${size} rotate(${tilt} 120 176)">${layer(head)}<g transform="${place}">${own}</g>${layer(front)}</g>${layer(over)}`;
  return `<svg viewBox="0 0 240 240" class="friend" style="--face:${wood}"><g transform="translate(120 228) scale(${whole}) translate(-120 -228)">${figure}</g>${AROUND[mood] ?? ''}</svg>`;
}

// Whoever is playing now, like the look that is worn. Pon has his own drawing, because he teaches too.
const PON = 'pon';
let picked = PON;
export const pickFriend = (face) => { picked = Object.hasOwn(COSTUMES, face ?? '') ? face : PON; };
export const isPon = () => picked === PON;
const PONS_WAY = { castled: 'cool' }; // where a friend has a moment of its own, Pon has sunglasses
export const drawYou = (mood, options) => (isPon() ? drawFace(PONS_WAY[mood] ?? mood, options) : drawFriend(picked, mood));
