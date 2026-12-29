// Proves a refresh loads the newest version when there is a connection, and never gets in the way when there is not.
// Needs Playwright with Chromium. Usage: node tests/e2e/update.js [dist/pwa folder of an older release ...]
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright');
const current = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'dist', 'pwa');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.png': 'image/png', '.webmanifest': 'application/manifest+json', '.txt': 'text/plain' };
const temp = (name) => mkdtempSync(join(tmpdir(), name));

// A site whose content and connection can change while the browser is open.
async function startSite(folder) {
  const site = { folder: temp('site-'), mode: 'normal', hits: 0 };
  site.publish = (from, mark) => {
    rmSync(site.folder, { recursive: true, force: true }); cpSync(from, site.folder, { recursive: true });
    if (!mark) return;
    const index = join(site.folder, 'index.html'), sw = join(site.folder, 'sw.js'), id = mark.repeat(12);
    const old = readFileSync(index, 'utf8').match(/name="version" content="(\w+)"/)[1];
    writeFileSync(index, readFileSync(index, 'utf8').replace(old, id).replaceAll('Play a game', `Play release ${mark}`));
    writeFileSync(sw, readFileSync(sw, 'utf8').replaceAll(old, id));
  };
  site.publish(folder);
  const server = createServer(async (request, response) => {
    site.hits++;
    if (site.mode === 'hang') return;
    if (site.mode === 'slow') await new Promise((done) => setTimeout(done, 3000));
    if (site.mode === 'login') return response.writeHead(200, { 'content-type': 'text/html' }).end('<html><h1>Buy plane wifi</h1></html>');
    const file = new URL(request.url, 'http://x').pathname.slice(1) || 'index.html';
    // The same ten minutes of caching GitHub Pages asks for.
    try { response.writeHead(200, { 'content-type': TYPES[extname(file)], 'cache-control': 'max-age=600' }).end(readFileSync(join(site.folder, file))); }
    catch { response.writeHead(404).end(); }
  });
  await new Promise((done) => server.listen(0, '127.0.0.1', done));
  site.url = `http://localhost:${server.address().port}/`;
  site.drop = () => server.closeAllConnections();
  site.stop = () => { server.closeAllConnections(); return new Promise((done) => server.close(done)); };
  return site;
}

async function visit(folder) {
  const site = await startSite(folder), context = await chromium.launchPersistentContext(temp('chess-'), { viewport: { width: 1200, height: 900 } });
  const page = context.pages()[0];
  page.setDefaultTimeout(15000);
  await page.goto(site.url);
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.waitForFunction(() => navigator.serviceWorker.controller);
  await page.locator('.panel').getByRole('button', { name: 'I know the rules' }).click();
  return { site, context, page, close: async () => { await context.close(); await site.stop(); } };
}
const sees = (page, mark) => page.getByRole('heading', { name: `Play release ${mark}` }).waitFor();
const saved = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('better-chess')));
async function startGame(page) {
  await page.locator('.panel').getByRole('button', { name: 'White', exact: true }).click();
  await page.locator('.panel').getByRole('button', { name: 'Start playing' }).click();
  await page.locator('.sq[aria-label^="e2"]').click(); await page.locator('.sq[aria-label^="e4"]').click();
  await page.waitForFunction(() => JSON.parse(localStorage.getItem('better-chess')).current?.moves.length === 2);
}

async function refreshLoadsNewest() {
  const { site, page, close } = await visit(current);
  site.publish(current, 'a');
  await page.reload();
  await sees(page, 'a');
  site.publish(current, 'b');
  await page.reload();
  await sees(page, 'b');
  // Offline right after: still the new one, not a step back.
  await site.stop();
  const start = Date.now();
  await page.reload(); await sees(page, 'b');
  assert.ok(Date.now() - start < 1200, 'opens at once without a connection');
  await close().catch(() => {});
  console.log('A refresh shows the newest version, and it stays when the connection goes');
}

async function gameSurvives() {
  const { site, page, close } = await visit(current);
  await startGame(page);
  const before = await saved(page);
  site.publish(current, 'a');
  await page.reload();
  await page.waitForFunction(() => document.querySelector('meta[name=version]').content === 'aaaaaaaaaaaa');
  await page.locator('.sq[aria-label="e4, white pawn"]').waitFor();
  assert.deepEqual((await saved(page)).current.moves, before.current.moves);
  assert.deepEqual((await saved(page)).player, before.player);
  await close();
  console.log('A game in progress and the level survive an update');
}

