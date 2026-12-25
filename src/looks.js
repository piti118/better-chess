// The looks the app can wear. The colors and shapes of a look are in the stylesheets under [data-look], and what
// it does on the board is here. A new look needs a stylesheet, an entry in LOOKS and, if it moves differently, a scene.
import { MateScene, accent, slide, reducedMotion } from './drama.js';
import { ComicScene, comicAccent, comicSlide } from './comic-scene.js';
import { DEFAULT_LOOK } from './store.js';

export const LOOKS = {
  comic: { name: 'Comic', note: 'Ink, balloons and big moments', page: ['#fcfcfa', '#121212'], Scene: ComicScene, slide: comicSlide, accent: comicAccent },
  classic: { name: 'Classic', note: 'Soft, blue and quiet', page: ['#cfe8f7', '#0f2434'], Scene: MateScene, slide },
};
const current = () => LOOKS[document.documentElement.dataset.look] ?? LOOKS[DEFAULT_LOOK];

export function wearLook(name) {
  document.documentElement.dataset.look = name;
  document.querySelectorAll('meta[name=theme-color]').forEach((meta, i) => { meta.content = LOOKS[name].page[i]; });
}
export const playMate = (options) => new (current().Scene)(options);
export const slideIn = (board, svg, m) => { if (!reducedMotion()) current().slide(board, svg, m); };
export const playAccent = (board, kind, q) => accent(board, kind, q, current().accent);
