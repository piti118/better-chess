// Draws the app icons in static/ from the coach's face. Run it after changing src/cast.js: node tools/make-icons.js
// Needs Playwright with Chromium, like the browser tests.
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { drawFace } from '../src/cast.js';

const { chromium } = createRequire(import.meta.url)('playwright');
const root = join(dirname(fileURLToPath(import.meta.url)), '..'), read = (name) => readFileSync(join(root, 'src', name), 'utf8');
// An iPhone set to dark icons takes the one color that fills most of the background and makes it black (seen on an
// iPhone: only #58b8f5 changed). So the sky is a shade without one main color, and the sun is there so that
// the icon also looks right on black.
const SKY = 'radial-gradient(circle at 50% 56%, #a9e0ff 30%, #4aaef2 62%, #1f7fd6 100%)';
const SUN = 'repeating-conic-gradient(from 4deg at 50% 50%, #ffdc5e 0 7deg, #ffc91f 7deg 20deg)';
// [file, size, how much of the icon the face fills]. A maskable icon can lose its edges, so its face is smaller.
const ICONS = [['icon-180', 180, 0.95], ['icon-192', 192, 0.95], ['icon-512', 512, 0.95], ['icon-maskable-512', 512, 0.68]];

const browser = await chromium.launch(), page = await browser.newPage();
await page.setContent(`<!doctype html><html data-look="comic" data-colors="sky"><style>${read('comic.css')}${read('comic-colors.css')}
:root[data-look=comic][data-colors]{color-scheme:light;
  body{margin:0;width:100vw;height:100vh;overflow:hidden;position:relative;background:${SKY}}
  .sun{position:absolute;left:50%;top:calc(100vw - var(--fill)*47vw);width:calc(var(--fill)*88vw);aspect-ratio:1;border-radius:50%;transform:translate(-50%,-50%);background:${SUN};border:calc(var(--fill)*2.1vw) solid var(--pen);box-sizing:border-box}
  .cast{position:absolute;left:50%;bottom:0;width:calc(var(--fill)*100vw);height:calc(var(--fill)*100vw);margin:0;transform:translateX(-50%);container-type:normal}
  .cast::before,.cast::after,.tail{display:none}
  .cast svg{animation:none;position:absolute;right:auto;left:-1%;bottom:-3%;width:100%;height:100%;filter:none}
}</style><body><div class="sun"></div><div class="cast">${drawFace('calm')}</div></body></html>`);
for (const [name, size, fill] of ICONS) {
  await page.setViewportSize({ width: size, height: size });
  await page.evaluate((value) => document.body.style.setProperty('--fill', value), fill);
  await page.screenshot({ path: join(process.argv[2] ?? join(root, 'static'), `${name}.png`) });
}
await browser.close();
