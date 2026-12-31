// The timeline of the review holds still: its box, the board and the bottom row are the same at every move, held or not, so
// a spot on it is always the same move. While a finger is on it only a short line follows along. Needs Playwright with
// Chromium. Usage: node tests/e2e/timeline.js [folder for screenshots]
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { KINDS } from '../../src/graph.js';
import { APP, browser } from './game.js';

const [,, shots] = process.argv;
const PGN = readFileSync(new URL('./offline.js', import.meta.url), 'utf8').match(/^const PGN = '(.*)';$/m)[1].replaceAll('\\n', '\n');
const SIZES = [[430, 780], [430, 850], [390, 664], [375, 553], [1440, 900]];

const page = await (await browser.newContext({ viewport: { width: 430, height: 780 }, hasTouch: true, isMobile: true })).newPage();
page.setDefaultTimeout(60000); page.on('pageerror', (e) => { console.error(e.stack); process.exitCode = 1; });
const tap = (name) => page.locator('nav, .panel, dialog[open]').getByRole('button', { name }).first().click();
const finger = await page.context().newCDPSession(page);
const touch = (type, x, y) => finger.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
const look = () => page.evaluate(async () => {
  for (let i = 0; i < 2; i++) await new Promise(requestAnimationFrame); // moves of a finger arrive once a frame
  const box = (el) => { const { left, top, width, height } = document.querySelector(el).getBoundingClientRect(); return [left, top, width, height].map(Math.round); };
  const panel = document.querySelector('.panel');
  return { still: { strip: box('.timeline'), board: box('.board'), row: box('.actions') }, ply: Number(document.querySelector('#ply').value), hidden: panel.scrollHeight - panel.clientHeight,
    balloon: box('.says, .why'), face: document.querySelector('.cast .you') ? box('.cast .you') : null, scroll: [scrollY, panel.scrollTop], selected: String(getSelection()),
    extras: document.querySelectorAll('.taken, .scene, .streaks, .arrow, .stamp:not([hidden])').length };
});

await page.goto(APP); await tap('I know the rules'); await tap('Progress'); await tap('Settings'); await tap('Bring in a game');
await page.locator('#pgn').fill(PGN); await tap('Black'); await tap('Review this game'); await tap('Walk through the game');
await tap('Skip ahead'); await page.getByText(/^Highlight 1 of/).waitFor();
const last = Number(await page.locator('#ply').getAttribute('max'));
// Every stop of "Next highlight" has its mark: over its own bar, inside the strip, clear of the others, and named while it is held.
const total = Number((await page.locator('.where').textContent()).match(/of (\d+)/)[1]);
const pins = () => page.evaluate(() => {
  const strip = document.querySelector('.marks').getBoundingClientRect(), n = document.querySelectorAll('.marks rect').length;
  return [...document.querySelectorAll('.marks .pin')].map((el) => { const { left, right, top, bottom, width } = el.getBoundingClientRect(); return { left, right, isInside: top >= strip.top - 1 && bottom <= strip.bottom + 1, ply: Math.floor((((left + right) / 2 - strip.left) / strip.width) * n), kind: ['bad', 'missed', 'great'].find((kind) => el.classList.contains(kind)), isLow: bottom > (strip.top + strip.bottom) / 2 + 4, width }; });
});
let slowest = 0;
for (const [width, height] of SIZES) {
  const at = `at ${width}x${height}`;
  await page.setViewportSize({ width, height }); await page.waitForTimeout(150);
  // Every move, with its full words.
  await page.locator('#ply').fill('0'); const { still } = await look(), [left, top, wide, tall] = still.strip;
  for (let ply = 1; ply < last; ply++) { await page.locator('#ply').fill(String(ply)); assert.deepEqual((await look()).still, still, `move ${ply} ${at}`); }
  // A finger that goes there and back, and wanders off above and below. The last move is left out: it has a scene of its own.
  const spot = (ply) => left + ((ply + 0.5) / (last + 1)) * wide, middle = top + tall / 2;
  await page.waitForTimeout(1600); // a taken piece from before is still on its way
  await touch('touchStart', spot(0), middle); await page.waitForTimeout(300);
  const held = await look(); assert.equal(held.ply, 0);
  await touch('touchMove', spot(5), middle); await touch('touchMove', spot(6), middle); // the browser ignores the first few pixels
  const marks = await pins(); assert.equal(marks.length, total); assert.ok(marks.some((x) => x.isLow) && marks.some((x) => !x.isLow));
  marks.forEach((mark, i) => assert.ok(mark.isInside && mark.isLow === (mark.kind !== 'great') && (!i || mark.left >= marks[i - 1].right), `mark ${i + 1} ${at}`));
  const plies = [...Array(last).keys(), ...[...Array(last).keys()].reverse()];
  for (const ply of plies) {
    await touch('touchMove', spot(ply), middle + (ply % 5 - 2) * 60);
    const now = await look(), what = `held at move ${ply} ${at}`;
    assert.equal(now.ply, ply, what); assert.deepEqual(now.still, still, what); assert.deepEqual([now.balloon, now.face], [held.balloon, held.face], what);
    assert.ok(now.hidden <= 2, `${what}: ${now.hidden} pixels don't fit`); assert.equal(now.extras, 0, what); assert.deepEqual([now.scroll, now.selected], [[0, 0], ''], what);
    const mark = marks.find((x) => x.ply === ply), title = await page.locator('.panel h2').textContent();
    assert.equal(title, mark ? KINDS[mark.kind] : title.match(/^(You are ahead|They are ahead|About even)$/)?.[0], what);
    if (shots && ply === 13) await page.screenshot({ path: `${shots}/${width}x${height}-held.png` });
  }
  await touch('touchMove', spot(13), middle); await touch('touchEnd');
  const after = await look(); assert.equal(after.ply, 13, 'letting go stays on the move'); assert.deepEqual(after.still, still);
  await page.locator('.why, .says').first().waitFor(); if (shots) await page.screenshot({ path: `${shots}/${width}x${height}-after.png` });
  // Off both ends is the first and the last move.
  await touch('touchStart', spot(5), middle); await touch('touchMove', 1, middle); assert.equal((await look()).ply, 0); await touch('touchEnd');
}
// It keeps up on a phone: how long one step takes, on a processor slowed down four times.
await page.setViewportSize({ width: 430, height: 780 }); await finger.send('Emulation.setCPUThrottlingRate', { rate: 4 });
slowest = await page.evaluate(() => {
  const strip = document.querySelector('.timeline'), { left, top, width } = strip.getBoundingClientRect(), times = [];
  strip.setPointerCapture = () => {};
  const send = (type, part) => strip.dispatchEvent(new PointerEvent(type, { pointerId: 9, clientX: left + width * part, clientY: top + 9, bubbles: true }));
  send('pointerdown', 0.01);
  for (let i = 1; i < 26; i++) { const began = performance.now(); send('pointermove', (i + 0.5) / 27); document.body.getBoundingClientRect(); times.push(performance.now() - began); }
  send('pointerup', 0.9);
  return times.sort((a, b) => a - b).at(-3);
});
assert.ok(slowest < 60, `a step takes ${slowest} ms`);
await browser.close();
console.log(`Timeline: holds still on ${last} moves at ${SIZES.length} sizes, also under a finger; a step takes up to ${slowest.toFixed(0)} ms on a slowed-down processor`);
