// A tap on the taken pieces says how the game stands. It moves nothing, costs nothing unless the coach adds something
// from the engine, and it follows the game while it is open. Needs Playwright with Chromium.
// Usage: node tests/e2e/standing.js [folder for screenshots]
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { browser, game, replyTo } from './game.js';

const shots = process.argv[2];
const shoot = (page, name) => shots && page.screenshot({ path: join(shots, `${name}.png`) });
const current = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('better-chess')).current);
const boxes = (page) => page.evaluate(() => ['header', '.board', '.panel', '.actions', '.tally'].map((name) => { const { x, y, width, height } = document.querySelector(name).getBoundingClientRect(); return [name, x, y, width, height].join(' '); }));
const DRAWISH = '2B4k/8/p5RK/8/8/8/8/r7 w - - 0 1';
const UP_BUT_LOST = 'r5k1/p4ppp/1b6/8/3Q4/8/6PP/1N4K1 w - - 0 1'; // the bishop pins the queen to the king

await Promise.all([
  ...[['off', 390, 664], ['marks', 430, 780], ['full', 375, 553]].map(async ([coach, width, height]) => {
    const { page, play, hasReplied } = await game({ fen: DRAWISH, coach, reply: replyTo(DRAWISH, 'c8f5', 'a1h1') });
    await page.setViewportSize({ width, height });
    const note = page.locator('.tally-note'), before = await boxes(page);
    assert.equal(await note.isVisible(), false, 'it never opens by itself');
    assert.equal(await page.locator('.tally > b').innerText(), "You're ahead", 'whose lead it is shows without a tap');
    await shoot(page, `closed-${coach}`);
    await page.locator('.tally').click();
    await note.getByText('Not a draw, but hard to win').waitFor(); await note.getByText('If the rooks are swapped').waitFor();
    await shoot(page, `open-${coach}`);
    assert.deepEqual(await boxes(page), before, 'nothing moves');
    const box = await note.boundingBox();
    assert.ok(box.x >= 0 && box.x + box.width <= width && box.y + box.height <= height, 'it fits on the screen');
    const { isGuided, takebacks } = await current(page);
    assert.deepEqual([Boolean(isGuided), takebacks], [false, 0], 'looking is not help');
    await page.locator('.panel').click({ position: { x: 5, y: 5 } });
    assert.equal(await note.isVisible(), false);
    await page.getByRole('button', { name: 'More', exact: true }).click();
    await page.locator('dialog .stands').getByText('Not a draw, but hard to win.').waitFor();
    await shoot(page, `more-${coach}`);
  }),
  // The pieces tell the wrong story: only the coach who holds the hand says so, and then the game doesn't count.
  ...['full', 'marks'].map(async (coach) => {
    const { page } = await game({ fen: UP_BUT_LOST, coach });
    await page.locator('.tally').click();
    const added = page.locator('.tally-note').getByText(/pieces aren't everything|They can checkmate you|closer than/);
    if (coach === 'full') { await added.waitFor(); await shoot(page, 'added'); assert.equal((await current(page)).isGuided, true); return; }
    await page.waitForTimeout(3000);
    assert.equal(await added.count(), 0); assert.equal(Boolean((await current(page)).isGuided), false);
  }),
]);
await browser.close();
console.log('A tap on the taken pieces says how the game stands, moves nothing and costs nothing');
