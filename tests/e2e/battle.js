// A capture can be played as a battle. It keeps to the setting, is short, goes away with a tap, and the taken piece
// still flies to the pile. Needs Playwright with Chromium. Usage: node tests/e2e/battle.js
import assert from 'node:assert/strict';
import { browser, game, replyTo } from './game.js';

const MINE = '4k3/ppp2ppp/8/3p4/8/2N5/PPP2PPP/4K3 w - - 0 1', THEIRS = '4k3/ppp2ppp/5n2/8/4P3/8/PPP2PPP/4K3 w - - 0 1';
const FREE_QUEEN = '4k3/ppp2ppp/8/3q4/8/2N5/PPP2PPP/3RK3 w - - 0 1';
const iTake = (options) => game({ fen: MINE, coach: 'off', reply: replyTo(MINE, 'c3d5', 'a7a6'), delays: { play: 2500 }, ...options });
const isOver = async (page) => { await page.locator('.scene').waitFor({ state: 'detached' }); assert.equal(await page.locator('.staged, .offstage').count(), 0); };
const landed = async (page) => { await page.waitForFunction(() => window.flights && !document.querySelector('.taken')); assert.deepEqual([await page.locator('.tally .new').count(), await page.locator('.tally.waiting').count()], [1, 0]); };
// Counts every scene and every flight to the pile from now on, and how long the last scene stayed up. Both are over in about
// a second, so it happens inside the page: a slow test machine that only looks now and then would miss them.
const watch = (page) => page.evaluate(() => {
  window.scenes = 0; let began = 0;
  new MutationObserver((all) => { for (const { addedNodes, removedNodes } of all) {
    if ([...addedNodes].some((el) => el.classList?.contains('scene'))) { window.scenes++; began = performance.now(); window.fighters = [...document.querySelectorAll('.fighter')].map((el) => el.getAttribute('class')); }
    if ([...removedNodes].some((el) => el.classList?.contains('scene'))) window.sceneTime = performance.now() - began;
  } }).observe(document.querySelector('.board'), { childList: true });
  window.flights = 0;
  new MutationObserver((all) => { for (const { addedNodes } of all) if ([...addedNodes].some((el) => el.className === 'taken')) window.flights++; }).observe(document.body, { childList: true });
});
const fought = (page) => page.waitForFunction(() => window.scenes);
// Taps something the moment the fight starts, from inside the page for the same reason. `isGone`: the tap ended the fight.
const tapInFight = (page, selector) => page.evaluate((selector) => { new MutationObserver((_, me) => { if (!document.querySelector('.battle')) return; me.disconnect(); const el = document.querySelector(selector); for (const type of ['pointerdown', 'pointerup', 'click']) el.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, detail: 1 })); window.isGone = !document.querySelector('.scene'); }).observe(document.querySelector('.board'), { childList: true }); }, selector);
const scenes = (page) => page.evaluate(() => window.scenes);

