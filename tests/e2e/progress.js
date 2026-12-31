// The bar while a game is gone over moves steadily to the end and the page never freezes. A game that was just played
// needs hardly any waiting, because its moves were gone over in spare time, and the computer never waited for that.
// Run after `npm run build`. Usage: node tests/e2e/progress.js [game.pgn] [how much slower]
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { parsePgn, squareName, moveFrom, moveTo } from '../../src/chess.js';
import { replay } from '../../src/engine.js';

const { chromium } = createRequire(import.meta.url)('playwright');
const url = new URL('../../dist/better-chess.html', import.meta.url).href, text = readFileSync(process.argv[2] ?? new URL('../games/knight-given-away.pgn', import.meta.url), 'utf8'), slow = Number(process.argv[3] ?? 1);
const { startFen, moves, tags } = parsePgn(text), side = tags.PlayerSide === 'Black' ? 1 : 0;
const browser = await chromium.launch(), context = await browser.newContext({ viewport: { width: 393, height: 852 }, hasTouch: true }), page = await context.newPage();
page.setDefaultTimeout(120000 * slow);
page.on('pageerror', (error) => { throw error; });
await page.addInitScript((slow) => {
  window.waiting = 0;
  window.Worker = class extends window.Worker {
    set onmessage(listener) { this.listener = listener; }
    postMessage(job) {
      const began = performance.now(); window.waiting++;
      super.onmessage = (e) => { const took = performance.now() - began; setTimeout(() => { window.waiting--; this.listener(e); }, took * (slow - 1)); };
      super.postMessage(job);
    }
  };
  // Watches the bar and the page from `watch()` on.
  window.watch = () => {
    window.seen = []; window.freeze = 0; const began = performance.now(); let last = began;
    const step = (now) => {
      window.freeze = Math.max(window.freeze, now - last); last = now;
      const bar = document.querySelector('[role=progressbar]'), at = bar && Number(bar.getAttribute('aria-valuenow'));
      if (bar && window.seen.at(-1)?.at !== at) window.seen.push({ at, ms: now - began });
      if (!bar && window.seen.length) { window.took = now - began; return; }
      requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  };
}, slow);
const cdp = await context.newCDPSession(page); await cdp.send('Emulation.setCPUThrottlingRate', { rate: slow });
const tap = (name) => page.getByRole('button', { name }).first().click();
const watched = async () => { await page.getByRole('button', { name: 'Walk through the game' }).waitFor(); return page.evaluate(() => ({ seen: window.seen, freeze: Math.round(window.freeze), took: Math.round(window.took ?? 0) })); };

// A game from somewhere else: everything still has to be worked out.
await page.goto(url); await tap('I know the rules'); await tap('Progress'); await tap('Settings'); await tap('Bring in a game'); await page.locator('#pgn').fill(text);
await page.evaluate(() => window.watch()); await tap('Review this game');
const brought = await watched(), stands = brought.seen.map(({ ms }, i) => ms - (brought.seen[i - 1]?.ms ?? 0)), steps = brought.seen.map(({ at }, i) => at - (brought.seen[i - 1]?.at ?? 0));
console.log(`Brought in: ${brought.took} ms, longest stand ${Math.round(Math.max(...stands))} ms, biggest step ${Math.max(...steps)}%, longest freeze ${brought.freeze} ms`);
assert.ok(steps.slice(1).every((x) => x > 0), 'the bar never goes back');
assert.ok(brought.seen.at(-1).at >= 80, `the bar got to ${brought.seen.at(-1).at}% before the end`);
assert.ok(brought.seen.find(({ ms }) => ms > brought.took / 2).at < 80, 'the bar is not almost full halfway');
assert.ok(Math.max(...stands, brought.took - brought.seen.at(-1).ms) < Math.max(1500 * slow, brought.took / 4), 'the bar never stands still for long');
assert.ok(brought.freeze < 400 * slow, `the page froze for ${brought.freeze} ms`);

// The same game on the board, up to the last move.
await page.evaluate(([startFen, moves, side]) => {
  const d = JSON.parse(localStorage.getItem('better-chess'));
  d.games = []; d.coach = 'off';
  d.current = { id: 'c', date: 1, startFen, moves, side, kind: 'play', feel: 'challenging', opponent: 300, title: '', result: null, reason: '', takebacks: 0, counted: false, scores: null };
  localStorage.setItem('better-chess', JSON.stringify(d)); Storage.prototype.setItem = () => {};
}, [startFen, moves.slice(0, -1), side]);
await page.reload(); await page.locator('.sq.mine').first().waitFor();
await page.waitForFunction(() => { if (window.waiting) window.calmAt = null; else window.calmAt ??= performance.now(); return window.calmAt && performance.now() - window.calmAt > 1500; });
const last = replay(startFen, moves.slice(0, -1)).findUci(moves.at(-1));
for (const square of [moveFrom(last), moveTo(last)]) await page.locator(`.sq[aria-label^="${squareName(square)}"]`).click();
await page.locator('.panel h2').first().waitFor(); await page.waitForTimeout(500);
await page.evaluate(() => window.watch()); const began = Date.now(); await tap('Go over the game');
const own = await watched(); own.took = Date.now() - began;
console.log(`Just played: ${own.took} ms, longest freeze ${own.freeze} ms`);
assert.ok(own.took < 2500 * slow, `a game that was just played took ${own.took} ms`);
await browser.close();
console.log('The bar moves steadily to the end');
