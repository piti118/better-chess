// Opens every screen at laptop, large and phone window sizes, upright and sideways, and looks for text, badges or focus rings that are
// cut off, and for missing space at the edges. Then looks for text and icons that are hard to read, in every look, by
// day and by night. Needs Playwright with Chromium.
// Usage: node tests/e2e/layout.js [look, sky by default] [folder for screenshots]
import { LOOKS } from '../../src/looks.js';
import { giveUpOnSet } from './daily-set.js';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { once } from 'node:events';
import { server } from '../../tools/serve.js';

const { chromium } = createRequire(import.meta.url)('playwright');
const here = dirname(fileURLToPath(import.meta.url)), [,, wanted = 'sky', shots] = process.argv;
const APP = pathToFileURL(join(here, '..', '..', 'dist', 'better-chess.html')).href;
const PGN = readFileSync(join(here, 'offline.js'), 'utf8').match(/^const PGN = '(.*)';$/m)[1].replaceAll('\\n', '\n');
const SIZES = [[1440, 900], [1024, 700], [1280, 640], [1512, 860], [1920, 1080], [2560, 1300], [1100, 1000], [820, 1100], [390, 700], [320, 568],
  // Phones held sideways. What comes third is the room that the phone keeps for its camera, its clock and the line to swipe up from.
  ...[[932, 430, 59], [844, 390, 47], [740, 320, 47]].map(([width, height, side]) => [width, height, { left: side, right: side, bottom: 21 }]), [667, 375], [568, 320],
  // Tablets: upright, sideways, and half of the screen.
  ...[[820, 1180], [1180, 820], [744, 1133], [1024, 1366], [590, 820]].map(([width, height]) => [width, height, { top: 24, bottom: 20 }]),
  // The iPhone Duo folded, folded and turned, and unfolded with either side up. Sizes from https://individuation.dev/guides/iphone-duo-screen-sizes/
  [466, 678, { right: 84, bottom: 34 }], [678, 466, { left: 84, bottom: 34 }], [951, 669, { right: 84, bottom: 34 }], [669, 951, { top: 82, bottom: 34 }]];
const ALL_LOOKS = Object.entries(LOOKS).map(([name, { style, colors }]) => ({ name, style, colors }));
const READ_SIZES = [[1440, 900], [390, 700]];
const SHOT_SIZES = ['1440x900', '1024x700', '2560x1300', '844x390', '667x375', '1180x820', '820x1180', '951x669', '669x951', '466x678'];
const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
// Reported by a player: this reason did not fit on the phone, and its last line was cut off behind the buttons.
const LONG_REASON = 'rnb1kbnr/pppp3p/5qP1/4p2Q/8/8/PPPP1PPP/RNB1KBNR w KQkq - 0 5';
const QUEEN_OUT = 'rnbqkb1r/pppp1ppp/5n2/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 3';

