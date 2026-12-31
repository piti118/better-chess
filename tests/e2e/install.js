// The install guide: each phone sees the steps that fit it, nobody is nagged, and games get from the browser into the
// installed app without losing any. Safari can't run here, so this checks what the app does with what each browser says about
// itself, not the browsers. Needs Playwright with Chromium. Usage: node tests/e2e/install.js [folder for screenshots]
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { once } from 'node:events';
import { join } from 'node:path';
import { server } from '../../tools/serve.js';

const { chromium } = createRequire(import.meta.url)('playwright');
const shots = process.argv[2], browser = await chromium.launch();
server.listen(0, '127.0.0.1'); await once(server, 'listening');
const URL_ = `http://localhost:${server.address().port}/`;
const IOS = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko)';
const AGENTS = {
  ios27: `${IOS} Version/27.0 Mobile/15E148 Safari/604.1`, ios26: `${IOS} Version/26.0 Mobile/15E148 Safari/604.1`, ios18: `${IOS} Version/18.5 Mobile/15E148 Safari/604.1`,
  chromeIos: `${IOS} CriOS/140.0.0.0 Mobile/15E148 Safari/604.1`, line: `${IOS} Mobile/15E148 Safari Line/15.1.0`, instagram: `${IOS} Mobile/15E148 Instagram 350.0`, app: `${IOS} Mobile/15E148`,
  ipad: 'Mozilla/5.0 (iPad; CPU OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.0 Mobile/15E148 Safari/604.1',
  mac: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Safari/605.1.15',
  android: 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36',
};
const contexts = [];
async function visit(agent, { isInstalled = false, saved = null, width = 390, height = 844, look } = {}) {
  const context = await browser.newContext({ userAgent: AGENTS[agent], viewport: { width, height }, hasTouch: width < 1000, isMobile: width < 1000, deviceScaleFactor: 2, serviceWorkers: 'block' });
  contexts.push(context);
  await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: URL_ });
  await context.addInitScript(([standalone, data, name]) => {
    Object.defineProperty(navigator, 'standalone', { value: standalone });
    // The browser that runs this test may make an offer of its own.
    addEventListener('beforeinstallprompt', (e) => { if (e.isTrusted) e.stopImmediatePropagation(); }, true);
    if (data && !localStorage.getItem('better-chess')) localStorage.setItem('better-chess', JSON.stringify(data));
    else if (name && !localStorage.getItem('better-chess')) localStorage.setItem('better-chess', JSON.stringify({ version: 1, look: name }));
  }, [isInstalled, saved, look]);
  const page = await context.newPage();
  page.setDefaultTimeout(10000); page.on('pageerror', (e) => { console.error(e.stack); process.exitCode = 1; });
  await page.goto(URL_); await page.locator('.panel h2').first().waitFor();
  return page;
}
const tap = (page, name) => page.locator('nav, .panel, dialog[open]').getByRole('button', { name: name === 'Progress' ? /^Progress/ : name, exact: true }).first().click(); // the tab can have a dot
const title = (page, name) => page.getByRole('heading', { name, exact: true }).first().waitFor();
const steps = (page) => page.locator('.guide > li > p:first-child').allInnerTexts();
const count = (page, name) => page.getByRole('button', { name, exact: true }).count();
const shot = async (page, name) => { if (shots) await page.screenshot({ path: join(shots, `${name}.png`), fullPage: true }); };
const fits = async (page, name) => assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth && [...document.querySelectorAll('.panel :is(p, .btn, svg.step-picture)')].every((el) => { const r = el.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth; })), `${name} fits the screen`);
const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const game = (id) => ({ id, date: 1, startFen: START, moves: ['e2e4', 'e7e5'], side: 0, kind: 'play', feel: 'easy', opponent: 300, title: '', result: 1, reason: 'they resigned', takebacks: 0, counted: true, scores: null });
const played = (rating, ...ids) => ({ version: 1, player: { rating, spread: 90, games: ids.length, history: [] }, games: ids.map(game) });
const read = (page) => page.evaluate(() => { const d = JSON.parse(localStorage.getItem('better-chess')); return [d?.player?.rating, d?.games.map(({ id }) => id)]; });

// Before the first game, every phone gets its own steps.
for (const [agent, first, number] of [['ios27', /left end of the address bar/, 5], ['ios26', /three dots/, 5], ['ios18', /at the bottom of the screen/, 4], ['chromeIos', /beside the address bar/, 4], ['ipad', /top of the screen/, 4], ['android', /menu of your browser/, 3]]) {
  const page = await visit(agent); await shot(page, `welcome-${agent}`);
  await tap(page, 'Show me how'); await title(page, 'Put it on your Home Screen');
  const list = await steps(page); assert.match(list[0], first); assert.equal(list.length, number, agent);
  await shot(page, `guide-${agent}`); await fits(page, agent);
  await page.setViewportSize({ width: 320, height: 568 }); await fits(page, `${agent}, small`);
  await tap(page, 'Back to the start'); await title(page, 'Have you played chess?');
}
const small = await visit('ios27', { width: 320, height: 568 }); await shot(small, 'welcome-small');
const classic = await visit('ios27', { look: 'classic' }); await tap(classic, 'Show me how'); await shot(classic, 'guide-classic');

