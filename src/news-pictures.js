// The pictures beside what is new. A line in CHANGELOG.md names one of them: - [puzzles] One short sentence.
import { h } from './dom.js';
import { at } from './draw.js';
import { drawPon, drawFace } from './cast.js';
import { drawRival } from './rival.js';
import { tilePicture } from './tiles.js';

const CHARACTERS = ['coach', 'name', 'rival']; // only the comic looks can draw them
const inBox = (svg) => `<svg viewBox="0 0 100 100">${svg}</svg>`;
const DRAWINGS = {
  app: () => inBox(at('M8 14h62v72H8z', 'paper') + at('M16 22h46v52H16z', 'screen') + at('M58 36h32v54H58z', 'paper') + at('M64 44h20v34H64z', 'screen')),
  board: () => inBox(at('M12 12h76v76H12z', 'paper') + at('M12 12h38v38H12zM50 50h38v38H50z', 'screen')),
  coach: () => drawFace('proud', { isTeaching: true }),
  endings: () => tilePicture('endings'),
  look: () => inBox(at('M50 12c24 0 42 15 42 35 0 14-10 19-21 17-9-2-14 3-11 11 3 9-3 13-13 13C24 88 8 71 8 50s18-38 42-38z', 'paper')
    + at('M22 46a8 8 0 1 0 16 0 8 8 0 1 0-16 0', 'paint one') + at('M40 28a8 8 0 1 0 16 0 8 8 0 1 0-16 0', 'paint two') + at('M62 38a8 8 0 1 0 16 0 8 8 0 1 0-16 0', 'paint three')),
  name: () => `<svg viewBox="18 0 226 240">${drawPon('spark')}</svg>`,
  practice: () => tilePicture('mistakes'),
  progress: () => inBox(at('M10 12h80v76H10z', 'paper') + at('M20 72l18-20 16 10 26-36', 'line') + at('M73 26a7 7 0 1 0 14 0 7 7 0 1 0-14 0', 'paint one')),
  puzzles: () => tilePicture('daily'),
  rival: () => drawRival('challenging', 'smug'),
  sound: () => inBox(at('M12 38h18l24-22v68L30 62H12z', 'paper') + at('M66 36q10 14 0 28M78 24q20 26 0 52', 'line')),
};
export const NEWS_PICTURES = Object.keys(DRAWINGS);
export const drawNews = (name) => DRAWINGS[name]();
export function newsPicture(name) {
  const el = h('span', { class: `news-picture ${CHARACTERS.includes(name) ? 'character' : ''}`, 'aria-hidden': 'true' });
  el.innerHTML = drawNews(name);
  return el;
}
