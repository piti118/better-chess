// The level graph under Progress: numbers beside it, a tap or a drag reads one game, nothing moves, and the page still scrolls.
// Needs Playwright with Chromium. Usage: node tests/e2e/level.js [folder for screenshots]
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { browser, APP } from './game.js';
import { opponentRating } from '../../src/player.js';
import { emptyData, freshGame } from '../../src/store.js';

const [,, shots] = process.argv, DAY = 864e5;
const LEVELS = [238, 410, 541, 672, 640, 671, 641, 580, 636, 605, 570, 551, 605, 612, 590, 587, 548, 568, 537, 520, 499, 517, 489, 462, 444, 478, 511, 560, 543, 527, 493, 466, 521, 558, 583, 586, 595];
// `level` is what the newest games remember, older ones only know their opponent.
const gamesFor = (history) => history.map((after, i) => freshGame({
  id: `g${i}`, date: Date.now() - (history.length - i) * DAY, moves: ['e2e4', 'e7e5', 'g1f3', 'b8c6'], feel: 'challenging', counted: true, isChecked: true,
  opponent: opponentRating({ rating: history[i - 1] ?? 350 }, 'challenging'), result: i && after === history[i - 1] ? 0.5 : after > (history[i - 1] ?? 0) ? 1 : 0,
  level: i > history.length - 3 ? [history[i - 1], after] : null,
})).reverse().slice(0, 60);
async function progress({ history, games = gamesFor(history), look = 'sky', colorScheme = 'light', width = 390, height = 844 }) {
  const page = await (await browser.newContext({ viewport: { width, height }, hasTouch: true, isMobile: true, colorScheme })).newPage();
  page.setDefaultTimeout(15000); page.on('pageerror', (e) => { console.error(e.stack); process.exitCode = 1; });
  const data = { ...emptyData(), look, games, player: { rating: history.at(-1) ?? 350, spread: 80, games: history.length, history } };
  await page.addInitScript((text) => localStorage.setItem('better-chess', text), JSON.stringify(data));
  await page.goto(APP); await page.getByRole('button', { name: /^Progress/ }).click(); await page.getByRole('heading', { name: 'Your progress' }).waitFor();
  return page;
}
const reading = (page) => page.locator('.reading').innerText().then((text) => text.replace(/\s+/g, ' '));
const spot = async (page, i) => { const { x, y, width, height } = await page.locator('.spot').nth(i).boundingBox(); return [x + width / 2, y + height / 2]; };
const tops = (page) => page.evaluate(() => [...document.querySelectorAll('.plot, .reading, .games.played, .panel > *')].map((el) => { const { top, height } = el.getBoundingClientRect(); return [top, height]; }));
const shoot = async (page, name) => { if (shots) await page.screenshot({ path: join(shots, `level-${name}.png`) }); };

