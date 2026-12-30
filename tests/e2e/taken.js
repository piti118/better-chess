// A taken piece flies from its square to the pile, stands out there until the next move, and can be seen again.
// Needs Playwright with Chromium. Usage: node tests/e2e/taken.js
import assert from 'node:assert/strict';
import { browser, game, replyTo } from './game.js';

const LOSS = '4k3/6pp/8/8/3p4/P1N5/6PP/4K3 w - - 0 1', PASSING = '4k3/6pp/8/8/3p4/8/4P1PP/4K3 w - - 0 1';
const flights = (page) => page.evaluate(() => { // where every taken piece starts
  window.flights = [];
  new MutationObserver((all) => all.flatMap(({ addedNodes }) => [...addedNodes]).filter((el) => el.className === 'taken').forEach((el) => {
    const a = el.getBoundingClientRect(), x = a.left + a.width / 2, y = a.top + a.height / 2;
    window.flights.push([...document.querySelectorAll('.sq')].find((sq) => { const b = sq.getBoundingClientRect(); return x > b.left && x < b.right && y > b.top && y < b.bottom; }).getAttribute('aria-label').slice(0, 2));
  })).observe(document.body, { childList: true });
});
const settled = async (page) => { await page.locator('.scene').waitFor({ state: 'detached' }); await page.locator('.taken').waitFor({ state: 'detached' }); assert.equal(await page.locator('.tally.waiting').count(), 0); };

async function rivalTakes(fen, [from, to], reply, square, words, look) {
  const { page, play } = await game({ fen, coach: 'off', look, reply: replyTo(fen, from + to, reply), repliesOnce: true });
  await flights(page); await play(from, to);
  await page.locator('.tally.waiting .set').first().waitFor({ state: 'attached' }); assert.equal(await page.locator('.tally .set').isVisible(), false, 'no empty box while the piece is on its way');
  await page.locator('.panel').getByText(words).waitFor(); await settled(page);
  assert.deepEqual(await page.evaluate(() => window.flights), [square]);
  assert.equal(await page.locator('.tally .new').count(), 1, 'the newest piece stands out');
  // It can be seen again, from the words and from the pile, and the game stays as it is.
  await page.getByRole('button', { name: 'Show again' }).click(); await page.locator('.taken').waitFor(); await settled(page);
  await page.locator('.tally').click(); await page.locator('.taken').waitFor(); await settled(page);
  assert.equal((await page.evaluate(() => window.flights)).length, 3);
  await play('h2', 'h3');
  await page.locator('.panel').getByText(words).waitFor({ state: 'detached' }); assert.equal(await page.locator('.tally .new').count(), 0);
}
await Promise.all([
  rivalTakes(LOSS, ['a3', 'a4'], 'd4c3', 'c3', 'Their pawn took your knight on c3.', 'sky'),
  rivalTakes(PASSING, ['e2', 'e4'], 'd4e3', 'e4', 'Your pawn jumped to e4, past theirs', 'classic'),
  (async () => { // the coach's remark leaves room for it
    const { page, play } = await game({ fen: LOSS, coach: 'full', reply: replyTo(LOSS, 'a3a4', 'd4c3') });
    await play('a3', 'a4'); await page.getByRole('button', { name: 'Play on' }).click(); await page.locator('.panel .note').waitFor(); await page.locator('.panel').getByText('Their pawn took your knight on c3.').waitFor();
  })(),
  (async () => { // the player takes, and nothing moves with reduced motion
    const { page, play } = await game({ fen: '4k3/6pp/8/3p4/4P3/8/6PP/4K3 w - - 0 1', coach: 'off', reducedMotion: 'reduce' });
    await flights(page); await play('e4', 'd5'); await page.locator('.tally .new').waitFor();
    assert.deepEqual(await page.evaluate(() => window.flights), []);
  })(),
  (async () => { // in an installed app a solid band lies over the top of the page, and the pile stays clear of it
    const { page, play } = await game({ fen: LOSS, coach: 'off', reply: replyTo(LOSS, 'a3a4', 'd4c3') });
    // Chromium can't pretend to be an installed app, so the rules for one are switched on by hand.
    const rules = await page.evaluate(() => [...document.styleSheets].flatMap((sheet) => [...sheet.cssRules]).filter((rule) => rule.media?.mediaText.includes('standalone')).map((rule) => { rule.media.mediaText = 'all'; }).length);
    assert.ok(rules > 0);
    await play('a3', 'a4'); await page.locator('.tally .new').waitFor(); await settled(page);
    const [band, ...tops] = await page.evaluate(() => [document.querySelector('.top-edge').getBoundingClientRect().bottom, ...[...document.querySelectorAll('header button, .tally .set')].filter((el) => el.offsetWidth).map((el) => el.getBoundingClientRect().top)]);
    assert.ok(band > 10 && tops.length > 2 && tops.every((top) => top >= band), `the band ends at ${band}, the header has ${tops}`);
  })(),
]);
await browser.close();
console.log('Taken pieces fly to the pile from where they stood, also in passing, and can be seen again');
