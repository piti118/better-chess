// Turns a phone, and folds and unfolds one, at awkward moments: with a piece picked up, in the middle of a scene, a line that plays and an open sheet.
// Nothing may get lost, and the page must fit again. Run after `npm run build`. Usage: node tests/e2e/turn.js [folder for screenshots]
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { browser } from './game.js';

const APP = new URL('../../dist/better-chess.html', import.meta.url).href, [,, shots] = process.argv;
// A phone turned, and a folding one opened with either side up. `edges` is what the phone keeps for itself.
const SHAPES = [
  { name: 'turned', first: { width: 390, height: 844 }, second: { width: 844, height: 390 } },
  { name: 'unfolded', first: { width: 466, height: 678, edges: { right: 84, bottom: 34 } }, second: { width: 951, height: 669, edges: { right: 84, bottom: 34 } } },
  { name: 'unfolded-upright', first: { width: 466, height: 678, edges: { right: 84, bottom: 34 } }, second: { width: 669, height: 951, edges: { top: 82, bottom: 34 } } },
];
const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const square = (page, name) => page.locator(`.sq[aria-label^="${name}"]`), pieces = (page) => page.locator('.sq').evaluateAll((all) => all.map((el) => el.ariaLabel).join());
const tap = (page, name) => page.getByRole('button', { name }).first().click();
const shot = async (page, name) => { if (shots) await page.screenshot({ path: join(shots, `${name}.png`) }); };
// Everything of the game is in view, and nothing scrolls.
const fits = (page) => page.evaluate(() => document.querySelector('.actions').getBoundingClientRect().bottom <= innerHeight + 1 && document.querySelector('.board').getBoundingClientRect().bottom <= innerHeight && document.documentElement.scrollHeight <= innerHeight && document.documentElement.scrollWidth <= innerWidth);

async function turn(page, { width, height, edges = {} }) {
  await page.phone.send('Emulation.setSafeAreaInsetsOverride', { insets: edges }); await page.setViewportSize({ width, height });
}

async function playing(shape, startFen) {
  const page = await (await browser.newContext({ hasTouch: true })).newPage();
  page.phone = await page.context().newCDPSession(page); await turn(page, shape);
  page.setDefaultTimeout(30000); page.on('pageerror', (error) => { throw error; });
  await page.goto(APP);
  await page.evaluate((fen) => localStorage.setItem('better-chess', JSON.stringify({ version: 1, look: 'sky', coach: 'full', player: { rating: 600, spread: 90, games: 5, history: [] }, current: { id: 'c', date: 1, startFen: fen, moves: [], side: 0, kind: 'play', feel: 'challenging', opponent: 300, title: '', result: null, reason: '', takebacks: 0, counted: false, scores: null } })), startFen);
  await page.reload(); await page.locator('.sq.mine').first().waitFor();
  return page;
}

const turning = ({ name, first, second }) => Promise.all([
  (async () => {
    const page = await playing(first, START);
    await square(page, 'e2').click(); await turn(page, second);
    assert.equal(await page.locator('.sq.selected').count(), 1, 'the piece is still picked'); assert.ok(await fits(page)); await shot(page, `${name}-picked`);
    await square(page, 'e4').click(); await square(page, 'e4, white pawn').waitFor(); await turn(page, first);
    assert.match(await pieces(page), /e4, white pawn/); assert.ok(await fits(page));
  })(),
  (async () => {
    const page = await playing(first, '6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1');
    await square(page, 'd1').click(); await square(page, 'd8').click(); await page.locator('.scene').waitFor(); await turn(page, second); await shot(page, `${name}-scene`);
    await page.getByRole('heading', { name: 'Checkmate, you won!' }).waitFor(); await page.locator('.scene').waitFor({ state: 'detached' });
    assert.match(await pieces(page), /d8, white rook/); assert.ok(await fits(page)); await shot(page, `${name}-won`);
    await tap(page, 'Go over the game'); await tap(page, 'Walk through the game'); await page.locator('.timeline').waitFor();
    const where = () => page.locator('header .where').textContent(), before = await where();
    await turn(page, first); assert.equal(await where(), before, 'the review stays at the same move'); assert.ok(await fits(page));
    await turn(page, second); assert.equal(await where(), before); assert.ok(await fits(page)); await shot(page, `${name}-review`);
  })(),
  (async () => {
    const page = await playing(first, 'rnbqkb1r/pppp1ppp/5n2/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 3');
    await square(page, 'd1').click(); await square(page, 'g4').click(); await tap(page, 'Show me why'); await page.locator('section.line').waitFor(); await turn(page, second);
    await page.locator('.line .result.shown').waitFor(); assert.ok(await fits(page)); await shot(page, `${name}-line`);
    // The queen is taken, and the phone is turned twice while she goes.
    await tap(page, 'Play on'); await page.locator('.scene').waitFor(); await turn(page, first); await turn(page, second);
    await page.locator('.tool:enabled').getByText('Danger check').waitFor(); await page.locator('.scene').waitFor({ state: 'detached' });
    assert.match(await pieces(page), /g4, black knight/); assert.equal(await page.locator('.taken').count(), 0); assert.ok(await fits(page));
    await tap(page, /^More$/); await turn(page, first); assert.ok(await page.locator('dialog[open]').isVisible()); await shot(page, `${name}-sheet`); await tap(page, 'Keep playing');
    await turn(page, second); assert.ok(await fits(page));
  })(),
]);
for (const shape of SHAPES) await turning(shape);
await browser.close();
console.log('The phone can be turned, folded and unfolded at any moment, and the game goes on where it was');
