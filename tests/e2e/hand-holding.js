// The coach who holds the player's hand: he points out real danger by himself, once and without the answer, and such a
// game leaves the level alone, also when the setting is changed halfway. Needs Playwright with Chromium.
// Usage: node tests/e2e/hand-holding.js [folder for screenshots]
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { browser, game, replyTo } from './game.js';

const shots = process.argv[2];
const shoot = (page, name) => shots && page.screenshot({ path: join(shots, `${name}.png`) });
const saved = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('better-chess')));
const QUIET = 'r1bqkbnr/ppp2ppp/2np4/4p3/4P3/2N2N2/PPPP1PPP/R1BQKB1R w KQkq - 0 4'; // nothing is in danger
const LOOSE = '4k3/pp3pp1/8/2b5/8/P3N3/1P4PP/6K1 w - - 0 1'; // the bishop attacks the knight, which nothing guards
const warning = (page) => page.getByRole('heading', { name: 'Watch your knight' });
const pick = async (page, name) => {
  await page.getByRole('button', { name: 'More', exact: true }).click();
  await page.locator('dialog').getByRole('button', { name }).click();
  await page.locator('dialog').getByRole('button', { name: 'Keep playing' }).click();
};
// Gives up and waits until the game is counted.
async function resign(page) {
  await page.getByRole('button', { name: 'More', exact: true }).click();
  await page.locator('dialog').getByRole('button', { name: 'Resign' }).click();
  await page.locator('dialog').getByRole('button', { name: /review|go over/i }).click();
  await page.waitForFunction(() => JSON.parse(localStorage.getItem('better-chess')).games[0]?.counted);
}

await Promise.all([
  // The danger is named with its attacker, without a move to play. It is said once; the red square stays.
  (async () => {
    const { page, play, hasReplied } = await game({ fen: LOOSE, coach: 'full', reply: replyTo(LOOSE, 'g1h1', 'a7a6') });
    await warning(page).waitFor();
    assert.match(await page.locator('.panel').innerText(), /can be taken by their bishop on c5/);
    assert.equal(await page.locator('.sq.danger').count(), 1);
    await shoot(page, 'danger');
    await play('g1', 'h1');
    await page.getByRole('button', { name: 'Play on' }).click().catch(() => {});
    await hasReplied();
    await page.locator('.sq.danger').waitFor();
    assert.equal(await warning(page).count(), 0, 'it is not said twice');
    const before = (await saved(page)).player.rating;
    await resign(page);
    await page.getByText('The coach held your hand, so your level stays the same.').waitFor();
    await shoot(page, 'summary');
    const { player, helped, games } = await saved(page);
    assert.deepEqual([player.rating, player.games, helped.games, games[0].isGuided], [before, 0, 1, true]);
    await page.getByRole('button', { name: 'Progress' }).click();
    await page.getByText(`Your level: ${before}`).waitFor(); await page.getByText(', helped').waitFor();
    await shoot(page, 'progress');
    await page.getByRole('button', { name: 'Play', exact: true }).click();
    await page.getByText('Holds your hand').scrollIntoViewIfNeeded();
    await shoot(page, 'setup');
  })(),
  // Without the hand-holding nothing is pointed out, and the game counts.
  ...['marks', 'off'].map(async (coach) => {
    const { page, play, hasReplied } = await game({ fen: LOOSE, coach, reply: replyTo(LOOSE, 'g1h1', 'a7a6') });
    await page.waitForTimeout(2000);
    assert.equal(await warning(page).count() + await page.locator('.sq.danger').count(), 0);
    await play('g1', 'h1'); await hasReplied();
    await resign(page);
    const { player, helped, games } = await saved(page);
    assert.deepEqual([player.games, helped, games[0].isGuided], [1, null, false]);
  }),
  // Turned on halfway, it speaks at once. Turned off again, the game still doesn't count.
  (async () => {
    const { page } = await game({ fen: LOOSE, coach: 'marks' });
    await pick(page, /^Holds your hand/); await warning(page).waitFor();
    await pick(page, /^Marks only/); await warning(page).waitFor({ state: 'detached' });
    assert.equal(await page.locator('.sq.danger').count(), 0);
    assert.equal((await saved(page)).current.isGuided, true);
  })(),
  // Turned off before it helped with anything, the game counts.
  (async () => {
    const { page, play, hasReplied } = await game({ fen: QUIET, coach: 'full', reply: replyTo(QUIET, 'h2h3', 'a7a6') });
    await pick(page, /^Marks only/);
    await play('h2', 'h3'); await hasReplied();
    assert.equal((await saved(page)).current.isGuided, false);
  })(),
  // With a checkmate of their own in sight, nothing draws them away from it.
  (async () => {
    const fen = '6k1/8/8/8/3p4/4N3/1R4PP/R5K1 w - - 0 1', { page, play, hasReplied } = await game({ fen, coach: 'full', reply: replyTo(fen, 'b2b7', 'g8f8') });
    await play('b2', 'b7');
    await page.getByRole('button', { name: "I'll find it" }).click(); await hasReplied();
    await page.waitForTimeout(2500);
    assert.equal(await warning(page).count() + await page.locator('.sq.danger').count(), 0);
  })(),
]);
await browser.close();
console.log('Real danger is pointed out once, only while the coach holds the hand, and such a game leaves the level alone');
