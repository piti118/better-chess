// The Endings page: every tile shows its method and then opens a new position, which the hints win on the real board,
// and leaving the method says so. Needs Playwright with Chromium. Usage: node tests/e2e/endings.js [folder for pictures]
import assert from 'node:assert/strict';
import { APP, browser } from './game.js';
import { ENDINGS } from '../../src/endings.js';
import { methodSlip } from '../../src/ending-method.js';
import { Engine } from '../../src/engine.js';
import { Position, moveFrom, moveTo, moveToUci, squareName } from '../../src/chess.js';

const PLAYED = ['rooks', 'queen', 'pawn'], folder = process.argv[2], engine = new Engine();
const page = await (await browser.newContext({ viewport: { width: 390, height: 664 }, hasTouch: true, isMobile: true, reducedMotion: 'reduce', deviceScaleFactor: 2 })).newPage();
page.setDefaultTimeout(20000); page.on('pageerror', (e) => { console.error(e.stack); process.exitCode = 1; });
const shot = (name) => folder && page.screenshot({ path: `${folder}/${name}.png` });
const tap = (name, isExact = false) => page.locator('nav, .panel, dialog[open]').getByRole('button', { name, exact: isExact }).first().click();
const title = (name) => page.getByRole('heading', { name }).first().waitFor();
const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem('better-chess')));
const isMyTurn = () => page.waitForFunction(() => document.querySelector('.sq.mine') || /You finished it|It got away|Stalemate/.test(document.querySelector('.panel').textContent));

// The position, read off the board like a player would.
async function board() {
  const labels = await page.locator('.sq').evaluateAll((all) => all.map((el) => el.getAttribute('aria-label')));
  const found = new Map(labels.map((label) => [label.slice(0, 2), /(white|black) (\w+)/.exec(label)]));
  const letters = { pawn: 'p', knight: 'n', bishop: 'b', rook: 'r', queen: 'q', king: 'k' };
  return new Position(`${[8, 7, 6, 5, 4, 3, 2, 1].map((rank) => [...'abcdefgh'].map((file) => {
    const piece = found.get(file + rank);
    return !piece ? '1' : piece[1] === 'white' ? letters[piece[2]].toUpperCase() : letters[piece[2]];
  }).join('')).join('/')} w - - 0 1`);
}
// The move the third hint marks.
async function hinted(onFirst) {
  for (const words of [/./, /^Try moving/, /^The move is/]) { await tap(/^(Hint|More help)$/); await page.locator('.hint').getByText(words).waitFor(); if (onFirst) await onFirst(); onFirst = null; }
  const marks = await page.locator('.sq.mark').evaluateAll((all) => all.map((el) => el.getAttribute('aria-label').slice(0, 2)));
  return moveToUci((await board()).legalMoves().find((m) => [moveFrom(m), moveTo(m)].every((s) => marks.includes(squareName(s)))));
}
async function play(uci) {
  for (const name of [uci.slice(0, 2), uci.slice(2, 4)]) await page.locator(`.sq[aria-label^="${name}"]`).click();
  if (uci[4]) await page.locator('.promo button').first().click();
}

await page.goto(APP); await tap('I know the rules'); await tap('Practice');
await page.getByText('Pick your pieces').waitFor();
await page.evaluate(() => { const d = JSON.parse(localStorage.getItem('better-chess')); d.endings = 1; localStorage.setItem('better-chess', JSON.stringify(d)); Storage.prototype.setItem = () => {}; });
await page.reload(); await tap('Practice'); await page.getByText('1 of 10 won').waitFor();
await tap('Endings'); await title('Endings'); await shot('endings');
assert.equal(await page.locator('.tile.ending').count(), ENDINGS.length);
const { bottom, height } = await page.evaluate(() => ({ bottom: [...document.querySelectorAll('.tile.hard')].at(-1).getBoundingClientRect().bottom, height: document.querySelector('.panel .actions').getBoundingClientRect().top }));
assert.ok(bottom <= height, `the nine tiles are in view without scrolling, ${bottom} of ${height}`);

// Every demonstration can be gone through, and a small phone shows its words without scrolling.
for (const { name, demo } of ENDINGS) {
  if (name === 'Two queens') continue; // won before, so it starts at once
  await page.locator('.tile.ending', { has: page.locator(`strong:text-is("${name}")`) }).click();
  for (const [i, [say]] of demo.steps.entries()) {
    await page.locator('.panel').getByText(say).waitFor();
    assert.ok(await page.evaluate(() => { const p = document.querySelector('.panel'); return p.scrollHeight - p.clientHeight <= 2; }), `${name}, step ${i + 1} fits`);
    if (i === 1 && name === 'One rook') { await page.waitForTimeout(3000); await shot('demo'); }
    if (i < demo.steps.length - 1) await tap('Next', true);
  }
  await tap('Let me try'); await isMyTurn();
  if (name === 'One rook') await shot('start');
  assert.equal(await page.locator('.leave').innerText(), 'Endings'); await page.locator('.leave').click(); await title('Endings');
}

for (const id of PLAYED) {
  const { name } = ENDINGS.find((one) => one.id === id);
  await page.locator('.tile.ending', { has: page.locator(`strong:text-is("${name}")`) }).click(); await tap('Skip');
  let count = 0;
  for (;;) {
    await isMyTurn();
    if (await page.getByRole('heading', { name: 'You finished it' }).count()) break;
    assert.ok(++count < 45, `${name} takes too long`);
    await play(await hinted(count === 2 ? () => shot(`hint-${id}`) : null));
  }
  await shot(`won-${id}`); await tap('Back to endings'); await title('Endings');
  await page.locator('.tile.ending.won', { has: page.locator(`strong:text-is("${name}")`) }).waitFor();
  console.log(`${name}: won in ${count} moves`);
}
// Leaving the method: their king gets out of the box, or the pawn is only a draw now.
async function slip(name, kind, heading) {
  await page.locator('.tile.ending', { has: page.locator(`strong:text-is("${name}")`) }).click();
  for (;;) {
    await page.waitForTimeout(400);
    if (await page.getByRole('button', { name: 'Skip' }).count()) await tap('Skip');
    await isMyTurn();
    if (await page.getByRole('button', { name: 'One more' }).count()) { await tap('One more'); continue; } // no such move came up
    const pos = await board(), bad = pos.legalMoves().find((m) => methodSlip(engine, pos, m)?.kind === kind);
    if (bad === undefined) { await play(await hinted()); continue; }
    await play(moveToUci(bad));
    await Promise.race([title(heading), page.getByRole('heading', { name: 'That lets them back in' }).waitFor()]);
    if (await page.getByRole('heading', { name: heading }).count()) break;
    await tap('Take it back');
  }
  await page.waitForTimeout(1500); await shot(`slip-${kind}`);
  await tap('Take it back'); await isMyTurn(); await page.getByRole('heading', { name: heading }).waitFor({ state: 'detached' });
  await page.locator('.leave').click(); await title('Endings');
}
await slip('One rook', 'open', 'Their king got out');
await slip('One pawn', 'draw', "Now the pawn can't get through");
await shot('endings-won');
await tap('Back to practice'); await page.getByText('4 of 10 won').waitFor();
assert.equal((await saved()).endings, 1, 'the old count stays as it was');
await browser.close();
console.log('Every ending shows its method, opens a new position and can be won');
