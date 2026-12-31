// Goes through the whole first lesson on a phone, as someone who has never played: from the first screen to a gentle
// game. Then checks leaving, coming back, wrong tries, and a player with saved progress. Runs from the one-file build
// with the network cut. Usage: node tests/e2e/lesson.js [folder for screenshots]
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { STEPS, LessonTask } from '../../src/lesson.js';
import { moveFrom, moveTo } from '../../src/chess.js';

const { chromium } = createRequire(import.meta.url)('playwright');
const APP = pathToFileURL(join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'dist', 'better-chess.html')).href, shots = process.argv[2];
const browser = await chromium.launch(), problems = [];

async function newPage(saved, viewport = { width: 390, height: 700 }) {
  const context = await browser.newContext({ viewport, deviceScaleFactor: 2, hasTouch: true, isMobile: true, offline: true }), page = await context.newPage();
  page.setDefaultTimeout(15000);
  page.on('pageerror', (e) => problems.push(e.stack));
  await page.goto(APP);
  if (saved) { await page.evaluate((data) => localStorage.setItem('better-chess', JSON.stringify(data)), saved); await page.reload(); }
  return page;
}
const tap = (page, name) => page.locator('nav, .panel, dialog[open]').getByRole('button', { name }).first().click();
const square = (page, q) => page.locator(`.sq[data-q="${q}"]`).click();
const named = (page, name) => page.locator(`.sq[aria-label^="${name}"]`).click();
const saved = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('better-chess')));
const shot = async (page, name) => { if (shots) { await page.waitForTimeout(500); await page.screenshot({ path: join(shots, `${name}.png`) }); } };
const says = (page) => page.locator('.says').innerText();

// The board, the text and the buttons have to be in view. Only the smallest phones may scroll to the last words.
async function checkFit(page, name) {
  const { board, text, actions, height } = await page.evaluate(() => { const box = (s) => document.querySelector(s).getBoundingClientRect().toJSON(); return { board: box('.board'), text: box('.says'), actions: box('.actions'), height: innerHeight }; });
  assert.ok(text.top >= board.bottom - 1 && (height < 600 ? text.top + 48 : text.bottom) <= actions.top + 1 && actions.bottom <= height + 1, `${name} does not fit: ${JSON.stringify({ board, text, actions })}`);
}

// Plays the step's own hints with taps. A piece that is already chosen only needs the second tap.
async function solve(page, step) {
  const task = new LessonTask(step);
  for (;;) {
    const isChosen = task.picked >= 0, m = task.hint(), result = task.play(m);
    await page.locator('.sq.mine').first().waitFor();
    if (!isChosen) await square(page, moveFrom(m));
    await square(page, moveTo(m));
    if (result.state === 'done') return;
    if (result.state === 'reply') { task.reply(result.reply); await page.locator('.panel').getByText('Now the other rook').waitFor(); await page.locator('.sq.mine').first().waitFor(); }
  }
}

async function wholeLesson(viewport, label) {
  const page = await newPage(null, viewport);
  await shot(page, `${label}-welcome`);
  await tap(page, "I've never played. Teach me");
  for (const [i, step] of STEPS.entries()) {
    await page.getByRole('heading', { name: step.title }).waitFor();
    assert.equal(await page.locator('.where').innerText(), `${i + 1} of ${STEPS.length}`);
    await checkFit(page, step.id); await shot(page, `${label}-${i + 1}-${step.id}`);
    await solve(page, step);
    await page.getByRole('button', { name: i + 1 < STEPS.length ? 'Next' : 'Finish' }).waitFor();
    await checkFit(page, `${step.id} done`); await shot(page, `${label}-${i + 1}-${step.id}-done`);
    await tap(page, i + 1 < STEPS.length ? 'Next' : 'Finish');
  }
  await page.getByRole('heading', { name: 'You can play chess!' }).waitFor(); await checkFit(page, 'the end'); await shot(page, `${label}-end`);
  await tap(page, 'Play a gentle game');
  await page.locator('.panel').getByText('Tap a piece to see where it can go').waitFor(); await shot(page, `${label}-first-game`);
  const { current, lesson, player } = await saved(page);
  assert.equal(current.feel, 'gentle'); assert.equal(current.side, 0); assert.equal(lesson.isDone, true); assert.equal(player.rating, 100);
  await named(page, 'e2'); await named(page, 'e4');
  await page.waitForFunction(() => JSON.parse(localStorage.getItem('better-chess')).current.moves.length === 2);
  await page.getByRole('button', { name: 'Leave' }).click(); await tap(page, 'Resign'); await tap(page, 'Resign and go over it');
  await page.locator('.panel').getByText('your level stays the same').waitFor();
  await tap(page, 'New game'); await page.locator('.choice').getByText('Gentle').waitFor(); await shot(page, `${label}-set-up`);
}

