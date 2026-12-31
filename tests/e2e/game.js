// Opens a game at any position, with a computer that can be told what to play and how long to take.
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { Position } from '../../src/chess.js';

const { chromium } = createRequire(import.meta.url)('playwright');
export const APP = pathToFileURL(join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'dist', 'better-chess.html')).href;
export const browser = await chromium.launch();

// `delays` holds back what the engine is asked, by kind of job. `reply` is the move the computer is made to play, every time
// or with `repliesOnce` only the first time, for a move that isn't possible again.
export async function game({ fen, coach, delays = {}, reply = null, repliesOnce = false, look = 'sky', face = null, battles = 'important', reducedMotion = 'no-preference' }) {
  const page = await (await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, reducedMotion })).newPage();
  page.setDefaultTimeout(40000);
  page.on('pageerror', (e) => { console.error(e.stack); process.exitCode = 1; });
  await page.addInitScript(([wait, reply, once]) => {
    let forced = reply;
    window.Worker = class extends window.Worker {
      set onmessage(listener) { this.listener = listener; }
      postMessage(job) {
        const isForced = forced && job.kind === 'play'; if (isForced && once) forced = null;
        super.onmessage = (e) => this.listener(isForced ? { data: { result: reply } } : e);
        setTimeout(() => super.postMessage(job), wait[job.kind] ?? 0);
      }
    };
  }, [delays, reply, repliesOnce]);
  await page.goto(APP);
  await page.getByRole('button', { name: 'I know the rules' }).click();
  await page.evaluate(([startFen, setting, look, battles, face]) => {
    if (face) localStorage.setItem('better-chess/players', JSON.stringify({ players: [{ id: 'first', name: 'Ann', face }], playing: 'first', seenAt: Date.now() }));
    const d = JSON.parse(localStorage.getItem('better-chess'));
    Object.assign(d, { coach: setting, checks: 0, hasCastled: true, look, battles });
    d.current = { id: 'c', date: 1, startFen, moves: [], side: 0, kind: 'play', feel: 'challenging', opponent: 300, title: '', result: null, reason: '', takebacks: 0, counted: false, scores: null };
    localStorage.setItem('better-chess', JSON.stringify(d));
  }, [fen, coach, look, battles, face]);
  await page.reload();
  await page.locator('.sq.mine').first().waitFor();
  return {
    page, note: page.locator('.panel .note'), stamp: page.locator('.stamp'), why: page.locator('.ask-why'),
    // A marked square (src/unsafe.js) only answers the first tap with the reason, so it takes one more to go there.
    play: async (from, to) => {
      for (const name of [from, to]) await page.locator(`.sq[aria-label^="${name}"]`).click();
      const marked = page.locator(`.sq.unsafe[aria-label^="${to}"]`);
      if (await marked.count()) await marked.click();
    },
    moves: () => page.evaluate(() => JSON.parse(localStorage.getItem('better-chess')).current.moves.length),
    hasReplied: () => page.waitForFunction(() => JSON.parse(localStorage.getItem('better-chess')).current.moves.length === 2 && document.querySelector('.sq.mine')),
  };
}
// The move `theirs` as the computer would send it, after `mine`.
export const replyTo = (fen, mine, theirs) => { const pos = new Position(fen); pos.make(pos.findUci(mine)); return pos.findUci(theirs); };
