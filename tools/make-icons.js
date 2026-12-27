// Draws the app icons in static/ from the coach's face. Run it after changing src/cast.js: node tools/make-icons.js
// Needs Playwright with Chromium, like the browser tests.
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { drawFace } from '../src/cast.js';

const { chromium } = createRequire(import.meta.url)('playwright');
const root = join(dirname(fileURLToPath(import.meta.url)), '..'), read = (name) => readFileSync(join(root, 'src', name), 'utf8');
// An iPhone set to dark icons takes the flat color behind the picture and makes it black (seen on an iPhone: only the
// sky blue #58b8f5 changed). So the rays fill the icon to its edges, and each is shaded from the middle outward.
const RAYS = 'repeating-conic-gradient(from 4deg at 50% 56%, rgb(255 255 255/.5) 0 7deg, transparent 7deg 20deg)';
const SUN = 'radial-gradient(circle at 50% 56%, #ffe169 25%, #ffc91f 58%, #ff9d1c 100%)';
// [file, size, how much of the icon the face fills]. A maskable icon can lose its edges, so its face is smaller.
const ICONS = [['icon-180', 180, 1.02], ['icon-192', 192, 1.02], ['icon-512', 512, 1.02], ['icon-maskable-512', 512, 0.68]];

const browser = await chromium.launch(), page = await browser.newPage();
await page.setContent(`<!doctype html><html data-look="comic" data-colors="sky"><style>${read('comic.css')}${read('comic-colors.css')}
:root[data-look=comic][data-colors]{color-scheme:light;
  body{margin:0;width:100vw;height:100vh;overflow:hidden;position:relative;background:${RAYS},${SUN}}
  .cast{position:absolute;left:50%;bottom:0;width:calc(var(--fill)*100vw);height:calc(var(--fill)*100vw);margin:0;transform:translateX(-50%);container-type:normal}
  .cast::before,.cast::after,.tail{display:none}
  .cast svg{animation:none;position:absolute;right:auto;left:-1%;bottom:-3%;width:100%;height:100%;filter:none}
}</style><body><div class="cast">${drawFace('calm')}</div></body></html>`);
for (const [name, size, fill] of ICONS) {
  await page.setViewportSize({ width: size, height: size });
  await page.evaluate((value) => document.body.style.setProperty('--fill', value), fill);
  await page.screenshot({ path: join(process.argv[2] ?? join(root, 'static'), `${name}.png`) });
}
await browser.close();
