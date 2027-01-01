// The daily set. Each puzzle has a measured difficulty, and the player has a puzzle level on the same scale that moves
// with every answer. So the next puzzle is only picked once the last one is answered: a little easy at first, a little hard
// at the end, and easier again after a miss.
import { PUZZLES } from './puzzles.js';
import { lookUp } from './player.js';
import { MAX_DONE, MAX_PUZZLE_LEVEL } from './store.js';

// Off until the puzzles are better. Nothing in the app leads to them then, and days, missed puzzles and progress stay saved.
export const HAS_DAILY = false;
export const DAILY_SIZE = 5;
// How far below the player's level each puzzle of a set lies. Someone solves about 4 in 5 of the first, and 1 in 2 of the last.
const CLIMB = [-260, -200, -140, -90, -30];
const EASE = 70, EASE_BACK = 35; // easier after a miss, and back again with each one that is solved
const RESULTS = { first: 1, second: 0.4, help: 0 }, SECOND_CHANCE = 0.5; // about half of the second tries work
const FIRST_STEP = 100, LAST_STEP = 36, STEP_DOWN = 2; // how much one answer moves the level: a lot while it is new
const MAX_JUMP = 100; // how far the next one is aimed from the last
const NEAR = 40, MAX_MISSED = 2, MISSED_REACH = 120, WARM_UP_REACH = 160;

// What goes wrong in the player's own games, and the puzzles that train it.
const TRAINS = {
  hanging: ['save', 'bait'], ignored: ['save', 'nomate'], badtrade: ['bait'], fork: ['fork', 'save'], pin: ['pin'], mated: ['nomate'],
  backrank: ['nomate', 'mate1'], missedmate: ['mate1', 'mate2'], missedwin: ['free', 'fork'], line: ['guard', 'open', 'trapped'],
};
const RECENT_MISTAKES = 12, MOST_WEIGHT = 4;

export const dayName = (now = Date.now()) => new Date(now).toLocaleDateString('sv'); // like 2026-01-31, in local time

// `before` is the position before the rival's move, which comes first in `moves`. Where he has moved already there is only `fen`.
const start = (fen, [lead, ...moves]) => (lead === '-' ? { before: null, fen, moves } : { before: fen, moves: [lead, ...moves] });
const read = ([id, kind, rating, fen, moves, extra = '']) => ({ id, kind, rating, ...start(fen, moves.split(' ')), ...(kind === 'bait' ? { isTrap: extra !== '', better: extra } : extra && { answers: extra.split(' ') }) });
const ALL = PUZZLES.map(read), BY_ID = new Map(ALL.map((p) => [p.id, p]));
export const puzzleById = (id) => BY_ID.get(id);

const clamp = (x) => Math.min(MAX_PUZZLE_LEVEL, Math.max(0, x));
// Someone without a puzzle level yet starts from how well they play.
// Nobody has compared the two scales, so these are guesses, and the first answers move the level a lot.
const PLAYING = [0, 650, 1655], PUZZLING = [500, 900, 1700];
export const startLevel = (rating) => Math.round(lookUp(PLAYING, PUZZLING, rating));
export const puzzleLevel = (store) => store.data.daily.level ?? startLevel(store.data.player?.rating ?? 0);

export const solveChance = (level, rating) => 1 / (1 + 10 ** ((rating - level) / 400));
export function moveLevel(level, answered, rating, result) {
  const step = Math.max(LAST_STEP, FIRST_STEP - STEP_DOWN * answered);
  const first = solveChance(level, rating), expected = first + (1 - first) * SECOND_CHANCE * RESULTS.second;
  return Math.round(clamp(level + step * (RESULTS[result] - expected)));
}

// Kinds the player needs more than others, from their latest mistakes.
function weights(store) {
  const count = {};
  for (const { tag } of store.ownCards.filter(({ place }) => place !== 'small').slice(0, RECENT_MISTAKES)) for (const kind of TRAINS[tag] ?? []) count[kind] = (count[kind] ?? 0) + 1;
  return (kind) => Math.min(MOST_WEIGHT, 1 + (count[kind] ?? 0));
}

// Nobody measured the puzzles of the first version. They were easy, but the player missed these, so they fit the start of a set.
const fromCard = (card, level) => (card.kind === 'puzzle' ? BY_ID.has(card.tag) && { ...BY_ID.get(card.tag), card } : { id: '', kind: card.kind === 'mate' ? 'mate1' : 'free', rating: level + CLIMB[0], before: null, fen: card.fen, moves: [card.move], card });

