// Giving up: play again at once, go over the game, or keep playing. Every resigned game counts once, also when the app closes early.
// Run after `npm run build`: node tests/e2e/resign.js
import assert from 'node:assert/strict';
import { browser, game } from './game.js';

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const saved = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('better-chess')));
const press = (page, name) => page.locator('.panel, dialog[open]').getByRole('button', { name, exact: true }).click();
const leave = (page) => page.getByRole('button', { name: 'Leave' }).click();
const isCounted = (page) => page.waitForFunction(() => JSON.parse(localStorage.getItem('better-chess')).games[0]?.counted);
async function started(options = {}) {
  const run = await game({ fen: START, coach: 'off', ...options });
  await run.play('e2', 'e4'); await run.hasReplied();
  return run;
}

async function playAgain() {
  const { page, play, hasReplied } = await started(), before = await saved(page);
  await leave(page); await press(page, 'Resign');
  assert.deepEqual(await page.locator('dialog[open]').getByRole('button').allTextContents(), ['Resign and play again', 'Resign and go over it', 'Keep playing']);
  await press(page, 'Resign and play again');
  await page.locator('dialog[open]').waitFor({ state: 'detached' });
  const now = await saved(page);
  assert.notEqual(now.current.id, before.current.id); assert.equal(now.current.moves.length <= 1, true); assert.equal(now.current.feel, now.feel);
  await isCounted(page);
  const after = await saved(page);
  assert.equal(after.games.length, 1); assert.equal(after.games[0].result, 0); assert.equal(after.player.games, before.player.games + 1);
  assert.ok(after.player.rating < before.player.rating, 'a quick restart costs a loss');
  // The new game is playable, and the old one can still be gone over without counting again.
  if (now.current.side === 0) { await play('d2', 'd4'); await hasReplied(); }
  await leave(page); if (now.current.side === 0) await press(page, 'Save it for later');
  await page.locator('nav').getByRole('button', { name: 'Progress' }).click();
  await page.locator('.games button').first().click();
  await page.getByRole('button', { name: 'Walk through the game' }).waitFor();
  assert.equal((await saved(page)).player.games, after.player.games);
}

async function closedEarly() {
  const { page } = await started({ delays: { analyze: 1500 } }), before = await saved(page);
  await leave(page); await press(page, 'Resign'); await press(page, 'Resign and play again');
  assert.equal((await saved(page)).games[0].counted, false);
  await page.reload(); await isCounted(page);
  assert.equal((await saved(page)).player.games, before.player.games + 1);
  await page.reload(); await page.waitForTimeout(2500);
  assert.equal((await saved(page)).player.games, before.player.games + 1);
}

async function otherWays() {
  const { page } = await started(), { current } = await saved(page);
  // A double tap on Resign never answers the question, wherever it was asked.
  const twice = async () => { await page.locator('.panel, dialog[open]').getByRole('button', { name: 'Resign', exact: true }).dblclick(); await page.waitForTimeout(500); assert.equal((await saved(page)).current?.id, current.id); };
  await leave(page); await twice();
  await page.locator('dialog[open]').waitFor({ state: 'detached' });
  await page.getByRole('button', { name: 'More', exact: true }).click(); await twice();
  await leave(page); await press(page, 'Keep playing'); await page.locator('dialog[open]').waitFor({ state: 'detached' });
  await leave(page); await press(page, 'Save it for later'); await twice();
  await press(page, 'Resign'); await press(page, 'Resign and go over it');
  await page.getByRole('button', { name: 'Walk through the game' }).waitFor();
  const { games, current: next } = await saved(page);
  assert.equal(games[0].id, current.id); assert.equal(games[0].counted, true); assert.equal(next, null);
}

async function justStarted() {
  const { page } = await game({ fen: START, coach: 'off' });
  await page.getByRole('button', { name: 'More', exact: true }).click(); await press(page, 'Resign');
  await page.getByText('it will not be kept').waitFor();
  await press(page, 'Resign and play again'); await page.locator('dialog[open]').waitFor({ state: 'detached' });
  const { games, player } = await saved(page);
  assert.equal(games.length, 0); assert.equal(player.games, 0);
}

await Promise.all([playAgain(), closedEarly(), otherWays(), justStarted()]);
await browser.close();
console.log('Resigning offers another game or a review, and counts exactly once');
