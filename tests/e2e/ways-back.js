// Every screen goes back to where it was opened from, and the way out names that screen. Needs Playwright with Chromium.
// Usage: node tests/e2e/ways-back.js
import assert from 'node:assert/strict';
import { APP, browser } from './game.js';

const page = await (await browser.newContext({ viewport: { width: 390, height: 664 }, hasTouch: true, isMobile: true })).newPage();
page.setDefaultTimeout(20000); page.on('pageerror', (e) => { console.error(e.stack); process.exitCode = 1; });
const tap = (name) => page.locator('nav, .panel, dialog[open]').getByRole('button', { name }).first().click();
const tab = () => page.locator('nav [aria-current]').innerText();
const title = (name) => page.getByRole('heading', { name }).first().waitFor();
async function leaveTo(name) {
  assert.equal(await page.locator('.leave').innerText(), name);
  await page.locator('.leave').click();
}

await page.goto(APP);
await tap('Take the placement test'); await leaveTo(''); await title('Have you played chess?');
await tap('I know the rules');

await tap('Progress'); await tap('Settings'); await tap('Take the placement test'); await leaveTo('Settings'); await title('Settings');
await tap('Bring in a game'); assert.equal(await tab(), 'Progress'); await tap('Cancel'); await title('Settings'); await tap('Back to progress'); await title('Your progress');
await tap("What's new"); assert.equal(await tab(), 'Progress'); await tap('Back to progress'); await title('Your progress');
await tap('Practice'); await title('Practice');

await tap('How the pieces move'); await tap('Start from the beginning'); await leaveTo('Lessons');
await title('How the pieces move'); await tap('Back to practice'); await title('Practice');
await tap('Endings'); await title('Endings'); await tap('One rook'); await leaveTo('Endings'); await title('Endings'); await tap('One rook'); await tap('Skip'); await leaveTo('Endings'); await title('Endings');
await tap('Back to practice'); await title('Practice');
await tap('Daily 5'); await leaveTo('Practice'); await title('Practice');

// A game from the list stays under Progress all the way through its review.
await tap('Progress'); await tap('Settings'); await tap('Bring in a game'); await page.locator('#pgn').fill('1. e4 e5 2. Qh5 Nf6 3. Qxe5+ Be7'); await tap('Review this game');
await page.getByRole('button', { name: 'Walk through the game' }).waitFor({ timeout: 60000 }); assert.equal(await tab(), 'Progress');
await tap('Walk through the game'); await leaveTo('Summary'); assert.equal(await tab(), 'Progress');
await tap('Back to your games'); await title('Your progress');
await page.locator('.games button').first().click(); await page.getByRole('button', { name: 'Back to your games' }).waitFor(); assert.equal(await tab(), 'Progress');

await browser.close();
console.log('Every way out names the screen it goes back to, and goes there');
