// Two people on one phone: each has their own progress, the app asks who is playing after a break, and deleting and backups
// do only what they say. Needs Playwright with Chromium. Usage: node tests/e2e/players.js [folder for screenshots]
import assert from 'node:assert/strict';
import { writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { APP, browser } from './game.js';

const shots = process.argv[2], folder = mkdtempSync(join(tmpdir(), 'players-'));
const page = await (await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 })).newPage();
page.setDefaultTimeout(20000); page.on('pageerror', (e) => { console.error(e.stack); process.exitCode = 1; });
const shot = async (name) => { if (shots) await page.screenshot({ path: join(shots, `${name}.png`) }); };
const tap = (name) => page.locator('nav, .panel, dialog[open]').getByRole('button', { name, exact: typeof name === 'string' }).first().click();
const title = (name) => page.getByRole('heading', { name }).first().waitFor();
const chip = page.locator('.player');
const read = () => page.evaluate(() => Object.fromEntries(Object.entries(localStorage).map(([key, text]) => [key, JSON.parse(text)])));
const levels = async () => { const all = await read(); return all['better-chess/players'].players.map(({ id, name }) => [name, all[id === 'first' ? 'better-chess' : `better-chess/player/${id}`].player?.rating ?? null]); };
const pass = (minutes) => page.evaluate((ms) => { const list = JSON.parse(localStorage.getItem('better-chess/players')); list.seenAt -= ms; localStorage.setItem('better-chess/players', JSON.stringify(list)); }, minutes * 60000);
const answerDoubleTap = () => page.waitForTimeout(400); // a question ignores taps for a moment

await page.goto(APP);
await tap('I play regularly');
await tap('White'); await tap('Start playing');
await page.locator('.sq[aria-label^="e2"]').click(); await page.locator('.sq[aria-label^="e4"]').click();
await page.waitForFunction(() => JSON.parse(localStorage.getItem('better-chess')).current.moves.length === 2);
await page.locator('.leave').click(); await tap('Save it for later'); await title('Your game is waiting');

// A second player: first the one who was here says who they are. Then the new one starts like anyone new.
await chip.click(); await title('Players'); await shot('1-players');
await tap('Add a player'); await title('First, who are you?'); await page.locator('#player-name').fill('Ann'); await shot('2-first');
await tap('Next'); await title('Who else plays?'); await shot('3-new');
assert.equal(await page.getByRole('button', { name: 'Pon', exact: true }).count(), 0, "a face that is taken can't be picked");
await tap('Peg'); await tap('Add player');
await title('Have you played chess?'); assert.match(await chip.innerText(), /Peg/); await shot('4-newcomer');
await tap("I've played a little");
assert.deepEqual(await levels(), [['Ann', 900], ['Peg', 100]]);
await page.getByRole('button', { name: 'Play as Peg' }).waitFor(); await shot('5-play-as');

// Their game is theirs, and the other game is still waiting.
await tap('White'); await tap('Play as Peg');
await page.locator('.sq[aria-label^="d2"]').click(); await page.locator('.sq[aria-label^="d4"]').click();
await page.locator('.leave').click(); await tap('Save it for later');
await chip.click(); await title('Who is playing?'); await shot('6-who'); await tap('Ann');
await page.locator('.sq[aria-label="e4, white pawn"]').waitFor();

// A short break changes nothing. After a longer one the app asks, and there is no way around the question.
await page.reload(); await page.locator('.sq[aria-label="e4, white pawn"]').waitFor();
await pass(10); await page.evaluate(() => { Storage.prototype.setItem = () => {}; }); // the reload itself would count as use
await page.reload();
await title('Who is playing?'); await shot('7-asking');
assert.ok(await page.locator('nav').isHidden()); assert.ok(await chip.isHidden());
await page.reload(); await title('Who is playing?'); // reloading is not an answer
await tap('Peg'); await page.locator('.sq[aria-label="d4, white pawn"]').waitFor();
// The same when the app comes back to the front.
await page.locator('.sq.mine').first().waitFor();
await pass(10);
await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); // the open app still remembers that it was in use
await page.locator('.sq[aria-label="d4, white pawn"]').waitFor();
await page.evaluate(() => { const { now } = Date; Date.now = () => now() + 600000; document.dispatchEvent(new Event('visibilitychange')); });
await title('Who is playing?'); await tap('Peg'); await page.locator('.sq[aria-label="d4, white pawn"]').waitFor();
await page.locator('.leave').click(); await tap('Save it for later');

