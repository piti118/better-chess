// Castling, a lost queen, a promotion and en passant have a scene. It must wait its turn, leave the words beside the board alone, go away with
// a tap, and leave nothing behind. Needs Playwright with Chromium. Usage: node tests/e2e/scenes.js
import assert from 'node:assert/strict';
import { browser, game, replyTo } from './game.js';

const CASTLES = 'r3k2r/pppqbppp/2n2n2/3pp3/3PP3/2N2N2/PPPQBPPP/R3K2R w KQkq - 0 1';
const FREE_QUEEN = '4k3/ppp2ppp/8/3q4/8/2N5/PPP2PPP/3RK3 w - - 0 1', LOOSE_QUEEN = '4k3/ppp2ppp/5n2/8/6Q1/8/PPP2PPP/4K3 w - - 0 1';
const TRADE = '3qk3/ppp2ppp/8/8/8/8/PPP2PPP/3QK3 w - - 0 1';
const LAST_ROW = '3qk3/2P3pp/8/8/8/8/2p3PP/3QK3 w - - 0 1'; // a pawn takes the queen and becomes one
// Runs in the page, so that a slow test machine doesn't count: how long the last scene stayed up, in ms, and its words.
const timeScenes = () => {
  let began = null;
  new MutationObserver(() => {
    const isUp = Boolean(document.querySelector('.scene'));
    if (isUp && began === null) { began = performance.now(); window.sceneWords = ''; }
    if (isUp) window.sceneWords = document.querySelector('.scene .word')?.textContent || window.sceneWords;
    if (!isUp && began !== null) { window.sceneTime = performance.now() - began; began = null; }
  }).observe(document.body, { childList: true, subtree: true });
};
const PAWNS = '8/1P1P2pp/6k1/8/8/8/p5PP/6K1 w - - 0 1';
const PASS = 'rnbqkbnr/ppp2ppp/4p3/3pP3/8/8/PPPP1PPP/RNBQKBNR w KQkq d6 0 3', PASSED = 'rnbqkbnr/ppp1pppp/8/8/3p4/7P/PPPPPPP1/RNBQKBNR w KQkq - 0 3';
const SACRIFICE = '5r1k/6pp/7N/8/2Q5/8/6PP/6K1 w - - 0 1'; // smothered mate
const LEFTOVERS = '.scene, .staged, .offstage, .lit, .flying, .actor';
const isOver = async (page) => { await page.locator('.scene').waitFor({ state: 'detached', timeout: 5000 }); assert.equal(await page.locator(LEFTOVERS).count(), 0, 'the scene leaves nothing behind'); };
const pieceOn = (page, name) => page.locator(`.sq[aria-label^="${name},"]`).getAttribute('aria-label');

async function ownScene(fen, from, to, look) {
  const { page, play, moves } = await game({ fen, coach: 'marks', look, reply: replyTo(fen, from + to, 'a7a6') });
  await play(from, to);
  await page.locator('.scene').waitFor(); const began = Date.now();
  assert.equal(await moves(), 1);
  await isOver(page);
  assert.ok(Date.now() - began < 3200, 'the scene is short');
  await page.waitForFunction(() => JSON.parse(localStorage.getItem('better-chess')).current.moves.length === 2);
  return page;
}

