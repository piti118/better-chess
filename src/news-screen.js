// "What's new": the lines of CHANGELOG.md, and a small dot until they have been seen.
import { h, button } from './dom.js';
import { Position } from './chess.js';

const SEEN_KEY = 'better-chess/news';
const dayName = (day) => { const [year, month, date] = day.split('-').map(Number); return new Date(year, month - 1, date).toLocaleDateString(undefined, { month: 'long', day: 'numeric' }); };
const dot = () => h('span', { class: 'dot', role: 'img', 'aria-label': 'something new' });

// `news` is [{ day, text }], newest first. What was seen belongs to the device, not to a player.
export function newsScreens({ store, news, open, actions }) {
  const { storage } = store;
  const readSeen = () => { try { const lines = JSON.parse(storage.getItem(SEEN_KEY)); return Array.isArray(lines) ? lines : null; } catch { return null; } };
  let seen = readSeen();
  function markSeen() {
    seen = news.map(({ text }) => text);
    try { storage.setItem(SEEN_KEY, JSON.stringify(seen)); } catch { /* the dot only comes back next time */ }
  }
  // To someone who opens the app for the first time, everything is new, so nothing has to be pointed out.
  if (!seen && store.isEmpty) markSeen();
  const hasNew = () => (seen ? news.some(({ text }) => !seen.includes(text)) : news.length > 0);

  function newsScreen(back) {
    const before = seen, isNew = (text) => Boolean(before) && !before.includes(text);
    const days = [...new Set(news.map(({ day }) => day))];
    markSeen();
    const entry = ({ text }) => h('li', {}, isNew(text) ? [h('span', { class: 'badge' }, 'New'), ' '] : null, text);
    return { tab: 'progress', plain: true, view: () => ({ pos: new Position() }), panel: () => [
      h('h2', {}, "What's new"),
      days.map((day) => h('section', { class: 'day' }, h('h3', {}, dayName(day)), h('ul', { class: 'news' }, news.filter((item) => item.day === day).map(entry)))),
      actions(button('Back to progress', back, 'main wide'))] };
  }
  const sign = () => (hasNew() ? dot() : null);
  return { sign, openButton: (back) => button(["What's new", sign()], () => open(newsScreen(back))) };
}
