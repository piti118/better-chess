// Where a picked-up piece would be lost is marked before it moves there: a tap on a mark says who takes it, a second tap
// goes there, dragging is never stopped, and only the coach who holds the hand does this. Needs Playwright with Chromium.
// Usage: node tests/e2e/unsafe.js [folder for screenshots] [look]
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { browser, game, replyTo } from './game.js';

const [,, shots, look = 'sky'] = process.argv;
const shoot = (page, name) => shots && page.screenshot({ path: join(shots, `${look}-${name}.png`) });
const ITALIAN = 'r1bqkb1r/pppp1ppp/2n2n2/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4';
const marked = (page) => page.locator('.sq.unsafe').evaluateAll((all) => all.map((el) => el.getAttribute('aria-label').slice(0, 2)).sort());
const square = (page, name) => page.locator(`.sq[aria-label^="${name}"]`);
const middle = async (page, name) => { const { x, y, width, height } = await square(page, name).boundingBox(); return [x + width / 2, y + height / 2]; };

await Promise.all([
  (async () => {
    const { page, moves } = await game({ fen: ITALIAN, coach: 'full', look, reply: replyTo(ITALIAN, 'c4a6', 'b7a6') });
    const board = await page.locator('.board').boundingBox();
    await square(page, 'c4').click(); await page.locator('.sq.unsafe').first().waitFor();
    assert.deepEqual(await marked(page), ['a6', 'e6', 'f7']);
    await page.getByText("The warning sign means you'd lose the piece there").waitFor();
    await shoot(page, 'signs');
    await square(page, 'a6').click();
    await page.getByRole('heading', { name: 'They can take your bishop there' }).waitFor();
    assert.match(await page.locator('.panel').innerText(), /can be taken by their pawn on b7/);
    assert.equal(await page.locator('.arrow.bad').count(), 1); assert.equal(await moves(), 0, 'the first tap only asks');
    await shoot(page, 'why');
    // Another marked square is asked about in its turn, and another piece puts the words away.
    await square(page, 'e6').click(); await page.locator('.panel').getByText('bishop on e6 can be taken').waitFor(); assert.equal(await moves(), 0);
    await square(page, 'f3').click(); assert.equal(await page.locator('.arrow').count(), 0); assert.deepEqual(await marked(page), ['d4', 'e5', 'h4'].filter((x) => x !== 'h4'));
    await square(page, 'c4').click();
    assert.equal(await page.getByText('The warning sign means').count(), 0, 'explained until the player has asked once');
    assert.deepEqual(await page.locator('.board').boundingBox(), board, 'the board stays where it is');
    for (let i = 0; i < 2; i++) await square(page, 'a6').click();
    await page.waitForFunction(() => JSON.parse(localStorage.getItem('better-chess')).current.moves[0] === 'c4a6');
    assert.equal(await page.locator('.sq.unsafe').count(), 0);
  })(),
  // Dragging over a mark says why, leaving it takes the words away, and dropping there plays the move.
  (async () => {
    const { page, moves } = await game({ fen: ITALIAN, coach: 'full', look });
    await page.mouse.move(...await middle(page, 'c4')); await page.mouse.down(); await page.locator('.sq.unsafe').first().waitFor();
    await page.mouse.move(...await middle(page, 'a6'), { steps: 6 }); await page.getByRole('heading', { name: 'They can take your bishop there' }).waitFor();
    assert.equal(await page.getByText('Tap again').count(), 0);
    assert.ok(await page.locator('.dragging').count(), 'the piece is still held');
    await page.mouse.move(...await middle(page, 'd5'), { steps: 4 }); await page.getByRole('heading', { name: 'They can take your bishop there' }).waitFor({ state: 'detached' });
    await page.mouse.move(...await middle(page, 'a6'), { steps: 4 }); await page.mouse.up();
    assert.equal(await moves(), 1);
  })(),
  // Without the hand-holding there are no marks, one tap moves, and the game counts.
  ...['marks', 'off'].map(async (coach) => {
    const { page, play, moves } = await game({ fen: ITALIAN, coach, look });
    await page.waitForTimeout(1500);
    await square(page, 'c4').click(); assert.equal(await page.locator('.sq.unsafe').count(), 0); await square(page, 'c4').click();
    await play('c4', 'a6'); assert.equal(await moves(), 1);
    assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('better-chess')).current.isGuided), false);
  }),
]);
await browser.close();
console.log('Squares where a piece would be lost are marked first, a tap says who takes it, and going there stays possible');
