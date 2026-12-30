// A capture can be played as a battle. It keeps to the setting, is short, goes away with a tap, and the taken piece
// still flies to the pile. Needs Playwright with Chromium. Usage: node tests/e2e/battle.js
import assert from 'node:assert/strict';
import { browser, game, replyTo } from './game.js';

const MINE = '4k3/ppp2ppp/8/3p4/8/2N5/PPP2PPP/4K3 w - - 0 1', THEIRS = '4k3/ppp2ppp/5n2/8/4P3/8/PPP2PPP/4K3 w - - 0 1';
const FREE_QUEEN = '4k3/ppp2ppp/8/3q4/8/2N5/PPP2PPP/3RK3 w - - 0 1';
const iTake = (options) => game({ fen: MINE, coach: 'off', reply: replyTo(MINE, 'c3d5', 'a7a6'), delays: { play: 2500 }, ...options });
const isOver = async (page) => { await page.locator('.scene').waitFor({ state: 'detached' }); assert.equal(await page.locator('.staged, .offstage').count(), 0); };
const landed = async (page) => { await page.locator('.taken').waitFor(); await page.locator('.taken').waitFor({ state: 'detached' }); assert.deepEqual([await page.locator('.tally .new').count(), await page.locator('.tally.waiting').count()], [1, 0]); };
// Counts every scene from now on, and how long the last one stayed up.
const watch = (page) => page.evaluate(() => {
  window.scenes = 0; let began = 0;
  new MutationObserver((all) => { for (const { addedNodes, removedNodes } of all) {
    if ([...addedNodes].some((el) => el.classList?.contains('scene'))) { window.scenes++; began = performance.now(); window.fighters = [...document.querySelectorAll('.fighter')].map((el) => el.getAttribute('class')); }
    if ([...removedNodes].some((el) => el.classList?.contains('scene'))) window.sceneTime = performance.now() - began;
  } }).observe(document.querySelector('.board'), { childList: true });
});
const scenes = (page) => page.evaluate(() => window.scenes);

await Promise.all([
  // Either side takes, in both kinds of look.
  ...['sky', 'classic'].flatMap((look) => [
    async () => {
      const { page, play, hasReplied } = await iTake({ battles: 'all', look });
      await watch(page); await play('c3', 'd5'); await page.waitForFunction(() => window.scenes);
      assert.deepEqual(await page.evaluate(() => window.fighters), ['fighter dark-one of-theirs', 'fighter light-one of-mine']);
      assert.equal(await page.locator('.sq[aria-label^="d5,"]').getAttribute('aria-label'), 'd5, white knight');
      await isOver(page); assert.ok(await page.evaluate(() => window.sceneTime) < 1500, 'the fight is short');
      await landed(page); await hasReplied(); assert.equal(await scenes(page), 1);
    },
    async () => {
      const { page, play } = await game({ fen: THEIRS, coach: 'off', look, battles: 'all', reply: replyTo(THEIRS, 'a2a3', 'f6e4') });
      await play('a2', 'a3'); await page.locator('.battle .of-mine.light-one').waitFor(); await isOver(page); await landed(page);
    },
  ]),
  // A tap ends it at once and does nothing else, and the piece still flies.
  async () => {
    const { page, play } = await game({ fen: THEIRS, coach: 'off', battles: 'all', reply: replyTo(THEIRS, 'a2a3', 'f6e4') });
    await play('a2', 'a3'); await page.locator('.battle').waitFor(); await page.locator('.board').click({ position: { x: 70, y: 320 } });
    assert.equal(await page.locator('.scene').count(), 0); await isOver(page); assert.equal(await page.locator('.selected').count(), 0); await landed(page);
  },
  // Only a pawn, battles switched off, and reduced motion: nothing plays.
  ...[{}, { battles: 'off' }, { battles: 'all', reducedMotion: 'reduce' }].map((options) => async () => {
    const { page, play, hasReplied } = await iTake(options);
    await watch(page); await play('c3', 'd5'); await hasReplied(); assert.equal(await scenes(page), 0);
  }),
  // Off is for every capture, also of a queen. It can be chosen during a game, and it is remembered.
  async () => {
    const { page, play, hasReplied } = await game({ fen: FREE_QUEEN, coach: 'off', reply: replyTo(FREE_QUEEN, 'c3d5', 'a7a6') });
    await page.getByRole('button', { name: 'More', exact: true }).click();
    const choice = page.getByRole('group', { name: 'Battle scenes' });
    assert.equal(await choice.getByRole('button', { name: 'Important only' }).getAttribute('aria-pressed'), 'true');
    await choice.getByRole('button', { name: 'Off' }).click(); await page.getByRole('button', { name: 'Close' }).click();
    assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('better-chess')).battles), 'off');
    await watch(page); await play('c3', 'd5'); await hasReplied(); assert.equal(await scenes(page), 0);
  },
  // Put down by hand, the piece doesn't travel twice: it jumps on the spot.
  async () => {
    const { page } = await iTake({ battles: 'all' });
    await page.locator('.sq[aria-label^="c3,"]').dragTo(page.locator('.sq[aria-label^="d5,"]')); await page.locator('.battle').waitFor();
    await isOver(page); assert.equal(await page.locator('.sq[aria-label^="d5,"]').getAttribute('aria-label'), 'd5, white knight'); await landed(page);
  },
  // Leaving in the middle of it leaves nothing behind.
  async () => {
    const { page, play } = await iTake({ battles: 'all' });
    await play('c3', 'd5'); await page.locator('.battle').waitFor(); await page.getByRole('button', { name: 'Leave' }).click();
    await isOver(page); await page.getByRole('button', { name: 'Save it for later' }).click(); assert.equal(await page.locator('.taken').count(), 0);
  },
].map((run) => run()));
await browser.close();
console.log('Battles keep to the setting, end with a tap, and the taken piece still flies to the pile');
