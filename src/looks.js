// The looks the app can wear. The colors and shapes of a look are in the stylesheets under [data-look], and what
// it does on the board is here. A new look needs a stylesheet, an entry in LOOKS and, if it moves differently, a scene.
import { MateScene, CastleScene, QueenScene, PromotionScene, PassingScene, accent, slide, reducedMotion } from './drama.js';
import { ComicScene, comicAccent, comicCutIn, comicSlide } from './comic-scene.js';
import { ComicCastle, ComicQueen, ComicPromotion, ComicPassing } from './comic-moments.js';
import { BattleScene } from './battle.js';
import { COMIC_SOUNDS } from './comic-sounds.js';
import { CLASSIC_SOUNDS } from './sound.js';
import { DEFAULT_LOOK } from './store.js';

const COMIC = { style: 'comic', sounds: COMIC_SOUNDS, scenes: { mate: ComicScene, castle: ComicCastle, queen: ComicQueen, promotion: ComicPromotion, passing: ComicPassing }, slide: comicSlide, accent: comicAccent, cutIn: comicCutIn, hasCharacters: true };
export const LOOKS = {
  sky: { name: 'Clear sky', swatch: '#58b8f5', page: ['#d3eeff', '#0f1b3d'], colors: 'sky', ...COMIC },
  festival: { name: 'Festival', swatch: '#a987ea', page: ['#ffe0f0', '#1c0d36'], colors: 'festival', ...COMIC },
  forest: { name: 'Forest', swatch: '#7dc46a', page: ['#e6f3c6', '#10261c'], colors: 'forest', ...COMIC },
  ink: { name: 'Ink', swatch: '#ffffff', page: ['#fcfcfa', '#121212'], ...COMIC },
  classic: { name: 'Classic', swatch: '#a9c4d6', style: 'classic', sounds: CLASSIC_SOUNDS, page: ['#cfe8f7', '#0f2434'], scenes: { mate: MateScene, castle: CastleScene, queen: QueenScene, promotion: PromotionScene, passing: PassingScene }, slide },
};
let worn = LOOKS[DEFAULT_LOOK];
const current = () => worn;

export function wearLook(name) {
  worn = LOOKS[name];
  const { dataset } = document.documentElement;
  dataset.look = worn.style;
  if (worn.colors) dataset.colors = worn.colors; else delete dataset.colors;
  document.querySelectorAll('meta[name=theme-color]').forEach((meta, i) => { meta.content = worn.page[i]; });
}
export const hasCharacters = () => Boolean(current().hasCharacters);
// kind: mate, castle, queen, promotion, passing or battle, which is the same page in every look.
export const playScene = (kind, options) => new (kind === 'battle' ? BattleScene : current().scenes[kind])(options);
export const lookSounds = () => current().sounds;
// The square comes to the front on the way, or the squares drawn after it would hide the piece.
export function slideIn(board, svg, m) {
  if (reducedMotion()) return;
  current().slide(board, svg, m);
  const { classList } = svg.parentElement;
  classList.add('sliding');
  Promise.allSettled(svg.getAnimations().map((x) => x.finished)).then(() => classList.remove('sliding'));
}
// A close-up of the rival, for looks that have one.
export const playCutIn = (board, face, q) => { if (!reducedMotion()) current().cutIn?.(board, face, q); };
export const playAccent = (board, kind, q) => accent(board, kind, q, current().accent);
