// Opens every screen at laptop, large and phone window sizes and looks for text, badges or focus rings that are
// cut off, and for missing space at the edges. Needs Playwright with Chromium.
// Usage: node tests/e2e/layout.js [look, sky by default] [folder for screenshots]
import { LOOKS } from '../../src/looks.js';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright');
const here = dirname(fileURLToPath(import.meta.url)), [,, wanted = 'sky', shots] = process.argv;
const APP = pathToFileURL(join(here, '..', '..', 'dist', 'better-chess.html')).href;
const PGN = readFileSync(join(here, 'offline.js'), 'utf8').match(/^const PGN = '(.*)';$/m)[1].replaceAll('\\n', '\n');
const SIZES = [[1440, 900], [1024, 700], [1280, 640], [1512, 860], [1920, 1080], [2560, 1300], [1100, 1000], [820, 1100], [390, 700], [320, 568]];
const SHOT_SIZES = ['1440x900', '1024x700', '2560x1300'];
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
      if (a !== document.body && s.overflowX !== 'visible') list.push({ a, cutsDown: s.overflowY !== 'visible', r: a.getBoundingClientRect(), radius: parseFloat(s.borderTopLeftRadius) || 0 });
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
      const trim = r.height * 0.15, rect = { left: r.left, right: r.right, top: r.top + trim, bottom: r.bottom - trim }, what = `"${text.slice(0, 40)}"`;
      if (getComputedStyle(el).textOverflow !== 'ellipsis') check(rect, el, what);
      if (rect.left < EDGE || rect.right > innerWidth - EDGE) found.add(`${what} touches the edge of the window`);
      const box = el.closest('button, .badge, .btn')?.getBoundingClientRect();
      if (box && (rect.left < box.left - 0.5 || rect.right > box.right + 0.5 || rect.top < box.top - 0.5 || rect.bottom > box.bottom + 0.5)) found.add(`${what} spills out of its button or badge`);
      const board = document.querySelector('.board')?.getBoundingClientRect();
      if (board?.width && el.closest('.panel') && root === document.body && rect.top < board.bottom && rect.bottom > board.top && rect.left < board.right + 12) found.add(`${what} is too close to the board`);
    }
  }
  // The outline around the control in use, for people who play with a keyboard.
  for (const el of root.querySelectorAll('button, input:not([type=file]), textarea')) {
    if (el.closest('.board, .timeline') || el.disabled || !el.checkVisibility({ visibilityProperty: true })) continue;
    const offset = parseFloat(getComputedStyle(el).getPropertyValue('--ring-gap')) || 0, out = offset < 0 ? 0 : RING, r = el.getBoundingClientRect();
    check({ left: r.left - out, right: r.right + out, top: r.top - out, bottom: r.bottom + out }, el.parentElement, `The focus ring of "${(el.innerText || el.ariaLabel || el.id).trim().slice(0, 30)}"`);
  }
  const board = document.querySelector('.board'), stamp = document.querySelector('.stamp:not([hidden])')?.getBoundingClientRect();
  if (board?.checkVisibility()) { const r = board.getBoundingClientRect(); if (r.left < 0 || r.right > innerWidth + 0.5 || r.height > innerHeight) found.add('The board does not fit the window'); }
  if (stamp && (stamp.right > innerWidth || stamp.top < 0)) found.add('The stamp on the board is cut off');
  const tools = document.querySelector('.focus .panel .actions')?.getBoundingClientRect(), area = board?.getBoundingClientRect();
  if (tools && area && tools.left >= area.right && innerHeight > 640 && Math.abs(tools.bottom - area.bottom) > 90) found.add(`The buttons are not level with the board (${Math.round(tools.bottom - area.bottom)} px)`);
  if (area?.width && innerWidth > 1000 && area.width < Math.min(innerHeight - 100, innerWidth - 480) - 1) found.add('The board could be bigger');
  if (document.documentElement.scrollWidth > innerWidth) found.add('The page scrolls sideways');
  return [...found];
}

const browser = await chromium.launch(), problems = new Map();
let screens = 0;
const tap = (page, name) => page.locator('nav, .panel, dialog[open]').getByRole('button', { name }).first().click();
const square = (page, name) => page.locator(`.sq[aria-label^="${name}"]`).click();

