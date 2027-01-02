// "What's new": the latest big things from CHANGELOG.md with a picture, the rest on demand, and a small dot until the big ones have been seen.
import { h, button } from './dom.js';
import { Position } from './chess.js';
import { newsPicture } from './news-pictures.js';

const SEEN_KEY = 'better-chess/news', SHOWN = 5;
const dayName = (day) => { const [year, month, date] = day.split('-').map(Number); return new Date(year, month - 1, date).toLocaleDateString(undefined, { month: 'long', day: 'numeric' }); };
const dot = () => h('span', { class: 'dot', role: 'img', 'aria-label': 'something new' });

// `news` is [{ day, text, picture }], newest first. Only big things have a picture. What was seen belongs to the device, not to a player.
export function newsScreens({ store, news, open, draw, actions }) {
  const { storage } = store, big = news.filter(({ picture }) => picture);
  const readSeen = () => { try { const lines = JSON.parse(storage.getItem(SEEN_KEY)); return Array.isArray(lines) ? lines : null; } catch { return null; } };
  let seen = readSeen();
  function markSeen() {
    seen = news.map(({ text }) => text);
    try { storage.setItem(SEEN_KEY, JSON.stringify(seen)); } catch { /* the dot only comes back next time */ }
  }
  // To someone who opens the app for the first time, everything is new, so nothing has to be pointed out.
  if (!seen && store.isEmpty) markSeen();
  const hasNew = () => (seen ? big.some(({ text }) => !seen.includes(text)) : big.length > 0);

  function newsScreen(back) {
    const before = seen, isNew = (text) => Boolean(before) && !before.includes(text);
    const latest = big.slice(0, SHOWN), older = news.filter((item) => !latest.includes(item)), days = [...new Set(older.map(({ day }) => day))];
    let isShowingAll = false;
    markSeen();
    const badge = ({ text }) => (isNew(text) ? h('span', { class: 'badge' }, 'New') : null);
    const card = (item) => h('li', {}, newsPicture(item.picture), h('p', {}, badge(item), h('strong', {}, item.text)));
    const entry = (item) => h('li', {}, badge(item), ' ', item.text);
    return { tab: 'progress', plain: true, view: () => ({ pos: new Position() }), panel: () => [
      h('h2', {}, "What's new"),
      h('ul', { class: 'latest' }, latest.map(card)),
      isShowingAll ? days.map((day) => h('section', { class: 'day' }, h('h3', {}, dayName(day)), h('ul', { class: 'news' }, older.filter((item) => item.day === day).map(entry))))
        : older.length ? button('Older and smaller changes', () => { isShowingAll = true; draw(); }, 'wide') : null,
      actions(button('Back to progress', back, 'main wide'))] };
  }
  const sign = () => (hasNew() ? dot() : null);
  return { sign, openButton: (back) => button(["What's new", sign()], () => open(newsScreen(back))) };
}
