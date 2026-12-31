// Going over a game on a phone: at every highlight the claim and its buttons fit beside the board without scrolling, the
// reason is one tap away, and so is the way back from a line that plays. The button that shows the coach's idea is always there, in one place. The way back from anything that opens on top of
// the review is one button in one place, and the bottom row keeps its buttons where they are. Needs Playwright with Chromium.
// Usage: node tests/e2e/walk.js
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { APP, browser } from './game.js';

const PGN = readFileSync(new URL('./offline.js', import.meta.url), 'utf8').match(/^const PGN = '(.*)';$/m)[1].replaceAll('\\n', '\n');
const SIZES = [[430, 780], [390, 664], [375, 553], [430, 873, true], [375, 647, true]]; // iPhones, with Safari's bars taken off, and installed

const page = await (await browser.newContext({ viewport: { width: 430, height: 780 }, hasTouch: true, isMobile: true })).newPage();
page.setDefaultTimeout(60000); page.on('pageerror', (e) => { console.error(e.stack); process.exitCode = 1; });
const tap = (name) => page.locator('nav, .panel, dialog[open]').getByRole('button', { name }).first().click();
// In an installed app a band at the top takes some room. Chromium can't pretend to be one, so its rules are switched by hand.
const install = (isInstalled) => page.evaluate((on) => {
  window.standalone ??= [...document.styleSheets].flatMap((sheet) => [...sheet.cssRules]).filter((rule) => rule.media?.mediaText.includes('standalone')).map((rule) => [rule, rule.media.mediaText]);
  for (const [rule, media] of window.standalone) rule.media.mediaText = on ? 'all' : media;
}, isInstalled);
async function checkFits(label) {
  for (const [width, height, isInstalled] of SIZES) {
    await install(Boolean(isInstalled)); await page.setViewportSize({ width, height }); await page.waitForTimeout(60);
    const hidden = await page.locator('.panel').evaluate((el) => el.scrollHeight - el.clientHeight);
    assert.ok(hidden <= 2, `${label} at ${width}x${height}: ${hidden} pixels don't fit`);
  }
}

