// Every battle plays its own recordings, in both kinds of look. Needs Playwright with Chromium. Usage: node tests/e2e/battle-sounds.js
import assert from 'node:assert/strict';
import { browser, game } from './game.js';
import { CLIPS } from '../../src/sound-clips.js';

const TAPE = 5; // only the recordings are longer than this many seconds
// The piece that takes on d5, and what is heard of it, in order.
const FIGHTS = {
  knight: ['4k3/ppp2ppp/8/3p4/8/2N5/PPP2PPP/4K3 w - - 0 1', 'c3', ['whistle', 'bonk']],
  pawn: ['4k3/ppp2ppp/8/3p4/4P3/8/PPP2PPP/4K3 w - - 0 1', 'e4', ['hop', 'poke']],
  bishop: ['4k3/ppp2ppp/8/3p4/8/1B6/PPP2PPP/4K3 w - - 0 1', 'b3', ['slide', 'skittle']],
  rook: ['4k3/ppp2ppp/8/3p4/8/8/PPP2PPP/3RK3 w - - 0 1', 'd1', ['slide', 'crunch']],
  queen: ['4k3/ppp2ppp/8/3p4/8/8/PPP2PPP/3QK3 w - - 0 1', 'd1', ['twirl', 'slipper']],
  king: ['8/ppp2ppk/8/3p4/4K3/8/PPP2PPP/8 w - - 0 1', 'e4', ['hop', 'boop']],
};
const nameOf = (at) => Object.entries(CLIPS).find(([, [start]]) => Math.abs(start - at) < 0.02)?.[0];

const all = Object.entries(FIGHTS).flatMap(([piece, [fen, from, wanted]]) => ['sky', 'classic'].map((look) => async () => {
  const { page, play } = await game({ fen, coach: 'off', look, battles: 'all', delays: { play: 5000 } });
  await page.evaluate((tape) => {
    window.heard = [];
    const { start } = AudioBufferSourceNode.prototype;
    AudioBufferSourceNode.prototype.start = function (when, at, ...rest) { if (this.buffer.duration > tape) window.heard.push(at); return start.call(this, when, at, ...rest); };
  }, TAPE);
  await play(from, 'd5');
  await page.locator('.scene').waitFor({ state: 'attached' }); await page.locator('.scene').waitFor({ state: 'detached' });
  const offset = 0.06, heard = (await page.evaluate(() => window.heard)).map((at) => nameOf(at - offset)); // the click that opens the tape
  assert.deepEqual(heard.filter((name) => wanted.includes(name)), wanted, `${piece}, ${look}: heard ${heard}`);
  await page.context().close();
}));
for (let i = 0; i < all.length; i += 4) await Promise.all(all.slice(i, i + 4).map((run) => run()));
await browser.close();
console.log('Every piece fights with its own recorded sounds');
