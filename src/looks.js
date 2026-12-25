// The looks the app can wear. The colors and shapes of a look are in the stylesheets under [data-look], and what
// it does on the board is here. A new look needs a stylesheet, an entry in LOOKS and, if it moves differently, a scene.
import { MateScene, accent, slide, reducedMotion } from './drama.js';
import { ComicScene, comicAccent, comicSlide } from './comic-scene.js';
import { DEFAULT_LOOK } from './store.js';

const COMIC = { style: 'comic', Scene: ComicScene, slide: comicSlide, accent: comicAccent };
export const LOOKS = {
  comic: { name: 'Comic', note: 'Black, white and red', page: ['#fcfcfa', '#121212'], ...COMIC },
  sky: { name: 'Clear sky', note: 'Blue, with a yellow sun', page: ['#d3eeff', '#0f1b3d'], colors: 'sky', ...COMIC },
  festival: { name: 'Festival', note: 'Violet, pink and gold', page: ['#ffe0f0', '#1c0d36'], colors: 'festival', ...COMIC },
  forest: { name: 'Forest', note: 'Green, orange and wood', page: ['#e6f3c6', '#10261c'], colors: 'forest', ...COMIC },
  classic: { name: 'Classic', note: 'Soft, blue and quiet', style: 'classic', page: ['#cfe8f7', '#0f2434'], Scene: MateScene, slide },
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
export const playMate = (options) => new (current().Scene)(options);
export const slideIn = (board, svg, m) => { if (!reducedMotion()) current().slide(board, svg, m); };
export const playAccent = (board, kind, q) => accent(board, kind, q, current().accent);
