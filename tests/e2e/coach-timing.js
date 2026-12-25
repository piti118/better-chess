// The coach's remark about a move must stay until the player's next move, however the timing falls: a slow verdict
// with a fast reply, a fast verdict with a slow reply, and a reply that gives check. Needs Playwright with Chromium.
// Usage: node tests/e2e/coach-timing.js
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { Position } from '../../src/chess.js';

const { chromium } = createRequire(import.meta.url)('playwright');
const APP = pathToFileURL(join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'dist', 'better-chess.html')).href;
const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const LOOSE_ROOK = '3qk3/8/8/3p4/8/8/8/3RK3 w - - 0 1'; // taking the pawn loses the rook
const browser = await chromium.launch();

// `delays` holds back what the engine is asked, by kind of job. `reply` is the move the computer is made to play.
async function game({ fen, coach, delays = {}, reply = null }) {
  const page = await (await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true })).newPage();
  page.setDefaultTimeout(40000);
  page.on('pageerror', (e) => { console.error(e.stack); process.exitCode = 1; });
  await page.addInitScript(([wait, forced]) => {
    window.Worker = class extends window.Worker {
      set onmessage(listener) { this.listener = listener; }
      postMessage(job) {
        super.onmessage = (e) => this.listener(forced && job.kind === 'play' ? { data: { result: forced } } : e);
        setTimeout(() => super.postMessage(job), wait[job.kind] ?? 0);
      }
    };
  }, [delays, reply]);
  await page.goto(APP);
  await page.getByRole('button', { name: 'I know the rules' }).click();
  await page.evaluate(([startFen, setting]) => {
    const d = JSON.parse(localStorage.getItem('better-chess'));
    Object.assign(d, { coach: setting, checks: 0, hasCastled: true });
    d.current = { id: 'c', date: 1, startFen, moves: [], side: 0, kind: 'play', feel: 'challenging', opponent: 300, title: '', result: null, reason: '', takebacks: 0, counted: false, scores: null };
    localStorage.setItem('better-chess', JSON.stringify(d));
  }, [fen, coach]);
  await page.reload();
  await page.locator('.sq.mine').first().waitFor();
  return {
    page, note: page.locator('.panel .note'), stamp: page.locator('.stamp'),
    play: async (from, to) => { for (const name of [from, to]) await page.locator(`.sq[aria-label^="${name}"]`).click(); },
    moves: () => page.evaluate(() => JSON.parse(localStorage.getItem('better-chess')).current.moves.length),
    hasReplied: () => page.waitForFunction(() => JSON.parse(localStorage.getItem('better-chess')).current.moves.length === 2 && document.querySelector('.sq.mine')),
  };
}
const REACTED = 3000; // longer than the faces and the rival's words take
const replyTo = (fen, mine, theirs) => { const pos = new Position(fen); pos.make(pos.findUci(mine)); return pos.findUci(theirs); };

async function remarkStays(delays, coach) {
  const { page, note, play, moves, hasReplied } = await game({ fen: LOOSE_ROOK, coach, delays, reply: replyTo(LOOSE_ROOK, 'd1d5', 'd8d5') });
  await play('d1', 'd5');
  await note.waitFor();
  if (delays.play) assert.equal(await moves(), 1, 'the verdict comes before the reply');
  const words = await note.innerText();
  await hasReplied();
  for (const wait of [0, REACTED]) { await page.waitForTimeout(wait); assert.equal(await note.innerText(), words, 'the reply left the remark alone'); }
  assert.ok(!(await page.locator('.panel').innerText()).includes('Your move'));
  await play('e1', 'f2');
  await page.locator('.by-rival').waitFor();
  assert.equal(await note.count(), 0, 'the next move clears the remark');
}

await Promise.all([
  ...['full', 'marks'].flatMap((coach) => [{ analyze: 700 }, { play: 2500 }].map((delays) => remarkStays(delays, coach))),
  // A reply that gives check says so, and keeps the remark.
  (async () => {
    const fen = 'rnbqkbnr/pppp1ppp/8/4p3/8/5P2/PPPPP1PP/RNBQKBNR w KQkq - 0 2';
    const { page, note, play, hasReplied } = await game({ fen, coach: 'marks', reply: replyTo(fen, 'h2h3', 'd8h4') });
    await play('h2', 'h3'); await hasReplied();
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
  // An ordinary move passes without a word, and its mark brings the reason up and puts it away again.
  (async () => {
    const { page, note, stamp, play, hasReplied } = await game({ fen: START, coach: 'marks', reply: replyTo(START, 'e2e4', 'e7e5') });
    await play('e2', 'e4'); await hasReplied();
    await page.getByRole('heading', { name: 'Your move' }).waitFor();
    assert.equal(await note.count(), 0);
    await stamp.click(); await page.locator('.note p').nth(1).waitFor();
    await page.waitForTimeout(REACTED); assert.ok(await note.isVisible());
    await stamp.click(); assert.equal(await note.count(), 0);
  })(),
]);
await browser.close();
console.log("The coach's remark stays until the next move, whichever comes first, and every mark opens its reason");
