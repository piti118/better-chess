// What is new can be read in the app, and the dot shows only when there is something to see. Needs Playwright with Chromium.
// Usage: node tests/e2e/news.js [folder for screenshots]
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { APP, browser } from './game.js';
import { loadNews } from '../../tools/news.js';

const KEY = 'better-chess/news', news = loadNews(), shots = process.argv[2];
const page = await (await browser.newContext({ viewport: { width: 390, height: 664 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true })).newPage();
page.setDefaultTimeout(20000); page.on('pageerror', (e) => { console.error(e.stack); process.exitCode = 1; });
const tap = (name) => page.locator('nav, .panel').getByRole('button', { name }).first().click();
const title = (name) => page.getByRole('heading', { name }).first().waitFor();
const dots = (place) => page.locator(`${place} .dot`).count();
const marked = () => page.locator('.news .badge').count();
const shot = (name) => shots && page.screenshot({ path: join(shots, `${name}.png`) });
const setSeen = async (titles) => { await page.evaluate(([key, value]) => (value ? localStorage.setItem(key, JSON.stringify(value)) : localStorage.removeItem(key)), [KEY, titles]); await page.reload(); };

// The first time, nothing is pointed out, also not after the first tap.
await page.goto(APP); await title('Have you played chess?'); assert.equal(await dots('nav'), 0);
await tap('I know the rules'); await title('Play a game'); await page.reload(); await title('Play a game'); assert.equal(await dots('nav'), 0);

// An update with two new lines: a dot on the way there, and beside each of them.
await setSeen(news.slice(2).map((x) => x.text));
assert.equal(await dots('nav'), 1); assert.equal(await dots('.panel'), 0); await shot('1-play');
await tap('Progress'); assert.equal(await dots('.panel'), 1); await shot('2-progress');
await tap("What's new"); await title("What's new");
assert.equal(await page.evaluate(() => scrollY), 0); await shot('3-whats-new');
assert.equal(await page.locator('.news li').count(), news.length); assert.equal(await marked(), 2);
assert.ok((await page.locator('.news li').first().innerText()).includes(news[0].text)); assert.equal(await dots('nav'), 0);
await tap('Back to progress'); await title('Your progress'); assert.equal(await dots('.panel'), 0);
await tap("What's new"); assert.equal(await marked(), 0);
await page.reload(); await title('Play a game'); assert.equal(await dots('nav'), 0);

// Someone who played before there was a list gets the dot, but not forty lines marked as new.
await setSeen(null); assert.equal(await dots('nav'), 1);
await tap('Progress'); await tap("What's new"); await title("What's new"); assert.equal(await marked(), 0);

// Never during a game.
await setSeen([]); await tap('Start playing'); await page.locator('.sq').first().waitFor(); assert.equal(await page.locator('.dot:visible').count(), 0);

await browser.close();
console.log(`All ${news.length} lines can be read, and the dot goes away once they were seen`);
