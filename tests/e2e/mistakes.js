// The list of mistakes to fix: only real ones, and one that was looked at in the review leaves it. A list saved by an
// older version is sorted at the start. Run after `npm run build`. Usage: node tests/e2e/mistakes.js [folder for screenshots]
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const { chromium } = createRequire(import.meta.url)('playwright'), [,, shots] = process.argv;
const url = new URL('../../dist/better-chess.html', import.meta.url).href, pgn = readFileSync(new URL('../games/knight-given-away.pgn', import.meta.url), 'utf8');
const browser = await chromium.launch(), page = await (await browser.newContext({ viewport: { width: 393, height: 760 }, deviceScaleFactor: 2, hasTouch: true, reducedMotion: 'reduce' })).newPage();
page.setDefaultTimeout(60000);
page.on('pageerror', (error) => { throw error; });
const tap = (name) => page.getByRole('button', { name }).first().click(), saved = () => page.evaluate(() => JSON.parse(localStorage.getItem('better-chess')).cards);
const shot = async (name) => { if (shots) await page.screenshot({ path: join(shots, `mistakes-${name}.png`) }); };
const left = (words) => page.locator('.tile', { hasText: 'Your mistakes' }).getByText(words).waitFor();
const openTab = async (name) => { const leave = page.locator('header .leave'); while (await leave.isVisible()) await leave.click(); await page.getByRole('navigation').getByRole('button', { name }).click(); };

await page.goto(url); await tap('I know the rules');
await openTab('Practice'); await left('None waiting'); await shot('none');
await openTab('Progress'); await tap('Settings'); await tap('Bring in a game'); await page.locator('#pgn').fill(pgn); await tap('Review this game');
await page.getByRole('button', { name: 'Practice just the 3 mistakes' }).waitFor();
await openTab('Practice'); await left('3 left'); await shot('some');
assert.ok(!/\d/.test(await page.getByRole('navigation').innerText()), 'no number on the tab');

await openTab('Progress'); await page.locator('.games button').first().click();
await page.locator('.highlights button').filter({ hasText: 'Move 9' }).click();
await page.getByRole('button', { name: 'Let me find it' }).waitFor();
await openTab('Practice'); await left('2 left');
assert.equal((await saved()).length, 3, 'nothing is deleted');

// As an older version saved it.
await page.evaluate(() => { const d = JSON.parse(localStorage.getItem('better-chess')); for (const card of d.cards) delete card.place; localStorage.setItem('better-chess', JSON.stringify(d)); Storage.prototype.setItem = () => {}; });
await page.reload(); await openTab('Practice'); await left('3 left');
await browser.close();
console.log('Only real mistakes are to fix, and one that was looked at leaves the list');