// Runs in the page. Returns a line of text for everything that is cut off.
function findClipped() {
  const RING = 5, EDGE = 8, found = new Set(), name = (el) => `${el.tagName.toLowerCase()}.${el.className?.baseVal ?? el.className}`;
  const root = document.querySelector('dialog[open]') ?? document.body;
  // The box an element's content is cut to: inside the border, and inside the rounded corners.
  const cutters = (el) => {
    const list = [];
    for (let a = el; a && a !== document.documentElement; a = a.parentElement) {
      const s = getComputedStyle(a);
      if (a !== document.body && s.overflowX !== 'visible') list.push({ a, cutsDown: s.overflowY !== 'visible' && a.id !== 'app', /* the words scroll inside it */ r: a.getBoundingClientRect(), radius: parseFloat(s.borderTopLeftRadius) || 0 });
      if (s.position === 'fixed') break;
    }
    return list;
  };
  const check = (rect, el, what) => {
    for (const { a, cutsDown, r, radius } of cutters(el)) {
      if (rect.bottom <= r.top || rect.top >= r.bottom) continue; // scrolled away, which is fine
      if (rect.left < r.left - 0.5 || rect.right > r.left + a.clientLeft + a.clientWidth + 0.5) found.add(`${what} is cut at the side by ${name(a)}`);
      if (!cutsDown) continue;
      if (!a.scrollTop && rect.top < r.top - 0.5) found.add(`${what} is cut at the top by ${name(a)}`);
      if (a.scrollTop + a.clientHeight >= a.scrollHeight - 1 && rect.bottom > r.bottom + 0.5) found.add(`${what} is cut at the bottom by ${name(a)}`);
      for (const [x, y, sx, sy] of [[rect.left, rect.top, 1, 1], [rect.right, rect.top, -1, 1], [rect.left, rect.bottom, 1, -1], [rect.right, rect.bottom, -1, -1]]) {
        const dx = radius - (sx > 0 ? x - r.left : r.right - x), dy = radius - (sy > 0 ? y - r.top : r.bottom - y);
        if (dy > radius) continue;
        if (dx > 0 && dy > 0 && Math.hypot(dx, dy) > radius + 0.5) found.add(`${what} is cut by the round corner of ${name(a)}`);
      }
    }
  };
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const el = node.parentElement, text = node.textContent.trim();
    if (!text || !el.checkVisibility({ visibilityProperty: true }) || el.closest('.sr, script, style, .labels, svg, textarea')) continue;
    const range = document.createRange(); range.selectNodeContents(node);
    for (const r of range.getClientRects()) {
      if (r.width < 1) continue;
      // Text that ends in dots takes no more room than its box, but the range measures all of it.
      const isShort = getComputedStyle(el).textOverflow === 'ellipsis', trim = r.height * 0.15, rect = { left: r.left, right: isShort ? Math.min(r.right, el.getBoundingClientRect().right) : r.right, top: r.top + trim, bottom: r.bottom - trim }, what = `"${text.slice(0, 40)}"`;
      if (!isShort) check(rect, el, what);
      if (rect.left < EDGE || rect.right > innerWidth - EDGE) found.add(`${what} touches the edge of the window`);
      const box = el.closest('button, .badge, .btn')?.getBoundingClientRect();
      if (box && (rect.left < box.left - 0.5 || rect.right > box.right + 0.5 || rect.top < box.top - 0.5 || rect.bottom > box.bottom + 0.5)) found.add(`${what} spills out of its button or badge`);
      const board = document.querySelector('.board')?.getBoundingClientRect();
      if (board?.width && el.closest('.panel') && root === document.body && rect.top < board.bottom && rect.bottom > board.top && rect.left < board.right + 12) found.add(`${what} is too close to the board`);
    }
  }
  // The outline around the control in use, for people who play with a keyboard.
  for (const el of root.querySelectorAll('button, input:not([type=file]), textarea')) {
    if (el.closest('.board, .timeline, .plot') || el.disabled || !el.checkVisibility({ visibilityProperty: true })) continue;
    const offset = parseFloat(getComputedStyle(el).getPropertyValue('--ring-gap')) || 0, out = offset < 0 ? 0 : RING, r = el.getBoundingClientRect();
    check({ left: r.left - out, right: r.right + out, top: r.top - out, bottom: r.bottom + out }, el.parentElement, `The focus ring of "${(el.innerText || el.ariaLabel || el.id).trim().slice(0, 30)}"`);
  }
  const board = document.querySelector('.board'), stamp = document.querySelector('.stamp:not([hidden])')?.getBoundingClientRect();
  if (board?.checkVisibility()) { const r = board.getBoundingClientRect(); if (r.left < 0 || r.right > innerWidth + 0.5 || r.height > innerHeight) found.add('The board does not fit the window'); }
  if (stamp && (stamp.right > innerWidth || stamp.top < 0)) found.add('The stamp on the board is cut off');
  const tools = document.querySelector('.focus .panel .actions')?.getBoundingClientRect(), area = board?.getBoundingClientRect();
  if (tools && area && tools.left >= area.right && innerHeight > 640 && Math.abs(tools.bottom - area.bottom) > 90) found.add(`The buttons are not level with the board (${Math.round(tools.bottom - area.bottom)} px)`);
  if (area?.width && innerWidth > 1000 && area.width < Math.min(innerHeight - 100, innerWidth - 480) - 1) found.add('The board could be bigger');
  const isSideways = innerHeight <= 500, game = document.querySelector('#app.focus');
  if (isSideways && game && document.documentElement.scrollHeight > innerHeight) found.add('The page scrolls during a game');
  if (isSideways && game && (tools?.bottom > innerHeight + 1 || area.bottom > innerHeight)) found.add('The buttons or the board run off the screen');
  if (isSideways && game && area.height < Math.min(innerHeight - 20, innerWidth - 420)) found.add('The board could be bigger');
  if (!game && area?.width) found.add('A board that does nothing is in view');
  if (document.documentElement.scrollWidth > innerWidth) found.add('The page scrolls sideways');
  return [...found];
}

