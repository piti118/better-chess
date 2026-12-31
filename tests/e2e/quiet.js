// On "Marks only" and "Silent" nobody steps into the game: a move that is not allowed is shown on the board alone, a
// remark waits behind "Why?", and the next move is never held up. Needs Playwright with Chromium.
// Usage: node tests/e2e/quiet.js [folder for screenshots]
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { browser, game, replyTo } from './game.js';

const [,, shots] = process.argv;
const MATE_COMING = '6k1/8/8/8/3p4/4N3/1R4PP/R5K1 w - - 0 1', STALE = '7k/8/8/5Q2/8/8/8/K7 w - - 0 1';
const IN_CHECK = 'rnb1kbnr/pppp1ppp/8/8/4q3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 1'; // the knight on b1 can't help
const QUEEN_OUT = 'rnbqkb1r/pppp1ppp/5n2/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 3', CASTLES = 'r3k2r/pppq1ppp/2npbn2/2b1p3/2B1P3/2NPBN2/PPPQ1PPP/R3K2R w KQkq - 0 1';
const square = (page, name) => page.locator(`.sq[aria-label^="${name}"]`);
const tap = (page, name) => page.getByRole('button', { name, exact: true }).click(), sheet = (page) => page.locator('dialog.sheet');
const current = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('better-chess')).current);
const isAlone = async (page, when) => {
  assert.equal(await page.locator('.refused, .note').count(), 0, `no words ${when}`);
  assert.ok(await page.locator('.pon').isHidden(), `no teacher ${when}`);
};