// Each wears their own look.
await tap('Progress'); await tap('Settings'); await tap(/^Forest/); await chip.click(); await tap('Ann');
assert.equal(await page.evaluate(() => document.documentElement.dataset.colors), 'sky');
await page.locator('.leave').click(); await tap('Save it for later');

// Taking the test again sets the level and keeps the games.
await page.evaluate(() => { const d = JSON.parse(localStorage.getItem('better-chess')); d.player.history = [880, 900]; d.player.games = 2; d.games = [{ ...d.current, id: 'g', result: 1, counted: true }]; localStorage.setItem('better-chess', JSON.stringify(d)); });
await page.reload(); await tap('Ann'); await page.locator('.leave').click(); await tap('Save it for later'); // it asks, because the clock was moved
await tap('Progress'); await tap('Settings'); await page.getByText('Is your level off?').scrollIntoViewIfNeeded(); await shot('8-level'); await tap('Take the placement test');
for (let i = 0; i < 10; i++) await tap("I don't know");
await page.getByText(/Your level is now \d+/).waitFor();
const [[, level], [, other]] = await levels();
assert.ok(level < 400); assert.equal(other, 100);
assert.equal((await read())['better-chess'].games.length, 1);
await tap('Progress'); await page.getByText(`Your level: ${level}`).waitFor();

// A backup of both. Then one is deleted, after a question that says what goes.
const [file] = await Promise.all([page.waitForEvent('download'), tap('Save a backup')]), both = await file.path(), before = await levels();
await chip.click(); await tap('Change a player'); await tap('Peg'); await page.locator('#player-name').fill('<b>Bea</b>'); await tap('Save');
await tap('<b>Bea</b>'); await shot('9-change'); await tap('Delete <b>Bea</b>'); await answerDoubleTap(); await shot('10-delete');
await tap('Keep <b>Bea</b>'); assert.equal((await levels()).length, 2);
await tap('Delete <b>Bea</b>'); await answerDoubleTap(); await tap('Delete <b>Bea</b> for good');
await page.locator('.panel .notice').getByText('is deleted.').waitFor(); await shot('11-deleted');
assert.deepEqual(await levels(), [['Ann', level]]);
assert.equal(await page.evaluate(() => localStorage.length), 3, 'nothing of the deleted player is left behind');
assert.equal(await page.locator('.panel b').count(), 0, 'names are shown as plain text');

const restore = async (path) => { await tap('Progress'); await tap('Settings'); await tap('Restore a backup'); await page.locator('#restore').setInputFiles(path); await answerDoubleTap(); };
await restore(both); await title('Bring everyone back?'); await shot('12-restore');
await tap('Cancel'); assert.equal((await levels()).length, 1);
await restore(both); await tap('Replace everyone'); await page.locator('dialog[open]').waitFor({ state: 'detached' });
assert.deepEqual(await levels(), before);

// A file from before there were players, on a phone that has two: it can join them, or replace the one who is playing.
const old = join(folder, 'old.json'), { 'better-chess': mine } = await read();
writeFileSync(old, JSON.stringify({ ...mine, player: { rating: 777, spread: 90, games: 5, history: [] }, current: null }));
await restore(old); await title('Whose backup is this?'); await shot('13-old-backup'); await tap('Add as a new player');
await page.locator('dialog[open]').waitFor({ state: 'detached' });
assert.deepEqual(await levels(), [...before, ['Zuzu', 777]]); assert.match(await chip.innerText(), /Zuzu/);
await chip.click(); await tap('Peg'); await page.locator('.leave').click(); await tap('Save it for later');
await restore(old); await tap('Replace what Peg has here'); await page.locator('dialog[open]').waitFor({ state: 'detached' });
assert.deepEqual(await levels(), [before[0], ['Peg', 777], ['Zuzu', 777]]);

await browser.close();
console.log('Two players keep their progress apart, the app asks after a break, and deleting and restoring touch only what they name');