async function wrongTries() {
  const page = await newPage();
  await tap(page, "I've never played. Teach me");
  await named(page, 'e3'); assert.match(await says(page), /never diagonally/); await checkFit(page, 'refused'); await shot(page, 'refused');
  assert.equal(await page.locator('.sq.selected').count(), 1, 'the rook stays chosen');
  await tap(page, 'Show me'); assert.equal(await page.locator('.arrow.best').count(), 1);
  while (!await page.getByRole('heading', { name: 'Take the free pawn' }).isVisible()) await tap(page, 'Skip');
  await named(page, 'd1'); await named(page, 'd5');
  await page.locator('.panel').getByText('Their pawn takes your queen').waitFor(); await checkFit(page, 'wrong'); await shot(page, 'wrong');
  await tap(page, 'Try again');
  await page.locator('.sq[aria-label="d1, white queen"]').waitFor();
  // Left in the middle: the same step is waiting, also after a restart.
  await page.getByRole('button', { name: 'Leave' }).click(); await page.reload();
  await tap(page, 'Carry on with the lesson'); await page.getByRole('heading', { name: 'Take the free pawn' }).waitFor();
  while (!await page.getByRole('heading', { name: 'You are in check. Run!' }).isVisible()) await tap(page, 'Skip');
  await named(page, 'e1'); await named(page, 'e2'); assert.match(await says(page), /would be attacked/); await checkFit(page, 'into check'); await shot(page, 'into-check');
}

// Someone who already plays keeps everything, and finds the lesson under Practice.
async function savedProgress() {
  const game = { id: 'g', date: 1, startFen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', moves: ['e2e4', 'e7e5'], side: 0, kind: 'play', feel: 'easy', opponent: 100, title: '', result: null, reason: '', takebacks: 0, counted: false, scores: null };
  const page = await newPage({ version: 1, player: { rating: 340, spread: 120, games: 6, history: [300, 340] }, feel: 'hard', side: 1, current: game, games: [{ ...game, id: 'h', result: 0, counted: true }], cards: [] });
  await page.getByRole('button', { name: 'Leave' }).click(); await tap(page, 'Save it for later');
  assert.equal(await page.locator('.panel').getByText('New to chess?').count(), 0);
  await tap(page, 'Practice'); await shot(page, 'practice'); await tap(page, 'How the pieces move'); await shot(page, 'parts');
  await tap(page, 'Knight'); await page.getByRole('heading', { name: 'The knight jumps' }).waitFor();
  while (!await page.getByRole('heading', { name: 'You can play chess!' }).isVisible()) await tap(page, 'Skip');
  await tap(page, 'Back to your game');
  const data = await saved(page);
  assert.deepEqual(data.current.moves, game.moves); assert.equal(data.player.rating, 340); assert.equal(data.games.length, 1); assert.equal(data.feel, 'hard');
}

await Promise.all([wholeLesson({ width: 390, height: 700 }, 'phone'), wholeLesson({ width: 320, height: 568 }, 'small'), wrongTries(), savedProgress()]);
await browser.close();
assert.deepEqual(problems, []);
console.log(`Lesson: all ${STEPS.length} steps, wrong tries, coming back and saved progress work without internet`);