async function look(page, screen) {
  screens++;
  for (const [width, height] of SIZES) {
    const size = `${width}x${height}`;
    await page.setViewportSize({ width, height });
    await page.evaluate(() => { scrollTo(0, 0); document.querySelectorAll('.panel, dialog').forEach((el) => { el.scrollTop = 0; }); return new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))); });
    for (const problem of await page.evaluate(findClipped)) { const key = `${screen}: ${problem}`; problems.set(key, [...(problems.get(key) ?? []), size]); }
    if (shots && SHOT_SIZES.includes(size)) await page.screenshot({ path: join(shots, `${screen.replace(/\W+/g, '-')}-${size}.png`) });
  }
  await page.setViewportSize({ width: 1440, height: 900 });
}

async function newPage() {
  const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: 'dark' })).newPage();
  page.setDefaultTimeout(30000);
  page.on('pageerror', (e) => problems.set(e.stack, []));
  await page.goto(APP);
  await page.evaluate((name) => localStorage.setItem('better-chess', JSON.stringify({ version: 1, look: name })), wanted);
  await page.reload();
  assert.equal(await page.evaluate(() => document.documentElement.dataset.colors), LOOKS[wanted].colors);
  return page;
}
// A page on the given position, with the player to move.
async function playing(fen, coach = 'full') {
  const page = await newPage();
  await tap(page, 'I know the rules');
  await page.evaluate(([startFen, setting]) => {
    const d = JSON.parse(localStorage.getItem('better-chess'));
    d.coach = setting; d.checks = 0;
    d.current = { id: 'c', date: 1, startFen, moves: [], side: 0, kind: 'play', feel: 'challenging', opponent: 300, title: '', result: null, reason: '', takebacks: 0, counted: false, scores: null };
    localStorage.setItem('better-chess', JSON.stringify(d)); Storage.prototype.setItem = () => {};
  }, [fen, coach]);
  await page.reload();
  await page.locator('.sq.mine').first().waitFor();
  return page;
}

