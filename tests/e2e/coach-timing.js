// The coach's remark about a move must stay until the player's next move, however the timing falls: a slow verdict
// with a fast reply, a fast verdict with a slow reply, and a reply that gives check. Needs Playwright with Chromium.
// Usage: node tests/e2e/coach-timing.js
import assert from 'node:assert/strict';
import { browser, game, replyTo } from './game.js';

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const LOOSE_ROOK = '3qk3/8/8/3p4/8/8/8/3RK3 w - - 0 1'; // taking the pawn loses the rook

const REACTED = 3000; // longer than the faces and the rival's words take

async function remarkStays(delays, face) {
  const { page, note, play, moves, hasReplied } = await game({ fen: LOOSE_ROOK, coach: 'full', delays, face, reply: replyTo(LOOSE_ROOK, 'd1d5', 'd8d5') });
  await play('d1', 'd5');
  await note.waitFor();
  const isTeacherApart = face !== 'pon';
  assert.equal(await page.locator('.pon').isVisible(), isTeacherApart, 'the teacher comes to say it, but there are never two of him');
  if (delays.play) assert.equal(await moves(), 1, 'the verdict comes before the reply');
  const words = await note.innerText();
  await hasReplied();
  for (const wait of [0, REACTED]) { await page.waitForTimeout(wait); assert.equal(await note.innerText(), words, 'the reply left the remark alone'); }
  assert.ok(!(await page.locator('.panel').innerText()).includes('Your move'));
  await play('e1', 'f2');
  await page.locator('.by-rival').waitFor();
  assert.equal(await note.count(), 0, 'the next move clears the remark');
  assert.ok(await page.locator('.pon').isHidden(), 'the teacher leaves when he has nothing to teach');
  assert.ok(await page.locator('.cast .you').isVisible(), 'the two who play stay');
}

await Promise.all([
  ...[[{ analyze: 700 }, 'dino'], [{ play: 2500 }, 'pon']].map(([delays, face]) => remarkStays(delays, face)),
  // A reply that gives check says so, and keeps the remark.
  (async () => {
    const fen = 'rnbqkbnr/pppp1ppp/8/4p3/8/5P2/PPPPP1PP/RNBQKBNR w KQkq - 0 2';
    const { page, note, why, play, hasReplied } = await game({ fen, coach: 'marks', delays: { play: 2500 }, reply: replyTo(fen, 'h2h3', 'd8h4') });
    await play('h2', 'h3'); await why.click(); await note.waitFor(); await hasReplied();
    await page.getByRole('heading', { name: 'You are in check' }).waitFor();
    assert.ok(await note.isVisible());
  })(),
  // At a blunder the game waits for the player, also when the verdict is slow.
  (async () => {
    const { page, play, moves } = await game({ fen: 'rnbqkb1r/pppp1ppp/5n2/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 3', coach: 'full', delays: { analyze: 700 } });
    await play('d1', 'g4');
    await page.getByRole('button', { name: 'Show me why' }).waitFor(); await page.waitForTimeout(REACTED);
    assert.equal(await moves(), 1, 'no reply before the player has chosen');
  })(),
  // An ordinary move passes without a word, and "Why?" brings the reason up and "Hide" puts it away again.
  (async () => {
    const { page, note, why, play, hasReplied } = await game({ fen: START, coach: 'marks', reply: replyTo(START, 'e2e4', 'e7e5') });
    await play('e2', 'e4'); await hasReplied();
    await page.getByRole('heading', { name: 'Your move' }).waitFor();
    assert.equal(await note.count(), 0);
    await why.click(); await page.locator('.note p').nth(1).waitFor(); assert.equal(await why.count(), 0);
    await page.waitForTimeout(REACTED); assert.ok(await note.isVisible());
    await note.getByRole('button', { name: 'Hide' }).click(); assert.equal(await note.count(), 0); assert.ok(await why.isVisible());
  })(),
  // While the teacher talks the player's friend waits behind him, each once, and no filter sits inside another one: an iPhone draws those in the wrong place.
  (async () => {
    const { page, play } = await game({ fen: '4k3/8/8/8/8/2q5/PP3PPP/RQ2K1NR w - - 0 1', coach: 'full', face: 'dino' });
    await play('b1', 'd3');
    await page.locator('.by-teacher .pon svg').waitFor(); await page.locator('.by-teacher .you svg').waitFor();
    const nested = await page.evaluate(() => {
      const isFiltered = (el) => getComputedStyle(el).filter !== 'none';
      return [...document.querySelectorAll('.cast *')].filter((el) => isFiltered(el) && isFiltered(el.parentElement)).map((el) => el.parentElement.className);
    });
    assert.deepEqual(nested, []);
  })(),
]);
await browser.close();
console.log("The coach's remark stays until the next move, whichever comes first, and every mark has its reason below the board");