// Runs in the page. Compares every text and icon with the color behind it, in each of the looks. Pieces, faces
// and the drawings on tiles are left out, because an outline sets them apart. A gradient counts with
// all of its colors. The limits are those of WCAG AA; what is switched off may be fainter, but never out of sight.
function findUnreadable(looks) {
  const TEXT = 4.5, LARGE = 3, OFF = 1.9, found = [], brush = new OffscreenCanvas(1, 1).getContext('2d', { willReadFrequently: true }), known = new Map();
  const rgba = (color) => {
    if (!known.has(color)) { brush.clearRect(0, 0, 1, 1); brush.fillStyle = color; brush.fillRect(0, 0, 1, 1); const [r, g, b, a] = brush.getImageData(0, 0, 1, 1).data; known.set(color, [r, g, b, a / 255]); }
    return known.get(color);
  };
  const over = ([r, g, b, a], [x, y, z]) => [r * a + x * (1 - a), g * a + y * (1 - a), b * a + z * (1 - a), 1];
  const light = ([r, g, b]) => { const [x, y, z] = [r, g, b].map((v) => (v / 255 <= 0.03928 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4)); return 0.2126 * x + 0.7152 * y + 0.0722 * z; };
  const contrast = (a, b) => { const [x, y] = [light(a), light(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };
  const colorsIn = (text) => text.match(/(?:rgba?|color|oklch|oklab|hsla?)\([^()]*\)|#[0-9a-f]{3,8}/gi) ?? [];
  // Every color that can be behind an element.
  const behind = (el) => {
    // The letters along the edge of the board lie on its squares, unless they bring their own paper.
    if (el.closest('.labels') && !rgba(getComputedStyle(el).backgroundColor)[3]) return ['.sq.light', '.sq.dark'].map((q) => rgba(getComputedStyle(document.querySelector(`${q}:not(.last, .check, .mark)`)).backgroundColor));
    const layers = [];
    for (let a = el; a; a = a.parentElement) {
      const s = getComputedStyle(a), before = getComputedStyle(a, '::before');
      const painted = [s.backgroundColor], isFilled = a === el && before.content !== 'none' && before.position === 'absolute' && rgba(before.backgroundColor)[3] === 1;
      if (isFilled) { layers.push([before.backgroundColor]); break; }
      if (s.backgroundImage.includes('gradient')) layers.push(colorsIn(s.backgroundImage).filter((c) => rgba(c)[3] > 0));
      layers.push(painted);
      if (rgba(s.backgroundColor)[3] === 1) break;
      if (s.position === 'fixed' && a.matches('dialog')) break;
    }
    let options = [[255, 255, 255, 1]];
    for (const layer of layers.reverse()) {
      const solid = layer.map(rgba);
      const next = solid.flatMap((c) => options.map((under) => over(c, under)));
      options = layer.length > 1 ? [...options, ...next] : next.length ? next : options;
      options = [...new Map(options.map((c) => [c.map(Math.round).join(), c])).values()].slice(0, 24);
    }
    return options;
  };
  const fade = (el) => { let value = 1; for (let a = el; a; a = a.parentElement) value *= Number(getComputedStyle(a).opacity); return value; };
  const isOff = (el) => Boolean(el.closest(':disabled, .off'));
  const root = document.querySelector('dialog[open]') ?? document.body, { dataset } = document.documentElement, worn = { ...dataset };
  for (const { name, style, colors } of looks) {
    dataset.look = style; if (colors) dataset.colors = colors; else delete dataset.colors;
    const check = (el, color, limit, what) => {
      const [r, g, b, a] = rgba(color), alpha = a * fade(el);
      const worst = Math.min(...behind(el).map((under) => contrast(over([r, g, b, alpha], under), under)));
      if (worst < (isOff(el) ? OFF : limit) - 0.05) found.push(`${name}: ${what} is hard to read (${worst.toFixed(1)})`);
    };
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const el = node.parentElement, text = node.textContent.trim();
      if (!text || !el.checkVisibility({ visibilityProperty: true }) || el.closest('.sr, script, style, svg')) continue;
      const s = getComputedStyle(el), size = parseFloat(s.fontSize), stroke = parseFloat(s.webkitTextStrokeWidth);
      // Big lettering with an outline is read by the outline.
      const color = stroke > 1 && s.paintOrder.startsWith('stroke') ? s.webkitTextStrokeColor : s.color;
      check(el, color, size >= 24 || (size >= 18.5 && Number(s.fontWeight) >= 700) ? LARGE : TEXT, `"${text.slice(0, 40)}"`);
    }
    for (const svg of root.querySelectorAll('button svg')) {
      const button = svg.closest('button');
      if (svg.closest('.sq, .form, .promo, .tally, .player-face, .tile, .part-picture, .choice-picture') || !svg.checkVisibility({ visibilityProperty: true })) continue;
      const shape = [...svg.querySelectorAll('path, circle, rect')].find((el) => el.checkVisibility()); if (!shape) continue;
      const s = getComputedStyle(shape), color = s.stroke !== 'none' && rgba(s.stroke)[3] ? s.stroke : s.fill;
      check(button, color, LARGE, `The icon of "${(button.innerText || button.ariaLabel || '').trim().slice(0, 30)}"`);
    }
  }
  delete dataset.colors; Object.assign(dataset, worn);
  return [...new Set(found)];
}

const browser = await chromium.launch(), problems = new Map();
let screens = 0;
const tap = (page, name) => page.locator('nav, .panel, dialog[open]').getByRole('button', { name }).first().click();
const square = (page, name) => page.locator(`.sq[aria-label^="${name}"]`).click();

// The bottom row of a screen with a board has one height, whatever is in it, or everything above it would jump.
const rowHeights = new Map();
// The moves of an answer come one by one, and any of them can start a scene. Waits until the board has been still for a while.
const playedOut = (page) => page.waitForFunction(() => {
  if (document.querySelector('.scene, .sliding, .flying')) window.stillSince = null;
  else window.stillSince ??= performance.now();
  return window.stillSince && performance.now() - window.stillSince > 2500;
}, null, { polling: 50 }).then(() => page.evaluate(() => { window.stillSince = null; }));
async function look(page, screen) {
  screens++;
  await page.locator('.scene').waitFor({ state: 'detached' }); // a queen taken just now covers the board for a moment
  const phone = await page.context().newCDPSession(page);
  for (const [width, height, edges = {}] of SIZES) {
    await phone.send('Emulation.setSafeAreaInsetsOverride', { insets: edges });
    const size = `${width}x${height}`;
    await page.setViewportSize({ width, height });
    await page.evaluate(() => { scrollTo(0, 0); document.querySelectorAll('.panel, dialog').forEach((el) => { el.scrollTop = 0; }); return new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))); });
    for (const problem of await page.evaluate(findClipped)) { const key = `${screen}: ${problem}`; problems.set(key, [...(problems.get(key) ?? []), size]); }
    const row = await page.evaluate(() => document.querySelector('.focus .panel .actions')?.offsetHeight);
    if (row && row !== (rowHeights.get(size) ?? row)) problems.set(`${screen}: the bottom row is ${row} px high, not ${rowHeights.get(size)}`, [size]);
    if (row) rowHeights.set(size, rowHeights.get(size) ?? row);
    if (shots && SHOT_SIZES.includes(size)) await page.screenshot({ path: join(shots, `${screen.replace(/\W+/g, '-')}-${size}.png`) });
  }
  await phone.send('Emulation.setSafeAreaInsetsOverride', { insets: {} }); await phone.detach();
  for (const [width, height] of READ_SIZES) {
    await page.setViewportSize({ width, height });
    for (const colorScheme of ['light', 'dark']) {
      await page.emulateMedia({ colorScheme });
      for (const problem of await page.evaluate(findUnreadable, ALL_LOOKS)) { const key = `${screen}: ${problem}`; problems.set(key, [...(problems.get(key) ?? []), `${width}x${height} ${colorScheme}`]); }
    }
  }
  await page.setViewportSize({ width: 1440, height: 900 });
}