await Promise.all([
  // Reported by a player: a tap on a piece that couldn't help in check brought the teacher out.
  ...['marks', 'off'].map(async (coach) => {
    const { page, play, moves } = await game({ fen: IN_CHECK, coach, face: 'dino' });
    await isAlone(page, 'in check');
    await square(page, 'b1').click();
    assert.ok(await page.evaluate(() => document.querySelector('.sq[aria-label^="b1"] svg').getAnimations().length > 0), 'it shakes its head');
    assert.equal(await page.locator('.arrow.check').count(), 1, 'the board shows what is in the way');
    await isAlone(page, 'after one try');
    if (shots) await page.screenshot({ path: join(shots, `quiet-${coach}.png`) });
    await play('d1', 'e2'); assert.equal(await moves(), 1, 'the next move goes through at once');
  }),
  // Whoever keeps trying gets the reason, still without the teacher.
  (async () => {
    const { page } = await game({ fen: IN_CHECK, coach: 'marks', face: 'dino' });
    for (let i = 0; i < 3; i++) { await isAlone(page, `before try ${i + 1}`); await square(page, 'b1').click(); }
    await page.locator('.refused').getByText("your knight can't stop that").waitFor(); assert.ok(await page.locator('.pon').isHidden());
    if (shots) await page.screenshot({ path: join(shots, 'quiet-words.png') });
  })(),
  (async () => {
    const { page } = await game({ fen: IN_CHECK, coach: 'full', face: 'dino' });
    await square(page, 'b1').click(); await page.locator('.refused').waitFor(); assert.ok(await page.locator('.pon').isVisible(), 'the coach who holds the hand explains');
    assert.ok(await page.locator('.cast .you').isVisible());
    if (shots) { await page.waitForTimeout(1000); await page.screenshot({ path: join(shots, 'full-words.png') }); }
  })(),
  // A big mistake gets its mark and a small "Why?" below the board. The mark itself is only a picture: it was hit by accident.
  (async () => {
    const { page, play, stamp, why, note, hasReplied } = await game({ fen: QUEEN_OUT, coach: 'marks', face: 'dino', delays: { play: 2500 }, reply: replyTo(QUEEN_OUT, 'd1g4', 'b8c6') });
    const places = () => page.evaluate(() => ['.board', '.cast', '.actions .tool'].map((name) => { const { x, y, width, height } = document.querySelector(name).getBoundingClientRect(); return [x, y, width, height]; }));
    const before = await places();
    await play('d1', 'g4'); await stamp.waitFor(); await why.waitFor(); assert.deepEqual(await places(), before, 'nothing moves for it'); await isAlone(page, 'after a mistake');
    await hasReplied(); await isAlone(page, 'after the answer');
    const { x, y, width, height } = await stamp.boundingBox();
    for (const [dx, dy] of [[.2, .5], [.5, .5], [.8, .5], [.5, .8]]) { await page.touchscreen.tap(x + width * dx, y + height * dy); await isAlone(page, 'after a finger on the mark'); }
    await why.click(); await note.waitFor(); assert.ok(await page.locator('.pon').isVisible(), 'asked, he comes');
  })(),
  (async () => {
    const { page, play } = await game({ fen: CASTLES, coach: 'marks', face: 'dino', reducedMotion: 'reduce' });
    await play('e1', 'g1'); await square(page, 'g1, white king').waitFor(); await isAlone(page, 'after castling');
    assert.equal(await page.getByText('You castled').count(), 0);
  })(),
  // Reported by a player: "Checkmate in 3 more moves!" stepped in without being asked, and cost them the level change.
  (async () => {
    const { page, play, stamp, why, note, moves, hasReplied } = await game({ fen: MATE_COMING, coach: 'marks', face: 'dino', delays: { play: 2500 }, reply: replyTo(MATE_COMING, 'b2b7', 'g8f8') });
    await play('b2', 'b7'); await stamp.waitFor(); await isAlone(page, 'with a checkmate coming');
    await hasReplied(); await isAlone(page, 'after the answer'); assert.equal((await current(page)).takebacks, 0);
    // The moves behind "Why?" are help. Asking first, once, and going back costs nothing.
    await why.click(); await note.waitFor(); await note.locator('.looks button').first().click();
    await sheet(page).getByText("this game won't change your level").waitFor(); if (shots) await page.screenshot({ path: join(shots, 'ask-help.png') });
    await tap(page, 'Keep playing'); assert.equal((await current(page)).takebacks, 0); assert.equal(await moves(), 2);
    await tap(page, 'Hint'); await tap(page, 'Show the hint'); await page.locator('.hint').waitFor();
    assert.deepEqual((await current(page)).help, [{ kind: 'hint', ply: 2 }]);
    await tap(page, 'Take back'); await page.waitForFunction(() => JSON.parse(localStorage.getItem('better-chess')).current.moves.length === 0);
    assert.deepEqual((await current(page)).help.map((x) => x.kind), ['hint', 'takeback']);
    await tap(page, 'More'); await sheet(page).getByText("You used a hint and took a move back, so this game won't change your level.").waitFor();
  })(),
  // A quick second tap zoomed in on whatever was not a button. Safari doesn't pass the setting on into parts that scroll.
  (async () => {
    const { page } = await game({ fen: STALE, coach: 'marks', face: 'dino' }), zooming = () => page.evaluate(() => [...document.querySelectorAll('html, body, body *')].filter((el) => getComputedStyle(el).touchAction === 'auto').map((el) => el.className || el.tagName));
    assert.deepEqual(await zooming(), []); await tap(page, 'More'); assert.deepEqual(await zooming(), []);
  })(),
  // The one thing that is held back, because it can't be undone. It is no help, and the game still counts.
  (async () => {
    const { page, play, moves } = await game({ fen: STALE, coach: 'marks', face: 'dino' });
    await play('f5', 'f7'); await page.getByRole('heading', { name: 'That would be a draw' }).waitFor(); assert.equal(await moves(), 0);
    await tap(page, 'Another move'); const { takebacks, isGuided } = await current(page); assert.deepEqual([takebacks, Boolean(isGuided)], [0, false]);
  })(),
  // Where the game doesn't count anyway, help comes right away.
  (async () => {
    const { page } = await game({ fen: IN_CHECK, coach: 'full' });
    await tap(page, 'Hint'); await page.locator('.hint').waitFor(); assert.ok(await sheet(page).isHidden());
  })(),
]);
await browser.close();
console.log('With marks only or in silence nobody steps into the game, and what the board shows never holds up the next move');
