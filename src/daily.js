// The daily set: mistakes and missed puzzles that are due come first, then new puzzles fill it up.
import { MATE_PUZZLES, FREE_PUZZLES } from './puzzles.js';

// Off until the puzzles are better. Nothing in the app leads to them then, and days, missed puzzles and progress stay saved.
export const HAS_DAILY = false;
export const DAILY_SIZE = 5;
const MAX_OWN = 2, MAX_MISSED = 2;
const SOURCES = { free: FREE_PUZZLES, mate: MATE_PUZZLES };

export const dayName = (now = Date.now()) => new Date(now).toLocaleDateString('sv'); // like 2026-01-31, in local time

// Returns { puzzles, own }. A puzzle is { kind, fen, answer, card? }; `card` is set when it was missed before.
export function planDaily(store, now = Date.now()) {
  const own = store.dueCards(now).slice(0, MAX_OWN);
  const puzzles = store.duePuzzles(now).slice(0, MAX_MISSED).map((card) => ({ kind: card.kind, fen: card.fen, answer: card.move, card }));
  const next = { free: store.data.daily.free, mate: store.data.daily.mate };
  for (let i = 0; own.length + puzzles.length < DAILY_SIZE; i++) {
    const kind = i % 2 ? 'mate' : 'free', list = SOURCES[kind], [fen, answer] = list[next[kind]++ % list.length];
    puzzles.push({ kind, fen, answer });
  }
  return { puzzles, own };
}

// Call once per puzzle. A missed one comes back tomorrow, then after longer and longer breaks.
export function gradePuzzle(store, { kind, fen, answer, card }, firstTry, now = Date.now()) {
  if (card) return store.gradeCard(card, firstTry, now);
  store.data.daily[kind]++;
  if (!firstTry) store.addCard(fen, answer, 'puzzle', kind, now);
  store.save();
}

export const isDailyDone = (store, now = Date.now()) => store.data.daily.day === dayName(now);
export function finishDaily(store, now = Date.now()) {
  if (isDailyDone(store, now)) return;
  store.data.daily.day = dayName(now); store.data.daily.days++;
  store.save();
}