async function newPage({ url = APP, ...options } = {}) {
  const page = await (await browser.newContext({ ...options, viewport: { width: 1440, height: 900 }, colorScheme: 'dark' })).newPage();
  page.setDefaultTimeout(30000);
  page.on('pageerror', (e) => problems.set(e.stack, []));
  await page.goto(url);
  await page.evaluate((name) => localStorage.setItem('better-chess', JSON.stringify({ version: 1, look: name })), wanted);
  await page.reload();
  assert.equal(await page.evaluate(() => document.documentElement.dataset.colors), LOOKS[wanted].colors);
  return page;
}
// A page on the given position, with the player to move.
async function playing(fen, coach = 'full', side = 0) {
  const page = await newPage();
  await tap(page, 'I know the rules');
  await page.evaluate(([startFen, setting, color]) => {
    const d = JSON.parse(localStorage.getItem('better-chess'));
    d.coach = setting; d.checks = 0;
    d.current = { id: 'c', date: 1, startFen, moves: [], side: color, kind: 'play', feel: 'challenging', opponent: 300, title: '', result: null, reason: '', takebacks: 0, counted: false, scores: null };
    localStorage.setItem('better-chess', JSON.stringify(d)); Storage.prototype.setItem = () => {};
  }, [fen, coach, side]);
  await page.reload();
  await page.locator('.sq.mine').first().waitFor();
  return page;
}

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko)';
server.listen(0, '127.0.0.1'); await once(server, 'listening');
const site = `http://localhost:${server.address().port}/`;