// One set of five. Ask for next(), then say how it went with grade().
export class DailySet {
  constructor(store, { random = Math.random, now = Date.now } = {}) { Object.assign(this, { store, random, now, index: 0, ease: 0, missed: 0, kinds: [], results: [], from: puzzleLevel(store), puzzle: null }); }

  get isOver() { return this.index >= DAILY_SIZE; }
  get target() {
    const aim = puzzleLevel(this.store) + CLIMB[this.index] - this.ease, last = this.puzzle?.rating ?? aim;
    return Math.min(last + MAX_JUMP, Math.max(last - MAX_JUMP, aim));
  }

  next() {
    const target = this.target, missed = this.missed < MAX_MISSED ? this.store.duePuzzles(this.now()).map((card) => fromCard(card, puzzleLevel(this.store))).filter(Boolean) : [];
    // The start of a set takes one from longer ago too, since the level has moved on.
    const fits = ({ rating }) => Math.abs(rating - target) <= MISSED_REACH && Math.abs(rating - (this.puzzle?.rating ?? target)) <= MAX_JUMP + NEAR || this.index === 0 && Math.abs(rating - target) <= WARM_UP_REACH;
    const again = missed.filter(fits).sort((a, b) => Math.abs(a.rating - target) - Math.abs(b.rating - target))[0];
    if (again) this.missed++;
    this.puzzle = again ?? this.pick(target);
    this.kinds.push(this.puzzle.kind);
    return this.puzzle;
  }

  pick(target) {
    const { done } = this.store.data.daily, seen = new Set(done), waiting = new Set(this.store.data.cards.map(({ tag }) => tag)), isNew = ({ id }) => !seen.has(id) && !waiting.has(id);
    // When everything near their level is done, the ones from longest ago come back.
    const order = new Map(done.map((id, i) => [id, i])), fresh = ALL.filter(isNew), pool = fresh.some(({ rating }) => Math.abs(rating - target) <= NEAR * 2) ? fresh : [...ALL].sort((a, b) => (order.get(b.id) ?? Infinity) - (order.get(a.id) ?? Infinity)).slice(0, ALL.length >> 1);
    const gap = ({ rating }) => Math.abs(rating - target), closest = Math.min(...pool.map(gap)), near = pool.filter((p) => gap(p) <= Math.max(NEAR, closest + NEAR / 2));
    // Another kind than the last two, if there is one at this level.
    const others = near.filter(({ kind }) => !this.kinds.slice(-2).includes(kind)), weigh = weights(this.store), byKind = new Map();
    for (const p of others.length ? others : near) byKind.set(p.kind, [...(byKind.get(p.kind) ?? []), p]);
    const kinds = [...byKind.keys()];
    let ticket = this.random() * kinds.reduce((sum, kind) => sum + weigh(kind), 0);
    const list = byKind.get(kinds.find((kind) => (ticket -= weigh(kind)) <= 0) ?? kinds[0]);
    return list[Math.floor(this.random() * list.length)];
  }

  // `result`: 'first' try, 'second' try or later, or 'help'. Anything but the first comes back tomorrow, then after longer and longer breaks.
  grade(result) {
    const { store, puzzle } = this, { daily } = store.data, now = this.now();
    daily.level = moveLevel(puzzleLevel(store), daily.answers, puzzle.rating, result);
    daily.answers++;
    if (puzzle.id) daily.done = [puzzle.id, ...daily.done.filter((id) => id !== puzzle.id)].slice(0, MAX_DONE);
    if (puzzle.card) store.gradeCard(puzzle.card, result === 'first', now);
    else if (result !== 'first') store.addCard(puzzle.before ?? puzzle.fen, puzzle.moves[0] ?? puzzle.answers[0], puzzle.id, 'puzzle', now);
    this.ease = result === 'first' ? Math.max(0, this.ease - EASE_BACK) : this.ease + EASE;
    this.results.push(result); this.index++;
    if (this.isOver) finishDaily(store, now);
    store.save();
  }
}

export const isDailyDone = (store, now = Date.now()) => store.data.daily.day === dayName(now);
function finishDaily(store, now) {
  if (isDailyDone(store, now)) return;
  store.data.daily.day = dayName(now); store.data.daily.days++;
}