await Promise.all([
  (async () => {
    const page = await progress({ history: LEVELS }), before = await tops(page);
    assert.equal(await page.locator('.spot').count(), LEVELS.length); assert.deepEqual(await page.locator('.lines span').allInnerTexts(), ['300', '400', '500', '600', '700']);
    assert.match(await reading(page), /Tap the graph/); await shoot(page, 'start');
    // Anywhere in the column of a game will do.
    const [x] = await spot(page, 20), { y, height } = await page.locator('.plot').boundingBox();
    for (const at of [y + 3, y + height / 2, y + height - 3]) { await page.touchscreen.tap(x, at); assert.match(await reading(page), /^Lost Level 499, down 21 /); }
    assert.deepEqual(await tops(page), before, 'nothing moves'); await shoot(page, 'tapped');
    await page.touchscreen.tap(...await spot(page, 36)); assert.match(await reading(page), /^Won Level 595, up 9 /); await shoot(page, 'newest');
    // The first game can't be told from its opponent, and nothing is made up.
    await page.touchscreen.tap(...await spot(page, 0)); assert.equal(await reading(page), 'Level 238');
    // A drag follows the finger, also with a mouse, and out of the graph.
    const from = await spot(page, 5), to = await spot(page, 12);
    await page.mouse.move(...from); await page.mouse.down(); await page.mouse.move(from[0] + 20, from[1]); await page.mouse.move(to[0], to[1] + 200);
    assert.match(await reading(page), /^Won Level 605, up 54 /); await page.mouse.move(2000, 0); assert.match(await reading(page), /Level 595/); await page.mouse.move(...to); await page.mouse.up();
    assert.match(await reading(page), /Level 605/);
    await page.locator('.plot input').focus(); await page.keyboard.press('ArrowRight'); assert.match(await reading(page), /Level 612, up 7/);
    assert.match(await page.locator('.plot input').getAttribute('aria-valuetext'), /^Level 612, up 7\. Won\. /);
    await page.locator('.reading button').click(); await page.getByRole('button', { name: 'Back to your games' }).waitFor();
  })(),
  // A finger that starts on the graph and moves up scrolls the page, and picks nothing.
  (async () => {
    const page = await progress({ history: LEVELS }), touch = await page.context().newCDPSession(page), [x, y] = await spot(page, 10);
    const send = (type, dy) => touch.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y: y + dy }] });
    await send('touchStart', 0); for (let dy = -10; dy >= -150; dy -= 20) { await send('touchMove', dy); await page.waitForTimeout(16); } await send('touchEnd');
    await page.waitForFunction(() => scrollY > 60); assert.match(await reading(page), /Tap the graph/);
    assert.equal(await page.evaluate(() => getComputedStyle(document.querySelector('.plot')).touchAction), 'pan-y');
  })(),
  (async () => { const page = await progress({ history: [] }); await page.getByText('Your level: 350').waitFor(); assert.equal(await page.locator('.plot').count(), 0); await shoot(page, 'none'); })(),
  (async () => { const page = await progress({ history: [350] }); await page.getByText('Your level: 350').waitFor(); assert.equal(await page.locator('.plot').count(), 0); await shoot(page, 'one'); })(),
  (async () => { // The picture beside a game is of who won: the player, the rival, or both after a draw.
    const page = await progress({ history: [350, 420, 380, 380] });
    assert.deepEqual(await page.locator('.games.played li').evaluateAll((all) => all.map((el) => [el.querySelector('strong').innerText, ...[...el.querySelectorAll('.winner svg')].map((x) => (x.matches('.rival-face') ? 'rival' : 'you'))].join(' '))), ['Draw you rival', 'Lost rival', 'Won you', 'Won you']);
  })(),
  (async () => { const page = await progress({ history: [350, 420] }); await page.touchscreen.tap(...await spot(page, 1)); assert.match(await reading(page), /^Won Level 420, up 70/); await shoot(page, 'two'); })(),
  (async () => {
    const history = Array.from({ length: 200 }, (_, i) => Math.round(1580 + Math.sin(i / 6) * 60)), page = await progress({ history, width: 320, height: 568 });
    assert.equal(await page.locator('.spot').count(), 40); assert.equal(await page.getByText('Dashed').count(), 0); await page.touchscreen.tap(...await spot(page, 39)); await shoot(page, 'hundreds');
    const [words, date] = await page.evaluate(() => [...document.querySelectorAll('.reading strong, .reading button > span:last-child')].map((el) => { const { left, right } = el.getBoundingClientRect(); return { left, right }; })); assert.ok(words.right < date.left, 'the words end before the date');
  })(),
  ...(shots ? ['sky', 'festival', 'forest', 'ink', 'classic'].flatMap((look) => ['light', 'dark'].map(async (colorScheme) => {
    const page = await progress({ history: LEVELS, look, colorScheme }); await page.touchscreen.tap(...await spot(page, 20)); await shoot(page, `${look}-${colorScheme}`);
  })) : []),
]);
await browser.close();
console.log('The level graph has numbers, reads one game at a tap or a drag, and lets the page scroll');
