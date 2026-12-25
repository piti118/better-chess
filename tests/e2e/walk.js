// Going over a game on a phone: at every highlight the claim and its buttons fit beside the board without scrolling, the
// reason is one tap away, and so is the way back from a line that plays. Needs Playwright with Chromium.
// Usage: node tests/e2e/walk.js
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { APP, browser } from './game.js';

const PGN = readFileSync(new URL('./offline.js', import.meta.url), 'utf8').match(/^const PGN = '(.*)';$/m)[1].replaceAll('\\n', '\n');
const SIZES = [[430, 780], [390, 664], [375, 553]]; // iPhones, with Safari's bars taken off

const page = await (await browser.newContext({ viewport: { width: 430, height: 780 }, hasTouch: true, isMobile: true })).newPage();
page.setDefaultTimeout(60000); page.on('pageerror', (e) => { console.error(e.stack); process.exitCode = 1; });
const tap = (name) => page.locator('nav, .panel, dialog[open]').getByRole('button', { name }).first().click();
async function checkFits(label) {
  for (const [width, height] of SIZES) {
    await page.setViewportSize({ width, height }); await page.waitForTimeout(60);
    const hidden = await page.locator('.panel').evaluate((el) => el.scrollHeight - el.clientHeight);
    assert.ok(hidden <= 2, `${label} at ${width}x${height}: ${hidden} pixels don't fit`);
  }
}

await page.goto(APP); await tap('I know the rules'); await tap('Progress'); await tap('Bring in a game');
await page.locator('#pgn').fill(PGN); await tap('White'); await tap('Review this game'); await tap('Walk through the game');
const where = page.locator('.where');
await page.getByText(/^Highlight 1 of/).waitFor();
const total = Number((await where.textContent()).match(/of (\d+)/)[1]);
for (let i = 1; i <= total; i++) {
  await page.getByText(new RegExp(`^Highlight ${i} of`)).waitFor();
  await checkFits(`highlight ${i}`);
  // One idea at a time: what the title is about. The better move waits for its button.
  assert.ok(await page.locator('.arrows .arrow').count() <= 1); assert.equal(await page.locator('.arrow.best').count(), 0);
  const why = page.locator('.why'), reason = why.locator('.reason');
  if (!await reason.isVisible()) {
    await tap('Why?'); assert.ok(await reason.isVisible(), 'the reason is one tap away');
    await tap('Hide'); assert.ok(await reason.isHidden());
  }
  const proof = page.locator('.why .looks button').first();
  await proof.click(); await page.locator('section.line .result.shown').waitFor(); await checkFits(`line of highlight ${i}`);
  await proof.click(); await page.locator('section.line').waitFor({ state: 'detached' }); assert.ok(await why.locator('h2').isVisible(), 'back to the words');
  if (i < total) { await tap('Next highlight'); await tap('Skip ahead'); }
}
await browser.close();
console.log(`Walk-through: ${total} highlights and their lines fit on ${SIZES.length} phone sizes`);