const journeys = [
  async () => {
    // The coach points out a danger by himself: a guarded piece has the longest words.
    const page = await playing('r1bqk2r/pp1p1p1p/n5pb/P1p1p3/2P2BnP/3P3N/1P2PPP1/RN1QKB1R w KQkq - 3 8');
    await page.getByRole('heading', { name: 'Watch your bishop' }).waitFor(); await look(page, 'danger pointed out');
    await page.locator('.sq[aria-label^="f4,"]').click(); await page.locator('.sq.unsafe').first().waitFor(); await look(page, 'unsafe squares');
    await page.locator('.sq.unsafe').first().click(); await page.getByRole('heading', { name: 'They can take your' }).waitFor(); await look(page, 'why a square is unsafe');
  },
  async () => {
    // What is about installing only shows on a real address, and depends on what the browser says it is.
    const page = await newPage({ url: site, userAgent: `${IPHONE} Version/27.0 Mobile/15E148 Safari/604.1`, locale: 'ja-JP' });
    await look(page, 'welcome on a phone'); await tap(page, 'I know the rules');
    await tap(page, 'Progress'); await look(page, 'progress on a phone'); await tap(page, 'Show me how'); await tap(page, 'Copy my games'); await page.locator('.guide .notice').waitFor(); await look(page, 'install guide');
    await page.evaluate((startFen) => {
      const d = JSON.parse(localStorage.getItem('better-chess'));
      d.games = [{ id: 'g', date: 1, startFen, moves: ['e2e4', 'e7e5'], side: 0, kind: 'play', feel: 'easy', opponent: 300, title: '', result: 0, reason: 'you resigned', takebacks: 0, counted: true, scores: null }];
      localStorage.setItem('better-chess', JSON.stringify(d));
    }, START);
    await page.reload(); await page.getByRole('button', { name: 'Not now' }).waitFor(); await look(page, 'set up on a phone');
    const line = await newPage({ url: site, userAgent: `${IPHONE} Mobile/15E148 Safari Line/15.1.0` });
    await tap(line, 'Show me how'); await look(line, 'inside another app');
    const app = await (await browser.newContext({ userAgent: `${IPHONE} Mobile/15E148` })).newPage();
    await app.addInitScript(() => Object.defineProperty(navigator, 'standalone', { value: true }));
    await app.goto(site); await look(app, 'installed, first time'); await tap(app, 'Bring my games'); await look(app, 'bring games');
  },
  async () => {
    const page = await newPage();
    await tap(page, 'I know the rules');
    await page.evaluate((startFen) => {
      const d = JSON.parse(localStorage.getItem('better-chess'));
      d.games = [{ id: 'g', date: 1, startFen, moves: ['g6h7', 'e8d8', 'h7g8q', 'f6f2', 'e1f2'], side: 0, kind: 'play', feel: 'easy', opponent: 300, title: '', result: 0, reason: 'you resigned', takebacks: 0, counted: true, scores: null }];
      localStorage.setItem('better-chess', JSON.stringify(d)); Storage.prototype.setItem = () => {};
    }, LONG_REASON);
    await page.reload();
    await tap(page, 'Progress'); await page.locator('.games button').first().click(); await tap(page, 'Walk through the game');
    await page.getByRole('heading', { name: 'You missed a hidden check' }).waitFor();
    assert.equal(await page.locator('.arrow.check').count(), 1);
    await look(page, 'long reason');
    await page.setViewportSize({ width: 430, height: 745 });
    await page.waitForTimeout(400); // the arrow shows once the new size has settled
    const arrow = page.getByRole('button', { name: 'Read the rest' });
    for (let i = 0; i < 6 && await arrow.isVisible(); i++) { await arrow.click(); await page.waitForTimeout(400); }
    const [text, bar] = await page.evaluate(() => [document.querySelector('.why').getBoundingClientRect().bottom, document.querySelector('.actions').getBoundingClientRect().top]);
    assert.ok(text <= bar + 1, `the last line is ${text - bar} px behind the buttons`);
    await page.setViewportSize({ width: 1440, height: 900 }); await page.locator('#ply').fill('4');
    assert.match(await page.locator('.tally').getAttribute('aria-label'), /You took a queen, a knight and a pawn\. They took a pawn\.$/);
    await page.locator('.tally').click(); await look(page, 'pieces taken');
    await page.mouse.click(10, 400); assert.ok(await page.locator('.tally-note').isHidden());
  },
  async () => {
    const page = await newPage();
    await look(page, 'welcome');
    const people = await newPage(), name = (text) => people.locator('#player-name').fill(text);
    await tap(people, 'I know the rules');
    await people.locator('.player').click(); await look(people, 'one player');
    await tap(people, 'Add a player'); await look(people, 'first player'); await name('WWWWWWWWWWWWWWWW'); await tap(people, 'Next');
    await look(people, 'new player'); await name('Mia'); await tap(people, 'Add player'); await tap(people, 'I play regularly');
    for (let i = 0; i < 4; i++) { await people.locator('.player').click(); await tap(people, 'Add a player'); await tap(people, 'Add player'); }
    await people.locator('.player').click(); await look(people, 'who is playing');
    await tap(people, 'Change a player'); await look(people, 'which player to change'); await tap(people, 'WWWWWWWWWWWWWWWW'); await look(people, 'change a player');
    await tap(people, /^Delete W/); await look(people, 'delete question'); await tap(people, /^Keep W/); await tap(people, 'Cancel'); await tap(people, 'Done');
    await tap(people, 'WWWWWWWWWWWWWWWW'); await look(people, 'set up with a long name');
    const lesson = await newPage();
    await tap(lesson, "I've never played. Teach me"); await look(lesson, 'lesson step');
    await square(lesson, 'e3'); await lesson.locator('.panel').getByText('A rook only goes straight').waitFor(); await look(lesson, 'lesson refusal');
    const skipTo = async (title) => { while (!await lesson.getByRole('heading', { name: title }).isVisible()) await tap(lesson, 'Skip'); };
    await skipTo('Take the free pawn'); await square(lesson, 'd1'); await square(lesson, 'd5'); await lesson.getByRole('button', { name: 'Try again' }).waitFor(); await look(lesson, 'lesson wrong try'); await tap(lesson, 'Try again');
    await skipTo('Now with your queen'); await square(lesson, 'h6'); await square(lesson, 'g7'); await lesson.getByRole('button', { name: 'Next' }).waitFor(); await look(lesson, 'lesson checkmate'); await tap(lesson, 'Next');
    await skipTo('You can play chess!'); await look(lesson, 'lesson end'); await tap(lesson, 'Play a gentle game'); await lesson.locator('.tip').waitFor(); await look(lesson, 'first game');
    await lesson.getByRole('button', { name: 'Leave' }).click(); await look(lesson, 'set up a gentle game');
    await tap(lesson, 'Practice'); await tap(lesson, 'How the pieces move'); await look(lesson, 'lesson parts');
    await tap(page, 'Take the placement test'); await look(page, 'placement');
    for (let i = 0; i < 10; i++) await tap(page, "I don't know");
    await page.getByRole('button', { name: 'Start playing' }).or(page.getByRole('button', { name: 'Set up a game' })).first().waitFor(); await look(page, 'placement result');
  },
  async () => {
    const page = await playing(START);
    await look(page, 'your move');
    await tap(page, 'Hint'); await page.locator('.hint').waitFor(); await look(page, 'hint');
    await tap(page, 'Danger check'); await look(page, 'danger check');
    await tap(page, /^More$/); await look(page, 'more while playing'); await tap(page, 'Resign'); await look(page, 'resign question'); await tap(page, 'Keep playing');
    await square(page, 'e2'); await square(page, 'e4');
    await page.getByRole('button', { name: 'Leave' }).click(); await look(page, 'leave question');
    await tap(page, 'Resign'); await look(page, 'resign from the way out'); await tap(page, 'Keep playing');
    await page.getByRole('button', { name: 'Leave' }).click(); await tap(page, 'Save it for later'); await look(page, 'game waiting');
  },
  async () => {
    const page = await playing(QUEEN_OUT);
    await square(page, 'd1'); await square(page, 'g4');
    await page.getByRole('button', { name: 'Show me why' }).waitFor(); await look(page, 'blunder');
    await tap(page, 'Show me why'); await page.locator('.line .result.shown').waitFor(); await look(page, 'blunder why');
    await tap(page, 'Play on'); await page.locator('.tool:enabled').getByText('Danger check').waitFor(); await look(page, 'note');
    await tap(page, 'Why?'); await look(page, 'note open');
    await tap(page, /^Show (mistake|better move)$/); await page.locator('.line .result.shown').waitFor(); await look(page, 'played out');
    // Three ways to see it: the most buttons a remark has.
    const guard = await playing('rq2k2r/p6p/n1p1p1pb/1p1p1b2/3P3P/N1P2N2/PP2QPB1/R3K1R1 b Qkq - 0 19', 'marks', 1);
    await square(guard, 'g6'); await square(guard, 'g5'); await guard.locator('.ask-why').waitFor(); await guard.locator('.tool:enabled').getByText('Danger check').waitFor(); await look(guard, 'mark with a reason'); await guard.locator('.ask-why').click();
    await guard.getByRole('button', { name: 'If you take back' }).waitFor(); await look(guard, 'three buttons');
    await tap(guard, 'Hint'); await look(guard, 'question before help');
  },
  async () => {
    const page = await playing('2kr2nr/p7/5b1p/q5p1/5N2/6P1/p4P1P/1R4K1 b - - 0 1', 'full', 1);
    await square(page, 'a2'); await square(page, 'b1'); await page.locator('.promo button').first().click();
    await page.getByRole('button', { name: "I'll find it" }).waitFor(); await look(page, 'checkmate coming');
    await tap(page, "I'll find it"); await page.locator('.tool:enabled').getByText('Danger check').waitFor(); await look(page, 'checkmate count');
    await tap(page, 'Why?'); await look(page, 'checkmate count open');
    await tap(page, 'Give me a clue'); await page.locator('.hint').waitFor(); await look(page, 'checkmate clue');
  },
  async () => {
    const page = await playing('r1bqk1nr/pppp1ppp/2n5/8/1b2P3/5N2/PPP2PPP/RNBQKB1R w KQkq - 0 5');
    await look(page, 'in check');
    await square(page, 'e1'); await square(page, 'h1'); await page.locator('.refused').waitFor(); await look(page, 'not allowed');
    const stale = await playing('8/p1k4p/8/7K/4q3/4q3/8/8 b - - 0 60', undefined, 1);
    await square(stale, 'e4'); await square(stale, 'f4'); await look(stale, 'stalemate warning');
    await tap(stale, 'Play it anyway'); await stale.getByRole('heading', { name: 'Stalemate, a draw' }).waitFor(); await look(stale, 'stalemate');
    const practice = await playing('8/p1k4p/8/7K/4q3/4q3/8/8 b - - 0 60', undefined, 1);
    await practice.getByRole('button', { name: 'Leave' }).click(); await tap(practice, 'Practice'); await tap(practice, 'Endings'); await look(practice, 'endings');
    await tap(practice, 'One rook'); await look(practice, 'ending shown'); await tap(practice, 'Skip'); await practice.locator('.sq.mine').first().waitFor(); await look(practice, 'ending'); await tap(practice, 'Hint'); await practice.locator('.hint').waitFor(); await look(practice, 'ending hint');
    const tip = await playing('r3k3/8/8/8/8/8/5PPP/4K2R w K - 0 1');
    await tip.locator('.tip').waitFor(); await look(tip, 'castling tip');
    // The rival has one legal move: to take the pawn in passing.
    const passed = await playing('7k/5K1p/7P/8/3p4/3N4/4P3/8 w - - 0 1');
    await square(passed, 'e2'); await square(passed, 'e4'); await passed.getByRole('button', { name: 'Show again' }).waitFor({ timeout: 60000 }); await passed.locator('.scene').waitFor({ state: 'detached' }); await look(passed, 'en passant');
  },
  async () => {
    const page = await playing('6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1');
    await square(page, 'd1'); await square(page, 'd8');
    await page.getByRole('heading', { name: 'Checkmate, you won!' }).waitFor(); await look(page, 'checkmate');
  },
  async () => {
    const page = await newPage();
    await tap(page, 'I know the rules'); assert.deepEqual(await page.locator('.choice').first().locator('strong').allInnerTexts(), ['Easy', 'Challenging', 'Hard']); await look(page, 'set up a game');
    await tap(page, 'Practice'); await look(page, 'practice');
    await tap(page, 'Daily 5');
    await giveUpOnSet(page, async (i, step) => { if (step === 'answer') await playedOut(page); if (i < 4) await look(page, `puzzle ${i} ${step}`); });
    await look(page, 'puzzles done');
    await tap(page, 'Progress'); await look(page, 'progress empty');
    await page.evaluate(() => localStorage.setItem('better-chess/news', '[]')); await page.reload(); await tap(page, 'Progress'); await look(page, 'progress with news');
    await tap(page, /^What's new/); await look(page, 'what is new'); await tap(page, /^Older and smaller/); await look(page, 'older changes'); await tap(page, 'Back to progress');
    await tap(page, 'Settings'); await tap(page, 'Bring in a game'); await look(page, 'bring in a game');
    await page.locator('#pgn').fill(PGN); await tap(page, 'Black'); await tap(page, 'Review this game');
    await page.getByRole('button', { name: 'Walk through the game' }).waitFor({ timeout: 90000 }); await look(page, 'summary');
    await page.getByRole('button', { name: 'Walk through the game' }).click({ timeout: 60000 }); await page.getByText(/^Highlight 1 of/).waitFor(); await look(page, 'walk-through');
    await tap(page, /^Show (mistake|better move)$/); await page.locator('.line .result.shown').waitFor(); await look(page, 'walk-through line');
    await tap(page, /^More$/); await look(page, 'more in a review'); await tap(page, 'Close');
    await tap(page, 'Next highlight'); await page.getByRole('button', { name: 'Skip ahead' }).waitFor(); await look(page, 'on the way');
    await page.getByText(/^Highlight 2 of/).waitFor(); await tap(page, 'Let me find it');
    await page.getByRole('heading', { name: 'Find a better move' }).waitFor(); await look(page, 'try it yourself');
    await tap(page, 'Back to review'); await tap(page, /^More$/); await tap(page, 'Close');
    const leave = page.locator('header .leave');
    for (let i = 0; i < 4 && await leave.isVisible(); i++) await leave.click();
    await tap(page, 'Practice'); await look(page, 'practice with mistakes');
    await tap(page, 'Your mistakes'); await tap(page, 'Skip'); await page.getByRole('heading', { name: 'Find a better move' }).waitFor(); await look(page, 'practice a mistake');
    await tap(page, 'Explain it'); await page.locator('.line').waitFor(); await look(page, 'explained'); await leave.click();
    await tap(page, 'Progress'); await look(page, 'progress'); await tap(page, 'Settings'); await look(page, 'settings'); await tap(page, 'Back to progress');
    // Won, lost and drawn games, and the graph with one of them picked.
    await page.evaluate(() => {
      const data = JSON.parse(localStorage.getItem('better-chess')), history = [350, 420, 1390, 1380, 1380, 1391, 1370];
      const games = history.map((after, i) => ({ ...data.games[0], id: `g${i}`, kind: 'play', feel: 'challenging', opponent: 400, counted: true, isGuided: false, takebacks: 0, result: [1, 1, 1, 0, 0.5, 1, 0][i], level: [history[i - 1] ?? 300, after] })).reverse();
      localStorage.setItem('better-chess', JSON.stringify({ ...data, games, player: { ...data.player, rating: 1370, games: 7, history } }));
    });
    await page.reload(); await tap(page, 'Progress'); await look(page, 'progress with games');
    await page.locator('.plot').click(); await page.locator('.reading button').waitFor(); await look(page, 'one game on the graph');
  },
];
// Two at a time, longest first: more would slow the engine down.
const queue = journeys.reverse();
await Promise.all([0, 1].map(async () => { while (queue.length) await queue.shift()(); }));
await browser.close(); server.closeAllConnections(); server.close();
assert.equal(problems.size, 0, `\n${[...problems].map(([text, sizes]) => `${text} (${sizes.join(', ')})`).join('\n')}`);
console.log(`Layout, ${wanted} look: nothing is cut off on ${screens} screens at ${SIZES.length} window sizes, and all of it can be read in ${ALL_LOOKS.length} looks, day and night`);
