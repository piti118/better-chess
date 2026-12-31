// Copies a reviewed game as text, brings it back in, and finds the same game. Run after `npm run build`.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { mkdirSync, readFileSync } from 'node:fs';

const { chromium } = createRequire(import.meta.url)('playwright');
const url = new URL('../../dist/better-chess.html', import.meta.url).href, shots = process.env.SHOTS;
const game = readFileSync(fileURLToPath(new URL('../games/knight-trade.pgn', import.meta.url)), 'utf8');
const browser = await chromium.launch();
// `clipboard` false: a browser that refuses to copy.
async function newPage(clipboard) {
  const page = await (await browser.newContext({ viewport: { width: 393, height: 852 }, deviceScaleFactor: 2, hasTouch: true, colorScheme: 'dark' })).newPage();
  page.on('pageerror', (error) => { throw error; });
  await page.addInitScript((works) => {
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: async (text) => { if (!works) throw new Error('refused'); window.copied = text; } } });
  }, clipboard);
  await page.goto(url);
  await page.getByRole('button', { name: 'I know the rules' }).click();
  return page;
}
const tap = (page, name) => page.getByRole('button', { name }).click();
const shot = async (page, name) => { if (shots) { mkdirSync(shots, { recursive: true }); await page.screenshot({ path: `${shots}/log-${name}.png` }); } };
async function bringIn(page, text) {
  await tap(page, 'Progress'); await tap(page, 'Settings'); await tap(page, 'Bring in a game');
  await page.locator('#pgn').fill(text); await tap(page, 'Review this game');
  await page.getByRole('button', { name: 'Walk through the game' }).waitFor({ timeout: 60000 });
}
const saved = (page) => page.evaluate(() => { const all = JSON.parse(localStorage.getItem('better-chess')); return all.games; });

const page = await newPage(true);
await bringIn(page, game);
await page.getByText('Does something look wrong?').scrollIntoViewIfNeeded(); await shot(page, 'summary');
await tap(page, 'Copy game log'); await page.getByRole('button', { name: /^Copied/ }).waitFor();
const text = await page.evaluate(() => window.copied);
assert.match(text, /19\.\.\. Nc2 \{#1 Missed chance: A fair trade, but you could win more \|/);
assert.match(text, /The better move: d2 Bxd2 Qxd2/);
assert.match(text, /\[PlayerSide "Black"\]/);
await tap(page, 'Walk through the game'); await page.locator('.why').waitFor(); await page.waitForTimeout(800); await shot(page, 'trade');
await tap(page, 'Why?').catch(() => {}); await shot(page, 'trade-open');
await tap(page, /^More$/); await tap(page, 'Copy game log'); await page.getByRole('button', { name: /^Copied/ }).waitFor(); await shot(page, 'more');
assert.match(await page.evaluate(() => window.copied), /\[Viewing "19\.\.\. Nc2"\]/);
if (process.env.SHOW) console.log(text);

// The copy loads as the same game, seen from the same side, without asking.
const other = await newPage(false);
await bringIn(other, text);
const [first] = await saved(page), [again] = await saved(other);
assert.deepEqual([again.moves, again.side, again.startFen], [first.moves, first.side, first.startFen]);
// Where copying is refused, the text is there to select.
await tap(other, 'Copy game log'); await other.getByRole('textbox', { name: 'Game log' }).waitFor();
assert.match(await other.getByRole('textbox', { name: 'Game log' }).inputValue(), /19\.\.\. Nc2/); await shot(other, 'refused');
await browser.close();
console.log('A game can be copied with what the coach said, also by hand, and reads back as the same game');
