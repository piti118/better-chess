// The screen stays on at a board and while the coach goes through a game, and a review that is cut short carries on
// where it stopped. Run after `npm run build`. Usage: node tests/e2e/awake.js
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';

const { chromium } = createRequire(import.meta.url)('playwright');
const url = new URL('../../dist/better-chess.html', import.meta.url).href, pgn = readFileSync(new URL('../games/queens-left-hanging.pgn', import.meta.url), 'utf8');
const browser = await chromium.launch(), page = await (await browser.newContext({ viewport: { width: 393, height: 852 }, hasTouch: true })).newPage();
page.setDefaultTimeout(120000);
page.on('pageerror', (error) => { throw error; });
await page.addInitScript(() => {
  window.locks = []; window.jobs = 0;
  Object.defineProperty(navigator, 'wakeLock', { value: { request: async () => { const lock = { released: false, release: async () => { lock.released = true; } }; window.locks.push(lock); return lock; } } });
  window.Worker = class extends window.Worker { postMessage(job) { if (job.kind === 'analyze') window.jobs++; super.postMessage(job); } };
});
const isOn = () => page.evaluate(() => window.locks.filter((lock) => !lock.released).length === 1), jobs = () => page.evaluate(() => window.jobs);
const becomes = (on) => page.waitForFunction((want) => window.locks.some((lock) => !lock.released) === want, on);
const tap = (name) => page.getByRole('button', { name }).first().click(), saved = () => page.evaluate(() => JSON.parse(localStorage.getItem('better-chess')).games[0]);

await page.goto(url); await tap('I know the rules');
await tap('Progress'); await becomes(false);
await tap('Settings'); await tap('Bring in a game'); await page.locator('#pgn').fill(pgn);
const began = Date.now();
await tap('Review this game'); await becomes(true);
await page.waitForFunction(() => { const { looks } = JSON.parse(localStorage.getItem('better-chess')).games[0] ?? {}; return looks && Object.keys(looks.quick).length > 15; });
const half = Object.keys((await saved()).looks.quick).length, total = (await saved()).moves.length + 1;
assert.ok(half < total, 'the review was cut short in the middle');
await page.reload();
await tap('Progress'); await page.locator('.games button').first().click(); await becomes(true);
await page.getByRole('button', { name: 'Walk through the game' }).waitFor(); await becomes(false);
const took = Date.now() - began, game = await saved(), asked = await jobs();
assert.ok(game.isChecked && game.scores.length === total && !game.looks, 'the review is finished, and its notes are gone');
await page.reload(); await tap('Progress'); await page.locator('.games button').first().click(); await page.getByRole('button', { name: 'Walk through the game' }).waitFor();
assert.equal(await jobs(), 0, 'a finished review is not done again');
await tap('Walk through the game'); await becomes(true); assert.ok(await isOn());
await page.evaluate(() => { for (const lock of window.locks) lock.released = true; document.dispatchEvent(new Event('visibilitychange')); }); await becomes(true);
await browser.close();
console.log(`The screen stays on while it should. A review cut short after ${half} of ${total} looks carried on with ${asked} more, ${(took / 1000).toFixed(1)} s in all`);
