import test from 'node:test';
import assert from 'node:assert/strict';
import { loadNews, readNews } from '../tools/news.js';
import { NEWS_PICTURES, drawNews } from '../src/news-pictures.js';
import { missingNews } from '../tools/check-news.js';

test('CHANGELOG.md can be read, newest day first', () => {
  const news = loadNews(), days = news.map(({ day }) => day);
  assert.ok(news.length > 0);
  assert.deepEqual(days, [...days].sort().reverse());
  for (const { text } of news) assert.match(text, /[.!?]$/);
});

test('lines that git joined under two headings of one day stay together', () => {
  const news = readNews('# What\'s new\n\nAbout this file.\n\n## 2026-01-01\n\n- Old.\n\n## 2026-01-02\n\n- One.\n\n## 2026-01-02\n- Two.\n');
  assert.deepEqual(news, [{ day: '2026-01-02', text: 'One.' }, { day: '2026-01-02', text: 'Two.' }, { day: '2026-01-01', text: 'Old.' }]);
});

test('a big thing has a picture', () => {
  assert.deepEqual(readNews('## 2026-01-01\n- [puzzles] Big.\n- Small [really].'), [{ day: '2026-01-01', text: 'Big.', picture: 'puzzles' }, { day: '2026-01-01', text: 'Small [really].' }]);
  for (const name of NEWS_PICTURES) assert.match(drawNews(name), /^<svg/);
  assert.ok(loadNews().filter(({ picture }) => picture).length >= 5);
});

test('a line that would not show up is an error', () => {
  for (const [text, problem] of [
    ['## Yesterday\n', /not a day/], ['## 2026-02-31\n', /not a day/], ['- Early.', /before the first day/],
    ['## 2026-01-01\nNo dash.', /can't read/], ['## 2026-01-01\n<<<<<<< HEAD', /can't read/],
    ['## 2026-01-01\n- Same.\n- Same.', /twice/], ['## 2026-01-01\n- [dragon] Big.', /not a picture/], [`## 2026-01-01\n- [app] ${'x'.repeat(50)}`, /up to 45/],
    [`## 2026-01-01\n- ${'x'.repeat(80)}`, /up to/],
  ]) assert.throws(() => readNews(text), problem);
});

test('a release that changes the app needs a line, or a reason why not', () => {
  const release = { files: ['src/app.js'], addedLines: [], messages: 'Move a button' };
  assert.match(missingNews(release), /no new line/);
  assert.match(missingNews({ ...release, addedLines: ['', '## 2026-01-01'] }), /no new line/);
  assert.match(missingNews({ ...release, messages: 'Move a button\n\nNo news:' }), /no new line/);
  assert.equal(missingNews({ ...release, addedLines: ['- New.'] }), null);
  assert.equal(missingNews({ ...release, messages: 'Rename a function\n\nNo news: nothing looks different' }), null);
  assert.equal(missingNews({ ...release, files: ['README.md', 'tests/news.test.js'] }), null);
});
