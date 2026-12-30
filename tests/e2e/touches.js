// The small touches: they show, they leave nothing behind, they never hold the player up, and reduced motion has none.
// Needs Playwright with Chromium. Usage: node tests/e2e/touches.js
import assert from 'node:assert/strict';
import { browser, game, replyTo } from './game.js';

const OPEN = 'rnbqkbnr/ppp1pppp/8/3p4/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2', PINNED = '4k3/6pp/8/8/4r3/8/3PNPPP/4K3 w - - 0 1', MATE = '6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1';
const LEFTOVERS = '.touch, .party, .sliding';
// Remembers every small bit that was ever shown.
const watch = (page) => page.evaluate(() => {
  window.seen = [];
  new MutationObserver((all) => all.flatMap((x) => [...x.addedNodes]).forEach((el) => { for (const bit of [el, ...(el.querySelectorAll?.('i') ?? [])]) if (/puff|chip|twinkle|party/.test(bit.className ?? '')) window.seen.push(bit.className); })).observe(document.body, { childList: true, subtree: true });
});
const seen = (page) => page.evaluate(() => window.seen), isGone = (page) => page.waitForFunction((bits) => !document.querySelector(bits), LEFTOVERS, { timeout: 5000 });
// The computer's next move may be landing just then. That clears too; something left behind never does.
const isClean = async (page) => { await page.waitForTimeout(900); await isGone(page).catch(() => assert.fail('something is left behind')); };
const square = (page, name) => page.locator(`.sq[aria-label^="${name}"]`);

await Promise.all([
  ...['sky', 'classic'].map((look) => async () => {
    const { page, play } = await game({ fen: OPEN, coach: 'off', look, reply: replyTo(OPEN, 'e4d5', 'd8d5'), repliesOnce: true, delays: { play: 1500 } });
    await watch(page); await play('e4', 'd5');
    // On its way it lies over the squares it passes.
    assert.equal(await page.locator('.sq.sliding').getAttribute('aria-label'), 'd5, white pawn');
    assert.deepEqual([...new Set(await seen(page))], ['chip black']);
    await page.waitForFunction(() => window.seen.includes('chip white')); await isClean(page);
    await play('b1', 'c3'); assert.ok((await seen(page)).includes('puff')); await isClean(page);
  }),
  async () => { // no time to wait for: the next move can start while the last one still lands
    const { page, play } = await game({ fen: OPEN, coach: 'off', reply: replyTo(OPEN, 'g1f3', 'g8f6'), repliesOnce: true });
    await play('g1', 'f3'); await square(page, 'f6, black knight').waitFor(); await play('b1', 'c3'); await square(page, 'c3, white knight').waitFor(); await isClean(page);
  },
  async () => { // dropped where it can't go: back on its square, and the reason is there
    const { page } = await game({ fen: PINNED, coach: 'full' });
    await square(page, 'e2').click(); await page.locator('.refused').waitFor();
    assert.ok(await page.evaluate(() => document.querySelector('.sq[aria-label^="e2"] svg').getAnimations().length > 0), 'it shakes its head');
    const from = await square(page, 'd2').boundingBox(), to = await square(page, 'h6').boundingBox();
    await page.mouse.move(from.x + 20, from.y + 20); await page.mouse.down(); await page.mouse.move(to.x + 20, to.y + 20, { steps: 4 }); await page.mouse.up();
    await page.waitForTimeout(400);
    const back = await square(page, 'd2').locator('svg').boundingBox(); assert.ok(Math.abs(back.x - from.x) < 8 && Math.abs(back.y - from.y) < 8, 'it is back on its square');
  },
  ...[['no-preference', true], ['reduce', false]].map(([reducedMotion, isMoving]) => async () => { // a new best level
    const { page, play } = await game({ fen: MATE, coach: 'marks', reducedMotion });
    await page.evaluate(() => { const d = JSON.parse(localStorage.getItem('better-chess')); d.player = { rating: 312, spread: 120, games: 4, history: [300, 280, 305, 312] }; d.current.opponent = 600; localStorage.setItem('better-chess', JSON.stringify(d)); });
    await page.reload(); await page.locator('.sq.mine').first().waitFor(); await watch(page);
    await play('d1', 'd8'); await page.getByRole('button', { name: 'Go over the game' }).click();
    await page.locator('.level').waitFor(); await page.waitForTimeout(2200);
    const rating = await page.evaluate(() => JSON.parse(localStorage.getItem('better-chess')).player.rating);
    assert.ok(rating > 312); assert.equal(await page.locator('.level').innerText(), String(rating));
    assert.equal((await seen(page)).some((x) => x.startsWith('party')), isMoving); await isClean(page);
  }),
  async () => {
    const { page, play } = await game({ fen: OPEN, coach: 'off', reducedMotion: 'reduce' });
    await watch(page); await play('e4', 'd5'); await page.waitForTimeout(600); assert.deepEqual(await seen(page), []);
  },
].map((run) => run()));
await browser.close();
console.log('Small touches show, leave nothing behind, hold nobody up, and stay away with reduced motion');