async function badConnections() {
  const { site, page, close } = await visit(current);
  for (const mode of ['hang', 'login']) {
    site.mode = mode;
    const start = Date.now();
    await page.reload({ waitUntil: 'commit' });
    await page.getByRole('heading', { name: 'Play a game' }).waitFor();
    assert.ok(Date.now() - start < 3000, `${mode}: opened in ${Date.now() - start} ms`);
  }
  site.drop();
  // Slow: the saved copy opens first, then the app moves to the new one because nothing was touched.
  site.publish(current, 'a'); site.mode = 'slow';
  await page.reload({ waitUntil: 'commit' });
  await page.getByRole('heading', { name: 'Play a game' }).waitFor();
  await sees(page, 'a');
  // The same, but the player is already busy: ask, do not interrupt.
  // Let the first update finish saving before the next one is published.
  while (await page.evaluate(async () => (await caches.keys()).join()).catch(() => '') !== 'better-chess/aaaaaaaaaaaa') await page.waitForTimeout(250);
  site.publish(current, 'b');
  await page.reload({ waitUntil: 'commit' });
  await sees(page, 'a');
  await page.locator('.panel').getByRole('button', { name: 'Hard' }).click();
  await page.getByText('A new version is ready').waitFor();
  await page.getByRole('button', { name: 'Update now' }).click();
  await sees(page, 'b');
  await close();
  console.log('A dead, slow or login-page connection still opens the app, and the new version follows when it can');
}

// A home-screen app that was in the background.
async function comingBack() {
  const { site, page, close } = await visit(current);
  await page.locator('.panel').getByRole('button', { name: 'Hard' }).click();
  site.publish(current, 'a');
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await sees(page, 'a');
  assert.equal((await saved(page)).feel, 'hard');
  await close();
  console.log('Coming back to an open app moves it to the newest version');
}

async function fromOlderRelease(folder) {
  const { site, page, close } = await visit(folder);
  await startGame(page);
  const before = await saved(page);
  // Someone with a level and games behind them, saved the way that release saves it.
  await page.evaluate(() => {
    const d = JSON.parse(localStorage.getItem('better-chess')), old = { ...d.current, id: 'old', moves: ['e2e4', 'e7e5'], result: 1, reason: 'checkmate', counted: true };
    Object.assign(d, { player: { rating: 612, spread: 90, games: 9, history: [500, 560, 612] }, games: [old], look: 'forest', coach: 'marks', lesson: { at: '', isDone: true }, daily: { day: '2026-01-02', days: 4, free: 9, mate: 6 } });
    localStorage.setItem('better-chess', JSON.stringify(d));
  });
  const progress = await saved(page);
  site.publish(current);
  await page.reload();
  await page.waitForFunction(() => document.querySelector('meta[name=version]')?.content, null, { polling: 100 });
  await page.locator('.sq[aria-label="e4, white pawn"]').waitFor();
  assert.deepEqual((await saved(page)).current.moves, before.current.moves);
  // All of it belongs to the first player, without anyone doing anything. A second player leaves it alone.
  assert.deepEqual(await saved(page), progress);
  assert.deepEqual(await page.evaluate(() => Object.keys(localStorage).filter((key) => key.startsWith('better-chess/player'))), []);
  const tap = (name) => page.locator('.panel, dialog[open]').getByRole('button', { name, exact: true }).first().click();
  await page.locator('.leave').click(); await tap('Save it for later');
  await page.locator('.player').click(); await tap('Add a player'); await tap('Next'); await tap('Add player');
  await page.getByText('Have you played chess?').waitFor(); await tap('I play regularly');
  assert.deepEqual(await saved(page), progress);
  await page.locator('.player').click(); await tap('Zuzu');
  await page.locator('.sq[aria-label="e4, white pawn"]').waitFor();
  assert.deepEqual(await saved(page), progress);
  site.publish(current, 'a');
  await page.reload();
  await page.waitForFunction(() => document.querySelector('meta[name=version]').content === 'aaaaaaaaaaaa');
  await close();
  console.log(`From ${folder}: one refresh was enough, with the game kept`);
}

await Promise.all([refreshLoadsNewest(), gameSurvives(), badConnections(), comingBack(), ...process.argv.slice(2).map(fromOlderRelease)]);
