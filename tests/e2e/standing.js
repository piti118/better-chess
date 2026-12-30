// A tap on the taken pieces says how the game stands. It moves nothing, costs nothing unless the coach adds something
// from the engine, and it follows the game while it is open. Needs Playwright with Chromium.
// Usage: node tests/e2e/standing.js [folder for screenshots]
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { START_FEN } from '../../src/chess.js';
import { browser, game, replyTo } from './game.js';

const shots = process.argv[2];
const shoot = (page, name) => shots && page.screenshot({ path: join(shots, `${name}.png`) });
const current = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('better-chess')).current);
const boxes = (page) => page.evaluate(() => ['header', '.board', '.panel', '.actions', '.tally'].map((name) => { const { x, y, width, height } = document.querySelector(name).getBoundingClientRect(); return [name, x, y, width, height].join(' '); }));
const DRAWISH = '2B4k/8/p5RK/8/8/8/8/r7 w - - 0 1';
const UP_BUT_LOST = 'r5k1/p4ppp/1b6/8/3Q4/8/6PP/1N4K1 w - - 0 1'; // the bishop pins the queen to the king
// Nearly everything is taken in the end. In the walk-through the way back and the move are in the same row.
const LONG = 'c2c4 b8a6 g2g3 c7c5 b1c3 a6c7 a2a3 d7d6 h2h4 b7b6 d1c2 g8f6 c2h7 h8h7 e2e3 h7h4 g3h4 g7g6 g1f3 a7a6 c3d5 f6d5 c4d5 c7d5 f1a6 c8a6 b2b4 d5b4 a3b4 c5b4 a1a6 a8a6 f3g1 b6b5 h4h5 g6h5 h1h5 d8a5 h5b5 a5b5 g1e2 b5e2 e1e2 f8g7 d2d4 g7d4 e3d4 a6a1 c1f4 e7e5 d4e5 d6e5 f4e5 a1c1 e5d6 f7f6 d6b4 c1g1 e2e3 g1g3 f2g3 e8f7 e3d2 f6f5 d2e2 f7g7 e2e3 g7g6 b4f8 f5f4 g3f4 g6h5 e3d2 h5h4 f8b4 h4h5 d2c3 h5g4 b4a3 g4f4'.split(' ');

await Promise.all([
  ...[['off', 390, 664], ['marks', 430, 780], ['full', 375, 553]].map(async ([coach, width, height]) => {
    const { page, play, hasReplied } = await game({ fen: DRAWISH, coach, reply: replyTo(DRAWISH, 'c8f5', 'a1h1') });
    await page.setViewportSize({ width, height });
    const note = page.locator('.tally-note'), before = await boxes(page);
    assert.equal(await note.isVisible(), false, 'it never opens by itself');
    assert.equal(await page.locator('.tally > b').innerText(), "You're ahead", 'whose lead it is shows without a tap');
    await shoot(page, `closed-${coach}`);
    await page.locator('.tally').click();
    await note.getByText('Not a draw, but hard to win').waitFor(); await note.getByText('You have no pawn to make a queen.').waitFor();
    await shoot(page, `open-${coach}`);
    assert.deepEqual(await boxes(page), before, 'nothing moves');
    const box = await note.boundingBox();
    assert.ok(box.x >= 0 && box.x + box.width <= width && box.y + box.height <= height, 'it fits on the screen');
    assert.ok(box.height <= 64, `it stays small: ${box.height}`);
    const { isGuided, takebacks } = await current(page);
    assert.deepEqual([Boolean(isGuided), takebacks], [false, 0], 'looking is not help');
    await page.locator('.panel').click({ position: { x: 5, y: 5 } });
    assert.equal(await note.isVisible(), false);
    await page.getByRole('button', { name: 'More', exact: true }).click();
    await page.locator('dialog .stands').getByText('Not a draw, but hard to win').waitFor();
    await page.waitForTimeout(300);
    await shoot(page, `more-${coach}`);
  }),
  // The pieces tell the wrong story: only the coach who holds the hand says so, and then the game doesn't count.
  ...['full', 'marks'].map(async (coach) => {
    const { page } = await game({ fen: UP_BUT_LOST, coach });
    await page.locator('.tally').click();
    const added = page.locator('.tally-note').getByText(/right now, they are better|They can checkmate you|closer than/);
    if (coach === 'full') { await added.waitFor(); assert.equal(await page.locator('.tally-note .has').count(), 2, 'the extra pieces of both sides are drawn'); await shoot(page, 'added'); assert.equal((await current(page)).isGuided, true); return; }
    await page.waitForTimeout(3000);
    assert.equal(await added.count(), 0); assert.equal(Boolean((await current(page)).isGuided), false);
  }),
]);
// Going over this long game keeps the engine busy, so it comes after the rest.
const { page } = await game({ fen: START_FEN, coach: 'off', reducedMotion: 'reduce' });
await page.evaluate((moves) => {
  const data = JSON.parse(localStorage.getItem('better-chess'));
  data.games = [{ ...data.current, moves, result: 0.5, counted: true }]; data.current = null;
  localStorage.setItem('better-chess', JSON.stringify(data));
}, LONG);
await page.reload();
await page.getByRole('button', { name: 'Progress' }).click(); await page.locator('.games button').first().click();
await page.getByRole('button', { name: 'Walk through the game' }).click();
await page.getByRole('button', { name: 'More', exact: true }).click(); await page.locator('dialog .moves button').last().click();
await page.locator('dialog').waitFor({ state: 'hidden' });
for (const width of [320, 375, 390, 430]) {
  await page.setViewportSize({ width, height: 664 }); await page.waitForTimeout(300);
  await shoot(page, `late-${width}`);
  const [edges, spills] = await page.evaluate(() => {
    const box = (el) => el.getBoundingClientRect(), all = [...document.querySelectorAll('header .leave, header .where, .tally .set, .tally > b')].filter((el) => el.offsetWidth);
    const inside = [...document.querySelectorAll('.tally .set > *')].filter((el) => box(el).right > box(el.parentElement).right + 1).length;
    const isApart = (a, b) => box(a).right <= box(b).left + 1 || box(b).right <= box(a).left + 1 || box(a).bottom <= box(b).top + 1 || box(b).bottom <= box(a).top + 1;
    return [all.flatMap((a, i) => all.slice(i + 1).filter((b) => !isApart(a, b)).map((b) => `${a.className || a.textContent} over ${b.className || b.textContent}`)), inside];
  });
  assert.deepEqual([edges, spills], [[], 0], `the header fits at ${width}`);
  assert.match(await page.locator('.tally > b').innerText(), /^(You're (ahead|behind)|Even)$/);
}
await browser.close();
console.log('A tap on the taken pieces says how the game stands, moves nothing and costs nothing');
