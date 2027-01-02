// The speed button beside the timeline: it changes how fast moves play by themselves, also while they do, leaves no move
// out, is remembered, and never changes its size or moves anything. A tap on the board holds the moves. Needs Playwright
// with Chromium. Usage: node tests/e2e/speed.js [folder for screenshots]
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { APP, browser } from './game.js';

const [,, shots] = process.argv;
const PGN = readFileSync(new URL('./offline.js', import.meta.url), 'utf8').match(/^const PGN = '(.*)';$/m)[1].replaceAll('\\n', '\n');
const SIZES = [[430, 780], [390, 664], [375, 553], [844, 390], [820, 1180], [1180, 820], [1440, 900]];

const page = await (await browser.newContext({ viewport: { width: 430, height: 780 }, hasTouch: true, deviceScaleFactor: shots ? 2 : 1 })).newPage();
page.setDefaultTimeout(60000); page.on('pageerror', (e) => { console.error(e.stack); process.exitCode = 1; });
const tap = (name) => page.locator('nav, .panel, dialog[open]').getByRole('button', { name }).first().click();
const speed = page.locator('.speed'), pick = async (name) => { while (await speed.innerText() !== name) await speed.click(); };
const ply = () => page.locator('#ply').inputValue().then(Number);
const places = () => page.evaluate(() => ['.speed', '.timeline', '.board', '.actions'].map((name) => { const { left, top, width, height } = document.querySelector(name).getBoundingClientRect(); return [left, top, width, height].map(Math.round); }));
// Notes when each move of the timeline comes, and how many pieces are still flying at that time.
const watch = () => page.evaluate(() => {
  const slider = document.querySelector('#ply'); window.seen = [];
  const look = () => { if (window.seen.at(-1)?.ply !== slider.value) window.seen.push({ ply: slider.value, at: performance.now(), flying: document.querySelectorAll('.taken').length }); window.looking = requestAnimationFrame(look); };
  cancelAnimationFrame(window.looking); look();
});
const seen = () => page.evaluate(() => window.seen.map((x) => ({ ...x, ply: Number(x.ply) })));

await page.goto(APP); await tap('I know the rules'); await tap('Progress'); await tap('Settings'); await tap('Bring in a game');
await page.locator('#pgn').fill(PGN); await tap('White'); await tap('Review this game'); await tap('Walk through the game');
await tap('Skip ahead'); await page.getByText(/^Highlight 1 of/).waitFor();
assert.equal(await speed.innerText(), 'Normal');

// One size and one place, whatever it says.
for (const [width, height] of SIZES) {
  await page.setViewportSize({ width, height }); await page.waitForTimeout(150);
  await pick('Normal'); const home = await places();
  for (const name of ['Fast', 'Slow', 'Normal']) {
    await speed.click(); assert.equal(await speed.innerText(), name); assert.deepEqual(await places(), home, `${name} at ${width}x${height}`);
    assert.ok(await speed.evaluate((el) => { const box = el.getBoundingClientRect(); return [...el.children].every((x) => { const { left, right, top, bottom } = x.getBoundingClientRect(); return left >= box.left + 3 && right <= box.right - 3 && top >= box.top + 2 && bottom <= box.bottom - 2; }); }), `${name} is cut off at ${width}x${height}`);
  }
  if (shots) await page.screenshot({ path: `${shots}/speed-${width}x${height}.png` });
}
await page.setViewportSize({ width: 430, height: 780 });

// The whole game at each speed: every move, one after another, and the pauses between them.
const middle = {};
for (const name of ['Slow', 'Normal', 'Fast']) {
  await page.locator('#ply').fill('0'); await pick(name); await watch();
  let isOn = true;
  while (isOn) { await tap('Next highlight'); await page.getByRole('button', { name: 'Skip ahead' }).waitFor(); await page.getByRole('button', { name: 'Skip ahead' }).waitFor({ state: 'detached' }); isOn = name === 'Fast' && await page.getByRole('button', { name: 'Next highlight' }).isVisible(); await page.waitForTimeout(550); }
  const moves = await seen(); assert.deepEqual(moves.map((x) => x.ply), moves.map((_, i) => i), `${name} shows every move`);
  const waits = moves.slice(2).map((x, i) => x.at - moves[i + 1].at); middle[name] = Math.min(...waits);
  assert.ok(moves.every((x) => x.flying <= 1), 'one piece flies at a time');
}
console.log('Shortest step:', Object.fromEntries(Object.entries(middle).map(([name, ms]) => [name, Math.round(ms)])));
assert.ok(middle.Fast >= 380 && middle.Fast < middle.Normal * 0.75 && middle.Slow > middle.Normal * 1.4);

// A change holds at once while moves play, and nothing else moves. A tap on the board stops there, and the big button goes on.
await page.locator('#ply').fill('0'); await pick('Slow'); const still = await places();
await tap('Next highlight'); await pick('Fast'); await page.waitForFunction(() => document.querySelector('#ply').value === '1', null, { timeout: 1000 });
assert.deepEqual(await places(), still);
await page.locator('.sq[aria-label^="e5"]').click(); const stopped = await ply(); assert.ok(stopped > 0);
await page.waitForTimeout(900); assert.equal(await ply(), stopped, 'a tap on the board stops the moves');
await tap('Next highlight'); await page.getByText(/^Highlight 1 of/).waitFor();

// A line that plays: the same speed, and a tap on the board holds it and lets it go on.
while (!await page.locator('.foot .looks').count()) { await tap('Next highlight'); await tap('Skip ahead'); }
await pick('Slow'); await tap(/^Show /); await page.locator('section.line').waitFor();
await page.locator('.sq[aria-label^="e5"]').click(); await page.getByRole('button', { name: 'Continue' }).waitFor();
await page.locator('.sq[aria-label^="e5"]').click(); await page.getByRole('button', { name: 'Pause' }).waitFor();
await pick('Fast'); await page.locator('section.line .result.shown').waitFor();
await page.locator('.sq[aria-label^="e5"]').click(); assert.ok(await page.getByRole('button', { name: 'Watch again' }).isVisible(), 'a tap after the end starts nothing');

// Remembered, and the same choice under Settings.
await page.reload(); await tap('Progress'); await tap('Settings');
assert.equal(await page.locator('.speeds [aria-pressed="true"]').innerText(), 'Fast');
if (shots) { await page.locator('.speeds').scrollIntoViewIfNeeded(); await page.screenshot({ path: `${shots}/speed-settings.png` }); }
await browser.close();
console.log(`Speed: three speeds, every move shown, still at ${SIZES.length} sizes`);