const journeys = [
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
    await page.getByRole('heading', { name: 'You missed a discovered check' }).waitFor();
    assert.equal(await page.locator('.arrow.check').count(), 1);
    await look(page, 'long reason');
    await page.setViewportSize({ width: 430, height: 745 });
    await page.waitForTimeout(400); // the arrow shows once the new size has settled
    const arrow = page.getByRole('button', { name: 'Read the rest' });
    for (let i = 0; i < 6 && await arrow.isVisible(); i++) { await arrow.click(); await page.waitForTimeout(400); }
    const [text, bar] = await page.evaluate(() => [document.querySelector('.why').getBoundingClientRect().bottom, document.querySelector('.actions').getBoundingClientRect().top]);
    assert.ok(text <= bar + 1, `the last line is ${text - bar} px behind the buttons`);
    await page.locator('#ply').fill('4');
    assert.match(await page.locator('.tally').getAttribute('aria-label'), /You took a queen, a knight and a pawn\. They took a pawn\. \+22/);
    await page.locator('.tally').click(); await look(page, 'pieces taken');
    await page.mouse.click(10, 400); assert.ok(await page.locator('.tally-note').isHidden());
  },
  async () => {
    const page = await newPage();
    await look(page, 'welcome');
    const lesson = await newPage();
    await tap(lesson, "I've never played. Teach me"); await look(lesson, 'lesson step');
    await square(lesson, 'e3'); await lesson.locator('.panel').getByText('A rook only goes straight').waitFor(); await look(lesson, 'lesson refusal');
    const skipTo = async (title) => { while (!await lesson.getByRole('heading', { name: title }).isVisible()) await tap(lesson, 'Skip'); };
    await skipTo('Take the free pawn'); await square(lesson, 'd1'); await square(lesson, 'd5'); await lesson.getByRole('button', { name: 'Try again' }).waitFor(); await look(lesson, 'lesson wrong try'); await tap(lesson, 'Try again');
    await skipTo('Checkmate with the queen'); await square(lesson, 'h6'); await square(lesson, 'g7'); await lesson.getByRole('button', { name: 'Next' }).waitFor(); await look(lesson, 'lesson checkmate'); await tap(lesson, 'Next');
    await skipTo('You can play chess!'); await look(lesson, 'lesson end'); await tap(lesson, 'Play a gentle game'); await lesson.locator('.tip').waitFor(); await look(lesson, 'first game');
    await lesson.getByRole('button', { name: 'Leave' }).click(); await look(lesson, 'set up a gentle game');
    await tap(lesson, 'Practice'); await tap(lesson, 'Open the lesson'); await look(lesson, 'lesson parts');
    await tap(page, 'Take the placement test'); await look(page, 'placement');
    for (let i = 0; i < 10; i++) await tap(page, "I don't know");
    await page.getByRole('button', { name: 'Start playing' }).or(page.getByRole('button', { name: 'Set up a game' })).first().waitFor(); await look(page, 'placement result');
  },
  async () => {
    const page = await playing(START);
    await look(page, 'your move');
    await tap(page, 'Hint'); await page.locator('.hint').waitFor(); await look(page, 'hint');
    await tap(page, 'Danger check'); await look(page, 'danger check');
    await tap(page, /^More$/); await look(page, 'more while playing'); await tap(page, 'Resign'); await look(page, 'resign question'); await tap(page, 'Close');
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
    await tap(page, /What goes wrong|Better move/); await page.locator('.line .result.shown').waitFor(); await look(page, 'played out');
  },
  async () => {
    const page = await playing('r1bqk1nr/pppp1ppp/2n5/8/1b2P3/5N2/PPP2PPP/RNBQKB1R w KQkq - 0 5');
    await look(page, 'in check');
    await square(page, 'e1'); await square(page, 'h1'); await page.locator('.refused').waitFor(); await look(page, 'not allowed');
    const tip = await playing('r3k3/8/8/8/8/8/5PPP/4K2R w K - 0 1');
    await tip.locator('.tip').waitFor(); await look(tip, 'castling tip');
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
    await tap(page, "Start today's puzzles"); await page.locator('.sq.mine').first().waitFor(); await look(page, 'puzzle');
    for (let i = 1; i <= 5; i++) { await tap(page, 'Show me'); await page.getByRole('heading', { name: 'Here it is' }).waitFor(); if (i === 1) await look(page, 'puzzle answer'); await tap(page, i < 5 ? 'Next' : 'Finish'); }
    await look(page, 'puzzles done');
    await tap(page, 'Progress'); await look(page, 'progress empty');
    await tap(page, 'Bring in a game'); await look(page, 'bring in a game');
    await page.locator('#pgn').fill(PGN); await tap(page, 'Black'); await tap(page, 'Review this game');
    await page.getByRole('button', { name: 'Walk through the game' }).waitFor({ timeout: 90000 }); await look(page, 'summary');
    await page.getByRole('button', { name: 'Walk through the game' }).click({ timeout: 60000 }); await page.getByText(/^Highlight 1 of/).waitFor(); await look(page, 'walk-through');
    await tap(page, 'What goes wrong'); await page.locator('.line .result.shown').waitFor(); await look(page, 'walk-through line');
    await tap(page, /^More$/); await look(page, 'more in a review'); await tap(page, 'Close');
    await tap(page, 'Next highlight'); await page.getByText(/^On the way to/).waitFor(); await look(page, 'on the way');
    await page.getByText(/^Highlight 2 of/).waitFor(); await tap(page, 'Try it yourself');
    await page.getByRole('heading', { name: 'Find a better move' }).waitFor(); await look(page, 'try it yourself');
    await tap(page, 'Explain it'); await look(page, 'explained');
    const leave = page.getByRole('button', { name: 'Leave' });
    for (let i = 0; i < 4 && await leave.isVisible(); i++) await leave.click();
    await tap(page, 'Practice'); await look(page, 'practice with mistakes');
    await tap(page, 'Progress'); await look(page, 'progress');
  },
];
// Two at a time, longest first: more would slow the engine down.
const queue = journeys.reverse();
await Promise.all([0, 1].map(async () => { while (queue.length) await queue.shift()(); }));
await browser.close();
assert.equal(problems.size, 0, `\n${[...problems].map(([text, sizes]) => `${text} (${sizes.join(', ')})`).join('\n')}`);
console.log(`Layout, ${wanted} look: nothing is cut off on ${screens} screens at ${SIZES.length} window sizes`);
