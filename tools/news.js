// Reads CHANGELOG.md, the only place where what is new gets written down. The build puts it into the app.
import { readFileSync } from 'node:fs';

const MAX_LENGTH = 75;

const isDay = (day) => { const date = new Date(`${day}T00:00:00Z`); return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(day); };

// Returns [{ day, text }], newest day first. Anything it can't read is an error, so no line gets lost quietly.
// Git may join two people's lines under two headings of the same day. That is fine: the day counts, not the heading.
export function readNews(markdown) {
  const news = [], known = new Set();
  let day = null;
  for (const line of markdown.split('\n')) {
    const heading = line.match(/^## (.*)$/)?.[1], text = line.match(/^- (.+)$/)?.[1];
    if (heading) {
      if (!isDay(heading)) throw new Error(`CHANGELOG.md: "${heading}" is not a day like 2026-12-31`);
      day = heading;
    } else if (text) {
      if (!day) throw new Error(`CHANGELOG.md: "${text}" stands before the first day`);
      if (text.length > MAX_LENGTH) throw new Error(`CHANGELOG.md: "${text}" has ${text.length} letters, and a line has up to ${MAX_LENGTH}`);
      if (known.has(text)) throw new Error(`CHANGELOG.md: "${text}" is there twice`);
      known.add(text); news.push({ day, text });
    } else if (day && line.trim()) throw new Error(`CHANGELOG.md: can't read "${line}". A line looks like: - One short sentence.`);
  }
  return news.sort((a, b) => b.day.localeCompare(a.day));
}
export const loadNews = () => readNews(readFileSync(new URL('../CHANGELOG.md', import.meta.url), 'utf8'));