await page.goto(APP); await tap('I know the rules'); await tap('Progress'); await tap('Settings'); await tap('Bring in a game');
await page.locator('#pgn').fill(PGN); await tap('White'); await tap('Review this game'); await tap('Walk through the game');
const where = page.locator('.where');
await page.getByText(/^Highlight 1 of/).waitFor();
const total = Number((await where.textContent()).match(/of (\d+)/)[1]);
// Where the buttons of the bottom row are, as { label: [left, right] }, at the first size.
async function places() {
  await install(false); await page.setViewportSize({ width: 430, height: 780 }); await page.waitForTimeout(60);
  return page.locator('.actions').evaluate((row) => Object.fromEntries([...row.querySelectorAll('button:not(.read-more)')].map((el) => { const { left, right } = el.getBoundingClientRect(); return [el.textContent, [Math.round(left), Math.round(right)]]; })));
}
const home = await places(), tryIt = page.getByRole('button', { name: 'Let me find it' });
assert.deepEqual(Object.keys(home), ['Previous', 'Next', 'Next highlight', 'More']);
let wayBack = null, tried = 0, shownWithout = 0;
// The button that shows the coach's idea, and the ones beside it, at every size. They may never move, whatever is open or playing.
async function coachRow() {
  const seen = [];
  for (const [width, height, isInstalled] of SIZES) {
    await install(Boolean(isInstalled)); await page.setViewportSize({ width, height }); await page.waitForTimeout(60);
    seen.push(await page.locator('.foot .looks').evaluate((row) => [...row.children].map((el) => { const { left, top, width: wide, height: tall } = el.getBoundingClientRect(); return [el.textContent, ...[left, top, wide, tall].map(Math.round), document.elementFromPoint(left + wide / 2, top + tall / 2)?.closest('button') === el]; })));
  }
  return seen;
}
async function checkWayBack(label) {
  const now = await places();
  assert.equal(Object.keys(now)[0], 'Back to review', label); wayBack ??= now['Back to review'];
  assert.deepEqual(now['Back to review'], wayBack, `${label}: the way back moved`);
  assert.equal(await page.locator('.leave').innerText(), 'Review', label);
  return now;
}
// Tries the first highlight that allows it again: once badly, by playing the same move, and then goes back.
async function checkTrying(stop) {
  if (!await tryIt.isVisible() && await page.getByRole('button', { name: 'Why?' }).isVisible()) await tap('Why?');
  if (tried || !await tryIt.isVisible()) return;
  const [from, to] = await page.locator('.sq.last').evaluateAll((els) => els.sort((a) => (/, (white|black) /.test(a.getAttribute('aria-label')) ? 1 : -1)).map((el) => el.getAttribute('aria-label').slice(0, 2)));
  tried++; await tryIt.click(); await page.getByRole('heading', { name: 'Find a better move' }).waitFor(); await checkWayBack('trying a move'); await checkFits('trying a move');
  await page.locator('.sq.mine').first().waitFor();
  for (const name of [from, to]) await page.locator(`.sq[aria-label^="${name}"]`).click();
  await page.getByRole('button', { name: 'Try again' }).waitFor(); await checkWayBack('a wrong try'); await page.locator('.result.shown').waitFor(); await checkFits('a wrong try');
  await tap('Back to review'); await page.getByText(new RegExp(`^Highlight ${stop} of`)).waitFor(); assert.deepEqual(await places(), home, 'back in the review');
}
for (let i = 1; i <= total; i++) {
  await page.getByText(new RegExp(`^Highlight ${i} of`)).waitFor();
  await checkFits(`highlight ${i}`);
  // One idea at a time: what the title is about. The better move waits for its button.
  assert.ok(await page.locator('.arrows .arrow').count() <= 1); assert.equal(await page.locator('.arrow.best').count(), 0);
  // A piece that was simply taken for free has nothing to play out, so it has no button.
  if (!await page.locator('.foot .looks').count()) {
    assert.match(await page.locator('.why h2').innerText(), /^(This wins a \w+|Checkmate!)$/); shownWithout++;
    if (i < total) { await tap('Next highlight'); await page.getByRole('button', { name: 'Skip ahead' }).waitFor(); await tap('Skip ahead'); }
    continue;
  }
  const row = await coachRow();
  for (const [first, ...rest] of row) { assert.match(first[0], /^Show /); assert.ok(rest.every(([text, , top]) => top === first[2]), `highlight ${i}: one row`); assert.ok([first, ...rest].every((el) => el.at(-1)), `highlight ${i}: a button is covered`); }
  const why = page.locator('.why'), reason = why.locator('.reason');
  if (!await reason.isVisible()) {
    await tap('Why?'); assert.ok(await reason.isVisible(), 'the reason is one tap away'); assert.deepEqual(await coachRow(), row, 'the buttons stay put when the reason opens');
    await tap('Hide'); assert.ok(await reason.isHidden());
  }
  await tap(/^Show /); await page.locator('section.line .result.shown').waitFor(); assert.deepEqual(await coachRow(), row, 'the buttons stay put while a line plays');
  await tap(/^Show /); await page.getByRole('button', { name: 'Pause' }).waitFor(); await page.locator('section.line .result.shown').waitFor(); // a second tap plays it again
  await checkFits(`line of highlight ${i}`);
  const during = await checkWayBack('a line');
  if (i < total) assert.deepEqual([during['Next highlight'], during.More], [home['Next highlight'], home.More], 'the rest of the row stays put');
  await tap('Back to review'); await page.locator('section.line').waitFor({ state: 'detached' }); assert.ok(await why.locator('h2').isVisible(), 'back to the words');
  await checkTrying(i);
  if (i < total) {
    await tap('Next highlight'); await page.getByRole('button', { name: 'Skip ahead' }).waitFor();
    assert.deepEqual(Object.values(await places()), Object.values(home), 'the row stays put while the moves play');
    await tap('Skip ahead');
  }
}
assert.ok(tried, 'no highlight could be tried again');
assert.ok(shownWithout < total / 2, 'most highlights can be played out');
await browser.close();
console.log(`Walk-through: ${total} highlights and their lines fit on ${SIZES.length} phone sizes`);