await Promise.all([
  ...['sky', 'classic'].flatMap((look) => [
    async () => { const page = await ownScene(CASTLES, 'e1', 'g1', look); assert.deepEqual([await pieceOn(page, 'g1'), await pieceOn(page, 'f1')], ['g1, white king', 'f1, white rook']); },
    async () => { await ownScene(FREE_QUEEN, 'c3', 'd5', look); },
  ]),
  // The rival castles or takes the queen: what the coach said about the player's move stays.
  ...[[CASTLES, 'a2', 'a3', 'e8c8'], [LOOSE_QUEEN, 'a2', 'a3', 'f6g4']].map(([fen, from, to, theirs]) => async () => {
    const { page, note, play } = await game({ fen, coach: 'marks', delays: { play: 2500 }, reply: replyTo(fen, from + to, theirs) });
    await play(from, to); await note.waitFor({ timeout: 20000 }).catch(() => {});
    const words = await note.count() ? await note.innerText() : null;
    await page.locator('.scene').waitFor();
    if (words) assert.equal(await note.innerText(), words, 'the scene leaves the remark alone');
    // A tap ends it and does nothing else: the pawn under the finger is not picked up.
    await page.locator('.sq[aria-label^="b2,"]').click(); await isOver(page);
    assert.equal(await page.locator('.selected').count(), 0);
    if (words) assert.equal(await note.innerText(), words);
    await play('b2', 'b3'); assert.equal(await pieceOn(page, 'b3'), 'b3, white pawn');
  }),
  // Reported by a player: this played nothing. Both sides, and the pawn is a queen at the end.
  ...['sky', 'classic'].map((look) => async () => {
    const { page, play } = await game({ fen: LAST_ROW, coach: 'marks', look, reply: replyTo(LAST_ROW, 'c7d8q', 'e8d8') });
    await play('c7', 'd8'); await page.getByRole('button', { name: 'queen', exact: true }).click();
    await page.locator('.scene').waitFor(); const began = Date.now();
    if (look === 'sky') await page.locator('.scene .word').getByText('HELLO,').waitFor();
    assert.equal(await pieceOn(page, 'd8'), 'd8, white queen');
    await isOver(page); assert.ok(Date.now() - began < 4200, 'the scene is short');
  }),
  async () => {
    const { page, play } = await game({ fen: LAST_ROW, coach: 'off', reply: replyTo(LAST_ROW, 'h2h3', 'c2d1q') });
    await play('h2', 'h3'); await page.locator('.scene .word').getByText('THEIR').waitFor(); await isOver(page);
    assert.equal(await pieceOn(page, 'd1'), 'd1, black queen');
  },
  // A pawn that walks to the last row: both sides, the piece that was chosen, and shorter the second time.
  ...['sky', 'classic'].map((look) => async () => {
    const { page, play } = await game({ fen: PAWNS, coach: 'off', look, reply: replyTo(PAWNS, 'b7b8n', 'h7h5') });
    await page.evaluate(timeScenes);
    const promote = async (from, to, piece) => {
      await play(from, to); await page.getByRole('button', { name: piece, exact: true }).click(); await page.locator('.scene').waitFor();
      return { over: async () => { await isOver(page); return page.evaluate(() => window.sceneTime); } };
    };
    const first = await promote('b7', 'b8', 'knight');
    const long = await first.over(); if (look === 'sky') assert.match(await page.evaluate(() => window.sceneWords), /KNIGHT!!/);
    assert.equal(await pieceOn(page, 'b8'), 'b8, white knight'); assert.ok(long < 2800, `${long} ms`);
    await page.locator('.sq.mine').first().waitFor();
    const short = await (await promote('d7', 'd8', 'queen')).over();
    assert.ok(short < long - 500, `again in ${short} ms, after ${long} ms`); assert.equal(await pieceOn(page, 'd8'), 'd8, white queen');
  }),
  async () => {
    const { page, play } = await game({ fen: PAWNS, coach: 'off', reply: replyTo(PAWNS, 'h2h3', 'a2a1r') });
    await play('h2', 'h3'); await page.locator('.scene .word').getByText('ROOK…').waitFor(); await isOver(page);
    assert.equal(await pieceOn(page, 'a1'), 'a1, black rook');
  },
  // En passant, by either side: the pawn that jumped is gone, it is in the pile, and the words say the rule.
  ...['sky', 'classic'].flatMap((look) => [[PASS, 'e5', 'd6', 'a7a6', 'd5', 'd6, white pawn', 'You took en passant'], [PASSED, 'e2', 'e4', 'd4e3', 'e4', 'e3, black pawn', 'They took en passant']].map(([fen, from, to, theirs, gone, taker, title]) => async () => {
    const { page, play } = await game({ fen, coach: 'marks', look, delays: { play: 2500 }, reply: replyTo(fen, from + to, theirs) });
    await page.evaluate(timeScenes); await play(from, to);
    await page.locator('.scene').waitFor(); await page.locator('.panel').getByText(title).waitFor(); await isOver(page);
    assert.ok(await page.evaluate(() => window.sceneTime) < 3600, 'the scene is short');
    if (look === 'sky') assert.match(await page.evaluate(() => window.sceneWords), /PASSANT!/);
    assert.deepEqual([await page.locator(`.sq[aria-label="${gone}"]`).count(), await pieceOn(page, taker.slice(0, 2))], [1, taker]);
    await page.locator('.taken').waitFor({ state: 'detached' }); assert.deepEqual([await page.locator('.tally .new').count(), await page.locator('.tally.waiting').count()], [1, 0]);
    if (theirs !== 'd4e3') return;
    await page.getByRole('button', { name: 'Show again' }).click(); await page.locator('.scene').waitFor();
    await page.locator('.sq[aria-label^="b2,"]').click(); await isOver(page); assert.equal(await page.locator('.tally.waiting').count(), 0);
  })),
  // A button beside the board works right away. A line that the coach plays out has no scene, and a queen given up for a win is no disaster.
  async () => {
    const { page, play } = await game({ fen: LOOSE_QUEEN, coach: 'full', reply: replyTo(LOOSE_QUEEN, 'a2a3', 'f6g4') });
    await play('a2', 'a3'); await page.getByRole('button', { name: 'Show me why' }).click(); await page.locator('.line .result.shown').waitFor();
    assert.equal(await page.locator('.scene').count(), 0);
    await page.getByRole('button', { name: 'Play on' }).click(); await page.locator('.scene').waitFor();
    await page.getByRole('button', { name: 'More', exact: true }).click(); await page.locator('dialog[open]').waitFor(); await isOver(page);
  },
  async () => {
    const { page, play, hasReplied } = await game({ fen: SACRIFICE, coach: 'full', reply: replyTo(SACRIFICE, 'c4g8', 'f8g8') });
    await play('c4', 'g8'); await page.getByRole('button', { name: "I'll find it" }).click(); await hasReplied();
    assert.equal(await page.locator('.scene').count(), 0);
  },
  // An even trade is not a triumph, and with reduced motion nothing moves.
  async () => { const { page, play } = await game({ fen: TRADE, coach: 'marks', reply: replyTo(TRADE, 'd1d8', 'e8d8') }); await play('d1', 'd8'); await page.locator('.sq[aria-label="d8, black king"]').waitFor(); assert.equal(await page.locator('.scene').count(), 0); },
  async () => { const { page, play } = await game({ fen: CASTLES, coach: 'marks', reducedMotion: 'reduce' }); await play('e1', 'g1'); await page.locator('.sq[aria-label="g1, white king"]').waitFor(); assert.equal(await page.locator('.scene').count(), 0); await page.getByText('You castled').waitFor(); },
  // Leaving in the middle of it is fine.
  async () => { const { page, play } = await game({ fen: CASTLES, coach: 'marks' }); await play('e1', 'c1'); await page.locator('.scene').waitFor(); await page.getByRole('button', { name: 'Leave' }).click(); await isOver(page); },
].map((run) => run()));
await browser.close();
console.log('Castling, a promotion, en passant and a lost queen: the scene is short, a tap ends it, the words stay, and nothing is left behind');