await Promise.all([
  // Either side takes, in both kinds of look.
  ...['sky', 'classic'].flatMap((look) => [
    async () => {
      const { page, play, hasReplied } = await iTake({ battles: 'all', look });
      await watch(page); await play('c3', 'd5'); await fought(page);
      assert.deepEqual(await page.evaluate(() => window.fighters), ['fighter dark-one of-theirs', 'fighter light-one of-mine']);
      assert.equal(await page.locator('.sq[aria-label^="d5,"]').getAttribute('aria-label'), 'd5, white knight');
      await isOver(page); assert.ok(await page.evaluate(() => window.sceneTime) < 1500, 'the fight is short');
      await landed(page); await hasReplied(); assert.equal(await scenes(page), 1);
    },
    async () => {
      const { page, play } = await game({ fen: THEIRS, coach: 'off', look, battles: 'all', reply: replyTo(THEIRS, 'a2a3', 'f6e4') });
      await watch(page); await play('a2', 'a3'); await fought(page); assert.ok((await page.evaluate(() => window.fighters)).includes('fighter light-one of-mine')); await isOver(page); await landed(page);
    },
  ]),
  // A tap ends it at once and does nothing else, and the piece still flies.
  async () => {
    const { page, play } = await game({ fen: THEIRS, coach: 'off', battles: 'all', reply: replyTo(THEIRS, 'a2a3', 'f6e4') });
    await watch(page); await tapInFight(page, '.sq[aria-label^="b2,"]');
    await play('a2', 'a3'); await page.waitForFunction(() => window.isGone !== undefined); assert.equal(await page.evaluate(() => window.isGone), true); await isOver(page); assert.equal(await page.locator('.selected').count(), 0); await landed(page);
  },
  // A computer that answers at once still lets the piece reach the pile, and it stands out there until the player's next move.
  ...['all', 'off'].map((battles) => async () => {
    const { page, play, hasReplied } = await iTake({ battles, delays: {}, repliesOnce: true });
    await page.evaluate(() => { new MutationObserver((all) => { if (all.some(({ removedNodes }) => [...removedNodes].some((el) => el.className === 'taken'))) window.movesAtLanding = JSON.parse(localStorage.getItem('better-chess')).current.moves.length; }).observe(document.body, { childList: true }); });
    await play('c3', 'd5'); await hasReplied();
    assert.equal(await page.evaluate(() => window.movesAtLanding), 1, `the piece lands before the answer (battles: ${battles})`);
    assert.equal(await page.locator('.tally .new').count(), 1, 'the answer took nothing, so the piece still stands out');
    await play('h2', 'h3'); assert.equal(await page.locator('.tally .new').count(), 0);
  }),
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
    await choice.getByRole('button', { name: 'Off' }).click(); await page.getByRole('button', { name: 'Keep playing' }).click();
    assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('better-chess')).battles), 'off');
    await watch(page); await play('c3', 'd5'); await hasReplied(); assert.equal(await scenes(page), 0);
  },
  // Put down by hand, the piece doesn't travel twice: it jumps on the spot.
  async () => {
    const { page } = await iTake({ battles: 'all' });
    await watch(page); await page.locator('.sq[aria-label^="c3,"]').dragTo(page.locator('.sq[aria-label^="d5,"]')); await fought(page);
    await isOver(page); assert.equal(await page.locator('.sq[aria-label^="d5,"]').getAttribute('aria-label'), 'd5, white knight'); await landed(page);
  },
  // Every piece can strike and every piece but the king can lose, over any distance and in every direction.
  ...Object.entries({ e4d5: 'P/q', d4f5: 'N/r', g2c6: 'B/b', c1c6: 'R/p', c6c1: 'R/n', a6f1: 'Q/b', e3d3: 'K/n' }).map(([move, [mine, , theirs]]) => async () => {
    const [from, to] = [move.slice(0, 2), move.slice(2)], rows = Array.from({ length: 8 }, () => Array(8).fill('')), put = (square, piece) => { rows[8 - square[1]][square.charCodeAt(0) - 97] = piece; };
    put('h8', 'k'); put('h1', 'K'); put('h7', 'p'); put('h2', 'P'); if (mine === 'K') put('h1', ''); put(from, mine); put(to, theirs);
    const fen = `${rows.map((row) => row.map((piece) => piece || '1').join('').replace(/1+/g, (gap) => gap.length)).join('/')} w - - 0 1`;
    const { page, play } = await game({ fen, coach: 'off', battles: 'all', delays: { play: 9e5 } });
    await watch(page); await play(from, to); await fought(page);
    assert.equal(await page.evaluate(() => window.fighters?.length ?? 0), theirs === 'q' ? 0 : 2, 'a lost queen has her own scene');
    await isOver(page); if (theirs !== 'q') assert.ok(await page.evaluate(() => window.sceneTime) < 1500);
  }),
  // Leaving in the middle of it leaves nothing behind.
  async () => {
    const { page, play } = await iTake({ battles: 'all' });
    await watch(page); await tapInFight(page, '.leave'); await play('c3', 'd5'); await fought(page);
    await isOver(page); await page.getByRole('button', { name: 'Save it for later' }).click(); assert.equal(await page.locator('.taken').count(), 0);
  },
].map((run) => run()));
await browser.close();
console.log('Battles keep to the setting, end with a tap, and the taken piece still flies to the pile');