// Inside another app the way out comes first.
const line = await visit('line'); await tap(line, 'Show me how'); await title(line, 'Open it in Safari first'); await shot(line, 'guide-line');
assert.match(await line.getByRole('link', { name: 'Open in Safari' }).evaluate((a) => a.href), /\?openExternalBrowser=1$/);
const instagram = await visit('instagram', { saved: played(500, 'x') }); await tap(instagram, 'Progress'); await tap(instagram, 'Show me how');
assert.equal((await steps(instagram)).length, 4); await instagram.getByText('open inside Instagram').waitFor(); await shot(instagram, 'guide-instagram');

// A computer: Safari has steps, other browsers only show something when they make an offer.
const mac = await visit('mac', { width: 1200, height: 820 }); assert.equal(await count(mac, 'Show me how'), 0); await tap(mac, 'I know the rules'); await tap(mac, 'Progress'); await tap(mac, 'Show me how'); await title(mac, 'Put it in your Dock'); await shot(mac, 'guide-mac');

// The browser's own offer becomes one button.
const android = await visit('android');
await android.evaluate(() => { const e = new Event('beforeinstallprompt', { cancelable: true }); e.prompt = async () => { window.asked = true; dispatchEvent(new Event('appinstalled')); }; dispatchEvent(e); });
await tap(android, 'Show me how'); await shot(android, 'guide-android-button'); await tap(android, 'Install Better Chess'); await title(android, 'Installed!');
assert.ok(await android.evaluate(() => window.asked)); await tap(android, 'Back to the start'); assert.equal(await count(android, 'Show me how'), 0);

// Not now is an answer that lasts, and the guide stays under Progress.
const safari = await visit('ios27', { saved: played(620, 'a', 'b') });
await title(safari, 'Play a game'); await shot(safari, 'play'); await tap(safari, 'Not now'); assert.equal(await count(safari, 'Show me how'), 0);
await safari.reload(); await title(safari, 'Play a game'); assert.equal(await count(safari, 'Show me how'), 0);
await tap(safari, 'Progress'); await tap(safari, 'Show me how');
assert.equal((await steps(safari)).length, 7); await tap(safari, 'Copy my games'); await safari.locator('.panel .notice', { hasText: 'Copied.' }).waitFor(); await shot(safari, 'guide-with-games');
const copy = await safari.evaluate(() => navigator.clipboard.readText());
assert.deepEqual(await read(safari), [620, ['a', 'b']], 'nothing is taken away from the browser');

// The clipboard belongs to the whole test, so each page gets what it should find there.
const put = (page, text) => page.evaluate((x) => { navigator.clipboard.readText = async () => { if (x === null) throw new Error('no'); return x; }; }, text);
// The installed app starts empty, never offers to install itself, and takes the games in.
const app = await visit('app', { isInstalled: true }); assert.equal(await count(app, 'Show me how'), 0); await shot(app, 'app-welcome');
await tap(app, 'Bring my games'); await title(app, 'Bring your games here');
await put(app, null); await tap(app, 'Paste my games'); await app.locator('.panel .notice', { hasText: 'Nothing was pasted.' }).waitFor(); await shot(app, 'app-paste');
await put(app, 'hello'); await tap(app, 'Paste my games'); await app.locator('.panel .notice', { hasText: 'not a Better Chess backup' }).waitFor();
await put(app, copy); await tap(app, 'Paste my games'); await title(app, 'Your progress');
assert.deepEqual(await read(app), [620, ['a', 'b']]);

// An app that has games of its own asks first, and keeping them is the main answer.
const busy = await visit('app', { isInstalled: true, saved: played(300, 'mine') }); await title(busy, 'Play a game');
await tap(busy, 'Progress'); await tap(busy, 'Settings'); await tap(busy, 'Bring my games'); await put(busy, copy); await tap(busy, 'Paste my games');
await title(busy, 'Replace what is here?'); await busy.waitForTimeout(400); await shot(busy, 'app-replace'); assert.deepEqual(await read(busy), [300, ['mine']]);
await tap(busy, 'Keep what is here'); assert.deepEqual(await read(busy), [300, ['mine']]);
await tap(busy, 'Paste my games'); await busy.waitForTimeout(400); await tap(busy, 'Replace it'); await title(busy, 'Your progress'); assert.deepEqual(await read(busy), [620, ['a', 'b']]);

// Everyone on a shared phone comes along.
const everyone = JSON.stringify({ version: 2, playing: 'second', players: [{ id: 'first', name: 'Ann', face: 'fox', data: played(700, 'a') }, { id: 'second', name: 'Bo', face: 'cat', data: played(200, 'b') }] });
const shared = await visit('app', { isInstalled: true }); await tap(shared, 'Bring my games'); await put(shared, everyone); await tap(shared, 'Paste my games');
await title(shared, 'Bring everyone back?'); await shared.waitForTimeout(400); await shot(shared, 'app-everyone'); await tap(shared, 'Replace everyone'); await title(shared, 'Your progress');
assert.equal(await shared.evaluate(() => JSON.parse(localStorage.getItem('better-chess/players')).players.length), 2);

for (const context of contexts) await context.close();
await browser.close(); server.closeAllConnections(); server.close();
console.log('Every phone gets steps that fit it, not now is respected, and games move into the installed app without losing any');
